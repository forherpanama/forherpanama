-------------------------------------------------------------------------------
-- Un evento que pidió una clienta se cancela, no se borra (28 dic 2026)
--   Los que anota el propio negocio se siguen pudiendo borrar.
--   Volver atrás: drop policy eventos_de_clienta_no_se_borran on public.eventos;
-------------------------------------------------------------------------------
create policy eventos_de_clienta_no_se_borran on public.eventos as restrictive for delete to authenticated
  using (solicitud_id is null);
