-- Una dueña no puede reservarse a sí misma ni reseñar su propio negocio. (25 dic 2026)
-- Desde la app de clientas toda cita lleva medio de pago; las que el negocio anota a mano en su agenda no lo llevan y siguen igual.
create function public.citas_sin_propia() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.metodo_preferido is not null and exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = (select auth.uid())) then
    raise exception 'Este negocio es tuyo: no puedes reservarte a ti misma' using errcode = '23514';
  end if;
  return new;
end $$;
revoke all on function public.citas_sin_propia() from public, anon, authenticated;
create trigger citas_a_propia before insert on public.citas for each row execute function public.citas_sin_propia();

-- Solo se reseña una cita pedida desde la app, y nunca en un negocio propio
drop policy "resenas_crear_de_cita_completada" on public.resenas;
create policy "resenas_crear_de_cita_completada" on public.resenas for insert to authenticated
  with check (
    autora_id = (select auth.uid())
    and exists (select 1 from public.citas c
                 where c.id = cita_id and c.clienta_id = (select auth.uid()) and c.salon_id = resenas.salon_id
                   and c.estado = 'completada' and c.origen = 'app')
    and not exists (select 1 from public.salones s where s.id = resenas.salon_id and s.owner_id = (select auth.uid()))
  );
