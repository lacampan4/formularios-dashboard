-- =====================================================================
--  EL RESPONSABLE EDITA LA OT (ejecutar después de 53_ot_observaciones.sql; se puede volver a ejecutar)
--  Mientras la OT no esté cerrada, su responsable corrige la máquina, la prioridad y los códigos y
--  reportes de falla. Cada edición queda en ot_correcciones: lo que había, lo nuevo, quién y cuándo,
--  y por qué (opcional). El historial no se edita ni se borra. Como en los ítems de la OS (sql/14 y 22).
-- =====================================================================
create table if not exists public.ot_correcciones (
  id      bigint generated always as identity primary key,
  ot_id   bigint not null references public.ordenes_trabajo(id) on delete cascade,
  detalle text check (detalle is null or (btrim(detalle) <> '' and length(detalle) <= 500)),
  antes   jsonb not null default '{}',   -- solo lo que cambió
  despues jsonb not null default '{}',
  por     uuid not null default auth.uid() references public.usuarios(id),
  en      timestamptz not null default now()
);
alter table public.ot_correcciones enable row level security;
revoke all on public.ot_correcciones from anon, authenticated;
grant select on public.ot_correcciones to authenticated;   -- se escribe solo con editar_ot()

-- La ven el admin, el responsable y quien registró la OT (los mismos que ven sus reportes de falla)
drop policy if exists "leer" on public.ot_correcciones;
create policy "leer" on public.ot_correcciones for select to authenticated
  using (public.es_admin() or exists (select 1 from public.ordenes_trabajo o
    where o.id = ot_id and auth.uid() in (o.creado_por, o.responsable)));

-- security definer: cambia la OT sin abrir permisos de edición sobre la tabla.
-- La máquina la valida t_maquina_valida (sql/36) y la prioridad su check, igual que al crearla.
create or replace function public.editar_ot(ot bigint, nueva_maquina text, nueva_prioridad text, nuevas_lineas jsonb, motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  viejo ordenes_trabajo; la jsonb; ln jsonb; a jsonb := '{}'; d jsonb := '{}';
  lineas_de constant text := 'select coalesce(jsonb_agg(jsonb_build_object(''codigo_falla'', codigo_falla, ''reporte'', reporte) order by id), ''[]'') from ot_lineas where ot_id = $1';
begin
  select * into viejo from ordenes_trabajo where id = ot and responsable = auth.uid() and estado <> 'Cerrada' for update;
  if not found then raise exception 'Solo el responsable puede editar la orden, y solo si no está cerrada'; end if;
  if coalesce(jsonb_array_length(nuevas_lineas), 0) = 0 then raise exception 'La OT necesita al menos un código y reporte de falla'; end if;
  if length(motivo) > 500 then raise exception 'El motivo admite hasta 500 caracteres'; end if;

  execute lineas_de into la using ot;
  update ordenes_trabajo set maquina = nueva_maquina, prioridad = nueva_prioridad where id = ot;
  delete from ot_lineas where ot_id = ot;
  insert into ot_lineas (ot_id, codigo_falla, reporte)
    select ot, l.codigo_falla, btrim(l.reporte) from jsonb_populate_recordset(null::ot_lineas, nuevas_lineas) l;
  execute lineas_de into ln using ot;

  if viejo.maquina is distinct from nueva_maquina then
    a := a || jsonb_build_object('maquina', viejo.maquina); d := d || jsonb_build_object('maquina', nueva_maquina); end if;
  if viejo.prioridad is distinct from nueva_prioridad then
    a := a || jsonb_build_object('prioridad', viejo.prioridad); d := d || jsonb_build_object('prioridad', nueva_prioridad); end if;
  if la is distinct from ln then
    a := a || jsonb_build_object('lineas', la); d := d || jsonb_build_object('lineas', ln); end if;
  if a = '{}' then raise exception 'No cambió nada'; end if;
  insert into ot_correcciones (ot_id, detalle, antes, despues) values (ot, nullif(btrim(motivo), ''), a, d);
end; $$;
revoke execute on function public.editar_ot(bigint, text, text, jsonb, text) from public, anon;
grant execute on function public.editar_ot(bigint, text, text, jsonb, text) to authenticated;

notify pgrst, 'reload schema';
