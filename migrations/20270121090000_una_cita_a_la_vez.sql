-------------------------------------------------------------------------------
-- Nadie está en dos lugares a la vez (25 dic 2026)
--   Clienta: no puede tener dos citas que se crucen, ni en el mismo negocio ni en otro. Cuenta desde que la solicita;
--            al cancelarla o si la rechazan, la hora queda libre. Al reprogramar no choca con la que está cambiando.
--   Profesional: si trabaja en un salón y además tiene su perfil propio, una cita en un lado ocupa esa hora en el otro.
--   La base solo dice que la hora no está libre: nunca con quién ni dónde.
-------------------------------------------------------------------------------
create index if not exists citas_clienta_activas_idx on public.citas (clienta_id, inicio) where estado in ('solicitada', 'aceptada', 'en_curso');

create function public.citas_sin_doble() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Las que anota el negocio en su agenda no son de una clienta con cuenta
  if new.origen is distinct from 'app' or new.clienta_id is null then return new; end if;
  -- Dos toques, dos teléfonos o dos pestañas: se revisan una después de la otra
  perform pg_advisory_xact_lock(7702, hashtext(new.clienta_id::text));
  if exists (select 1 from public.citas c
              where c.clienta_id = new.clienta_id and c.origen = 'app' and c.estado in ('solicitada', 'aceptada', 'en_curso')
                and c.id is distinct from new.reprogramada_de and c.inicio < new.fin and coalesce(c.fin, c.inicio + interval '30 minutes') > new.inicio) then
    raise exception 'Ya tienes otra cita a esa hora' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.citas_sin_doble() from public, anon, authenticated;
create trigger citas_sin_doble before insert on public.citas for each row execute function public.citas_sin_doble();

-- ¿Esta persona ya atiende a alguien a esa hora, por su cuenta o en un salón?
create function public.persona_atiende(p_usuario text, p_ini timestamptz, p_fin timestamptz, p_sin bigint[] default '{}') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.citas c join public.salones s on s.id = c.salon_id
                  where s.owner_id = p_usuario and s.tipo = 'independiente' and c.estado in ('solicitada', 'aceptada', 'en_curso')
                    and c.inicio < p_fin and c.fin > p_ini and c.id <> all (p_sin))
      or exists (select 1 from public.vinculos_pro v join public.cita_tareas t on t.equipo_id = v.equipo_id join public.citas c on c.id = t.cita_id
                  where v.usuario_id = p_usuario and c.estado in ('solicitada', 'aceptada', 'en_curso')
                    and t.inicio < p_fin and t.fin > p_ini and c.id <> all (p_sin))
$$;
revoke all on function public.persona_atiende(text, timestamptz, timestamptz, bigint[]) from public, anon, authenticated;

create or replace function public.equipo_libre(e public.equipo, p_ini timestamptz, p_fin timestamptz, p_sin bigint[] default '{}') returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_ini timestamp := p_ini at time zone 'America/Panama'; v_fin timestamp := p_fin at time zone 'America/Panama'; h jsonb; r text[];
begin
  if e.horario <> '{}'::jsonb then
    h := e.horario -> extract(dow from v_ini)::int::text;
    if h is null or jsonb_typeof(h) <> 'array' or jsonb_array_length(h) < 2 or coalesce(h ->> 0, '') = '' or coalesce(h ->> 1, '') = '' then return false; end if;
    if v_ini < v_ini::date + (h ->> 0)::time or v_fin > v_ini::date + (h ->> 1)::time then return false; end if;
  end if;
  r := regexp_match(e.descanso, '^\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})\s*$');
  if r is not null and v_ini < v_ini::date + r[2]::time and v_fin > v_ini::date + r[1]::time then return false; end if;
  return not exists (select 1 from public.bloqueos b where b.salon_id = e.salon_id and (b.profesional_id is null or b.profesional_id = e.id) and b.inicio < p_fin and b.fin > p_ini)
     and not exists (select 1 from public.cita_tareas t join public.citas c on c.id = t.cita_id
                      where t.equipo_id = e.id and t.inicio < p_fin and t.fin > p_ini and c.estado in ('solicitada', 'aceptada', 'en_curso') and c.id <> all (p_sin))
     and not exists (select 1 from public.vinculos_pro v where v.equipo_id = e.id and public.persona_atiende(v.usuario_id, p_ini, p_fin, p_sin));
end $$;

create or replace function public.horarios_ocupados(p_salon bigint, p_dia date)
returns table (inicio timestamptz, fin timestamptz, propia boolean)
language sql stable security definer set search_path = '' as $$
  select x.* from (
    select c.inicio, c.fin, c.clienta_id = (select auth.uid())
      from public.citas c
     where c.salon_id = p_salon and c.estado in ('solicitada', 'aceptada', 'en_curso')
       and (c.inicio at time zone 'America/Panama')::date = p_dia
    union all
    select b.inicio, b.fin, false from public.bloqueos b
     where b.salon_id = p_salon and b.profesional_id is null
       and (b.inicio at time zone 'America/Panama')::date <= p_dia and (b.fin at time zone 'America/Panama')::date >= p_dia
    union all
    -- Lo que esta profesional tiene asignado en un salón
    select t.inicio, t.fin, false from public.salones s join public.vinculos_pro v on v.usuario_id = s.owner_id
      join public.cita_tareas t on t.equipo_id = v.equipo_id join public.citas c on c.id = t.cita_id
     where s.id = p_salon and s.tipo = 'independiente' and c.estado in ('solicitada', 'aceptada', 'en_curso')
       and (t.inicio at time zone 'America/Panama')::date = p_dia
    order by 1) x
   where public.negocio_visible(p_salon) and p_dia between current_date - 1 and current_date + 400
$$;
