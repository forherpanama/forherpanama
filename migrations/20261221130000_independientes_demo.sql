-- Más profesionales independientes de prueba (a domicilio), con radio amplio
-- y servicios de todas las zonas, para probar el ciclo completo a domicilio.

insert into public.salones
  (nombre, tipo, tipo_salon, descripcion, direccion, zona_texto, lat, lng,
   ofrece_salon, ofrece_domicilio, radio_km, yappy, telefono, hora_apertura, hora_cierre, color, es_demo)
values
  ('Isabella Uñas & Spa Móvil', 'independiente', 'uñas', 'Manicura, pedicura y uñas acrílicas a domicilio en toda la ciudad.', '', 'San Francisco y Obarrio', 8.9950, -79.5080, false, true, 25, '6000-0017', '+507 6000-0017', '07:00', '20:00', '#D9047F', true),
  ('Mónica Belleza a Domicilio', 'independiente', 'integral', 'Corte, peinado, maquillaje y uñas: todo en tu casa u oficina.', '', 'El Cangrejo', 8.9890, -79.5260, false, true, 25, '6000-0018', '+507 6000-0018', '07:00', '20:00', '#B8036C', true),
  ('Lucía Cejas y Pestañas', 'independiente', 'rostro', 'Diseño de cejas, pestañas y limpieza facial a domicilio.', '', 'Bella Vista', 8.9830, -79.5290, false, true, 22, '6000-0019', '+507 6000-0019', '08:00', '19:00', '#9C1B6F', true),
  ('Paola Masajes y Bienestar', 'independiente', 'spa', 'Masajes relajantes, exfoliación y depilación en casa.', '', 'Costa del Este', 9.0130, -79.4680, false, true, 25, '6000-0020', '+507 6000-0020', '08:00', '20:00', '#E0408F', true),
  ('Andrea Peinados y Maquillaje', 'independiente', 'eventos', 'Peinados y maquillaje para eventos, bodas y día a día.', '', 'Clayton y Albrook', 9.0000, -79.5580, false, true, 25, '6000-0021', '+507 6000-0021', '06:00', '20:00', '#C2185B', true);

-- Servicios de cada una (precio con una variación según la profesional)
insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, en_salon, a_domicilio)
select s.id, sv.clave,
       (round(sv.precio_base_centavos * (0.90 + (abs(hashtext(s.nombre || sv.clave)) % 35) / 100.0) / 100.0) * 100)::int,
       sv.duracion_min, false, true
  from public.salones s
  cross join public.servicios sv
 where s.es_demo and s.nombre in ('Isabella Uñas & Spa Móvil', 'Mónica Belleza a Domicilio', 'Lucía Cejas y Pestañas', 'Paola Masajes y Bienestar', 'Andrea Peinados y Maquillaje')
   and case s.tipo_salon
         when 'uñas'     then sv.zona = 'manos_pies'
         when 'integral' then sv.clave in ('corte', 'secado', 'peinado', 'maquillaje', 'cejas', 'manicura', 'pedicura')
         when 'rostro'   then sv.zona = 'rostro'
         when 'spa'      then sv.zona = 'cuerpo'
         when 'eventos'  then sv.clave in ('peinado', 'secado', 'maquillaje', 'pestanas', 'cejas')
       end;

-- Cada profesional independiente es su propio "equipo", con horario de lunes a sábado
insert into public.equipo (salon_id, nombre, especialidad, horario)
select s.id, split_part(s.nombre, ' ', 1), s.descripcion,
       jsonb_build_object('1', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')),
                          '2', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')),
                          '3', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')),
                          '4', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')),
                          '5', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')),
                          '6', jsonb_build_array(to_char(s.hora_apertura, 'HH24:MI'), to_char(s.hora_cierre, 'HH24:MI')))
  from public.salones s
 where s.es_demo and s.nombre in ('Isabella Uñas & Spa Móvil', 'Mónica Belleza a Domicilio', 'Lucía Cejas y Pestañas', 'Paola Masajes y Bienestar', 'Andrea Peinados y Maquillaje');

-- Las independientes que ya existían llegan más lejos y marcan sus servicios como a domicilio
update public.salones set radio_km = 20 where es_demo and tipo = 'independiente' and radio_km < 20;
update public.servicios_salon ss set a_domicilio = true, en_salon = false
  from public.salones s where s.id = ss.salon_id and s.tipo = 'independiente';

-- Una promoción a domicilio de una independiente, para probar el ciclo con código
insert into public.promociones (salon_id, codigo, tipo, titulo, descripcion, servicios, descuento_tipo, valor, valida_hasta, usos_max, publica)
values ((select id from public.salones where nombre = 'Isabella Uñas & Spa Móvil'), 'ISABELLA15', 'promo_mes',
        '−15 % en manicura y pedicura a domicilio', 'Promoción del mes de Isabella: manos y pies en tu casa con 15 % de descuento.',
        '{manicura,pedicura}', 'porcentaje', 15, current_date + 30, 50, true);
