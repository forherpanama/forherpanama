-- Nombre con el que For Her Pro saluda a la profesional. No es el de la cuenta ni el del negocio, y es privado:
-- la columna no se puede leer directo; cada dueña recibe solo el suyo con mis_nombres_profesionales().
alter table public.salones add column nombre_profesional text
  constraint salones_nombre_profesional_check check (char_length(trim(nombre_profesional)) between 1 and 40);
grant update (nombre_profesional) on public.salones to authenticated;
create function public.mis_nombres_profesionales() returns table (salon_id bigint, nombre text)
language sql stable security definer set search_path to '' as $$
  select s.id, s.nombre_profesional from public.salones s where auth.uid() is not null and s.owner_id = auth.uid()
$$;
comment on function public.mis_nombres_profesionales() is 'Nombre con el que se saluda a la dueña de cada negocio: solo de los tuyos.';
revoke execute on function public.mis_nombres_profesionales() from public, anon;
grant execute on function public.mis_nombres_profesionales() to authenticated;
-- Las profesionales de ejemplo llevan su nombre al inicio del nombre del negocio
update public.salones set nombre_profesional = split_part(nombre, ' ', 1) where es_demo and tipo = 'independiente';
