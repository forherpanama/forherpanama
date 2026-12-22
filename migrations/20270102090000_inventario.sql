-- Inventario del ecosistema (CMDB) para la administración: qué existe, para qué sirve, de qué depende y en qué estado está.
create table public.inventario (
  id          text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nombre      text not null check (char_length(nombre) between 2 and 80),
  clase       text not null check (clase in ('aplicacion', 'base', 'servicio', 'integracion', 'repositorio', 'dominio', 'equipo')),
  que_hace    text not null default '' check (char_length(que_hace) <= 300),
  estado      text not null default 'activo' check (estado in ('activo', 'revisar', 'apagado', 'planeado', 'retirado')),
  entornos    text[] not null default '{}',
  depende_de  text[] not null default '{}',
  responsable text not null default 'For Her' check (char_length(responsable) <= 80),
  enlace      text not null default '' check (enlace = '' or enlace ~ '^(https://|/)' ),
  costo       text not null default '' check (char_length(costo) <= 120),
  datos       text not null default '' check (char_length(datos) <= 200),
  nota        text not null default '' check (char_length(nota) <= 500),
  orden       int not null default 100,
  revisado_en date,
  actualizado timestamptz not null default now()
);
alter table public.inventario enable row level security;
revoke all on public.inventario from anon, authenticated;

insert into public.inventario (id, nombre, clase, que_hace, estado, entornos, depende_de, enlace, costo, datos, nota, orden, revisado_en) values
  ('app-clientas', 'For Her (app de clientas)', 'aplicacion', 'Reservar en salón o a domicilio, eventos, promociones y perfil.', 'activo', '{preview,production}', '{servidor,backend,mapas}', '/', 'Incluida en Amplify', 'Nombre, correo, celular, direcciones y citas', '', 10, '2026-12-22'),
  ('app-pro', 'For Her Pro', 'aplicacion', 'App de trabajo de independientes y estilistas.', 'activo', '{preview,production}', '{servidor,backend,push}', '/pro/', 'Incluida en Amplify', 'Agenda, clientas de sus citas, certificados', '', 20, '2026-12-22'),
  ('panel-salon', 'Panel web del salón', 'aplicacion', 'Agenda, equipo, servicios, promociones y reportes del salón.', 'activo', '{preview,production}', '{servidor,backend,push}', '/salon/', 'Incluida en Amplify', 'Agenda y clientas del salón', '', 30, '2026-12-22'),
  ('admin', 'Administración', 'aplicacion', 'Operación interna de For Her.', 'activo', '{preview,production}', '{backend,servidor}', '/admin/', 'Incluida en Amplify', 'Acceso a toda la operación', 'Entran solo las cuentas de la tabla administradoras.', 40, '2026-12-22'),
  ('sitio-web', 'Sitio web', 'aplicacion', 'Página pública en español, inglés y portugués, con los textos legales.', 'activo', '{preview,production}', '{servidor,hosting}', '/web/', 'Incluida en Amplify', 'Ninguno', '', 50, '2026-12-22'),
  ('hosting', 'Amazon · Amplify (publicación)', 'servicio', 'Publica las aplicaciones y las sirve por HTTPS, con cortafuegos.', 'activo', '{preview,production}', '{repositorio}', '', 'Según el plan de la cuenta', '', 'Región us-east-2 (Ohio).', 60, '2026-12-22'),
  ('servidor', 'Servidor /api', 'servicio', 'Correos de citas, avisos push y reseñas del sitio.', 'activo', '{preview,production}', '{hosting,backend,correos,push}', '', 'Incluido en Amplify', 'Lee citas y correos para avisar', '', 70, '2026-12-22'),
  ('backend', 'Base de datos y cuentas', 'base', 'PostgreSQL administrado, inicio de sesión y reglas de acceso por fila.', 'activo', '{preview,production}', '{}', '', 'Horas de uso de la base (BCU)', 'Todos los datos de For Her', 'Cada entorno tiene su propia base. Producción se puede restaurar a un momento anterior.', 80, '2026-12-22'),
  ('correos', 'Amazon · SES (correos)', 'servicio', 'Envía desde citas@forherpanama.com.', 'activo', '{preview,production}', '{dominio}', '', 'Por correo enviado', 'Nombre, correo y datos de la cita', 'Una clave distinta por entorno, que solo puede enviar.', 90, '2026-12-22'),
  ('mapas', 'Amazon · Location Service (mapas)', 'servicio', 'Mosaicos del mapa.', 'activo', '{preview,production}', '{}', '', 'Por mosaico cargado', 'Ninguno', 'Clave limitada a los dominios de For Her.', 100, '2026-12-22'),
  ('push', 'Notificaciones push', 'integracion', 'Avisos por los servicios de Google, Apple, Mozilla y Microsoft.', 'activo', '{preview,production}', '{servidor}', '', 'Sin costo', 'Primer nombre, servicio y hora, cifrados', '', 110, '2026-12-22'),
  ('programador', 'Amazon · EventBridge (recordatorios)', 'servicio', 'Llamaría al servidor cada 5 minutos para recordar solicitudes sin respuesta.', 'planeado', '{}', '{servidor}', '', 'Muy bajo; mantiene despierta la base', '', 'Preparado y sin activar.', 120, '2026-12-22'),
  ('repositorio', 'GitHub · forherpanama', 'repositorio', 'Código, migraciones y pruebas.', 'activo', '{preview,production}', '{}', 'https://github.com/forherpanama/forherpanama', 'Sin costo', 'Ninguno', 'Licencia AGPL 3.0.', 130, '2026-12-22'),
  ('dominio', 'forherpanama.com', 'dominio', 'Dominio y correos info@ y citas@.', 'revisar', '{}', '{}', 'https://www.forherpanama.com', 'Renovación anual', '', 'La página pública del dominio sigue en Zoho Sites.', 140, '2026-12-22'),
  ('google-login', 'Entrar con Google', 'integracion', 'Inicio de sesión con cuenta de Google.', 'apagado', '{}', '{backend}', '', 'Sin costo', 'Nombre y correo', 'Apagado por decisión de For Her.', 150, '2026-12-22'),
  ('sms', 'SMS', 'integracion', 'Mensajes de texto a clientas.', 'apagado', '{}', '{servidor}', '', 'Por mensaje', 'Celular', 'Apagado por decisión de For Her.', 160, '2026-12-22');

-- Para qué es cada tabla y qué tipo de dato guarda (después de la barra)
comment on table public.aceptaciones is 'Prueba de quién aceptó qué documento legal, con versión y fecha.|personal';
comment on table public.admin_actividad is 'Registro de lo que hace la administración.|interno';
comment on table public.administradoras is 'Cuentas con permiso de administración.|interno';
comment on table public.ajustes_avisos is 'Canales de aviso que prefiere cada cuenta.|personal';
comment on table public.bloqueos is 'Horas bloqueadas en la agenda del negocio.|negocio';
comment on table public.calificaciones_clienta is 'Calificación interna que el salón da a una clienta.|personal';
comment on table public.canjes is 'Uso de cupones y tarjetas de regalo en citas.|negocio';
comment on table public.certificados is 'Certificados que suben las profesionales.|sensible';
comment on table public.citas is 'Citas: servicios, hora, precio, estado y pago.|personal';
comment on table public.citas_historial is 'Cada cambio de estado de una cita.|interno';
comment on table public.correos_cita is 'Correos de cita ya enviados, para no repetirlos.|interno';
comment on table public.cuentas_suspendidas is 'Cuentas suspendidas y su motivo.|interno';
comment on table public.cupones_clienta is 'Cupones guardados por cada clienta.|personal';
comment on table public.direcciones is 'Direcciones guardadas por las clientas.|sensible';
comment on table public.dispositivos_push is 'Teléfonos y computadoras que aceptaron notificaciones.|personal';
comment on table public.equipo is 'Estilistas de cada salón.|negocio';
comment on table public.eventos is 'Cotizaciones de cada negocio para un evento.|personal';
comment on table public.favoritos is 'Negocios favoritos de cada clienta.|personal';
comment on table public.fotos_salon is 'Fotos de perfil y galería.|negocio';
comment on table public.inventario is 'Este inventario de componentes.|interno';
comment on table public.invitaciones_pro is 'Códigos para vincular estilistas.|interno';
comment on table public.negocios_suspendidos is 'Negocios suspendidos y su motivo.|interno';
comment on table public.notificaciones is 'Bandeja de avisos a los negocios y su entrega.|personal';
comment on table public.nps is 'Opinión de los negocios sobre For Her.|negocio';
comment on table public.perfiles is 'Datos personales y preferencias de cada cuenta.|personal';
comment on table public.promociones is 'Promociones, cupones y tarjetas de regalo.|negocio';
comment on table public.reportes is 'Reportes de ayuda y seguridad.|sensible';
comment on table public.resenas is 'Reseñas de clientas atendidas.|negocio';
comment on table public.salones is 'Negocios: salones e independientes.|negocio';
comment on table public.servicios is 'Catálogo de servicios.|público';
comment on table public.servicios_salon is 'Precio y duración de cada servicio por negocio.|negocio';
comment on table public.solicitudes_evento is 'Eventos que piden las clientas.|personal';
comment on table public.vinculos_pro is 'Qué cuenta es qué estilista.|interno';
comment on table public.visitas_perfil is 'Conteo de visitas a perfiles, sin identidad.|negocio';

-- Lo que se escribió a mano más lo que la base mide en este momento. Nunca devuelve contenido de las tablas.
create function public.admin_inventario() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_tablas jsonb := '[]'::jsonb; r record; n bigint; v_tam bigint;
begin
  perform public.exigir_administradora();
  for r in select c.oid, c.relname, c.relrowsecurity as rls, coalesce(obj_description(c.oid, 'pg_class'), '') as nota,
                  (select count(*) from pg_catalog.pg_policy p where p.polrelid = c.oid) as reglas
             from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by c.relname loop
    execute format('select count(*) from public.%I', r.relname) into n;
    v_tablas := v_tablas || jsonb_build_object('nombre', r.relname, 'filas', n, 'bytes', pg_catalog.pg_total_relation_size(r.oid), 'rls', r.rls, 'reglas', r.reglas,
      'uso', split_part(r.nota, '|', 1), 'dato', split_part(r.nota, '|', 2));
  end loop;
  begin v_tam := pg_catalog.pg_database_size(current_database()); exception when others then v_tam := null; end;
  return jsonb_build_object(
    'medido', now(),
    'motor', jsonb_build_object('version', split_part(current_setting('server_version'), ' ', 1), 'bytes', v_tam, 'tablas', jsonb_array_length(v_tablas),
      'funciones', (select count(*) from pg_catalog.pg_proc where pronamespace = 'public'::regnamespace)),
    'tablas', v_tablas,
    'componentes', (select coalesce(jsonb_agg(to_jsonb(i) order by i.orden, i.nombre), '[]'::jsonb) from public.inventario i),
    'cuentas', (select count(*) from auth."user"),
    'negocios', (select jsonb_build_object('reales', count(*) filter (where not es_demo), 'ejemplo', count(*) filter (where es_demo)) from public.salones),
    'dispositivos', (select coalesce(jsonb_agg(x order by x.n desc), '[]'::jsonb) from (select app, equipo, count(*) as n, max(creado) as ultimo from public.dispositivos_push group by app, equipo) x),
    'avisos', (select jsonb_build_object('creados', count(*), 'entregados', count(*) filter (where enviada_en is not null), 'pendientes', count(*) filter (where enviada_en is null and creada > now() - interval '6 hours'),
        'sin_entregar', count(*) filter (where enviada_en is null and creada <= now() - interval '6 hours'), 'push', coalesce(sum((canales ->> 'push')::int), 0), 'correo', count(*) filter (where canales ->> 'correo' = 'enviado'))
      from public.notificaciones where creada > now() - interval '7 days'));
end $$;
revoke all on function public.admin_inventario() from public, anon;
grant execute on function public.admin_inventario() to authenticated;

create function public.admin_inventario_guardar(p_id text, p_datos jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_dep text[] := array(select distinct jsonb_array_elements_text(coalesce(p_datos -> 'depende_de', '[]'::jsonb)));
        v_ent text[] := array(select distinct jsonb_array_elements_text(coalesce(p_datos -> 'entornos', '[]'::jsonb)));
        v_nuevo boolean;
begin
  perform public.exigir_administradora();
  if p_id = any (v_dep) then raise exception 'Un componente no puede depender de sí mismo' using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(v_dep) x where not exists (select 1 from public.inventario i where i.id = x)) then raise exception 'Uno de los componentes elegidos ya no existe' using errcode = 'P0001'; end if;
  if v_ent <@ array['preview', 'production'] is not true then raise exception 'Entorno desconocido' using errcode = 'P0001'; end if;
  v_nuevo := not exists (select 1 from public.inventario where id = p_id);
  insert into public.inventario as i (id, nombre, clase, que_hace, estado, entornos, depende_de, responsable, enlace, costo, datos, nota, revisado_en)
    values (p_id, trim(p_datos ->> 'nombre'), p_datos ->> 'clase', trim(coalesce(p_datos ->> 'que_hace', '')), p_datos ->> 'estado', v_ent, v_dep, trim(coalesce(p_datos ->> 'responsable', '')),
      trim(coalesce(p_datos ->> 'enlace', '')), trim(coalesce(p_datos ->> 'costo', '')), trim(coalesce(p_datos ->> 'datos', '')), trim(coalesce(p_datos ->> 'nota', '')), (now() at time zone 'America/Panama')::date)
    on conflict (id) do update set nombre = excluded.nombre, clase = excluded.clase, que_hace = excluded.que_hace, estado = excluded.estado, entornos = excluded.entornos, depende_de = excluded.depende_de,
      responsable = excluded.responsable, enlace = excluded.enlace, costo = excluded.costo, datos = excluded.datos, nota = excluded.nota, revisado_en = excluded.revisado_en, actualizado = now();
  insert into public.admin_actividad (admin_id, accion, objeto, detalle) values (auth.uid(), 'inventario', trim(p_datos ->> 'nombre'), case when v_nuevo then 'Agregado' else 'Actualizado: ' || (p_datos ->> 'estado') end);
end $$;
revoke all on function public.admin_inventario_guardar(text, jsonb) from public, anon;
grant execute on function public.admin_inventario_guardar(text, jsonb) to authenticated;
