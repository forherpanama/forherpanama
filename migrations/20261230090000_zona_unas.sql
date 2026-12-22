-- La zona «Manos y pies» ahora se llama «Uñas». La clave interna (manos_pies) no cambia; solo los textos de ejemplo que la nombraban
update public.promociones set descripcion = replace(descripcion, 'manos y pies', 'uñas') where descripcion like '%manos y pies%';
update public.salones set descripcion = replace(descripcion, 'rostro y manos.', 'rostro y uñas.') where descripcion like '%rostro y manos.%';
