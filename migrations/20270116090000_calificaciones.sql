-- Calificación en los dos sentidos, de 1 a 5 estrellas, y seguimiento de las bajas para la administración.
-- La plataforma señala; ninguna cuenta se suspende sin que una persona lo decida.

-------------------------------------------------------------------------------
-- 1 · La clienta también se califica con estrellas (sin calificar = no hay fila)
-------------------------------------------------------------------------------
alter table public.calificaciones_clienta add column estrellas smallint check (estrellas between 1 and 5);
update public.calificaciones_clienta set estrellas = case nivel when 'excelente' then 5 when 'normal' then 3 else 1 end;
create function public.calificacion_en_estrellas() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.estrellas is null then
    new.estrellas := case new.nivel when 'excelente' then 5 when 'normal' then 3 when 'dificil' then 1 end;
  else
    new.nivel := case when new.estrellas >= 4 then 'excelente' when new.estrellas = 3 then 'normal' else 'dificil' end;
  end if;
  new.nota := left(trim(coalesce(new.nota, '')), 500);
  return new;
end $$;
revoke execute on function public.calificacion_en_estrellas() from public, anon, authenticated;
create trigger calificaciones_estrellas before insert or update on public.calificaciones_clienta for each row execute function public.calificacion_en_estrellas();
alter table public.calificaciones_clienta alter column estrellas set not null;
comment on column public.calificaciones_clienta.estrellas is 'De 1 a 5. La clienta no la ve en la app; puede pedirla.';

-------------------------------------------------------------------------------
-- 2 · «Quiero que For Her lo revise»: el reporte queda ligado a la cita, venga de quien venga
-------------------------------------------------------------------------------
alter table public.reportes drop constraint reportes_tipo_check;
alter table public.reportes add constraint reportes_tipo_check check (tipo in ('cita','salon','clienta','resena','pago','app','seguridad','borrar_cuenta','otro'));
drop policy "reportes_crear_propios" on public.reportes;
create policy "reportes_crear_propios" on public.reportes for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'recibido'
              and (cita_id is null
                or exists (select 1 from public.citas c where c.id = cita_id and c.clienta_id = (select auth.uid()))
                or exists (select 1 from public.citas c join public.salones s on s.id = c.salon_id where c.id = cita_id and s.owner_id = (select auth.uid()))));

-------------------------------------------------------------------------------
-- 3 · Seguimiento: a quién conviene escribirle, con los datos que lo explican
--     Negocios: últimos 90 días, con 5 reseñas o más. Clientas: bajas de negocios distintos y ausencias en 180 días.
-------------------------------------------------------------------------------
create function public.admin_seguimiento() returns jsonb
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
    'clientas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.orden, x.bajas desc), '[]'::jsonb) from (
      select c.*, case when c.negocios >= 3 or c.no_llego >= 3 then 'revision' when c.negocios = 2 or c.no_llego = 2 then 'plan' else 'atencion' end as nivel,
             case when c.negocios >= 3 or c.no_llego >= 3 then 0 when c.negocios = 2 or c.no_llego = 2 then 1 else 2 end as orden
        from (select u.id, u.name as nombre, u.email as correo, coalesce(k.calificaciones, 0) as calificaciones, k.promedio, coalesce(k.bajas, 0) as bajas, coalesce(k.negocios, 0) as negocios, coalesce(a.n, 0) as no_llego
                from auth."user" u
                left join (select clienta_id, count(*) as calificaciones, round(avg(estrellas), 1) as promedio, count(*) filter (where estrellas <= 2) as bajas,
                                  count(distinct salon_id) filter (where estrellas <= 2) as negocios
                             from public.calificaciones_clienta where created_at > now() - interval '180 days' group by clienta_id) k on k.clienta_id = u.id
                left join (select clienta_id, count(*) as n from public.citas where estado = 'no_show' and origen = 'app' and inicio > now() - interval '180 days' group by clienta_id) a on a.clienta_id = u.id
               where coalesce(k.bajas, 0) > 0 or coalesce(a.n, 0) > 1) c) x));
end $$;
revoke execute on function public.admin_seguimiento() from public, anon;
grant execute on function public.admin_seguimiento() to authenticated;
