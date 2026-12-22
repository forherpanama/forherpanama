-- Fotos de cada salón o profesional (logo o foto de perfil + galería) y
-- separación entre equipo de salón e independientes que colaboran con salones.

-------------------------------------------------------------------------------
-- Fotos: las sube la dueña (o For Her al darla de alta); las ve todo el mundo
-------------------------------------------------------------------------------
create table public.fotos_salon (
  id         bigint generated always as identity primary key,
  salon_id   bigint not null references public.salones(id) on delete cascade,
  uso        text not null check (uso in ('perfil', 'galeria')),
  orden      int not null default 0,
  archivo    text not null check (
    archivo ~ '^/fotos/[a-z0-9-]+\.(webp|svg)$'
    or (archivo ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$'
        and char_length(archivo) <= case when uso = 'perfil' then 90000 else 450000 end)),
  created_at timestamptz not null default now()
);
create unique index fotos_salon_un_perfil on public.fotos_salon (salon_id) where uso = 'perfil';
create index fotos_salon_salon_idx on public.fotos_salon (salon_id, uso, orden);

alter table public.fotos_salon enable row level security;
grant select on public.fotos_salon to anon, authenticated;
grant insert, update, delete on public.fotos_salon to authenticated;
create policy fotos_salon_lectura on public.fotos_salon for select to anon, authenticated using (true);
create policy fotos_salon_agregar on public.fotos_salon for insert to authenticated
  with check (public.es_administradora() or exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
create policy fotos_salon_cambiar on public.fotos_salon for update to authenticated
  using (public.es_administradora() or exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (public.es_administradora() or exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
create policy fotos_salon_quitar on public.fotos_salon for delete to authenticated
  using (public.es_administradora() or exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

create function public.fotos_salon_limite() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.uso = 'galeria' and (select count(*) from public.fotos_salon where salon_id = new.salon_id and uso = 'galeria') >= 8 then
    raise exception 'Máximo 8 fotos en la galería' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger fotos_salon_limite before insert on public.fotos_salon
  for each row execute function public.fotos_salon_limite();

-------------------------------------------------------------------------------
-- Quién es quién en el equipo:
--   titular        la propia profesional independiente (su perfil es suyo)
--   empleada       trabaja solo para el salón
--   independiente  tiene su propio perfil y además colabora con el salón
-------------------------------------------------------------------------------
alter table public.equipo
  add column relacion text not null default 'empleada' check (relacion in ('titular', 'empleada', 'independiente'));

create function public.equipo_relacion() returns trigger
language plpgsql set search_path = '' as $$
declare v_tipo text;
begin
  select tipo into v_tipo from public.salones where id = new.salon_id;
  if v_tipo = 'independiente' then new.relacion := 'titular';
  elsif new.relacion = 'titular' then new.relacion := 'empleada';
  end if;
  return new;
end $$;
create trigger equipo_relacion before insert or update of relacion, salon_id on public.equipo
  for each row execute function public.equipo_relacion();
update public.equipo set relacion = relacion;

-- Al vincularse a un salón con For Her Pro, si la cuenta ya tiene perfil propio queda como independiente.
create function public.vinculo_relacion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.salones where owner_id = new.usuario_id and tipo = 'independiente') then
    update public.equipo set relacion = 'independiente' where id = new.equipo_id;
  end if;
  return new;
end $$;
revoke execute on function public.vinculo_relacion() from public, anon, authenticated;
create trigger vinculo_relacion after insert on public.vinculos_pro
  for each row execute function public.vinculo_relacion();

-- Y al revés: una estilista de salón que abre su propio perfil.
create function public.perfil_relacion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is not null and new.tipo = 'independiente' then
    update public.equipo set relacion = 'independiente'
     where id in (select equipo_id from public.vinculos_pro where usuario_id = new.owner_id);
  end if;
  return new;
end $$;
revoke execute on function public.perfil_relacion() from public, anon, authenticated;
create trigger perfil_relacion after insert or update of owner_id on public.salones
  for each row execute function public.perfil_relacion();

-- Directorio completo, solo para la administración de For Her
create function public.directorio() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'salones', (select count(*) from public.salones where tipo = 'salon'),
    'independientes', (select count(*) from public.salones where tipo = 'independiente'),
    'clientas', (select count(*) from auth."user" u
                  where not exists (select 1 from public.salones s where s.owner_id = u.id)
                    and not exists (select 1 from public.vinculos_pro v where v.usuario_id = u.id)
                    and not exists (select 1 from public.administradoras a where a.usuario_id = u.id)),
    'personas', (select coalesce(jsonb_agg(jsonb_build_object(
                    'id', e.id, 'nombre', e.nombre, 'especialidad', e.especialidad, 'relacion', e.relacion,
                    'salon', s.nombre, 'activo', e.activo,
                    'cuenta', e.relacion = 'titular' and s.owner_id is not null or v.equipo_id is not null,
                    'perfil', (select p.nombre from public.salones p where p.owner_id = v.usuario_id and p.tipo = 'independiente' limit 1))
                    order by s.nombre, e.nombre), '[]'::jsonb)
                   from public.equipo e join public.salones s on s.id = e.salon_id
                   left join public.vinculos_pro v on v.equipo_id = e.id));
end $$;
revoke all on function public.directorio() from public, anon;
grant execute on function public.directorio() to authenticated;

-------------------------------------------------------------------------------
-- Datos de prueba: dos independientes más y las fotos de todas
-------------------------------------------------------------------------------
insert into public.salones
  (nombre, tipo, tipo_salon, descripcion, direccion, zona_texto, lat, lng,
   ofrece_salon, ofrece_domicilio, radio_km, yappy, telefono, hora_apertura, hora_cierre, color, es_demo)
values
  ('Gabriela Faciales en Casa', 'independiente', 'rostro', 'Limpieza facial, cejas y maquillaje suave, en tu casa y a tu ritmo.', '', 'Marbella y Punta Pacífica', 8.9790, -79.5190, false, true, 22, '6000-0022', '+507 6000-0022', '08:00', '19:00', '#B5478A', true),
  ('Daniela Corte y Color', 'independiente', 'cabello', 'Corte, color y tratamientos a domicilio.', '', 'Obarrio y San Francisco', 8.9900, -79.5120, false, true, 22, '6000-0023', '+507 6000-0023', '08:00', '20:00', '#8E2A6B', true);

insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, en_salon, a_domicilio)
select s.id, sv.clave,
       (round(sv.precio_base_centavos * (0.90 + (abs(hashtext(s.nombre || sv.clave)) % 35) / 100.0) / 100.0) * 100)::int,
       sv.duracion_min, false, true
  from public.salones s cross join public.servicios sv
 where s.es_demo and s.nombre in ('Gabriela Faciales en Casa', 'Daniela Corte y Color')
   and sv.zona = s.tipo_salon;

insert into public.equipo (salon_id, nombre, especialidad, horario)
select s.id, split_part(s.nombre, ' ', 1), s.descripcion,
       (select jsonb_object_agg(d::text, jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI'))) from generate_series(1, 6) d)
  from public.salones s
 where s.es_demo and s.nombre in ('Gabriela Faciales en Casa', 'Daniela Corte y Color');

insert into public.fotos_salon (salon_id, uso, orden, archivo)
select s.id, f.uso, f.orden, f.archivo
  from (values
  ('Mariposa Studio', 'perfil', 0, '/fotos/mariposa-studio.svg'),
  ('Mariposa Studio', 'galeria', 1, '/fotos/mariposa-studio-1.webp'),
  ('Mariposa Studio', 'galeria', 2, '/fotos/mariposa-studio-2.webp'),
  ('Mariposa Studio', 'galeria', 3, '/fotos/mariposa-studio-3.webp'),
  ('Mariposa Studio', 'galeria', 4, '/fotos/mariposa-studio-4.webp'),
  ('Orquídea Beauty Bar', 'perfil', 0, '/fotos/orquidea-beauty-bar.svg'),
  ('Orquídea Beauty Bar', 'galeria', 1, '/fotos/orquidea-beauty-bar-1.webp'),
  ('Orquídea Beauty Bar', 'galeria', 2, '/fotos/orquidea-beauty-bar-2.webp'),
  ('Orquídea Beauty Bar', 'galeria', 3, '/fotos/orquidea-beauty-bar-3.webp'),
  ('Brillo Salón & Spa', 'perfil', 0, '/fotos/brillo-salon-spa.svg'),
  ('Brillo Salón & Spa', 'galeria', 1, '/fotos/brillo-salon-spa-1.webp'),
  ('Brillo Salón & Spa', 'galeria', 2, '/fotos/brillo-salon-spa-2.webp'),
  ('Brillo Salón & Spa', 'galeria', 3, '/fotos/brillo-salon-spa-3.webp'),
  ('Perla del Pacífico', 'perfil', 0, '/fotos/perla-del-pacifico.svg'),
  ('Perla del Pacífico', 'galeria', 1, '/fotos/perla-del-pacifico-1.webp'),
  ('Perla del Pacífico', 'galeria', 2, '/fotos/perla-del-pacifico-2.webp'),
  ('Perla del Pacífico', 'galeria', 3, '/fotos/perla-del-pacifico-3.webp'),
  ('Casa Lirio', 'perfil', 0, '/fotos/casa-lirio.svg'),
  ('Casa Lirio', 'galeria', 1, '/fotos/casa-lirio-1.webp'),
  ('Casa Lirio', 'galeria', 2, '/fotos/casa-lirio-2.webp'),
  ('Casa Lirio', 'galeria', 3, '/fotos/casa-lirio-3.webp'),
  ('Glam Bella Vista', 'perfil', 0, '/fotos/glam-bella-vista.svg'),
  ('Glam Bella Vista', 'galeria', 1, '/fotos/glam-bella-vista-1.webp'),
  ('Glam Bella Vista', 'galeria', 2, '/fotos/glam-bella-vista-2.webp'),
  ('Glam Bella Vista', 'galeria', 3, '/fotos/glam-bella-vista-3.webp'),
  ('Coral Nails Marbella', 'perfil', 0, '/fotos/coral-nails-marbella.svg'),
  ('Coral Nails Marbella', 'galeria', 1, '/fotos/coral-nails-marbella-1.webp'),
  ('Coral Nails Marbella', 'galeria', 2, '/fotos/coral-nails-marbella-2.webp'),
  ('Coral Nails Marbella', 'galeria', 3, '/fotos/coral-nails-marbella-3.webp'),
  ('Verde Clayton Spa', 'perfil', 0, '/fotos/verde-clayton-spa.svg'),
  ('Verde Clayton Spa', 'galeria', 1, '/fotos/verde-clayton-spa-1.webp'),
  ('Verde Clayton Spa', 'galeria', 2, '/fotos/verde-clayton-spa-2.webp'),
  ('Verde Clayton Spa', 'galeria', 3, '/fotos/verde-clayton-spa-3.webp'),
  ('Estilo Albrook', 'perfil', 0, '/fotos/estilo-albrook.svg'),
  ('Estilo Albrook', 'galeria', 1, '/fotos/estilo-albrook-1.webp'),
  ('Estilo Albrook', 'galeria', 2, '/fotos/estilo-albrook-2.webp'),
  ('Estilo Albrook', 'galeria', 3, '/fotos/estilo-albrook-3.webp'),
  ('Luna Condado', 'perfil', 0, '/fotos/luna-condado.svg'),
  ('Luna Condado', 'galeria', 1, '/fotos/luna-condado-1.webp'),
  ('Luna Condado', 'galeria', 2, '/fotos/luna-condado-2.webp'),
  ('Luna Condado', 'galeria', 3, '/fotos/luna-condado-3.webp'),
  ('Seda Altos del Golf', 'perfil', 0, '/fotos/seda-altos-del-golf.svg'),
  ('Seda Altos del Golf', 'galeria', 1, '/fotos/seda-altos-del-golf-1.webp'),
  ('Seda Altos del Golf', 'galeria', 2, '/fotos/seda-altos-del-golf-2.webp'),
  ('Seda Altos del Golf', 'galeria', 3, '/fotos/seda-altos-del-golf-3.webp'),
  ('Aurora Casco Antiguo', 'perfil', 0, '/fotos/aurora-casco-antiguo.svg'),
  ('Aurora Casco Antiguo', 'galeria', 1, '/fotos/aurora-casco-antiguo-1.webp'),
  ('Aurora Casco Antiguo', 'galeria', 2, '/fotos/aurora-casco-antiguo-2.webp'),
  ('Aurora Casco Antiguo', 'galeria', 3, '/fotos/aurora-casco-antiguo-3.webp'),
  ('Ana Ríos · Maquillaje', 'perfil', 0, '/fotos/ana-rios-maquillaje.webp'),
  ('Ana Ríos · Maquillaje', 'galeria', 1, '/fotos/ana-rios-maquillaje-1.webp'),
  ('Ana Ríos · Maquillaje', 'galeria', 2, '/fotos/ana-rios-maquillaje-2.webp'),
  ('Ana Ríos · Maquillaje', 'galeria', 3, '/fotos/ana-rios-maquillaje-3.webp'),
  ('Andrea Peinados y Maquillaje', 'perfil', 0, '/fotos/andrea-peinados-y-maquillaje.webp'),
  ('Andrea Peinados y Maquillaje', 'galeria', 1, '/fotos/andrea-peinados-y-maquillaje-1.webp'),
  ('Andrea Peinados y Maquillaje', 'galeria', 2, '/fotos/andrea-peinados-y-maquillaje-2.webp'),
  ('Andrea Peinados y Maquillaje', 'galeria', 3, '/fotos/andrea-peinados-y-maquillaje-3.webp'),
  ('Camila Depilación Express', 'perfil', 0, '/fotos/camila-depilacion-express.webp'),
  ('Camila Depilación Express', 'galeria', 1, '/fotos/camila-depilacion-express-1.webp'),
  ('Camila Depilación Express', 'galeria', 2, '/fotos/camila-depilacion-express-2.webp'),
  ('Camila Depilación Express', 'galeria', 3, '/fotos/camila-depilacion-express-3.webp'),
  ('Isabella Uñas & Spa Móvil', 'perfil', 0, '/fotos/isabella-unas-spa-movil.webp'),
  ('Isabella Uñas & Spa Móvil', 'galeria', 1, '/fotos/isabella-unas-spa-movil-1.webp'),
  ('Isabella Uñas & Spa Móvil', 'galeria', 2, '/fotos/isabella-unas-spa-movil-2.webp'),
  ('Isabella Uñas & Spa Móvil', 'galeria', 3, '/fotos/isabella-unas-spa-movil-3.webp'),
  ('Lucía Cejas y Pestañas', 'perfil', 0, '/fotos/lucia-cejas-y-pestanas.webp'),
  ('Lucía Cejas y Pestañas', 'galeria', 1, '/fotos/lucia-cejas-y-pestanas-1.webp'),
  ('Lucía Cejas y Pestañas', 'galeria', 2, '/fotos/lucia-cejas-y-pestanas-2.webp'),
  ('Lucía Cejas y Pestañas', 'galeria', 3, '/fotos/lucia-cejas-y-pestanas-3.webp'),
  ('Mónica Belleza a Domicilio', 'perfil', 0, '/fotos/monica-belleza-a-domicilio.webp'),
  ('Mónica Belleza a Domicilio', 'galeria', 1, '/fotos/monica-belleza-a-domicilio-1.webp'),
  ('Mónica Belleza a Domicilio', 'galeria', 2, '/fotos/monica-belleza-a-domicilio-2.webp'),
  ('Mónica Belleza a Domicilio', 'galeria', 3, '/fotos/monica-belleza-a-domicilio-3.webp'),
  ('Paola Masajes y Bienestar', 'perfil', 0, '/fotos/paola-masajes-y-bienestar.webp'),
  ('Paola Masajes y Bienestar', 'galeria', 1, '/fotos/paola-masajes-y-bienestar-1.webp'),
  ('Paola Masajes y Bienestar', 'galeria', 2, '/fotos/paola-masajes-y-bienestar-2.webp'),
  ('Paola Masajes y Bienestar', 'galeria', 3, '/fotos/paola-masajes-y-bienestar-3.webp'),
  ('Sofía Peinados Móvil', 'perfil', 0, '/fotos/sofia-peinados-movil.webp'),
  ('Sofía Peinados Móvil', 'galeria', 1, '/fotos/sofia-peinados-movil-1.webp'),
  ('Sofía Peinados Móvil', 'galeria', 2, '/fotos/sofia-peinados-movil-2.webp'),
  ('Sofía Peinados Móvil', 'galeria', 3, '/fotos/sofia-peinados-movil-3.webp'),
  ('Valeria Nails a domicilio', 'perfil', 0, '/fotos/valeria-nails-a-domicilio.webp'),
  ('Valeria Nails a domicilio', 'galeria', 1, '/fotos/valeria-nails-a-domicilio-1.webp'),
  ('Valeria Nails a domicilio', 'galeria', 2, '/fotos/valeria-nails-a-domicilio-2.webp'),
  ('Valeria Nails a domicilio', 'galeria', 3, '/fotos/valeria-nails-a-domicilio-3.webp'),
  ('Gabriela Faciales en Casa', 'perfil', 0, '/fotos/gabriela-faciales-en-casa.webp'),
  ('Gabriela Faciales en Casa', 'galeria', 1, '/fotos/gabriela-faciales-en-casa-1.webp'),
  ('Gabriela Faciales en Casa', 'galeria', 2, '/fotos/gabriela-faciales-en-casa-2.webp'),
  ('Gabriela Faciales en Casa', 'galeria', 3, '/fotos/gabriela-faciales-en-casa-3.webp'),
  ('Daniela Corte y Color', 'perfil', 0, '/fotos/daniela-corte-y-color.webp'),
  ('Daniela Corte y Color', 'galeria', 1, '/fotos/daniela-corte-y-color-1.webp'),
  ('Daniela Corte y Color', 'galeria', 2, '/fotos/daniela-corte-y-color-2.webp'),
  ('Daniela Corte y Color', 'galeria', 3, '/fotos/daniela-corte-y-color-3.webp')) as f(nombre, uso, orden, archivo)
  join public.salones s on s.nombre = f.nombre and s.es_demo;
