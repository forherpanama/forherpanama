-------------------------------------------------------------------------------
-- Salón = la clienta va a su local. Profesional = ella llega a la clienta (25 dic 2026)
--   El domicilio es el espacio de las profesionales independientes: un salón no lo ofrece. Quien tiene salón y además va a
--   domicilio lo hace con su perfil de profesional, aparte.
--   Las citas a domicilio que un salón ya tenía agendadas no se tocan.
-------------------------------------------------------------------------------
alter table public.salones drop constraint profesional_a_domicilio;

create or replace function public.negocio_donde_atiende() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.ofrece_salon := new.tipo = 'salon';
  new.ofrece_domicilio := new.tipo = 'independiente';
  if new.tipo = 'salon' then new.radio_km := 0;
  elsif coalesce(new.radio_km, 0) < 1 then new.radio_km := 10; end if;
  return new;
end $$;

create or replace function public.servicio_donde_se_ofrece() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tipo text;
begin
  select tipo into v_tipo from public.salones where id = new.salon_id;
  new.en_salon := v_tipo = 'salon'; new.a_domicilio := v_tipo = 'independiente';
  return new;
end $$;

update public.salones set ofrece_salon = true where tipo = 'salon' and (ofrece_domicilio or not ofrece_salon or radio_km <> 0);
update public.servicios_salon ss set en_salon = true
  from public.salones s where s.id = ss.salon_id and s.tipo = 'salon' and (ss.a_domicilio or not ss.en_salon);
-- Una promoción «solo a domicilio» de un salón ya no la podría usar nadie: se pausa, no se borra
update public.promociones p set activa = false
  from public.salones s where s.id = p.salon_id and s.tipo = 'salon' and p.solo_domicilio and p.activa;

alter table public.salones add constraint donde_atiende_segun_tipo
  check (ofrece_salon = (tipo = 'salon') and ofrece_domicilio = (tipo = 'independiente'));
