-------------------------------------------------------------------------------
-- 1 · Servicios de independientes: For Her revisa el certificado antes de publicar
-- 2 · Correo de cita confirmada: idioma de la clienta y registro de envíos
-------------------------------------------------------------------------------

-- Quién revisa por For Her. Se llena solo desde la base de datos, nunca desde la app.
create table public.administradoras (
  usuario_id text primary key references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.administradoras enable row level security;
grant select on public.administradoras to authenticated;
create policy administradoras_propia on public.administradoras for select to authenticated
  using (usuario_id = (select auth.uid()));

create function public.es_administradora() returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.administradoras where usuario_id = auth.uid())
$$;
revoke execute on function public.es_administradora() from public;
grant execute on function public.es_administradora() to anon, authenticated;
grant select on public.administradoras to anon;  -- sin política para anon: siempre vacío

-- Los servicios que ya existen quedan aprobados.
alter table public.servicios_salon
  add column revision      text not null default 'aprobado' check (revision in ('en_revision', 'aprobado', 'rechazado')),
  add column revision_nota text not null default '' check (char_length(revision_nota) <= 300),
  add column revision_en   timestamptz;

-- El estado de la revisión lo decide el servidor: lo que mande la app se ignora.
create function public.servicios_salon_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if tg_op = 'UPDATE' and new.salon_id = old.salon_id and new.servicio_clave = old.servicio_clave then
    new.revision := old.revision;
    new.revision_nota := old.revision_nota;
    new.revision_en := old.revision_en;
    return new;
  end if;
  new.revision := case when exists (select 1 from public.salones s
                                     where s.id = new.salon_id and s.tipo = 'independiente')
                       then 'en_revision' else 'aprobado' end;
  new.revision_nota := '';
  new.revision_en := null;
  return new;
end $$;
create trigger servicios_salon_revision before insert or update on public.servicios_salon
  for each row execute function public.servicios_salon_revision();

-- Las clientas ven solo lo activo y aprobado. Como la reserva lee con estas mismas
-- reglas, tampoco pueden reservar un servicio en revisión.
drop policy servicios_salon_lectura on public.servicios_salon;
create policy servicios_salon_lectura on public.servicios_salon for select to anon, authenticated
  using ((activo and revision = 'aprobado')
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid()))
         or (select public.es_administradora()));

-- Certificado de cada servicio (foto comprimida o PDF pequeño). Solo lo ven su dueña y For Her.
create table public.certificados (
  salon_id       bigint not null,
  servicio_clave text not null,
  nombre         text not null default '' check (char_length(nombre) <= 120),
  archivo        text not null check (char_length(archivo) <= 2100000
                   and archivo ~ '^data:(image/jpeg|application/pdf);base64,[A-Za-z0-9+/]+=*$'),
  created_at     timestamptz not null default now(),
  primary key (salon_id, servicio_clave),
  foreign key (salon_id, servicio_clave) references public.servicios_salon (salon_id, servicio_clave) on delete cascade
);
alter table public.certificados enable row level security;
grant select, insert, delete on public.certificados to authenticated;

create policy certificados_ver on public.certificados for select to authenticated
  using ((select public.es_administradora())
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid())));
-- Se puede subir o reemplazar mientras el servicio no esté aprobado.
create policy certificados_subir on public.certificados for insert to authenticated
  with check (exists (select 1 from public.servicios_salon ss join public.salones s on s.id = ss.salon_id
                      where ss.salon_id = certificados.salon_id and ss.servicio_clave = certificados.servicio_clave
                        and ss.revision <> 'aprobado' and s.owner_id = (select auth.uid())));
create policy certificados_quitar on public.certificados for delete to authenticated
  using (exists (select 1 from public.servicios_salon ss join public.salones s on s.id = ss.salon_id
                 where ss.salon_id = certificados.salon_id and ss.servicio_clave = certificados.servicio_clave
                   and ss.revision <> 'aprobado' and s.owner_id = (select auth.uid())));

-- Un certificado nuevo devuelve a la fila de revisión un servicio rechazado.
create function public.certificados_al_subir() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.created_at := now();
  update public.servicios_salon set revision = 'en_revision', revision_nota = '', revision_en = null
   where salon_id = new.salon_id and servicio_clave = new.servicio_clave and revision = 'rechazado';
  return new;
end $$;
revoke all on function public.certificados_al_subir() from public, anon, authenticated;
create trigger certificados_al_subir before insert on public.certificados
  for each row execute function public.certificados_al_subir();

-- Aprobar o rechazar: solo For Her, y solo con certificado para aprobar.
create function public.revisar_servicio(p_salon bigint, p_servicio text, p_aprobar boolean, p_nota text default '')
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then
    raise exception 'Solo For Her puede revisar certificados' using errcode = '42501';
  end if;
  if p_aprobar and not exists (select 1 from public.certificados
                                where salon_id = p_salon and servicio_clave = p_servicio) then
    raise exception 'Falta el certificado' using errcode = 'P0001';
  end if;
  if not p_aprobar and trim(coalesce(p_nota, '')) = '' then
    raise exception 'Explica qué falta' using errcode = 'P0001';
  end if;
  update public.servicios_salon
     set revision = case when p_aprobar then 'aprobado' else 'rechazado' end,
         revision_nota = case when p_aprobar then '' else left(trim(p_nota), 300) end,
         revision_en = now()
   where salon_id = p_salon and servicio_clave = p_servicio;
  if not found then raise exception 'Ese servicio no existe' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.revisar_servicio(bigint, text, boolean, text) from public, anon;
grant execute on function public.revisar_servicio(bigint, text, boolean, text) to authenticated;

-------------------------------------------------------------------------------
-- Correo de cita confirmada
-------------------------------------------------------------------------------
alter table public.citas add column idioma text not null default 'es' check (idioma in ('es', 'en', 'pt'));

-- Un envío por cita. Solo lo usa el servidor (service_role).
create table public.correos_cita (
  cita_id    bigint primary key references public.citas(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.correos_cita enable row level security;
grant select, insert, delete on public.correos_cita to service_role;
grant select on public.citas, public.salones, public.perfiles to service_role;
