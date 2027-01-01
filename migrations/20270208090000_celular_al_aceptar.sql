-------------------------------------------------------------------------------
-- El negocio ve el celular de la clienta solo mientras la cita está aceptada o en curso (decisión de Norelis, 1 ene 2027)
--   Lo recibe la dueña del salón o la profesional independiente. Las colaboradoras del equipo no: la cita es del salón.
--   Se pide cita por cita, al abrirla; no hay lista de celulares. La tabla perfiles sigue cerrada a su propia usuaria.
--   Volver atrás: drop function public.celular_de_cita(bigint);
-------------------------------------------------------------------------------
create function public.celular_de_cita(p_cita bigint) returns text
language sql stable security definer set search_path = '' as $$
  select nullif(trim(p.telefono), '')
    from public.citas c
    join public.salones s on s.id = c.salon_id
    join public.perfiles p on p.usuario_id = c.clienta_id
   where c.id = p_cita and c.origen = 'app' and c.estado in ('aceptada', 'en_curso') and s.owner_id = (select auth.uid())
$$;
comment on function public.celular_de_cita(bigint) is 'Celular de la clienta, solo para la dueña del negocio y mientras la cita está aceptada o en curso';
revoke execute on function public.celular_de_cita(bigint) from public, anon;
grant execute on function public.celular_de_cita(bigint) to authenticated;
