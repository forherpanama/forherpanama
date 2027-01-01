-------------------------------------------------------------------------------
-- Las citas que ya pasaron se cierran solas (Norelis, 1 ene 2027)
--   1. Solicitada y llegó su hora sin respuesta: cancelada por el sistema, motivo «sin_respuesta».
--   2. Confirmada y nadie la inició: el negocio tiene 24 horas desde que termina para decir si la atendió o si la clienta no llegó.
--      Después, cancelada por el sistema, motivo «sin_cierre». Si ya estaba pagada, queda atendida.
--   3. En curso y nadie la terminó: a las 24 horas queda atendida, porque el servicio sí empezó.
--   Lo llama el servidor en cada entrega de avisos (citas_vencer). Lo que venció hace más de 3 días se cierra sin avisos ni correos.
--   Volver atrás: quitar la llamada en server/avisos.mjs; las citas ya cerradas conservan su estado.
-------------------------------------------------------------------------------
alter table public.citas drop constraint citas_cancelada_por_check;
alter table public.citas add constraint citas_cancelada_por_check check (cancelada_por in ('clienta', 'negocio', 'sistema'));
alter table public.citas drop constraint citas_motivo_cancelacion_check;
alter table public.citas add constraint citas_motivo_cancelacion_check
  check (motivo_cancelacion in ('imprevisto', 'no_llego', 'agenda', 'ocupada', 'zona', 'servicio', 'otro', 'sin_respuesta', 'sin_cierre'));

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada', 'cita_reasignada',
  'cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre'));

-- Quién canceló: «sistema» solo lo puede poner el cierre automático
create or replace function public.citas_marcas() returns trigger
language plpgsql set search_path = '' as $$
declare v_antes text; v_venia boolean;
begin
  if tg_op = 'INSERT' then
    new.pagada_en := null; new.cancelada_por := null; new.motivo_cancelacion := null; new.estaba_agendada := false; new.cambio_de_agendada := false;
    -- Solo vale una cita propia, del mismo negocio y todavía abierta
    if new.reprogramada_de is not null then
      select c.estado, c.estado = 'aceptada' or c.cambio_de_agendada into v_antes, v_venia from public.citas c
       where c.id = new.reprogramada_de and new.origen = 'app' and c.clienta_id = new.clienta_id and c.salon_id = new.salon_id and c.estado in ('solicitada', 'aceptada');
      if v_antes is null then new.reprogramada_de := null; else new.cambio_de_agendada := v_venia; end if;
    end if;
    return new;
  end if;
  new.cambio_de_agendada := old.cambio_de_agendada; new.estaba_agendada := old.estaba_agendada;
  new.reprogramada_de := old.reprogramada_de;
  if new.pagada and not old.pagada then new.pagada_en := now();
  elsif not new.pagada then new.pagada_en := null;
  else new.pagada_en := old.pagada_en;
  end if;
  if auth.uid() is not null and new.motivo_cancelacion is distinct from old.motivo_cancelacion and new.motivo_cancelacion in ('sin_respuesta', 'sin_cierre') then
    raise exception 'Ese motivo lo pone For Her' using errcode = '23514';
  end if;
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    new.estaba_agendada := old.estado = 'aceptada' or old.cambio_de_agendada;
    new.cancelada_por := case when auth.uid() is null and new.motivo_cancelacion in ('sin_respuesta', 'sin_cierre') then 'sistema' when auth.uid() = new.clienta_id
      and not exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = auth.uid()) then 'clienta' else 'negocio' end;
    if new.cancelada_por = 'clienta' then new.motivo_cancelacion := null; end if;
  elsif new.estado = 'rechazada' and old.estado <> 'rechazada' then
    -- Las tareas internas (sin sesión) pueden cerrar una solicitud sin motivo; una persona, no
    if new.motivo_cancelacion is null and auth.uid() is not null then
      raise exception 'Indica el motivo del rechazo' using errcode = '23514';
    end if;
  else
    new.cancelada_por := old.cancelada_por; new.motivo_cancelacion := old.motivo_cancelacion;
  end if;
  return new;
end $$;

-- Una solicitud no se acepta después de su hora, una cita terminada ya no la cancela la clienta y la estilista puede cerrar la que olvidó iniciar
create or replace function public.citas_al_cambiar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_es_duena boolean;
  v_es_estilista boolean;
  v_del_negocio constant text[] := array['estado', 'profesional_id', 'pagada', 'metodo_pago', 'llego_tarde_min', 'motivo_cancelacion', 'metodo_preferido'];  -- metodo_preferido tiene su aviso propio abajo
begin
  if auth.uid() is null and current_setting('forher.mantenimiento', true) = 'si' then return new; end if;
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.servicios is distinct from old.servicios
     or new.precio_centavos is distinct from old.precio_centavos
     or new.subtotal_centavos is distinct from old.subtotal_centavos
     or new.descuento_centavos is distinct from old.descuento_centavos
     or new.promocion_id is distinct from old.promocion_id
     or new.codigo_promocion is distinct from old.codigo_promocion
     or new.origen <> old.origen or new.created_at <> old.created_at then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    select old.clienta_id <> auth.uid() and (public.tengo_tarea(old.id) or exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid()))
      into v_es_estilista;

    if v_es_estilista then
      -- La estilista solo inicia y termina sus citas; el cobro y lo demás es del salón.
      if (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado')
         or not ((old.estado = 'aceptada' and new.estado = 'en_curso') or
                 (old.estado = 'en_curso' and new.estado = 'completada') or
                 (old.estado = 'aceptada' and new.estado = 'completada' and coalesce(old.fin, old.inicio + interval '30 minutes') <= now())) then
        raise exception 'Solo puedes iniciar o terminar tus citas' using errcode = '42501';
      end if;
      return new;
    end if;

    -- La clienta puede decir cómo prefiere pagar, sin tocar nada más, mientras la cita siga viva y sin cobrar
    if new.metodo_preferido is distinct from old.metodo_preferido
       and (to_jsonb(new) - 'metodo_preferido') = (to_jsonb(old) - 'metodo_preferido')
       and old.estado in ('solicitada', 'aceptada', 'en_curso') and not old.pagada then
      return new;
    end if;

    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado') then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    if coalesce(old.fin, old.inicio + interval '30 minutes') <= now() then
      raise exception 'Esa cita ya pasó' using errcode = '23514';
    end if;
    return new;
  end if;

  -- El negocio solo toca lo que usa para atender: estado, quién atiende, cobro, llegada tarde y motivo.
  -- Lo que completan los otros disparadores (dirección, marcas de pago) corre después y no pasa por aquí.
  if (to_jsonb(new) - v_del_negocio) is distinct from (to_jsonb(old) - v_del_negocio) then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;
  if new.profesional_id is distinct from old.profesional_id and new.profesional_id is not null
     and not exists (select 1 from public.equipo e where e.id = new.profesional_id and e.salon_id = old.salon_id) then
    raise exception 'Elige a alguien de tu equipo' using errcode = '23514';
  end if;

  -- La preferencia de pago es de la clienta: el negocio la ve, no la cambia
  if new.metodo_preferido is distinct from old.metodo_preferido then
    raise exception 'La preferencia de pago la elige la clienta' using errcode = '42501';
  end if;

  if old.estado = 'solicitada' and new.estado = 'aceptada' and old.inicio <= now() then
    raise exception 'La hora de esta cita ya pasó: no se puede aceptar' using errcode = '23514';
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $function$;

-- Avisos al negocio
create or replace function public.avisar_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_duena text; v_estilista text; v_tipo text; v_datos jsonb; v_cambio boolean := false;
begin
  begin
    if new.origen = 'manual' then return null; end if;
    select owner_id into v_duena from public.salones where id = new.salon_id;
    v_datos := public.datos_aviso_cita(new);
    if tg_op = 'INSERT' then
      v_tipo := case when new.estado = 'solicitada' then 'solicitud' end;
      if new.reprogramada_de is not null then
        v_datos := v_datos || jsonb_build_object('antes', (select c.inicio from public.citas c where c.id = new.reprogramada_de), 'agendada', new.cambio_de_agendada);
      end if;
    elsif new.estado = old.estado then return null;
    elsif new.estado = 'cancelada' and new.cancelada_por = 'sistema' then
      if new.inicio > now() - interval '3 days' then v_tipo := 'cita_' || new.motivo_cancelacion; end if;
    elsif new.estado = 'cancelada' and auth.uid() = new.clienta_id and auth.uid() is distinct from v_duena then
      v_cambio := exists (select 1 from public.citas n where n.reprogramada_de = new.id and n.estado = 'solicitada');
      if not v_cambio then v_tipo := 'cancelo_clienta'; v_datos := v_datos || jsonb_build_object('agendada', new.estaba_agendada); end if;
    end if;
    if v_tipo is not null and v_duena is not null then
      insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
        values (v_duena, new.salon_id, 'negocio', v_tipo, new.id, v_datos) on conflict do nothing;
    end if;
    -- La estilista se entera cuando el salón confirma o se cae una cita suya
    if tg_op = 'UPDATE' and new.profesional_id is not null and (new.estado = 'aceptada' or (new.estado = 'cancelada' and old.estado = 'aceptada' and new.cancelada_por is distinct from 'sistema')) then
      select usuario_id into v_estilista from public.vinculos_pro where equipo_id = new.profesional_id;
      if v_estilista is not null and v_estilista is distinct from v_duena and v_estilista is distinct from auth.uid() then
        insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
          values (v_estilista, new.salon_id, 'estilista', case when new.estado = 'aceptada' then 'cita_asignada' else 'cita_cancelada' end, new.id,
            public.datos_aviso_cita(new) || case when v_cambio then '{"cambio": true}'::jsonb else '{}'::jsonb end) on conflict do nothing;
      end if;
    end if;
    -- Lo que ya se respondió deja de estar pendiente
    if tg_op = 'UPDATE' and old.estado = 'solicitada' then
      update public.notificaciones set leida_en = now() where cita_id = new.id and tipo in ('solicitud', 'recordatorio') and leida_en is null;
    elsif tg_op = 'UPDATE' and new.estado <> 'en_curso' then
      update public.notificaciones set leida_en = now() where cita_id = new.id and tipo = 'cita_por_cerrar' and leida_en is null;
    end if;
  exception when others then raise warning 'aviso de cita %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
create or replace function public.citas_avisar_equipo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'aceptada' and old.estado = 'solicitada' then perform public.avisar_equipo_cita(new.id);
  elsif new.estado = 'cancelada' and old.estado = 'aceptada' and new.origen <> 'manual' and new.cancelada_por is distinct from 'sistema' then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
      select distinct on (v.usuario_id) v.usuario_id, new.salon_id, 'estilista', 'cita_cancelada', new.id, public.datos_aviso_cita(new)
        from public.cita_tareas t join public.vinculos_pro v on v.equipo_id = t.equipo_id join public.salones s on s.id = new.salon_id
       where t.cita_id = new.id and t.equipo_id is distinct from new.profesional_id and v.usuario_id is distinct from s.owner_id on conflict do nothing;
  end if;
  return null;
exception when others then raise warning 'aviso al equipo, cita %: %', new.id, sqlerrm; return null;
end $$;

-- Avisos a la clienta
create or replace function public.avisar_clienta_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  begin
    if new.estado = old.estado or new.clienta_id is null or new.origen = 'manual' or auth.uid() = new.clienta_id then return null; end if;
    if auth.uid() is null and new.inicio < now() - interval '3 days' then return null; end if;   -- cierre automático de algo viejo: sin aviso
    v_tipo := case when new.cancelada_por = 'sistema' then 'cita_' || new.motivo_cancelacion else case new.estado when 'aceptada' then 'cita_confirmada' when 'rechazada' then 'cita_rechazada' when 'cancelada' then 'cita_cancelada' when 'completada' then 'cita_completada' end end;
    if v_tipo is null or not exists (select 1 from auth."user" u where u.id = new.clienta_id) then return null; end if;
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, enviada_en)
      select new.clienta_id, s.id, 'clienta', v_tipo, new.id, jsonb_build_object('negocio', s.nombre, 'inicio', new.inicio), now()
        from public.salones s where s.id = new.salon_id on conflict do nothing;
  exception when others then raise warning 'aviso a la clienta, cita %: %', new.id, sqlerrm;
  end;
  return null;
end $$;

-- Cierra lo que venció y devuelve las solicitudes sin respuesta a las que les falta el correo
create function public.citas_vencer(p_max int default 100) returns setof public.citas
language plpgsql security definer set search_path = '' as $$
declare c public.citas; v_max int := least(greatest(p_max, 1), 500);
begin
  perform set_config('request.jwt.claims', '', true);   -- lo hace el sistema, no una cuenta: auth.uid() queda vacío
  perform set_config('forher.mantenimiento', 'si', true);
  update public.citas x set estado = 'cancelada', motivo_cancelacion = 'sin_respuesta'
   where x.id in (select y.id from public.citas y where y.estado = 'solicitada' and y.inicio <= now() order by y.inicio limit v_max for update skip locked);
  update public.citas x set estado = 'completada'
   where x.id in (select y.id from public.citas y where (y.estado = 'en_curso' or y.estado = 'aceptada' and y.pagada)
                     and coalesce(y.fin, y.inicio + interval '30 minutes') <= now() - interval '24 hours' order by y.inicio limit v_max for update skip locked);
  update public.citas x set estado = 'cancelada', motivo_cancelacion = 'sin_cierre'
   where x.id in (select y.id from public.citas y where y.estado = 'aceptada' and not y.pagada
                     and coalesce(y.fin, y.inicio + interval '30 minutes') <= now() - interval '24 hours' order by y.inicio limit v_max for update skip locked);
  perform set_config('forher.mantenimiento', '', true);

  -- Media hora después de terminar, una sola vez: «¿La atendiste?»
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
    select s.owner_id, s.id, 'negocio', 'cita_por_cerrar', y.id, public.datos_aviso_cita(y)
      from public.citas y join public.salones s on s.id = y.salon_id
     where y.estado = 'aceptada' and y.origen = 'app' and s.owner_id is not null
       and coalesce(y.fin, y.inicio + interval '30 minutes') between now() - interval '24 hours' and now() - interval '30 minutes'
    on conflict do nothing;

  for c in
    select x.* from public.citas x
     where x.estado = 'cancelada' and x.motivo_cancelacion = 'sin_respuesta' and x.origen = 'app' and x.inicio > now() - interval '24 hours'
       and not exists (select 1 from public.correos_cita k where k.cita_id = x.id and k.tipo in ('rechazada', 'cambio_rechazado'))
     order by x.inicio limit 20 for update of x skip locked
  loop
    insert into public.correos_cita (cita_id, tipo) values (c.id, case when c.cambio_de_agendada then 'cambio_rechazado' else 'rechazada' end) on conflict do nothing;
    if found then return next c; end if;
  end loop;
end $$;
revoke all on function public.citas_vencer(int) from public, anon, authenticated;
grant execute on function public.citas_vencer(int) to service_role;
comment on function public.citas_vencer(int) is 'Cierra las citas cuya hora pasó. Solo la usa el servidor.';

-- La limpieza de direcciones corre igual, como sistema
create or replace function public.vencer_direcciones() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform set_config('request.jwt.claims', '', true);   -- lo hace el sistema, no una cuenta: auth.uid() queda vacío
  perform set_config('forher.mantenimiento', 'si', true);
  update public.citas c set direccion_servicio = public.barrio_de(d.direccion, c.clienta_id), destino_lat = null, destino_lng = null
    from public.citas_direccion d where d.cita_id = c.id and c.fin < now() - interval '7 days';
  delete from public.citas_direccion d using public.citas c where c.id = d.cita_id and c.fin < now() - interval '7 days';
  get diagnostics n = row_count;
  perform set_config('forher.mantenimiento', '', true);
  return n;
end $$;
revoke all on function public.vencer_direcciones() from public, anon, authenticated;
grant execute on function public.vencer_direcciones() to service_role;

-- Administración: lo que cerró el sistema no cuenta como cancelación de la clienta
create or replace function public.cifras_negocio(p_salon bigint, p_desde timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'citas', count(*),
    'atendidas', count(*) filter (where estado = 'completada'),
    'pendientes', count(*) filter (where estado in ('aceptada', 'en_curso') or (estado = 'solicitada' and inicio > now())),
    'sin_respuesta', count(*) filter (where estado = 'solicitada' and inicio <= now() or motivo_cancelacion = 'sin_respuesta'),
    'rechazadas', count(*) filter (where estado = 'rechazada'),
    'canceladas_negocio', count(*) filter (where estado = 'cancelada' and (cancelada_por = 'negocio' or motivo_cancelacion = 'sin_cierre')),
    'canceladas_otras', count(*) filter (where estado = 'cancelada' and coalesce(cancelada_por, 'clienta') = 'clienta'),
    'no_llego', count(*) filter (where estado = 'no_show'),
    'cobrado', coalesce(sum(precio_centavos) filter (where pagada), 0),
    'por_cobrar', count(*) filter (where estado = 'completada' and not pagada))
  from public.citas where salon_id = p_salon and inicio >= p_desde
$$;
create or replace function public.admin_inicio(p_dias int default 7) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_dias int := least(greatest(p_dias, 1), 365); v_desde timestamptz;
begin
  perform public.exigir_administradora();
  v_desde := ((now() at time zone 'America/Panama')::date - (v_dias - 1))::timestamp at time zone 'America/Panama';
  return jsonb_build_object(
    'estados', (select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb) from (select estado, count(*) n from public.citas where created_at >= v_desde group by estado) e),
    'cobrado', (select coalesce(sum(precio_centavos), 0) from public.citas where pagada_en >= v_desde),
    'cobros', (select count(*) from public.citas where pagada_en >= v_desde),
    'metodos', (select coalesce(jsonb_object_agg(metodo_pago, t), '{}'::jsonb) from (select metodo_pago, sum(precio_centavos) t from public.citas where pagada_en >= v_desde and metodo_pago is not null group by metodo_pago) m),
    'por_dia', (select jsonb_agg(jsonb_build_object('dia', d::date,
                   'pedidas', (select count(*) from public.citas where (created_at at time zone 'America/Panama')::date = d::date),
                   'atendidas', (select count(*) from public.citas where estado = 'completada' and (inicio at time zone 'America/Panama')::date = d::date)) order by d)
                  from generate_series((now() at time zone 'America/Panama')::date - (v_dias - 1), (now() at time zone 'America/Panama')::date, interval '1 day') d),
    'negocios', (select jsonb_object_agg(tipo, x) from (select tipo, jsonb_build_object('total', count(*), 'disponibles', count(*) filter (where activo and verificado),
                   'apagados', count(*) filter (where not activo and verificado), 'suspendidos', count(*) filter (where not verificado)) x from public.salones group by tipo) q),
    'cuentas', (select count(*) from auth."user"),
    'cuentas_nuevas', (select count(*) from auth."user" where "createdAt" >= v_desde),
    'atender', jsonb_build_object(
      'reportes', (select count(*) from public.reportes where estado <> 'resuelto'),
      'seguridad', (select count(*) from public.reportes where estado <> 'resuelto' and tipo = 'seguridad'),
      'certificados', (select count(*) from public.servicios_salon ss where ss.revision = 'en_revision' and exists (select 1 from public.certificados c where c.salon_id = ss.salon_id and c.servicio_clave = ss.servicio_clave)),
      'sin_respuesta', (select count(*) from public.citas where (estado = 'solicitada' and inicio <= now() or motivo_cancelacion = 'sin_respuesta') and created_at >= v_desde),
      'esperando', (select count(*) from public.citas where estado = 'solicitada' and inicio > now() and created_at < now() - interval '12 hours'),
      'por_cobrar', (select count(*) from public.citas where estado = 'completada' and not pagada and inicio >= v_desde)));
end $$;
create or replace function public.admin_seguimiento() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return jsonb_build_object(
    'negocios', (select coalesce(jsonb_agg(to_jsonb(x) order by x.orden, x.promedio), '[]'::jsonb) from (
      select n.*, case when n.resenas >= 5 and n.promedio < 3.5 then 'revision' when (n.resenas >= 5 and n.promedio < 4) or n.bajas >= 3 then 'plan' else 'atencion' end as nivel,
             case when n.resenas >= 5 and n.promedio < 3.5 then 0 when (n.resenas >= 5 and n.promedio < 4) or n.bajas >= 3 then 1 else 2 end as orden
        from (select s.id, s.nombre, s.tipo, count(r.id) as resenas, round(avg(r.estrellas), 1) as promedio,
                     count(*) filter (where r.estrellas <= 2) as bajas, count(*) filter (where r.estrellas <= 2 and r.respuesta_salon is null) as sin_responder, max(r.created_at) as ultima
                from public.salones s join public.resenas r on r.salon_id = s.id and r.visible and r.created_at > now() - interval '90 days'
               group by s.id) n
       where n.bajas > 0 or (n.resenas >= 5 and n.promedio < 4.5)) x),
    'clientas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.no_llego desc, x.canceladas desc), '[]'::jsonb) from (
      select u.id, u.name as nombre, u.email as correo, a.no_llego, a.canceladas, case when a.no_llego >= 3 then 'revision' else 'atencion' end as nivel
        from (select clienta_id, count(*) filter (where estado = 'no_show') as no_llego, count(*) filter (where estado = 'cancelada' and coalesce(cancelada_por, 'clienta') = 'clienta') as canceladas
                from public.citas where origen = 'app' and inicio > now() - interval '180 days' group by clienta_id) a join auth."user" u on u.id = a.clienta_id
       where a.no_llego >= 2) x));
end $$;
create or replace function public.admin_cuentas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.creada desc), '[]'::jsonb) from (
    select u.id, u.name as nombre, u.email as correo, u."emailVerified" as verificado, u."createdAt" as creada,
           case when exists (select 1 from public.administradoras a where a.usuario_id = u.id) then 'administracion'
                when exists (select 1 from public.salones s where s.owner_id = u.id and s.tipo = 'salon') then 'salon'
                when exists (select 1 from public.salones s where s.owner_id = u.id) then 'independiente'
                when exists (select 1 from public.vinculos_pro v where v.usuario_id = u.id) then 'estilista'
                else 'clienta' end as tipo,
           (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre)), '[]'::jsonb) from public.salones s where s.owner_id = u.id) as negocios,
           (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre)), '[]'::jsonb) from public.vinculos_pro v join public.salones s on s.id = v.salon_id
             where v.usuario_id = u.id and s.owner_id is distinct from u.id) as equipos,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app') as citas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'completada') as atendidas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'cancelada' and coalesce(c.cancelada_por, 'clienta') = 'clienta') as canceladas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'no_show') as no_llego,
           (select k.motivo from public.cuentas_suspendidas k where k.usuario_id = u.id) as suspension
      from auth."user" u order by u."createdAt" desc limit 2000) x);
end $$;
