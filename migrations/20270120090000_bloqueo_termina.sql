-- Al terminar un bloqueo, la independiente que quedó «Ocupada» vuelve a «Disponible» si hoy no tiene más citas. (25 dic 2026)
-- Solo cuenta el bloqueo que terminó después de que se puso ocupada: si ella elige «Seguir ocupada», no se cambia.
create function public.bloqueos_terminados() returns int
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  update public.salones s set activo = true
   where s.tipo = 'independiente' and s.verificado and not s.activo
     and exists (select 1 from public.ocupadas k join public.bloqueos b on b.salon_id = k.salon_id
                  where k.salon_id = s.id and b.profesional_id is null and b.fin > k.desde and b.fin <= now() and b.fin > now() - interval '24 hours')
     and not exists (select 1 from public.bloqueos b where b.salon_id = s.id and b.inicio <= now() and b.fin > now())
     and not exists (select 1 from public.citas c where c.salon_id = s.id
           and (c.estado = 'en_curso' and c.inicio > now() - interval '18 hours'
             or c.estado = 'aceptada' and c.inicio > now() - interval '2 hours' and (c.inicio at time zone 'America/Panama')::date = (now() at time zone 'America/Panama')::date));
  get diagnostics v = row_count;
  return v;
end $$;
revoke all on function public.bloqueos_terminados() from public, anon, authenticated;
grant execute on function public.bloqueos_terminados() to service_role;
