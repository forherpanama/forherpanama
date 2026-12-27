-------------------------------------------------------------------------------
-- Documentos antes de activar una cuenta (decisión de For Her, 27 dic 2026)
--   · El registro sigue siendo rápido: no pide documentos. La cuenta queda «en revisión» y no se ve en la app.
--   · La dueña entrega sus documentos, For Her aprueba o devuelve cada uno, y solo entonces puede activar la cuenta.
--   · Aprobar el primer certificado ya no publica a una independiente: la activación siempre es una decisión de administración.
--   · Los negocios que ya estaban activos siguen activos.
-- La copia del documento no se lee desde la tabla: solo con admin_documento(), que deja registro de quién la abrió.
-------------------------------------------------------------------------------
create table public.documentos_negocio (
  salon_id    bigint not null references public.salones(id) on delete cascade,
  tipo        text not null check (tipo in ('identidad', 'aviso_operacion', 'ruc', 'ruc_aviso', 'permiso', 'poliza')),
  estado      text not null default 'en_revision' check (estado in ('en_revision', 'aprobado', 'rechazado')),
  nota        text not null default '' check (char_length(nota) <= 300),
  archivo     text check (char_length(archivo) <= 2100000 and archivo ~ '^data:(image/jpeg|application/pdf);base64,[A-Za-z0-9+/]+=*$'),
  subido_en   timestamptz not null default now(),
  revisado_en timestamptz,
  primary key (salon_id, tipo),
  -- La copia solo puede faltar cuando ya se revisó
  check (archivo is not null or estado <> 'en_revision')
);
comment on table public.documentos_negocio is 'Documentos de identidad y del negocio para activar la cuenta. La copia se borra después de revisarla.|sensible';
alter table public.documentos_negocio enable row level security;
revoke all on public.documentos_negocio from anon, authenticated;
grant select (salon_id, tipo, estado, nota, subido_en, revisado_en) on public.documentos_negocio to authenticated;
create policy documentos_negocio_ver on public.documentos_negocio for select to authenticated
  using ((select public.es_administradora())
      or exists (select 1 from public.salones s where s.id = documentos_negocio.salon_id and s.owner_id = (select auth.uid())));
-- Sin políticas para crear, cambiar ni borrar: se escribe solo con las funciones de abajo.
create trigger documentos_a_revisar before insert or update of archivo on public.documentos_negocio
  for each row when (new.archivo is not null) execute function public.revisar_archivo();

-- Obligatorios según el Anexo C de cada contrato
create function public.documentos_faltantes(p_salon bigint) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(r.tipo order by r.orden), '{}')
    from public.salones s
    cross join lateral unnest(case when s.tipo = 'salon' then array['aviso_operacion', 'ruc', 'identidad'] else array['identidad', 'ruc_aviso'] end) with ordinality r(tipo, orden)
   where s.id = p_salon
     and not exists (select 1 from public.documentos_negocio d where d.salon_id = s.id and d.tipo = r.tipo and d.estado = 'aprobado')
$$;
revoke all on function public.documentos_faltantes(bigint) from public, anon, authenticated;

-------------------------------------------------------------------------------
-- La dueña entrega o reemplaza un documento
-------------------------------------------------------------------------------
create function public.entregar_documento(p_salon bigint, p_tipo text, p_archivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  if not public.cuenta_activa() then raise exception 'Tu cuenta no puede hacer cambios' using errcode = '42501'; end if;
  select tipo into v_tipo from public.salones where id = p_salon and owner_id = auth.uid();
  if v_tipo is null then raise exception 'Ese negocio no es tuyo' using errcode = '42501'; end if;
  if p_archivo is null or p_tipo is null
     or not p_tipo = any (case when v_tipo = 'salon' then array['aviso_operacion', 'ruc', 'identidad', 'permiso', 'poliza'] else array['identidad', 'ruc_aviso', 'poliza'] end) then
    raise exception 'Elige el documento y su archivo' using errcode = 'P0001';
  end if;
  insert into public.documentos_negocio as d (salon_id, tipo, archivo) values (p_salon, p_tipo, p_archivo)
    on conflict (salon_id, tipo) do update
      set archivo = excluded.archivo, estado = 'en_revision', nota = '', subido_en = clock_timestamp(), revisado_en = null
      where d.estado <> 'aprobado';
  if not found then raise exception 'Ese documento ya está aprobado' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.entregar_documento(bigint, text, text) from public, anon;
grant execute on function public.entregar_documento(bigint, text, text) to authenticated;

-------------------------------------------------------------------------------
-- Administración: lista, abrir y decidir
-------------------------------------------------------------------------------
-- Negocios reales con cuenta que están por activar, les falta un documento o tienen uno por revisar
create function public.admin_documentos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb) from (
    select s.id, s.nombre, s.tipo, s.alta, s.created_at, to_jsonb(public.documentos_faltantes(s.id)) as faltan,
           (select coalesce(jsonb_agg(jsonb_build_object('tipo', d.tipo, 'estado', d.estado, 'nota', d.nota, 'subido_en', d.subido_en, 'revisado_en', d.revisado_en, 'con_copia', d.archivo is not null) order by d.subido_en), '[]'::jsonb)
              from public.documentos_negocio d where d.salon_id = s.id) as documentos
      from public.salones s
     where s.owner_id is not null and not s.es_demo
       and (s.alta = 'en_revision' or cardinality(public.documentos_faltantes(s.id)) > 0
            or exists (select 1 from public.documentos_negocio d where d.salon_id = s.id and d.estado = 'en_revision'))) x);
end $$;
revoke all on function public.admin_documentos() from public, anon;
grant execute on function public.admin_documentos() to authenticated;

create function public.admin_documento(p_salon bigint, p_tipo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  perform public.exigir_administradora();
  select jsonb_build_object('archivo', archivo, 'subido_en', subido_en) into v from public.documentos_negocio where salon_id = p_salon and tipo = p_tipo and archivo is not null;
  if v is null then raise exception 'La copia de ese documento ya no está guardada' using errcode = 'P0001'; end if;
  insert into public.admin_actividad (admin_id, accion, objeto, detalle)
    values (auth.uid(), 'ver_documento', (select nombre from public.salones where id = p_salon), p_tipo);
  return v;
end $$;
revoke all on function public.admin_documento(bigint, text) from public, anon;
grant execute on function public.admin_documento(bigint, text) to authenticated;

-- p_subido: la copia que administración abrió. Si la dueña la cambió mientras tanto, hay que verla de nuevo.
create function public.revisar_documento(p_salon bigint, p_tipo text, p_subido timestamptz, p_aprobar boolean, p_nota text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v public.salones; v_nota text := left(trim(coalesce(p_nota, '')), 300);
begin
  perform public.exigir_administradora();
  if p_aprobar is null then raise exception 'Elige aprobar o devolver' using errcode = 'P0001'; end if;
  if not p_aprobar and v_nota = '' then raise exception 'Explica qué falta' using errcode = 'P0001'; end if;
  update public.documentos_negocio
     set estado = case when p_aprobar then 'aprobado' else 'rechazado' end, nota = case when p_aprobar then '' else v_nota end, revisado_en = now()
   where salon_id = p_salon and tipo = p_tipo and estado = 'en_revision' and subido_en = p_subido;
  if not found then raise exception 'Ese documento cambió. Ábrelo de nuevo.' using errcode = 'P0001'; end if;
  select * into v from public.salones where id = p_salon;
  insert into public.admin_actividad (admin_id, accion, objeto, detalle)
    values (auth.uid(), 'documento', v.nombre, p_tipo || case when p_aprobar then ': aprobado' else ': devuelto' end);
  if not p_aprobar and v.owner_id is not null then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, datos)
      values (v.owner_id, v.id, 'negocio', 'documento_rechazado', jsonb_build_object('documento', p_tipo, 'nota', v_nota));
  end if;
end $$;
revoke all on function public.revisar_documento(bigint, text, timestamptz, boolean, text) from public, anon;
grant execute on function public.revisar_documento(bigint, text, timestamptz, boolean, text) to authenticated;

alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in (
  'solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada', 'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena',
  'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado', 'documento_rechazado',
  'cita_confirmada', 'cita_rechazada', 'cita_completada', 'cotizacion', 'cita_recordatorio', 'sigue_ocupada'));
alter table public.avisos_equipo drop constraint avisos_equipo_motivo_check;
alter table public.avisos_equipo add constraint avisos_equipo_motivo_check check (motivo in ('negocio', 'certificado', 'documentos'));

-------------------------------------------------------------------------------
-- La puerta: sin documentos aprobados, nadie activa una cuenta nueva (tampoco administración por error)
-------------------------------------------------------------------------------
create or replace function public.salones_alta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.verificado and new.alta = 'en_revision' then
    if cardinality(public.documentos_faltantes(new.id)) > 0 then
      raise exception 'Faltan documentos por aprobar' using errcode = 'P0001';
    end if;
    if new.tipo = 'independiente' and not exists (select 1 from public.servicios_salon where salon_id = new.id and revision = 'aprobado') then
      raise exception 'Falta aprobar al menos un certificado de servicio' using errcode = 'P0001';
    end if;
    new.alta := 'aprobada'; new.alta_en := now();
  end if;
  return new;
end $$;
revoke execute on function public.salones_alta() from public, anon, authenticated;

-- Un certificado aprobado ya no activa la cuenta. Mientras está en revisión no se avisa «ya pueden reservarlo», porque aún no se ve.
create or replace function public.servicio_revisado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.salones;
begin
  if new.revision = old.revision or new.revision = 'en_revision' then return null; end if;
  select * into v from public.salones where id = new.salon_id;
  if v.tipo <> 'independiente' or v.owner_id is null or (new.revision = 'aprobado' and v.alta = 'en_revision') then return null; end if;
  insert into public.notificaciones (usuario_id, salon_id, rol, tipo, datos)
    values (v.owner_id, v.id, 'negocio', 'servicio_' || new.revision, jsonb_build_object('servicios', jsonb_build_array(new.servicio_clave), 'nota', new.revision_nota));
  return null;
end $$;
revoke execute on function public.servicio_revisado() from public, anon, authenticated;

-------------------------------------------------------------------------------
-- Las copias no se guardan más de lo necesario
-------------------------------------------------------------------------------
-- A los 90 días de revisado se borra la copia y queda la constancia: qué documento, resultado y fecha.
create function public.vencer_documentos() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.documentos_negocio set archivo = null
   where archivo is not null and estado <> 'en_revision' and revisado_en < now() - interval '90 days';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.vencer_documentos() from public, anon, authenticated;
grant execute on function public.vencer_documentos() to service_role;

-- Si la cuenta se borra o el negocio cambia de dueña, sus documentos se van con ella
create function public.documentos_sin_duena() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.documentos_negocio where salon_id = new.id;
  return null;
end $$;
revoke all on function public.documentos_sin_duena() from public, anon, authenticated;
create trigger salones_z_documentos after update of owner_id on public.salones
  for each row when (old.owner_id is distinct from new.owner_id) execute function public.documentos_sin_duena();
