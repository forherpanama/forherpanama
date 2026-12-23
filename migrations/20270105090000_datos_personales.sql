-------------------------------------------------------------------------------
-- Datos personales protegidos en la base de datos, no solo en la pantalla (23 dic 2026)
--   1 · Dirección de la clienta: el negocio ve solo el barrio. La exacta aparece al aceptar la cita, se oculta
--       si se cancela o rechaza, y se borra 7 días después del servicio.
--   2 · Teléfono, Yappy y ubicación exacta del negocio: solo para la clienta con cita aceptada, la dueña y su equipo.
--       Así el primer contacto siempre pasa por For Her y nadie publica dónde vive una independiente.
-------------------------------------------------------------------------------

-- 1 · Dirección de la clienta
create table public.citas_direccion (
  cita_id   bigint primary key references public.citas(id) on delete cascade deferrable initially deferred,
  direccion text not null check (char_length(direccion) between 1 and 300)
);
comment on table public.citas_direccion is 'Dirección exacta de una cita a domicilio. Solo la lee la clienta; el negocio la recibe al aceptar';
alter table public.citas_direccion enable row level security;
revoke all on public.citas_direccion from anon, authenticated;
grant select on public.citas_direccion to authenticated;
create policy citas_direccion_clienta on public.citas_direccion for select to authenticated
  using (exists (select 1 from public.citas c where c.id = cita_id and c.clienta_id = (select auth.uid())));

create function public.barrio_de(p_direccion text, p_clienta text default null) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select b from unnest(array['Albrook','Ancón','Bella Vista','Betania','Brisas del Golf','Calidonia','Casco Antiguo','Cerro Viento','Clayton','Condado del Rey','Costa del Este','El Cangrejo','Juan Díaz','Las Cumbres','Marbella','Obarrio','Parque Lefevre','Pedregal','Pueblo Nuevo','Punta Pacífica','Punta Paitilla','Río Abajo','San Francisco','San Miguelito','Tocumen','Villa Lucre','Coco del Mar','Arraiján','Coronado','La Chorrera','Vista Alegre','Bocas del Toro','Boquete','Chitré','Colón','David','Las Tablas','Penonomé','Santiago']) b
      where translate(lower(p_direccion), 'áéíóú', 'aeiou') ~ ('\m' || translate(lower(b), 'áéíóú', 'aeiou') || '\M')
      order by char_length(b) desc limit 1),
    (select nullif(trim(p.zona), '') from public.perfiles p where p.usuario_id = p_clienta),
    'Zona por confirmar')
$$;
revoke execute on function public.barrio_de(text, text) from public, anon, authenticated;

create function public.citas_proteger_direccion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  if new.origen <> 'app' or new.modalidad <> 'domicilio' then return new; end if;
  if tg_op = 'INSERT' then
    v := left(trim(coalesce(new.direccion_servicio, '')), 300);
    if v <> '' then
      insert into public.citas_direccion (cita_id, direccion) values (new.id, v);
      new.direccion_servicio := public.barrio_de(v, new.clienta_id);
    end if;
  elsif new.estado <> old.estado then
    select direccion into v from public.citas_direccion where cita_id = new.id;
    if v is not null then
      new.direccion_servicio := case when new.estado in ('aceptada', 'en_curso', 'completada') then v else public.barrio_de(v, new.clienta_id) end;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.citas_proteger_direccion() from public, anon, authenticated;
create trigger citas_zz_direccion before insert or update on public.citas for each row execute function public.citas_proteger_direccion();

-- Mantenimiento sin sesión: pasa la regla que solo deja cambiar a la dueña o a la clienta
do $$ begin
  execute replace(pg_get_functiondef('public.citas_al_cambiar()'::regprocedure), E'begin\n  select exists (select 1 from public.salones s',
    E'begin\n  if auth.uid() is null and current_setting(''forher.mantenimiento'', true) = ''si'' then return new; end if;\n  select exists (select 1 from public.salones s');
end $$;
create function public.vencer_direcciones() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform set_config('forher.mantenimiento', 'si', true);
  update public.citas c set direccion_servicio = public.barrio_de(d.direccion, c.clienta_id)
    from public.citas_direccion d where d.cita_id = c.id and c.fin < now() - interval '7 days';
  delete from public.citas_direccion d using public.citas c where c.id = d.cita_id and c.fin < now() - interval '7 days';
  get diagnostics n = row_count;
  perform set_config('forher.mantenimiento', '', true);
  return n;
end $$;
revoke execute on function public.vencer_direcciones() from public, anon, authenticated;
grant execute on function public.vencer_direcciones() to service_role;

-- Las citas que ya existen
insert into public.citas_direccion select id, left(trim(direccion_servicio), 300) from public.citas
  where origen = 'app' and modalidad = 'domicilio' and coalesce(trim(direccion_servicio), '') <> '' and fin >= now() - interval '7 days';
do $$ begin
  perform set_config('forher.mantenimiento', 'si', true);
  update public.citas set direccion_servicio = public.barrio_de(direccion_servicio, clienta_id)
    where origen = 'app' and modalidad = 'domicilio' and coalesce(trim(direccion_servicio), '') <> ''
      and (fin < now() - interval '7 days' or estado not in ('aceptada', 'en_curso', 'completada'));
  perform set_config('forher.mantenimiento', '', true);
end $$;

-- 2 · Contacto del negocio
alter table public.salones
  add column direccion_publica text generated always as (case when tipo = 'salon' then direccion else '' end) stored,
  add column lat_publica double precision generated always as (case when tipo = 'salon' then lat else round(lat::numeric, 2)::double precision end) stored,
  add column lng_publica double precision generated always as (case when tipo = 'salon' then lng else round(lng::numeric, 2)::double precision end) stored,
  add column acepta_yappy boolean generated always as (coalesce(trim(yappy), '') <> '') stored;
revoke select on public.salones from anon, authenticated;
grant select (id, nombre, tipo, tipo_salon, descripcion, zona_texto, ofrece_salon, ofrece_domicilio, radio_km, hora_apertura, hora_cierre, color, verificado, activo, es_demo,
              owner_id, created_at, idiomas, alta, alta_en, direccion_publica, lat_publica, lng_publica, acepta_yappy) on public.salones to anon, authenticated;

create function public.contactos_negocio() returns table (salon_id bigint, telefono text, yappy text, direccion text, lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select s.id, s.telefono, s.yappy, s.direccion, s.lat, s.lng from public.salones s
   where auth.uid() is not null and (s.owner_id = auth.uid()
      or exists (select 1 from public.vinculos_pro v where v.salon_id = s.id and v.usuario_id = auth.uid())
      or exists (select 1 from public.citas c where c.salon_id = s.id and c.clienta_id = auth.uid()
                  and (c.estado in ('aceptada', 'en_curso') or (c.estado = 'completada' and c.fin > now() - interval '30 days'))))
$$;
comment on function public.contactos_negocio() is 'Teléfono, Yappy y ubicación exacta: de tus negocios, donde trabajas, o donde tienes una cita aceptada (hasta 30 días después)';
revoke execute on function public.contactos_negocio() from public, anon;
grant execute on function public.contactos_negocio() to authenticated;
