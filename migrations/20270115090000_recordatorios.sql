-- Recordatorio de la cita a la clienta: un correo y un aviso en su campana, una sola vez, el día antes (24 dic 2026)
alter table public.correos_cita drop constraint correos_cita_tipo_check;
alter table public.correos_cita add constraint correos_cita_tipo_check
  check (tipo in ('confirmada', 'cancelada', 'cancelada_clienta', 'reprogramada', 'cambio_rechazado', 'recordatorio'));
alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio'));

-- Citas confirmadas que empiezan en las próximas 26 horas y aún no se han recordado. Las aparta antes de devolverlas:
-- dos servidores no recuerdan la misma. Entre 7 a. m. y 9 p. m., y no si se confirmó hace menos de 3 horas.
create function public.recordatorios_tomar(p_max int default 20) returns setof public.citas
language plpgsql security definer set search_path = '' as $$
declare c public.citas;
begin
  if (now() at time zone 'America/Panama')::time not between '07:00' and '21:00' then return; end if;
  for c in
    select x.* from public.citas x left join public.perfiles p on p.usuario_id = x.clienta_id
     where x.estado = 'aceptada' and x.origen = 'app' and x.inicio between now() + interval '45 minutes' and now() + interval '26 hours'
       and coalesce((p.avisos ->> 'recordatorio_24h')::boolean, true)
       and not exists (select 1 from public.correos_cita k where k.cita_id = x.id and k.tipo = 'recordatorio')
       and not exists (select 1 from public.citas_historial h where h.cita_id = x.id and h.estado = 'aceptada' and h.en > now() - interval '3 hours')
     order by x.inicio limit least(greatest(p_max, 1), 50) for update of x skip locked
  loop
    insert into public.correos_cita (cita_id, tipo) values (c.id, 'recordatorio') on conflict do nothing;
    if not found then continue; end if;
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, enviada_en)
      select c.clienta_id, s.id, 'clienta', 'cita_recordatorio', c.id, jsonb_build_object('negocio', s.nombre, 'inicio', c.inicio), now()
        from public.salones s join auth."user" u on u.id = c.clienta_id where s.id = c.salon_id on conflict do nothing;
    return next c;
  end loop;
end $$;
revoke all on function public.recordatorios_tomar(int) from public, anon, authenticated;
grant execute on function public.recordatorios_tomar(int) to service_role;
update public.inventario set que_hace = 'Llama al servidor tres veces al día (7 a. m., 12 m. y 6 p. m.) para enviar los recordatorios de citas aunque nadie tenga la app abierta.',
  costo = 'Menos de $0.01 al mes', nota = 'Tres veces al día y no cada 5 minutos: así la base de datos descansa y no se gastan las 100 horas gratuitas del mes.' where id = 'programador';
