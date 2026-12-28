-------------------------------------------------------------------------------
-- Al crear una reseña, la clienta escribe estrellas, temas, comentario y su nombre; lo demás lo pone la base (28 dic 2026)
--   El nombre es el de su cuenta. Las reseñas ya guardadas no cambian.
--   Volver atrás: drop trigger resenas_a_nueva on public.resenas; grant insert on public.resenas to authenticated;
-------------------------------------------------------------------------------
create function public.resenas_nueva() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;   -- procesos internos
  new.created_at := now();
  new.respuesta_salon := null;
  new.visible := true;
  new.autora_nombre := left(coalesce((select split_part(btrim(u.name), ' ', 1) from auth."user" u where u.id = new.autora_id), ''), 60);
  return new;
end $$;
revoke all on function public.resenas_nueva() from public, anon, authenticated;
create trigger resenas_a_nueva before insert on public.resenas for each row execute function public.resenas_nueva();
revoke insert on public.resenas from authenticated;
grant insert (cita_id, salon_id, estrellas, etiquetas, comentario, autora_nombre) on public.resenas to authenticated;
