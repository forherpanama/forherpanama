-------------------------------------------------------------------------------
-- Alta de negocios reales. Hasta ahora una cuenta nueva solo podía tomar un negocio de ejemplo.
--   · crear_negocio(): la salonera o la independiente registra lo suyo. Queda «en revisión» y no se ve en la app.
--   · Un salón aparece cuando For Her lo aprueba. Una independiente, cuando se aprueba su primer certificado.
--   · Los negocios de ejemplo solo se pueden tomar donde se active (vista previa). En producción, no.
-------------------------------------------------------------------------------
create table public.ajustes_plataforma (
  clave text primary key check (clave in ('tomar_ejemplos')),
  valor boolean not null default false
);
alter table public.ajustes_plataforma enable row level security;
revoke all on public.ajustes_plataforma from anon, authenticated;
insert into public.ajustes_plataforma values ('tomar_ejemplos', false);
comment on table public.ajustes_plataforma is 'Interruptores del entorno. Se cambian solo desde la base de datos';

create function public.tomar_ejemplos() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select valor from public.ajustes_plataforma where clave = 'tomar_ejemplos'), false)
$$;
revoke execute on function public.tomar_ejemplos() from public;
grant execute on function public.tomar_ejemplos() to anon, authenticated;

drop policy "salones_editar_propio_o_reclamar_demo" on public.salones;
create policy salones_editar_propio on public.salones for update to authenticated
  using (owner_id = (select auth.uid()) or (es_demo and owner_id is null and (select public.tomar_ejemplos())))
  with check (owner_id = (select auth.uid()));

alter table public.salones
  add column alta    text not null default 'aprobada' check (alta in ('en_revision', 'aprobada')),
  add column alta_en timestamptz;
-- La dueña puede corregir su punto en el mapa, siempre dentro de Panamá
grant update (lat, lng) on public.salones to authenticated;
alter table public.salones add constraint salones_en_panama check (lat between 7.0 and 9.8 and lng between -83.1 and -77.1);

-- Al verificar un negocio nuevo, su alta queda aprobada (desde el panel o por su primer certificado)
create function public.salones_alta() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.verificado and new.alta = 'en_revision' then new.alta := 'aprobada'; new.alta_en := now(); end if;
  return new;
end $$;
revoke execute on function public.salones_alta() from public, anon, authenticated;
create trigger salones_alta before update of verificado on public.salones for each row execute function public.salones_alta();

create function public.crear_negocio(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v_yo text := auth.uid(); v_id bigint; s jsonb; v_precio int; v_min int; v_correo_ok boolean;
  v_tipo text := p ->> 'tipo'; v_nombre text := trim(coalesce(p ->> 'nombre', ''));
  v_dom boolean := coalesce((p ->> 'ofrece_domicilio')::boolean, false); v_local boolean := coalesce((p ->> 'ofrece_salon')::boolean, false);
  v_abre time := coalesce(nullif(p ->> 'hora_apertura', '')::time, '09:00'); v_cierra time := coalesce(nullif(p ->> 'hora_cierre', '')::time, '18:00');
  v_radio numeric := coalesce((p ->> 'radio_km')::numeric, 0);
begin
  if v_yo is null then raise exception 'Inicia sesión' using errcode = '42501'; end if;
  select "emailVerified" into v_correo_ok from auth."user" where id = v_yo;
  if not coalesce(v_correo_ok, false) then raise exception 'Confirma tu correo primero' using errcode = 'P0001'; end if;
  if v_tipo is null or v_tipo not in ('salon', 'independiente') then raise exception 'Elige cómo trabajas' using errcode = 'P0001'; end if;
  if char_length(v_nombre) not between 2 and 60 then raise exception 'Escribe el nombre de tu negocio (de 2 a 60 letras)' using errcode = 'P0001'; end if;
  if v_tipo = 'salon' then v_local := true; end if;
  if not v_dom and not v_local then raise exception 'Marca al menos un lugar donde atiendes' using errcode = 'P0001'; end if;
  if v_dom and v_radio not between 1 and 60 then raise exception 'Escribe hasta cuántos kilómetros llegas (de 1 a 60)' using errcode = 'P0001'; end if;
  if v_local and char_length(trim(coalesce(p ->> 'direccion', ''))) < 3 then raise exception 'Escribe la dirección donde atiendes' using errcode = 'P0001'; end if;
  if v_cierra <= v_abre then raise exception 'La hora de cierre debe ser después de la de inicio' using errcode = 'P0001'; end if;
  if (p ->> 'lat') is null or (p ->> 'lng') is null or (p ->> 'lat')::float8 not between 7.0 and 9.8 or (p ->> 'lng')::float8 not between -83.1 and -77.1 then
    raise exception 'Elige tu zona' using errcode = 'P0001';
  end if;
  -- Una a la vez por cuenta: dos toques seguidos no crean dos negocios
  perform pg_advisory_xact_lock(hashtext('crear_negocio:' || v_yo));
  if v_tipo = 'independiente' and exists (select 1 from public.salones where owner_id = v_yo and tipo = 'independiente') then
    raise exception 'Tu cuenta ya tiene un perfil de profesional' using errcode = 'P0001';
  end if;
  if (select count(*) from public.salones where owner_id = v_yo) >= 5 then raise exception 'Para agregar más negocios, escríbenos a info@forherpanama.com' using errcode = 'P0001'; end if;

  insert into public.salones (nombre, tipo, descripcion, direccion, zona_texto, lat, lng, ofrece_salon, ofrece_domicilio, radio_km, yappy, telefono,
                              hora_apertura, hora_cierre, verificado, activo, es_demo, alta, owner_id)
  values (v_nombre, v_tipo, left(trim(coalesce(p ->> 'descripcion', '')), 400), left(trim(coalesce(p ->> 'direccion', '')), 160), left(trim(coalesce(p ->> 'zona_texto', '')), 60),
          (p ->> 'lat')::float8, (p ->> 'lng')::float8, v_local, v_dom, case when v_dom then v_radio else 0 end, nullif(left(trim(coalesce(p ->> 'yappy', '')), 40), ''),
          nullif(left(trim(coalesce(p ->> 'telefono', '')), 20), ''), v_abre, v_cierra, false, true, false, 'en_revision', v_yo)
  returning id into v_id;

  for s in select * from jsonb_array_elements(coalesce(p -> 'servicios', '[]'::jsonb)) limit 30 loop
    v_precio := (s ->> 'precio_centavos')::int; v_min := (s ->> 'duracion_min')::int;
    if v_precio is null or v_precio not between 1 and 500000 or v_min is null or v_min not between 5 and 600 then
      raise exception 'Revisa el precio y la duración de tus servicios' using errcode = 'P0001';
    end if;
    insert into public.servicios_salon (salon_id, servicio_clave, precio_centavos, duracion_min, activo, a_domicilio, en_salon, revision)
      values (v_id, s ->> 'clave', v_precio, v_min, true, v_dom, v_local, case when v_tipo = 'independiente' then 'en_revision' else 'aprobado' end)
      on conflict do nothing;
  end loop;
  return v_id;
end $$;
revoke all on function public.crear_negocio(jsonb) from public, anon;
grant execute on function public.crear_negocio(jsonb) to authenticated;

-------------------------------------------------------------------------------
-- La profesional se entera de lo que decide For Her
-------------------------------------------------------------------------------
alter table public.notificaciones drop constraint notificaciones_tipo_check;
alter table public.notificaciones add constraint notificaciones_tipo_check check (tipo in ('solicitud', 'recordatorio', 'cancelo_clienta', 'cita_asignada', 'cita_cancelada',
  'evento_nuevo', 'evento_elegido', 'evento_cancelado', 'resena', 'alta_aprobada', 'servicio_aprobado', 'servicio_rechazado'));

create function public.servicio_revisado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.salones;
begin
  if new.revision = old.revision or new.revision = 'en_revision' then return null; end if;
  select * into v from public.salones where id = new.salon_id;
  if v.tipo <> 'independiente' or v.owner_id is null then return null; end if;
  if new.revision = 'aprobado' and v.alta = 'en_revision' then
    update public.salones set verificado = true where id = v.id;   -- el aviso lo escribe alta_avisar
  else
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, datos)
      values (v.owner_id, v.id, 'negocio', 'servicio_' || new.revision, jsonb_build_object('servicios', jsonb_build_array(new.servicio_clave), 'nota', new.revision_nota));
  end if;
  return null;
end $$;
revoke execute on function public.servicio_revisado() from public, anon, authenticated;
create trigger servicios_salon_z_revisado after update of revision on public.servicios_salon for each row execute function public.servicio_revisado();

create function public.alta_avisar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.alta = 'en_revision' and new.alta = 'aprobada' and new.owner_id is not null then
    insert into public.notificaciones (usuario_id, salon_id, rol, tipo, datos) values (new.owner_id, new.id, 'negocio', 'alta_aprobada', jsonb_build_object('negocio', new.nombre));
  end if;
  return null;
end $$;
revoke execute on function public.alta_avisar() from public, anon, authenticated;
create trigger salones_z_alta after update on public.salones for each row execute function public.alta_avisar();

-------------------------------------------------------------------------------
-- For Her se entera de cada negocio y certificado que espera revisión
-------------------------------------------------------------------------------
create table public.avisos_equipo (
  salon_id bigint not null references public.salones(id) on delete cascade,
  motivo   text not null check (motivo in ('negocio', 'certificado')),
  dia      date not null default (now() at time zone 'America/Panama')::date,
  primary key (salon_id, motivo, dia)
);
alter table public.avisos_equipo enable row level security;
revoke all on public.avisos_equipo from anon, authenticated;
grant select, insert, delete on public.avisos_equipo to service_role;
grant select on public.servicios_salon, public.certificados to service_role;
comment on table public.avisos_equipo is 'Correos enviados al equipo de For Her por negocios o certificados por revisar: uno por día y motivo';

create function public.admin_altas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at), '[]'::jsonb) from (
    select s.id, s.nombre, s.tipo, s.zona_texto, s.direccion, s.telefono, s.ofrece_salon, s.ofrece_domicilio, s.radio_km, s.lat, s.lng, s.created_at, u.name as duena, u.email as correo,
           (select coalesce(jsonb_agg(jsonb_build_object('clave', v.servicio_clave, 'precio', v.precio_centavos, 'revision', v.revision,
                     'certificado', exists (select 1 from public.certificados c where c.salon_id = v.salon_id and c.servicio_clave = v.servicio_clave)) order by v.servicio_clave), '[]'::jsonb)
              from public.servicios_salon v where v.salon_id = s.id) as servicios,
           (select count(*) from public.fotos_salon f where f.salon_id = s.id) as fotos,
           exists (select 1 from public.aceptaciones a where a.salon_id = s.id) as contrato
      from public.salones s left join auth."user" u on u.id = s.owner_id where s.alta = 'en_revision') x);
end $$;
revoke all on function public.admin_altas() from public, anon;
grant execute on function public.admin_altas() to authenticated;
