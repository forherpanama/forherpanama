-- Link de pago de Yappy de cada negocio (opcional). Lo crea el negocio en Yappy; For Her solo lo muestra.
-- Igual que el número, solo lo reciben la dueña, su equipo y la clienta con cita aceptada, con contactos_negocio().
-- Solo se aceptan enlaces del dominio de Yappy, para que nadie pueda mandar a una clienta a otra página.
alter table public.salones
  add column yappy_link text
  constraint salones_yappy_link_check check (char_length(yappy_link) <= 320
    and yappy_link ~ '^https://([a-z0-9-]+\.)*yappy\.com\.pa/[A-Za-z0-9._~/?&=%#+-]+$');
grant update (yappy_link) on public.salones to authenticated;

-- Acepta Yappy quien tiene su número o su link
alter table public.salones drop column acepta_yappy;
alter table public.salones add column acepta_yappy boolean
  generated always as (coalesce(trim(yappy), '') <> '' or yappy_link is not null) stored;
grant select (acepta_yappy) on public.salones to anon, authenticated;

drop function public.contactos_negocio();
create function public.contactos_negocio()
returns table (salon_id bigint, telefono text, yappy text, direccion text, lat double precision, lng double precision, yappy_link text)
language sql stable security definer set search_path to '' as $$
  select s.id, s.telefono, s.yappy, s.direccion, s.lat, s.lng, s.yappy_link from public.salones s
   where auth.uid() is not null and (s.owner_id = auth.uid()
      or exists (select 1 from public.vinculos_pro v where v.salon_id = s.id and v.usuario_id = auth.uid())
      or exists (select 1 from public.citas c where c.salon_id = s.id and c.clienta_id = auth.uid()
                  and (c.estado in ('aceptada', 'en_curso') or (c.estado = 'completada' and c.fin > now() - interval '30 days'))))
$$;
comment on function public.contactos_negocio() is 'Teléfono, Yappy, link de Yappy y ubicación exacta: de tus negocios, donde trabajas o donde tienes una cita aceptada.';
revoke execute on function public.contactos_negocio() from public, anon;
grant execute on function public.contactos_negocio() to authenticated;
