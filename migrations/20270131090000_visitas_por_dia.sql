-------------------------------------------------------------------------------
-- Visitas por día (28 dic 2026)
--   El embudo guarda un total por negocio, día y tipo en lugar de una fila por visita. Se registra con registrar_visita.
--   Las filas anteriores se conservan y valen 1 cada una.
--   Volver atrás: grant insert on public.visitas_perfil to anon, authenticated; y crear de nuevo la política
--   visitas_registrar de 20270106100000_rls_estricto.sql. Las columnas nuevas no estorban.
-------------------------------------------------------------------------------
alter table public.visitas_perfil
  add column total int not null default 1 check (total between 1 and 5000),
  add column dia date;
create unique index visitas_perfil_dia_unico on public.visitas_perfil (salon_id, dia, tipo) where dia is not null;
comment on column public.visitas_perfil.total is 'Visitas de ese día, hasta 5000.';
comment on column public.visitas_perfil.dia is 'Día en Panamá. Vacío en las filas anteriores al total por día.';

create function public.registrar_visita(p_salon bigint, p_tipo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_tipo is null or p_tipo not in ('perfil', 'reserva') or public.negocio_visible(p_salon) is not true then return; end if;
  insert into public.visitas_perfil as v (salon_id, tipo, dia) values (p_salon, p_tipo, (now() at time zone 'America/Panama')::date)
  on conflict (salon_id, dia, tipo) where dia is not null do update set total = v.total + 1 where v.total < 5000;
end $$;
revoke all on function public.registrar_visita(bigint, text) from public;
grant execute on function public.registrar_visita(bigint, text) to anon, authenticated;

drop policy visitas_registrar on public.visitas_perfil;
revoke insert on public.visitas_perfil from anon, authenticated;
