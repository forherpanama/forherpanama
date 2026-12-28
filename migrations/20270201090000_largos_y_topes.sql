-------------------------------------------------------------------------------
-- Largos y topes (28 dic 2026)
--   Cada texto que se escribe desde las apps tiene un largo máximo, mayor que el de su casilla en pantalla.
--   Cada lista tiene un número máximo de filas por cuenta o por negocio.
--   «not valid»: no revisa lo ya guardado; vale para lo que se guarde o cambie desde ahora. No borra nada.
--   Volver atrás: alter table … drop constraint <tabla>_largos; drop trigger tope_filas on …; y la versión anterior de
--   tope_de_solicitudes, en 20270106090000_blindaje.sql.
-------------------------------------------------------------------------------
alter table public.aceptaciones add constraint aceptaciones_largos check (char_length(version) <= 20) not valid;
alter table public.bloqueos add constraint bloqueos_largos check (char_length(motivo) <= 300) not valid;
alter table public.citas add constraint citas_largos check (
  char_length(clienta_nombre) <= 120 and char_length(codigo_promocion) <= 40 and char_length(direccion_servicio) <= 500
  and char_length(nota) <= 1000 and octet_length(servicios::text) <= 1000) not valid;
alter table public.equipo add constraint equipo_largos check (
  char_length(nombre) <= 100 and char_length(especialidad) <= 200 and char_length(descanso) <= 100
  and octet_length(especialidades::text) <= 4000 and octet_length(horario::text) <= 4000) not valid;
alter table public.eventos add constraint eventos_largos check (
  char_length(titulo) <= 120 and char_length(zona) <= 120 and char_length(direccion) <= 300 and char_length(contacto) <= 60
  and char_length(contacto_nombre) <= 120 and char_length(idioma) <= 10 and char_length(notas) <= 1000 and char_length(nota_clienta) <= 1000
  and octet_length(cronograma::text) <= 20000 and octet_length(detalle::text) <= 20000 and octet_length(grupos::text) <= 20000) not valid;
alter table public.fotos_salon add constraint fotos_salon_largos check (octet_length(archivo) <= 450000) not valid;
alter table public.notas_clienta add constraint notas_clienta_largos check (char_length(nota) <= 400) not valid;
alter table public.nps add constraint nps_largos check (char_length(motivo) <= 1000) not valid;
alter table public.perfiles add constraint perfiles_largos check (octet_length(avisos::text) <= 2000) not valid;
alter table public.promociones add constraint promociones_largos check (
  char_length(titulo) <= 120 and char_length(descripcion) <= 500 and char_length(para_nombre) <= 120
  and octet_length(servicios::text) <= 4000 and cardinality(dias_semana) <= 7) not valid;
alter table public.resenas add constraint resenas_largos check (
  char_length(autora_nombre) <= 120 and char_length(comentario) <= 1000 and char_length(respuesta_salon) <= 1000
  and octet_length(etiquetas::text) <= 1000) not valid;
alter table public.salones add constraint salones_largos check (
  char_length(nombre) <= 120 and char_length(nombre_profesional) <= 80 and char_length(descripcion) <= 800 and char_length(direccion) <= 300
  and char_length(zona_texto) <= 160 and char_length(telefono) <= 40 and char_length(yappy) <= 80 and char_length(color) <= 40) not valid;
alter table public.servicios_salon add constraint servicios_salon_largos check (
  char_length(descripcion) <= 400 and cardinality(profesionales) <= 150) not valid;
alter table public.solicitudes_evento add constraint solicitudes_evento_largos check (octet_length(grupos::text) <= 20000) not valid;

-- Tope de filas. Argumentos: columna de la cuenta o del negocio, máximo y, si el tope es por día, la columna de la fecha.
create function public.tope_de_filas() returns trigger
language plpgsql set search_path = '' as $$
declare v_de text := to_jsonb(new) ->> tg_argv[0]; v_van bigint;
begin
  if auth.uid() is null or v_de is null then return new; end if;   -- procesos internos
  perform pg_advisory_xact_lock(hashtext('filas:' || tg_table_name || ':' || v_de));
  execute format('select count(*) from public.%I where %I::text = $1', tg_table_name, tg_argv[0])
    || case when tg_nargs > 2 then format(' and %I > now() - interval ''1 day''', tg_argv[2]) else '' end into v_van using v_de;
  if v_van >= tg_argv[1]::int then
    raise exception 'Llegaste al máximo permitido. Borra lo que no uses o escríbenos a info@forherpanama.com.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.tope_de_filas() from public, anon, authenticated;
create trigger tope_filas before insert on public.aceptaciones       for each row execute function public.tope_de_filas('usuario_id', '300');
create trigger tope_filas before insert on public.direcciones        for each row execute function public.tope_de_filas('usuario_id', '30');
create trigger tope_filas before insert on public.bloqueos           for each row execute function public.tope_de_filas('salon_id', '5000');
create trigger tope_filas before insert on public.equipo             for each row execute function public.tope_de_filas('salon_id', '150');
create trigger tope_filas before insert on public.eventos            for each row when (new.solicitud_id is null) execute function public.tope_de_filas('salon_id', '1000');
create trigger tope_filas before insert on public.fotos_salon        for each row execute function public.tope_de_filas('salon_id', '10');
create trigger tope_filas before insert on public.invitaciones_pro   for each row execute function public.tope_de_filas('salon_id', '500');
create trigger tope_filas before insert on public.promociones        for each row execute function public.tope_de_filas('salon_id', '500');
create trigger tope_filas before insert on public.solicitudes_evento for each row execute function public.tope_de_filas('clienta_id', '20', 'created_at');

-- Los certificados de un negocio suman 12 MB como máximo
create function public.tope_de_certificados() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('certificados:' || new.salon_id));
  if octet_length(new.archivo) + coalesce((select sum(octet_length(c.archivo)) from public.certificados c where c.salon_id = new.salon_id and c.servicio_clave <> new.servicio_clave), 0) > 12000000 then
    raise exception 'Tus certificados pesan demasiado en total. Sube archivos más livianos o borra alguno.' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.tope_de_certificados() from public, anon, authenticated;
create trigger tope_peso before insert on public.certificados for each row execute function public.tope_de_certificados();

-- Citas y reportes: la fecha de creación la pone la base, y las citas que anota el negocio también tienen tope por día
create or replace function public.tope_de_solicitudes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare yo text := auth.uid();
begin
  if yo is null then return new; end if;   -- procesos internos
  new.created_at := now();
  perform pg_advisory_xact_lock(hashtext('tope:' || tg_table_name || ':' || yo));
  if tg_table_name = 'citas' then
    if new.clienta_id is distinct from yo then   -- cita anotada por el negocio
      if (select count(*) from public.citas where salon_id = new.salon_id and created_at > now() - interval '1 day') >= 300 then
        raise exception 'Ya anotaste muchas citas hoy. Escríbenos a info@forherpanama.com.' using errcode = 'P0001';
      end if;
      return new;
    end if;
    if (select count(*) from public.citas where clienta_id = yo and created_at > now() - interval '1 hour') >= 30
       or (select count(*) from public.citas where clienta_id = yo and estado = 'solicitada' and inicio > now()) >= 15 then
      raise exception 'Tienes muchas solicitudes abiertas. Espera la respuesta de los negocios antes de pedir otra.' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.reportes where usuario_id = yo and created_at > now() - interval '1 day') >= 10 then
    raise exception 'Ya recibimos varios reportes tuyos hoy. Te respondemos pronto.' using errcode = 'P0001';
  end if;
  return new;
end $$;
