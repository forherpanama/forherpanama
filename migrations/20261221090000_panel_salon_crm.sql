-- Plataforma web del salón (CRM / SaaS): equipo, servicios, citas manuales,
-- calificación interna de clientas, eventos y cotizaciones, bloqueos de agenda,
-- embudo del perfil y encuesta NPS. Todo lo privado queda solo para la dueña.

-------------------------------------------------------------------------------
-- Equipo: contacto, especialidades, horario semanal, descanso, rol y estado
-------------------------------------------------------------------------------
alter table public.equipo
  add column telefono text,
  add column especialidades text[] not null default '{}',       -- claves de servicio que puede hacer
  add column horario jsonb not null default '{}',               -- {"1":["09:00","17:00"], ... "0": null}
  add column descanso text not null default '',                 -- p. ej. "13:00-14:00"
  add column ausencias text not null default '',
  add column rol text not null default 'estilista' check (rol in ('administradora', 'recepcion', 'estilista')),
  add column desde date not null default current_date;

-------------------------------------------------------------------------------
-- Servicios del salón: estado, detalle, dónde se ofrece y quién lo hace
-------------------------------------------------------------------------------
alter table public.servicios_salon
  add column activo boolean not null default true,
  add column descripcion text not null default '',
  add column preparacion_min integer not null default 0 check (preparacion_min between 0 and 120),
  add column en_salon boolean not null default true,
  add column a_domicilio boolean not null default false,
  add column pide_anticipo boolean not null default false,
  add column profesionales bigint[] not null default '{}';

-- Las clientas solo ven servicios activos; la dueña ve todos los suyos.
drop policy if exists servicios_salon_lectura on public.servicios_salon;
create policy servicios_salon_lectura on public.servicios_salon for select to anon, authenticated
  using (activo or exists (select 1 from public.salones s
                            where s.id = salon_id and s.owner_id = (select auth.uid())));

-------------------------------------------------------------------------------
-- Citas: origen (app o manual), cargo por no show y llegada tarde
-------------------------------------------------------------------------------
alter table public.citas
  add column origen text not null default 'app' check (origen in ('app', 'manual')),
  add column cargo_no_show_centavos integer check (cargo_no_show_centavos >= 0),
  add column llego_tarde_min integer check (llego_tarde_min >= 0);

create or replace function public.citas_al_crear() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_lista text[];
  v_precio int;
  v_duracion int;
  v_ofrecidos int;
  v_es_duena boolean;
begin
  select coalesce(array_agg(c order by o), '{}') into v_lista
    from (select c, min(o) as o
            from unnest(case when cardinality(new.servicios) > 0 then new.servicios
                             else array[new.servicio_clave] end) with ordinality as x(c, o)
           where c is not null and c <> ''
           group by c) u;
  if cardinality(v_lista) = 0 then
    raise exception 'Elige al menos un servicio' using errcode = '23514';
  end if;
  if cardinality(v_lista) > 6 then
    raise exception 'Máximo 6 servicios por cita' using errcode = '23514';
  end if;

  -- Corre con los permisos de quien reserva: un servicio pausado no es visible
  -- para la clienta, así que no se puede reservar.
  select count(*), sum(ss.precio_centavos), sum(ss.duracion_min + ss.preparacion_min)
    into v_ofrecidos, v_precio, v_duracion
    from public.servicios_salon ss
   where ss.salon_id = new.salon_id and ss.servicio_clave = any (v_lista);
  if v_ofrecidos <> cardinality(v_lista) then
    raise exception 'El salón no ofrece alguno de esos servicios' using errcode = '23514';
  end if;
  if new.inicio < now() then
    raise exception 'La cita debe ser en el futuro' using errcode = '23514';
  end if;

  select exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  new.servicios := v_lista;
  new.servicio_clave := v_lista[1];
  new.pagada := false;
  new.metodo_pago := null;
  new.cargo_no_show_centavos := null;
  new.llego_tarde_min := null;
  new.precio_centavos := v_precio;
  new.fin := new.inicio + make_interval(mins => v_duracion);
  if v_es_duena then
    -- Cita manual (teléfono, WhatsApp, sin cita): la crea la dueña ya confirmada.
    new.origen := 'manual';
    new.estado := 'aceptada';
  else
    new.origen := 'app';
    new.estado := 'solicitada';
  end if;
  return new;
end $$;

create or replace function public.citas_al_cambiar() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_es_duena boolean;
begin
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.servicios is distinct from old.servicios
     or new.precio_centavos is distinct from old.precio_centavos
     or new.origen <> old.origen or new.created_at <> old.created_at then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    -- La clienta: solo cancelar una cita que aún no empieza, sin tocar nada más.
    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado') then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $$;

-------------------------------------------------------------------------------
-- Calificación interna de la clienta (solo la ve el salón)
-------------------------------------------------------------------------------
create table public.calificaciones_clienta (
  cita_id bigint primary key references public.citas(id) on delete cascade,
  salon_id bigint not null references public.salones(id) on delete cascade,
  clienta_id text not null,
  nivel text not null check (nivel in ('dificil', 'normal', 'excelente')),
  etiquetas text[] not null default '{}',
  nota text not null default '',
  created_at timestamptz not null default now()
);
create index calificaciones_clienta_salon_idx on public.calificaciones_clienta (salon_id, clienta_id);
alter table public.calificaciones_clienta enable row level security;
grant select, insert, update, delete on public.calificaciones_clienta to authenticated;
create policy calificaciones_de_la_duena on public.calificaciones_clienta for all to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid()))
              and exists (select 1 from public.citas c where c.id = calificaciones_clienta.cita_id and c.salon_id = calificaciones_clienta.salon_id
                           and c.clienta_id = calificaciones_clienta.clienta_id
                           and c.estado in ('completada', 'en_curso')));

-------------------------------------------------------------------------------
-- Eventos y grupos (bodas, 15 años, comuniones, grupos): tablero y cotización
-------------------------------------------------------------------------------
create table public.eventos (
  id bigint generated always as identity primary key,
  salon_id bigint not null references public.salones(id) on delete cascade,
  clienta_id text default auth.uid(),
  tipo text not null default 'otro' check (tipo in ('boda', 'quince', 'comunion', 'grupo', 'otro')),
  titulo text not null default '',
  fecha date not null,
  hora time,
  lugar text not null default 'salon' check (lugar in ('salon', 'domicilio')),
  direccion text,
  personas integer not null default 1 check (personas between 1 and 200),
  contacto_nombre text not null default '',
  contacto text not null default '',
  prueba_fecha date,
  estado text not null default 'nueva' check (estado in ('nueva', 'cotizada', 'confirmada', 'realizada', 'rechazada')),
  detalle jsonb not null default '[]',           -- [{persona, servicio, quien, precio_centavos}]
  total_centavos integer not null default 0 check (total_centavos >= 0),
  anticipo_centavos integer not null default 0 check (anticipo_centavos >= 0),
  anticipo_recibido boolean not null default false,
  notas text not null default '',
  created_at timestamptz not null default now()
);
create index eventos_salon_idx on public.eventos (salon_id, fecha);
alter table public.eventos enable row level security;
grant select, insert, update, delete on public.eventos to authenticated;
create policy eventos_duena on public.eventos for all to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
-- La clienta puede pedir una cotización desde la app y ver las suyas.
create policy eventos_clienta_crea on public.eventos for insert to authenticated
  with check (clienta_id = (select auth.uid()) and estado = 'nueva' and total_centavos = 0 and not anticipo_recibido);
create policy eventos_clienta_ve on public.eventos for select to authenticated
  using (clienta_id = (select auth.uid()));

-------------------------------------------------------------------------------
-- Bloqueos de agenda (vacaciones, eventos, descansos largos)
-------------------------------------------------------------------------------
create table public.bloqueos (
  id bigint generated always as identity primary key,
  salon_id bigint not null references public.salones(id) on delete cascade,
  profesional_id bigint references public.equipo(id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  motivo text not null default ''
);
create index bloqueos_salon_idx on public.bloqueos (salon_id, inicio);
alter table public.bloqueos enable row level security;
grant select, insert, update, delete on public.bloqueos to authenticated;
create policy bloqueos_duena on public.bloqueos for all to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

-- Los horarios ocupados ahora incluyen los bloqueos del salón completo (sin motivo).
create or replace function public.horarios_ocupados(p_salon bigint, p_dia date)
returns table (inicio timestamptz, fin timestamptz, propia boolean)
language sql stable security definer set search_path = ''
as $$
  select c.inicio, c.fin, c.clienta_id = (select auth.uid())
    from public.citas c
   where c.salon_id = p_salon
     and c.estado in ('solicitada', 'aceptada', 'en_curso')
     and (c.inicio at time zone 'America/Panama')::date = p_dia
  union all
  select b.inicio, b.fin, false
    from public.bloqueos b
   where b.salon_id = p_salon and b.profesional_id is null
     and (b.inicio at time zone 'America/Panama')::date <= p_dia
     and (b.fin at time zone 'America/Panama')::date >= p_dia
  order by 1
$$;

-------------------------------------------------------------------------------
-- Embudo: vistas del perfil e inicios de reserva (sin datos personales)
-------------------------------------------------------------------------------
create table public.visitas_perfil (
  id bigint generated always as identity primary key,
  salon_id bigint not null references public.salones(id) on delete cascade,
  tipo text not null check (tipo in ('perfil', 'reserva')),
  created_at timestamptz not null default now()
);
create index visitas_perfil_salon_idx on public.visitas_perfil (salon_id, created_at);
alter table public.visitas_perfil enable row level security;
grant insert on public.visitas_perfil to anon, authenticated;
grant select on public.visitas_perfil to authenticated;
create policy visitas_registrar on public.visitas_perfil for insert to anon, authenticated
  with check (created_at > now() - interval '1 minute' and created_at <= now() + interval '1 minute');
create policy visitas_duena on public.visitas_perfil for select to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));

-------------------------------------------------------------------------------
-- NPS de la plataforma: un voto por cuenta y mes; el salón no ve resultados
-------------------------------------------------------------------------------
create table public.nps (
  id bigint generated always as identity primary key,
  salon_id bigint not null references public.salones(id) on delete cascade,
  usuario_id text not null default auth.uid(),
  periodo text not null default to_char(now() at time zone 'America/Panama', 'YYYY-MM'),
  nota integer not null check (nota between 0 and 10),
  motivo text not null default '',
  created_at timestamptz not null default now(),
  unique (usuario_id, periodo)
);
alter table public.nps enable row level security;
grant select, insert on public.nps to authenticated;
create policy nps_votar on public.nps for insert to authenticated
  with check (usuario_id = (select auth.uid())
              and periodo = to_char(now() at time zone 'America/Panama', 'YYYY-MM')
              and exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
create policy nps_propio on public.nps for select to authenticated
  using (usuario_id = (select auth.uid()));

-------------------------------------------------------------------------------
-- Salones: la dueña edita solo su perfil (no "verificado", "activo" ni "demo")
-------------------------------------------------------------------------------
revoke update on public.salones from authenticated;
grant update (owner_id, nombre, descripcion, direccion, zona_texto, telefono, yappy,
              hora_apertura, hora_cierre, ofrece_salon, ofrece_domicilio, radio_km, color)
  on public.salones to authenticated;
