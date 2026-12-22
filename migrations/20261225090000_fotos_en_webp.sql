-- Las fotos que suben salones y profesionales se guardan solo en WebP (la app las convierte en el dispositivo).
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.fotos_salon'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%data:image%'
  loop execute format('alter table public.fotos_salon drop constraint %I', c); end loop;
end $$;

alter table public.fotos_salon add constraint fotos_salon_formato check (
  archivo ~ '^/fotos/[a-z0-9-]+\.(webp|svg)$'
  or (archivo ~ '^data:image/webp;base64,[A-Za-z0-9+/=]+$'
      and char_length(archivo) <= case when uso = 'perfil' then 90000 else 450000 end));
