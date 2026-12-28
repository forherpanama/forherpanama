-- Administración pide un código propio, de una app autenticadora que solo sirve ahí.
-- El servicio de cuentas acepta también un código por correo y no dice cuál se usó: sin este código,
-- quien controlara el correo de una administradora podría cambiar su contraseña y ver los datos de todas.
-- Las dos tablas son solo del servidor: ni la propia administradora las lee.
create table public.admin_codigos (
  usuario_id text primary key references public.administradoras(usuario_id) on delete cascade,
  secreto text not null,
  confirmado_en timestamptz,
  ultimo_paso bigint not null default 0,   -- un mismo código no sirve dos veces
  fallos int not null default 0,
  bloqueado_hasta timestamptz
);
-- Al acertar, el servidor entrega un pase al azar y aquí queda solo su huella. El navegador lo manda en cada consulta.
create table public.admin_sesiones (
  huella text primary key,
  usuario_id text not null references public.administradoras(usuario_id) on delete cascade,
  creada_en timestamptz not null default now(),
  sin_pase boolean not null default false   -- lo marca el servidor si la red de Amazon no entrega el pase a la base: abre por cuenta, no por pestaña
);
create index admin_sesiones_usuario on public.admin_sesiones (usuario_id);
alter table public.admin_codigos enable row level security;
alter table public.admin_sesiones enable row level security;
revoke all on public.admin_codigos, public.admin_sesiones from public, anon, authenticated;
grant select, insert, update, delete on public.admin_codigos to service_role;
grant select, update, delete on public.admin_sesiones to service_role;

-- Quien consulta trae el pase de un código escrito en las últimas 12 horas
create function public.admin_sesion_abierta() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_sesiones
                  where usuario_id = (select auth.uid()) and creada_en > now() - interval '12 hours'
                    and (sin_pase or huella = encode(sha256(convert_to(nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-pase', 'UTF8')), 'hex')))
$$;
revoke all on function public.admin_sesion_abierta() from public, anon;
grant execute on function public.admin_sesion_abierta() to authenticated;

create or replace function public.es_administradora() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.administradoras where usuario_id = auth.uid()
    and (not public.admin_exige_dos_pasos() or (dos_pasos_en is not null and public.admin_sesion_abierta())))
$$;
create or replace function public.exigir_administradora() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_administradora() then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
end $$;

-- Aparta un intento antes de comparar. Tras 5 fallos seguidos se bloquea 15 minutos. Devuelve el secreto, o nada si no hay o está bloqueado.
create function public.admin_codigo_intento(p_usuario text) returns text
language sql security definer set search_path = '' as $$
  update public.admin_codigos
     set fallos = case when fallos >= 5 then 1 else fallos + 1 end,
         bloqueado_hasta = case when fallos + 1 = 5 then now() + interval '15 minutes' end
   where usuario_id = p_usuario and (bloqueado_hasta is null or bloqueado_hasta <= now())
  returning secreto
$$;
-- El código coincidió: se gasta y se abre la administración para ese pase
create function public.admin_codigo_correcto(p_usuario text, p_paso bigint, p_huella text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.admin_codigos set ultimo_paso = p_paso, fallos = 0, bloqueado_hasta = null, confirmado_en = coalesce(confirmado_en, now())
   where usuario_id = p_usuario and ultimo_paso < p_paso;
  if not found then return false; end if;
  delete from public.admin_sesiones where creada_en < now() - interval '12 hours';
  insert into public.admin_sesiones (huella, usuario_id) values (p_huella, p_usuario);
  return true;
end $$;
revoke all on function public.admin_codigo_intento(text), public.admin_codigo_correcto(text, bigint, text) from public, anon, authenticated;
grant execute on function public.admin_codigo_intento(text), public.admin_codigo_correcto(text, bigint, text) to service_role;
