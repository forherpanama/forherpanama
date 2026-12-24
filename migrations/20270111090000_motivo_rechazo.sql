-- Rechazar una solicitud lleva siempre un motivo: la clienta lo ve y For Her puede medir por qué se pierde cada reserva.
alter table public.citas drop constraint citas_motivo_cancelacion_check;
alter table public.citas add constraint citas_motivo_cancelacion_check
  check (motivo_cancelacion in ('imprevisto', 'no_llego', 'agenda', 'ocupada', 'zona', 'servicio', 'otro'));

create or replace function public.citas_marcas() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.pagada_en := null; new.cancelada_por := null; new.motivo_cancelacion := null;
    return new;
  end if;
  if new.pagada and not old.pagada then new.pagada_en := now();
  elsif not new.pagada then new.pagada_en := null;
  else new.pagada_en := old.pagada_en;
  end if;
  if new.estado = 'cancelada' and old.estado <> 'cancelada' then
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
