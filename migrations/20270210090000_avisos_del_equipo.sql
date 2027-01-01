-- Si el salón le pasa a otra persona una cita ya confirmada, quien la tenía recibe su aviso en la app y por correo (1 ene 2027).
-- Antes solo se enteraba quien la recibía. Además, «Cita agendada» llega también a los salones, no solo a las independientes. Nadie gana permisos nuevos: las dos funciones son internas.
alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_agendada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada', 'cita_reasignada'));

-- Cuentas del equipo que atienden algún servicio de la cita
create function public.equipo_de_cita(p_cita bigint) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct v.usuario_id), '{}') from public.cita_tareas t join public.vinculos_pro v on v.equipo_id = t.equipo_id where t.cita_id = p_cita
$$;
revoke all on function public.equipo_de_cita(bigint) from public, anon, authenticated;

create function public.avisar_equipo_quitado(p_cita bigint, p_antes text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_fuera text[];
begin
  select array_agg(x) into v_fuera from unnest(p_antes) x where x <> all (public.equipo_de_cita(p_cita));
  if v_fuera is null then return; end if;
  -- El aviso de «cita nueva» ya no vale; así, si se la devuelven, le llega otra vez
  delete from public.notificaciones n where n.cita_id = p_cita and n.rol = 'estilista' and n.tipo = 'cita_asignada' and n.usuario_id = any (v_fuera);
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
    select x, c.salon_id, 'estilista', 'cita_reasignada', c.id, public.datos_aviso_cita(c)
      from public.citas c join public.salones s on s.id = c.salon_id cross join unnest(v_fuera) x
     where c.id = p_cita and c.origen <> 'manual' and x is distinct from s.owner_id
    on conflict do nothing;
exception when others then raise warning 'aviso al equipo, cita %: %', p_cita, sqlerrm;
end $$;
revoke all on function public.avisar_equipo_quitado(bigint, text[]) from public, anon, authenticated;

create or replace function public.asignar_cita(p_cita bigint, p_reparto jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.citas; t record; e public.equipo; v_antes text[];
begin
  select x.* into c from public.citas x join public.salones s on s.id = x.salon_id where x.id = p_cita and s.owner_id = auth.uid() and s.tipo = 'salon';
  if c.id is null then raise exception 'Esa cita no es de tu salón' using errcode = '42501'; end if;
  if c.estado not in ('solicitada', 'aceptada', 'en_curso') then raise exception 'Esa cita ya se cerró' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(7701, c.salon_id::int);
  v_antes := public.equipo_de_cita(p_cita);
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
  if c.estado <> 'solicitada' then
    -- Quien recibe de vuelta una cita que había soltado vuelve a tener aviso
    delete from public.notificaciones n where n.cita_id = p_cita and n.rol = 'estilista' and n.tipo = 'cita_reasignada' and n.usuario_id = any (public.equipo_de_cita(p_cita));
    perform public.avisar_equipo_cita(p_cita);
    perform public.avisar_equipo_quitado(p_cita, v_antes);
  end if;
end $$;

-- Constancia de la cita confirmada para todo negocio: nace leída y sin push, porque la acaba de aceptar quien la recibe
create or replace function public.avisar_cita_agendada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'aceptada' and old.estado = 'solicitada' and new.origen <> 'manual' then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, leida_en, canales)
      select s.owner_id, s.id, 'negocio', 'cita_agendada', new.id,
             public.datos_aviso_cita(new) || coalesce((select jsonb_build_object('antes', c.inicio) from public.citas c where c.id = new.reprogramada_de), '{}'::jsonb), now(), '{"push": 0}'::jsonb
        from public.salones s where s.id = new.salon_id and s.owner_id is not null
      on conflict do nothing;
  end if;
  return null;
exception when others then raise warning 'aviso de cita agendada %: %', new.id, sqlerrm; return null;
end $$;
