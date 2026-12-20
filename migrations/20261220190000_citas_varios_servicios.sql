-- Una cita puede tener uno o varios servicios del mismo salón.
-- El servidor suma precios y duraciones; el navegador no decide el total.

alter table public.citas add column servicios text[] not null default '{}';

-- Citas existentes: su único servicio pasa a la lista.
alter table public.citas disable trigger citas_al_cambiar;
update public.citas set servicios = array[servicio_clave] where cardinality(servicios) = 0;
alter table public.citas enable trigger citas_al_cambiar;

create or replace function public.citas_al_crear() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_lista text[];
  v_precio int;
  v_duracion int;
  v_ofrecidos int;
begin
  -- Lista sin repetidos, en el orden en que la clienta los eligió.
  select coalesce(array_agg(c order by o), '{}') into v_lista
    from (select c, min(o) as o
            from unnest(case when cardinality(new.servicios) > 0 then new.servicios
                             else array[new.servicio_clave] end) with ordinality as x(c, o)
           where c is not null and c <> ''
           group by c) u;
  if cardinality(v_lista) = 0 then
    raise exception 'Elige al menos un servicio' using errcode = '23514';
  end if;
  if cardinality(v_lista) > 6 then
    raise exception 'Máximo 6 servicios por cita' using errcode = '23514';
  end if;

  select count(*), sum(ss.precio_centavos), sum(ss.duracion_min)
    into v_ofrecidos, v_precio, v_duracion
    from public.servicios_salon ss
   where ss.salon_id = new.salon_id and ss.servicio_clave = any (v_lista);
  if v_ofrecidos <> cardinality(v_lista) then
    raise exception 'El salón no ofrece alguno de esos servicios' using errcode = '23514';
  end if;
  if new.inicio < now() then
    raise exception 'La cita debe ser en el futuro' using errcode = '23514';
  end if;

  new.servicios := v_lista;
  new.servicio_clave := v_lista[1];
  new.estado := 'solicitada';
  new.pagada := false;
  new.metodo_pago := null;
  new.precio_centavos := v_precio;
  new.fin := new.inicio + make_interval(mins => v_duracion);
  return new;
end $$;

create or replace function public.citas_al_cambiar() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_es_duena boolean;
begin
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.servicios is distinct from old.servicios
     or new.precio_centavos is distinct from old.precio_centavos then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    -- La clienta: solo cancelar una cita que aún no empieza.
    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or new.pagada <> old.pagada or new.metodo_pago is distinct from old.metodo_pago
       or new.profesional_id is distinct from old.profesional_id then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $$;
