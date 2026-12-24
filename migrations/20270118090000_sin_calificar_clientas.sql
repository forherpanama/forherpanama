-- For Her no califica a las clientas. Se registran hechos: ausencias, cancelaciones y problemas graves que un negocio reporta.

-- 1 · Las calificaciones internas dejan de leerse y escribirse. Las filas que existen se conservan sin acceso desde las apps
revoke all on public.calificaciones_clienta from anon, authenticated;
comment on table public.calificaciones_clienta is 'Retirada: calificación interna de clientas. Sin acceso desde las apps.|personal';

-- 2 · Nota de servicio: una por clienta y negocio, solo para atenderla mejor
create table public.notas_clienta (
  salon_id bigint not null references public.salones(id) on delete cascade,
  clienta_id text not null references auth."user"(id) on delete cascade,
  nota text not null check (char_length(btrim(nota)) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (salon_id, clienta_id)
);
create index notas_clienta_clienta_idx on public.notas_clienta (clienta_id);
comment on table public.notas_clienta is 'Nota de servicio de un negocio para atender mejor a su clienta. Ella puede pedirla.|personal';
alter table public.notas_clienta enable row level security;
revoke all on public.notas_clienta from anon, authenticated;
grant select, delete on public.notas_clienta to authenticated;
grant insert (salon_id, clienta_id, nota), update (salon_id, clienta_id, nota) on public.notas_clienta to authenticated;
create policy notas_clienta_ver on public.notas_clienta for select to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
create policy notas_clienta_borrar on public.notas_clienta for delete to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())));
-- Solo sobre quien ya reservó con ese negocio desde For Her
create policy notas_clienta_crear on public.notas_clienta for insert to authenticated
  with check (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid()))
              and exists (select 1 from public.citas c where c.salon_id = notas_clienta.salon_id and c.clienta_id = notas_clienta.clienta_id and c.origen = 'app'));
create policy notas_clienta_cambiar on public.notas_clienta for update to authenticated
  using (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.salones s where s.id = salon_id and s.owner_id = (select auth.uid()))
              and exists (select 1 from public.citas c where c.salon_id = notas_clienta.salon_id and c.clienta_id = notas_clienta.clienta_id and c.origen = 'app'));
create policy notas_clienta_activa_crear on public.notas_clienta as restrictive for insert to authenticated with check ((select public.cuenta_activa()));
create policy notas_clienta_activa_cambiar on public.notas_clienta as restrictive for update to authenticated using ((select public.cuenta_activa()));

-- 3 · Reportar una cita: la clienta, la dueña del negocio o la estilista que la atiende
create function public.puede_reportar_cita(p_cita bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.citas c where c.id = p_cita and (
    c.clienta_id = auth.uid()
    or exists (select 1 from public.salones s where s.id = c.salon_id and s.owner_id = auth.uid())
    or exists (select 1 from public.vinculos_pro v where v.salon_id = c.salon_id and v.usuario_id = auth.uid()
                and (v.equipo_id = c.profesional_id or exists (select 1 from public.cita_tareas t where t.cita_id = c.id and t.equipo_id = v.equipo_id)))))
$$;
revoke execute on function public.puede_reportar_cita(bigint) from public, anon;
grant execute on function public.puede_reportar_cita(bigint) to authenticated;
drop policy "reportes_crear_propios" on public.reportes;
create policy "reportes_crear_propios" on public.reportes for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'recibido' and (cita_id is null or public.puede_reportar_cita(cita_id)));

-- 4 · La administración ve de qué clienta se trata
create or replace function public.admin_reportes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.creado desc), '[]'::jsonb) from (
    select r.id, r.tipo, r.detalle, r.estado, r.created_at as creado, r.cita_id, r.usuario_id, u.email as correo, u.name as nombre, c.salon_id, s.nombre as negocio,
           case when c.clienta_id is distinct from r.usuario_id and c.origen = 'app' then k.name end as clienta, case when c.clienta_id is distinct from r.usuario_id and c.origen = 'app' then k.email end as clienta_correo
      from public.reportes r join auth."user" u on u.id = r.usuario_id
      left join public.citas c on c.id = r.cita_id left join public.salones s on s.id = c.salon_id left join auth."user" k on k.id = c.clienta_id
     order by r.created_at desc limit 300) x);
end $$;

-- 5 · Seguimiento: de las clientas solo cuentan los hechos, sin notas ni promedios
create or replace function public.admin_seguimiento() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return jsonb_build_object(
    'negocios', (select coalesce(jsonb_agg(to_jsonb(x) order by x.orden, x.promedio), '[]'::jsonb) from (
      select n.*, case when n.resenas >= 5 and n.promedio < 3.5 then 'revision' when (n.resenas >= 5 and n.promedio < 4) or n.bajas >= 3 then 'plan' else 'atencion' end as nivel,
             case when n.resenas >= 5 and n.promedio < 3.5 then 0 when (n.resenas >= 5 and n.promedio < 4) or n.bajas >= 3 then 1 else 2 end as orden
        from (select s.id, s.nombre, s.tipo, count(r.id) as resenas, round(avg(r.estrellas), 1) as promedio,
                     count(*) filter (where r.estrellas <= 2) as bajas, count(*) filter (where r.estrellas <= 2 and r.respuesta_salon is null) as sin_responder, max(r.created_at) as ultima
                from public.salones s join public.resenas r on r.salon_id = s.id and r.visible and r.created_at > now() - interval '90 days'
               group by s.id) n
       where n.bajas > 0 or (n.resenas >= 5 and n.promedio < 4.5)) x),
    'clientas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.no_llego desc, x.canceladas desc), '[]'::jsonb) from (
      select u.id, u.name as nombre, u.email as correo, a.no_llego, a.canceladas, case when a.no_llego >= 3 then 'revision' else 'atencion' end as nivel
        from (select clienta_id, count(*) filter (where estado = 'no_show') as no_llego, count(*) filter (where estado = 'cancelada' and cancelada_por is distinct from 'negocio') as canceladas
                from public.citas where origen = 'app' and inicio > now() - interval '180 days' group by clienta_id) a join auth."user" u on u.id = a.clienta_id
       where a.no_llego >= 2) x));
end $$;
