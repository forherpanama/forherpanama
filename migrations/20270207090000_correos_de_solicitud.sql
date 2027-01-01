-- Dos correos nuevos para la clienta: al pedir la cita y si el negocio no la acepta (1 ene 2027).
alter table public.correos_cita drop constraint correos_cita_tipo_check;
alter table public.correos_cita add constraint correos_cita_tipo_check
  check (tipo in ('confirmada', 'cancelada', 'cancelada_clienta', 'reprogramada', 'cambio_rechazado', 'recordatorio', 'solicitada', 'rechazada'));
