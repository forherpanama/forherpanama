-------------------------------------------------------------------------------
-- Un salón puede tener su WhatsApp y además un teléfono fijo (pedido de Norelis, 1 ene 2027)
--   «telefono» sigue siendo el contacto principal (celular, o fijo si es lo único que hay); «telefono_fijo» es el segundo y es opcional.
--   Se entrega igual que el otro: solo con contactos_negocio(), a la dueña, su equipo y la clienta con cita aceptada.
--   Volver atrás: la app anterior ignora la columna y el dato de más que trae contactos_negocio().
-------------------------------------------------------------------------------
alter table public.salones add column telefono_fijo text
  constraint salones_telefono_fijo check (telefono_fijo is null or (tipo = 'salon' and char_length(telefono_fijo) <= 20
    and regexp_replace(telefono_fijo, '[ ().-]', '', 'g') ~ '^(\+?507)?[2-57-9][0-9]{6}$'));
comment on column public.salones.telefono_fijo is 'Teléfono fijo del salón, además de su WhatsApp. No es público: se lee con contactos_negocio()';
grant update (telefono_fijo) on public.salones to authenticated;

drop function public.contactos_negocio();
create function public.contactos_negocio()
returns table (salon_id bigint, telefono text, telefono_fijo text, yappy text, direccion text, lat double precision, lng double precision, yappy_link text)
language sql stable security definer set search_path to '' as $$
  select s.id, s.telefono, s.telefono_fijo, s.yappy, s.direccion, s.lat, s.lng, s.yappy_link from public.salones s
   where auth.uid() is not null and (s.owner_id = auth.uid()
      or exists (select 1 from public.vinculos_pro v where v.salon_id = s.id and v.usuario_id = auth.uid())
      or exists (select 1 from public.citas c where c.salon_id = s.id and c.clienta_id = auth.uid()
                  and (c.estado in ('aceptada', 'en_curso') or (c.estado = 'completada' and c.fin > now() - interval '30 days'))))
$$;
comment on function public.contactos_negocio() is 'Teléfonos, Yappy, link de Yappy y ubicación exacta: de tus negocios, donde trabajas o donde tienes una cita aceptada.';
revoke execute on function public.contactos_negocio() from public, anon;
grant execute on function public.contactos_negocio() to authenticated;
