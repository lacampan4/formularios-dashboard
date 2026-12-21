-- =====================================================================
--  PROGRAMA DE MANTENIMIENTO CON ORDEN DE TRABAJO (ejecutar después de 58_os_cierre_suministros.sql; se puede volver a ejecutar)
--  Cada tarea del programa puede quedar relacionada con una OT (opcional). Si la OT se cierra, la tarea no cambia sola.
--  Los años: el programa ya no es solo 01-07-26 al 30-06-27; el mes y el año salen de la fecha de inicio (programa.js).
-- =====================================================================
alter table public.programa_mantenimiento add column if not exists ot_id bigint references public.ordenes_trabajo(id);
create index if not exists programa_mantenimiento_ot on public.programa_mantenimiento (ot_id);

grant insert (mes, grupo, descripcion, maquina, responsable, fecha_ini, dias, cumplimiento, ot_id) on public.programa_mantenimiento to authenticated;
grant update (mes, grupo, descripcion, maquina, responsable, fecha_ini, dias, cumplimiento, ot_id) on public.programa_mantenimiento to authenticated;

-- El mes guardado era el de la fecha de inicio al crear la tarea; si después se cambió la fecha quedaba otro (sin tocar quién la editó)
alter table public.programa_mantenimiento disable trigger t_tocado;
update public.programa_mantenimiento
  set mes = (array['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'])[extract(month from fecha_ini)::int]
  where mes is distinct from (array['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'])[extract(month from fecha_ini)::int];
alter table public.programa_mantenimiento enable trigger t_tocado;

notify pgrst, 'reload schema';
