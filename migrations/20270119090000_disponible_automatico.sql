-- La profesional independiente vuelve sola a «Disponible» al terminar su última cita del día, y recibe un recordatorio
-- si se queda «Ocupada» sin citas. (25 dic 2026)

-- Desde cuándo está ocupada y cuándo se le recordó. Uso interno: nadie la lee desde las apps.
create table public.ocupadas (
  salon_id  bigint primary key references public.salones(id) on delete cascade,
  desde     timestamptz not null default now(),
  recordada timestamptz,
  veces     int not null default 0
);
alter table public.ocupadas enable row level security;
revoke all on public.ocupadas from public, anon, authenticated;
grant select, insert, update, delete on public.ocupadas to service_role;

create function public.ocupada_marcar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.activo then delete from public.ocupadas where salon_id = new.id;
  elsif new.tipo = 'independiente' then insert into public.ocupadas (salon_id) values (new.id) on conflict (salon_id) do nothing;
  end if;
  return null;
end $$;
revoke all on function public.ocupada_marcar() from public, anon, authenticated;
create trigger salones_y_ocupada after update of activo on public.salones
  for each row when (old.activo is distinct from new.activo) execute function public.ocupada_marcar();
insert into public.ocupadas (salon_id) select id from public.salones where tipo = 'independiente' and not activo;

-- Terminó una cita de hoy y no le queda otra confirmada hoy: vuelve a Disponible. Nunca impide que se guarde la cita.
-- «Hoy» va por la hora de la cita con holgura, para la que termina pasada la medianoche. Un negocio suspendido (verificado = false) no se toca.
create function public.disponible_al_terminar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    update public.salones s set activo = true
     where s.id = new.salon_id and s.tipo = 'independiente' and s.verificado and not s.activo
       and new.inicio > now() - interval '18 hours' and new.inicio < now() + interval '6 hours'
       and not exists (select 1 from public.citas c where c.salon_id = new.salon_id and c.id <> new.id
             and (c.estado = 'en_curso' and c.inicio > now() - interval '18 hours'
               or c.estado = 'aceptada' and c.inicio > now() - interval '2 hours'
                  and (c.inicio at time zone 'America/Panama')::date = (now() at time zone 'America/Panama')::date));
  exception when others then raise warning 'disponible al terminar %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public.disponible_al_terminar() from public, anon, authenticated;
create trigger citas_zz_disponible after update of estado on public.citas
  for each row when (old.estado in ('aceptada', 'en_curso') and new.estado in ('completada', 'no_show')) execute function public.disponible_al_terminar();

-- Un recordatorio al día, entre 8 a. m. y 8 p. m., si lleva 12 horas o más ocupada y hoy no tiene citas ni un bloqueo en este momento.
-- A los 7 recordatorios seguidos se detiene: probablemente está de vacaciones.
alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada'));

create function public.ocupadas_recordar() returns int
language plpgsql security definer set search_path = '' as $$
declare o record; v int := 0; hoy date := (now() at time zone 'America/Panama')::date;
begin
  if (now() at time zone 'America/Panama')::time not between '08:00' and '20:00' then return 0; end if;
  for o in
    select k.salon_id, s.owner_id from public.ocupadas k join public.salones s on s.id = k.salon_id
     where s.tipo = 'independiente' and s.verificado and not s.activo and s.owner_id is not null
       and k.desde < now() - interval '12 hours' and k.veces < 7
       and (k.recordada is null or (k.recordada at time zone 'America/Panama')::date < hoy)
       and not exists (select 1 from public.citas c where c.salon_id = s.id and c.estado in ('aceptada', 'en_curso') and (c.inicio at time zone 'America/Panama')::date = hoy)
       and not exists (select 1 from public.bloqueos b where b.salon_id = s.id and b.inicio <= now() and b.fin > now())
     order by k.salon_id limit 50 for update of k skip locked
  loop
    update public.ocupadas set recordada = now(), veces = veces + 1 where salon_id = o.salon_id;
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo) values (o.owner_id, o.salon_id, 'negocio', 'sigue_ocupada');
    v := v + 1;
  end loop;
  return v;
end $$;
revoke all on function public.ocupadas_recordar() from public, anon, authenticated;
grant execute on function public.ocupadas_recordar() to service_role;
