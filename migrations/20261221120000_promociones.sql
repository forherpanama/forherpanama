-- Promociones, cupones y tarjetas de regalo con código.
-- El navegador nunca decide el descuento: el servidor valida el código y lo
-- calcula al crear la cita. Los códigos privados (cupones y tarjetas de regalo)
-- no se pueden leer desde la app: solo se validan con la función validar_codigo.

create table public.promociones (
  id bigint generated always as identity primary key,
  salon_id bigint references public.salones(id) on delete cascade,  -- null = de For Her, vale en todos los salones
  codigo text not null unique check (codigo = upper(codigo) and codigo ~ '^[A-Z0-9-]{4,24}$'),
  tipo text not null check (tipo in ('oferta_relampago', 'promo_mes', 'cupon', 'tarjeta_regalo')),
  titulo text not null,
  descripcion text not null default '',
  servicios text[] not null default '{}',                 -- vacío = cualquier servicio
  descuento_tipo text not null check (descuento_tipo in ('porcentaje', 'monto', 'precio_fijo', 'saldo')),
  valor integer not null default 0 check (valor >= 0),     -- % o centavos según el tipo
  saldo_centavos integer check (saldo_centavos >= 0),       -- solo tarjetas de regalo
  minimo_centavos integer not null default 0,
  solo_primera_cita boolean not null default false,
  solo_domicilio boolean not null default false,
  dias_semana integer[] not null default '{}',             -- 0 domingo … 6 sábado; vacío = todos
  hora_desde time,
  hora_hasta time,
  valida_desde date not null default current_date,
  valida_hasta date,
  usos_max integer,                                         -- total; null = sin límite
  usos_por_clienta integer not null default 1,
  publica boolean not null default true,                    -- se muestra en la pestaña Promociones
  activa boolean not null default true,
  para_nombre text,                                         -- tarjeta de regalo: a quién se regala
  created_at timestamptz not null default now(),
  check ((tipo = 'tarjeta_regalo') = (descuento_tipo = 'saldo')),
  check (tipo <> 'tarjeta_regalo' or (saldo_centavos is not null and not publica)),
  check (descuento_tipo <> 'porcentaje' or valor between 1 and 100)
);
alter table public.promociones enable row level security;
grant select on public.promociones to anon, authenticated;
grant insert, update, delete on public.promociones to authenticated;
-- Cualquiera ve las promociones públicas y vigentes; la dueña ve y maneja las de su salón.
create policy promociones_publicas on public.promociones for select to anon, authenticated
  using (publica and activa and (valida_hasta is null or valida_hasta >= current_date));
create policy promociones_duena on public.promociones for all to authenticated
  using (salon_id is not null and exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (salon_id is not null and exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

create table public.canjes (
  id bigint generated always as identity primary key,
  promocion_id bigint not null references public.promociones(id) on delete cascade,
  cita_id bigint not null unique references public.citas(id) on delete cascade,
  salon_id bigint not null references public.salones(id) on delete cascade,
  clienta_id text not null,
  descuento_centavos integer not null check (descuento_centavos >= 0),
  estado text not null default 'aplicado' check (estado in ('aplicado', 'anulado')),
  created_at timestamptz not null default now()
);
create index canjes_promo_idx on public.canjes (promocion_id, estado);
alter table public.canjes enable row level security;
grant select on public.canjes to authenticated;
create policy canjes_ver on public.canjes for select to authenticated
  using (clienta_id = (select auth.uid())
         or exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

-- Billetera de la clienta: códigos que guardó (Perfil › Mis cupones y tarjetas)
create table public.cupones_clienta (
  clienta_id text not null default auth.uid(),
  promocion_id bigint not null references public.promociones(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (clienta_id, promocion_id)
);
alter table public.cupones_clienta enable row level security;
grant select, delete on public.cupones_clienta to authenticated;
create policy cupones_propios on public.cupones_clienta for all to authenticated
  using (clienta_id = (select auth.uid()));

alter table public.citas
  add column codigo_promocion text,
  add column promocion_id bigint references public.promociones(id),
  add column descuento_centavos integer not null default 0 check (descuento_centavos >= 0),
  add column subtotal_centavos integer;

-------------------------------------------------------------------------------
-- validar_codigo: revisa un código y, si se dan salón, servicios y hora,
-- calcula el descuento. Devuelve solo lo que la clienta puede saber.
-------------------------------------------------------------------------------
create function public.validar_codigo(
  p_codigo text, p_salon bigint default null, p_servicios text[] default '{}',
  p_inicio timestamptz default null, p_modalidad text default 'salon'
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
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
  if not found or not p.activa then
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
end $$;
revoke execute on function public.validar_codigo(text, bigint, text[], timestamptz, text) from public;
grant execute on function public.validar_codigo(text, bigint, text[], timestamptz, text) to anon, authenticated;

-- Guardar un código en la billetera de la clienta (lo valida primero)
create function public.guardar_codigo(p_codigo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r jsonb;
begin
  if (select auth.uid()) is null then return jsonb_build_object('valido', false, 'motivo', 'Inicia sesión para guardar códigos.'); end if;
  r := public.validar_codigo(p_codigo);
  if (r ->> 'valido')::boolean then
    insert into public.cupones_clienta (clienta_id, promocion_id) values ((select auth.uid()), (r ->> 'promocion_id')::bigint)
      on conflict do nothing;
  end if;
  return r;
end $$;
revoke execute on function public.guardar_codigo(text) from public;
grant execute on function public.guardar_codigo(text) to authenticated;

-- Lo que la clienta tiene guardado, con su estado actual
create function public.mis_cupones() returns setof jsonb
language sql stable security definer set search_path = ''
as $$
  select public.validar_codigo(p.codigo) || jsonb_build_object('codigo', p.codigo, 'titulo', p.titulo, 'tipo', p.tipo)
    from public.cupones_clienta cc join public.promociones p on p.id = cc.promocion_id
   where cc.clienta_id = (select auth.uid())
   order by cc.created_at desc
$$;
revoke execute on function public.mis_cupones() from public;
grant execute on function public.mis_cupones() to authenticated;

-------------------------------------------------------------------------------
-- Al crear la cita: el código se valida y el descuento se aplica en el servidor
-------------------------------------------------------------------------------
create or replace function public.citas_al_crear() returns trigger
language plpgsql set search_path = public, pg_temp as $$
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
end $$;

-- Registrar el canje (y descontar saldo de la tarjeta de regalo) después de crear la cita
create function public.citas_registrar_canje() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.promocion_id is not null then
    insert into public.canjes (promocion_id, cita_id, salon_id, clienta_id, descuento_centavos)
    values (new.promocion_id, new.id, new.salon_id, new.clienta_id, new.descuento_centavos);
    update public.promociones set saldo_centavos = saldo_centavos - new.descuento_centavos
     where id = new.promocion_id and tipo = 'tarjeta_regalo';
  end if;
  return null;
end $$;
create trigger citas_registrar_canje after insert on public.citas
  for each row execute function public.citas_registrar_canje();

-- Si la cita se cancela o se rechaza, el código vuelve a estar disponible (y el saldo regresa)
create function public.citas_anular_canje() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.promocion_id is not null and new.estado in ('cancelada', 'rechazada') and old.estado not in ('cancelada', 'rechazada') then
    update public.canjes set estado = 'anulado' where cita_id = new.id and estado = 'aplicado';
    if found then
      update public.promociones set saldo_centavos = saldo_centavos + new.descuento_centavos
       where id = new.promocion_id and tipo = 'tarjeta_regalo';
    end if;
  end if;
  return null;
end $$;
create trigger citas_anular_canje after update of estado on public.citas
  for each row execute function public.citas_anular_canje();

-- Los datos de la promoción de una cita no se pueden cambiar después de reservar
create or replace function public.citas_al_cambiar() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_es_duena boolean;
begin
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
    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado') then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $$;

-- Citas anteriores: subtotal = precio
alter table public.citas disable trigger citas_al_cambiar;
update public.citas set subtotal_centavos = precio_centavos where subtotal_centavos is null;
alter table public.citas enable trigger citas_al_cambiar;

-------------------------------------------------------------------------------
-- Promociones de ejemplo para probar (demo)
-------------------------------------------------------------------------------
insert into public.promociones (salon_id, codigo, tipo, titulo, descripcion, servicios, descuento_tipo, valor, minimo_centavos, solo_primera_cita, solo_domicilio, dias_semana, hora_desde, hora_hasta, valida_hasta, usos_max, publica, saldo_centavos, para_nombre)
values
  (null, 'BIENVENIDA10', 'cupon', '10 % en tu primera cita', 'Cupón de For Her para tu primera cita en cualquier salón o profesional. Un uso por clienta.', '{}', 'porcentaje', 10, 0, true, false, '{}', null, null, current_date + 180, null, true, null, null),
  (null, 'DOMICILIO5', 'cupon', '−$5 en tu primera cita a domicilio', 'Para citas a domicilio de $20 o más con cualquier profesional de For Her.', '{}', 'monto', 500, 2000, true, true, '{}', null, null, current_date + 120, null, true, null, null),
  ((select id from public.salones where nombre = 'Casa Lirio'), 'LIRIOPEDI', 'oferta_relampago', '−25 % en pedicura por la tarde', 'Oferta relámpago de Casa Lirio: pedicura con 25 % de descuento de 15:00 a 18:00.', '{pedicura}', 'porcentaje', 25, 0, false, false, '{}', '15:00', '18:00', current_date + 14, 30, true, null, null),
  ((select id from public.salones where nombre = 'Casa Lirio'), 'LIRIOTINTE', 'promo_mes', 'Tinte a $45 de lunes a jueves', 'Promoción del mes de Casa Lirio: tinte a precio especial de lunes a jueves. No acumulable con otros códigos.', '{tinte}', 'precio_fijo', 4500, 0, false, false, '{1,2,3,4}', null, null, current_date + 30, null, true, null, null),
  ((select id from public.salones where nombre = 'Casa Lirio'), 'LIRIO-REGALO-50', 'tarjeta_regalo', 'Tarjeta de regalo Casa Lirio · $50', 'Saldo para cualquier servicio de Casa Lirio. Se puede usar en varias citas hasta agotar el saldo.', '{}', 'saldo', 0, 0, false, false, '{}', null, null, current_date + 365, null, false, 5000, 'Norelis'),
  ((select id from public.salones where nombre = 'Mariposa Studio'), 'MARIPOSA20', 'promo_mes', '−20 % en manicura y pedicura', 'Promoción del mes de Mariposa Studio en manos y pies.', '{manicura,pedicura}', 'porcentaje', 20, 0, false, false, '{}', null, null, current_date + 30, 50, true, null, null);
