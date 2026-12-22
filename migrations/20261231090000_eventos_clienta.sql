-- Eventos especiales de punta a punta: la clienta pide, varios negocios cotizan y ella elige.
--  solicitudes_evento  lo que pide la clienta (una fila por evento)
--  eventos             lo que ve cada negocio (una fila por negocio): ahí arma su cotización
-- La clienta nunca lee la tabla eventos: usa mis_eventos(), que no incluye las notas internas del negocio.

create table public.solicitudes_evento (
  id                   bigint generated always as identity primary key,
  clienta_id           text not null references auth."user"(id) on delete cascade,
  tipo                 text not null check (tipo in ('boda', 'quince', 'comunion', 'graduacion', 'cumpleanos', 'grupo', 'otro')),
  titulo               text not null default '' check (char_length(titulo) <= 60),
  fecha                date not null,
  hora                 time not null,                       -- hora en la que todas deben estar listas
  lugar                text not null check (lugar in ('salon', 'domicilio')),
  zona                 text not null default '' check (char_length(zona) <= 60),
  direccion            text not null default '' check (char_length(direccion) <= 200),
  grupos               jsonb not null,                      -- [{rol, cantidad, servicios: [clave]}]
  personas             int not null check (personas between 1 and 200),
  prueba               boolean not null default false,
  presupuesto_centavos int check (presupuesto_centavos > 0),
  notas                text not null default '' check (char_length(notas) <= 500),
  contacto_nombre      text not null default '' check (char_length(contacto_nombre) <= 80),
  contacto             text not null check (char_length(contacto) between 7 and 20),
  idioma               text not null default 'es' check (idioma in ('es', 'en', 'pt')),
  estado               text not null default 'abierta' check (estado in ('abierta', 'elegida', 'cancelada')),
  created_at           timestamptz not null default now()
);
create index solicitudes_evento_clienta_idx on public.solicitudes_evento (clienta_id, fecha);
alter table public.solicitudes_evento enable row level security;
revoke all on public.solicitudes_evento from anon, authenticated;
grant select on public.solicitudes_evento to authenticated;
create policy solicitudes_evento_propias on public.solicitudes_evento for select to authenticated
  using (clienta_id = (select auth.uid()));

alter table public.eventos
  drop constraint eventos_tipo_check,
  drop constraint eventos_estado_check,
  add constraint eventos_tipo_check check (tipo in ('boda', 'quince', 'comunion', 'graduacion', 'cumpleanos', 'grupo', 'otro')),
  add constraint eventos_estado_check check (estado in ('nueva', 'cotizada', 'confirmada', 'realizada', 'rechazada', 'no_elegida', 'cancelada')),
  add column solicitud_id bigint references public.solicitudes_evento(id) on delete set null,
  add column zona text not null default '',
  add column grupos jsonb not null default '[]',
  add column pide_prueba boolean not null default false,
  add column presupuesto_centavos int,
  add column nota_clienta text not null default '',
  add column idioma text not null default 'es',
  add column estilistas int not null default 1 check (estilistas between 1 and 30),
  add column hora_inicio time,
  add column cronograma jsonb not null default '[]',        -- [{hora, que, rol, de, a, servicios}]
  add column mensaje text not null default '' check (char_length(mensaje) <= 500),
  add column condiciones text not null default '' check (char_length(condiciones) <= 300),
  add column valida_hasta date,
  add column cotizada_en timestamptz,
  add column cancelado_por text check (cancelado_por in ('clienta', 'negocio'));
create unique index eventos_uno_por_negocio on public.eventos (solicitud_id, salon_id);
create unique index eventos_un_elegido on public.eventos (solicitud_id) where estado in ('confirmada', 'realizada');

alter table public.bloqueos add column evento_id bigint references public.eventos(id) on delete cascade;

-- La clienta ya no escribe ni lee esta tabla directamente
drop policy eventos_clienta_crea on public.eventos;
drop policy eventos_clienta_ve on public.eventos;

-- Lo que un negocio puede y no puede hacer con un evento pedido desde la app
create function public.eventos_reglas() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;   -- las funciones de abajo ya validaron
  if tg_op = 'INSERT' then
    if new.solicitud_id is not null then raise exception 'Las solicitudes las crea la clienta' using errcode = '42501'; end if;
    new.clienta_id := null;
    return new;
  end if;
  if new.solicitud_id is distinct from old.solicitud_id or new.salon_id <> old.salon_id or new.clienta_id is distinct from old.clienta_id then
    raise exception 'Esos datos del evento no se pueden cambiar' using errcode = '42501';
  end if;
  if old.solicitud_id is null then return new; end if;

  if (new.tipo, new.fecha, new.hora, new.lugar, new.personas, new.zona, new.direccion, new.grupos, new.contacto, new.contacto_nombre, new.nota_clienta)
     is distinct from (old.tipo, old.fecha, old.hora, old.lugar, old.personas, old.zona, old.direccion, old.grupos, old.contacto, old.contacto_nombre, old.nota_clienta) then
    raise exception 'Los datos del pedido los define la clienta' using errcode = '42501';
  end if;
  if old.estado in ('confirmada', 'realizada') and (new.total_centavos <> old.total_centavos or new.anticipo_centavos <> old.anticipo_centavos or new.detalle is distinct from old.detalle) then
    raise exception 'La clienta ya aceptó este precio' using errcode = '23514';
  end if;
  if new.estado <> old.estado then
    if not ((old.estado = 'nueva' and new.estado in ('cotizada', 'rechazada'))
         or (old.estado = 'cotizada' and new.estado = 'rechazada')
         or (old.estado = 'confirmada' and new.estado in ('realizada', 'cancelada'))) then
      raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
    end if;
    if new.estado = 'realizada' and new.fecha > (now() at time zone 'America/Panama')::date then
      raise exception 'El evento todavía no ha pasado' using errcode = '23514';
    end if;
  elsif old.estado in ('rechazada', 'no_elegida', 'cancelada') then
    raise exception 'Este evento ya está cerrado' using errcode = '23514';
  end if;
  if new.estado = 'cotizada' then
    if new.total_centavos <= 0 or new.anticipo_centavos > new.total_centavos then raise exception 'Revisa el total y el anticipo' using errcode = '23514'; end if;
    if new.valida_hasta is null or new.valida_hasta < (now() at time zone 'America/Panama')::date then raise exception 'Revisa hasta cuándo vale la cotización' using errcode = '23514'; end if;
    new.cotizada_en := now();
  end if;
  new.cancelado_por := case when new.estado = 'cancelada' then 'negocio' else old.cancelado_por end;
  return new;
end $$;
create trigger eventos_reglas before insert or update on public.eventos for each row execute function public.eventos_reglas();

-- Si el negocio cancela un evento confirmado, se libera su agenda y la clienta puede elegir otra vez
create function public.eventos_despues() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'cancelada' and old.estado = 'confirmada' then
    delete from public.bloqueos where evento_id = new.id;
    if new.cancelado_por = 'negocio' then update public.solicitudes_evento set estado = 'abierta' where id = new.solicitud_id and estado = 'elegida'; end if;
  end if;
  return null;
end $$;
revoke execute on function public.eventos_despues() from public, anon, authenticated;
create trigger eventos_despues after update of estado on public.eventos for each row execute function public.eventos_despues();

-- Interna: manda el pedido a los negocios (máximo 5 activos por evento)
create function public.enviar_a_negocios(p_solicitud bigint, p_negocios bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.solicitudes_evento; n int; v_lista bigint[] := array(select distinct unnest(p_negocios));
begin
  select * into s from public.solicitudes_evento where id = p_solicitud for update;
  select count(*) into n from public.eventos where solicitud_id = s.id and estado in ('nueva', 'cotizada', 'no_elegida');
  if cardinality(v_lista) = 0 or n + cardinality(v_lista) > 5 then raise exception 'Elige entre 1 y 5 negocios' using errcode = 'P0001'; end if;
  if exists (select 1 from unnest(v_lista) x(id) where not exists (
       select 1 from public.salones l where l.id = x.id and l.activo and l.verificado
          and case s.lugar when 'salon' then l.ofrece_salon else l.ofrece_domicilio end
          and exists (select 1 from public.servicios_salon v where v.salon_id = l.id and v.activo and v.revision = 'aprobado'
                       and v.servicio_clave in (select jsonb_array_elements_text(g -> 'servicios') from jsonb_array_elements(s.grupos) g)))) then
    raise exception 'Uno de esos negocios no puede atender este evento' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.eventos where solicitud_id = s.id and salon_id = any (v_lista)) then
    raise exception 'Ya le pediste cotización a uno de esos negocios' using errcode = 'P0001';
  end if;
  -- La dirección exacta no viaja con el pedido: el negocio la ve cuando la clienta lo elige
  insert into public.eventos (salon_id, clienta_id, solicitud_id, tipo, titulo, fecha, hora, lugar, zona, personas, grupos, pide_prueba, presupuesto_centavos, nota_clienta, contacto_nombre, contacto, idioma)
    select x, s.clienta_id, s.id, s.tipo, s.titulo, s.fecha, s.hora, s.lugar, s.zona, s.personas, s.grupos, s.prueba, s.presupuesto_centavos, s.notas, s.contacto_nombre, s.contacto, s.idioma
      from unnest(v_lista) x;
end $$;
revoke execute on function public.enviar_a_negocios(bigint, bigint[]) from public, anon, authenticated;

create function public.pedir_cotizaciones(p_evento jsonb, p_negocios bigint[]) returns bigint
language plpgsql security definer set search_path = '' as $$
declare yo text := auth.uid(); hoy date := (now() at time zone 'America/Panama')::date; g jsonb; n int := 0; v_id bigint; v_fecha date; c int;
begin
  if yo is null then raise exception 'Inicia sesión' using errcode = '42501'; end if;
  if exists (select 1 from public.cuentas_suspendidas where usuario_id = yo) then raise exception 'Tu cuenta está suspendida' using errcode = '42501'; end if;
  perform 1 from auth."user" where id = yo for update;   -- dos toques seguidos no crean dos pedidos por encima del límite
  if (select count(*) from public.solicitudes_evento where clienta_id = yo and estado <> 'cancelada' and fecha >= hoy) >= 5 then
    raise exception 'Tienes 5 eventos activos. Cancela uno para pedir otro.' using errcode = 'P0001';
  end if;
  v_fecha := (p_evento ->> 'fecha')::date;
  if v_fecha is null or v_fecha < hoy + 2 or v_fecha > hoy + 730 then raise exception 'La fecha debe ser dentro de 2 días o más' using errcode = 'P0001'; end if;
  if jsonb_typeof(p_evento -> 'grupos') is distinct from 'array' or jsonb_array_length(p_evento -> 'grupos') not between 1 and 10 then
    raise exception 'Agrega al menos una persona' using errcode = 'P0001';
  end if;
  for g in select * from jsonb_array_elements(p_evento -> 'grupos') loop
    c := (g ->> 'cantidad')::int;
    if coalesce(g ->> 'rol', '') !~ '^[a-z_]{2,20}$' or c is null or c not between 1 and 50 or jsonb_typeof(g -> 'servicios') is distinct from 'array'
       or jsonb_array_length(g -> 'servicios') not between 1 and 6
       or exists (select 1 from jsonb_array_elements_text(g -> 'servicios') k where not exists (select 1 from public.servicios s where s.clave = k)) then
      raise exception 'Revisa las personas y sus servicios' using errcode = 'P0001';
    end if;
    n := n + c;
  end loop;
  if p_evento ->> 'lugar' = 'domicilio' and (char_length(trim(coalesce(p_evento ->> 'direccion', ''))) < 3 or char_length(trim(coalesce(p_evento ->> 'zona', ''))) < 2) then
    raise exception 'Escribe la zona y la dirección' using errcode = 'P0001';
  end if;
  insert into public.solicitudes_evento (clienta_id, tipo, titulo, fecha, hora, lugar, zona, direccion, grupos, personas, prueba, presupuesto_centavos, notas, contacto_nombre, contacto, idioma)
    values (yo, p_evento ->> 'tipo', trim(coalesce(p_evento ->> 'titulo', '')), v_fecha, (p_evento ->> 'hora')::time, p_evento ->> 'lugar',
      trim(coalesce(p_evento ->> 'zona', '')), case when p_evento ->> 'lugar' = 'domicilio' then trim(p_evento ->> 'direccion') else '' end,
      (select jsonb_agg(jsonb_build_object('rol', x ->> 'rol', 'cantidad', (x ->> 'cantidad')::int, 'servicios', x -> 'servicios')) from jsonb_array_elements(p_evento -> 'grupos') x),
      n, coalesce((p_evento ->> 'prueba')::boolean, false), nullif(p_evento ->> 'presupuesto_centavos', '')::int, trim(coalesce(p_evento ->> 'notas', '')),
      trim(coalesce(p_evento ->> 'contacto_nombre', '')), trim(coalesce(p_evento ->> 'contacto', '')), coalesce(p_evento ->> 'idioma', 'es'))
    returning id into v_id;
  perform public.enviar_a_negocios(v_id, p_negocios);
  return v_id;
end $$;

-- Pedirle a más negocios para el mismo evento
create function public.pedir_a_mas(p_solicitud bigint, p_negocios bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.solicitudes_evento where id = p_solicitud and clienta_id = auth.uid() and estado = 'abierta' and fecha > (now() at time zone 'America/Panama')::date) then
    raise exception 'Este evento ya no recibe cotizaciones' using errcode = 'P0001';
  end if;
  perform public.enviar_a_negocios(p_solicitud, p_negocios);
end $$;

-- Los eventos de la clienta con sus cotizaciones. Sin borradores, sin notas internas y sin nombres del equipo.
create function public.mis_eventos() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(s) - 'clienta_id' || jsonb_build_object('cotizaciones', (
    select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'salon_id', e.salon_id, 'negocio', l.nombre, 'tipo_negocio', l.tipo, 'telefono', l.telefono, 'yappy', case when e.estado in ('confirmada', 'realizada') then l.yappy end,
        'estado', e.estado, 'cancelado_por', e.cancelado_por)
      || case when e.estado in ('cotizada', 'confirmada', 'realizada', 'no_elegida') and e.cotizada_en is not null then jsonb_build_object(
        'total_centavos', e.total_centavos, 'anticipo_centavos', e.anticipo_centavos, 'anticipo_recibido', e.anticipo_recibido, 'estilistas', e.estilistas,
        'hora_inicio', e.hora_inicio, 'cronograma', e.cronograma, 'mensaje', e.mensaje, 'condiciones', e.condiciones, 'valida_hasta', e.valida_hasta, 'cotizada_en', e.cotizada_en, 'prueba_fecha', e.prueba_fecha,
        'lineas', (select coalesce(jsonb_agg(x - 'quien'), '[]'::jsonb) from jsonb_array_elements(e.detalle) x)) else '{}'::jsonb end
      order by e.id), '[]'::jsonb)
    from public.eventos e join public.salones l on l.id = e.salon_id where e.solicitud_id = s.id)) order by s.fecha, s.id), '[]'::jsonb)
  from public.solicitudes_evento s where s.clienta_id = auth.uid()
$$;

create function public.elegir_cotizacion(p_evento bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.eventos; s public.solicitudes_evento; hoy date := (now() at time zone 'America/Panama')::date; v_sol bigint; v_ini time;
begin
  select solicitud_id into v_sol from public.eventos where id = p_evento;
  select * into s from public.solicitudes_evento where id = v_sol and clienta_id = auth.uid() for update;
  if not found then raise exception 'No encontramos ese evento' using errcode = '42501'; end if;
  select * into e from public.eventos where id = p_evento for update;
  if s.estado <> 'abierta' or s.fecha <= hoy then raise exception 'Este evento ya no recibe cambios' using errcode = 'P0001'; end if;
  if e.estado not in ('cotizada', 'no_elegida') or e.cotizada_en is null then raise exception 'Ese negocio no tiene una cotización activa' using errcode = 'P0001'; end if;
  if e.valida_hasta < hoy then raise exception 'Esa cotización venció. Escríbele al negocio para renovarla.' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.salones where id = e.salon_id and verificado) then raise exception 'Ese negocio no está disponible' using errcode = 'P0001'; end if;
  update public.solicitudes_evento set estado = 'elegida' where id = s.id;
  update public.eventos set estado = 'confirmada', direccion = nullif(s.direccion, ''), contacto = s.contacto, contacto_nombre = s.contacto_nombre where id = e.id;
  -- A los demás se les cierra el pedido y dejan de ver el contacto de la clienta
  update public.eventos set estado = 'no_elegida', contacto = '', contacto_nombre = '' where solicitud_id = s.id and id <> e.id and estado in ('nueva', 'cotizada');
  -- Una profesional independiente se atiende sola: su agenda queda apartada durante el evento
  if exists (select 1 from public.salones where id = e.salon_id and tipo = 'independiente') then
    v_ini := coalesce(e.hora_inicio, greatest(e.hora - interval '3 hours', time '00:00'));
    if v_ini < e.hora then
      insert into public.bloqueos (salon_id, inicio, fin, motivo, evento_id)
        values (e.salon_id, (e.fecha + v_ini) at time zone 'America/Panama', (e.fecha + e.hora) at time zone 'America/Panama', 'Evento', e.id);
    end if;
  end if;
end $$;

create function public.cancelar_evento(p_solicitud bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.solicitudes_evento set estado = 'cancelada'
   where id = p_solicitud and clienta_id = auth.uid() and estado <> 'cancelada' and fecha >= (now() at time zone 'America/Panama')::date;
  if not found then raise exception 'Este evento ya no se puede cancelar' using errcode = 'P0001'; end if;
  if exists (select 1 from public.eventos where solicitud_id = p_solicitud and estado = 'realizada') then raise exception 'Este evento ya se realizó' using errcode = 'P0001'; end if;
  update public.eventos set estado = 'cancelada', cancelado_por = 'clienta' where solicitud_id = p_solicitud and estado in ('nueva', 'cotizada', 'confirmada');
  update public.eventos set contacto = '', contacto_nombre = '', direccion = null where solicitud_id = p_solicitud and estado = 'cancelada';
end $$;

-- Administración: todos los eventos, sin nombre, contacto ni dirección de la clienta
create function public.admin_eventos(p_estado text default '') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.fecha desc, x.id desc), '[]'::jsonb) from (
    select s.id, s.tipo, s.fecha, s.hora, s.lugar, s.zona, s.personas, s.grupos, s.estado, s.presupuesto_centavos, s.created_at as creada,
           (select coalesce(jsonb_agg(jsonb_build_object('salon_id', e.salon_id, 'negocio', l.nombre, 'estado', e.estado, 'total_centavos', e.total_centavos, 'cotizada_en', e.cotizada_en) order by e.id), '[]'::jsonb)
              from public.eventos e join public.salones l on l.id = e.salon_id where e.solicitud_id = s.id) as negocios
      from public.solicitudes_evento s where coalesce(p_estado, '') = '' or s.estado = p_estado order by s.id desc limit 200) x);
end $$;

do $$ declare f text; begin
  foreach f in array array['pedir_cotizaciones(jsonb,bigint[])', 'pedir_a_mas(bigint,bigint[])', 'mis_eventos()', 'elegir_cotizacion(bigint)', 'cancelar_evento(bigint)', 'admin_eventos(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
