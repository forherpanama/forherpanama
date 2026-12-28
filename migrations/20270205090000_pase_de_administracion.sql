-------------------------------------------------------------------------------
-- La sesión de administración pide siempre su pase (28 dic 2026)
--   La columna sin_pase queda sin uso.
--   Volver atrás: crear otra vez admin_sesion_abierta() con «(sin_pase or huella = …)».
-------------------------------------------------------------------------------
create or replace function public.admin_sesion_abierta() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_sesiones
                  where usuario_id = (select auth.uid()) and creada_en > now() - interval '12 hours'
                    and huella = encode(sha256(convert_to(nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-pase', 'UTF8')), 'hex'))
$$;
