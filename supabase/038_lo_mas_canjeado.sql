-- 038 · "Lo más canjeado hoy": para la fila del Inicio
-- Cuenta, por drop activo, cuántas personas lo pidieron y lo canjearon en las últimas 24 horas.
-- Solo números: no dice quién.

create or replace function caserito.lo_mas_canjeado()
returns table (drop_id uuid, pedidos bigint, canjes bigint)
language sql stable security definer set search_path = caserito, public as $$
  select p.drop_id,
         count(*)                                                        as pedidos,
         count(*) filter (where p.canjeado_at > now() - interval '24 hours') as canjes
    from caserito.participaciones p
    join caserito.drops d on d.id = p.drop_id
   where d.termina_at > now()
     and (p.anotado_at > now() - interval '24 hours' or p.canjeado_at > now() - interval '24 hours')
   group by p.drop_id
  having count(*) > 0
   order by count(*) filter (where p.canjeado_at > now() - interval '24 hours') * 2 + count(*) desc
   limit 30;
$$;
revoke all on function caserito.lo_mas_canjeado() from public;
grant execute on function caserito.lo_mas_canjeado() to anon, authenticated;
