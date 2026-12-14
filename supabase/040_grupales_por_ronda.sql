-- 040 · Drops grupales por RONDA (solo cuenta quien está en el local)
--  1. Sumarse es solo interés: no suma al grupo.
--  2. Al llegar, el cajero escanea el código: la persona entra a la ronda abierta (o abre una de 30 min).
--  3. Mientras está en la ronda, la app avisa cada 30 s si sigue a ≤ 60 m del local. Si se aleja, deja de contar.
--     Si cierra la app, su última ubicación vale 5 minutos.
--  4. Cuando los presentes llegan al número del primer nivel, la ronda se COMPLETA: los que estaban presentes
--     en ese momento ganan el descuento (el nivel que alcanzaron).
--  5. Al pagar, el cajero escanea de nuevo el mismo código: el panel dice si cobrar con descuento o precio normal.

alter table caserito.drops add column if not exists ronda_min int not null default 30;

alter table caserito.participaciones
  add column if not exists ronda_id    uuid,
  add column if not exists visto_at    timestamptz,
  add column if not exists cerca       boolean not null default false,
  add column if not exists cobrado_at  timestamptz,
  add column if not exists con_descuento boolean;

create table if not exists caserito.rondas (
  id            uuid primary key default gen_random_uuid(),
  drop_id       uuid not null references caserito.drops(id) on delete cascade,
  inicia_at     timestamptz not null default now(),
  termina_at    timestamptz not null,
  completada_at timestamptz,
  beneficio     text,
  presentes     uuid[] not null default '{}'   -- participaciones que estaban en el local cuando se completó
);
create index if not exists rondas_drop_idx on caserito.rondas (drop_id, termina_at);
alter table caserito.rondas enable row level security;
drop policy if exists rondas_ver on caserito.rondas;
create policy rondas_ver on caserito.rondas for select using (true);
grant select on caserito.rondas to anon, authenticated;

-- ¿Esta persona está en el local ahora? (avisó hace ≤ 5 min y estaba a ≤ 60 m)
create or replace function caserito.esta_presente(p_cerca boolean, p_visto timestamptz)
returns boolean language sql immutable as $$
  select coalesce(p_cerca, false) and p_visto is not null and p_visto > now() - interval '5 minutes';
$$;

-- Revisa si la ronda se completó con los presentes de este momento
create or replace function caserito.evaluar_ronda(p_ronda uuid)
returns void language plpgsql security definer set search_path = caserito, public as $$
declare v_r caserito.rondas%rowtype; v_min int; v_ids uuid[]; v_n int; v_ben text;
begin
  select * into v_r from caserito.rondas where id = p_ronda for update;
  if not found or v_r.completada_at is not null or v_r.termina_at < now() then return; end if;
  select min(umbral) into v_min from caserito.drop_niveles where drop_id = v_r.drop_id;
  if v_min is null then return; end if;
  select array_agg(p.id) into v_ids from caserito.participaciones p
   where p.ronda_id = p_ronda and p.canjeado_at is not null and caserito.esta_presente(p.cerca, p.visto_at);
  v_n := coalesce(array_length(v_ids, 1), 0);
  if v_n >= v_min then
    select beneficio into v_ben from caserito.drop_niveles where drop_id = v_r.drop_id and umbral <= v_n order by umbral desc limit 1;
    update caserito.rondas set completada_at = now(), beneficio = v_ben, presentes = v_ids where id = p_ronda;
  end if;
end $$;

-- La app avisa dónde estás (cada 30 s mientras estás en una ronda abierta)
create or replace function caserito.estoy_aqui(p_lat double precision, p_lng double precision)
returns int language plpgsql security definer set search_path = caserito, public, extensions as $$
declare v_row record; v_n int := 0;
begin
  if auth.uid() is null then return 0; end if;
  for v_row in
    select p.id, p.ronda_id, l.ubicacion
      from caserito.participaciones p
      join caserito.rondas r on r.id = p.ronda_id
      join caserito.drops d on d.id = p.drop_id
      join caserito.locales l on l.id = d.local_id
     where p.usuario_id = auth.uid() and p.canjeado_at is not null and p.cobrado_at is null
       and r.completada_at is null and r.termina_at > now()
  loop
    update caserito.participaciones
       set visto_at = now(),
           cerca = st_dwithin(v_row.ubicacion, st_makepoint(p_lng, p_lat)::geography, 60)
     where id = v_row.id;
    perform caserito.evaluar_ronda(v_row.ronda_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Estado de mi ronda en un drop grupal (para la app)
create or replace function caserito.mi_ronda(p_drop uuid)
returns table (estado text, presentes int, necesarios int, termina_at timestamptz, beneficio text, cerca boolean)
language plpgsql security definer set search_path = caserito, public as $$
declare v_p caserito.participaciones%rowtype; v_r caserito.rondas%rowtype; v_min int; v_n int;
begin
  select * into v_p from caserito.participaciones where drop_id = p_drop and usuario_id = auth.uid();
  select min(umbral) into v_min from caserito.drop_niveles where drop_id = p_drop;
  if not found or v_p.id is null then return query select 'sin_sumar'::text, 0, coalesce(v_min, 0), null::timestamptz, null::text, false; return; end if;
  if v_p.cobrado_at is not null then
    return query select (case when v_p.con_descuento then 'pagado_descuento' else 'pagado' end)::text, 0, coalesce(v_min, 0), null::timestamptz, null::text, false; return;
  end if;
  if v_p.ronda_id is null then return query select 'sin_llegar'::text, 0, coalesce(v_min, 0), null::timestamptz, null::text, false; return; end if;
  perform caserito.evaluar_ronda(v_p.ronda_id);
  select * into v_r from caserito.rondas where id = v_p.ronda_id;
  select count(*)::int into v_n from caserito.participaciones p
   where p.ronda_id = v_r.id and p.canjeado_at is not null and caserito.esta_presente(p.cerca, p.visto_at);
  if v_r.completada_at is not null then
    if v_p.id = any(v_r.presentes) then
      return query select 'gane'::text, coalesce(array_length(v_r.presentes, 1), 0), coalesce(v_min, 0), v_r.termina_at, v_r.beneficio, true;
    else
      return query select 'me_fui'::text, coalesce(array_length(v_r.presentes, 1), 0), coalesce(v_min, 0), v_r.termina_at, v_r.beneficio, false;
    end if;
    return;
  end if;
  if v_r.termina_at < now() then
    return query select 'vencida'::text, v_n, coalesce(v_min, 0), v_r.termina_at, null::text, false; return;
  end if;
  return query select 'en_curso'::text, v_n, coalesce(v_min, 0), v_r.termina_at, null::text,
    caserito.esta_presente(v_p.cerca, v_p.visto_at);
end $$;

-- Canjear: igual que antes, pero los grupales se escanean dos veces (al llegar y al pagar)
create or replace function caserito.canjear(p_codigo text)
returns table (titulo text, beneficio text, canjeados bigint, lamina_nueva boolean, tipo text)
language plpgsql security definer set search_path = caserito, public as $$
declare v_part caserito.participaciones%rowtype; v_drop caserito.drops%rowtype; v_nueva boolean;
        v_cambio caserito.cambios_repetidas%rowtype; v_codigo text := upper(replace(p_codigo, ' ', ''));
        v_arte caserito.cambios_arte%rowtype; v_barrio caserito.barrios%rowtype;
        v_ronda caserito.rondas%rowtype; v_min int; v_n int; v_quedan int;
begin
  -- Cambio por el arte del barrio (códigos que empiezan con A)
  select * into v_arte from caserito.cambios_arte where codigo = v_codigo for update;
  if found then
    select * into v_barrio from caserito.barrios where id = v_arte.barrio_id;
    if not (caserito.es_admin() or (v_barrio.arte_local_id is not null and caserito.tiene_permiso(v_barrio.arte_local_id, 'escanear'))) then
      raise exception 'Este arte se retira en otro local';
    end if;
    if v_arte.canjeado_at is not null then raise exception 'Este arte ya se entregó'; end if;
    update caserito.cambios_arte set canjeado_at = now(), canjeado_en = v_barrio.arte_local_id where id = v_arte.id;
    return query select ('Arte de ' || v_barrio.nombre)::text, coalesce(v_barrio.arte_nombre, 'Arte del barrio'), null::bigint, false, 'arte'::text;
    return;
  end if;

  select * into v_cambio from caserito.cambios_repetidas where codigo = v_codigo for update;
  if found then
    if not caserito.tiene_permiso(v_cambio.local_id, 'escanear') then
      if caserito.permisos_en_local(v_cambio.local_id) <> '{}' then raise exception 'Tu rol no tiene permiso para escanear'; end if;
      raise exception 'Este código es de otro local';
    end if;
    if v_cambio.canjeado_at is not null then raise exception 'Este cambio de repetidas ya se usó'; end if;
    if v_cambio.expira_at < now() then raise exception 'Este cambio de repetidas venció. Que lo pida de nuevo en su álbum'; end if;
    update caserito.cambios_repetidas set canjeado_at = now() where id = v_cambio.id;
    return query select ('Cambio de ' || v_cambio.cantidad || ' repetidas')::text, v_cambio.premio, null::bigint, false, 'repetidas'::text;
    return;
  end if;

  select * into v_part from caserito.participaciones where codigo = v_codigo for update;
  if not found then raise exception 'Código no válido'; end if;

  select * into v_drop from caserito.drops where id = v_part.drop_id;
  if not caserito.tiene_permiso(v_drop.local_id, 'escanear') then
    if caserito.permisos_en_local(v_drop.local_id) <> '{}' then raise exception 'Tu rol no tiene permiso para escanear'; end if;
    raise exception 'Este código es de otro local';
  end if;

  -- ===== GRUPAL =====
  if v_drop.tipo = 'grupal' then
    select min(umbral) into v_min from caserito.drop_niveles where drop_id = v_drop.id;

    -- 1er escaneo: LLEGADA → entra a la ronda
    if v_part.canjeado_at is null then
      if now() > v_drop.termina_at then raise exception 'El drop ya terminó'; end if;
      if (select quedan from caserito.drops_estado where drop_id = v_drop.id) <= 0 then raise exception 'Se acabó el cupo'; end if;
      select * into v_ronda from caserito.rondas
       where drop_id = v_drop.id and completada_at is null and termina_at > now()
       order by inicia_at desc limit 1 for update;
      if not found then
        insert into caserito.rondas (drop_id, termina_at)
        values (v_drop.id, least(now() + make_interval(mins => v_drop.ronda_min), v_drop.termina_at))
        returning * into v_ronda;
      end if;
      update caserito.participaciones
         set canjeado_at = now(), ronda_id = v_ronda.id, cerca = true, visto_at = now()
       where id = v_part.id;
      insert into caserito.laminas (usuario_id, local_id) values (v_part.usuario_id, v_drop.local_id) on conflict do nothing;
      get diagnostics v_nueva = row_count;
      perform caserito.evaluar_ronda(v_ronda.id);
      select * into v_ronda from caserito.rondas where id = v_ronda.id;
      select count(*)::int into v_n from caserito.participaciones p
       where p.ronda_id = v_ronda.id and p.canjeado_at is not null and caserito.esta_presente(p.cerca, p.visto_at);
      return query select v_drop.titulo,
        (case when v_ronda.completada_at is not null then '¡Ronda completa! ' || coalesce(v_ronda.beneficio, '')
              else 'Entró a la ronda: ' || v_n || ' de ' || coalesce(v_min, 0) || ' en el local · quedan '
                   || greatest(1, ceil(extract(epoch from (v_ronda.termina_at - now())) / 60))::int || ' min' end)::text,
        v_n::bigint, v_nueva, 'grupal_llegada'::text;
      return;
    end if;

    -- 2º escaneo: PAGO → ¿con descuento o precio normal?
    if v_part.cobrado_at is not null then raise exception 'Este código ya se cobró'; end if;
    if v_part.ronda_id is not null then perform caserito.evaluar_ronda(v_part.ronda_id); end if;
    select * into v_ronda from caserito.rondas where id = v_part.ronda_id;

    if v_ronda.completada_at is not null and v_part.id = any(v_ronda.presentes) then
      update caserito.participaciones set cobrado_at = now(), con_descuento = true where id = v_part.id;
      return query select v_drop.titulo, coalesce(v_ronda.beneficio, 'Descuento grupal'), array_length(v_ronda.presentes, 1)::bigint, false, 'grupal_descuento'::text;
      return;
    end if;

    if v_ronda.completada_at is null and v_ronda.termina_at > now() then
      -- Todavía no se completa: no se marca como cobrado (si se completa antes de pagar, se vuelve a escanear)
      select count(*)::int into v_n from caserito.participaciones p
       where p.ronda_id = v_ronda.id and p.canjeado_at is not null and caserito.esta_presente(p.cerca, p.visto_at);
      return query select v_drop.titulo,
        (v_n || ' de ' || coalesce(v_min, 0) || ' · faltan ' || greatest(coalesce(v_min, 0) - v_n, 0) || ' · quedan '
         || greatest(1, ceil(extract(epoch from (v_ronda.termina_at - now())) / 60))::int || ' min')::text,
        v_n::bigint, false, 'grupal_en_curso'::text;
      return;
    end if;

    update caserito.participaciones set cobrado_at = now(), con_descuento = false where id = v_part.id;
    return query select v_drop.titulo,
      (case when v_ronda.completada_at is not null then 'Se fue del local antes de que se completara la ronda'
            else 'La ronda no se completó a tiempo' end)::text,
      null::bigint, false, 'grupal_normal'::text;
    return;
  end if;

  -- ===== NORMAL, SORPRESA, RECIÉN LLEGADO (como siempre) =====
  if v_part.canjeado_at is not null then raise exception 'Este código ya fue canjeado'; end if;
  if now() > v_drop.termina_at then raise exception 'El drop ya terminó'; end if;
  if (select quedan from caserito.drops_estado where drop_id = v_drop.id) <= 0 then
    raise exception 'Se acabó el cupo';
  end if;

  update caserito.participaciones set canjeado_at = now() where id = v_part.id;

  insert into caserito.laminas (usuario_id, local_id) values (v_part.usuario_id, v_drop.local_id)
  on conflict do nothing;
  get diagnostics v_nueva = row_count;

  return query
    select v_drop.titulo, e.nivel_actual, e.canjeados, v_nueva, 'drop'::text
    from caserito.drops_estado e where e.drop_id = v_drop.id;
end $$;

revoke all on function caserito.canjear(text) from public, anon;
grant execute on function caserito.canjear(text) to authenticated;
revoke all on function caserito.estoy_aqui(double precision, double precision), caserito.mi_ronda(uuid), caserito.evaluar_ronda(uuid) from public, anon;
grant execute on function caserito.estoy_aqui(double precision, double precision), caserito.mi_ronda(uuid) to authenticated;
