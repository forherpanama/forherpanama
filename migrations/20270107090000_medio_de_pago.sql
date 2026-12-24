-- Medio de pago: la clienta elige cómo prefiere pagar y el negocio decide qué acepta.
-- For Her no cobra ni guarda datos bancarios: aquí solo va la elección.
-- (el entorno administra la transacción de la migración)

alter table public.salones
  add column medios_pago text[] not null default '{efectivo,tarjeta_local}'
  constraint salones_medios_pago_check check (
    medios_pago <@ array['efectivo', 'tarjeta_local', 'transferencia', 'ach_xpress'] and cardinality(medios_pago) <= 4);
-- Yappy no va en la lista: se acepta cuando el negocio tiene su Yappy escrito (acepta_yappy)
grant select (medios_pago) on public.salones to anon, authenticated;
grant update (medios_pago) on public.salones to authenticated;

alter table public.citas
  add column metodo_preferido text
  constraint citas_metodo_preferido_check check (
    metodo_preferido in ('yappy', 'efectivo', 'tarjeta_local', 'transferencia', 'ach_xpress'));
alter table public.citas drop constraint citas_metodo_pago_check;
alter table public.citas add constraint citas_metodo_pago_check check (
  metodo_pago in ('yappy', 'efectivo', 'tarjeta_local', 'transferencia', 'ach_xpress'));

CREATE OR REPLACE FUNCTION public.citas_al_cambiar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_es_duena boolean;
  v_es_estilista boolean;
begin
  if auth.uid() is null and current_setting('forher.mantenimiento', true) = 'si' then return new; end if;
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.servicios is distinct from old.servicios
     or new.precio_centavos is distinct from old.precio_centavos
     or new.subtotal_centavos is distinct from old.subtotal_centavos
     or new.descuento_centavos is distinct from old.descuento_centavos
     or new.promocion_id is distinct from old.promocion_id
     or new.codigo_promocion is distinct from old.codigo_promocion
     or new.origen <> old.origen or new.created_at <> old.created_at then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    select old.clienta_id <> auth.uid() and exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid())
      into v_es_estilista;

    if v_es_estilista then
      -- La estilista solo inicia y termina sus citas; el cobro y lo demás es del salón.
      if (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado')
         or not ((old.estado = 'aceptada' and new.estado = 'en_curso') or
                 (old.estado = 'en_curso' and new.estado = 'completada')) then
        raise exception 'Solo puedes iniciar o terminar tus citas' using errcode = '42501';
      end if;
      return new;
    end if;

    -- La clienta puede decir cómo prefiere pagar, sin tocar nada más, mientras la cita siga viva y sin cobrar
    if new.metodo_preferido is distinct from old.metodo_preferido
       and (to_jsonb(new) - 'metodo_preferido') = (to_jsonb(old) - 'metodo_preferido')
       and old.estado in ('solicitada', 'aceptada', 'en_curso') and not old.pagada then
      return new;
    end if;

    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado') then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  -- La preferencia de pago es de la clienta: el negocio la ve, no la cambia
  if new.metodo_preferido is distinct from old.metodo_preferido then
    raise exception 'La preferencia de pago la elige la clienta' using errcode = '42501';
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $function$;

-- Solo se puede preferir un medio que el negocio acepta
create function public.citas_medio_aceptado() returns trigger
language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if new.metodo_preferido is null then return new; end if;
  if tg_op = 'UPDATE' and new.metodo_preferido is not distinct from old.metodo_preferido then return new; end if;
  if not exists (select 1 from public.salones s where s.id = new.salon_id
                  and (new.metodo_preferido = any (s.medios_pago) or (new.metodo_preferido = 'yappy' and s.acepta_yappy))) then
    raise exception 'Ese negocio no acepta ese medio de pago' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.citas_medio_aceptado() from public, anon, authenticated;
create trigger citas_medio_aceptado before insert or update of metodo_preferido on public.citas
  for each row execute function public.citas_medio_aceptado();
