-- Prueba de aceptación de términos y contratos (Ley 51 de 2008): quién, qué documento, qué versión y cuándo.
-- No se edita ni se borra desde las apps. La fecha la pone la base de datos.
create table public.aceptaciones (
  id          bigint generated always as identity primary key,
  usuario_id  text not null default auth.uid() references auth."user"(id) on delete cascade,
  documento   text not null check (documento in ('terminos', 'privacidad', 'contrato-salon', 'contrato-profesional')),
  version     text not null check (version ~ '^[0-9]+\.[0-9]+$'),
  salon_id    bigint references public.salones(id) on delete set null,
  idioma      text not null default 'es' check (idioma in ('es', 'en', 'pt')),
  aceptado_en timestamptz not null default now(),
  unique nulls not distinct (usuario_id, documento, version, salon_id)
);
create index aceptaciones_salon on public.aceptaciones (salon_id);
alter table public.aceptaciones enable row level security;
revoke all on public.aceptaciones from authenticated, anon;
grant select on public.aceptaciones to authenticated;
grant insert (documento, version, salon_id, idioma) on public.aceptaciones to authenticated;
create policy aceptaciones_ver on public.aceptaciones for select to authenticated
  using (usuario_id = (select auth.uid()));
-- Un contrato de negocio solo lo acepta su dueña, y del tipo que le toca
create policy aceptaciones_crear on public.aceptaciones for insert to authenticated
  with check (usuario_id = (select auth.uid()) and case
    when documento in ('terminos', 'privacidad') then salon_id is null
    else exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())
                 and (s.tipo = 'independiente') = (documento = 'contrato-profesional')) end);
