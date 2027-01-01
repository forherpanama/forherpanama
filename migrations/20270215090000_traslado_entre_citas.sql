-------------------------------------------------------------------------------
-- Tiempo de traslado entre citas a domicilio (1 ene 2027)
--   Entre una cita y la siguiente cabe el camino: se estima con la distancia, la hora (con o sin hora pico) y cómo se
--   mueve la profesional. La clienta no ve las horas a las que ella no llegaría y la base tampoco las acepta.
--   Es una estimación propia: no usa tráfico en vivo. Las velocidades están solo en traslado_min().
--   Privacidad: entre clientas distintas se compara por zonas de cerca de 1 km y nunca se dice por qué una hora no está libre.
--   Lo que la profesional anota o acepta por su cuenta no se bloquea: se le advierte y ella decide.
--   Volver atrás: recrear horas_tomadas, equipo_libre y citas_sin_cruce con sus versiones anteriores y borrar lo nuevo.
-------------------------------------------------------------------------------
alter table public.salones
  add column transporte text not null default 'carro' check (transporte in ('moto', 'carro', 'transporte')),
  add column traslado_extra_min int not null default 0 check (traslado_extra_min in (0, 15, 30));
comment on column public.salones.transporte is 'Cómo se mueve la independiente entre citas. «transporte» = bus, metro o taxi.';
grant update (transporte, traslado_extra_min) on public.salones to authenticated;

-- Solo la dueña lee cómo se mueve
create function public.como_me_muevo(p_salon bigint) returns table (transporte text, traslado_extra_min int)
language sql stable security definer set search_path = '' as $$
  select s.transporte, s.traslado_extra_min from public.salones s where s.id = p_salon and s.owner_id = auth.uid()
$$;
revoke all on function public.como_me_muevo(bigint) from public, anon;
grant execute on function public.como_me_muevo(bigint) to authenticated;

-- Minutos de puerta a puerta, de 5 en 5. p_km va en línea recta; por calle se cuenta 40 % más.
create function public.traslado_min(p_km double precision, p_salida timestamptz, p_transporte text, p_extra int default 0) returns int
language plpgsql stable set search_path = '' as $$
declare v timestamp := p_salida at time zone 'America/Panama'; h time := v::time; d int := extract(dow from v);
  km double precision := greatest(p_km, 0) * 1.4; cerca double precision; lejos double precision; f double precision; fijo int := 10; m double precision;
begin
  -- km/h en los primeros 8 km (ciudad) y en el resto (vías largas)
  if d between 1 and 5 and (h between '06:00' and '09:00' or h between '15:30' and '19:30') then cerca := 14; lejos := 24; f := 0.6;
  elsif h between '09:00' and '19:30' or (d between 1 and 5 and h > '05:00' and h < '20:30') then cerca := 20; lejos := 35; f := 0.8;
  else cerca := 26; lejos := 45; f := 0.9; end if;
  m := 60 * (least(km, 8) / cerca + greatest(km - 8, 0) / lejos);
  if p_transporte = 'moto' then m := m * f; elsif p_transporte = 'transporte' then m := m * 1.5; fijo := 20; end if;
  return least(greatest(ceil((m + fijo) / 5)::int * 5, 15), 180) + coalesce(p_extra, 0);
end $$;
revoke all on function public.traslado_min(double precision, timestamptz, text, int) from public, anon, authenticated;

-- Distancia en línea recta entre dos zonas de cerca de 1 km. Sin alguno de los puntos, 6 km: un traslado corriente en la ciudad
create function public.km_entre_zonas(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision) returns double precision
language sql immutable set search_path = '' as $$
  select case when a_lat is null or a_lng is null or b_lat is null or b_lng is null then 6
    else sqrt(power((round(a_lat::numeric, 2) - round(b_lat::numeric, 2)) * 110.6, 2) + power((round(a_lng::numeric, 2) - round(b_lng::numeric, 2)) * 109.9, 2))::double precision end
$$;
revoke all on function public.km_entre_zonas(double precision, double precision, double precision, double precision) from public, anon, authenticated;

-- Dónde estará esta independiente: sus citas a domicilio, sus eventos y lo que tiene asignado en un salón. «casa» = siempre el mismo lugar
create function public.paradas_de(p_salon bigint, p_desde timestamptz, p_hasta timestamptz, p_sin bigint[] default '{}')
returns table (cita_id bigint, clienta_id text, inicio timestamptz, fin timestamptz, lat double precision, lng double precision, estado text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.clienta_id::text, c.inicio, coalesce(c.fin, c.inicio + interval '30 minutes'), d.lat, d.lng, c.estado
    from public.citas c left join public.citas_direccion d on d.cita_id = c.id
   where c.salon_id = p_salon and c.estado in ('solicitada', 'aceptada', 'en_curso') and c.id <> all (coalesce(p_sin, '{}'))
     and c.inicio < p_hasta and coalesce(c.fin, c.inicio + interval '30 minutes') > p_desde
  union all
  select null, e.clienta_id::text, lower(x.h), upper(x.h), null, null, 'evento'
    from public.eventos e cross join lateral (select public.evento_horas(e.fecha, e.hora, e.hora_inicio) as h) x
   where e.salon_id = p_salon and e.estado = 'confirmada' and e.solicitud_id is not null and not isempty(x.h) and x.h && tstzrange(p_desde, p_hasta)
  union all
  select null, null, t.inicio, t.fin, l.lat, l.lng, 'salon'
    from public.salones s join public.vinculos_pro v on v.usuario_id = s.owner_id join public.cita_tareas t on t.equipo_id = v.equipo_id
    join public.citas c on c.id = t.cita_id join public.salones l on l.id = c.salon_id
   where s.id = p_salon and c.estado in ('solicitada', 'aceptada', 'en_curso') and c.id <> all (coalesce(p_sin, '{}')) and t.inicio < p_hasta and t.fin > p_desde
$$;
revoke all on function public.paradas_de(bigint, timestamptz, timestamptz, bigint[]) from public, anon, authenticated;

-- ¿Alcanza a llegar a esta cita y, al terminar, a la que sigue? Dos citas de la misma clienta en el mismo lugar no piden camino
create function public.alcanza_a_llegar(p_salon bigint, p_ini timestamptz, p_fin timestamptz, p_lat double precision, p_lng double precision, p_clienta text default null, p_sin bigint[] default '{}')
returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.paradas_de(p_salon, p_ini - interval '4 hours', p_fin + interval '4 hours', p_sin) x join public.salones s on s.id = p_salon
      cross join lateral (select public.km_entre_zonas(x.lat, x.lng, p_lat, p_lng) as km) k
     where not coalesce(x.clienta_id = p_clienta and abs(x.lat - p_lat) < 0.001 and abs(x.lng - p_lng) < 0.001, false)
       and case when x.inicio < p_ini then x.fin + make_interval(mins => public.traslado_min(k.km, x.fin, s.transporte, s.traslado_extra_min)) > p_ini
                else p_fin + make_interval(mins => public.traslado_min(k.km, p_fin, s.transporte, s.traslado_extra_min)) > x.inicio end)
$$;
revoke all on function public.alcanza_a_llegar(bigint, timestamptz, timestamptz, double precision, double precision, text, bigint[]) from public, anon, authenticated;

-- Horas tomadas: a la independiente se le suman las horas a las que no llegaría (solo con p_domicilio, que manda la app desde la v308).
-- El punto solo se usa con sesión; sin punto se cuenta un traslado corriente.
drop function public.horas_tomadas(bigint, date, text[], bigint, bigint);
create function public.horas_tomadas(p_salon bigint, p_dia date, p_servicios text[], p_pro bigint default null, p_reprograma bigint default null,
  p_lat double precision default null, p_lng double precision default null)
returns table (inicio timestamptz, fin timestamptz, propia boolean, exacto boolean)
language plpgsql stable security definer set search_path = '' as $$
declare s public.salones; v_sin bigint[] := '{}'; v timestamptz; v_cierra timestamptz; v_dura interval; v_yo text := auth.uid();
begin
  if not public.negocio_visible(p_salon) or p_dia not between current_date - 1 and current_date + 400 or cardinality(p_servicios) not between 1 and 6 then return; end if;
  select * into s from public.salones where id = p_salon;
  select array_agg(c.id) into v_sin from public.citas c where c.id = p_reprograma and c.clienta_id = auth.uid();
  v := (p_dia + s.hora_apertura) at time zone 'America/Panama'; v_cierra := (p_dia + s.hora_cierre) at time zone 'America/Panama';
  if s.tipo <> 'salon' then
    return query select o.inicio, o.fin, o.propia, false from public.horarios_ocupados(p_salon, p_dia) o;
    if v_yo is null or p_lat is null or p_lng is null then p_lat := null; p_lng := null; end if;
    select make_interval(mins => sum(x.duracion_min + x.preparacion_min)::int) into v_dura from public.servicios_salon x where x.salon_id = p_salon and x.servicio_clave = any (p_servicios);
    if v_dura is null or not exists (select 1 from public.paradas_de(p_salon, v - interval '4 hours', v_cierra + interval '4 hours', v_sin)) then return; end if;
    while v < v_cierra loop
      if v > now() and not public.alcanza_a_llegar(p_salon, v, v + v_dura, p_lat, p_lng, v_yo, v_sin) then
        return query select v, v + interval '30 minutes', false, true;
      end if;
      v := v + interval '30 minutes';
    end loop;
    return;
  end if;
  return query select b.inicio, b.fin, false, false from public.bloqueos b where b.salon_id = p_salon and b.profesional_id is null
     and (b.inicio at time zone 'America/Panama')::date <= p_dia and (b.fin at time zone 'America/Panama')::date >= p_dia;
  while v < v_cierra loop
    if v > now() and not exists (select 1 from public.proponer_tareas(p_salon, p_servicios, v, p_pro, coalesce(v_sin, '{}'))) then
      return query select v, v + interval '30 minutes', false, true;
    end if;
    v := v + interval '30 minutes';
  end loop;
end $$;
revoke all on function public.horas_tomadas(bigint, date, text[], bigint, bigint, double precision, double precision) from public;
grant execute on function public.horas_tomadas(bigint, date, text[], bigint, bigint, double precision, double precision) to anon, authenticated;

-- La dueña que además va a domicilio tampoco puede tomar una cita en su salón a la que no llegaría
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
     and not exists (select 1 from public.vinculos_pro v where v.equipo_id = e.id and public.persona_atiende(v.usuario_id, p_ini, p_fin, p_sin))
     and not exists (select 1 from public.vinculos_pro v join public.salones i on i.owner_id = v.usuario_id and i.tipo = 'independiente' join public.salones l on l.id = e.salon_id
                      cross join lateral public.paradas_de(i.id, p_ini - interval '4 hours', p_fin + interval '4 hours', p_sin) x
                      where v.equipo_id = e.id and x.estado <> 'salon'
                        and case when x.inicio < p_ini then x.fin + make_interval(mins => public.traslado_min(public.km_entre_zonas(x.lat, x.lng, l.lat, l.lng), x.fin, i.transporte, i.traslado_extra_min)) > p_ini
                                 else p_fin + make_interval(mins => public.traslado_min(public.km_entre_zonas(x.lat, x.lng, l.lat, l.lng), p_fin, i.transporte, i.traslado_extra_min)) > x.inicio end);
end $$;

-- Al reservar vale la misma regla que en la barra de horas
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
     where not o.propia and o.inicio < new.fin and new.inicio < coalesce(o.fin, o.inicio + interval '30 minutes'))
     or (new.origen = 'app' and not public.alcanza_a_llegar(new.salon_id, new.inicio, new.fin, new.destino_lat, new.destino_lng, new.clienta_id::text, array_remove(array[new.reprogramada_de], null))) then
    raise exception 'Ese horario ya está ocupado' using errcode = '23505';
  end if;
  return new;
end $$;
revoke all on function public.citas_sin_cruce() from public, anon, authenticated;

-- El camino a cada cita: cuánto tarda, a qué hora salir y si alcanza. La primera del día sale desde la zona de la profesional.
create function public.traslados_de(p_salon bigint, p_hasta timestamptz) returns table (cita_id bigint, minutos int, salir timestamptz, alcanza boolean, antes_fin timestamptz)
language sql stable security definer set search_path = '' as $$
  with s as (select * from public.salones where id = p_salon and tipo = 'independiente'),
  p as (select x.* from s cross join lateral public.paradas_de(s.id, now() - interval '12 hours', p_hasta) x),
  y as (select p.*, a.fin as a_fin, a.lat as a_lat, a.lng as a_lng, a.clienta_id as a_clienta
          from p join public.citas c on c.id = p.cita_id and c.modalidad = 'domicilio'
          left join lateral (select q.* from p q where q.inicio < p.inicio and q.cita_id is distinct from p.cita_id
             and (q.inicio at time zone 'America/Panama')::date = (p.inicio at time zone 'America/Panama')::date order by q.inicio desc limit 1) a on true),
  z as (select y.*, case when y.a_clienta = y.clienta_id and abs(y.a_lat - y.lat) < 0.001 and abs(y.a_lng - y.lng) < 0.001 then 0
          else public.traslado_min(case when y.a_fin is null then public.km_entre_zonas(s.lat, s.lng, y.lat, y.lng) else public.km_entre_zonas(y.a_lat, y.a_lng, y.lat, y.lng) end,
                 coalesce(y.a_fin, y.inicio - interval '45 minutes'), s.transporte, s.traslado_extra_min) end as m from y cross join s)
  select z.cita_id, z.m, z.inicio - make_interval(mins => z.m), coalesce(z.a_fin + make_interval(mins => z.m) <= z.inicio, true), z.a_fin from z
$$;
revoke all on function public.traslados_de(bigint, timestamptz) from public, anon, authenticated;

-- Para su agenda. De una solicitud sin aceptar ve el tiempo estimado, no el punto
create function public.mis_traslados(p_salon bigint) returns table (cita_id bigint, minutos int, salir timestamptz, alcanza boolean, antes_fin timestamptz)
language sql stable security definer set search_path = '' as $$
  select t.* from public.traslados_de(p_salon, now() + interval '60 days') t
   where exists (select 1 from public.salones s where s.id = p_salon and s.owner_id = auth.uid())
$$;
revoke all on function public.mis_traslados(bigint) from public, anon;
grant execute on function public.mis_traslados(bigint) to authenticated;

-------------------------------------------------------------------------------
-- Avisos del camino: «sal ya» a la profesional; «va en camino» y «llega tarde» a la clienta
-------------------------------------------------------------------------------
create table public.citas_llegada (
  cita_id bigint primary key references public.citas(id) on delete cascade,
  tarde_min int not null default 0 check (tarde_min between 0 and 120),
  llega_en timestamptz not null,
  avisada_en timestamptz not null default now()
);
comment on table public.citas_llegada is 'La profesional avisó que va en camino y a qué hora llega. Solo la escribe avisar_llegada().';
alter table public.citas_llegada enable row level security;
revoke all on public.citas_llegada from anon, authenticated;
grant select on public.citas_llegada to authenticated;
create policy citas_llegada_ver on public.citas_llegada for select to authenticated using (exists (select 1 from public.citas c where c.id = cita_id));

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada', 'cita_reasignada',
  'cita_por_cerrar', 'cita_sin_respuesta', 'cita_sin_cierre', 'cita_adelantada', 'cita_salir', 'cita_en_camino', 'cita_tarde'));
alter table public.correos_cita drop constraint correos_cita_tipo_check;
alter table public.correos_cita add constraint correos_cita_tipo_check
  check (tipo in ('confirmada', 'cancelada', 'cancelada_clienta', 'reprogramada', 'cambio_rechazado', 'recordatorio', 'solicitada', 'rechazada', 'adelantada', 'tarde'));

-- p_tarde: minutos después de la hora de la cita; 0 = llega a tiempo
create function public.avisar_llegada(p_cita bigint, p_tarde int default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.citas; s public.salones; v_tipo text := case when p_tarde > 0 then 'cita_tarde' else 'cita_en_camino' end;
begin
  select x.* into c from public.citas x where x.id = p_cita for update;
  select * into s from public.salones where id = c.salon_id and owner_id = auth.uid() and tipo = 'independiente';
  if s.id is null then raise exception 'Esa cita no es tuya' using errcode = '42501'; end if;
  if p_tarde is null or p_tarde not between 0 and 120 then raise exception 'Revisa los minutos' using errcode = '23514'; end if;
  if c.estado <> 'aceptada' or c.modalidad <> 'domicilio' or now() not between c.inicio - interval '4 hours' and c.inicio + interval '3 hours' then
    raise exception 'Esta cita ya no recibe ese aviso' using errcode = '23514';
  end if;
  -- El mismo aviso no se repite
  if exists (select 1 from public.citas_llegada l where l.cita_id = c.id and l.tarde_min = p_tarde) then return; end if;
  insert into public.citas_llegada (cita_id, tarde_min, llega_en) values (c.id, p_tarde, c.inicio + make_interval(mins => p_tarde))
    on conflict (cita_id) do update set tarde_min = excluded.tarde_min, llega_en = excluded.llega_en, avisada_en = now();
  if c.origen <> 'app' or c.clienta_id is null then return; end if;
  delete from public.notificaciones where cita_id = c.id and usuario_id = c.clienta_id::text and tipo in ('cita_en_camino', 'cita_tarde');
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, enviada_en)
    select c.clienta_id, s.id, 'clienta', v_tipo, c.id, jsonb_build_object('negocio', s.nombre, 'inicio', c.inicio, 'llega', c.inicio + make_interval(mins => p_tarde)), now()
     where exists (select 1 from auth."user" u where u.id = c.clienta_id) on conflict do nothing;
end $$;
revoke all on function public.avisar_llegada(bigint, int) from public, anon;
grant execute on function public.avisar_llegada(bigint, int) to authenticated;

-- «Es hora de salir»: una vez por cita, desde 10 minutos antes. Sale cada vez que alguien usa la app (como los demás avisos)
create function public.salidas_avisar() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
    select s.owner_id, s.id, 'negocio', 'cita_salir', c.id, public.datos_aviso_cita(c) || jsonb_build_object('salir', t.salir, 'minutos', t.minutos)
      from (select distinct x.salon_id from public.citas x where x.estado = 'aceptada' and x.modalidad = 'domicilio' and x.inicio between now() and now() + interval '4 hours') q
      join public.salones s on s.id = q.salon_id and s.tipo = 'independiente' and s.owner_id is not null
      cross join lateral public.traslados_de(s.id, now() + interval '4 hours') t join public.citas c on c.id = t.cita_id
     where c.estado = 'aceptada' and c.inicio > now() and t.salir - interval '10 minutes' <= now()
       and not exists (select 1 from public.citas_llegada l where l.cita_id = c.id)
    on conflict do nothing;
  get diagnostics n = row_count; return n;
end $$;
revoke all on function public.salidas_avisar() from public, anon, authenticated;
grant execute on function public.salidas_avisar() to service_role;
