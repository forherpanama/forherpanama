-------------------------------------------------------------------------------
-- Un evento confirmado también ocupa la hora (27 dic 2026)
--   Profesional: no se confirma un evento si a esas horas ya tiene una cita u otro evento, por su cuenta o en su salón.
--                Mientras dura, el salón donde trabaja tampoco puede asignarle citas.
--   Clienta: no confirma un evento que se cruce con una cita u otro evento suyo, ni reserva una cita durante su evento.
--   Las horas que la profesional bloqueó a mano no impiden confirmar: pudo apartarlas para ese mismo evento.
-------------------------------------------------------------------------------
create index eventos_clienta_confirmados_idx on public.eventos (clienta_id, fecha) where estado = 'confirmada' and solicitud_id is not null;

-- De cuándo a cuándo va un evento. Sin hora de inicio se cuentan 3 horas antes, sin pasar al día anterior.
create function public.evento_horas(p_fecha date, p_hora time, p_inicio time) returns tstzrange
language sql immutable set search_path = '' as $$
  select case when x.ini < p_hora then tstzrange((p_fecha + x.ini) at time zone 'America/Panama', (p_fecha + p_hora) at time zone 'America/Panama') else 'empty'::tstzrange end
    from (select coalesce(p_inicio, case when p_hora < time '03:00' then time '00:00' else p_hora - interval '3 hours' end) as ini) x
$$;
revoke all on function public.evento_horas(date, time, time) from public, anon, authenticated;

create or replace function public.persona_atiende(p_usuario text, p_ini timestamptz, p_fin timestamptz, p_sin bigint[] default '{}') returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.citas c join public.salones s on s.id = c.salon_id
                  where s.owner_id = p_usuario and s.tipo = 'independiente' and c.estado in ('solicitada', 'aceptada', 'en_curso')
                    and c.inicio < p_fin and c.fin > p_ini and c.id <> all (p_sin))
      or exists (select 1 from public.vinculos_pro v join public.cita_tareas t on t.equipo_id = v.equipo_id join public.citas c on c.id = t.cita_id
                  where v.usuario_id = p_usuario and c.estado in ('solicitada', 'aceptada', 'en_curso')
                    and t.inicio < p_fin and t.fin > p_ini and c.id <> all (p_sin))
      or exists (select 1 from public.eventos e join public.salones s on s.id = e.salon_id
                  where s.owner_id = p_usuario and s.tipo = 'independiente' and e.estado = 'confirmada' and e.solicitud_id is not null
                    and public.evento_horas(e.fecha, e.hora, e.hora_inicio) && tstzrange(p_ini, p_fin))
$$;

-- ¿La clienta tiene un evento confirmado a esa hora?
create function public.clienta_en_evento(p_clienta text, p_horas tstzrange) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.eventos e
                  where e.clienta_id = p_clienta and e.estado = 'confirmada' and e.solicitud_id is not null
                    and public.evento_horas(e.fecha, e.hora, e.hora_inicio) && p_horas)
$$;
revoke all on function public.clienta_en_evento(text, tstzrange) from public, anon, authenticated;

create or replace function public.citas_sin_doble() returns trigger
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
  if public.clienta_en_evento(new.clienta_id, tstzrange(new.inicio, new.fin)) then
    raise exception 'Ya tienes un evento a esa hora' using errcode = '23514';
  end if;
  return new;
end $$;

create or replace function public.elegir_cotizacion(p_evento bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.eventos; s public.solicitudes_evento; l public.salones; hoy date := (now() at time zone 'America/Panama')::date; v_sol bigint; v_horas tstzrange;
begin
  select solicitud_id into v_sol from public.eventos where id = p_evento;
  select * into s from public.solicitudes_evento where id = v_sol and clienta_id = auth.uid() for update;
  if not found then raise exception 'No encontramos ese evento' using errcode = '42501'; end if;
  select * into e from public.eventos where id = p_evento for update;
  if s.estado <> 'abierta' or s.fecha <= hoy then raise exception 'Este evento ya no recibe cambios' using errcode = 'P0001'; end if;
  if e.estado not in ('cotizada', 'no_elegida') or e.cotizada_en is null then raise exception 'Ese negocio no tiene una cotización activa' using errcode = 'P0001'; end if;
  if e.valida_hasta < hoy then raise exception 'Esa cotización venció. Escríbele al negocio para renovarla.' using errcode = 'P0001'; end if;
  select * into l from public.salones where id = e.salon_id;
  if l.verificado is not true then raise exception 'Ese negocio no está disponible' using errcode = 'P0001'; end if;
  v_horas := public.evento_horas(e.fecha, e.hora, e.hora_inicio);

  -- Mismos candados y mismo orden que al reservar una cita (citas_sin_cruce y citas_sin_doble): primero los negocios, después la clienta
  if l.tipo = 'independiente' then
    perform pg_advisory_xact_lock(7701, x.id::int)
      from (select l.id union select v.salon_id from public.vinculos_pro v where v.usuario_id = l.owner_id order by 1) x(id);
  end if;
  perform pg_advisory_xact_lock(7702, hashtext(s.clienta_id));

  if not isempty(v_horas) then
    -- Una profesional independiente se atiende sola. En un salón lo reparte el equipo.
    if l.tipo = 'independiente' and (public.persona_atiende(l.owner_id, lower(v_horas), upper(v_horas))
         or exists (select 1 from public.citas c where c.salon_id = l.id and c.estado in ('solicitada', 'aceptada', 'en_curso')
                     and tstzrange(c.inicio, coalesce(c.fin, c.inicio + interval '30 minutes')) && v_horas)) then
      raise exception 'Esta profesional ya tiene otro compromiso a esa hora. Escríbele o elige otra cotización.' using errcode = 'P0001';
    end if;
    if public.clienta_en_evento(s.clienta_id, v_horas)
         or exists (select 1 from public.citas c where c.clienta_id = s.clienta_id and c.origen = 'app' and c.estado in ('solicitada', 'aceptada', 'en_curso')
                     and tstzrange(c.inicio, coalesce(c.fin, c.inicio + interval '30 minutes')) && v_horas) then
      raise exception 'Ya tienes otra cita o evento a esa hora. Cancélalo o cámbialo para confirmar este.' using errcode = 'P0001';
    end if;
  end if;

  update public.solicitudes_evento set estado = 'elegida' where id = s.id;
  update public.eventos set estado = 'confirmada', direccion = nullif(s.direccion, ''), contacto = s.contacto, contacto_nombre = s.contacto_nombre where id = e.id;
  -- A los demás se les cierra el pedido y dejan de ver el contacto de la clienta
  update public.eventos set estado = 'no_elegida', contacto = '', contacto_nombre = '' where solicitud_id = s.id and id <> e.id and estado in ('nueva', 'cotizada');
  -- La agenda de la independiente queda apartada durante el evento
  if l.tipo = 'independiente' and not isempty(v_horas) then
    insert into public.bloqueos (salon_id, inicio, fin, motivo, evento_id) values (e.salon_id, lower(v_horas), upper(v_horas), 'Evento', e.id);
  end if;
end $$;
