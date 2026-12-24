-- Cambios sobre una cita ya agendada: reprogramar o cancelar avisa por correo a las dos partes.
-- Rechazar una solicitud que nunca se confirmó se avisa solo en la app.
alter table public.citas
  add column reprogramada_de bigint references public.citas(id) on delete cascade,
  add column cambio_de_agendada boolean not null default false,
  add column estaba_agendada boolean not null default false;
create index citas_reprogramada_de_idx on public.citas (reprogramada_de) where reprogramada_de is not null;
comment on column public.citas.reprogramada_de is 'Cita anterior que esta reemplaza, cuando la clienta cambia el horario.';
comment on column public.citas.cambio_de_agendada is 'La cita anterior ya estaba confirmada por el negocio.';
comment on column public.citas.estaba_agendada is 'Se canceló cuando ya estaba confirmada.';

create or replace function public.citas_marcas() returns trigger
language plpgsql set search_path = '' as $$
declare v_antes text; v_venia boolean;
begin
  if tg_op = 'INSERT' then
    new.pagada_en := null; new.cancelada_por := null; new.motivo_cancelacion := null; new.estaba_agendada := false; new.cambio_de_agendada := false;
    -- Solo vale una cita propia, del mismo negocio y todavía abierta
    if new.reprogramada_de is not null then
      select c.estado, c.estado = 'aceptada' or c.cambio_de_agendada into v_antes, v_venia from public.citas c
       where c.id = new.reprogramada_de and new.origen = 'app' and c.clienta_id = new.clienta_id and c.salon_id = new.salon_id and c.estado in ('solicitada', 'aceptada');
      if v_antes is null then new.reprogramada_de := null; else new.cambio_de_agendada := v_venia; end if;
    end if;
    return new;
  end if;
  new.cambio_de_agendada := old.cambio_de_agendada; new.estaba_agendada := old.estaba_agendada;
  new.reprogramada_de := old.reprogramada_de;
  if new.pagada and not old.pagada then new.pagada_en := now();
  elsif not new.pagada then new.pagada_en := null;
  else new.pagada_en := old.pagada_en;
  end if;
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
    new.estaba_agendada := old.estado = 'aceptada' or old.cambio_de_agendada;
    new.cancelada_por := case when auth.uid() = new.clienta_id
      and not exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = auth.uid()) then 'clienta' else 'negocio' end;
    if new.cancelada_por = 'clienta' then new.motivo_cancelacion := null; end if;
  elsif new.estado = 'rechazada' and old.estado <> 'rechazada' then
    -- Las tareas internas (sin sesión) pueden cerrar una solicitud sin motivo; una persona, no
    if new.motivo_cancelacion is null and auth.uid() is not null then
      raise exception 'Indica el motivo del rechazo' using errcode = '23514';
    end if;
  else
    new.cancelada_por := old.cancelada_por; new.motivo_cancelacion := old.motivo_cancelacion;
  end if;
  return new;
end $$;

-- El negocio recibe un solo aviso cuando la clienta cambia el horario: «quiere cambiar su cita», con el antes y el ahora.
create or replace function public.avisar_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_duena text; v_estilista text; v_tipo text; v_datos jsonb; v_cambio boolean := false;
begin
  begin
    if new.origen = 'manual' then return null; end if;
    select owner_id into v_duena from public.salones where id = new.salon_id;
    v_datos := public.datos_aviso_cita(new);
    if tg_op = 'INSERT' then
      v_tipo := case when new.estado = 'solicitada' then 'solicitud' end;
      if new.reprogramada_de is not null then
        v_datos := v_datos || jsonb_build_object('antes', (select c.inicio from public.citas c where c.id = new.reprogramada_de), 'agendada', new.cambio_de_agendada);
      end if;
    elsif new.estado = old.estado then return null;
    elsif new.estado = 'cancelada' and auth.uid() = new.clienta_id and auth.uid() is distinct from v_duena then
      v_cambio := exists (select 1 from public.citas n where n.reprogramada_de = new.id and n.estado = 'solicitada');
      if not v_cambio then v_tipo := 'cancelo_clienta'; v_datos := v_datos || jsonb_build_object('agendada', new.estaba_agendada); end if;
    end if;
    if v_tipo is not null and v_duena is not null then
      insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
        values (v_duena, new.salon_id, 'negocio', v_tipo, new.id, v_datos) on conflict do nothing;
    end if;
    -- La estilista se entera cuando el salón confirma o se cae una cita suya
    if tg_op = 'UPDATE' and new.profesional_id is not null and (new.estado = 'aceptada' or (new.estado = 'cancelada' and old.estado = 'aceptada')) then
      select usuario_id into v_estilista from public.vinculos_pro where equipo_id = new.profesional_id;
      if v_estilista is not null and v_estilista is distinct from v_duena and v_estilista is distinct from auth.uid() then
        insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos)
          values (v_estilista, new.salon_id, 'estilista', case when new.estado = 'aceptada' then 'cita_asignada' else 'cita_cancelada' end, new.id,
            public.datos_aviso_cita(new) || case when v_cambio then '{"cambio": true}'::jsonb else '{}'::jsonb end) on conflict do nothing;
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

alter table public.correos_cita drop constraint correos_cita_tipo_check;
alter table public.correos_cita add constraint correos_cita_tipo_check
  check (tipo in ('confirmada', 'cancelada', 'cancelada_clienta', 'reprogramada', 'cambio_rechazado'));
