-- Ciclo de documentos: entregar, devolver, aprobar, activar y vencer, con los intentos sin permiso. Todo se deshace al final.
-- Uso SOLO local, en una base con migrations/ y auth.uid() leído de app.uid (como matriz-rls.sql): psql -f scripts/prueba-documentos.sql
\set ON_ERROR_STOP 1
begin;
insert into auth."user"(id,email,name) values ('s1','s1@example.com','S'),('p1','p1@example.com','P'),('x1','x@example.com','X'),('ad','ad@example.com','A');
insert into public.administradoras(usuario_id,dos_pasos_en) values('ad',now());
update public.ajustes_plataforma set valor=false where clave='admin_dos_pasos';   -- aquí no hay sesión que escriba el código (ver prueba-admin-codigo.mjs)
create function pg_temp.como(u text) returns void language sql as $$ select set_config('app.uid',u,true) $$;
-- espera(sql, patrón): debe fallar con ese mensaje
create function pg_temp.falla(q text, pat text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm ~* pat then raise notice 'ok falla: %', sqlerrm; return; else raise exception 'mensaje inesperado: % en %', sqlerrm, q; end if; end;
  raise exception 'NO FALLÓ: %', q; end $$;
grant usage on schema public to authenticated;
set role authenticated;
select pg_temp.como('s1');
select public.crear_negocio('{"tipo":"salon","nombre":"Salon Uno","direccion":"Calle 1","lat":8.98,"lng":-79.5,"zona_texto":"Bella Vista","servicios":[{"clave":"corte","precio_centavos":1500,"duracion_min":45}]}') as s \gset
select pg_temp.como('p1');
select public.crear_negocio('{"tipo":"independiente","nombre":"Pro Uno","ofrece_domicilio":true,"radio_km":10,"lat":8.98,"lng":-79.5,"zona_texto":"Bella Vista","servicios":[{"clave":"manicura","precio_centavos":1500,"duracion_min":45}]}') as p \gset
\set jpg '''data:image/jpeg;base64,/9j/4AAQSkZJRg=='''
select pg_temp.falla(format('select public.entregar_documento(%s,''ruc'',''data:image/jpeg;base64,/9j/4AAQ'')', :s),'no es tuyo');
select pg_temp.falla(format('select public.entregar_documento(%s,''aviso_operacion'',''data:image/jpeg;base64,/9j/4AAQ'')', :p),'Elige');
select pg_temp.falla(format('select public.entregar_documento(%s,''identidad'',''data:image/jpeg;base64,AAAA'')', :p),'válido');
select public.entregar_documento(:p,'identidad',:jpg);
select public.entregar_documento(:p,'ruc_aviso',:jpg);
select pg_temp.falla('select archivo from public.documentos_negocio','permission denied');
select pg_temp.falla(format('insert into public.documentos_negocio(salon_id,tipo) values(%s,''poliza'')',:p),'permission denied');
select pg_temp.falla('update public.documentos_negocio set estado=''aprobado''','permission denied');
select pg_temp.falla('delete from public.documentos_negocio','permission denied');
select pg_temp.falla(format('select public.admin_documento(%s,''identidad'')',:p),'');
select pg_temp.falla('select public.documentos_faltantes(1)','permission denied');
select pg_temp.falla('select public.vencer_documentos()','permission denied');
select 1/(count(*)=2)::int as ve_los_suyos from public.documentos_negocio;
select pg_temp.como('x1'); select 1/(count(*)=0)::int as ajena_no_ve from public.documentos_negocio;
select pg_temp.falla(format('select public.revisar_documento(%s,''identidad'',now(),true)',:p),'');
select pg_temp.como('s1'); select public.entregar_documento(:s,t,:jpg) from unnest(array['aviso_operacion','ruc','identidad']) t;
-- administración
select pg_temp.como('ad');
select pg_temp.falla(format('select public.admin_accion(''reactivar_negocio'',''%s'')',:s),'Faltan documentos');
select jsonb_array_length(public.admin_documentos()) as en_lista;
select public.admin_documento(:s,'identidad')->>'subido_en' as v \gset
select pg_temp.falla(format('select public.revisar_documento(%s,''identidad'',%L,false)',:s,:'v'),'Explica');
select public.revisar_documento(:s,'identidad',:'v',false,'No se lee');
select pg_temp.como('s1'); select public.entregar_documento(:s,'identidad',:jpg);
select pg_temp.como('ad'); select pg_temp.falla(format('select public.revisar_documento(%s,''identidad'',%L,true)',:s,:'v'),'cambió');
select public.revisar_documento(salon_id,tipo,subido_en,true) from public.documentos_negocio;
select public.admin_accion('reactivar_negocio',:'s');
select pg_temp.falla(format('select public.admin_accion(''reactivar_negocio'',''%s'')',:p),'certificado');
select pg_temp.como('p1'); insert into public.certificados(salon_id,servicio_clave,nombre,archivo) values(:p,'manicura','c',:jpg);
select pg_temp.falla(format('select public.entregar_documento(%s,''identidad'',''data:image/jpeg;base64,/9j/4AAQ'')', :p),'ya está aprobado');
select pg_temp.como('ad'); select public.revisar_servicio(:p,'manicura',true);
select 1/(not verificado)::int as certificado_no_activa from public.salones where id=:p;
select public.admin_accion('reactivar_negocio',:'p');
-- suspender y reactivar a una activa no vuelve a pedir documentos
select public.admin_accion('suspender_negocio',:'p','{"motivo":"prueba larga"}'), public.admin_accion('reactivar_negocio',:'p');
reset role;
select nombre,alta,verificado from public.salones where id in(:s,:p);
select tipo,datos from public.notificaciones where usuario_id in('s1','p1');
select accion,objeto,detalle from public.admin_actividad order by id;
update public.documentos_negocio set revisado_en=now()-interval '91 days' where salon_id=:s;
set role service_role; select public.vencer_documentos() as borradas; reset role;
select 1/(cardinality(public.documentos_faltantes(:s))=0)::int as constancia_queda;
delete from auth."user" where id='s1'; select 1/(count(*)=0)::int as se_van_con_la_cuenta from public.documentos_negocio where salon_id=:s;
-- activo de antes: sigue activo, y aparece en la lista
insert into public.salones(nombre,tipo,lat,lng,ofrece_salon,verificado,activo,es_demo,owner_id) values('Viejo','salon',8.9,-79.5,true,true,true,false,'x1');
select pg_temp.como('ad'); select x->>'nombre' n, x->>'alta' alta, x->'faltan' faltan from jsonb_array_elements(public.admin_documentos()) x;
rollback;
