-- For Her Panamá · datos de referencia y salones de demostración
-- Los salones son INVENTADOS (nombres ficticios) con ubicaciones reales de la
-- Ciudad de Panamá. Los salones piloto aparecerán con su nombre solo con permiso escrito.
-- No se crean reseñas: cada salón empieza como "Nuevo en For Her".

insert into public.servicios (clave, zona, orden, precio_base_centavos, duracion_min) values
  ('corte',              'cabello',    1, 2500, 45),
  ('secado',             'cabello',    2, 2000, 45),
  ('tinte',              'cabello',    3, 6000, 120),
  ('tratamiento',        'cabello',    4, 3500, 60),
  ('peinado',            'cabello',    5, 3000, 60),
  ('maquillaje',         'rostro',     1, 4500, 60),
  ('cejas',              'rostro',     2, 1200, 30),
  ('pestanas',           'rostro',     3, 4000, 90),
  ('limpieza_facial',    'rostro',     4, 4500, 60),
  ('depilacion_rostro',  'rostro',     5, 1000, 30),
  ('manicura',           'manos_pies', 1, 1500, 45),
  ('pedicura',           'manos_pies', 2, 2000, 60),
  ('unas_acrilicas',     'manos_pies', 3, 3500, 90),
  ('diseno_unas',        'manos_pies', 4, 1000, 30),
  ('depilacion_piernas', 'cuerpo',     1, 3000, 45),
  ('depilacion_axilas',  'cuerpo',     2, 1200, 30),
  ('masaje',             'cuerpo',     3, 5000, 60),
  ('exfoliacion',        'cuerpo',     4, 4000, 60);

insert into public.salones
  (nombre, tipo, tipo_salon, descripcion, direccion, zona_texto, lat, lng,
   ofrece_salon, ofrece_domicilio, radio_km, yappy, telefono, hora_apertura, hora_cierre, color, es_demo)
values
  ('Mariposa Studio',        'salon', 'belleza integral', 'Salón de belleza integral con más de 10 años en Costa del Este.', 'Av. Centenario, PH Plaza Costa', 'Costa del Este', 9.0095, -79.4700, true, false, 0, '6000-0001', '+507 6000-0001', '09:00', '19:00', '#D9047F', true),
  ('Orquídea Beauty Bar',    'salon', 'uñas',             'Especialistas en manicura, pedicura y diseño de uñas.',           'Calle 74 Este', 'San Francisco', 8.9930, -79.5050, true, false, 0, '6000-0002', '+507 6000-0002', '08:00', '18:00', '#B8036C', true),
  ('Brillo Salón & Spa',     'salon', 'spa',              'Spa urbano: masajes, faciales y depilación.',                     'Calle 50, Torre Obarrio', 'Obarrio', 8.9890, -79.5230, true, false, 0, '6000-0003', '+507 6000-0003', '09:00', '20:00', '#7A1F5C', true),
  ('Perla del Pacífico',     'salon', 'peluquería',       'Peluquería y color con vista al mar.',                            'Av. Balboa, Punta Pacífica', 'Punta Pacífica', 8.9810, -79.5100, true, false, 0, '6000-0004', '+507 6000-0004', '10:00', '19:00', '#D9047F', true),
  ('Casa Lirio',             'salon', 'belleza integral', 'Ambiente tranquilo para cabello, rostro y manos.',                 'Vía Argentina', 'El Cangrejo', 8.9930, -79.5260, true, true, 6, '6000-0005', '+507 6000-0005', '09:00', '18:00', '#9C1B6F', true),
  ('Glam Bella Vista',       'salon', 'maquillaje',       'Maquillaje social y para eventos, cejas y pestañas.',             'Calle 42', 'Bella Vista', 8.9830, -79.5260, true, false, 0, '6000-0006', '+507 6000-0006', '09:00', '19:00', '#C2006B', true),
  ('Coral Nails Marbella',   'salon', 'uñas',             'Uñas acrílicas, gel y diseños a mano.',                           'Calle 53 Este', 'Marbella', 8.9790, -79.5190, true, false, 0, '6000-0007', '+507 6000-0007', '08:30', '18:30', '#E0408F', true),
  ('Verde Clayton Spa',      'salon', 'spa',              'Spa rodeado de verde, masajes y exfoliación.',                    'Ciudad del Saber', 'Clayton', 9.0010, -79.5770, true, false, 0, '6000-0008', '+507 6000-0008', '09:00', '18:00', '#6B2A55', true),
  ('Estilo Albrook',         'salon', 'peluquería',       'Cortes, secados y tratamientos rápidos.',                         'Albrook, cerca del Metro', 'Albrook', 8.9720, -79.5520, true, false, 0, '6000-0009', '+507 6000-0009', '10:00', '20:00', '#D9047F', true),
  ('Luna Condado',           'salon', 'belleza integral', 'Salón de barrio con atención personalizada.',                     'Av. Ricardo J. Alfaro', 'Condado del Rey', 9.0280, -79.5300, true, true, 5, '6000-0010', '+507 6000-0010', '09:00', '18:00', '#A3166E', true),
  ('Seda Altos del Golf',    'salon', 'cejas y pestañas', 'Diseño de cejas, lifting y extensiones de pestañas.',             'Calle Principal', 'Altos del Golf', 9.0060, -79.4880, true, false, 0, '6000-0011', '+507 6000-0011', '09:00', '19:00', '#8E2A6B', true),
  ('Aurora Casco Antiguo',   'salon', 'peluquería',       'Peluquería boutique en el Casco Antiguo.',                        'Calle 5ta', 'Casco Antiguo', 8.9530, -79.5350, true, false, 0, '6000-0012', '+507 6000-0012', '10:00', '19:00', '#C2006B', true),
  ('Ana Ríos · Maquillaje',  'independiente', 'maquillaje', 'Maquillista certificada a domicilio para eventos y día a día.', '', 'Paitilla y alrededores', 8.9770, -79.5130, false, true, 8, '6000-0013', '+507 6000-0013', '07:00', '20:00', '#D9047F', true),
  ('Valeria Nails a domicilio', 'independiente', 'uñas',  'Manicura y pedicura en la comodidad de tu casa.',                 '', 'Coco del Mar y Costa del Este', 8.9960, -79.4960, false, true, 7, '6000-0014', '+507 6000-0014', '08:00', '19:00', '#E0408F', true),
  ('Camila Depilación Express', 'independiente', 'depilación', 'Depilación con cera a domicilio, rápida y segura.',          '', 'Brisas del Golf', 9.0500, -79.4550, false, true, 9, '6000-0015', '+507 6000-0015', '08:00', '18:00', '#9C1B6F', true),
  ('Sofía Peinados Móvil',   'independiente', 'peinados', 'Peinados y secados a domicilio.',                                 '', 'Villa de las Fuentes', 9.0350, -79.5130, false, true, 8, '6000-0016', '+507 6000-0016', '07:00', '19:00', '#B8036C', true);

-- Servicios de cada salón según su tipo; precios variados alrededor del precio base.
insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min)
select s.id, sv.clave,
       (round(sv.precio_base_centavos * (0.85 + (abs(hashtext(s.nombre || sv.clave)) % 40) / 100.0) / 100.0) * 100)::int,
       sv.duracion_min
  from public.salones s
  cross join public.servicios sv
 where case s.tipo_salon
         when 'uñas'             then sv.zona = 'manos_pies'
         when 'spa'              then sv.zona in ('cuerpo', 'rostro')
         when 'peluquería'       then sv.zona = 'cabello'
         when 'maquillaje'       then sv.clave in ('maquillaje', 'cejas', 'pestanas', 'peinado')
         when 'cejas y pestañas' then sv.clave in ('cejas', 'pestanas', 'depilacion_rostro', 'limpieza_facial')
         when 'depilación'       then sv.clave in ('depilacion_piernas', 'depilacion_axilas', 'depilacion_rostro', 'cejas')
         when 'peinados'         then sv.clave in ('peinado', 'secado', 'tratamiento')
         else abs(hashtext(s.nombre || sv.clave)) % 4 <> 0
       end;

-- Equipo de cada salón (nombres de ejemplo).
insert into public.equipo (salon_id, nombre, especialidad)
select s.id, n.nombre, n.especialidad
  from public.salones s
  cross join lateral (
    values ('Daniela', 'Cabello y color'), ('Gabriela', 'Uñas'), ('Mariela', 'Rostro y cejas')
  ) as n(nombre, especialidad)
 where s.tipo = 'salon';

insert into public.equipo (salon_id, nombre, especialidad)
select s.id, split_part(s.nombre, ' ', 1), s.tipo_salon
  from public.salones s
 where s.tipo = 'independiente';
