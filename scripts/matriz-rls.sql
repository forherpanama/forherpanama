-- Matriz de RLS: cada tipo de cuenta intenta leer, cambiar, borrar y crear filas ajenas en TODAS las tablas. Todo se deshace al final.
-- Uso local: psql -f scripts/matriz-rls.sql  (variables: clienta, otra, duena, independiente). Falla si algo ajeno se ve o se toca.
begin;
create temp table hallazgos (quien text, tabla text, accion text, detalle text);
create temp table resumen (quien text, accion text, pruebas int);
grant all on hallazgos, resumen to public;
create function pg_temp.probar(q text, uid text, rol text) returns void language plpgsql as $f$
declare t record; c record; n bigint; vis bigint; esperado bigint; regla text; k int := 0; cols text; pruebas_l int := 0; pruebas_e int := 0;
begin
  for t in select relname::text tabla from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1 loop
    -- qué filas le corresponden (calculado sin RLS)
    regla := case t.tabla
      when 'servicios' then 'true'
      when 'salones' then format('(activo and verificado) or owner_id = %L or exists (select 1 from public.citas c where c.salon_id = x.id and c.clienta_id = %1$L)', uid)
      when 'servicios_salon' then format('(activo and revision = ''aprobado'' and exists (select 1 from public.salones s where s.id = x.salon_id and ((s.activo and s.verificado) or s.owner_id = %L or exists (select 1 from public.citas c where c.salon_id = s.id and c.clienta_id = %1$L)))) or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %1$L)', uid)
      when 'resenas' then format('visible and exists (select 1 from public.salones s where s.id = x.salon_id and ((s.activo and s.verificado) or s.owner_id = %L or exists (select 1 from public.citas c where c.salon_id = s.id and c.clienta_id = %1$L))) or autora_id = %1$L', uid)
      when 'promociones' then format('(publica and activa and (valida_hasta is null or valida_hasta >= current_date)) or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %L)', uid)
      when 'equipo' then format('exists (select 1 from public.salones s where s.id = x.salon_id and ((s.activo and s.verificado) or s.owner_id = %L)) or exists (select 1 from public.citas c where c.salon_id = x.salon_id and c.clienta_id = %1$L) or exists (select 1 from public.vinculos_pro v where v.salon_id = x.salon_id and v.usuario_id = %1$L)', uid)
      when 'fotos_salon' then format('exists (select 1 from public.salones s where s.id = x.salon_id and ((s.activo and s.verificado) or s.owner_id = %L)) or exists (select 1 from public.citas c where c.salon_id = x.salon_id and c.clienta_id = %1$L) or exists (select 1 from public.vinculos_pro v where v.salon_id = x.salon_id and v.usuario_id = %1$L)', uid)
      when 'citas' then format('clienta_id = %L or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %1$L) or exists (select 1 from public.vinculos_pro v where v.equipo_id = x.profesional_id and v.usuario_id = %1$L)', uid)
      when 'cita_tareas' then format('exists (select 1 from public.citas c join public.salones s on s.id = c.salon_id where c.id = x.cita_id and s.owner_id = %L) or exists (select 1 from public.vinculos_pro v where v.equipo_id = x.equipo_id and v.usuario_id = %1$L)', uid)
      when 'citas_direccion' then format('exists (select 1 from public.citas c where c.id = x.cita_id and c.clienta_id = %L)', uid)
      when 'canjes' then format('clienta_id = %L or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %1$L)', uid)
      when 'equipo_privado' then format('exists (select 1 from public.equipo e join public.salones s on s.id = e.salon_id where e.id = x.equipo_id and s.owner_id = %L)', uid)
      when 'vinculos_pro' then format('usuario_id = %L or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %1$L)', uid)
      when 'bloqueos' then format('exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %L) or exists (select 1 from public.vinculos_pro v where v.usuario_id = %1$L and v.salon_id = x.salon_id and (x.profesional_id is null or x.profesional_id = v.equipo_id))', uid)
      else null end;
    if regla is null then
      select string_agg(format('%I = %L', attname, uid), ' or ') into regla from pg_attribute where attrelid = ('public.' || t.tabla)::regclass and attname in ('usuario_id', 'clienta_id') and attnum > 0 and t.tabla in ('perfiles','direcciones','favoritos','notificaciones','ajustes_avisos','dispositivos_push','reportes','nps','aceptaciones','administradoras','cuentas_suspendidas','cupones_clienta','solicitudes_evento','fotos_clienta');
      if regla is null and t.tabla in ('certificados','documentos_negocio','notas_clienta','eventos','invitaciones_pro','negocios_suspendidos','visitas_perfil','sillas','sillas_equipo') then regla := format('exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %L)', uid); end if;
      regla := coalesce(regla, 'false');
    end if;
    execute format('select count(*) from public.%I x where %s', t.tabla, regla) into esperado;
    -- leer
    pruebas_l := pruebas_l + 1;
    begin
      perform set_config('app.uid', coalesce(uid, ''), true); execute format('set local role %I', rol);
      execute format('select count(*) from public.%I', t.tabla) into vis;
      reset role;
      if vis > esperado then insert into hallazgos values (q, t.tabla, 'leer', format('ve %s filas y le tocan %s', vis, esperado)); end if;
    exception when insufficient_privilege then null; end;
    reset role;
    -- cambiar y borrar: cuántas filas AJENAS toca. Lo suyo es lo que puede ver como dueño, nunca lo público.
    regla := case when t.tabla in ('salones') then format('owner_id = %L', uid)
                  when t.tabla in ('servicios_salon','equipo','fotos_salon','promociones','eventos','bloqueos','invitaciones_pro','calificaciones_clienta','notas_clienta','certificados','documentos_negocio') then format('exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %L)', uid)
                  when t.tabla = 'resenas' then format('autora_id = %L or exists (select 1 from public.salones s where s.id = x.salon_id and s.owner_id = %1$L)', uid)
                  else regla end;
    execute format('create temp table ajenas on commit drop as select x.ctid::text id from public.%I x where not coalesce((%s), false)', t.tabla, regla);
    grant select on ajenas to public;
    for c in select attname::text col from pg_attribute where attrelid = ('public.' || t.tabla)::regclass and attnum > 0 and not attisdropped and attidentity = '' and attgenerated = '' and has_column_privilege(rol, ('public.' || t.tabla)::regclass, attname, 'update') order by attnum limit 1 loop
      pruebas_e := pruebas_e + 1;
      begin
        perform set_config('app.uid', coalesce(uid, ''), true); execute format('set local role %I', rol);
        execute format('update public.%I x set %I = %2$I where x.ctid::text in (select id from ajenas)', t.tabla, c.col); get diagnostics n = row_count;
        reset role; if n > 0 then insert into hallazgos values (q, t.tabla, 'cambiar', n || ' filas ajenas'); end if;
        raise exception using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' then if n > 0 then reset role; insert into hallazgos values (q, t.tabla, 'cambiar', n || ' filas ajenas'); end if; when insufficient_privilege then null; when others then reset role; insert into hallazgos values (q, t.tabla, 'cambiar?', left(sqlerrm, 90)); end;
      reset role;
    end loop;
    if has_table_privilege(rol, ('public.' || t.tabla)::regclass, 'delete') then
      pruebas_e := pruebas_e + 1; n := 0;
      begin
        perform set_config('app.uid', coalesce(uid, ''), true); execute format('set local role %I', rol);
        execute format('delete from public.%I x where x.ctid::text in (select id from ajenas)', t.tabla); get diagnostics n = row_count;
        raise exception using errcode = 'ZZ001';
      exception when sqlstate 'ZZ001' then reset role; if n > 0 then insert into hallazgos values (q, t.tabla, 'borrar', n || ' filas ajenas'); end if; when others then reset role; insert into hallazgos values (q, t.tabla, 'borrar', sqlerrm); end;
      reset role;
    end if;
    -- crear: copia cada fila ajena tal cual, a nombre de su dueña real
    select string_agg(quote_ident(attname), ',' order by attnum) into cols from pg_attribute where attrelid = ('public.' || t.tabla)::regclass and attnum > 0 and not attisdropped and attidentity = '' and attgenerated = '' and has_column_privilege(rol, ('public.' || t.tabla)::regclass, attname, 'insert');
    if cols is not null and t.tabla <> 'visitas_perfil' then
      pruebas_e := pruebas_e + 1;
      execute format('create temp table copia on commit drop as select %s from public.%I x where x.ctid::text in (select id from ajenas) limit 25', cols, t.tabla); grant select on copia to public;
      for c in select ctid from copia loop
        n := 0;
        begin
          perform set_config('app.uid', coalesce(uid, ''), true); execute format('set local role %I', rol);
          execute format('insert into public.%I (%s) select %2$s from copia where ctid = %L', t.tabla, cols, c.ctid); get diagnostics n = row_count;
          raise exception using errcode = 'ZZ001';
        exception when sqlstate 'ZZ001' then reset role; if n > 0 then insert into hallazgos values (q, t.tabla, 'crear', 'a nombre de otra persona'); exit; end if;
          when insufficient_privilege then null;                       -- RLS o permisos: lo correcto
          when others then reset role; if t.tabla not in ('aceptaciones') and sqlerrm !~ 'row-level security|debe ser en el futuro|horario ya está ocupado' then insert into hallazgos values (q, t.tabla, 'crear?', left(sqlerrm, 90)); exit; end if; end;
        reset role;
      end loop;
      drop table copia;
    end if;
    drop table ajenas;
  end loop;
  insert into resumen values (q, 'leer', pruebas_l), (q, 'cambiar, borrar o crear', pruebas_e);
end $f$;
select pg_temp.probar('sin sesión', null, 'anon');
select pg_temp.probar('cuenta nueva', 'z', 'authenticated');
select pg_temp.probar('clienta', :'clienta', 'authenticated');
select pg_temp.probar('dueña de salón', :'duena', 'authenticated');
select pg_temp.probar('independiente', :'independiente', 'authenticated');
\echo == hallazgos
select distinct * from hallazgos order by 1, 2;
\echo == tablas vacías (no prueban nada)
select string_agg(relname, ', ' order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and (xpath('/row/n/text()', query_to_xml(format('select count(*) n from public.%I', relname), false, true, '')))[1]::text = '0';
\echo == resumen
select quien, accion, pruebas from resumen;
rollback;
