-- =====================================================================
--  "MANTENIMIENTO" EN LA MÁQUINA DE LA OS (ejecutar después de 54_ot_editar.sql; se puede volver a ejecutar)
--  Los ítems de la Orden de Suministro que son para el área de mantenimiento (no para una máquina en
--  particular) se piden con la máquina "MANTENIMIENTO". Igual que SST (sql/51): entra a la tabla maquinas
--  para que la regla de sql/28 la acepte; en el registro solo sale en la OS, al final (en la OT no).
-- =====================================================================
insert into public.maquinas (nombre, linea) values ('MANTENIMIENTO', null) on conflict (nombre) do nothing;

notify pgrst, 'reload schema';
