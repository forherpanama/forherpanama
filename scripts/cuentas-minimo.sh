#!/usr/bin/env bash
# Deja en vista previa al menos 10 salones, 10 independientes, 10 clientas y 10 estilistas de salón con cuenta.
# No envía correos: usa la administración del backend y direcciones @example.com. Se puede repetir.
set -u
P="$(sed -n 's/^Contrasena[^:]*: *//p' .secrets/usuarias-prueba.txt)"; [ -n "$P" ] || { echo "Falta la contraseña de prueba"; exit 1; }
q() { aws amplifygen3 db query "$1" --env preview --psql /usr/bin/psql; }
crear() { printf %s "$P" | aws amplifygen3 backend user create --env preview --email "$1" --name "$2" --email-verified >/dev/null 2>/tmp/err && echo "+ $1" || { grep -qiE 'exist|taken|409|use another' /tmp/err && echo "= $1" || { echo "! $1"; head -2 /tmp/err; }; }; }
for n in Adriana Beatriz Carolina Diana Elena Fernanda Gloria Helena Irene Julia; do crear "clienta-${n,,}@example.com" "$n (clienta de prueba)"; done
crear salon-gabriela-faciales-en-casa@example.com 'Gabriela Faciales en Casa (prueba)'
crear salon-daniela-corte-y-color@example.com 'Daniela Corte y Color (prueba)'
for s in mariposa orquidea brillo perla lirio glam coral verde estilo luna; do crear "equipo-$s@example.com" "Estilista de $s (prueba)"; done
q "
update public.salones s set owner_id = u.id from auth.\"user\" u
 where s.es_demo and s.owner_id is null and ((s.nombre = 'Gabriela Faciales en Casa' and u.email = 'salon-gabriela-faciales-en-casa@example.com') or (s.nombre = 'Daniela Corte y Color' and u.email = 'salon-daniela-corte-y-color@example.com'));
insert into public.vinculos_pro (equipo_id, salon_id, usuario_id)
select (select min(e.id) from public.equipo e where e.salon_id = s.id and e.nombre = 'Daniela' and not exists (select 1 from public.vinculos_pro v where v.equipo_id = e.id)), s.id, u.id
  from (values ('mariposa','Mariposa%'),('orquidea','Orquídea%'),('brillo','Brillo%'),('perla','Perla%'),('lirio','Casa Lirio'),('glam','Glam%'),('coral','Coral%'),('verde','Verde%'),('estilo','Estilo%'),('luna','Luna%')) as x(c, n)
  join public.salones s on s.nombre like x.n and s.es_demo and s.tipo = 'salon'
  join auth.\"user\" u on u.email = 'equipo-' || x.c || '@example.com'
 where not exists (select 1 from public.vinculos_pro v where v.usuario_id = u.id and v.salon_id = s.id)
   and exists (select 1 from public.equipo e where e.salon_id = s.id and e.nombre = 'Daniela' and not exists (select 1 from public.vinculos_pro v where v.equipo_id = e.id));
insert into public.equipo (salon_id, nombre, especialidad, horario)
select s.id, x.n, x.e, coalesce((select horario from public.equipo where salon_id = s.id order by id limit 1), '{}')
  from (values ('Orquídea Beauty Bar','Isabella','Uñas acrílicas'),('Glam Bella Vista','Ana','Maquillaje de eventos'),('Mariposa Studio','Andrea','Peinados')) as x(s, n, e)
  join public.salones s on s.nombre = x.s and s.es_demo
 where not exists (select 1 from public.equipo e where e.salon_id = s.id and e.nombre = x.n);
insert into public.vinculos_pro (equipo_id, salon_id, usuario_id)
select e.id, s.id, p.owner_id
  from (values ('Orquídea Beauty Bar','Isabella','Isabella%'),('Glam Bella Vista','Ana','Ana Ríos%'),('Mariposa Studio','Andrea','Andrea Peinados%')) as x(s, n, p)
  join public.salones s on s.nombre = x.s and s.es_demo join public.equipo e on e.salon_id = s.id and e.nombre = x.n
  join public.salones p on p.nombre like x.p and p.es_demo and p.tipo = 'independiente' and p.owner_id is not null
 where not exists (select 1 from public.vinculos_pro v where v.equipo_id = e.id or (v.salon_id = s.id and v.usuario_id = p.owner_id));
insert into public.perfiles (usuario_id, nombre, apellido, telefono, zona)
select u.id, split_part(u.name, ' ', 1), 'Prueba', '6000-01' || lpad((row_number() over (order by u.email))::text, 2, '0'), 'Ciudad de Panamá'
  from auth.\"user\" u where u.email like 'clienta-%@example.com' on conflict (usuario_id) do nothing;"
q "select (select count(*) from salones where tipo='salon' and owner_id is not null) salones, (select count(*) from salones where tipo='independiente' and owner_id is not null) independientes, (select count(*) from auth.\"user\" where email like 'clienta-%@example.com' or email in ('prueba-laura@example.com','prueba-sofia@example.com','prueba-mariana@example.com')) clientas"
q "select relacion, count(*), count(v.equipo_id) con_cuenta from equipo e left join vinculos_pro v on v.equipo_id = e.id group by 1 order by 1"
