-- =====================================================================
--  LISTA NUEVA DE CÓDIGOS DE FALLA (ejecutar después de 55_os_maquina_mantenimiento.sql; se puede volver a ejecutar)
--  Los códigos 1 a 28 pasan a ser la lista nueva. Los de antes no se borran, porque las OT guardadas los usan:
--  pasan al número + 1000 (el 9 queda 1009), con "(CÓDIGO DE FALLA ANTERIOR)" en la descripción y anterior = true.
--  Las OT, su historial de cambios (sql/54) y el dashboard siguen mostrando su falla de siempre;
--  el registro y la edición de la OT ya no los ofrecen.
-- =====================================================================
alter table public.codigos_falla add column if not exists anterior boolean not null default false;

-- Solo la primera vez: si ya hay códigos anteriores, la lista vieja ya se movió
do $$
begin
  if exists (select 1 from public.codigos_falla where anterior) then return; end if;
  if exists (select 1 from public.codigos_falla where codigo >= 1000) then
    raise exception 'Ya hay códigos de falla desde el 1000: revíselos en Table Editor > codigos_falla antes de ejecutar este script';
  end if;
  insert into public.codigos_falla (codigo, descripcion, lineas, anterior)
    select codigo + 1000, upper(descripcion) || ' (CÓDIGO DE FALLA ANTERIOR)', lineas, true from public.codigos_falla;
  update public.ot_lineas set codigo_falla = codigo_falla + 1000;
  -- historial de ediciones de la OT: los códigos guardados en antes/después también pasan al número nuevo
  update public.ot_correcciones c set
    antes   = case when c.antes ? 'lineas' then jsonb_set(c.antes, '{lineas}', (select coalesce(jsonb_agg(l || jsonb_build_object('codigo_falla', (l->>'codigo_falla')::int + 1000)), '[]') from jsonb_array_elements(c.antes->'lineas') l)) else c.antes end,
    despues = case when c.despues ? 'lineas' then jsonb_set(c.despues, '{lineas}', (select coalesce(jsonb_agg(l || jsonb_build_object('codigo_falla', (l->>'codigo_falla')::int + 1000)), '[]') from jsonb_array_elements(c.despues->'lineas') l)) else c.despues end
  where c.antes ? 'lineas' or c.despues ? 'lineas';
  delete from public.codigos_falla where not anterior;
end $$;

-- lineas = null: aplican a todas las máquinas
insert into public.codigos_falla (codigo, descripcion, lineas, anterior) values
  (1, 'FALLA DE PUENTE GRÚA', null, false),
  (2, 'FALLA DE MONTACARGA', null, false),
  (3, 'FALLA CARRO ALIMENTADOR', null, false),
  (4, 'FALLA MANDRIL ALIMENTADOR', null, false),
  (5, 'FALLA SOLDADOR DE PUNTA Y COLA', null, false),
  (6, 'FALLA PEELER', null, false),
  (7, 'FALLA FLOOP', null, false),
  (8, 'FALLA EN ETAPA DE FORMADO', null, false),
  (9, 'FALLA EN APLANADO', null, false),
  (10, 'FALLA TREN DE CORTE', null, false),
  (11, 'FALLA EN BURILADO', null, false),
  (12, 'FALLA EN EQUIPO DE SOLDADURA POR ALTA FRECUENCIA', null, false),
  (13, 'FALLA EN TINA DE REFRIGERACIÓN', null, false),
  (14, 'FALLA EN TENSIONADOR DE FLEJES', null, false),
  (15, 'FALLA EN ETAPA DE CALIBRADO', null, false),
  (16, 'FALLA EN CORTADORA', null, false),
  (17, 'FALLA EN MESA DE SALIDA', null, false),
  (18, 'FALLA EN BANDA TRANSPORTADORA', null, false),
  (19, 'FALLA EN MANDRIL EMBOBINADOR', null, false),
  (20, 'FALLA EN APILADOR', null, false),
  (21, 'FALLA EN ACUMULADOR', null, false),
  (22, 'FALLA EN VOLTEADORA', null, false),
  (23, 'FALLA EN RECOLECTOR DE REFIL', null, false),
  (24, 'FALLA ELÉCTRICA', null, false),
  (25, 'FALLA MECÁNICA', null, false),
  (26, 'FALLA HIDRÁULICA', null, false),
  (27, 'FALLA NEUMÁTICA', null, false),
  (28, 'MECANIZADO', null, false)
on conflict (codigo) do update set descripcion = excluded.descripcion, lineas = excluded.lineas, anterior = false;

-- Un código anterior no se puede poner en una OT nueva ni al editarla (las líneas ya guardadas se quedan como están)
create or replace function public.ot_linea_codigo_vigente()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from codigos_falla where codigo = new.codigo_falla and anterior) then
    raise exception 'El código de falla % es de la lista anterior. Escoja uno de la lista nueva', new.codigo_falla;
  end if;
  return new;
end; $$;

drop trigger if exists t_codigo_vigente on public.ot_lineas;
create trigger t_codigo_vigente before insert on public.ot_lineas
  for each row execute function public.ot_linea_codigo_vigente();

-- "+ Nuevo código" (sql/5): sigue después del último de la lista nueva (29, 30...), no del 1000;
-- si la descripción es la de un código anterior, crea uno nuevo en vez de devolver el anterior
create or replace function public.agregar_codigo(descripcion text)
returns smallint language plpgsql security definer set search_path = public as $$
declare d text := upper(btrim(descripcion)); c smallint;   -- todos los códigos en mayúscula
begin
  if not public.es_admin() then raise exception 'Solo la Dirección de Operaciones puede agregar códigos de falla'; end if;
  if d = '' or char_length(d) > 100 then raise exception 'La descripción del código debe tener entre 1 y 100 caracteres'; end if;
  lock table codigos_falla in exclusive mode;  -- dos códigos al tiempo no toman el mismo número
  select codigo into c from codigos_falla where not anterior and lower(codigos_falla.descripcion) = lower(d);
  if c is null then
    insert into codigos_falla (codigo, descripcion) select coalesce(max(codigo), 0) + 1, d from codigos_falla where not anterior returning codigo into c;
  end if;
  return c;
end; $$;

-- Todos los nombres de falla en mayúscula (también los creados desde la app antes de este script)
update public.codigos_falla set descripcion = upper(descripcion) where descripcion <> upper(descripcion);

notify pgrst, 'reload schema';
