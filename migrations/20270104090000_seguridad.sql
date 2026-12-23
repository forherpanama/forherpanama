-------------------------------------------------------------------------------
-- Endurecimiento (23 dic 2026)
--   1 · El teléfono y las ausencias de cada colaboradora dejan de ser públicos: solo los ve la dueña del salón.
--   2 · Equipo y fotos solo se leen si el negocio está publicado (o es tuyo, o eres administración).
--   3 · La identidad de quien escribe una reseña no se entrega sin iniciar sesión.
--   4 · La administración exige verificación en 2 pasos, comprobada por el servidor.
-------------------------------------------------------------------------------
create table public.equipo_privado (
  equipo_id bigint primary key references public.equipo(id) on delete cascade,
  telefono  text not null default '' check (char_length(telefono) <= 20),
  ausencias text not null default '' check (char_length(ausencias) <= 300)
);
comment on table public.equipo_privado is 'Teléfono y ausencias de cada colaboradora. Solo la dueña del salón';
alter table public.equipo_privado enable row level security;
revoke all on public.equipo_privado from anon, authenticated;
grant select, insert, update, delete on public.equipo_privado to authenticated;
create policy equipo_privado_duena on public.equipo_privado for all to authenticated
  using (exists (select 1 from public.equipo e join public.salones s on s.id = e.salon_id where e.id = equipo_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.equipo e join public.salones s on s.id = e.salon_id where e.id = equipo_id and s.owner_id = (select auth.uid())));
insert into public.equipo_privado (equipo_id, telefono, ausencias)
  select id, left(coalesce(telefono, ''), 20), left(ausencias, 300) from public.equipo where coalesce(telefono, '') <> '' or ausencias <> '';
alter table public.equipo drop column telefono, drop column ausencias;

create function public.negocio_visible(p_salon bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.salones s where s.id = p_salon and ((s.activo and s.verificado) or s.owner_id = auth.uid()))
      or exists (select 1 from public.vinculos_pro v where v.salon_id = p_salon and v.usuario_id = auth.uid())
      or exists (select 1 from public.citas c where c.salon_id = p_salon and c.clienta_id = auth.uid())
$$;
revoke execute on function public.negocio_visible(bigint) from public;
grant execute on function public.negocio_visible(bigint) to anon, authenticated;
drop policy equipo_lectura on public.equipo;
create policy equipo_lectura on public.equipo for select to anon, authenticated using (public.negocio_visible(salon_id) or (select public.es_administradora()));
drop policy fotos_salon_lectura on public.fotos_salon;
create policy fotos_salon_lectura on public.fotos_salon for select to anon, authenticated using (public.negocio_visible(salon_id) or (select public.es_administradora()));

revoke select on public.resenas from anon;
grant select (id, cita_id, salon_id, autora_nombre, estrellas, etiquetas, comentario, respuesta_salon, visible, created_at) on public.resenas to anon;

-- Administración con verificación en 2 pasos. El servidor (/api/admin/dos-pasos) pregunta al servicio de cuentas y anota la fecha.
alter table public.ajustes_plataforma drop constraint ajustes_plataforma_clave_check;
alter table public.ajustes_plataforma add constraint ajustes_plataforma_clave_check check (clave in ('tomar_ejemplos', 'admin_dos_pasos'));
insert into public.ajustes_plataforma values ('admin_dos_pasos', true);
alter table public.administradoras add column dos_pasos_en timestamptz;
grant select, update on public.administradoras to service_role;
create function public.admin_exige_dos_pasos() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select valor from public.ajustes_plataforma where clave = 'admin_dos_pasos'), true)
$$;
revoke execute on function public.admin_exige_dos_pasos() from public;
grant execute on function public.admin_exige_dos_pasos() to anon, authenticated;
create or replace function public.es_administradora() returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.administradoras where usuario_id = auth.uid() and (dos_pasos_en is not null or not public.admin_exige_dos_pasos()))
$$;
create or replace function public.exigir_administradora() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid() and (dos_pasos_en is not null or not public.admin_exige_dos_pasos())) then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
end $$;
-- Las funciones que revisaban la tabla por su cuenta pasan a usar la misma regla
do $$ declare f record; begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname not in ('es_administradora', 'exigir_administradora')
              and p.prosrc like '%not exists (select 1 from public.administradoras where usuario_id = auth.uid())%' loop
    execute replace(pg_get_functiondef(f.oid), 'not exists (select 1 from public.administradoras where usuario_id = auth.uid())', 'not public.es_administradora()');
  end loop;
end $$;
