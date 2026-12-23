-- RLS estricto (v80). Corrige la invitación a nombre de otro salón y agrega una segunda capa que ninguna otra regla puede abrir.

-------------------------------------------------------------------------------
-- 1 · Invitaciones: la ficha tiene que ser del mismo salón que invita
-------------------------------------------------------------------------------
-- La regla anterior comparaba e.salon_id consigo mismo. Con un código elegido a mano, un negocio podía invitar en nombre de otro.
delete from public.vinculos_pro v using public.equipo e where e.id = v.equipo_id and e.salon_id <> v.salon_id;
delete from public.invitaciones_pro i using public.equipo e where e.id = i.equipo_id and e.salon_id <> i.salon_id;
alter table public.equipo add constraint equipo_id_salon_unico unique (id, salon_id);
alter table public.invitaciones_pro add constraint invitaciones_misma_ficha foreign key (equipo_id, salon_id) references public.equipo (id, salon_id) on update cascade on delete cascade;
alter table public.vinculos_pro add constraint vinculos_misma_ficha foreign key (equipo_id, salon_id) references public.equipo (id, salon_id) on update cascade on delete cascade;
drop policy invitaciones_pro_duena on public.invitaciones_pro;
create policy invitaciones_pro_duena on public.invitaciones_pro for all to authenticated
  using (exists (select 1 from public.salones s where s.id = invitaciones_pro.salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.equipo e join public.salones s on s.id = e.salon_id
                       where e.id = invitaciones_pro.equipo_id and e.salon_id = invitaciones_pro.salon_id and s.owner_id = (select auth.uid())));
-- El código y su vencimiento los pone la base, nunca quien invita. Ocho caracteres: 4,294 millones de combinaciones (antes seis).
revoke insert on public.invitaciones_pro from authenticated;
grant insert (equipo_id, salon_id) on public.invitaciones_pro to authenticated;
alter table public.invitaciones_pro alter column codigo set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

-------------------------------------------------------------------------------
-- 2 · Segunda capa: una cuenta suspendida lee lo suyo, pero no crea ni cambia nada
-------------------------------------------------------------------------------
create function public.cuenta_activa() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not exists (select 1 from public.cuentas_suspendidas where usuario_id = auth.uid())
$$;
revoke all on function public.cuenta_activa() from public, anon;
grant execute on function public.cuenta_activa() to authenticated;
-- RESTRICTIVE: se suma con «y» a las demás reglas. Quedan fuera reportes, perfil, direcciones y ajustes: son el derecho a reclamar y a sus datos.
do $$
declare t text;
begin
  foreach t in array array['citas','bloqueos','calificaciones_clienta','certificados','equipo','equipo_privado','eventos','favoritos','fotos_salon','invitaciones_pro','nps','promociones','resenas','servicios_salon'] loop
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check ((select public.cuenta_activa()))', t || '_activa_crear', t);
  end loop;
  foreach t in array array['bloqueos','calificaciones_clienta','equipo','equipo_privado','eventos','fotos_salon','promociones','resenas','salones','servicios_salon'] loop
    execute format('create policy %I on public.%I as restrictive for update to authenticated using ((select public.cuenta_activa()))', t || '_activa_cambiar', t);
  end loop;
end $$;

-------------------------------------------------------------------------------
-- 3 · Quien no ha iniciado sesión ve solo lo indispensable
-------------------------------------------------------------------------------
-- La lista de administradoras no se consulta ni siquiera vacía
create or replace function public.es_administradora() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.administradoras where usuario_id = auth.uid() and (dos_pasos_en is not null or not public.admin_exige_dos_pasos()))
$$;
revoke all on public.administradoras from anon;
-- Los servicios y las personas dueñas: sin sesión no se ve qué cuenta es dueña de cada negocio
drop policy servicios_salon_lectura on public.servicios_salon;
create policy servicios_salon_publica on public.servicios_salon for select to anon
  using (activo and revision = 'aprobado' and exists (select 1 from public.salones s where s.id = servicios_salon.salon_id));
create policy servicios_salon_lectura on public.servicios_salon for select to authenticated
  using ((activo and revision = 'aprobado' and exists (select 1 from public.salones s where s.id = servicios_salon.salon_id))
      or exists (select 1 from public.salones s where s.id = servicios_salon.salon_id and s.owner_id = (select auth.uid()))
      or (select public.es_administradora()));
revoke select (owner_id) on public.salones from anon;
-- Promociones y reseñas de un negocio suspendido u oculto dejan de verse
drop policy promociones_publicas on public.promociones;
create policy promociones_publicas on public.promociones for select to anon, authenticated
  using (publica and activa and (valida_hasta is null or valida_hasta >= current_date)
     and (salon_id is null or exists (select 1 from public.salones s where s.id = promociones.salon_id)));
drop policy resenas_lectura_publica on public.resenas;
create policy resenas_lectura_publica on public.resenas for select to anon, authenticated
  using ((visible and exists (select 1 from public.salones s where s.id = resenas.salon_id)) or autora_id = (select auth.uid()));
-- Las visitas se cuentan solo para negocios publicados
drop policy visitas_registrar on public.visitas_perfil;
create policy visitas_registrar on public.visitas_perfil for insert to anon, authenticated
  with check (created_at > now() - interval '1 minute' and created_at <= now() + interval '1 minute'
     and exists (select 1 from public.salones s where s.id = visitas_perfil.salon_id));

-------------------------------------------------------------------------------
-- 4 · Funciones: solo las llama quien las necesita
-------------------------------------------------------------------------------
create or replace function public.horarios_ocupados(p_salon bigint, p_dia date)
returns table (inicio timestamptz, fin timestamptz, propia boolean)
language sql stable security definer set search_path = '' as $$
  select x.* from (
    select c.inicio, c.fin, c.clienta_id = (select auth.uid())
      from public.citas c
     where c.salon_id = p_salon and c.estado in ('solicitada', 'aceptada', 'en_curso')
       and (c.inicio at time zone 'America/Panama')::date = p_dia
    union all
    select b.inicio, b.fin, false from public.bloqueos b
     where b.salon_id = p_salon and b.profesional_id is null
       and (b.inicio at time zone 'America/Panama')::date <= p_dia and (b.fin at time zone 'America/Panama')::date >= p_dia
    order by 1) x
   where public.negocio_visible(p_salon) and p_dia between current_date - 1 and current_date + 400
$$;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prorettype = 'trigger'::regtype and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
  end loop;
end $$;
