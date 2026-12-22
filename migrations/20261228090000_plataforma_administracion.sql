-- Plataforma de administración de For Her (/admin/).
-- Todo pasa por funciones que comprueban primero que la cuenta es de administración, y cada cambio queda registrado.

create function public.exigir_administradora() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
end $$;
revoke all on function public.exigir_administradora() from public, anon;
grant execute on function public.exigir_administradora() to authenticated;

-------------------------------------------------------------------------------
-- 1 · Suspensiones y registro de actividad
-------------------------------------------------------------------------------
-- Negocio suspendido = «verificado» en false: sale de la app y no recibe reservas. La dueña ve el motivo.
create table public.negocios_suspendidos (
  salon_id   bigint primary key references public.salones(id) on delete cascade,
  motivo     text not null check (char_length(motivo) between 5 and 300),
  created_at timestamptz not null default now()
);
alter table public.negocios_suspendidos enable row level security;
revoke all on public.negocios_suspendidos from anon, authenticated;
grant select on public.negocios_suspendidos to authenticated;
create policy negocios_suspendidos_duena on public.negocios_suspendidos for select to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

-- Cuenta suspendida = puede entrar y ver lo suyo, pero no pedir citas nuevas.
create table public.cuentas_suspendidas (
  usuario_id text primary key references auth."user"(id) on delete cascade,
  motivo     text not null check (char_length(motivo) between 5 and 300),
  created_at timestamptz not null default now()
);
alter table public.cuentas_suspendidas enable row level security;
revoke all on public.cuentas_suspendidas from anon, authenticated;
grant select on public.cuentas_suspendidas to authenticated;
create policy cuentas_suspendidas_propia on public.cuentas_suspendidas for select to authenticated
  using (usuario_id = (select auth.uid()));

create table public.admin_actividad (
  id       bigint generated always as identity primary key,
  admin_id text references auth."user"(id) on delete set null,
  accion   text not null,
  objeto   text not null default '',
  detalle  text not null default '',
  en       timestamptz not null default now()
);
create index admin_actividad_en_idx on public.admin_actividad (en desc);
alter table public.admin_actividad enable row level security;
revoke all on public.admin_actividad from anon, authenticated;

create or replace function public.citas_disponible() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.cuentas_suspendidas where usuario_id = auth.uid()) then
    raise exception 'Tu cuenta está suspendida' using errcode = '42501';
  end if;
  if not exists (select 1 from public.salones s
                  where s.id = new.salon_id
                    and ((s.activo and s.verificado) or s.owner_id = auth.uid())) then
    raise exception 'No está recibiendo solicitudes nuevas' using errcode = '23514';
  end if;
  return new;
end $$;

-------------------------------------------------------------------------------
-- 2 · Consultas
-------------------------------------------------------------------------------
-- Números de un negocio en un periodo. «Sin respuesta»: pasó la hora y nadie la aceptó.
create function public.cifras_negocio(p_salon bigint, p_desde timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'citas', count(*),
    'atendidas', count(*) filter (where estado = 'completada'),
    'pendientes', count(*) filter (where estado in ('aceptada', 'en_curso') or (estado = 'solicitada' and inicio > now())),
    'sin_respuesta', count(*) filter (where estado = 'solicitada' and inicio <= now()),
    'rechazadas', count(*) filter (where estado = 'rechazada'),
    'canceladas_negocio', count(*) filter (where estado = 'cancelada' and cancelada_por = 'negocio'),
    'canceladas_otras', count(*) filter (where estado = 'cancelada' and cancelada_por is distinct from 'negocio'),
    'no_llego', count(*) filter (where estado = 'no_show'),
    'cobrado', coalesce(sum(precio_centavos) filter (where pagada), 0),
    'por_cobrar', count(*) filter (where estado = 'completada' and not pagada))
  from public.citas where salon_id = p_salon and inicio >= p_desde
$$;
revoke all on function public.cifras_negocio(bigint, timestamptz) from public, anon, authenticated;

create function public.admin_inicio(p_dias int default 7) returns jsonb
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
      'sin_respuesta', (select count(*) from public.citas where estado = 'solicitada' and inicio <= now() and created_at >= v_desde),
      'esperando', (select count(*) from public.citas where estado = 'solicitada' and inicio > now() and created_at < now() - interval '12 hours'),
      'por_cobrar', (select count(*) from public.citas where estado = 'completada' and not pagada and inicio >= v_desde)));
end $$;

create function public.admin_citas(p_dias int default 7, p_estado text default '', p_buscar text default '', p_salon bigint default null, p_usuario text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_desde timestamptz := now() - make_interval(days => least(greatest(p_dias, 1), 365)); v_b text := lower(trim(coalesce(p_buscar, '')));
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.inicio desc), '[]'::jsonb) from (
    select c.id, c.salon_id, s.nombre as negocio, s.tipo, case when cardinality(c.servicios) > 0 then c.servicios else array[c.servicio_clave] end as servicios,
           c.modalidad, c.inicio, c.estado, c.pagada, c.pagada_en, c.metodo_pago, c.precio_centavos, c.descuento_centavos, case when (select p.tipo from public.promociones p where p.id = c.promocion_id) = 'tarjeta_regalo' then 'tarjeta de regalo' else c.codigo_promocion end as codigo_promocion, c.origen, c.created_at as creada,
           c.cancelada_por, c.motivo_cancelacion, c.estado = 'solicitada' and c.inicio <= now() as vencida,
           (select e.nombre from public.equipo e where e.id = c.profesional_id) as estilista,
           (select coalesce(jsonb_agg(jsonb_build_object('estado', h.estado, 'pagada', h.pagada, 'quien', h.quien, 'en', h.en) order by h.id), '[]'::jsonb) from public.citas_historial h where h.cita_id = c.id) as pasos
      from public.citas c join public.salones s on s.id = c.salon_id
     where (c.created_at >= v_desde or c.inicio >= v_desde)
       and (coalesce(p_estado, '') = '' or c.estado = p_estado)
       and (p_salon is null or c.salon_id = p_salon)
       and (p_usuario is null or c.clienta_id = p_usuario)
       and (v_b = '' or position(v_b in lower(s.nombre)) > 0 or c.id::text = v_b)
     order by c.inicio desc limit 200) x);
end $$;

create function public.admin_negocios(p_tipo text, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.nombre), '[]'::jsonb) from (
    select s.id, s.nombre, s.tipo, s.tipo_salon, s.zona_texto, s.color, s.activo, s.verificado, s.es_demo, s.owner_id is not null as con_cuenta, s.created_at,
           public.cifras_negocio(s.id, now() - make_interval(days => least(greatest(p_dias, 1), 365))) as cifras,
           (select round(avg(r.estrellas), 1) from public.resenas r where r.salon_id = s.id and r.visible) as calificacion,
           (select count(*) from public.resenas r where r.salon_id = s.id and r.visible) as resenas,
           (select count(*) from public.servicios_salon v where v.salon_id = s.id and v.activo and v.revision = 'aprobado') as servicios,
           (select count(*) from public.servicios_salon v where v.salon_id = s.id and v.revision = 'en_revision') as en_revision,
           (select count(*) from public.fotos_salon f where f.salon_id = s.id) as fotos,
           (select count(*) from public.promociones p where p.salon_id = s.id and p.activa) as promociones
      from public.salones s where s.tipo = p_tipo) x);
end $$;

create function public.admin_negocio(p_id bigint, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v public.salones;
begin
  perform public.exigir_administradora();
  select * into v from public.salones where id = p_id;
  if not found then raise exception 'Ese negocio no existe' using errcode = 'P0001'; end if;
  return jsonb_build_object(
    'negocio', to_jsonb(v) - 'owner_id',
    'duena', (select jsonb_build_object('id', u.id, 'nombre', u.name, 'correo', u.email) from auth."user" u where u.id = v.owner_id),
    'suspension', (select jsonb_build_object('motivo', n.motivo, 'desde', n.created_at) from public.negocios_suspendidos n where n.salon_id = p_id),
    'cifras', public.cifras_negocio(p_id, now() - make_interval(days => least(greatest(p_dias, 1), 365))),
    'servicios', (select coalesce(jsonb_agg(jsonb_build_object('clave', ss.servicio_clave, 'precio', ss.precio_centavos, 'duracion', ss.duracion_min, 'activo', ss.activo, 'revision', ss.revision, 'en_salon', ss.en_salon, 'a_domicilio', ss.a_domicilio,
                     'atendidas', (select count(*) from public.citas c where c.salon_id = p_id and c.estado = 'completada' and (ss.servicio_clave = any (c.servicios) or c.servicio_clave = ss.servicio_clave))) order by ss.servicio_clave), '[]'::jsonb)
                    from public.servicios_salon ss where ss.salon_id = p_id),
    'equipo', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'nombre', e.nombre, 'especialidad', e.especialidad, 'activo', e.activo, 'relacion', e.relacion,
                     'cuenta', exists (select 1 from public.vinculos_pro k where k.equipo_id = e.id),
                     'atendidas', (select count(*) from public.citas c where c.profesional_id = e.id and c.estado = 'completada')) order by e.nombre), '[]'::jsonb) from public.equipo e where e.salon_id = p_id),
    'promociones', (select coalesce(jsonb_agg(public.promocion_admin(p) order by p.created_at desc), '[]'::jsonb) from public.promociones p where p.salon_id = p_id),
    'resenas', (select coalesce(jsonb_agg(to_jsonb(r) - 'autora_id' - 'salon_id' order by r.created_at desc), '[]'::jsonb) from (select * from public.resenas where salon_id = p_id order by created_at desc limit 100) r));
end $$;

-- El código de una tarjeta de regalo vale dinero: solo se muestran sus últimos caracteres.
create function public.promocion_admin(p public.promociones) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'salon_id', p.salon_id, 'codigo', case when p.tipo = 'tarjeta_regalo' then '…' || right(p.codigo, 3) else p.codigo end,
    'tipo', p.tipo, 'titulo', p.titulo, 'descuento_tipo', p.descuento_tipo, 'valor', p.valor, 'saldo', p.saldo_centavos, 'desde', p.valida_desde, 'hasta', p.valida_hasta,
    'usos_max', p.usos_max, 'activa', p.activa, 'publica', p.publica,
    'negocio', coalesce((select s.nombre from public.salones s where s.id = p.salon_id), 'For Her'),
    'usos', (select count(*) from public.canjes c where c.promocion_id = p.id and c.estado = 'aplicado'),
    'descontado', (select coalesce(sum(c.descuento_centavos), 0) from public.canjes c where c.promocion_id = p.id and c.estado = 'aplicado'))
$$;
revoke all on function public.promocion_admin(public.promociones) from public, anon, authenticated;

create function public.admin_promociones() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(public.promocion_admin(p) order by p.activa desc, p.created_at desc), '[]'::jsonb) from public.promociones p);
end $$;

create function public.admin_resenas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select r.id, r.cita_id, r.salon_id, s.nombre as negocio, r.autora_nombre, r.estrellas, r.etiquetas, r.comentario, r.respuesta_salon, r.visible, r.created_at
      from public.resenas r join public.salones s on s.id = r.salon_id order by r.created_at desc limit 300) x);
end $$;

create function public.admin_cuentas() returns jsonb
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
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app') as citas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'completada') as atendidas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'cancelada' and c.cancelada_por is distinct from 'negocio') as canceladas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'no_show') as no_llego,
           (select k.motivo from public.cuentas_suspendidas k where k.usuario_id = u.id) as suspension
      from auth."user" u order by u."createdAt" desc limit 2000) x);
end $$;

create function public.admin_reportes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.creado desc), '[]'::jsonb) from (
    select r.id, r.tipo, r.detalle, r.estado, r.created_at as creado, r.cita_id, r.usuario_id, u.email as correo, u.name as nombre, c.salon_id, s.nombre as negocio
      from public.reportes r join auth."user" u on u.id = r.usuario_id
      left join public.citas c on c.id = r.cita_id left join public.salones s on s.id = c.salon_id
     order by r.created_at desc limit 300) x);
end $$;

create function public.admin_ver_actividad() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc), '[]'::jsonb) from (
    select a.id, a.accion, a.objeto, a.detalle, a.en, coalesce(u.name, u.email, 'Cuenta eliminada') as quien
      from public.admin_actividad a left join auth."user" u on u.id = a.admin_id order by a.id desc limit 300) x);
end $$;

-------------------------------------------------------------------------------
-- 3 · Acciones: una sola puerta, con lista cerrada y registro
-------------------------------------------------------------------------------
create function public.admin_accion(p_accion text, p_id text, p_datos jsonb default '{}') returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_motivo text := trim(coalesce(p_datos ->> 'motivo', ''));
  v_on boolean := coalesce((p_datos ->> 'valor')::boolean, false);
  v_objeto text; v_detalle text := v_motivo; v_antes public.salones; v_desp public.salones;
begin
  perform public.exigir_administradora();
  if p_accion in ('suspender_negocio', 'suspender_cuenta') and char_length(v_motivo) < 5 then
    raise exception 'Escribe el motivo' using errcode = 'P0001';
  end if;
  case p_accion
    when 'suspender_negocio' then
      update public.salones set verificado = false where id = p_id::bigint returning nombre into v_objeto;
      if v_objeto is not null then
        insert into public.negocios_suspendidos (salon_id, motivo) values (p_id::bigint, left(v_motivo, 300))
          on conflict (salon_id) do update set motivo = excluded.motivo, created_at = now();
      end if;
    when 'reactivar_negocio' then
      update public.salones set verificado = true where id = p_id::bigint returning nombre into v_objeto;
      delete from public.negocios_suspendidos where salon_id = p_id::bigint;
    when 'suspender_cuenta' then
      if exists (select 1 from public.administradoras where usuario_id = p_id) then
        raise exception 'Una cuenta de administración no se suspende desde aquí' using errcode = 'P0001';
      end if;
      select email into v_objeto from auth."user" where id = p_id;
      if v_objeto is not null then
        insert into public.cuentas_suspendidas (usuario_id, motivo) values (p_id, left(v_motivo, 300))
          on conflict (usuario_id) do update set motivo = excluded.motivo, created_at = now();
      end if;
    when 'reactivar_cuenta' then
      select email into v_objeto from auth."user" where id = p_id;
      delete from public.cuentas_suspendidas where usuario_id = p_id;
    when 'servicio_visible' then
      update public.servicios_salon set activo = v_on where salon_id = p_id::bigint and servicio_clave = p_datos ->> 'servicio';
      if found then select nombre into v_objeto from public.salones where id = p_id::bigint; end if;
      v_detalle := (p_datos ->> 'servicio') || case when v_on then ': visible' else ': en pausa' end;
    when 'promocion_activa' then
      update public.promociones set activa = v_on where id = p_id::bigint returning titulo into v_objeto;
      v_detalle := case when v_on then 'activada' else 'en pausa' end;
    when 'resena_visible' then
      update public.resenas set visible = v_on where id = p_id::bigint returning 'Reseña ' || id into v_objeto;
      v_detalle := concat_ws(' · ', case when v_on then 'visible' else 'oculta' end, nullif(v_motivo, ''));
    when 'editar_negocio' then
      select * into v_antes from public.salones where id = p_id::bigint;
      if char_length(trim(coalesce(p_datos ->> 'nombre', v_antes.nombre))) < 2 then raise exception 'Escribe el nombre' using errcode = 'P0001'; end if;
      if coalesce((p_datos ->> 'hora_cierre')::time, v_antes.hora_cierre) <= coalesce((p_datos ->> 'hora_apertura')::time, v_antes.hora_apertura) then
        raise exception 'La hora de cierre debe ser después de la de apertura' using errcode = 'P0001';
      end if;
      update public.salones set
        nombre = trim(coalesce(p_datos ->> 'nombre', nombre)), descripcion = coalesce(p_datos ->> 'descripcion', descripcion),
        direccion = coalesce(p_datos ->> 'direccion', direccion), zona_texto = coalesce(p_datos ->> 'zona_texto', zona_texto),
        telefono = coalesce(p_datos ->> 'telefono', telefono),
        hora_apertura = coalesce((p_datos ->> 'hora_apertura')::time, hora_apertura), hora_cierre = coalesce((p_datos ->> 'hora_cierre')::time, hora_cierre),
        ofrece_salon = coalesce((p_datos ->> 'ofrece_salon')::boolean, ofrece_salon), ofrece_domicilio = coalesce((p_datos ->> 'ofrece_domicilio')::boolean, ofrece_domicilio),
        radio_km = coalesce((p_datos ->> 'radio_km')::numeric, radio_km)
      where id = p_id::bigint returning * into v_desp;
      v_objeto := v_desp.nombre;
      select 'cambió: ' || string_agg(d.key, ', ') into v_detalle from jsonb_each(to_jsonb(v_desp)) d where d.value is distinct from to_jsonb(v_antes) -> d.key;
      v_detalle := coalesce(v_detalle, 'sin cambios');
    else raise exception 'Acción no reconocida' using errcode = 'P0001';
  end case;
  if v_objeto is null then raise exception 'No se encontró' using errcode = 'P0001'; end if;
  insert into public.admin_actividad (admin_id, accion, objeto, detalle) values (auth.uid(), p_accion, v_objeto, coalesce(v_detalle, ''));
end $$;

-- Certificados y reportes ya tenían su función: aquí solo se agrega el registro.
create function public.admin_registrar_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then return null; end if;
  if tg_table_name = 'reportes' then
    if new.estado is distinct from old.estado then insert into public.admin_actividad (admin_id, accion, objeto, detalle) values (auth.uid(), 'reporte', 'Reporte ' || new.id, new.estado); end if;
  elsif new.revision is distinct from old.revision then
    insert into public.admin_actividad (admin_id, accion, objeto, detalle)
      values (auth.uid(), 'certificado', (select nombre from public.salones where id = new.salon_id), new.servicio_clave || ': ' || new.revision);
  end if;
  return null;
end $$;
revoke execute on function public.admin_registrar_cambio() from public, anon, authenticated;
create trigger reportes_admin after update of estado on public.reportes for each row execute function public.admin_registrar_cambio();
create trigger servicios_salon_admin after update of revision on public.servicios_salon for each row execute function public.admin_registrar_cambio();

do $$ declare f text; begin
  foreach f in array array['admin_inicio(int)', 'admin_citas(int,text,text,bigint,text)', 'admin_negocios(text,int)', 'admin_negocio(bigint,int)', 'admin_promociones()',
                           'admin_resenas()', 'admin_cuentas()', 'admin_reportes()', 'admin_ver_actividad()', 'admin_accion(text,text,jsonb)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
