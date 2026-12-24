-- La clienta también tiene su bandeja: lo que el negocio responde sobre sus citas y eventos.
-- Mismas reglas de siempre: cada persona ve y marca como leído solo lo suyo; nadie puede inventar un aviso.
alter table public.notificaciones drop constraint notificaciones_rol_check;
alter table public.notificaciones add constraint notificaciones_rol_check check (rol in ('negocio', 'estilista', 'clienta'));
alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion'));

-- Se guardan como ya entregados: a la clienta se le escribe por correo con sus propias reglas; esto es solo la app.
-- Un aviso nunca puede impedir que se guarde una cita.
create function public.avisar_clienta_cita() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  begin
    if new.estado = old.estado or new.clienta_id is null or new.origen = 'manual' or auth.uid() = new.clienta_id then return null; end if;
    v_tipo := case new.estado when 'aceptada' then 'cita_confirmada' when 'rechazada' then 'cita_rechazada' when 'cancelada' then 'cita_cancelada' when 'completada' then 'cita_completada' end;
    if v_tipo is null or not exists (select 1 from auth."user" u where u.id = new.clienta_id) then return null; end if;
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, cita_id, datos, enviada_en)
      select new.clienta_id, s.id, 'clienta', v_tipo, new.id, jsonb_build_object('negocio', s.nombre, 'inicio', new.inicio), now()
        from public.salones s where s.id = new.salon_id on conflict do nothing;
  exception when others then raise warning 'aviso a la clienta, cita %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_clienta_cita() from public, anon, authenticated;
create trigger citas_z_avisar_clienta after update of estado on public.citas for each row execute function public.avisar_clienta_cita();

create function public.avisar_clienta_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  begin
    if new.solicitud_id is null or new.estado = old.estado then return null; end if;
    v_tipo := case when new.estado = 'cotizada' then 'cotizacion' when new.estado = 'cancelada' and new.cancelado_por is distinct from 'clienta' then 'evento_cancelado' end;
    if v_tipo is null then return null; end if;
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, evento_id, datos, enviada_en)
      select q.clienta_id, s.id, 'clienta', v_tipo, new.id, jsonb_build_object('negocio', s.nombre, 'fecha', new.fecha, 'solicitud', q.id), now()
        from public.solicitudes_evento q, public.salones s where q.id = new.solicitud_id and s.id = new.salon_id on conflict do nothing;
  exception when others then raise warning 'aviso a la clienta, evento %: %', new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.avisar_clienta_evento() from public, anon, authenticated;
create trigger eventos_z_avisar_clienta after update of estado on public.eventos for each row execute function public.avisar_clienta_evento();
