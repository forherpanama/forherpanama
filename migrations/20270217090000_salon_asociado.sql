-- Nivel Asociada de un salón, para mostrarlo a las clientas: activo, verificado y con todos sus documentos obligatorios aprobados.
-- Solo responde sí o no: nunca dice qué documento falta. La independiente no lo necesita: su nivel sale de revision_en, por servicio.
create function public.salon_asociado(p_salon bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.salones s
     where s.id = p_salon and s.tipo = 'salon' and s.activo and s.verificado and not s.es_demo
       and cardinality(public.documentos_faltantes(s.id)) = 0)
$$;
revoke all on function public.salon_asociado(bigint) from public;
grant execute on function public.salon_asociado(bigint) to anon, authenticated;
