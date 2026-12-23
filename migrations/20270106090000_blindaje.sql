-- Blindaje (v79): archivos con contenido verificado, tope de solicitudes y registro de actividad sospechosa.

-------------------------------------------------------------------------------
-- 1 · Archivos: la base mira los primeros bytes, no solo la etiqueta que manda el navegador
-------------------------------------------------------------------------------
-- WebP empieza con RIFF····WEBP, JPEG con FF D8 FF y PDF con %PDF. En base64 cada firma tiene un texto fijo.
create function public.archivo_autentico(p text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare v_pdf text;
begin
  if p is null or p !~ '^data:' then return true; end if;   -- ruta propia (/fotos/…): la valida la regla de la tabla
  if p ~ '^data:image/webp;base64,' then return substr(p, 24) ~ '^UklGR.{6}XRUJQ'; end if;
  if p ~ '^data:image/jpeg;base64,' then return substr(p, 24) ~ '^/9j/'; end if;
  if p ~ '^data:application/pdf;base64,' then
    if substr(p, 29) !~ '^JVBERi0' then return false; end if;
    -- Un PDF con programas o que abre otros archivos no entra
    v_pdf := encode(decode(substr(p, 29), 'base64'), 'escape');
    return v_pdf !~* '/(JavaScript|JS|Launch|EmbeddedFile|OpenAction\s*<<\s*/S\s*/(JavaScript|Launch))[\s/(<\[]';
  end if;
  return false;
exception when others then return false;   -- base64 dañado
end $$;
revoke all on function public.archivo_autentico(text) from public, anon, authenticated;

create function public.revisar_archivo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.archivo_autentico(new.archivo) then
    raise exception 'El archivo no es una foto o un PDF válido' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.revisar_archivo() from public, anon, authenticated;
create trigger fotos_salon_a_revisar before insert or update of archivo on public.fotos_salon for each row execute function public.revisar_archivo();
create trigger certificados_a_revisar before insert or update of archivo on public.certificados for each row execute function public.revisar_archivo();

-------------------------------------------------------------------------------
-- 2 · Tope de solicitudes: nadie puede llenar la agenda de los negocios ni la bandeja de For Her
-------------------------------------------------------------------------------
create function public.tope_de_solicitudes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare yo text := auth.uid();
begin
  if yo is null then return new; end if;   -- procesos internos
  perform pg_advisory_xact_lock(hashtext('tope:' || tg_table_name || ':' || yo));
  if tg_table_name = 'citas' then
    if new.clienta_id is distinct from yo then return new; end if;   -- cita anotada por el negocio
    if (select count(*) from public.citas where clienta_id = yo and created_at > now() - interval '1 hour') >= 30
       or (select count(*) from public.citas where clienta_id = yo and estado = 'solicitada' and inicio > now()) >= 15 then
      raise exception 'Tienes muchas solicitudes abiertas. Espera la respuesta de los negocios antes de pedir otra.' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.reportes where usuario_id = yo and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Ya recibimos varios reportes tuyos hoy. Te respondemos pronto.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.tope_de_solicitudes() from public, anon, authenticated;
create trigger citas_a_tope before insert on public.citas for each row execute function public.tope_de_solicitudes();
create trigger reportes_a_tope before insert on public.reportes for each row execute function public.tope_de_solicitudes();

-------------------------------------------------------------------------------
-- 3 · Actividad sospechosa: la anota el servidor y solo la lee la administración. Se borra a los 90 días.
-------------------------------------------------------------------------------
create table public.eventos_seguridad (
  id      bigint generated always as identity primary key,
  en      timestamptz not null default now(),
  tipo    text not null check (tipo in ('limite', 'otro_sitio', 'sin_permiso', 'clave_interna')),
  ruta    text not null default '' check (char_length(ruta) <= 80),
  origen  text not null default '' check (char_length(origen) <= 60),   -- red recortada (nunca la dirección completa)
  veces   integer not null default 1 check (veces > 0)
);
create index eventos_seguridad_en on public.eventos_seguridad (en desc);
alter table public.eventos_seguridad enable row level security;
revoke all on public.eventos_seguridad from public, anon, authenticated;
grant select, insert, delete on public.eventos_seguridad to service_role;

create function public.limpiar_seguridad() returns void
language sql security definer set search_path = '' as $$ delete from public.eventos_seguridad where en < now() - interval '90 days' $$;
revoke all on function public.limpiar_seguridad() from public, anon, authenticated;
grant execute on function public.limpiar_seguridad() to service_role;

create function public.admin_seguridad() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return jsonb_build_object(
    'eventos', (select coalesce(jsonb_agg(to_jsonb(x) order by x.en desc), '[]'::jsonb) from (select id, en, tipo, ruta, origen, veces from public.eventos_seguridad where en > now() - interval '30 days' order by en desc limit 200) x),
    'administradoras', (select coalesce(jsonb_agg(jsonb_build_object('correo', u.email, 'dos_pasos', a.dos_pasos_en) order by u.email), '[]'::jsonb) from public.administradoras a join auth."user" u on u.id = a.usuario_id),
    'tablas', (select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'),
    'sin_rls', (select count(*) from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity));
end $$;
revoke all on function public.admin_seguridad() from public, anon;
grant execute on function public.admin_seguridad() to authenticated;
