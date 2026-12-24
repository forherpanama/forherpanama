-- Una cita que pide la clienta siempre lleva su medio de pago. Antes solo lo exigía la pantalla:
-- una pestaña abierta con una versión anterior todavía podía guardar la cita sin elegirlo.
-- (el entorno administra la transacción de la migración)
create function public.citas_exige_medio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare yo text := auth.uid();
begin
  if yo is null or new.clienta_id is distinct from yo or new.metodo_preferido is not null then return new; end if;
  -- La cita que anota el propio negocio en su agenda no lo necesita
  if exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = yo) then return new; end if;
  raise exception 'Elige un medio de pago para reservar' using errcode = '23514';
end $$;
revoke all on function public.citas_exige_medio() from public, anon, authenticated;
-- Corre después de citas_al_crear, que es quien fija la clienta
create trigger citas_exige_medio before insert on public.citas
  for each row execute function public.citas_exige_medio();
