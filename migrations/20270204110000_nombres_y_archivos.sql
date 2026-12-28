-------------------------------------------------------------------------------
-- Nombre de los negocios, códigos de la marca y archivos (28 dic 2026)
--   1. Un negocio aprobado pide a For Her el cambio de nombre; administración lo cambia. El nombre «For Her» queda reservado.
--   2. Los códigos que contienen FORHER son de la plataforma. Los que ya existen no cambian.
--   3. La revisión de archivos reconoce más formas de escribir un programa dentro de un PDF y también cubre la foto de la clienta.
--   Volver atrás: drop function public.nombre_de_negocio() cascade; drop function public.codigo_de_negocio() cascade;
--   drop trigger fotos_clienta_a_revisar on public.fotos_clienta; y crear otra vez archivo_autentico() sin su última condición.
-------------------------------------------------------------------------------
create function public.nombre_de_negocio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and new.nombre is not distinct from old.nombre)
     or exists (select 1 from public.administradoras where usuario_id = auth.uid()) then return new; end if;
  if tg_op = 'UPDATE' and old.verificado then
    raise exception 'Para cambiar el nombre de un negocio aprobado, escríbenos a info@forherpanama.com' using errcode = '42501';
  end if;
  if new.nombre ~* '\mfor[^[:alnum:]]*her\M' then
    raise exception 'El nombre «For Her» está reservado' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.nombre_de_negocio() from public, anon, authenticated;
create trigger salones_c_nombre before insert or update of nombre on public.salones for each row execute function public.nombre_de_negocio();

create function public.codigo_de_negocio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or (tg_op = 'UPDATE' and new.codigo is not distinct from old.codigo) then return new; end if;
  if replace(new.codigo, '-', '') ~ 'FORHER' then
    raise exception 'Los códigos con FORHER están reservados' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.codigo_de_negocio() from public, anon, authenticated;
create trigger promociones_a_codigo before insert or update of codigo on public.promociones for each row execute function public.codigo_de_negocio();

CREATE OR REPLACE FUNCTION public.archivo_autentico(p text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare v_pdf text;
begin
  if p is null or p !~ '^data:' then return true; end if;   -- ruta propia (/fotos/…): la valida la regla de la tabla
  if p ~ '^data:image/webp;base64,' then return substr(p, 24) ~ '^UklGR.{6}XRUJQ'; end if;
  if p ~ '^data:image/jpeg;base64,' then return substr(p, 24) ~ '^/9j/'; end if;
  if p ~ '^data:application/pdf;base64,' then
    if substr(p, 29) !~ '^JVBERi0' then return false; end if;
    -- Un PDF con programas o que abre otros archivos no entra
    v_pdf := encode(decode(substr(p, 29), 'base64'), 'escape');
    return v_pdf !~* '/(JavaScript|JS|Launch|EmbeddedFile|OpenAction\s*<<\s*/S\s*/(JavaScript|Launch))[\s/(<\[]'
      -- Los mismos nombres con letras escritas en código (#61 es «a»)
      and v_pdf !~* '/((J|#4a|#6a)(a|#41|#61)(v|#56|#76)(a|#41|#61)(S|#53|#73)(c|#43|#63)(r|#52|#72)(i|#49|#69)(p|#50|#70)(t|#54|#74)|(J|#4a|#6a)(S|#53|#73)|(L|#4c|#6c)(a|#41|#61)(u|#55|#75)(n|#4e|#6e)(c|#43|#63)(h|#48|#68)|(E|#45|#65)(m|#4d|#6d)(b|#42|#62)(e|#45|#65)(d|#44|#64)(d|#44|#64)(e|#45|#65)(d|#44|#64)(F|#46|#66)(i|#49|#69)(l|#4c|#6c)(e|#45|#65))[\s/(<\[]';
  end if;
  return false;
exception when others then return false;   -- base64 dañado
end $function$;

create trigger fotos_clienta_a_revisar before insert or update of archivo on public.fotos_clienta for each row execute function public.revisar_archivo();
