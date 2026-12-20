-- Perfil de la clienta: mis datos, direcciones, favoritos, avisos, privacidad,
-- edición de mis reseñas (7 días) y reportes de ayuda y seguridad.

------------------------------------------------------------------------------
-- Mis datos, permisos y avisos (una fila por usuaria)
------------------------------------------------------------------------------
create table public.perfiles (
  usuario_id      text primary key default auth.uid() references auth."user"(id) on delete cascade,
  nombre          text not null default '' check (char_length(nombre) <= 60),
  apellido        text not null default '' check (char_length(apellido) <= 60),
  telefono        text not null default '' check (char_length(telefono) <= 20),
  cumple_dia      int check (cumple_dia between 1 and 31),
  cumple_mes      int check (cumple_mes between 1 and 12),
  zona            text not null default '' check (char_length(zona) <= 80),
  perm_sugerencias boolean not null default false,
  perm_promociones boolean not null default false,
  perm_informes    boolean not null default false,
  avisos          jsonb not null default '{"recordatorio_24h":true,"recordatorio_2h":true,"en_camino":true,"ofertas_favoritos":true,"ofertas_cerca":false,"newsletter":false,"push":true,"correo":true,"whatsapp":false}',
  updated_at      timestamptz not null default now()
);
alter table public.perfiles enable row level security;
create policy "perfiles_propio" on public.perfiles for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, update on public.perfiles to authenticated;

------------------------------------------------------------------------------
-- Mis direcciones (para servicios a domicilio)
------------------------------------------------------------------------------
create table public.direcciones (
  id            bigint generated always as identity primary key,
  usuario_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  etiqueta      text not null default 'Casa' check (char_length(etiqueta) <= 30),
  direccion     text not null check (char_length(direccion) between 3 and 160),
  detalle       text not null default '' check (char_length(detalle) <= 80),
  indicaciones  text not null default '' check (char_length(indicaciones) <= 200),
  lat           double precision,
  lng           double precision,
  principal     boolean not null default false,
  created_at    timestamptz not null default now()
);
create index direcciones_usuario_idx on public.direcciones (usuario_id);
alter table public.direcciones enable row level security;
create policy "direcciones_propias" on public.direcciones for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, update, delete on public.direcciones to authenticated;

------------------------------------------------------------------------------
-- Favoritos (salones y profesionales independientes)
------------------------------------------------------------------------------
create table public.favoritos (
  id          bigint generated always as identity primary key,
  usuario_id  text not null default auth.uid() references auth."user"(id) on delete cascade,
  salon_id    bigint not null references public.salones(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (usuario_id, salon_id)
);
alter table public.favoritos enable row level security;
create policy "favoritos_propios" on public.favoritos for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, delete on public.favoritos to authenticated;

------------------------------------------------------------------------------
-- Mis reseñas: la autora puede editarlas durante 7 días; el salón solo responde
------------------------------------------------------------------------------
create policy "resenas_editar_propia" on public.resenas for update to authenticated
  using (autora_id = (select auth.uid()) and created_at > now() - interval '7 days')
  with check (autora_id = (select auth.uid()));
grant update (estrellas, etiquetas, comentario) on public.resenas to authenticated;

create or replace function public.resenas_al_cambiar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.cita_id <> old.cita_id or new.salon_id <> old.salon_id or new.autora_id <> old.autora_id then
    raise exception 'No se puede cambiar a qué cita pertenece la reseña';
  end if;
  if old.autora_id = auth.uid() then
    if new.respuesta_salon is distinct from old.respuesta_salon then
      raise exception 'La respuesta la escribe el salón';
    end if;
  else
    if new.estrellas <> old.estrellas or new.etiquetas <> old.etiquetas or new.comentario <> old.comentario then
      raise exception 'Solo la autora puede cambiar su reseña';
    end if;
  end if;
  return new;
end $$;
create trigger resenas_al_cambiar before update on public.resenas
  for each row execute function public.resenas_al_cambiar();

------------------------------------------------------------------------------
-- Ayuda y seguridad: reportes y solicitudes de derechos (Ley 81)
------------------------------------------------------------------------------
create table public.reportes (
  id          bigint generated always as identity primary key,
  usuario_id  text not null default auth.uid() references auth."user"(id) on delete cascade,
  tipo        text not null check (tipo in ('cita','salon','pago','app','seguridad','borrar_cuenta','otro')),
  cita_id     bigint references public.citas(id) on delete set null,
  detalle     text not null default '' check (char_length(detalle) <= 1000),
  estado      text not null default 'recibido' check (estado in ('recibido','en_revision','resuelto')),
  created_at  timestamptz not null default now()
);
alter table public.reportes enable row level security;
create policy "reportes_ver_propios" on public.reportes for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "reportes_crear_propios" on public.reportes for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'recibido'
              and (cita_id is null or exists (select 1 from public.citas c where c.id = cita_id and c.clienta_id = (select auth.uid())))) ;
grant select, insert on public.reportes to authenticated;
