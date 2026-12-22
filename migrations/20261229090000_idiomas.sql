-- Idiomas en los que atiende cada negocio: español, inglés y portugués, los tres de la app.
alter table public.salones add column idiomas text[] not null default '{es}'
  check (idiomas <@ array['es', 'en', 'pt'] and cardinality(idiomas) between 1 and 3);
grant update (idiomas) on public.salones to authenticated;

-- Datos de ejemplo, para poder probar la búsqueda por idioma
update public.salones set idiomas = '{es,en}' where es_demo and nombre in ('Mónica Belleza a Domicilio', 'Casa Lirio', 'Lucía Cejas y Pestañas', 'Orquídea Beauty Bar', 'Sofía Peinados Móvil');
update public.salones set idiomas = '{es,pt}' where es_demo and nombre in ('Isabella Uñas & Spa Móvil', 'Coral Nails Marbella');
update public.salones set idiomas = '{es,en,pt}' where es_demo and nombre in ('Gabriela Faciales en Casa', 'Perla del Pacífico');

-- La administración puede corregirlos igual que el resto del perfil
create or replace function public.admin_idiomas(p_salon bigint, p_idiomas text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_nombre text;
begin
  perform public.exigir_administradora();
  update public.salones set idiomas = p_idiomas where id = p_salon and idiomas is distinct from p_idiomas returning nombre into v_nombre;
  if v_nombre is not null then
    insert into public.admin_actividad (admin_id, accion, objeto, detalle) values (auth.uid(), 'editar_negocio', v_nombre, 'cambió: idiomas');
  end if;
end $$;
revoke all on function public.admin_idiomas(bigint, text[]) from public, anon;
grant execute on function public.admin_idiomas(bigint, text[]) to authenticated;

-- El listado de la administración muestra los idiomas
create or replace function public.admin_negocios(p_tipo text, p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.nombre), '[]'::jsonb) from (
    select s.id, s.nombre, s.tipo, s.tipo_salon, s.zona_texto, s.idiomas, s.color, s.activo, s.verificado, s.es_demo, s.owner_id is not null as con_cuenta, s.created_at,
           public.cifras_negocio(s.id, now() - make_interval(days => least(greatest(p_dias, 1), 365))) as cifras,
           (select round(avg(r.estrellas), 1) from public.resenas r where r.salon_id = s.id and r.visible) as calificacion,
           (select count(*) from public.resenas r where r.salon_id = s.id and r.visible) as resenas,
           (select count(*) from public.servicios_salon v where v.salon_id = s.id and v.activo and v.revision = 'aprobado') as servicios,
           (select count(*) from public.servicios_salon v where v.salon_id = s.id and v.revision = 'en_revision') as en_revision,
           (select count(*) from public.fotos_salon f where f.salon_id = s.id) as fotos,
           (select count(*) from public.promociones p where p.salon_id = s.id and p.activa) as promociones
      from public.salones s where s.tipo = p_tipo) x);
end $$;
