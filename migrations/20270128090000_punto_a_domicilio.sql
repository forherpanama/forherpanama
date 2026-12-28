-------------------------------------------------------------------------------
-- Citas a domicilio: además del texto, el punto exacto en el mapa (decisión de Norelis, 27 dic 2026)
--   Sigue la misma regla que la dirección: el negocio ve solo el barrio y recibe el punto al aceptar,
--   se oculta si la cita se cancela o rechaza y se borra 7 días después del servicio.
-------------------------------------------------------------------------------
alter table public.citas_direccion
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add constraint citas_direccion_punto_completo check ((lat is null) = (lng is null));

alter table public.citas
  add column destino_lat double precision check (destino_lat between -90 and 90),
  add column destino_lng double precision check (destino_lng between -180 and 180),
  add constraint citas_destino_completo check ((destino_lat is null) = (destino_lng is null));
comment on column public.citas.destino_lat is 'Punto exacto a domicilio: vacío hasta que el negocio acepta (citas_proteger_direccion)';

create or replace function public.citas_proteger_direccion() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.citas_direccion; v_dir text;
begin
  if new.origen <> 'app' or new.modalidad <> 'domicilio' then
    new.destino_lat := null; new.destino_lng := null;
    return new;
  end if;
  if tg_op = 'INSERT' then
    v_dir := left(trim(coalesce(new.direccion_servicio, '')), 300);
    if v_dir <> '' then
      insert into public.citas_direccion (cita_id, direccion, lat, lng) values (new.id, v_dir, new.destino_lat, new.destino_lng);
      new.direccion_servicio := public.barrio_de(v_dir, new.clienta_id);
    end if;
    new.destino_lat := null; new.destino_lng := null;
  elsif new.estado <> old.estado then
    select * into v from public.citas_direccion where cita_id = new.id;
    if found then
      if new.estado in ('aceptada', 'en_curso', 'completada') then
        new.direccion_servicio := v.direccion; new.destino_lat := v.lat; new.destino_lng := v.lng;
      else
        new.direccion_servicio := public.barrio_de(v.direccion, new.clienta_id); new.destino_lat := null; new.destino_lng := null;
      end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.citas_proteger_direccion() from public, anon, authenticated;

create or replace function public.vencer_direcciones() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform set_config('forher.mantenimiento', 'si', true);
  update public.citas c set direccion_servicio = public.barrio_de(d.direccion, c.clienta_id), destino_lat = null, destino_lng = null
    from public.citas_direccion d where d.cita_id = c.id and c.fin < now() - interval '7 days';
  delete from public.citas_direccion d using public.citas c where c.id = d.cita_id and c.fin < now() - interval '7 days';
  get diagnostics n = row_count;
  perform set_config('forher.mantenimiento', '', true);
  return n;
end $$;
revoke execute on function public.vencer_direcciones() from public, anon, authenticated;
grant execute on function public.vencer_direcciones() to service_role;
