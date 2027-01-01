-- Mechas (balayage, rayitos, babylights…) pasa a ser un servicio aparte de Tinte, con su precio, duración y certificado.
-- La clave «tinte» no cambia: las citas, promociones y precios que ya existen siguen igual.
-- No hay tablas nuevas: valen los permisos y las políticas por fila que ya tienen servicios, servicios_salon y certificados.

update public.servicios set orden = orden + 1 where zona = 'cabello' and orden > 3;
insert into public.servicios (clave, zona, orden, precio_base_centavos, duracion_min) values ('mechas', 'cabello', 4, 9000, 180);

-- Precio 0 quiere decir «le falta su precio»: un servicio así no se puede mostrar a las clientas
alter table public.servicios_salon add constraint servicios_salon_activo_con_precio check (not activo or precio_centavos > 0) not valid;

-- Quien ya tenía aprobado «Tinte y mechas» recibe Mechas aprobado, pero apagado y sin precio, hasta que ponga el suyo.
-- Los negocios de ejemplo lo muestran de una vez.
insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, preparacion_min, activo, en_salon, a_domicilio, pide_anticipo, profesionales, revision, revision_en)
select t.salon_id, 'mechas', case when s.es_demo then (round(t.precio_centavos * 1.5 / 500) * 500)::int else 0 end, 180, t.preparacion_min,
       s.es_demo and t.activo and t.precio_centavos >= 500, t.en_salon, t.a_domicilio, t.pide_anticipo, t.profesionales, 'aprobado', t.revision_en
  from public.servicios_salon t join public.salones s on s.id = t.salon_id
 where t.servicio_clave = 'tinte' and t.revision = 'aprobado';

-- Su certificado también era de mechas. Si con la copia pasa del tope de peso, Mechas queda aprobado igual, sin el archivo.
insert into public.certificados (salon_id, servicio_clave, nombre, archivo)
select c.salon_id, 'mechas', c.nombre, c.archivo
  from public.certificados c
  join public.servicios_salon m on m.salon_id = c.salon_id and m.servicio_clave = 'mechas'
 where c.servicio_clave = 'tinte' and public.archivo_autentico(c.archivo)
   and octet_length(c.archivo) + (select sum(octet_length(x.archivo)) from public.certificados x where x.salon_id = c.salon_id) <= 12000000;

-- En los salones, quien hacía «Tinte y mechas» sigue haciendo las dos cosas
update public.equipo e set especialidades = array_append(e.especialidades, 'mechas')
 where 'tinte' = any (e.especialidades) and not ('mechas' = any (e.especialidades));
