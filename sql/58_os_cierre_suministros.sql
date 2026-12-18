-- =====================================================================
--  CIERRE DE LA OS POR SUMINISTROS (ejecutar después de 57_programa_mantenimiento.sql; se puede volver a ejecutar)
--  El responsable de la OS con rol abastecimiento (o admin) la cierra cuando ya firmó la entrega de todos los
--  ítems, aunque quien la pidió no haya firmado el recibido: a veces el solicitante no cierra y el tiempo sigue.
--  Los demás responsables siguen como en 43: solo cierran con las dos firmas en todos los ítems.
--  Los ítems quedan con el recibido sin firmar, así se ve en el detalle que la cerró Suministros.
-- =====================================================================
create or replace function public.cerrar_os(os bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from ordenes_suministro where id = os and responsable = auth.uid() and estado <> 'Cerrada') then
    raise exception 'Solo el responsable puede cerrar esta orden, y solo si no está cerrada';
  end if;
  if mi_rol() in ('abastecimiento', 'admin') then
    if exists (select 1 from os_items where os_id = os and entregado_por is null) then
      raise exception 'Faltan ítems por entregar: firme la entrega de todos los ítems antes de cerrar la orden';
    end if;
  elsif exists (select 1 from os_items where os_id = os and not entregado) then
    raise exception 'Faltan ítems por entregar y recibir: cada ítem necesita las dos firmas antes de cerrar la orden';
  end if;
  update ordenes_suministro set estado = 'Cerrada', cerrada_en = now() where id = os;
end; $$;
revoke execute on function public.cerrar_os(bigint) from public, anon;
grant execute on function public.cerrar_os(bigint) to authenticated;

notify pgrst, 'reload schema';
