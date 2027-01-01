-- Catálogo completo: 13 servicios más (32 en total). Nadie los ofrece hasta agregarlos y ponerles su precio.
-- Los precios y duraciones del catálogo son solo una sugerencia que cada negocio cambia.
-- No hay tablas nuevas: valen los permisos y las políticas por fila que ya tienen servicios, servicios_salon y certificados.

-- Solo para mayores de 18 años: la app lo avisa y no se piden para un evento, donde puede haber menores
alter table public.servicios add column solo_adultas boolean not null default false;

update public.servicios s set orden = x.orden
  from (values ('peinado', 7), ('pestanas', 4), ('limpieza_facial', 6), ('depilacion_rostro', 7), ('unas_acrilicas', 4), ('diseno_unas', 5),
               ('depilacion_axilas', 3), ('masaje', 7), ('exfoliacion', 9)) as x (clave, orden) where s.clave = x.clave;
insert into public.servicios (clave, zona, orden, precio_base_centavos, duracion_min, solo_adultas) values
  ('keratina',            'cabello',     6, 12000, 180, false),
  ('extensiones',         'cabello',     8, 15000, 180, false),
  ('laminado_cejas',      'rostro',      3,  3000,  45, false),
  ('lifting_pestanas',    'rostro',      5,  4000,  60, false),
  ('depilacion_bozo',     'rostro',      8,   600,  15, false),
  ('unas_gel',            'manos_pies',  3,  3000,  75, false),
  ('retiro_unas',         'manos_pies',  6,  1000,  30, false),
  ('depilacion_brazos',   'cuerpo',      2,  2000,  30, false),
  ('depilacion_bikini',   'cuerpo',      4,  2000,  30, true),
  ('depilacion_intima',   'cuerpo',      5,  3500,  45, true),
  ('depilacion_completa', 'cuerpo',      6,  9000, 150, true),
  ('drenaje_linfatico',   'cuerpo',      8,  6000,  60, false),
  ('bronceado',           'cuerpo',     10,  4500,  45, false);

-------------------------------------------------------------------------------
-- Un solo certificado de depilación vale para todas las zonas
-------------------------------------------------------------------------------
-- Qué certificado pide cada servicio. La app usa la misma regla (certificadoDe, en src/documentos.js)
create function public.certificado_de(p_servicio text) returns text
language sql immutable set search_path = '' as $$
  select case when p_servicio like 'depilacion\_%' then 'depilacion' else p_servicio end
$$;
revoke all on function public.certificado_de(text) from public, anon;
grant execute on function public.certificado_de(text) to authenticated, service_role;

-- Con uno aprobado, otra zona entra aprobada
create or replace function public.servicios_salon_revision() returns trigger
language plpgsql set search_path = '' as $$
declare v_en timestamptz;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'UPDATE' and new.salon_id = old.salon_id and new.servicio_clave = old.servicio_clave then
    new.revision := old.revision;
    new.revision_nota := old.revision_nota;
    new.revision_en := old.revision_en;
    return new;
  end if;
  new.revision := 'aprobado'; new.revision_nota := ''; new.revision_en := null;
  if exists (select 1 from public.salones s where s.id = new.salon_id and s.tipo = 'independiente') then
    select x.revision_en into v_en from public.servicios_salon x
     where x.salon_id = new.salon_id and x.revision = 'aprobado' and x.servicio_clave <> new.servicio_clave
       and public.certificado_de(x.servicio_clave) = public.certificado_de(new.servicio_clave)
     order by x.revision_en nulls last limit 1;
    if found then new.revision_en := v_en; else new.revision := 'en_revision'; end if;
  end if;
  return new;
end $$;

-- Al aprobar un certificado se aprueban todos los servicios que cubre. Al devolverlo, solo el suyo queda por corregir
create or replace function public.revisar_servicio(p_salon bigint, p_servicio text, p_aprobar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_administradora() then
    raise exception 'Solo For Her puede revisar certificados' using errcode = '42501';
  end if;
  if p_aprobar and not exists (select 1 from public.certificados where salon_id = p_salon and servicio_clave = p_servicio) then
    raise exception 'Falta el certificado' using errcode = 'P0001';
  end if;
  if not p_aprobar and trim(coalesce(p_nota, '')) = '' then
    raise exception 'Explica qué falta' using errcode = 'P0001';
  end if;
  update public.servicios_salon
     set revision = case when p_aprobar then 'aprobado' else 'rechazado' end,
         revision_nota = case when p_aprobar then '' else left(trim(p_nota), 300) end,
         revision_en = now()
   where salon_id = p_salon
     and (servicio_clave = p_servicio
          or (p_aprobar and revision <> 'aprobado' and public.certificado_de(servicio_clave) = public.certificado_de(p_servicio)));
  if not found then raise exception 'Ese servicio no existe' using errcode = 'P0001'; end if;
end $$;

-- Un solo aviso por certificado, con todos los servicios que aprobó
create or replace function public.servicio_revisado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.salones; v_claves text[] := array[new.servicio_clave];
begin
  if new.revision = old.revision or new.revision = 'en_revision' then return null; end if;
  select * into v from public.salones where id = new.salon_id;
  if v.tipo <> 'independiente' or v.owner_id is null or (new.revision = 'aprobado' and v.alta = 'en_revision') then return null; end if;
  if new.revision = 'aprobado' then
    select array_agg(x.servicio_clave order by x.servicio_clave) into v_claves from public.servicios_salon x
     where x.salon_id = new.salon_id and x.revision = 'aprobado' and x.revision_en = new.revision_en
       and public.certificado_de(x.servicio_clave) = public.certificado_de(new.servicio_clave);
    if v_claves is null then v_claves := array[new.servicio_clave]; end if;
    if v_claves[1] <> new.servicio_clave then return null; end if;
  end if;
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, datos)
    values (v.owner_id, v.id, 'negocio', 'servicio_' || new.revision, jsonb_build_object('servicios', to_jsonb(v_claves), 'nota', new.revision_nota));
  return null;
end $$;
revoke execute on function public.servicio_revisado() from public, anon, authenticated;

-- Quien ya tenía aprobada una zona y otra esperando: el mismo certificado le sirve
update public.servicios_salon p set revision = 'aprobado', revision_nota = '', revision_en = now()
  from public.salones s
 where s.id = p.salon_id and s.tipo = 'independiente' and p.revision <> 'aprobado' and p.servicio_clave like 'depilacion\_%'
   and exists (select 1 from public.servicios_salon x where x.salon_id = p.salon_id and x.servicio_clave like 'depilacion\_%' and x.revision = 'aprobado');

-------------------------------------------------------------------------------
-- Dos funciones cambian en una sola línea; el resto queda igual
-------------------------------------------------------------------------------
do $$
declare v text; c record;
begin
  for c in select * from (values
    ('public.crear_negocio(jsonb)', 'limit 30 loop', 'limit 60 loop'),  -- el registro guardaba 30 servicios como máximo
    ('public.pedir_cotizaciones(jsonb,bigint[])', 'where s.clave = k)', 'where s.clave = k and not s.solo_adultas)')) as x (f, antes, despues)
  loop
    v := pg_get_functiondef(c.f::regprocedure);
    if position(c.antes in v) = 0 then raise exception 'No se encontró «%» en %', c.antes, c.f; end if;
    execute replace(v, c.antes, c.despues);
  end loop;
end $$;

-------------------------------------------------------------------------------
-- Los negocios de ejemplo ofrecen algunos, para que se vean en la app. Los reales no cambian
-------------------------------------------------------------------------------
with nuevos (clave, base, cada) as (values
  ('keratina', 'tratamiento', 1), ('extensiones', 'peinado', 2), ('laminado_cejas', 'cejas', 1), ('lifting_pestanas', 'pestanas', 1),
  ('depilacion_bozo', 'depilacion_rostro', 1), ('unas_gel', 'unas_acrilicas', 1), ('retiro_unas', 'unas_acrilicas', 1),
  ('depilacion_brazos', 'depilacion_piernas', 1), ('depilacion_bikini', 'depilacion_piernas', 1), ('depilacion_intima', 'depilacion_piernas', 2),
  ('depilacion_completa', 'depilacion_piernas', 2), ('drenaje_linfatico', 'masaje', 1), ('bronceado', 'exfoliacion', 2))
insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, preparacion_min, activo, en_salon, a_domicilio, pide_anticipo, profesionales, revision, revision_en)
select b.salon_id, n.clave, greatest(500, (round(b.precio_centavos::numeric * c.precio_base_centavos / o.precio_base_centavos / 500) * 500)::int), c.duracion_min,
       b.preparacion_min, b.activo, b.en_salon, b.a_domicilio, b.pide_anticipo, b.profesionales, 'aprobado', b.revision_en
  from nuevos n
  join public.servicios c on c.clave = n.clave
  join public.servicios o on o.clave = n.base
  join public.servicios_salon b on b.servicio_clave = n.base and b.revision = 'aprobado' and b.precio_centavos > 0
  join public.salones s on s.id = b.salon_id and s.es_demo
 where s.id % n.cada = 0
on conflict do nothing;

update public.equipo e set especialidades = e.especialidades || array(
    select n.clave from (values ('keratina', 'tratamiento'), ('extensiones', 'peinado'), ('laminado_cejas', 'cejas'), ('lifting_pestanas', 'pestanas'),
      ('depilacion_bozo', 'depilacion_rostro'), ('unas_gel', 'unas_acrilicas'), ('retiro_unas', 'unas_acrilicas'), ('depilacion_brazos', 'depilacion_piernas'),
      ('depilacion_bikini', 'depilacion_piernas'), ('depilacion_intima', 'depilacion_piernas'), ('depilacion_completa', 'depilacion_piernas'),
      ('drenaje_linfatico', 'masaje'), ('bronceado', 'exfoliacion')) as n (clave, base)
     where n.base = any (e.especialidades) and not (n.clave = any (e.especialidades)))
  from public.salones s where s.id = e.salon_id and s.es_demo;
