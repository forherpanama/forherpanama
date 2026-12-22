-- Pedir cotizaciones usaba «for update» sobre auth."user", que la plataforma no permite.
create or replace function public.pedir_cotizaciones(p_evento jsonb, p_negocios bigint[]) returns bigint
language plpgsql security definer set search_path = '' as $$
declare yo text := auth.uid(); hoy date := (now() at time zone 'America/Panama')::date; g jsonb; n int := 0; v_id bigint; v_fecha date; c int;
begin
  if yo is null then raise exception 'Inicia sesión' using errcode = '42501'; end if;
  if exists (select 1 from public.cuentas_suspendidas where usuario_id = yo) then raise exception 'Tu cuenta está suspendida' using errcode = '42501'; end if;
  -- Dos toques seguidos no crean dos pedidos por encima del límite.
  -- (La cuenta de la clienta es de la plataforma: no se puede bloquear su fila, así que se usa un candado propio.)
  perform pg_advisory_xact_lock(hashtext('evento:' || yo));
  if (select count(*) from public.solicitudes_evento where clienta_id = yo and estado <> 'cancelada' and fecha >= hoy) >= 5 then
    raise exception 'Tienes 5 eventos activos. Cancela uno para pedir otro.' using errcode = 'P0001';
  end if;
  v_fecha := (p_evento ->> 'fecha')::date;
  if v_fecha is null or v_fecha < hoy + 2 or v_fecha > hoy + 730 then raise exception 'La fecha debe ser dentro de 2 días o más' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_evento -> 'grupos') is distinct from 'array' or jsonb_array_length(p_evento -> 'grupos') not between 1 and 10 then
    raise exception 'Agrega al menos una persona' using errcode = 'P0001';
  end if;
  for g in select * from jsonb_array_elements(p_evento -> 'grupos') loop
    c := (g ->> 'cantidad')::int;
    if coalesce(g ->> 'rol', '') !~ '^[a-z_]{2,20}$' or c is null or c not between 1 and 50 or jsonb_typeof(g -> 'servicios') is distinct from 'array'
       or jsonb_array_length(g -> 'servicios') not between 1 and 6
       or exists (select 1 from jsonb_array_elements_text(g -> 'servicios') k where not exists (select 1 from public.servicios s where s.clave = k)) then
      raise exception 'Revisa las personas y sus servicios' using errcode = 'P0001';
    end if;
    n := n + c;
  end loop;
  if p_evento ->> 'lugar' = 'domicilio' and (char_length(trim(coalesce(p_evento ->> 'direccion', ''))) < 3 or char_length(trim(coalesce(p_evento ->> 'zona', ''))) < 2) then
    raise exception 'Escribe la zona y la dirección' using errcode = 'P0001';
  end if;
  insert into public.solicitudes_evento (clienta_id, tipo, titulo, fecha, hora, lugar, zona, direccion, grupos, personas, prueba, presupuesto_centavos, notas, contacto_nombre, contacto, idioma)
    values (yo, p_evento ->> 'tipo', trim(coalesce(p_evento ->> 'titulo', '')), v_fecha, (p_evento ->> 'hora')::time, p_evento ->> 'lugar',
      trim(coalesce(p_evento ->> 'zona', '')), case when p_evento ->> 'lugar' = 'domicilio' then trim(p_evento ->> 'direccion') else '' end,
      (select jsonb_agg(jsonb_build_object('rol', x ->> 'rol', 'cantidad', (x ->> 'cantidad')::int, 'servicios', x -> 'servicios')) from jsonb_array_elements(p_evento -> 'grupos') x),
      n, coalesce((p_evento ->> 'prueba')::boolean, false), nullif(p_evento ->> 'presupuesto_centavos', '')::int, trim(coalesce(p_evento ->> 'notas', '')),
      trim(coalesce(p_evento ->> 'contacto_nombre', '')), trim(coalesce(p_evento ->> 'contacto', '')), coalesce(p_evento ->> 'idioma', 'es'))
    returning id into v_id;
  perform public.enviar_a_negocios(v_id, p_negocios);
  return v_id;
end $$;

-- Pedirle a más negocios para el mismo evento
create or replace function public.pedir_a_mas(p_solicitud bigint, p_negocios bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.solicitudes_evento where id = p_solicitud and clienta_id = auth.uid() and estado = 'abierta' and fecha > (now() at time zone 'America/Panama')::date) then
    raise exception 'Este evento ya no recibe cotizaciones' using errcode = 'P0001';
  end if;
  perform public.enviar_a_negocios(p_solicitud, p_negocios);
end $$;

-- Los eventos de la clienta con sus cotizaciones. Sin borradores, sin notas internas y sin nombres del equipo.
create or replace function public.mis_eventos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(s) - 'clienta_id' || jsonb_build_object('cotizaciones', (
    select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'salon_id', e.salon_id, 'negocio', l.nombre, 'tipo_negocio', l.tipo, 'telefono', l.telefono, 'yappy', case when e.estado in ('confirmada', 'realizada') then l.yappy end,
        'estado', e.estado, 'cancelado_por', e.cancelado_por)
      || case when e.estado in ('cotizada', 'confirmada', 'realizada', 'no_elegida') and e.cotizada_en is not null then jsonb_build_object(
        'total_centavos', e.total_centavos, 'anticipo_centavos', e.anticipo_centavos, 'anticipo_recibido', e.anticipo_recibido, 'estilistas', e.estilistas,
        'hora_inicio', e.hora_inicio, 'cronograma', e.cronograma, 'mensaje', e.mensaje, 'condiciones', e.condiciones, 'valida_hasta', e.valida_hasta, 'cotizada_en', e.cotizada_en, 'prueba_fecha', e.prueba_fecha,
        'lineas', (select coalesce(jsonb_agg(x - 'quien'), '[]'::jsonb) from jsonb_array_elements(e.detalle) x)) else '{}'::jsonb end
      order by e.id), '[]'::jsonb)
    from public.eventos e join public.salones l on l.id = e.salon_id where e.solicitud_id = s.id)) order by s.fecha, s.id), '[]'::jsonb)
  from public.solicitudes_evento s where s.clienta_id = auth.uid()
$$;
