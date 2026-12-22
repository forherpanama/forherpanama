-- Cierre del ciclo de la cita: respeta el botón «disponible», guarda cuándo se cobró,
-- registra cada paso y se lo muestra a la administración de For Her sin datos personales de más.

-------------------------------------------------------------------------------
-- 1 · Apagada = no entran solicitudes nuevas, aunque la clienta tenga la pantalla abierta
-------------------------------------------------------------------------------
-- La dueña puede prender y apagar su negocio. «verificado» sigue siendo solo de For Her.
grant update (activo) on public.salones to authenticated;

create function public.citas_disponible() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.salones s
                  where s.id = new.salon_id
                    and ((s.activo and s.verificado) or s.owner_id = auth.uid())) then
    raise exception 'No está recibiendo solicitudes nuevas' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.citas_disponible() from public, anon, authenticated;
create trigger citas_disponible before insert on public.citas
  for each row execute function public.citas_disponible();

-------------------------------------------------------------------------------
-- 2 · La clienta sigue viendo con quién tiene (o tuvo) cita aunque el negocio esté apagado
-------------------------------------------------------------------------------
create function public.tengo_cita_con(p_salon bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.citas where salon_id = p_salon and clienta_id = (select auth.uid()))
$$;
revoke execute on function public.tengo_cita_con(bigint) from public;
grant execute on function public.tengo_cita_con(bigint) to anon, authenticated;
create policy "salones_de_mis_citas" on public.salones for select to authenticated
  using (public.tengo_cita_con(id));

-------------------------------------------------------------------------------
-- 3 · Cuándo se cobró: lo pone el servidor
-------------------------------------------------------------------------------
alter table public.citas add column pagada_en timestamptz;
create function public.citas_marcas() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then new.pagada_en := null;
  elsif new.pagada and not old.pagada then new.pagada_en := now();
  elsif not new.pagada then new.pagada_en := null;
  else new.pagada_en := old.pagada_en;
  end if;
  return new;
end $$;
revoke execute on function public.citas_marcas() from public, anon, authenticated;
-- Corre después de citas_al_crear y citas_al_cambiar (orden alfabético)
create trigger citas_marcas before insert or update on public.citas
  for each row execute function public.citas_marcas();

-------------------------------------------------------------------------------
-- 4 · Recorrido de cada cita: quién la movió y cuándo. Nadie lo lee ni lo cambia desde las apps.
-------------------------------------------------------------------------------
create table public.citas_historial (
  id      bigint generated always as identity primary key,
  cita_id bigint not null references public.citas(id) on delete cascade,
  estado  text not null,
  pagada  boolean not null default false,
  quien   text not null check (quien in ('clienta', 'negocio', 'estilista', 'sistema')),
  en      timestamptz not null default now()
);
create index citas_historial_cita_idx on public.citas_historial (cita_id, id);
alter table public.citas_historial enable row level security;
revoke all on public.citas_historial from anon, authenticated;

create function public.citas_registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.estado = old.estado and new.pagada = old.pagada then return null; end if;
  insert into public.citas_historial (cita_id, estado, pagada, quien) values (new.id, new.estado, new.pagada,
    case when auth.uid() is null then 'sistema'
         when exists (select 1 from public.salones s where s.id = new.salon_id and s.owner_id = auth.uid()) then 'negocio'
         when auth.uid() = new.clienta_id then 'clienta'
         else 'estilista' end);
  return null;
end $$;
revoke execute on function public.citas_registrar() from public, anon, authenticated;
create trigger citas_registrar after insert or update on public.citas
  for each row execute function public.citas_registrar();

-------------------------------------------------------------------------------
-- 5 · Operación: lo que ve la administración. Sin nombre ni dirección de la clienta.
-------------------------------------------------------------------------------
create function public.operacion(p_dias int default 7) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_desde timestamptz := now() - make_interval(days => least(greatest(p_dias, 1), 365));
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'estados', (select coalesce(jsonb_object_agg(estado, n), '{}'::jsonb) from (select estado, count(*) n from public.citas where created_at >= v_desde group by estado) e),
    'cobradas', (select count(*) from public.citas where pagada_en >= v_desde),
    'cobrado_centavos', (select coalesce(sum(precio_centavos), 0) from public.citas where pagada_en >= v_desde),
    'metodos', (select coalesce(jsonb_object_agg(metodo_pago, t), '{}'::jsonb) from (select metodo_pago, sum(precio_centavos) t from public.citas where pagada_en >= v_desde and metodo_pago is not null group by metodo_pago) m),
    'disponibles', (select count(*) from public.salones where activo and verificado),
    'apagados', (select count(*) from public.salones where not activo),
    'citas', (select coalesce(jsonb_agg(x order by x.creada desc), '[]'::jsonb) from (
        select c.id, s.nombre as negocio, s.tipo, c.servicios, c.modalidad, c.inicio, c.estado, c.pagada, c.metodo_pago, c.precio_centavos,
               c.origen, c.created_at as creada, c.pagada_en,
               (select coalesce(jsonb_agg(jsonb_build_object('estado', h.estado, 'pagada', h.pagada, 'quien', h.quien, 'en', h.en) order by h.id), '[]'::jsonb)
                  from public.citas_historial h where h.cita_id = c.id) as pasos
          from public.citas c join public.salones s on s.id = c.salon_id
         where c.created_at >= v_desde or c.pagada_en >= v_desde
         order by c.created_at desc limit 100) x),
    'reportes', (select coalesce(jsonb_agg(x order by x.creado desc), '[]'::jsonb) from (
        select r.id, r.tipo, r.detalle, r.estado, r.created_at as creado, r.cita_id, u.email as correo,
               (select s.nombre from public.citas c join public.salones s on s.id = c.salon_id where c.id = r.cita_id) as negocio
          from public.reportes r join auth."user" u on u.id = r.usuario_id
         where r.estado <> 'resuelto' or r.created_at >= v_desde
         order by r.created_at desc limit 200) x));
end $$;
revoke all on function public.operacion(int) from public, anon;
grant execute on function public.operacion(int) to authenticated;

create function public.atender_reporte(p_id bigint, p_estado text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.administradoras where usuario_id = auth.uid()) then
    raise exception 'Solo para la administración de For Her' using errcode = '42501';
  end if;
  update public.reportes set estado = p_estado where id = p_id;
  if not found then raise exception 'Ese reporte no existe' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.atender_reporte(bigint, text) from public, anon;
grant execute on function public.atender_reporte(bigint, text) to authenticated;
