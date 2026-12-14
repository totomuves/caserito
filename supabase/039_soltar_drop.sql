-- 039 · "Ya no voy": la persona puede soltar un drop al que se sumó (si todavía no lo canjeó).
-- Libera su cupo para otro.

create or replace function caserito.soltar_drop(p_drop uuid)
returns boolean
language plpgsql security definer set search_path = caserito, public as $$
declare
  borradas int;
begin
  if auth.uid() is null then
    raise exception 'Tienes que entrar a tu cuenta.';
  end if;
  delete from caserito.participaciones
   where drop_id = p_drop and usuario_id = auth.uid() and canjeado_at is null;
  get diagnostics borradas = row_count;
  return borradas > 0;
end;
$$;
revoke all on function caserito.soltar_drop(uuid) from public;
grant execute on function caserito.soltar_drop(uuid) to authenticated;
