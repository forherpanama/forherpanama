-------------------------------------------------------------------------------
-- Profesional = siempre a domicilio (25 dic 2026)
--   Quien trabaja por su cuenta va a donde la clienta. Si tiene un local, lo registra aparte como salón: con dirección
--   pública, su propia revisión y su propio contrato. Una misma cuenta puede tener las dos cosas.
--   La regla vive aquí para que valga en todas las apps, también en una versión vieja que alguien tenga abierta.
-------------------------------------------------------------------------------
create function public.negocio_donde_atiende() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.tipo = 'independiente' then
    new.ofrece_domicilio := true; new.ofrece_salon := false;
    if coalesce(new.radio_km, 0) < 1 then new.radio_km := 10; end if;
  end if;
  return new;
end $$;
revoke all on function public.negocio_donde_atiende() from public, anon, authenticated;
create trigger salones_b_donde before insert or update on public.salones for each row execute function public.negocio_donde_atiende();

create function public.servicio_donde_se_ofrece() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.salones s where s.id = new.salon_id and s.tipo = 'independiente') then
    new.a_domicilio := true; new.en_salon := false;
  end if;
  return new;
end $$;
revoke all on function public.servicio_donde_se_ofrece() from public, anon, authenticated;
create trigger servicios_salon_a_donde before insert or update on public.servicios_salon for each row execute function public.servicio_donde_se_ofrece();

-- Las que ya estaban registradas. Las citas que ya tienen no se tocan
update public.salones set ofrece_domicilio = true, ofrece_salon = false
 where tipo = 'independiente' and (ofrece_salon or not ofrece_domicilio or coalesce(radio_km, 0) < 1);
update public.servicios_salon ss set a_domicilio = true, en_salon = false
  from public.salones s where s.id = ss.salon_id and s.tipo = 'independiente' and (ss.en_salon or not ss.a_domicilio);

alter table public.salones add constraint profesional_a_domicilio check (tipo <> 'independiente' or (ofrece_domicilio and not ofrece_salon));
