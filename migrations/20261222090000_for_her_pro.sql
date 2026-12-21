-------------------------------------------------------------------------------
-- For Her Pro: estilistas de salón vinculadas con código de invitación.
-- Las independientes ya son dueñas de su propio "salón" (tipo independiente),
-- así que usan las reglas de dueña. Aquí solo se agrega el modo estilista.
-------------------------------------------------------------------------------

-- Códigos que genera la dueña desde Equipo › Invitar a For Her Pro
create table public.invitaciones_pro (
  codigo     text primary key
             default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
  equipo_id  bigint not null references public.equipo(id) on delete cascade,
  salon_id   bigint not null references public.salones(id) on delete cascade,
  vence      timestamptz not null default now() + interval '7 days',
  usada_en   timestamptz,
  created_at timestamptz not null default now()
);
create index invitaciones_pro_equipo_idx on public.invitaciones_pro (equipo_id);
alter table public.invitaciones_pro enable row level security;
grant select, insert, delete on public.invitaciones_pro to authenticated;

create policy invitaciones_pro_duena on public.invitaciones_pro for all to authenticated
  using (exists (select 1 from public.salones s
                 where s.id = salon_id and s.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.equipo e join public.salones s on s.id = e.salon_id
                      where e.id = equipo_id and e.salon_id = salon_id
                        and s.owner_id = (select auth.uid())));

-- Vínculo de una cuenta con su ficha del equipo (una ficha, una cuenta)
create table public.vinculos_pro (
  equipo_id  bigint primary key references public.equipo(id) on delete cascade,
  salon_id   bigint not null references public.salones(id) on delete cascade,
  usuario_id text not null references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (salon_id, usuario_id)
);
create index vinculos_pro_usuario_idx on public.vinculos_pro (usuario_id);
alter table public.vinculos_pro enable row level security;
-- Se crea solo con vincular_pro(); la dueña o la estilista lo pueden borrar.
grant select, delete on public.vinculos_pro to authenticated;

create policy vinculos_pro_ver on public.vinculos_pro for select to authenticated
  using (usuario_id = (select auth.uid())
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid())));
create policy vinculos_pro_quitar on public.vinculos_pro for delete to authenticated
  using (usuario_id = (select auth.uid())
         or exists (select 1 from public.salones s
                    where s.id = salon_id and s.owner_id = (select auth.uid())));

-- Canjear el código: única vía para crear un vínculo
create function public.vincular_pro(p_codigo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid text := auth.uid();
  v_inv public.invitaciones_pro;
  v_salon text;
  v_nombre text;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para vincularte' using errcode = '42501';
  end if;

  select * into v_inv from public.invitaciones_pro
   where codigo = upper(trim(p_codigo)) for update;
  if not found or v_inv.usada_en is not null or v_inv.vence < now() then
    raise exception 'El código no es válido o ya venció' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.vinculos_pro where equipo_id = v_inv.equipo_id) then
    raise exception 'Esa ficha ya está vinculada a otra cuenta' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.vinculos_pro
              where salon_id = v_inv.salon_id and usuario_id = v_uid) then
    raise exception 'Ya estás vinculada a este salón' using errcode = 'P0001';
  end if;

  insert into public.vinculos_pro (equipo_id, salon_id, usuario_id)
  values (v_inv.equipo_id, v_inv.salon_id, v_uid);
  update public.invitaciones_pro set usada_en = now() where codigo = v_inv.codigo;

  select s.nombre, e.nombre into v_salon, v_nombre
    from public.equipo e join public.salones s on s.id = e.salon_id
   where e.id = v_inv.equipo_id;

  return jsonb_build_object('salon_id', v_inv.salon_id, 'equipo_id', v_inv.equipo_id,
                            'salon', v_salon, 'nombre', v_nombre);
end $$;
revoke all on function public.vincular_pro(text) from public, anon;
grant execute on function public.vincular_pro(text) to authenticated;

-------------------------------------------------------------------------------
-- La estilista ve y avanza solo sus citas asignadas
-------------------------------------------------------------------------------
create policy citas_lectura_estilista on public.citas for select to authenticated
  using (exists (select 1 from public.vinculos_pro v
                 where v.equipo_id = profesional_id and v.usuario_id = (select auth.uid())));
create policy citas_actualizar_estilista on public.citas for update to authenticated
  using (exists (select 1 from public.vinculos_pro v
                 where v.equipo_id = profesional_id and v.usuario_id = (select auth.uid())))
  with check (exists (select 1 from public.vinculos_pro v
                      where v.equipo_id = profesional_id and v.usuario_id = (select auth.uid())));

create or replace function public.citas_al_cambiar() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v_es_duena boolean;
  v_es_estilista boolean;
begin
  select exists (select 1 from public.salones s
                  where s.id = old.salon_id and s.owner_id = auth.uid())
    into v_es_duena;

  if new.clienta_id <> old.clienta_id or new.salon_id <> old.salon_id
     or new.servicio_clave <> old.servicio_clave or new.inicio <> old.inicio
     or new.servicios is distinct from old.servicios
     or new.precio_centavos is distinct from old.precio_centavos
     or new.subtotal_centavos is distinct from old.subtotal_centavos
     or new.descuento_centavos is distinct from old.descuento_centavos
     or new.promocion_id is distinct from old.promocion_id
     or new.codigo_promocion is distinct from old.codigo_promocion
     or new.origen <> old.origen or new.created_at <> old.created_at then
    raise exception 'Esos datos de la cita no se pueden cambiar' using errcode = '42501';
  end if;

  if not v_es_duena then
    select old.clienta_id <> auth.uid() and exists (
             select 1 from public.vinculos_pro v
              where v.equipo_id = old.profesional_id and v.usuario_id = auth.uid())
      into v_es_estilista;

    if v_es_estilista then
      -- La estilista solo inicia y termina sus citas; el cobro y lo demás es del salón.
      if (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado')
         or not ((old.estado = 'aceptada' and new.estado = 'en_curso') or
                 (old.estado = 'en_curso' and new.estado = 'completada')) then
        raise exception 'Solo puedes iniciar o terminar tus citas' using errcode = '42501';
      end if;
      return new;
    end if;

    if new.estado <> 'cancelada' or old.estado not in ('solicitada', 'aceptada')
       or (to_jsonb(new) - 'estado') <> (to_jsonb(old) - 'estado') then
      raise exception 'Solo puedes cancelar tu cita' using errcode = '42501';
    end if;
    return new;
  end if;

  if new.estado <> old.estado and not (
       (old.estado = 'solicitada' and new.estado in ('aceptada', 'rechazada', 'cancelada')) or
       (old.estado = 'aceptada'   and new.estado in ('en_curso', 'completada', 'cancelada', 'no_show')) or
       (old.estado = 'en_curso'   and new.estado in ('completada'))
     ) then
    raise exception 'Cambio de estado no permitido: % a %', old.estado, new.estado using errcode = '23514';
  end if;
  return new;
end $$;

-- La estilista ve sus bloqueos y los del salón completo
create policy bloqueos_estilista on public.bloqueos for select to authenticated
  using (exists (select 1 from public.vinculos_pro v
                 where v.usuario_id = (select auth.uid())
                   and v.salon_id = bloqueos.salon_id
                   and (bloqueos.profesional_id is null or bloqueos.profesional_id = v.equipo_id)));
