// =====================================================================
//  BANDEJA: OT y OS en las que el usuario es responsable y OS que él pidió.
//  La OT se cierra aquí (cerrar_ot, sql/5_bandeja.sql); la OS se firma y se cierra en "Abrir" (consulta.js)
// =====================================================================
let yo = null;
let nombres = new Map(); // id de usuario -> nombre, para el solicitante
const f = $("filtros");
f.onchange = () => cargar();
f.onsubmit = (e) => e.preventDefault();

const falla = (l) => `<div><b>${esc(String(l.codigo_falla).padStart(2, "0"))} – ${esc(l.codigos_falla?.descripcion)}</b><br>${esc(l.reporte)}</div>`;
// Resumen del ítem en la fila; las firmas y el cierre de la OS se hacen en "Abrir" (consulta.js)
const item = (i) => `<div class="item-os${i.entregado ? " listo" : ""}"><b>${i.entregado ? '<span class="chulo" aria-label="Entregado">✓</span> ' : ""}${esc(i.cantidad)} ${esc(i.medida)} · ${esc(i.referencia || i.funcion || i.descripcion)}</b><br>${esc(i.maquina)}
  <div class="firmas-item">${i.entregado ? "Entregado y recibido" : i.entregado_por ? "Entregado, falta firmar el recibido" : "Entrega pendiente"}${i.cantidad_entregada != null && i.cantidad_entregada < i.cantidad ? ` (${i.cantidad_entregada} de ${i.cantidad})` : ""}${!i.entregado && i.listo_recoger_en ? ' · <b style="color:var(--ok)">Listo para recoger</b>' : ""}</div></div>`;
const progreso = (items) => `<p class="nota">${items.filter((i) => i.entregado).length} de ${items.length} ítem${items.length === 1 ? "" : "s"} entregado${items.length === 1 ? "" : "s"}</p>`;
// La OT se sigue cerrando desde la fila
const accion = (o) => o.tipo === "OT" && o.estado !== "Cerrada" ?   // abierta o en proceso (sql/47)
  `<button class="btn btn-red" data-cerrar="${o.id}" data-tipo="ot" data-numero="${esc(o.numero)}">Cerrar orden</button>` : "";

// Qué le toca hacer al usuario en cada orden abierta, para saberlo sin abrirla
function toca(o) {
  if (o.estado === "Cerrada") return [];
  if (o.tipo === "OT") return ["Revisar y cerrar"];
  const n = (f) => o.os_items.filter(f).length;
  const entregar = o.responsable === yo ? n((i) => !i.entregado_por) : 0;
  const recibir = o.creado_por === yo ? n((i) => (i.os_entregas ?? []).some((x) => !x.recibido_por)) : 0;
  return [entregar && `Firmar entrega (${entregar})`, recibir && `Firmar recibido (${recibir})`,
    o.responsable === yo && !n((i) => !i.entregado) && "Lista para cerrar"].filter(Boolean);
}
// Lista para recoger en almacén: toda la orden (sql/33) y cuántos ítems de los que faltan (sql/46);
// se ve en la fila para quien pidió y para el responsable
const listo = (o) => {
  if (o.tipo !== "OS" || o.estado === "Cerrada") return "";
  const n = o.os_items.filter((i) => !i.entregado && i.listo_recoger_en).length;
  return (o.listo_recoger_en ? '<span class="chip chip-listo">Lista para recoger en almacén</span>' : "") +
    (n ? `<span class="chip chip-listo">${n} ítem${n === 1 ? "" : "s"} listo${n === 1 ? "" : "s"} para recoger</span>` : "");
};
const pendientes = (t, o) => o.estado === "Cerrada" ? "" : `<div class="toca">${listo(o)}${t.length
  ? t.map((x) => `<span class="chip ${x === "Lista para cerrar" ? "chip-listo" : "chip-toca"}">${x}</span>`).join("")
  : '<span class="nota" style="margin:0">Esperando a la otra persona</span>'}</div>`;

async function cargar() {
  // "Sin cerrar": abiertas y en proceso
  const filtro = (q) => (f.estado.value === "sin_cerrar" ? q.neq("estado", "Cerrada") : f.estado.value ? q.eq("estado", f.estado.value) : q).order("creado_en", { ascending: false }).limit(500);
  const [ot, os] = await Promise.all([
    filtro(db.from("ordenes_trabajo").select("id, numero, creado_en, creado_por, prioridad, estado, maquina, ot_lineas(codigo_falla, reporte, codigos_falla(descripcion))").eq("responsable", yo)),
    // OS: las que debe entregar (responsable) y las que pidió (solicitante, para firmar el recibido)
    filtro(db.from("ordenes_suministro").select("id, numero, creado_en, creado_por, responsable, prioridad, estado, area_solicitante, listo_recoger_en, " +
      "os_items(id, maquina, cantidad, medida, referencia, funcion, descripcion, entregado_por, recibido_por, entregado, cantidad_entregada, listo_recoger_en, os_entregas(recibido_por))")
      .or(`responsable.eq.${yo},creado_por.eq.${yo}`).order("id", { referencedTable: "os_items" })),
  ]);
  const error = ot.error || os.error;
  if (error) return aviso("No se pudo cargar la bandeja: " + error.message, true);
  const lista = [...ot.data.map((o) => ({ ...o, tipo: "OT", donde: o.maquina, detalle: o.ot_lineas.map(falla).join("") })),
                 ...os.data.map((o) => ({ ...o, tipo: "OS", donde: o.area_solicitante, detalle: progreso(o.os_items) + o.os_items.map(item).join("") }))]
    .map((o) => ({ ...o, toca: toca(o) }))
    .sort((a, b) => b.creado_en.localeCompare(a.creado_en));

  $("tabla").tBodies[0].innerHTML = lista.length ? lista.map((o) => `<tr>
      <td class="mono"><a href="consulta.html?bandeja#${o.tipo}/${o.id}">${esc(o.numero)}</a></td>
      <td>${fecha(o.creado_en)}</td>
      <td>${chip(o.prioridad)}</td>
      <td>${esc(o.donde)}</td>
      <td>${esc(nombres.get(o.creado_por) ?? "—")}</td>
      <td>${o.detalle}</td>
      <td><span class="chip ${esc(o.estado)}">${esc(o.estado)}</span>${o.tipo === "OS" ? entregaParcial(o) : ""}${pendientes(o.toca, o)}</td>
      <td><a class="btn ${o.toca.length ? "btn-red" : "btn-sec"}" href="consulta.html?bandeja#${o.tipo}/${o.id}" style="margin-bottom:8px">Abrir</a>${accion(o)}</td>
    </tr>`).join("") : `<tr><td class="vacio" colspan="8">No tiene órdenes ${{ sin_cerrar: "sin cerrar", Abierta: "abiertas", "En proceso": "en proceso", Cerrada: "cerradas" }[f.estado.value] ?? ""}</td></tr>`;
  etiquetar($("tabla"));
  const conAlgo = lista.filter((o) => o.toca.length).length;
  $("conteo").textContent = `${lista.length} orden${lista.length === 1 ? "" : "es"}` +
    (conAlgo ? ` · ${conAlgo} con algo por hacer de su parte (botón rojo)` : "");
}

// "Abrir" muestra el detalle en una ventana flotante, sin salir de la bandeja
$("cerrarDetalle").onclick = () => $("dlgDetalle").close();
$("dlgDetalle").onclose = () => { $("marcoDetalle").src = "about:blank"; cargar(); }; // pudo firmar, cerrar o guardar ATS/Permiso
$("tabla").onclick = async (e) => {
  const a = e.target.closest('a[href^="consulta.html?bandeja"]');
  if (a) {
    e.preventDefault();
    $("marcoDetalle").src = a.getAttribute("href").replace("?bandeja", "?bandeja&flotante");
    return $("dlgDetalle").showModal();
  }
  const b = e.target.closest("[data-cerrar]");
  if (!b || !confirm(`¿Cerrar la ${b.dataset.numero}? Ya no se podrá reabrir.`)) return;
  b.disabled = true;
  const { error } = await db.rpc("cerrar_" + b.dataset.tipo, { [b.dataset.tipo]: Number(b.dataset.cerrar) });
  if (error) { b.disabled = false; return aviso(error.message, true); }
  aviso(`${b.dataset.numero} cerrada`);
  cargar();
};

iniciarSesion(async () => {
  const [{ data: sesion }, { data: usuarios }] = await Promise.all([db.auth.getSession(), db.rpc("usuarios_activos")]);
  yo = sesion.session.user.id;
  nombres = new Map((usuarios ?? []).map((u) => [u.id, quien(u)]));
  cargar();
});
