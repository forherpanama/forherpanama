-- Temas de una reseña: los mismos seis, a favor (etq_) con 4 o 5 estrellas y por mejorar (mej_) con 1, 2 o 3.

-- 1 · Solo se guardan temas conocidos y del lado que corresponde a las estrellas
create function public.resenas_temas() returns trigger language plpgsql set search_path = '' as $$
begin
  new.etiquetas := array(
    select p || k from unnest(array['puntual','trato','limpieza','resultado','precio','ambiente']) with ordinality u(k, n), (select case when new.estrellas >= 4 then 'etq_' else 'mej_' end as p) x
     where p || k = any(coalesce(new.etiquetas, '{}')) order by n);
  return new;
end $$;
revoke execute on function public.resenas_temas() from public, anon, authenticated;
create trigger resenas_temas before insert or update of estrellas, etiquetas on public.resenas for each row execute function public.resenas_temas();

-- 2 · Resumen por negocio para la administración, últimos 90 días
create function public.admin_temas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.mal desc, x.bien desc, x.nombre), '[]'::jsonb) from (
    select s.id, s.nombre, s.tipo, count(distinct r.id) as resenas, array_agg(e) as etiquetas,
           count(*) filter (where e like 'etq\_%') as bien, count(*) filter (where e like 'mej\_%') as mal
      from public.resenas r join public.salones s on s.id = r.salon_id cross join lateral unnest(r.etiquetas) e
     where r.visible and r.created_at > now() - interval '90 days'
     group by s.id) x);
end $$;
revoke execute on function public.admin_temas() from public, anon;
grant execute on function public.admin_temas() to authenticated;
