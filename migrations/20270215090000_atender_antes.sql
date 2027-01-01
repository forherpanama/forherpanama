-------------------------------------------------------------------------------
-- Atender una cita antes de su hora (Norelis, 1 ene 2027)
--   Hasta 30 minutos antes se inicia como siempre. Con más anticipación hace falta confirmarlo: atender_ahora()
--   mueve la cita a la hora real, guarda la hora pactada en inicio_agendado, deja libre el espacio anterior y avisa a la clienta.
--   Volver atrás: volver a crear citas_al_cambiar sin las líneas de «forher.adelantar».
-------------------------------------------------------------------------------
alter table public.citas add column inicio_agendado timestamptz;
comment on column public.citas.inicio_agendado is 'Hora pactada, si se atendió antes. La pone atender_ahora(); nadie la escribe desde las apps.';

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada', 'cita_reasignada',
  'cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre', 'cita_adelantada'));
alter table public.correos_cita drop constraint correos_cita_tipo_check;
alter table public.correos_cita add constraint correos_cita_tipo_check
  check (tipo in ('confirmada', 'cancelada', 'cancelada_clienta', 'reprogramada', 'cambio_rechazado', 'recordatorio', 'solicitada', 'rechazada', 'adelantada'));

do $$ declare v text := pg_get_functiondef('public.citas_al_cambiar()'::regprocedure); w text;
begin
  w := replace(v, E'''si'' then return new; end if;\n', E'''si'' then return new; end if;
  if current_setting(''forher.adelantar'', true) = old.id::text then return new; end if;   -- ya lo revisó atender_ahora()
  if old.estado = ''aceptada'' and new.estado in (''en_curso'', ''completada'') and old.inicio > now() + interval ''30 minutes'' then
    raise exception ''Esta cita es más tarde. Confirma que la atiendes ahora.'' using errcode = ''23514'';
  end if;
');
  if w = v then raise exception 'citas_al_cambiar cambió: revisar'; end if;
  execute w;
  v := pg_get_functiondef('public.citas_marcas()'::regprocedure);
  w := replace(v, 'new.cambio_de_agendada := false;', 'new.cambio_de_agendada := false; new.inicio_agendado := null;');
  if w = v then raise exception 'citas_marcas cambió: revisar'; end if;
  execute w;
end $$;

create function public.atender_ahora(p_cita bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.citas; v_duena text; v_nombre text; v_salto interval;
begin
  select * into c from public.citas x where x.id = p_cita for update;
  select s.owner_id, s.nombre into v_duena, v_nombre from public.salones s where s.id = c.salon_id;
  -- La dueña, o la colaboradora que tiene un servicio en la cita; nunca la clienta
  if c.id is null or auth.uid() is null or not (v_duena is not distinct from auth.uid() or (c.clienta_id is distinct from auth.uid() and (public.tengo_tarea(c.id)
       or exists (select 1 from public.vinculos_pro v where v.equipo_id = c.profesional_id and v.usuario_id = auth.uid())))) then
    raise exception 'Esa cita no es tuya' using errcode = '42501';
  end if;
  if c.estado <> 'aceptada' then raise exception 'Solo se puede iniciar una cita confirmada' using errcode = '23514'; end if;
  if c.inicio <= now() + interval '30 minutes' then
    update public.citas set estado = 'en_curso' where id = c.id;
    return;
  end if;

  perform pg_advisory_xact_lock(7701, c.salon_id::int);
  v_salto := c.inicio - now();
  update public.cita_tareas set inicio = inicio - v_salto, fin = fin - v_salto where cita_id = c.id;
  perform set_config('forher.adelantar', c.id::text, true);
  update public.citas set estado = 'en_curso', inicio = inicio - v_salto, fin = fin - v_salto, inicio_agendado = c.inicio where id = c.id;
  perform set_config('forher.adelantar', '', true);

  -- Lo que le recordaba la hora anterior ya no vale
  update public.notificaciones set leida_en = now() where cita_id = c.id and rol = 'clienta' and tipo in ('cita_recordatorio', 'cita_confirmada') and leida_en is null;
  if c.origen <> 'manual' then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, enviada_en)
      select u.id, c.salon_id, 'clienta', 'cita_adelantada', c.id, jsonb_build_object('negocio', v_nombre, 'inicio', c.inicio), now()
        from auth."user" u where u.id = c.clienta_id on conflict do nothing;
  end if;
end $$;
revoke all on function public.atender_ahora(bigint) from public, anon;
grant execute on function public.atender_ahora(bigint) to authenticated;
comment on function public.atender_ahora(bigint) is 'Inicia una cita confirmada aunque falte para su hora: la mueve a este momento y libera su espacio.';
