-------------------------------------------------------------------------------
-- La reserva de una clienta respeta el horario, el país y el equipo del negocio (28 dic 2026)
--   La app ya ofrece solo esas horas; ahora la base también lo pide. El negocio sigue anotando en su agenda a cualquier hora.
--   Corre después de citas_al_crear, que calcula la hora de fin y si la cita viene de la app.
--   Volver atrás: drop function public.citas_en_horario() cascade;
-------------------------------------------------------------------------------
create function public.citas_en_horario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.salones; v_ini timestamp := new.inicio at time zone 'America/Panama'; v_fin timestamp := new.fin at time zone 'America/Panama';
begin
  if new.origen <> 'app' then return new; end if;
  select * into s from public.salones where id = new.salon_id;
  if v_ini < v_ini::date + s.hora_apertura or v_fin > v_ini::date + s.hora_cierre then
    raise exception 'Ese horario ya está ocupado' using errcode = '23514', detail = 'Fuera del horario del negocio';
  end if;
  if new.destino_lat is not null and (new.destino_lat not between 7.0 and 9.8 or new.destino_lng not between -83.1 and -77.1) then
    raise exception 'La dirección debe estar en Panamá' using errcode = '23514';
  end if;
  if new.profesional_id is not null and not exists (select 1 from public.equipo e where e.id = new.profesional_id and e.salon_id = new.salon_id) then
    raise exception 'Elige a alguien del equipo de ese negocio' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.citas_en_horario() from public, anon, authenticated;
create trigger citas_c_horario before insert on public.citas for each row execute function public.citas_en_horario();
