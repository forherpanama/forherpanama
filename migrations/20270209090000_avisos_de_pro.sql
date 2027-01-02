-------------------------------------------------------------------------------
-- For Her Pro recibe por correo las mismas novedades que la clienta (1 ene 2027)
--   1. Al aceptar una cita, la profesional independiente recibe «Cita agendada» con el resumen.
--      Nace leída y sin push: acaba de aceptarla ella, solo es su constancia por correo.
--   2. Cada cuenta guarda el idioma en que usa la app, para escribirle en ese idioma.
--   Volver atrás: drop trigger citas_z_avisar_agendada on public.citas; drop function public.avisar_cita_agendada();
-------------------------------------------------------------------------------
alter table public.ajustes_avisos add column idioma text not null default 'es' check (idioma in ('es', 'en', 'pt'));
comment on column public.ajustes_avisos.idioma is 'Idioma de los avisos y correos al negocio: el último que usó en la app.';

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada'));

create function public.avisar_cita_agendada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'aceptada' and old.estado = 'solicitada' and new.origen <> 'manual' then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, leida_en, canales)
      select s.owner_id, s.id, 'negocio', 'cita_agendada', new.id,
             public.datos_aviso_cita(new) || coalesce((select jsonb_build_object('antes', c.inicio) from public.citas c where c.id = new.reprogramada_de), '{}'::jsonb), now(), '{"push": 0}'::jsonb
        from public.salones s where s.id = new.salon_id and s.tipo = 'independiente' and s.owner_id is not null
      on conflict do nothing;
  end if;
  return null;
exception when others then raise warning 'aviso de cita agendada %: %', new.id, sqlerrm; return null;
end $$;
revoke all on function public.avisar_cita_agendada() from public, anon, authenticated;
create trigger citas_z_avisar_agendada after update of estado on public.citas for each row execute function public.avisar_cita_agendada();
