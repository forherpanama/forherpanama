-- En Panamá el secado se pide como «blower», y manicure y pedicure se usan más que manicura y pedicura.
-- Solo cambia textos de los negocios de ejemplo. Las claves del catálogo (secado, manicura, pedicura) no cambian.
update public.salones
   set descripcion = replace(replace(replace(replace(replace(descripcion,
         'secados', 'blower'), 'Manicura', 'Manicure'), 'manicura', 'manicure'), 'Pedicura', 'Pedicure'), 'pedicura', 'pedicure')
 where es_demo and descripcion ~* '(secados|manicura|pedicura)';

update public.promociones p
   set titulo = replace(replace(p.titulo, 'manicura', 'manicure'), 'pedicura', 'pedicure'),
       descripcion = replace(replace(p.descripcion, 'manicura', 'manicure'), 'pedicura', 'pedicure')
  from public.salones s
 where s.id = p.salon_id and s.es_demo and (p.titulo ~* '(manicura|pedicura)' or p.descripcion ~* '(manicura|pedicura)');
