-- Horarios ocupados de un salón en un día, para ocultarlos en la agenda.
-- Las citas siguen privadas (solo la clienta y la dueña las leen): esta función
-- devuelve únicamente inicio y fin de las citas activas, sin quién ni qué servicio.
-- "propia" indica si la cita es de quien pregunta (para reprogramar su propia cita).
create function public.horarios_ocupados(p_salon bigint, p_dia date)
returns table (inicio timestamptz, fin timestamptz, propia boolean)
language sql stable security definer set search_path = ''
as $$
  select c.inicio, c.fin, c.clienta_id = (select auth.uid())
    from public.citas c
   where c.salon_id = p_salon
     and c.estado in ('solicitada', 'aceptada', 'en_curso')
     and (c.inicio at time zone 'America/Panama')::date = p_dia
   order by c.inicio
$$;
revoke execute on function public.horarios_ocupados(bigint, date) from public;
grant execute on function public.horarios_ocupados(bigint, date) to anon, authenticated;

-- El servidor rechaza una cita que se cruce con otra activa del mismo salón
-- (no solo la que empieza a la misma hora). Corre después de citas_al_crear,
-- que ya calculó el fin según la duración total de los servicios.
create function public.citas_sin_cruce() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (
    select 1 from public.horarios_ocupados(new.salon_id, (new.inicio at time zone 'America/Panama')::date) o
     where not o.propia and o.inicio < new.fin and new.inicio < coalesce(o.fin, o.inicio + interval '30 minutes')
  ) then
    raise exception 'Ese horario ya está ocupado' using errcode = '23505';
  end if;
  return new;
end $$;

create trigger citas_sin_cruce before insert on public.citas
  for each row execute function public.citas_sin_cruce();
