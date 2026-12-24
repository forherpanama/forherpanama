-------------------------------------------------------------------------------
-- Quién hace cada servicio de una cita en el salón (24 dic 2026)
--   Antes: el salón entero era una sola agenda; con tres estilistas solo cabía una clienta a la vez, y al reservar
--   se podía elegir a alguien que no hace ese servicio.
--   Ahora: cada servicio de la cita tiene su estilista. Una hora está libre si hay alguien del equipo que hace ese
--   servicio, trabaja a esa hora y no tiene otra cita. Las independientes siguen igual: una persona, una agenda.
-------------------------------------------------------------------------------
create table public.cita_tareas (
  cita_id        bigint not null references public.citas(id) on delete cascade,
  servicio_clave text not null,
  orden          int not null,
  equipo_id      bigint references public.equipo(id) on delete set null,
  inicio         timestamptz not null,
  fin            timestamptz not null check (fin > inicio),
  primary key (cita_id, servicio_clave)
);
create index cita_tareas_equipo_idx on public.cita_tareas (equipo_id, inicio);
comment on table public.cita_tareas is 'Quién hace cada servicio de una cita en salón y a qué hora. La escribe solo la base de datos.';
alter table public.cita_tareas enable row level security;
revoke all on public.cita_tareas from anon, authenticated;
grant select on public.cita_tareas to authenticated;

-- ¿Esta cita tiene un servicio que me toca hacer? (función aparte para que las reglas de citas y tareas no se llamen entre sí)
create function public.tengo_tarea(p_cita bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.cita_tareas t join public.vinculos_pro v on v.equipo_id = t.equipo_id
                  where t.cita_id = p_cita and v.usuario_id = auth.uid())
$$;
revoke all on function public.tengo_tarea(bigint) from public, anon;
grant execute on function public.tengo_tarea(bigint) to authenticated;

create policy cita_tareas_duena on public.cita_tareas for select to authenticated
  using (exists (select 1 from public.citas c join public.salones s on s.id = c.salon_id where c.id = cita_id and s.owner_id = (select auth.uid())));
create policy cita_tareas_estilista on public.cita_tareas for select to authenticated
  using (exists (select 1 from public.vinculos_pro v where v.equipo_id = cita_tareas.equipo_id and v.usuario_id = (select auth.uid())));

-- Quiénes hacen un servicio: las marcadas en el servicio; si no hay, las que lo tienen en su ficha; una ficha vacía hace de todo
create function public.hace_servicio(e public.equipo, p_servicio text) returns boolean
language sql stable security definer set search_path = '' as $$
  select e.activo and e.rol <> 'recepcion' and coalesce((
    select case when cardinality(s.profesionales) > 0 then e.id = any (s.profesionales)
                else cardinality(e.especialidades) = 0 or p_servicio = any (e.especialidades) end
      from public.servicios_salon s where s.salon_id = e.salon_id and s.servicio_clave = p_servicio), false)
$$;
revoke all on function public.hace_servicio(public.equipo, text) from public, anon, authenticated;

-- ¿Trabaja a esa hora y no tiene otra cosa?
create function public.equipo_libre(e public.equipo, p_ini timestamptz, p_fin timestamptz, p_sin bigint[] default '{}') returns boolean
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
                      where t.equipo_id = e.id and t.inicio < p_fin and t.fin > p_ini and c.estado in ('solicitada', 'aceptada', 'en_curso') and c.id <> all (p_sin));
end $$;
revoke all on function public.equipo_libre(public.equipo, timestamptz, timestamptz, bigint[]) from public, anon, authenticated;

-- Reparto propuesto: una sola persona para toda la cita si se puede; si no, la mejor para cada servicio. Sin filas = no hay espacio.
create function public.proponer_tareas(p_salon bigint, p_servicios text[], p_inicio timestamptz, p_pro bigint default null, p_sin bigint[] default '{}')
returns table (servicio_clave text, orden int, equipo_id bigint, inicio timestamptz, fin timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare v_fin timestamptz; v_todo bigint; v_ini timestamptz := p_inicio; v_antes bigint; v_id bigint; v_filas jsonb := '[]'; r record; v_dia date := (p_inicio at time zone 'America/Panama')::date;
begin
  select p_inicio + make_interval(mins => sum(s.duracion_min + s.preparacion_min)::int) into v_fin
    from public.servicios_salon s where s.salon_id = p_salon and s.servicio_clave = any (p_servicios);
  if v_fin is null or exists (select 1 from public.bloqueos b where b.salon_id = p_salon and b.profesional_id is null and b.inicio < v_fin and b.fin > p_inicio) then return; end if;

  select e.id into v_todo from public.equipo e
   where e.salon_id = p_salon and (p_pro is null or e.id = p_pro)
     and not exists (select 1 from unnest(p_servicios) k where not public.hace_servicio(e, k))
     and public.equipo_libre(e, p_inicio, v_fin, p_sin)
   order by (select count(*) from public.cita_tareas t join public.citas c on c.id = t.cita_id
              where t.equipo_id = e.id and c.estado in ('solicitada', 'aceptada', 'en_curso') and (t.inicio at time zone 'America/Panama')::date = v_dia), e.id limit 1;
  if v_todo is null and p_pro is not null then return; end if;

  for r in select k.c, k.o::int as o, s.duracion_min + s.preparacion_min as mins from unnest(p_servicios) with ordinality k(c, o)
             join public.servicios_salon s on s.salon_id = p_salon and s.servicio_clave = k.c order by k.o loop
    v_id := v_todo;
    if v_id is null then
      select e.id into v_id from public.equipo e
       where e.salon_id = p_salon and public.hace_servicio(e, r.c) and public.equipo_libre(e, v_ini, v_ini + make_interval(mins => r.mins), p_sin)
       order by (e.id is not distinct from v_antes) desc,
                (select count(*) from public.cita_tareas t join public.citas c on c.id = t.cita_id
                  where t.equipo_id = e.id and c.estado in ('solicitada', 'aceptada', 'en_curso') and (t.inicio at time zone 'America/Panama')::date = v_dia), e.id limit 1;
      -- Nadie del equipo está marcado para este servicio: queda por asignar, y solo cabe uno así a la vez
      if v_id is null and (exists (select 1 from public.equipo e where e.salon_id = p_salon and public.hace_servicio(e, r.c))
          or exists (select 1 from public.cita_tareas t join public.citas c on c.id = t.cita_id
                      where c.salon_id = p_salon and t.equipo_id is null and c.estado in ('solicitada', 'aceptada', 'en_curso') and c.id <> all (p_sin)
                        and t.inicio < v_ini + make_interval(mins => r.mins) and t.fin > v_ini)) then return; end if;
    end if;
    v_filas := v_filas || jsonb_build_object('s', r.c, 'o', r.o, 'e', v_id, 'i', v_ini, 'f', v_ini + make_interval(mins => r.mins));
    v_ini := v_ini + make_interval(mins => r.mins); v_antes := v_id;
  end loop;
  return query select x ->> 's', (x ->> 'o')::int, (x ->> 'e')::bigint, (x ->> 'i')::timestamptz, (x ->> 'f')::timestamptz from jsonb_array_elements(v_filas) x;
end $$;
revoke all on function public.proponer_tareas(bigint, text[], timestamptz, bigint, bigint[]) from public, anon, authenticated;

-- Horas tomadas para estos servicios. «exacto»: solo esa hora de inicio no sirve (no hay quién la atienda completa).
-- No dice quién reservó, qué servicio ni qué estilista está ocupada.
create function public.horas_tomadas(p_salon bigint, p_dia date, p_servicios text[], p_pro bigint default null, p_reprograma bigint default null)
returns table (inicio timestamptz, fin timestamptz, propia boolean, exacto boolean)
language plpgsql stable security definer set search_path = '' as $$
declare s public.salones; v_sin bigint[] := '{}'; v timestamptz; v_cierra timestamptz;
begin
  if not public.negocio_visible(p_salon) or p_dia not between current_date - 1 and current_date + 400 or cardinality(p_servicios) not between 1 and 6 then return; end if;
  select * into s from public.salones where id = p_salon;
  if s.tipo <> 'salon' then
    return query select o.inicio, o.fin, o.propia, false from public.horarios_ocupados(p_salon, p_dia) o; return;
  end if;
  select array_agg(c.id) into v_sin from public.citas c where c.id = p_reprograma and c.clienta_id = auth.uid();
  return query select b.inicio, b.fin, false, false from public.bloqueos b where b.salon_id = p_salon and b.profesional_id is null
     and (b.inicio at time zone 'America/Panama')::date <= p_dia and (b.fin at time zone 'America/Panama')::date >= p_dia;
  v := (p_dia + s.hora_apertura) at time zone 'America/Panama'; v_cierra := (p_dia + s.hora_cierre) at time zone 'America/Panama';
  while v < v_cierra loop
    if v > now() and not exists (select 1 from public.proponer_tareas(p_salon, p_servicios, v, p_pro, coalesce(v_sin, '{}'))) then
      return query select v, v + interval '30 minutes', false, true;
    end if;
    v := v + interval '30 minutes';
  end loop;
end $$;
revoke all on function public.horas_tomadas(bigint, date, text[], bigint, bigint) from public;
grant execute on function public.horas_tomadas(bigint, date, text[], bigint, bigint) to anon, authenticated;

-- Quién puede con todo lo elegido, para que la clienta solo vea a quienes sí
create function public.equipo_que_hace(p_salon bigint, p_servicios text[]) returns setof bigint
language sql stable security definer set search_path = '' as $$
  select e.id from public.equipo e where e.salon_id = p_salon and public.negocio_visible(p_salon) and cardinality(p_servicios) <= 6
     and not exists (select 1 from unnest(p_servicios) k where not public.hace_servicio(e, k)) order by e.id
$$;
revoke all on function public.equipo_que_hace(bigint, text[]) from public;
grant execute on function public.equipo_que_hace(bigint, text[]) to anon, authenticated;

-------------------------------------------------------------------------------
-- Al reservar
-------------------------------------------------------------------------------
-- La hora única por negocio queda solo para las independientes
alter table public.citas add column una_agenda boolean not null default true;
comment on column public.citas.una_agenda is 'Independiente: una sola cita por hora. En un salón lo decide el equipo.';
select set_config('forher.mantenimiento', 'si', true);
update public.citas c set una_agenda = false from public.salones s where s.id = c.salon_id and s.tipo = 'salon';
select set_config('forher.mantenimiento', '', true);
drop index public.citas_horario_unico;
create unique index citas_horario_unico on public.citas (salon_id, inicio) where una_agenda and estado in ('solicitada', 'aceptada', 'en_curso');

create or replace function public.citas_sin_cruce() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_nombre text;
begin
  -- Una reserva a la vez por negocio: dos clientas no se quedan con la misma última estilista
  perform pg_advisory_xact_lock(7701, new.salon_id::int);
  new.una_agenda := (select s.tipo from public.salones s where s.id = new.salon_id) <> 'salon';
  if not new.una_agenda then
    if new.profesional_id is not null and not exists (select 1 from public.equipo e where e.id = new.profesional_id and e.salon_id = new.salon_id
         and not exists (select 1 from unnest(new.servicios) k where not public.hace_servicio(e, k))) then
      select nombre into v_nombre from public.equipo where id = new.profesional_id and salon_id = new.salon_id;
      raise exception 'Esa estilista no hace ese servicio%', coalesce(': ' || v_nombre, '') using errcode = '23514';
    end if;
    if not exists (select 1 from public.proponer_tareas(new.salon_id, new.servicios, new.inicio, new.profesional_id, array_remove(array[new.reprogramada_de], null))) then
      raise exception 'Ese horario ya está ocupado' using errcode = '23505';
    end if;
  elsif exists (select 1 from public.horarios_ocupados(new.salon_id, (new.inicio at time zone 'America/Panama')::date) o
     where not o.propia and o.inicio < new.fin and new.inicio < coalesce(o.fin, o.inicio + interval '30 minutes')) then
    raise exception 'Ese horario ya está ocupado' using errcode = '23505';
  end if;
  return new;
end $$;
revoke all on function public.citas_sin_cruce() from public, anon, authenticated;

create function public.citas_crear_tareas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.cita_tareas (cita_id, servicio_clave, orden, equipo_id, inicio, fin)
    select new.id, p.servicio_clave, p.orden, p.equipo_id, p.inicio, p.fin
      from public.proponer_tareas(new.salon_id, new.servicios, new.inicio, new.profesional_id, array_remove(array[new.reprogramada_de], null)) p
     where (select s.tipo from public.salones s where s.id = new.salon_id) = 'salon';
  return null;
end $$;
revoke all on function public.citas_crear_tareas() from public, anon, authenticated;
create trigger citas_a_tareas after insert on public.citas for each row execute function public.citas_crear_tareas();

-------------------------------------------------------------------------------
-- Al aceptar o reasignar
-------------------------------------------------------------------------------
-- El salón reparte los servicios. p_reparto: {"corte": 12, "manicura": 14}. Revisa que cada una lo haga y esté libre.
create function public.asignar_cita(p_cita bigint, p_reparto jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.citas; t record; e public.equipo;
begin
  select x.* into c from public.citas x join public.salones s on s.id = x.salon_id where x.id = p_cita and s.owner_id = auth.uid() and s.tipo = 'salon';
  if c.id is null then raise exception 'Esa cita no es de tu salón' using errcode = '42501'; end if;
  if c.estado not in ('solicitada', 'aceptada', 'en_curso') then raise exception 'Esa cita ya se cerró' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(7701, c.salon_id::int);
  for t in select * from public.cita_tareas where cita_id = p_cita order by orden loop
    if not p_reparto ? t.servicio_clave or (p_reparto ->> t.servicio_clave)::bigint is not distinct from t.equipo_id then continue; end if;
    select * into e from public.equipo x where x.id = (p_reparto ->> t.servicio_clave)::bigint and x.salon_id = c.salon_id;
    if e.id is null then raise exception 'Elige a alguien de tu equipo' using errcode = '23514'; end if;
    if not public.hace_servicio(e, t.servicio_clave) then raise exception '% no hace ese servicio. Puedes cambiarlo en Equipo.', e.nombre using errcode = '23514'; end if;
    if not public.equipo_libre(e, t.inicio, t.fin, array[p_cita]) then raise exception '% no está libre a esa hora', e.nombre using errcode = '23505'; end if;
    update public.cita_tareas set equipo_id = e.id where cita_id = p_cita and servicio_clave = t.servicio_clave;
  end loop;
  perform set_config('forher.asignando', 'si', true);
  update public.citas set profesional_id = (select x.equipo_id from public.cita_tareas x where x.cita_id = p_cita order by x.orden limit 1) where id = p_cita;
  perform set_config('forher.asignando', '', true);
  if c.estado <> 'solicitada' then perform public.avisar_equipo_cita(p_cita); end if;
end $$;
revoke all on function public.asignar_cita(bigint, jsonb) from public, anon;
grant execute on function public.asignar_cita(bigint, jsonb) to authenticated;

-- Aceptar sin decir quién toma el reparto propuesto; cambiar a la estilista de la cita le pasa todos los servicios
create function public.citas_tomar_tareas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_primera bigint; e public.equipo; t record;
begin
  if coalesce(current_setting('forher.asignando', true), '') = 'si' or coalesce(current_setting('forher.mantenimiento', true), '') = 'si'
     or new.estado not in ('aceptada', 'en_curso') or not exists (select 1 from public.cita_tareas where cita_id = new.id) then return new; end if;
  if new.profesional_id is not null and new.profesional_id is distinct from old.profesional_id then
    perform pg_advisory_xact_lock(7701, new.salon_id::int);
    select * into e from public.equipo x where x.id = new.profesional_id and x.salon_id = new.salon_id;
    for t in select * from public.cita_tareas where cita_id = new.id order by orden loop
      if t.equipo_id is not distinct from e.id then continue; end if;
      if e.id is null or not public.hace_servicio(e, t.servicio_clave) then raise exception '% no hace ese servicio. Puedes cambiarlo en Equipo.', coalesce(e.nombre, 'Esa persona') using errcode = '23514'; end if;
      if not public.equipo_libre(e, t.inicio, t.fin, array[new.id]) then raise exception '% no está libre a esa hora', e.nombre using errcode = '23505'; end if;
      update public.cita_tareas set equipo_id = e.id where cita_id = new.id and servicio_clave = t.servicio_clave;
    end loop;
  elsif new.profesional_id is null then
    select x.equipo_id into v_primera from public.cita_tareas x where x.cita_id = new.id order by x.orden limit 1;
    new.profesional_id := v_primera;
  end if;
  return new;
end $$;
revoke all on function public.citas_tomar_tareas() from public, anon, authenticated;
create trigger citas_c_tareas before update on public.citas for each row execute function public.citas_tomar_tareas();

-- A cada estilista con un servicio en la cita le llega su aviso, con lo que le toca a ella
create function public.avisar_equipo_cita(p_cita bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
    select v.usuario_id, c.salon_id, 'estilista', 'cita_asignada', c.id,
           public.datos_aviso_cita(c) || jsonb_build_object('servicios', jsonb_agg(t.servicio_clave order by t.orden), 'inicio', min(t.inicio))
      from public.citas c join public.cita_tareas t on t.cita_id = c.id join public.vinculos_pro v on v.equipo_id = t.equipo_id
      join public.salones s on s.id = c.salon_id
     where c.id = p_cita and c.origen <> 'manual' and v.usuario_id is distinct from s.owner_id
     group by v.usuario_id, c.id, c.*
    on conflict do nothing;
exception when others then raise warning 'aviso al equipo, cita %: %', p_cita, sqlerrm;
end $$;
revoke all on function public.avisar_equipo_cita(bigint) from public, anon, authenticated;
create function public.citas_avisar_equipo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'aceptada' and old.estado = 'solicitada' then perform public.avisar_equipo_cita(new.id);
  elsif new.estado = 'cancelada' and old.estado = 'aceptada' and new.origen <> 'manual' then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
      select distinct on (v.usuario_id) v.usuario_id, new.salon_id, 'estilista', 'cita_cancelada', new.id, public.datos_aviso_cita(new)
        from public.cita_tareas t join public.vinculos_pro v on v.equipo_id = t.equipo_id join public.salones s on s.id = new.salon_id
       where t.cita_id = new.id and t.equipo_id is distinct from new.profesional_id and v.usuario_id is distinct from s.owner_id on conflict do nothing;
  end if;
  return null;
exception when others then raise warning 'aviso al equipo, cita %: %', new.id, sqlerrm; return null;
end $$;
revoke all on function public.citas_avisar_equipo() from public, anon, authenticated;
create trigger citas_y_avisar_equipo after update of estado on public.citas for each row execute function public.citas_avisar_equipo();

-------------------------------------------------------------------------------
-- La estilista ve y avanza las citas donde tiene un servicio, aunque no sea la primera
-------------------------------------------------------------------------------
create policy citas_lectura_tarea on public.citas for select to authenticated
  using (estado <> 'solicitada' and (select public.tengo_tarea(citas.id)));
create policy citas_actualizar_tarea on public.citas for update to authenticated
  using (estado in ('aceptada', 'en_curso') and (select public.tengo_tarea(citas.id)))
  with check ((select public.tengo_tarea(citas.id)));
do $$ declare v text := pg_get_functiondef('public.citas_al_cambiar()'::regprocedure); w text;
begin
  w := replace(v, 'select old.clienta_id <> auth.uid() and exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid())', 'select old.clienta_id <> auth.uid() and (public.tengo_tarea(old.id) or exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid()))');
  if w = v then raise exception 'citas_al_cambiar cambió: revisar'; end if;
  execute w;
end $$;

-------------------------------------------------------------------------------
-- Lo que ya existe
-------------------------------------------------------------------------------
-- Negocios de ejemplo: cada colaboradora queda con los servicios de su zona
update public.equipo e set especialidades = x.claves
  from (select e2.id, array_agg(ss.servicio_clave order by ss.servicio_clave) claves
          from public.equipo e2 join public.salones s on s.id = e2.salon_id and s.es_demo and s.tipo = 'salon'
          join public.servicios_salon ss on ss.salon_id = s.id join public.servicios c on c.clave = ss.servicio_clave
         where case when e2.especialidad ilike '%cabello%' then c.zona = 'cabello' when e2.especialidad ilike '%uñas%' then c.zona = 'manos_pies' else c.zona not in ('cabello', 'manos_pies') end
         group by e2.id) x
 where e.id = x.id and cardinality(e.especialidades) = 0;
-- Las citas de salón que ya estaban: mantienen a su estilista; el resto queda por asignar
insert into public.cita_tareas (cita_id, servicio_clave, orden, equipo_id, inicio, fin)
  select c.id, k.s, k.o, c.profesional_id,
         c.inicio + make_interval(mins => coalesce(sum(x.mins) over (partition by c.id order by k.o rows between unbounded preceding and 1 preceding), 0)::int),
         c.inicio + make_interval(mins => sum(x.mins) over (partition by c.id order by k.o)::int)
    from public.citas c join public.salones s on s.id = c.salon_id and s.tipo = 'salon'
    cross join lateral unnest(case when cardinality(c.servicios) > 0 then c.servicios else array[c.servicio_clave] end) with ordinality k(s, o)
    cross join lateral (select coalesce((select ss.duracion_min + ss.preparacion_min from public.servicios_salon ss where ss.salon_id = c.salon_id and ss.servicio_clave = k.s), 30) as mins) x;
