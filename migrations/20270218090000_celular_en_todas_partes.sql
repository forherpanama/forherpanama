-------------------------------------------------------------------------------
-- El mismo celular válido de la clienta, ahora también en negocios, equipo y eventos (pedido de Norelis, 1 ene 2027)
--   Salón: celular o fijo de Panamá, de 7 números. Independiente, colaboradora y contacto de un evento: solo celular. Vacío se acepta, como antes.
--   Solo se revisa al cambiarlo: lo ya guardado no se toca ni impide guardar lo demás. Lo mismo que celularMal en src/negocio.js.
--   El evento que nace del pedido de una clienta copia su contacto, que ya se revisó en el pedido.
--   Volver atrás: drop trigger salones_celular on public.salones; drop trigger equipo_celular on public.equipo_privado;
--   drop trigger pedidos_celular on public.solicitudes_evento; drop trigger eventos_celular on public.eventos; drop function public.revisar_celular();
-------------------------------------------------------------------------------
create function public.revisar_celular() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f jsonb := to_jsonb(new); v text := f ->> tg_argv[0];
begin
  if coalesce(trim(v), '') = '' or (tg_op = 'UPDATE' and v is not distinct from to_jsonb(old) ->> tg_argv[0]) or public.celular_valido(v) then return new; end if;
  if tg_table_name = 'salones' and f ->> 'tipo' = 'salon' and regexp_replace(v, '[ ().-]', '', 'g') ~ '^(\+?507)?[2-57-9][0-9]{6}$' then return new; end if;
  if tg_table_name = 'eventos' and f ->> 'solicitud_id' is not null then return new; end if;
  -- El panel guarda la ficha con «insertar o actualizar»: si el número es el que ya tenía, no cambió
  if tg_table_name = 'equipo_privado' and exists (select 1 from public.equipo_privado x where x.equipo_id = (f ->> 'equipo_id')::bigint and x.telefono = v) then return new; end if;
  raise exception 'Celular no válido' using errcode = '23514';
end $$;
revoke execute on function public.revisar_celular() from public, anon, authenticated;
create trigger salones_celular before insert or update of telefono on public.salones for each row execute function public.revisar_celular('telefono');
create trigger equipo_celular before insert or update of telefono on public.equipo_privado for each row execute function public.revisar_celular('telefono');
create trigger pedidos_celular before insert or update of contacto on public.solicitudes_evento for each row execute function public.revisar_celular('contacto');
create trigger eventos_celular before insert or update of contacto on public.eventos for each row execute function public.revisar_celular('contacto');
