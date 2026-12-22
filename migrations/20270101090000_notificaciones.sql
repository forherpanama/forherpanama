-- Notificaciones para negocios (salones, independientes y estilistas).
-- Patrón «bandeja de salida»: el mismo guardado que crea la solicitud deja escrito su aviso.
-- Si la cita existe, el aviso existe; el servidor lo entrega después por push y correo.
create table public.notificaciones (
  id         bigint generated always as identity primary key,
  usuario_id text not null references auth."user"(id) on delete cascade,
  salon_id   bigint not null references public.salones(id) on delete cascade,
  rol        text not null check (rol in ('negocio', 'estilista')),
  tipo       text not null check (tipo in ('solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena')),
  cita_id    bigint references public.citas(id) on delete cascade,
  evento_id  bigint references public.eventos(id) on delete cascade,
  datos      jsonb not null default '{}'::jsonb,
  creada     timestamptz not null default now(),
  leida_en   timestamptz,
  tomada_en  timestamptz,
  enviada_en timestamptz,
  intentos   int not null default 0,
  canales    jsonb not null default '{}'::jsonb
);
create unique index notificaciones_cita_unica on public.notificaciones (usuario_id, tipo, cita_id) where cita_id is not null;
create unique index notificaciones_evento_unica on public.notificaciones (usuario_id, tipo, evento_id) where evento_id is not null;
create index notificaciones_bandeja_idx on public.notificaciones (usuario_id, id desc);
create index notificaciones_salon_idx on public.notificaciones (salon_id);
create index notificaciones_citas_fk_idx on public.notificaciones (cita_id);
create index notificaciones_eventos_fk_idx on public.notificaciones (evento_id);
create index notificaciones_por_enviar_idx on public.notificaciones (id) where enviada_en is null;
alter table public.notificaciones enable row level security;
revoke all on public.notificaciones from anon, authenticated;
grant select on public.notificaciones to authenticated;
grant update (leida_en) on public.notificaciones to authenticated;
create policy notificaciones_ver on public.notificaciones for select to authenticated using (usuario_id = (select auth.uid()));
create policy notificaciones_leer on public.notificaciones for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-- Teléfonos y computadoras que aceptaron recibir push. Solo servicios de push conocidos.
create table public.dispositivos_push (
  id         bigint generated always as identity primary key,
  usuario_id text not null references auth."user"(id) on delete cascade,
  endpoint   text not null unique check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh     text not null check (char_length(p256dh) between 40 and 200),
  auth       text not null check (char_length(auth) between 10 and 100),
  app        text not null check (app in ('pro', 'salon')),
  equipo     text not null default '' check (char_length(equipo) <= 60),
  creado     timestamptz not null default now()
);
create index dispositivos_push_usuario_idx on public.dispositivos_push (usuario_id);
alter table public.dispositivos_push enable row level security;
revoke all on public.dispositivos_push from anon, authenticated;
grant select, delete on public.dispositivos_push to authenticated;
create policy dispositivos_ver on public.dispositivos_push for select to authenticated using (usuario_id = (select auth.uid()));
create policy dispositivos_quitar on public.dispositivos_push for delete to authenticated using (usuario_id = (select auth.uid()));

-- Un teléfono avisa solo a la última cuenta que entró en él. Máximo 10 por cuenta.
create function public.registrar_dispositivo(p_endpoint text, p_p256dh text, p_auth text, p_app text, p_equipo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión' using errcode = '42501'; end if;
  delete from public.dispositivos_push where endpoint = p_endpoint;
  insert into public.dispositivos_push (usuario_id, endpoint, p256dh, auth, app, equipo) values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_app, left(coalesce(p_equipo, ''), 60));
  delete from public.dispositivos_push where id in (select d.id from public.dispositivos_push d where d.usuario_id = auth.uid() order by d.id desc offset 10);
end $$;
revoke all on function public.registrar_dispositivo(text, text, text, text, text) from public, anon;
grant execute on function public.registrar_dispositivo(text, text, text, text, text) to authenticated;

create table public.ajustes_avisos (
  usuario_id text primary key default auth.uid() references auth."user"(id) on delete cascade,
  push       boolean not null default true,
  correo     boolean not null default true
);
alter table public.ajustes_avisos enable row level security;
revoke all on public.ajustes_avisos from anon, authenticated;
grant select, insert, update on public.ajustes_avisos to authenticated;
create policy ajustes_avisos_ver on public.ajustes_avisos for select to authenticated using (usuario_id = (select auth.uid()));
create policy ajustes_avisos_crear on public.ajustes_avisos for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy ajustes_avisos_cambiar on public.ajustes_avisos for update to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

-------------------------------------------------------------------------------
-- Qué hechos generan un aviso. Un aviso nunca puede impedir que se guarde una cita.
-------------------------------------------------------------------------------
-- Datos para el texto: primer nombre de la clienta, servicios, hora y lugar. Sin dirección ni teléfono (se ven en la pantalla bloqueada).
create function public.datos_aviso_cita(c public.citas) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('nombre', split_part(trim(coalesce(c.clienta_nombre, '')), ' ', 1),
    'servicios', to_jsonb(case when coalesce(array_length(c.servicios, 1), 0) > 0 then c.servicios else array[c.servicio_clave] end), 'inicio', c.inicio, 'modalidad', c.modalidad)
$$;
revoke all on function public.datos_aviso_cita(public.citas) from public, anon, authenticated;

create function public.avisar_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_duena text; v_estilista text; v_tipo text;
begin
  begin
    if new.origen = 'manual' then return null; end if;
    select owner_id into v_duena from public.salones where id = new.salon_id;
    if tg_op = 'INSERT' then v_tipo := case when new.estado = 'solicitada' then 'solicitud' end;
    elsif new.estado = old.estado then return null;
    elsif new.estado = 'cancelada' and auth.uid() = new.clienta_id and auth.uid() is distinct from v_duena then v_tipo := 'cancelo_clienta';
    end if;
    if v_tipo is not null and v_duena is not null then
      insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
        values (v_duena, new.salon_id, 'negocio', v_tipo, new.id, public.datos_aviso_cita(new)) on conflict do nothing;
    end if;
    -- La estilista se entera cuando el salón confirma o se cae una cita suya
    if tg_op = 'UPDATE' and new.profesional_id is not null and (new.estado = 'aceptada' or (new.estado = 'cancelada' and old.estado = 'aceptada')) then
      select usuario_id into v_estilista from public.vinculos_pro where equipo_id = new.profesional_id;
      if v_estilista is not null and v_estilista is distinct from v_duena and v_estilista is distinct from auth.uid() then
        insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
          values (v_estilista, new.salon_id, 'estilista', case when new.estado = 'aceptada' then 'cita_asignada' else 'cita_cancelada' end, new.id, public.datos_aviso_cita(new)) on conflict do nothing;
      end if;
    end if;
    -- Lo que ya se respondió deja de estar pendiente
    if tg_op = 'UPDATE' and old.estado = 'solicitada' then
      update public.notificaciones set leida_en = now() where cita_id = new.id and tipo in ('solicitud', 'recordatorio') and leida_en is null;
    end if;
  exception when others then raise warning 'aviso de cita %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_cita() from public, anon, authenticated;
create trigger citas_z_avisar after insert or update on public.citas for each row execute function public.avisar_cita();

create function public.avisar_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_duena text; v_tipo text;
begin
  begin
    if new.solicitud_id is null then return null; end if;   -- los eventos que anota el propio negocio no avisan
    if tg_op = 'INSERT' then v_tipo := 'evento_nuevo';
    elsif new.estado = old.estado then return null;
    elsif new.estado = 'confirmada' then v_tipo := 'evento_elegido';
    elsif new.estado = 'cancelada' and new.cancelado_por = 'clienta' then v_tipo := 'evento_cancelado';
    end if;
    select owner_id into v_duena from public.salones where id = new.salon_id;
    if v_tipo is not null and v_duena is not null then
      insert into public.notificaciones (usuario_id, salon_id, rol, tipo, evento_id, datos)
        values (v_duena, new.salon_id, 'negocio', v_tipo, new.id, jsonb_build_object('evento', new.tipo, 'titulo', new.titulo, 'fecha', new.fecha, 'personas', new.personas, 'modalidad', new.lugar)) on conflict do nothing;
    end if;
    if tg_op = 'UPDATE' and old.estado = 'nueva' then
      update public.notificaciones set leida_en = now() where evento_id = new.id and tipo = 'evento_nuevo' and leida_en is null;
    end if;
  exception when others then raise warning 'aviso de evento %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_evento() from public, anon, authenticated;
create trigger eventos_z_avisar after insert or update of estado on public.eventos for each row execute function public.avisar_evento();

create function public.avisar_resena() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_duena text;
begin
  begin
    select owner_id into v_duena from public.salones where id = new.salon_id;
    if v_duena is not null then
      insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
        values (v_duena, new.salon_id, 'negocio', 'resena', new.cita_id, jsonb_build_object('estrellas', new.estrellas, 'nombre', split_part(trim(coalesce(new.autora_nombre, '')), ' ', 1))) on conflict do nothing;
    end if;
  exception when others then raise warning 'aviso de reseña %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_resena() from public, anon, authenticated;
create trigger resenas_z_avisar after insert on public.resenas for each row execute function public.avisar_resena();

-------------------------------------------------------------------------------
-- Entrega: solo el servidor. Cada aviso se aparta antes de enviarse; dos servidores no lo mandan dos veces.
-------------------------------------------------------------------------------
create function public.avisos_tomar(p_max int default 20) returns setof public.notificaciones
language plpgsql security definer set search_path = '' as $$
begin
  -- Recordatorio único: una solicitud para el futuro que lleva 10 minutos sin respuesta
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
    select n.usuario_id, n.salon_id, n.rol, 'recordatorio', n.cita_id, n.datos
      from public.notificaciones n join public.citas c on c.id = n.cita_id
     where n.tipo = 'solicitud' and c.estado = 'solicitada' and c.inicio > now()
       and n.creada between now() - interval '3 hours' and now() - interval '10 minutes'
    on conflict do nothing;
  return query
    update public.notificaciones x set tomada_en = now(), intentos = x.intentos + 1
     where x.id in (select y.id from public.notificaciones y
                     where y.enviada_en is null and y.intentos < 4 and y.creada > now() - interval '6 hours'
                       and (y.tomada_en is null or y.tomada_en < now() - interval '2 minutes')
                     order by y.id limit least(greatest(p_max, 1), 50) for update skip locked)
    returning x.*;
end $$;
revoke all on function public.avisos_tomar(int) from public, anon, authenticated;
grant execute on function public.avisos_tomar(int) to service_role;
grant select, update on public.notificaciones to service_role;
grant select, delete on public.dispositivos_push to service_role;
grant select on public.ajustes_avisos to service_role;
