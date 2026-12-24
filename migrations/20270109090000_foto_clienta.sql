-- Foto de la clienta para su botón de cuenta. Es privada: solo ella la lee, la cambia y la quita. Ni los negocios ni otras clientas la ven.
create table public.fotos_clienta (
  usuario_id text primary key default auth.uid(),
  archivo    text not null check (archivo ~ '^data:image/webp;base64,[A-Za-z0-9+/=]+$' and char_length(archivo) <= 60000),
  updated_at timestamptz not null default now()
);
comment on table public.fotos_clienta is 'Foto que la clienta pone en su cuenta. Solo la ve ella.|sensible';
alter table public.fotos_clienta enable row level security;
revoke all on public.fotos_clienta from anon, authenticated;
grant select, insert, update, delete on public.fotos_clienta to authenticated;
create policy fotos_clienta_propia on public.fotos_clienta for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
-- Una cuenta suspendida ve y quita la suya, pero no sube otra
create policy fotos_clienta_activa_crear on public.fotos_clienta as restrictive for insert to authenticated with check ((select public.cuenta_activa()));
create policy fotos_clienta_activa_cambiar on public.fotos_clienta as restrictive for update to authenticated using ((select public.cuenta_activa()));
