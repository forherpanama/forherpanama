-- Una cita solo se crea si el negocio ofrece TODOS sus servicios en la modalidad pedida.
-- Hasta hoy la app trataba como «a domicilio» todo servicio de un negocio que va a domicilio, aunque nadie lo hubiera marcado.
-- Donde el negocio no marcó ninguno, se conserva ese comportamiento; donde sí marcó, se respeta lo que marcó.
update public.servicios_salon ss set a_domicilio = true
  from public.salones s
 where s.id = ss.salon_id and s.ofrece_domicilio
   and not exists (select 1 from public.servicios_salon x where x.salon_id = s.id and x.a_domicilio);
update public.servicios_salon ss set en_salon = true
  from public.salones s
 where s.id = ss.salon_id and s.ofrece_salon
   and not exists (select 1 from public.servicios_salon x where x.salon_id = s.id and x.en_salon);

create or replace function public.citas_servicios_modalidad() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $$
declare v_n int;
begin
  -- La dueña puede anotar en su agenda lo que acuerde por fuera; la clienta, solo lo publicado
  if exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = (select auth.uid())) then return new; end if;
  select count(*) into v_n from public.servicios_salon ss
   where ss.salon_id = new.salon_id and ss.servicio_clave = any (new.servicios)
     and ss.activo and ss.revision = 'aprobado'
     and case when new.modalidad = 'domicilio' then ss.a_domicilio else ss.en_salon end;
  if v_n <> cardinality(new.servicios) then
    raise exception 'El salón no ofrece alguno de esos servicios en esa modalidad' using errcode = '23514';
  end if;
  return new;
end $$;
-- Va después de citas_al_crear, que deja la lista sin repetidos
create trigger citas_b_servicios before insert on public.citas for each row execute function public.citas_servicios_modalidad();
revoke all on function public.citas_servicios_modalidad() from public, anon, authenticated;
