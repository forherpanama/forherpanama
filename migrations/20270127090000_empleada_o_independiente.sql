-------------------------------------------------------------------------------
-- Una cuenta es de empleada o de independiente (decisión de Norelis, 27 dic 2026)
--   Quien está en el equipo de un salón ajeno usa esa cuenta solo para la agenda de ese salón.
--   Quien tiene negocio propio (perfil a domicilio, salón o los dos) no se suma con esa cuenta al equipo de otro salón.
--   La dueña sí puede vincularse al equipo de su propio salón.
--   Las cuentas que ya tenían las dos cosas no se tocan: administración las ve en Cuentas y decide caso por caso.
-------------------------------------------------------------------------------
create function public.vinculo_sin_negocio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Vincularse y registrar un negocio a la vez, desde dos teléfonos: se revisan uno después del otro
  perform pg_advisory_xact_lock(7703, hashtext(new.usuario_id));
  if exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = new.usuario_id) then return new; end if;
  if exists (select 1 from public.salones s where s.owner_id = new.usuario_id) then
    raise exception 'Esta cuenta ya tiene un negocio propio: no puede quedar vinculada al equipo de otro salón' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.vinculo_sin_negocio() from public, anon, authenticated;
create trigger vinculo_a_sin_negocio before insert or update of usuario_id, salon_id on public.vinculos_pro
  for each row execute function public.vinculo_sin_negocio();

create function public.negocio_sin_vinculo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.owner_id is null or (tg_op = 'UPDATE' and new.owner_id is not distinct from old.owner_id) then return new; end if;
  perform pg_advisory_xact_lock(7703, hashtext(new.owner_id));
  if exists (select 1 from public.vinculos_pro v join public.salones s on s.id = v.salon_id
              where v.usuario_id = new.owner_id and v.salon_id <> new.id and s.owner_id is distinct from new.owner_id) then
    raise exception 'Esta cuenta es del equipo de un salón: no puede tener también un negocio propio' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.negocio_sin_vinculo() from public, anon, authenticated;
create trigger salones_a_sin_vinculo before insert or update of owner_id on public.salones
  for each row execute function public.negocio_sin_vinculo();

-- Administración: en qué salones ajenos trabaja cada cuenta. Con negocio propio además, es una cuenta anterior a esta regla
create or replace function public.admin_cuentas() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_administradora();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.creada desc), '[]'::jsonb) from (
    select u.id, u.name as nombre, u.email as correo, u."emailVerified" as verificado, u."createdAt" as creada,
           case when exists (select 1 from public.administradoras a where a.usuario_id = u.id) then 'administracion'
                when exists (select 1 from public.salones s where s.owner_id = u.id and s.tipo = 'salon') then 'salon'
                when exists (select 1 from public.salones s where s.owner_id = u.id) then 'independiente'
                when exists (select 1 from public.vinculos_pro v where v.usuario_id = u.id) then 'estilista'
                else 'clienta' end as tipo,
           (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre)), '[]'::jsonb) from public.salones s where s.owner_id = u.id) as negocios,
           (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nombre', s.nombre)), '[]'::jsonb) from public.vinculos_pro v join public.salones s on s.id = v.salon_id
             where v.usuario_id = u.id and s.owner_id is distinct from u.id) as equipos,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app') as citas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'completada') as atendidas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'cancelada' and c.cancelada_por is distinct from 'negocio') as canceladas,
           (select count(*) from public.citas c where c.clienta_id = u.id and c.origen = 'app' and c.estado = 'no_show') as no_llego,
           (select k.motivo from public.cuentas_suspendidas k where k.usuario_id = u.id) as suspension
      from auth."user" u order by u."createdAt" desc limit 2000) x);
end $$;
