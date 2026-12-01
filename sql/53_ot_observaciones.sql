-- =====================================================================
--  OBSERVACIONES DEL RESPONSABLE EN LA OT (ejecutar después de 52_ats_dias_vigencia.sql; se puede volver a ejecutar)
--  Igual que en la OS (sql/40): después de creada la OT, solo el responsable escribe (o cambia) las
--  observaciones. Todos los que ven la orden las leen. Queda cuándo se escribieron. No se cambian con la OT cerrada.
-- =====================================================================
alter table public.ordenes_trabajo add column if not exists observaciones text;
alter table public.ordenes_trabajo add column if not exists observaciones_en timestamptz;
alter table public.ordenes_trabajo drop constraint if exists ordenes_trabajo_observaciones_check;
alter table public.ordenes_trabajo add constraint ordenes_trabajo_observaciones_check
  check (char_length(observaciones) <= 500) not valid;

create or replace function public.guardar_observaciones_ot(ot bigint, texto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update ordenes_trabajo
    set observaciones = nullif(btrim(texto), ''), observaciones_en = case when nullif(btrim(texto), '') is not null then now() end
  where id = ot and responsable = auth.uid() and estado <> 'Cerrada';
  if not found then raise exception 'Solo el responsable puede escribir observaciones, y solo si la orden no está cerrada'; end if;
end; $$;
revoke execute on function public.guardar_observaciones_ot(bigint, text) from public, anon;
grant execute on function public.guardar_observaciones_ot(bigint, text) to authenticated;

notify pgrst, 'reload schema';
