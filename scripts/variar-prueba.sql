-- SOLO VISTA PREVIA. Variedad en los negocios de ejemplo: servicios de otras zonas, promociones y citas próximas.
-- Se puede repetir: no duplica servicios ni promociones, y rehace solo las citas que creó (nota «Ejemplo de agenda»).
begin;
insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, en_salon, a_domicilio, revision)
select s.id, v.k, round(sv.precio_base_centavos * (0.92 + (s.id % 5) * 0.05) / 100) * 100, sv.duracion_min, s.ofrece_salon, s.ofrece_domicilio, 'aprobado'
  from (values
    ('Sofía Peinados%', array['corte','maquillaje','cejas','manicura','pedicura']),
    ('Ana Ríos%', array['secado','limpieza_facial','manicura']),
    ('Camila Depilación%', array['limpieza_facial','exfoliacion','masaje']),
    ('Isabella Uñas%', array['cejas','depilacion_axilas','masaje']),
    ('Mónica Belleza%', array['tinte','pestanas','exfoliacion']),
    ('Lucía Cejas%', array['peinado','depilacion_axilas']),
    ('Paola Masajes%', array['pedicura','limpieza_facial']),
    ('Andrea Peinados%', array['tratamiento','unas_acrilicas','diseno_unas']),
    ('Gabriela Faciales%', array['masaje','exfoliacion','manicura']),
    ('Daniela Corte%', array['cejas','maquillaje','diseno_unas']),
    ('Glam Bella Vista', array['secado','corte','manicura','depilacion_axilas']),
    ('Estilo Albrook', array['manicura','pedicura','cejas']),
    ('Seda Altos del Golf', array['maquillaje','masaje','manicura'])
  ) t(n, ks) join public.salones s on s.nombre like t.n and s.es_demo
  cross join lateral unnest(t.ks) v(k) join public.servicios sv on sv.clave = v.k
on conflict (salon_id, servicio_clave) do nothing;

insert into public.promociones (salon_id, codigo, tipo, titulo, servicios, descuento_tipo, valor, dias_semana, hora_desde, hora_hasta, solo_domicilio, valida_hasta)
select s.id, t.c, t.tp, t.ti, t.ks, t.dt, t.v, t.ds, t.h1::time, t.h2::time, s.tipo = 'independiente', current_date + 60
  from (values
    ('Sofía Peinados%','SOFIA15','promo_mes','−15 % en blower y peinado',array['secado','peinado'],'porcentaje',15,'{}'::int[],null,null),
    ('Sofía Peinados%','SOFIAMAQ','promo_mes','−$6 en maquillaje de lunes a jueves',array['maquillaje'],'monto',600,'{1,2,3,4}',null,null),
    ('Sofía Peinados%','SOFIAMANOS','oferta_relampago','Manicure a $12 en la mañana',array['manicura'],'precio_fijo',1200,'{}','08:00','12:00'),
    ('Ana Ríos%','ANAMAQ20','promo_mes','−20 % en maquillaje',array['maquillaje'],'porcentaje',20,'{}',null,null),
    ('Camila Depilación%','CAMILA10','promo_mes','−10 % en depilación',array['depilacion_piernas','depilacion_axilas','depilacion_rostro'],'porcentaje',10,'{}',null,null),
    ('Mónica Belleza%','MONICA12','promo_mes','−12 % en corte y blower',array['corte','secado'],'porcentaje',12,'{}',null,null),
    ('Mónica Belleza%','MONICACEJAS','oferta_relampago','Cejas a $9 por la tarde',array['cejas'],'precio_fijo',900,'{}','13:00','18:00'),
    ('Lucía Cejas%','LUCIACEJAS','promo_mes','−$3 en cejas',array['cejas'],'monto',300,'{}',null,null),
    ('Paola Masajes%','PAOLA15','promo_mes','−15 % en masaje de lunes a miércoles',array['masaje'],'porcentaje',15,'{1,2,3}',null,null),
    ('Andrea Peinados%','ANDREA10','promo_mes','−10 % en peinado y maquillaje',array['peinado','maquillaje'],'porcentaje',10,'{}',null,null),
    ('Gabriela Faciales%','GABYFACIAL','promo_mes','Limpieza facial a $38',array['limpieza_facial'],'precio_fijo',3800,'{}',null,null),
    ('Daniela Corte%','DANITINTE','promo_mes','−$10 en tinte y mechas',array['tinte'],'monto',1000,'{}',null,null),
    ('Orquídea%','ORQUIDEA15','promo_mes','−15 % en uñas acrílicas',array['unas_acrilicas'],'porcentaje',15,'{}',null,null),
    ('Brillo%','BRILLO10','promo_mes','−10 % en masaje y exfoliación',array['masaje','exfoliacion'],'porcentaje',10,'{}',null,null),
    ('Perla%','PERLACORTE','promo_mes','−$4 en corte',array['corte'],'monto',400,'{}',null,null),
    ('Glam%','GLAM20','promo_mes','−20 % en pestañas',array['pestanas'],'porcentaje',20,'{}',null,null),
    ('Luna Condado','LUNA10','promo_mes','−10 % en limpieza facial',array['limpieza_facial'],'porcentaje',10,'{}',null,null)
  ) t(n, c, tp, ti, ks, dt, v, ds, h1, h2) join public.salones s on s.nombre like t.n and s.es_demo
on conflict (codigo) do nothing;

-- Citas próximas: clientas de ejemplo, sin avisos ni correos. Valeria y Casa Lirio se dejan libres: ahí reservan las pruebas automáticas.
alter table public.citas disable trigger user;
delete from public.citas where nota = 'Ejemplo de agenda' and estado in ('solicitada','aceptada') and inicio > now();
with clientas as (
  select u.id, trim(split_part(u.name, '(', 1)) nombre, row_number() over (order by u.id) - 1 n, count(*) over () t
    from auth."user" u where u.email like '%@example.com' and u.email !~ '^(prueba-|salon-|equipo-|administracion)'
     and not exists (select 1 from public.salones s where s.owner_id = u.id)
), huecos as (
  select s.id salon, s.ofrece_domicilio and (s.tipo = 'independiente' or h.i % 3 = 0) dom, h.*,
         ((now() at time zone 'America/Panama')::date + h.dia + h.hora) at time zone 'America/Panama' inicio
    from public.salones s cross join (values (0,0,time '16:00','aceptada'),(1,1,time '09:30','aceptada'),(2,1,time '14:00','aceptada'),(3,2,time '11:00','solicitada'),
      (4,3,time '10:00','aceptada'),(5,4,time '15:00','aceptada'),(6,5,time '09:30','solicitada'),(7,7,time '13:30','aceptada')) h(i, dia, hora, estado)
   where s.es_demo and s.activo and s.nombre not like 'Casa Lirio%' and s.nombre not like 'Valeria%' and (s.tipo = 'independiente' or h.i in (1,3,4,6))
), armadas as (
  select h.*, x.ks, x.precio, h.inicio + make_interval(mins => x.dura) fin
    from huecos h cross join lateral (
      select array_agg(k) ks, sum(p)::int precio, sum(d)::int dura from (
        select ss.servicio_clave k, ss.precio_centavos p, ss.duracion_min + ss.preparacion_min d from public.servicios_salon ss
         where ss.salon_id = h.salon and ss.activo and ss.revision = 'aprobado' and case when h.dom then ss.a_domicilio else ss.en_salon end
         order by md5(ss.servicio_clave || h.salon || h.i) limit 1 + h.i % 2) q) x
   where x.ks is not null
)
insert into public.citas (clienta_id, clienta_nombre, salon_id, servicio_clave, servicios, modalidad, direccion_servicio, inicio, fin, estado, subtotal_centavos, precio_centavos, metodo_preferido, origen, nota, created_at)
select c.id, c.nombre, a.salon, a.ks[1], a.ks, case when a.dom then 'domicilio' else 'salon' end,
       case when a.dom then (array['Calle 74, San Francisco','Vía España, El Cangrejo','Costa del Este, PH de ejemplo','Calle 50, Obarrio','Condado del Rey','Altos del Golf','Vía Brasil','Punta Pacífica'])[1 + (a.salon + a.i) % 8] end,
       a.inicio, a.fin, a.estado, a.precio, a.precio, 'efectivo', 'app', 'Ejemplo de agenda', now() - interval '1 day'
  from armadas a join clientas c on c.n = (a.salon * 3 + a.i) % c.t
 where a.inicio > now() and not exists (select 1 from public.citas z where z.salon_id = a.salon and z.estado in ('solicitada','aceptada','en_curso') and z.inicio < a.fin and a.inicio < coalesce(z.fin, z.inicio + interval '1 hour'));
alter table public.citas enable trigger user;
commit;
select s.nombre, (select count(*) from public.servicios_salon x where x.salon_id = s.id) servicios, (select count(distinct sv.zona) from public.servicios_salon x join public.servicios sv on sv.clave = x.servicio_clave where x.salon_id = s.id) zonas,
       (select count(*) from public.promociones p where p.salon_id = s.id and p.activa) promos, (select count(*) from public.citas c where c.salon_id = s.id and c.inicio > now() and c.estado in ('solicitada','aceptada')) citas
  from public.salones s where s.es_demo order by s.tipo, s.id;
