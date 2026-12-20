-- For Her Panamá · esquema del MVP
-- Salones y profesionales a domicilio, catálogo de servicios por zona del cuerpo,
-- equipo de cada salón, citas y reseñas de 5 estrellas.
-- Cada tabla: grants, row level security y políticas en esta misma migración.

------------------------------------------------------------------------------
-- Catálogo de servicios (datos de referencia, lectura pública)
------------------------------------------------------------------------------
create table public.servicios (
  clave       text primary key,
  zona        text not null check (zona in ('cabello', 'rostro', 'manos_pies', 'cuerpo')),
  orden       int  not null default 0,
  precio_base_centavos int not null,
  duracion_min int not null
);

alter table public.servicios enable row level security;
create policy "servicios_lectura_publica" on public.servicios for select
  to anon, authenticated using (true);
grant select on public.servicios to anon, authenticated;

------------------------------------------------------------------------------
-- Salones y profesionales independientes
------------------------------------------------------------------------------
create table public.salones (
  id               bigint generated always as identity primary key,
  nombre           text not null,
  tipo             text not null default 'salon' check (tipo in ('salon', 'independiente')),
  tipo_salon       text not null default 'belleza',
  descripcion      text not null default '',
  direccion        text not null default '',
  zona_texto       text not null default '',
  lat              double precision not null,
  lng              double precision not null,
  ofrece_salon     boolean not null default true,
  ofrece_domicilio boolean not null default false,
  radio_km         numeric not null default 0,
  yappy            text,
  telefono         text,
  hora_apertura    time not null default '09:00',
  hora_cierre      time not null default '19:00',
  color            text not null default '#D9047F',
  verificado       boolean not null default true,
  activo           boolean not null default true,
  es_demo          boolean not null default false,
  owner_id         text references auth."user"(id) on delete set null,
  created_at       timestamptz not null default now()
);

create index salones_owner_idx on public.salones (owner_id);

alter table public.salones enable row level security;

-- Las clientas (con o sin sesión) ven solo salones activos y verificados;
-- la dueña ve el suyo siempre.
create policy "salones_lectura" on public.salones for select
  to anon, authenticated
  using ((activo and verificado) or owner_id = (select auth.uid()));

-- La dueña edita su salón. En la demo, una cuenta puede reclamar un salón de
-- ejemplo que aún no tiene dueña (es_demo = true), para probar el panel.
create policy "salones_editar_propio_o_reclamar_demo" on public.salones for update
  to authenticated
  using (owner_id = (select auth.uid()) or (es_demo and owner_id is null))
  with check (owner_id = (select auth.uid()));

grant select on public.salones to anon, authenticated;
grant update on public.salones to authenticated;

------------------------------------------------------------------------------
-- Servicios y precios de cada salón (los fija el salón, no For Her)
------------------------------------------------------------------------------
create table public.servicios_salon (
  salon_id        bigint not null references public.salones(id) on delete cascade,
  servicio_clave  text   not null references public.servicios(clave),
  precio_centavos int    not null check (precio_centavos >= 0),
  duracion_min    int    not null check (duracion_min > 0),
  primary key (salon_id, servicio_clave)
);

alter table public.servicios_salon enable row level security;

create policy "servicios_salon_lectura" on public.servicios_salon for select
  to anon, authenticated using (true);
create policy "servicios_salon_gestion_duena" on public.servicios_salon for all
  to authenticated
  using (exists (select 1 from public.salones s
                 where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s
                      where s.id = salon_id and s.owner_id = (select auth.uid())));

grant select on public.servicios_salon to anon, authenticated;
grant insert, update, delete on public.servicios_salon to authenticated;

------------------------------------------------------------------------------
-- Equipo del salón (profesionales que atienden)
------------------------------------------------------------------------------
create table public.equipo (
  id            bigint generated always as identity primary key,
  salon_id      bigint not null references public.salones(id) on delete cascade,
  nombre        text not null,
  especialidad  text not null default '',
  activo        boolean not null default true
);

create index equipo_salon_idx on public.equipo (salon_id);

alter table public.equipo enable row level security;

create policy "equipo_lectura" on public.equipo for select
  to anon, authenticated using (true);
create policy "equipo_gestion_duena" on public.equipo for all
  to authenticated
  using (exists (select 1 from public.salones s
                 where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s
                      where s.id = salon_id and s.owner_id = (select auth.uid())));

grant select on public.equipo to anon, authenticated;
grant insert, update, delete on public.equipo to authenticated;

------------------------------------------------------------------------------
-- Citas
------------------------------------------------------------------------------
create table public.citas (
  id                 bigint generated always as identity primary key,
  clienta_id         text not null default auth.uid() references auth."user"(id) on delete cascade,
  clienta_nombre     text not null default '',
  salon_id           bigint not null references public.salones(id) on delete cascade,
  servicio_clave     text not null references public.servicios(clave),
  profesional_id     bigint references public.equipo(id) on delete set null,
  modalidad          text not null default 'salon' check (modalidad in ('salon', 'domicilio')),
  direccion_servicio text,
  inicio             timestamptz not null,
  fin                timestamptz,
  estado             text not null default 'solicitada'
                     check (estado in ('solicitada', 'aceptada', 'en_curso', 'completada',
                                       'cancelada', 'rechazada', 'no_show')),
  precio_centavos    int,
  pagada             boolean not null default false,
  metodo_pago        text check (metodo_pago in ('yappy', 'efectivo', 'tarjeta_local')),
  nota               text,
  created_at         timestamptz not null default now()
);

create index citas_clienta_idx on public.citas (clienta_id);
create index citas_salon_idx on public.citas (salon_id, inicio);

-- Un mismo horario de un salón no se puede reservar dos veces.
create unique index citas_horario_unico on public.citas (salon_id, inicio)
  where estado in ('solicitada', 'aceptada', 'en_curso');

-- Al crear: el servidor fija el estado, el precio y la hora de fin.
-- El precio nunca se toma del navegador.
create function public.citas_al_crear() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_precio int;
  v_duracion int;
begin
  select ss.precio_centavos, ss.duracion_min into v_precio, v_duracion
    from public.servicios_salon ss
   where ss.salon_id = new.salon_id and ss.servicio_clave = new.servicio_clave;
  if v_precio is null then
    raise exception 'El salón no ofrece ese servicio' using errcode = '23514';
  end if;
  if new.inicio < now() then
    raise exception 'La cita debe ser en el futuro' using errcode = '23514';
  end if;
  new.estado := 'solicitada';
  new.pagada := false;
  new.metodo_pago := null;
  new.precio_centavos := v_precio;
  new.fin := new.inicio + make_interval(mins => v_duracion);
  return new;
end $$;

create trigger citas_al_crear before insert on public.citas
  for each row execute function public.citas_al_crear();

-- Al cambiar: la clienta solo puede cancelar; el salón sigue un orden fijo de estados.
create function public.citas_al_cambiar() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_es_duena boolean;
begin
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.precio_centavos is distinct from old.precio_centavos then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    -- La clienta: solo cancelar una cita que aún no empieza.
    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or new.pagada <> old.pagada or new.metodo_pago is distinct from old.metodo_pago
       or new.profesional_id is distinct from old.profesional_id then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $$;

create trigger citas_al_cambiar before update on public.citas
  for each row execute function public.citas_al_cambiar();

alter table public.citas enable row level security;

create policy "citas_lectura" on public.citas for select
  to authenticated
  using (clienta_id = (select auth.uid())
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid())));

create policy "citas_crear_propia" on public.citas for insert
  to authenticated
  with check (clienta_id = (select auth.uid()));

create policy "citas_actualizar" on public.citas for update
  to authenticated
  using (clienta_id = (select auth.uid())
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (clienta_id = (select auth.uid())
              or exists (select 1 from public.salones s
                         where s.id = salon_id and s.owner_id = (select auth.uid())));

grant select, insert, update on public.citas to authenticated;

------------------------------------------------------------------------------
-- Reseñas (1 a 5 estrellas, solo de citas completadas, una por cita)
------------------------------------------------------------------------------
create table public.resenas (
  id              bigint generated always as identity primary key,
  cita_id         bigint not null unique references public.citas(id) on delete cascade,
  salon_id        bigint not null references public.salones(id) on delete cascade,
  autora_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  autora_nombre   text not null default '',
  estrellas       int  not null check (estrellas between 1 and 5),
  etiquetas       text[] not null default '{}',
  comentario      text not null default '',
  respuesta_salon text,
  visible         boolean not null default true,
  created_at      timestamptz not null default now()
);

create index resenas_salon_idx on public.resenas (salon_id);
create index resenas_autora_idx on public.resenas (autora_id);

alter table public.resenas enable row level security;

create policy "resenas_lectura_publica" on public.resenas for select
  to anon, authenticated
  using (visible or autora_id = (select auth.uid()));

create policy "resenas_crear_de_cita_completada" on public.resenas for insert
  to authenticated
  with check (
    autora_id = (select auth.uid())
    and exists (select 1 from public.citas c
                where c.id = cita_id
                  and c.clienta_id = (select auth.uid())
                  and c.salon_id = resenas.salon_id
                  and c.estado = 'completada')
  );

create policy "resenas_respuesta_del_salon" on public.resenas for update
  to authenticated
  using (exists (select 1 from public.salones s
                 where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s
                      where s.id = salon_id and s.owner_id = (select auth.uid())));

grant select on public.resenas to anon, authenticated;
grant insert on public.resenas to authenticated;
grant update (respuesta_salon) on public.resenas to authenticated;
