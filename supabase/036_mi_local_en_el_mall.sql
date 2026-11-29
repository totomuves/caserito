-- =========================================================
-- DROPPER · 036 · El local elige su mall, patio o mercado
-- Antes solo el admin podía poner un local dentro de un mall.
-- Ahora el mismo local (dueño o equipo con permiso "local") elige
-- en qué mall o patio está, en qué piso y, si hay plano, dónde.
-- Pegar completo en SQL Editor → Run. Se puede correr más de una vez.
-- =========================================================
create or replace function caserito.ubicar_mi_local(p_local uuid, p_piso uuid, p_x double precision default null, p_y double precision default null)
returns void language plpgsql security definer set search_path = caserito, public as $$
begin
  if not (caserito.es_admin() or caserito.tiene_permiso(p_local, 'local')) then
    raise exception 'No puedes cambiar la ubicación de este local';
  end if;
  if p_piso is not null and not exists (select 1 from caserito.pisos where id = p_piso) then
    raise exception 'Ese piso no existe';
  end if;
  update caserito.locales
     set piso_id = p_piso,
         plano_x = case when p_piso is null or p_x is null then null else least(greatest(p_x, 0), 1) end,
         plano_y = case when p_piso is null or p_y is null then null else least(greatest(p_y, 0), 1) end
   where id = p_local;
end $$;
revoke all on function caserito.ubicar_mi_local(uuid, uuid, double precision, double precision) from public, anon;
grant execute on function caserito.ubicar_mi_local(uuid, uuid, double precision, double precision) to authenticated;

notify pgrst, 'reload schema';

-- Prueba: la lista de malls y patios que verá el local (con sus pisos)
select nombre, tipo, jsonb_array_length(pisos) as pisos from caserito.lugares_mapa() order by nombre;
