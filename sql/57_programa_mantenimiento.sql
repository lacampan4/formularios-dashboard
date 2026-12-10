-- =====================================================================
--  PROGRAMA DE MANTENIMIENTO 01-07-26 AL 30-06-27 (ejecutar después de 56_codigos_falla_nuevos.sql; se puede volver a ejecutar)
--  Tabla del programa de mantenimiento de programa.html. Empieza vacía: las tareas se crean desde la página.
--  Solo para el admin y el frente de Mantenimiento: lo ven, crean, editan, marcan y borran; los demás no ven nada.
--  fecha_fin = fecha_ini + dias - 1 (la calcula la base). mes = mes del programa (al crear, el de la fecha de inicio).
-- =====================================================================
create table if not exists public.programa_mantenimiento (
  id             bigint generated always as identity primary key,
  mes            text not null check (mes in ('JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE','ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO')),
  grupo          text not null check (grupo in ('F.V.', 'E.A.')),
  descripcion    text not null check (btrim(descripcion) <> '' and char_length(descripcion) <= 200),
  maquina        text check (char_length(maquina) <= 60),
  responsable    text not null check (char_length(responsable) <= 80),
  fecha_ini      date not null,
  dias           smallint not null default 1 check (dias between 1 and 366),
  fecha_fin      date generated always as (fecha_ini + dias - 1) stored,
  cumplimiento   smallint not null default 0 check (cumplimiento between 0 and 100),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid default auth.uid() references public.usuarios(id)
);

-- Quién y cuándo tocó cada tarea por última vez
create or replace function public.programa_tocado()
returns trigger language plpgsql as $$
begin
  new.actualizado_en := now(); new.actualizado_por := auth.uid();
  return new;
end; $$;
drop trigger if exists t_tocado on public.programa_mantenimiento;
create trigger t_tocado before insert or update on public.programa_mantenimiento
  for each row execute function public.programa_tocado();

-- Admin y frente de Mantenimiento (sql/16)
create or replace function public.edita_programa() returns boolean
language sql stable security definer set search_path = public as $$
  select public.es_admin() or exists (select 1 from usuarios where id = auth.uid() and frente = 'Mantenimiento');
$$;

alter table public.programa_mantenimiento enable row level security;
drop policy if exists "leer" on public.programa_mantenimiento;
drop policy if exists "crear" on public.programa_mantenimiento;
drop policy if exists "editar" on public.programa_mantenimiento;
drop policy if exists "borrar" on public.programa_mantenimiento;
create policy "leer"   on public.programa_mantenimiento for select to authenticated using (public.edita_programa());
create policy "crear"  on public.programa_mantenimiento for insert to authenticated with check (public.edita_programa());
create policy "editar" on public.programa_mantenimiento for update to authenticated using (public.edita_programa()) with check (public.edita_programa());
create policy "borrar" on public.programa_mantenimiento for delete to authenticated using (public.edita_programa());
revoke all on public.programa_mantenimiento from anon, authenticated;
grant select, delete on public.programa_mantenimiento to authenticated;
grant insert (mes, grupo, descripcion, maquina, responsable, fecha_ini, dias, cumplimiento) on public.programa_mantenimiento to authenticated;
grant update (mes, grupo, descripcion, maquina, responsable, fecha_ini, dias, cumplimiento) on public.programa_mantenimiento to authenticated;

notify pgrst, 'reload schema';
