-------------------------------------------------------------------------------
-- Códigos de descuento y tarjetas de regalo (28 dic 2026)
--   1. Cada código se canjea de a una reserva por vez.
--   2. Las tarjetas de regalo se consultan con sesión y la base completa su código con 10 letras y números al azar.
--   Los códigos ya creados no cambian.
--   Volver atrás: drop function public.tarjeta_con_codigo() cascade; y crear otra vez citas_al_crear() y validar_codigo()
--   sin las líneas del candado 7704 y de la tarjeta sin sesión.
-------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.citas_al_crear()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_lista text[];
  v_precio int;
  v_duracion int;
  v_ofrecidos int;
  v_es_duena boolean;
  v_promo jsonb;
begin
  select coalesce(array_agg(c order by o), '{}') into v_lista
    from (select c, min(o) as o
            from unnest(case when cardinality(new.servicios) > 0 then new.servicios
                             else array[new.servicio_clave] end) with ordinality as x(c, o)
           where c is not null and c <> ''
           group by c) u;
  if cardinality(v_lista) = 0 then
    raise exception 'Elige al menos un servicio' using errcode = '23514';
  end if;
  if cardinality(v_lista) > 6 then
    raise exception 'Máximo 6 servicios por cita' using errcode = '23514';
  end if;

  select count(*), sum(ss.precio_centavos), sum(ss.duracion_min + ss.preparacion_min)
    into v_ofrecidos, v_precio, v_duracion
    from public.servicios_salon ss
   where ss.salon_id = new.salon_id and ss.servicio_clave = any (v_lista);
  if v_ofrecidos <> cardinality(v_lista) then
    raise exception 'El salón no ofrece alguno de esos servicios' using errcode = '23514';
  end if;
  if new.inicio < now() then
    raise exception 'La cita debe ser en el futuro' using errcode = '23514';
  end if;

  select exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  new.servicios := v_lista;
  new.servicio_clave := v_lista[1];
  new.pagada := false;
  new.metodo_pago := null;
  new.cargo_no_show_centavos := null;
  new.llego_tarde_min := null;
  new.subtotal_centavos := v_precio;
  new.descuento_centavos := 0;
  new.promocion_id := null;
  new.fin := new.inicio + make_interval(mins => v_duracion);

  if nullif(trim(coalesce(new.codigo_promocion, '')), '') is not null then
    perform pg_advisory_xact_lock(7704, hashtext(upper(trim(new.codigo_promocion))));   -- una reserva a la vez por código: los usos se cuentan bien
    v_promo := public.validar_codigo(new.codigo_promocion, new.salon_id, v_lista, new.inicio, new.modalidad);
    if not (v_promo ->> 'valido')::boolean then
      raise exception 'Código no válido: %', v_promo ->> 'motivo' using errcode = '23514';
    end if;
    new.codigo_promocion := v_promo ->> 'codigo';
    new.promocion_id := (v_promo ->> 'promocion_id')::bigint;
    new.descuento_centavos := (v_promo ->> 'descuento_centavos')::int;
  else
    new.codigo_promocion := null;
  end if;
  new.precio_centavos := v_precio - new.descuento_centavos;

  if v_es_duena then
    new.origen := 'manual';
    new.estado := 'aceptada';
  else
    new.origen := 'app';
    new.estado := 'solicitada';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.validar_codigo(p_codigo text, p_salon bigint DEFAULT NULL::bigint, p_servicios text[] DEFAULT '{}'::text[], p_inicio timestamp with time zone DEFAULT NULL::timestamp with time zone, p_modalidad text DEFAULT 'salon'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  p public.promociones;
  v_uid text := (select auth.uid());
  v_dia date;
  v_hora time;
  v_base int := 0;
  v_sub int := 0;
  v_desc int := 0;
  v_usos int;
  v_mios int;
  v_salon text;
begin
  select * into p from public.promociones where codigo = upper(trim(coalesce(p_codigo, '')));
  if not found or not p.activa or (v_uid is null and p.tipo = 'tarjeta_regalo') then   -- el saldo de una tarjeta se ve solo con sesión
    return jsonb_build_object('valido', false, 'motivo', 'Ese código no existe o ya no está activo.');
  end if;
  select nombre into v_salon from public.salones where id = p.salon_id;
  if p.valida_hasta is not null and p.valida_hasta < (now() at time zone 'America/Panama')::date then
    return jsonb_build_object('valido', false, 'motivo', 'Este código venció el ' || to_char(p.valida_hasta, 'DD/MM/YYYY') || '.');
  end if;
  if p.tipo = 'tarjeta_regalo' and p.saldo_centavos <= 0 then
    return jsonb_build_object('valido', false, 'motivo', 'Esta tarjeta de regalo ya no tiene saldo.');
  end if;
  select count(*) into v_usos from public.canjes where promocion_id = p.id and estado = 'aplicado';
  if p.usos_max is not null and v_usos >= p.usos_max then
    return jsonb_build_object('valido', false, 'motivo', 'Esta promoción ya se agotó.');
  end if;
  if v_uid is not null and p.tipo <> 'tarjeta_regalo' then
    select count(*) into v_mios from public.canjes where promocion_id = p.id and estado = 'aplicado' and clienta_id = v_uid;
    if v_mios >= p.usos_por_clienta then
      return jsonb_build_object('valido', false, 'motivo', 'Ya usaste este código.');
    end if;
  end if;

  -- Sin datos de la cita: solo informar (billetera / pestaña Promociones)
  if p_salon is null then
    return jsonb_build_object('valido', true, 'promocion_id', p.id, 'codigo', p.codigo, 'tipo', p.tipo, 'titulo', p.titulo,
      'descripcion', p.descripcion, 'salon_id', p.salon_id, 'salon', coalesce(v_salon, 'Todos los salones de For Her'),
      'servicios', p.servicios, 'valida_hasta', p.valida_hasta, 'saldo_centavos', p.saldo_centavos,
      'descuento_tipo', p.descuento_tipo, 'valor', p.valor, 'solo_domicilio', p.solo_domicilio, 'solo_primera_cita', p.solo_primera_cita);
  end if;

  if p.salon_id is not null and p.salon_id <> p_salon then
    return jsonb_build_object('valido', false, 'motivo', 'Este código es solo para ' || v_salon || '.');
  end if;
  if p.solo_domicilio and p_modalidad <> 'domicilio' then
    return jsonb_build_object('valido', false, 'motivo', 'Este código es solo para citas a domicilio.');
  end if;
  if p_inicio is not null then
    v_dia := (p_inicio at time zone 'America/Panama')::date;
    v_hora := (p_inicio at time zone 'America/Panama')::time;
    if v_dia < p.valida_desde or (p.valida_hasta is not null and v_dia > p.valida_hasta) then
      return jsonb_build_object('valido', false, 'motivo', 'La fecha de la cita está fuera de la vigencia del código.');
    end if;
    if cardinality(p.dias_semana) > 0 and not (extract(dow from v_dia)::int = any (p.dias_semana)) then
      return jsonb_build_object('valido', false, 'motivo', 'Este código no aplica ese día de la semana.');
    end if;
    if p.hora_desde is not null and (v_hora < p.hora_desde or v_hora >= p.hora_hasta) then
      return jsonb_build_object('valido', false, 'motivo', 'Este código aplica de ' || to_char(p.hora_desde, 'HH24:MI') || ' a ' || to_char(p.hora_hasta, 'HH24:MI') || '.');
    end if;
  end if;
  if p.solo_primera_cita and v_uid is not null and exists (
       select 1 from public.citas c where c.clienta_id = v_uid and c.estado in ('aceptada', 'en_curso', 'completada', 'no_show')) then
    return jsonb_build_object('valido', false, 'motivo', 'Este código es solo para tu primera cita.');
  end if;

  select coalesce(sum(ss.precio_centavos), 0),
         coalesce(sum(ss.precio_centavos) filter (where cardinality(p.servicios) = 0 or ss.servicio_clave = any (p.servicios)), 0)
    into v_sub, v_base
    from public.servicios_salon ss
   where ss.salon_id = p_salon and ss.servicio_clave = any (p_servicios);
  if v_base = 0 then
    return jsonb_build_object('valido', false, 'motivo', 'Este código no aplica a los servicios elegidos.');
  end if;
  if v_sub < p.minimo_centavos then
    return jsonb_build_object('valido', false, 'motivo', 'La cita debe sumar al menos $' || (p.minimo_centavos / 100) || '.');
  end if;

  v_desc := case p.descuento_tipo
    when 'porcentaje' then round(v_base * p.valor / 100.0)
    when 'monto' then least(p.valor, v_base)
    when 'precio_fijo' then greatest(0, v_base - p.valor)
    when 'saldo' then least(p.saldo_centavos, v_sub)
  end;
  return jsonb_build_object('valido', true, 'promocion_id', p.id, 'codigo', p.codigo, 'tipo', p.tipo, 'titulo', p.titulo,
    'salon', coalesce(v_salon, 'Todos los salones de For Her'), 'subtotal_centavos', v_sub, 'descuento_centavos', v_desc,
    'total_centavos', v_sub - v_desc, 'saldo_centavos', p.saldo_centavos);
end $function$;

create function public.tarjeta_con_codigo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.tipo <> 'tarjeta_regalo' or auth.uid() is null then return new; end if;
  if tg_op = 'UPDATE' and old.tipo = 'tarjeta_regalo' then new.codigo := old.codigo; return new; end if;
  new.codigo := left(regexp_replace(new.codigo, '-[^-]*$', ''), 13) || '-' || upper(left(replace(gen_random_uuid()::text, '-', ''), 10));
  return new;
end $$;
revoke execute on function public.tarjeta_con_codigo() from public, anon, authenticated;
create trigger promociones_codigo_tarjeta before insert or update on public.promociones
  for each row execute function public.tarjeta_con_codigo();
