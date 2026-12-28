-------------------------------------------------------------------------------
-- Sillas del salón (27 dic 2026)
--   El salón registraba personas y citas, pero no sus sillas. Con esto el panel «Sillas» muestra cuál está ocupada.
--   La cita no cambia: la silla sale de quién hace cada servicio (cita_tareas). Una persona tiene una silla; una silla
--   puede ser de varias personas (por turnos). Sin sillas guardadas, el panel supone una por persona.
-------------------------------------------------------------------------------
create table public.sillas (
  id        bigint generated always as identity primary key,
  salon_id  bigint not null references public.salones(id) on delete cascade,
  nombre    text not null check (nombre = btrim(nombre) and char_length(nombre) between 1 and 30),
  orden     int not null default 1,
  unique (id, salon_id)
);
create unique index sillas_nombre_unico on public.sillas (salon_id, lower(nombre));
create table public.sillas_equipo (
  equipo_id bigint primary key,
  silla_id  bigint not null,
  salon_id  bigint not null,
  foreign key (equipo_id, salon_id) references public.equipo (id, salon_id) on update cascade on delete cascade,
  foreign key (silla_id, salon_id) references public.sillas (id, salon_id) on update cascade on delete cascade
);
create index sillas_equipo_silla_idx on public.sillas_equipo (silla_id, salon_id);
create index sillas_equipo_salon_idx on public.sillas_equipo (salon_id);
comment on table public.sillas is 'Sillas o puestos de cada salón.|negocio';
comment on table public.sillas_equipo is 'En qué silla trabaja cada persona del equipo.|negocio';

-- Solo la dueña las lee; nadie las escribe directo: se guardan con guardar_sillas
alter table public.sillas enable row level security;
alter table public.sillas_equipo enable row level security;
revoke all on public.sillas, public.sillas_equipo from anon, authenticated;
grant select on public.sillas, public.sillas_equipo to authenticated;
create policy sillas_duena on public.sillas for select to authenticated
  using (exists (select 1 from public.salones s where s.id = sillas.salon_id and s.owner_id = (select auth.uid())));
create policy sillas_equipo_duena on public.sillas_equipo for select to authenticated
  using (exists (select 1 from public.salones s where s.id = sillas_equipo.salon_id and s.owner_id = (select auth.uid())));

-- Guarda la lista completa en un solo paso: [{"id": 3, "nombre": "Silla 1", "equipo": [9, 12]}, …]. Las que no vienen se borran.
create function public.guardar_sillas(p_salon bigint, p_sillas jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare x record; v_id bigint; v_quedan bigint[] := '{}';
begin
  if not public.cuenta_activa() or not exists (select 1 from public.salones s where s.id = p_salon and s.owner_id = auth.uid() and s.tipo = 'salon') then
    raise exception 'Ese salón no es tuyo' using errcode = '42501';
  end if;
  if p_sillas is null or jsonb_typeof(p_sillas) <> 'array' or jsonb_array_length(p_sillas) > 40 then
    raise exception 'Puedes tener hasta 40 sillas' using errcode = '23514';
  end if;
  if exists (select 1 from jsonb_array_elements(p_sillas) e where jsonb_typeof(e) <> 'object' or char_length(btrim(coalesce(e ->> 'nombre', ''))) not between 1 and 30) then
    raise exception 'Cada silla necesita un nombre de hasta 30 letras' using errcode = '23514';
  end if;
  if (select count(*) <> count(distinct lower(btrim(e ->> 'nombre'))) from jsonb_array_elements(p_sillas) e) then
    raise exception 'Hay dos sillas con el mismo nombre' using errcode = '23514';
  end if;
  perform pg_advisory_xact_lock(7702, p_salon::int);
  delete from public.sillas_equipo where salon_id = p_salon;
  delete from public.sillas s where s.salon_id = p_salon
    and not exists (select 1 from jsonb_array_elements(p_sillas) e where e ->> 'id' = s.id::text);
  update public.sillas set nombre = '#' || id where salon_id = p_salon;   -- libera los nombres, por si dos sillas los intercambian
  for x in select e.value as v, e.ordinality::int as n from jsonb_array_elements(p_sillas) with ordinality e order by e.ordinality loop
    v_id := null;
    update public.sillas set nombre = btrim(x.v ->> 'nombre'), orden = x.n
     where salon_id = p_salon and id::text = x.v ->> 'id' and not id = any (v_quedan) returning id into v_id;
    if v_id is null then
      insert into public.sillas (salon_id, nombre, orden) values (p_salon, btrim(x.v ->> 'nombre'), x.n) returning id into v_id;
    end if;
    v_quedan := v_quedan || v_id;
    insert into public.sillas_equipo (equipo_id, silla_id, salon_id)
      select q.id, v_id, p_salon from public.equipo q
       where q.salon_id = p_salon and jsonb_typeof(x.v -> 'equipo') = 'array' and x.v -> 'equipo' @> to_jsonb(q.id)
      on conflict (equipo_id) do nothing;
  end loop;
end $$;
revoke all on function public.guardar_sillas(bigint, jsonb) from public, anon;
grant execute on function public.guardar_sillas(bigint, jsonb) to authenticated;
