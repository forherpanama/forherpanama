-------------------------------------------------------------------------------
-- Una cuenta suspendida no abre negocio, no se vincula a un salón, no guarda códigos ni confirma eventos (28 dic 2026)
--   Las reglas por fila ya lo piden en las demás tablas; estas cuatro se escriben desde funciones.
--   Puede seguir entrando, viendo lo suyo y cancelando. Los procesos internos (sin sesión) no cambian.
--   Volver atrás: drop function public.exige_cuenta_activa() cascade;
-------------------------------------------------------------------------------
create function public.exige_cuenta_activa() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.cuenta_activa() then
    raise exception 'Tu cuenta está suspendida' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.exige_cuenta_activa() from public, anon, authenticated;

create trigger salones_a_activa before insert on public.salones for each row execute function public.exige_cuenta_activa();
create trigger vinculo_a_activa before insert on public.vinculos_pro for each row execute function public.exige_cuenta_activa();
create trigger cupones_a_activa before insert on public.cupones_clienta for each row execute function public.exige_cuenta_activa();
create trigger solicitudes_a_activa before update of estado on public.solicitudes_evento for each row
  when (new.estado = 'elegida' and old.estado <> 'elegida') execute function public.exige_cuenta_activa();
