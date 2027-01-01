-------------------------------------------------------------------------------
-- Una reserva de la app necesita el celular de la clienta y, a domicilio, una dirección que sirva para llegar (1 ene 2027)
--   La app pide lo que falte antes de reservar; aquí vale para cualquier versión o vía. Las citas anotadas por el negocio no cambian.
--   Corre después de citas_al_crear (que dice si la cita viene de la app) y antes de citas_zz_direccion (que deja solo el barrio).
--   Volver atrás: drop function public.citas_datos_completos() cascade; drop function public.datos_de_direccion(text);
-------------------------------------------------------------------------------
-- Igual que direccionClara en src/negocio.js: cuántas palabras dicen algo, sin contar «Panamá», «ciudad» ni artículos
create function public.datos_de_direccion(p text) returns int
language sql immutable set search_path = '' as $$
  select count(*)::int from regexp_split_to_table(translate(lower(coalesce(p, '')), 'áéíóúüñ', 'aeiouun'), '[^a-z0-9]+') x
   where x <> '' and x <> all (array['panama', 'ciudad', 'city', 'cidade', 'provincia', 'distrito', 'republica', 'de', 'del', 'la', 'el', 'las', 'los', 'en', 'y'])
$$;
revoke execute on function public.datos_de_direccion(text) from public, anon, authenticated;

create function public.citas_datos_completos() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.origen <> 'app' then return new; end if;
  if not exists (select 1 from public.perfiles p where p.usuario_id = new.clienta_id
                  and char_length(regexp_replace(p.telefono, '\D', '', 'g')) between 7 and 15) then
    raise exception 'Falta tu celular para reservar' using errcode = '23514';
  end if;
  if new.modalidad = 'domicilio' and public.datos_de_direccion(new.direccion_servicio) < 3 then
    raise exception 'Falta la dirección del servicio' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.citas_datos_completos() from public, anon, authenticated;
create trigger citas_d_datos before insert on public.citas for each row execute function public.citas_datos_completos();
