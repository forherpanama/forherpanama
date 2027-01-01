-------------------------------------------------------------------------------
-- El celular de la clienta tiene que ser de verdad un celular (pedido de Norelis, 1 ene 2027)
--   Panamá: 8 números que empiezan con 6, con o sin 507. Otro país: + y su código, de 9 a 15 números. Igual que celularValido en src/negocio.js.
--   Lo ya guardado no se toca: se revisa al cambiarlo y al reservar.
--   Volver atrás: drop trigger perfiles_celular on public.perfiles; drop function public.perfil_celular(); recrear citas_datos_completos como en
--   20270206090000; drop function public.celular_valido(text);
-------------------------------------------------------------------------------
create function public.celular_valido(p text) returns boolean
language sql immutable set search_path = '' as $$
  select x ~ '^(\+?507)?6[0-9]{7}$' or (x ~ '^\+[1-9][0-9]{8,14}$' and x !~ '^\+507')
    from (select regexp_replace(coalesce(p, ''), '[ ().-]', '', 'g') as x) y
$$;
revoke execute on function public.celular_valido(text) from public, anon, authenticated;

create or replace function public.citas_datos_completos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.origen <> 'app' then return new; end if;
  if not exists (select 1 from public.perfiles p where p.usuario_id = new.clienta_id and public.celular_valido(p.telefono)) then
    raise exception 'Falta tu celular para reservar' using errcode = '23514';
  end if;
  if new.modalidad = 'domicilio' and public.datos_de_direccion(new.direccion_servicio) < 3 then
    raise exception 'Falta la dirección del servicio' using errcode = '23514';
  end if;
  return new;
end $$;

create function public.perfil_celular() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.telefono <> '' and (tg_op = 'INSERT' or new.telefono is distinct from old.telefono) and not public.celular_valido(new.telefono) then
    raise exception 'Celular no válido' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.perfil_celular() from public, anon, authenticated;
create trigger perfiles_celular before insert or update of telefono on public.perfiles for each row execute function public.perfil_celular();
