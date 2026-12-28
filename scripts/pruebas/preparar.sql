-- SOLO AMBIENTE LOCAL. Deja la base nueva como la vista previa espera encontrarla antes de las pruebas.
-- Las cuentas de prueba pueden tomar los negocios de ejemplo (en producción está apagado)
update public.ajustes_plataforma set valor = true where clave = 'tomar_ejemplos';
-- Una integrante de equipo que también trabaja por su cuenta, como en la vista previa
update public.equipo set relacion = 'independiente'
 where id = (select min(e.id) from public.equipo e join public.salones s on s.id = e.salon_id where s.nombre = 'Mariposa Studio');
-- La vista previa no exige 2 pasos en administración; el ciclo entra sin segundo factor
update public.ajustes_plataforma set valor = false where clave = 'admin_dos_pasos';
