-- «No puedo atender»: la profesional o el salón cancela una cita confirmada, con motivo, y la clienta se entera.
alter table public.citas
  add column cancelada_por text check (cancelada_por in ('clienta', 'negocio')),
  add column motivo_cancelacion text check (motivo_cancelacion in ('imprevisto', 'no_llego', 'agenda'));

-- Quién canceló lo pone el servidor. El motivo solo vale si cancela el negocio.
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
  else
    new.cancelada_por := old.cancelada_por; new.motivo_cancelacion := old.motivo_cancelacion;
  end if;
  return new;
end $$;

-- Un correo por cita y por tipo
alter table public.correos_cita add column tipo text not null default 'confirmada' check (tipo in ('confirmada', 'cancelada'));
alter table public.correos_cita drop constraint correos_cita_pkey;
alter table public.correos_cita add primary key (cita_id, tipo);
