-------------------------------------------------------------------------------
-- La profesional ve si va a la casa o a la oficina de la clienta (pedido de Norelis, 1 ene 2027)
--   Solo el nombre del lugar, «Casa» u «Oficina», y solo si la dirección de la cita es una de las guardadas por la clienta.
--   Mismas reglas que celular_de_cita: la dueña del negocio, con la cita aceptada o en curso. La lista de direcciones sigue cerrada.
--   Volver atrás: drop function public.lugar_de_cita(bigint);
-------------------------------------------------------------------------------
create function public.lugar_de_cita(p_cita bigint) returns text
language sql stable security definer set search_path = '' as $$
  select d.etiqueta
    from public.citas c
    join public.salones s on s.id = c.salon_id
    join public.direcciones d on d.usuario_id = c.clienta_id
   where c.id = p_cita and c.origen = 'app' and c.modalidad = 'domicilio' and c.estado in ('aceptada', 'en_curso')
     and s.owner_id = (select auth.uid()) and d.etiqueta in ('Casa', 'Oficina')
     and left(concat_ws(' · ', nullif(trim(d.direccion), ''), nullif(trim(d.detalle), ''), nullif(trim(d.indicaciones), '')), 300) = c.direccion_servicio
   order by d.id limit 1
$$;
comment on function public.lugar_de_cita(bigint) is 'Casa u Oficina, si la dirección de la cita es una guardada por la clienta. Solo para la dueña del negocio y mientras la cita está aceptada o en curso';
revoke execute on function public.lugar_de_cita(bigint) from public, anon;
grant execute on function public.lugar_de_cita(bigint) to authenticated;
