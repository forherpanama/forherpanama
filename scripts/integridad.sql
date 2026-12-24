-- Integridad de los datos: cada fila debe dar 0. Solo lee.
select * from (
 select 'cobradas sin método de pago' as revision, count(*) n from public.citas where pagada and metodo_pago is null
 union all select 'pagadas que nunca se confirmaron', count(*) from public.citas where pagada and estado in ('solicitada','rechazada')
 union all select 'total distinto de subtotal menos descuento', count(*) from public.citas where subtotal_centavos is not null and precio_centavos <> subtotal_centavos - descuento_centavos
 union all select 'citas activas que se cruzan (independientes)', count(*) from public.citas a join public.salones z on z.id=a.salon_id and z.tipo<>'salon' join public.citas b on a.salon_id=b.salon_id and a.id<b.id and a.clienta_id<>b.clienta_id and a.inicio<b.fin and b.inicio<a.fin where a.estado in ('solicitada','aceptada','en_curso') and b.estado in ('solicitada','aceptada','en_curso')
 union all select 'estilista con dos servicios a la misma hora', count(*) from public.cita_tareas a join public.cita_tareas b on a.equipo_id=b.equipo_id and (a.cita_id,a.orden)<(b.cita_id,b.orden) and a.inicio<b.fin and b.inicio<a.fin join public.citas c on c.id=a.cita_id join public.citas d on d.id=b.cita_id where c.estado in ('solicitada','aceptada','en_curso') and d.estado in ('solicitada','aceptada','en_curso') and c.created_at>'2026-12-24 20:00Z' and d.created_at>'2026-12-24 20:00Z'
 union all select 'citas de salón sin reparto', count(*) from public.citas c join public.salones s on s.id=c.salon_id and s.tipo='salon' where not exists (select 1 from public.cita_tareas t where t.cita_id=c.id)
 union all select 'estilista asignada de otro salón', count(*) from public.cita_tareas t join public.citas c on c.id=t.cita_id join public.equipo e on e.id=t.equipo_id where e.salon_id<>c.salon_id
 union all select 'reseñas de citas no completadas', count(*) from public.resenas r join public.citas c on c.id=r.cita_id where c.estado<>'completada'
 union all select 'reseñas de otra clienta u otro negocio', count(*) from public.resenas r join public.citas c on c.id=r.cita_id where c.clienta_id<>r.autora_id or c.salon_id<>r.salon_id
 union all select 'domicilio sin dirección', count(*) from public.citas where modalidad='domicilio' and coalesce(trim(direccion_servicio),'')='' and origen='app'
 union all select 'profesional asignada de otro salón', count(*) from public.citas c join public.equipo e on e.id=c.profesional_id where e.salon_id<>c.salon_id
 union all select 'canjes activos de citas canceladas', count(*) from public.canjes k join public.citas c on c.id=k.cita_id where k.estado='aplicado' and c.estado in ('cancelada','rechazada')
 union all select 'eventos con más de un negocio elegido', count(*) from (select solicitud_id from public.eventos where estado in ('confirmada','realizada') and solicitud_id is not null group by 1 having count(*)>1) e
 union all select 'eventos elegidos sin negocio confirmado', count(*) from public.solicitudes_evento s where s.estado='elegida' and not exists (select 1 from public.eventos e where e.solicitud_id=s.id and e.estado in ('confirmada','realizada'))
 union all select 'tablas sin protección por fila', count(*) from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity
 union all select 'citas futuras con un servicio que el negocio no ofrece', count(*) from public.citas c where c.origen='app' and c.estado in ('solicitada','aceptada') and c.inicio>now() and exists (select 1 from unnest(c.servicios) k where not exists (select 1 from public.servicios_salon x where x.salon_id=c.salon_id and x.servicio_clave=k and case when c.modalidad='domicilio' then x.a_domicilio else x.en_salon end))
) x order by n desc, revision;
