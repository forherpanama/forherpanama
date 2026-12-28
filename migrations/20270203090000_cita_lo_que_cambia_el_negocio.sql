-------------------------------------------------------------------------------
-- Lista cerrada de lo que un negocio cambia en una cita (28 dic 2026)
--   Misma función de antes, con dos comprobaciones nuevas para la dueña. No cambia ninguna cita guardada.
--   Volver atrás: crear otra vez public.citas_al_cambiar() sin v_del_negocio ni sus dos comprobaciones.
-------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.citas_al_cambiar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_es_duena boolean;
  v_es_estilista boolean;
  v_del_negocio constant text[] := array['estado', 'profesional_id', 'pagada', 'metodo_pago', 'llego_tarde_min', 'motivo_cancelacion', 'metodo_preferido'];  -- metodo_preferido tiene su aviso propio abajo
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
    select old.clienta_id <> auth.uid() and (public.tengo_tarea(old.id) or exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid()))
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

  -- El negocio solo toca lo que usa para atender: estado, quién atiende, cobro, llegada tarde y motivo.
  -- Lo que completan los otros disparadores (dirección, marcas de pago) corre después y no pasa por aquí.
  if (to_jsonb(new) - v_del_negocio) is distinct from (to_jsonb(old) - v_del_negocio) then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;
  if new.profesional_id is distinct from old.profesional_id and new.profesional_id is not null
     and not exists (select 1 from public.equipo e where e.id = new.profesional_id and e.salon_id = old.salon_id) then
    raise exception 'Elige a alguien de tu equipo' using errcode = '23514';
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
