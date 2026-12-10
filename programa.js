// =====================================================================
//  PROGRAMA DE MANTENIMIENTO 01-07-26 AL 30-06-27 (tabla programa_mantenimiento, sql/57)
//  Lista, Gantt / calendario y Por máquina, con indicadores, filtros y resumen por mes.
//  Solo para el admin y el frente de Mantenimiento (edita_programa, sql/57): lo ven, crean, editan, marcan y borran.
// =====================================================================
const MESES = ["JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE", "ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO"];
const CORTO = { JULIO: "Jul 26", AGOSTO: "Ago 26", SEPTIEMBRE: "Sep 26", OCTUBRE: "Oct 26", NOVIEMBRE: "Nov 26", DICIEMBRE: "Dic 26",
  ENERO: "Ene 27", FEBRERO: "Feb 27", MARZO: "Mar 27", ABRIL: "Abr 27", MAYO: "May 27", JUNIO: "Jun 27" };
const MES_DE_NUMERO = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
const RESPONSABLES = ["Fredy Verdugo", "Edickson Angel", "Ricardo Arcila"];
const COLOR = { "Fredy Verdugo": "#1d1d1d", "Edickson Angel": "#d9730d", "Ricardo Arcila": "#1e8e4a" };
const POR_PAGINA = 25, MAX_GANTT = 200, MAX_MAQUINA = 60;
const INICIO = Date.parse("2026-07-01T12:00:00"), LARGO = Date.parse("2027-06-30T12:00:00") - INICIO;

const diaMs = 86400000;
const dia = (f) => Date.parse(f + "T12:00:00");
// Hoy en Colombia, como 2026-12-07: vencida = terminó antes de hoy sin llegar a 100%
const HOY = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
const estadoDe = (t) => t.cumplimiento === 100 ? "completa" : t.fecha_fin < HOY ? "vencida" : t.fecha_fin === HOY ? "hoy" : "";
const pctClase = (c) => c === 100 ? "ok" : c === 0 ? "cero" : "medio";
const iniciales = (n) => n.split(" ").map((p) => p[0]).join("");

let tareas = [], puedeEditar = false, lista_maquinas = [];
const ui = { pagina: 1, orden: "asc", vista: "lista", mesGantt: "Todos", maqAbierta: null, editando: null };
const F = $("pmFiltros").elements;

iniciarSesion(async (perfil) => {
  puedeEditar = perfil.rol === "admin" || perfil.frente === "Mantenimiento";
  // Los demás no lo ven: la base de datos tampoco les entrega las tareas
  if (!puedeEditar) return $("vistaApp").innerHTML = `<section class="card"><h2>Programa de mantenimiento</h2>
    <p class="nota">Esta página es solo para el frente de Mantenimiento y la Dirección de Operaciones.</p></section>`;
  $("btnNueva").hidden = false;
  const { data, error } = await db.from("programa_mantenimiento").select("*").order("fecha_ini").order("id");
  if (error) return aviso("No se pudo cargar el programa: " + error.message, true);
  tareas = data;
  // Sugerencias de máquina al crear: la lista de la app (sql/17) más las que ya tenga el programa
  lista_maquinas = ((await db.from("maquinas").select("nombre").order("nombre")).data ?? []).map((m) => m.nombre);
  pintarFiltros();
  pintar();
});

// ---------- FILTROS ----------
const maquinas = () => [...new Set(tareas.map((t) => t.maquina?.trim()).filter(Boolean))].sort();
function pintarFiltros() {
  const poner = (sel, lista) => { const v = sel.value; sel.innerHTML = opciones(lista); sel.value = lista.includes(v) ? v : lista[0]; };
  poner(F.mes, ["Todos", ...MESES]);
  poner(F.resp, ["Todos", ...RESPONSABLES]);
  poner(F.maq, ["Todas", ...maquinas()]);
  poner(F.grupo, ["Todos", "F.V.", "E.A."]);
  poner(F.estado, ["Todos", "Pendiente", "En Proceso", "Completado"]);
  $("pmMaqLista").innerHTML = opciones([...new Set([...lista_maquinas, ...maquinas()])].sort());
}
function filtradas() {
  const q = F.q.value.trim().toLowerCase();
  return tareas.filter((t) =>
    (F.mes.value === "Todos" || t.mes === F.mes.value) &&
    (F.resp.value === "Todos" || t.responsable === F.resp.value) &&
    (F.maq.value === "Todas" || t.maquina === F.maq.value) &&
    (F.grupo.value === "Todos" || t.grupo === F.grupo.value) &&
    (F.estado.value === "Todos" || (F.estado.value === "Pendiente" ? t.cumplimiento === 0
      : F.estado.value === "Completado" ? t.cumplimiento === 100 : t.cumplimiento > 0 && t.cumplimiento < 100)) &&
    (!q || `${t.descripcion} ${t.maquina ?? ""} MTO.LA CAMPANA ${t.grupo} ${t.mes}`.toLowerCase().includes(q))
  ).sort((a, b) => (ui.orden === "asc" ? 1 : -1) * (a.fecha_ini < b.fecha_ini ? -1 : a.fecha_ini > b.fecha_ini ? 1 : a.id - b.id));
}
$("pmFiltros").oninput = () => { ui.pagina = 1; pintar(); };
$("btnLimpiar").onclick = () => { $("pmFiltros").reset(); pintarFiltros(); ui.pagina = 1; pintar(); };

// ---------- PINTAR ----------
function pintar() {
  const lista = filtradas();
  $("pmSub").textContent = `01-07-26 al 30-06-27 · ${tareas.length} tareas`;
  $("pmResultados").textContent = `${lista.length} resultados`;
  pintarKpis();
  pintarMeses();
  $("pmVista").innerHTML = ui.vista === "lista" ? vistaLista(lista) : ui.vista === "gantt" ? vistaGantt(lista) : vistaMaquina();
  pintarIconos($("pmVista"));
  if (ui.vista === "lista") etiquetar($("pmVista").querySelector("table"));   // en el celular las filas son tarjetas
  if ($("pmMesGantt")) $("pmMesGantt").value = ui.mesGantt;
}

function pintarKpis() {
  const n = tareas.length, pend = tareas.filter((t) => t.cumplimiento === 0).length,
    proc = tareas.filter((t) => t.cumplimiento > 0 && t.cumplimiento < 100).length,
    comp = tareas.filter((t) => t.cumplimiento === 100).length,
    avance = n ? Math.round(tareas.reduce((s, t) => s + t.cumplimiento, 0) / n) : 0,
    prox = tareas.filter((t) => { const d = (dia(t.fecha_ini) - dia(HOY)) / diaMs; return d >= 0 && d <= 7 && t.cumplimiento < 100; }).length,
    venc = tareas.filter((t) => t.fecha_fin < HOY && t.cumplimiento < 100).length;
  const kpi = (titulo, valor, sub, color, marca) => `<div class="pm-kpi${marca ? " " + marca : ""}">
    <span>${titulo}</span><b style="${marca ? "color:" + color : ""}">${valor}<i style="background:${color}"></i></b><small>${sub}</small></div>`;
  $("pmKpis").innerHTML = kpi("Total tareas", n, "Programa del año", "#1d1d1d") +
    kpi("Pendientes", pend, `${n ? Math.round(pend / n * 100) : 0}% del total`, "#e2231a") +
    kpi("En proceso", proc, "1-99%", "#d9730d") +
    kpi("Completadas", comp, `${n ? Math.round(comp / n * 100) : 0}% del total`, "#1e8e4a", "ok") +
    kpi("% Avance", avance + "%", "promedio global", "#1d1d1d") +
    kpi("Próx. 7 días", prox, "por vencer", "#b37f00") +
    kpi("Vencidas", venc, "requiere acción", "#e2231a", venc ? "alerta" : "");
}

function pintarMeses() {
  const meses = MESES.map((m) => ({ m, n: tareas.filter((t) => t.mes === m).length, c: tareas.filter((t) => t.mes === m && t.cumplimiento === 100).length }));
  const max = Math.max(...meses.map((x) => x.n), 1);
  $("pmMeses").innerHTML = meses.map((x) => `<div class="pm-mes"><span class="mono">${CORTO[x.m]}</span>
    <div class="pm-barra"><div style="width:${x.n / max * 100}%"></div><b>${x.n}</b></div><span class="mono">${x.c}/${x.n}</span></div>`).join("");
  $("pmAviso").innerHTML = `<span class="ico" data-icono="info"></span><span>Los cambios quedan guardados para todos. Para un reporte use <b>CSV filtrado</b>. Vencidas calculadas al ${HOY}.</span>`;
  $("pmGrupos").innerHTML = `<p class="mono">LA CAMPANA · ACERO</p><b>Programa directo: fechas, máquina y cumplimiento.</b>
    <div>${["F.V.", "E.A."].map((g) => `<div><span>Grupo ${g}</span><b>${tareas.filter((t) => t.grupo === g).length} tareas</b></div>`).join("")}</div>`;
  pintarIconos($("pmAviso"));
}

const pct = (t) => `<span class="pm-pct ${pctClase(t.cumplimiento)}">${t.cumplimiento}%</span>`;
function vistaLista(lista) {
  const paginas = Math.ceil(lista.length / POR_PAGINA) || 1;
  ui.pagina = Math.min(ui.pagina, paginas);
  const filas = lista.slice((ui.pagina - 1) * POR_PAGINA, ui.pagina * POR_PAGINA).map((t) => `<tr class="pm-fila ${estadoDe(t)}" data-id="${t.id}">
    <td class="mono">${t.fecha_ini}</td><td class="mono">${t.fecha_fin}</td>
    <td><span class="pm-maq">${esc(t.maquina || "—")}</span></td>
    <td class="pm-desc" title="${esc(t.descripcion)}">${esc(t.descripcion)}</td>
    <td title="${esc(t.responsable)}"><i class="pm-punto" style="background:${COLOR[t.responsable] ?? "#1d1d1d"}"></i>${esc(iniciales(t.responsable))}</td>
    <td>${esc(t.grupo)}</td>
    <td><div class="pm-cumpl"><input type="range" min="0" max="100" value="${t.cumplimiento}" data-cumpl aria-label="Cumplimiento"${puedeEditar ? "" : " disabled"}>${pct(t)}</div></td>
    <td>${t.mes}</td>
    <td>${puedeEditar ? `<div class="pm-acc">
      <button type="button" class="pm-b osc" data-hecha title="Marcar 100%" aria-label="Marcar 100%"><span class="ico" data-icono="chulo"></span></button>
      <button type="button" class="pm-b" data-editar title="Editar" aria-label="Editar"><span class="ico" data-icono="firma"></span></button>
      <button type="button" class="pm-b rojo" data-borrar title="Eliminar" aria-label="Eliminar"><span class="ico" data-icono="basura"></span></button></div>` : ""}</td></tr>`).join("");
  return `<div class="card pm-tabla"><div class="table-wrap"><table class="tabla">
    <thead><tr><th><button type="button" class="pm-orden" data-orden>Fecha ini ${ui.orden === "asc" ? "↑" : "↓"}</button></th><th>Fecha fin</th><th>Máquina</th>
      <th>Descripción</th><th>Resp.</th><th>Grp</th><th>Cumplimiento</th><th>Mes</th><th>${puedeEditar ? "Acciones" : ""}</th></tr></thead>
    <tbody>${filas || `<tr><td colspan="9" class="vacio">${tareas.length ? "No hay tareas con estos filtros." : "Todavía no hay tareas en el programa. Créelas con <b>Nueva tarea</b>."}</td></tr>`}</tbody></table></div>
    <div class="pm-pie mono"><span>${lista.length} tareas · pág ${ui.pagina}/${paginas}</span><div>
      <button type="button" class="pm-b" data-pag="-1"${ui.pagina <= 1 ? " disabled" : ""} aria-label="Página anterior">‹</button>
      <button type="button" class="pm-b" data-pag="1"${ui.pagina >= paginas ? " disabled" : ""} aria-label="Página siguiente">›</button></div></div></div>`;
}

function vistaGantt(lista) {
  const enMes = ui.mesGantt === "Todos" ? lista : lista.filter((t) => t.mes === ui.mesGantt);
  const filas = enMes.slice(0, MAX_GANTT).map((t) => {
    const ini = dia(t.fecha_ini), fin = dia(t.fecha_fin) + diaMs,
      izq = Math.max(0, (ini - INICIO) / LARGO * 100), ancho = Math.max(0.6, (fin - ini) / LARGO * 100);
    const fondo = estadoDe(t) === "vencida" ? "#e2231a" : COLOR[t.responsable] ?? "#1d1d1d";
    return `<div class="pm-g-fila"><div class="pm-g-nombre mono">${esc(t.maquina || "GENERAL")} — ${esc(t.descripcion.slice(0, 32))}</div>
      <div class="pm-g-pista"><div class="pm-g-barra" data-tip="${t.id}" style="left:${izq}%;width:${ancho}%;background:${fondo};opacity:${t.cumplimiento === 100 ? .5 : 1}">${ancho > 4 ? t.cumplimiento + "%" : ""}</div></div></div>`;
  }).join("");
  return `<div class="card pm-gantt">
    <div class="pm-g-cab"><b class="mono">GANTT 01-07-26 → 30-06-27</b>
      <select id="pmMesGantt" aria-label="Mes del Gantt">${opciones([{ v: "Todos", t: "Todos los meses" }, ...MESES.map((m) => ({ v: m, t: CORTO[m] }))])}</select>
      <div class="pm-leyenda">${RESPONSABLES.map((r) => `<span><i class="pm-raya" style="background:${COLOR[r]}"></i>${r}</span>`).join("")}</div></div>
    <div class="pm-g-marco"><div class="pm-g-meses mono">${MESES.map((m) => `<div>${CORTO[m]}</div>`).join("")}</div>
      <div class="pm-g-filas">${filas || `<p class="vacio">${tareas.length ? "No hay tareas con estos filtros." : "Todavía no hay tareas en el programa."}</p>`}
      ${enMes.length > MAX_GANTT ? `<p class="pm-g-mas mono">Mostrando ${MAX_GANTT} de ${enMes.length} — use el filtro de mes para enfocar</p>` : ""}</div></div></div>`;
}

function vistaMaquina() {
  const grupos = new Map();
  tareas.forEach((t) => { const k = t.maquina?.trim() || "SIN MÁQUINA / PUENTE GRÚA"; grupos.set(k, [...(grupos.get(k) ?? []), t]); });
  if (!tareas.length) return `<div class="card"><p class="vacio">Todavía no hay tareas en el programa.${puedeEditar ? " Créelas con <b>Nueva tarea</b>." : ""}</p></div>`;
  return `<div class="pm-maquinas">${[...grupos].sort((a, b) => b[1].length - a[1].length).map(([m, ts]) => {
    const abierta = ui.maqAbierta === m, hechas = ts.filter((t) => t.cumplimiento === 100).length, p = Math.round(hechas / ts.length * 100);
    return `<div class="card pm-maq-card${abierta ? " abierta" : ""}">
      <button type="button" class="pm-maq-cab" data-maq="${esc(m)}" aria-expanded="${abierta}">
        <span class="pm-maq-ico"><span class="ico" data-icono="caja"></span></span>
        <span><b>${esc(m)}</b><small class="mono">${ts.length} tareas · ${hechas} hechas · ${p}%</small><i class="pm-progreso"><i style="width:${p}%"></i></i></span>
        <span class="pm-maq-ver mono">${abierta ? "OCULTAR" : "VER"}</span></button>
      ${abierta ? `<div class="pm-maq-lista">${ts.slice(0, MAX_MAQUINA).map((t) => `<div class="pm-maq-item" data-id="${t.id}">
        <span class="mono">${t.fecha_ini}</span><span class="pm-desc">${esc(t.descripcion)}</span>${pct(t)}
        ${puedeEditar ? `<button type="button" class="pm-b osc" data-alternar title="${t.cumplimiento === 100 ? "Volver a 0%" : "Marcar 100%"}" aria-label="${t.cumplimiento === 100 ? "Volver a 0%" : "Marcar 100%"}"><span class="ico" data-icono="chulo"></span></button>` : ""}</div>`).join("")}</div>` : ""}</div>`;
  }).join("")}</div>`;
}

// ---------- ACCIONES ----------
document.querySelectorAll(".pm-toggle [data-vista]").forEach((b) => b.onclick = () => {
  ui.vista = b.dataset.vista;
  document.querySelectorAll(".pm-toggle [data-vista]").forEach((x) => x.setAttribute("aria-selected", x === b));
  pintar();
});

async function guardar(id, cambios) {
  const { data, error } = await db.from("programa_mantenimiento").update(cambios).eq("id", id).select().single();
  if (error) { aviso("No se guardó: " + error.message, true); pintar(); return false; }
  tareas = tareas.map((t) => t.id === id ? data : t);
  pintar();
  return true;
}

$("pmVista").onclick = async (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const id = Number(b.closest("[data-id]")?.dataset.id), t = tareas.find((x) => x.id === id);
  if (b.dataset.pag) { ui.pagina += Number(b.dataset.pag); return pintar(); }
  if (b.hasAttribute("data-orden")) { ui.orden = ui.orden === "asc" ? "desc" : "asc"; return pintar(); }
  if (b.dataset.maq != null) { ui.maqAbierta = ui.maqAbierta === b.dataset.maq ? null : b.dataset.maq; return pintar(); }
  if (b.hasAttribute("data-hecha")) return guardar(id, { cumplimiento: 100 });
  if (b.hasAttribute("data-alternar")) return guardar(id, { cumplimiento: t.cumplimiento === 100 ? 0 : 100 });
  if (b.hasAttribute("data-editar")) return abrirTarea(t);
  if (b.hasAttribute("data-borrar")) {
    if (!confirm(`¿Eliminar del programa la tarea "${t.descripcion}"${t.maquina ? " de " + t.maquina : ""}? No se puede deshacer.`)) return;
    const { error } = await db.from("programa_mantenimiento").delete().eq("id", id);
    if (error) return aviso("No se eliminó: " + error.message, true);
    tareas = tareas.filter((x) => x.id !== id);
    pintarFiltros(); pintar(); aviso("Tarea eliminada");
  }
};
// El número cambia mientras se arrastra; se guarda al soltar
$("pmVista").oninput = (e) => {
  if (!e.target.matches("[data-cumpl]")) return;
  const s = e.target.nextElementSibling, v = Number(e.target.value);
  s.textContent = v + "%"; s.className = "pm-pct " + pctClase(v);
};
$("pmVista").onchange = (e) => {
  if (e.target.matches("[data-cumpl]")) guardar(Number(e.target.closest("[data-id]").dataset.id), { cumplimiento: Number(e.target.value) });
  if (e.target.id === "pmMesGantt") { ui.mesGantt = e.target.value; pintar(); }
};

// Tooltip del Gantt
const tip = $("pmTooltip");
$("pmVista").onmousemove = (e) => {
  const b = e.target.closest("[data-tip]");
  if (!b) return tip.classList.add("hidden");
  const t = tareas.find((x) => x.id === Number(b.dataset.tip));
  tip.innerHTML = `<b>${esc(t.descripcion)}</b><br>${esc(t.maquina || "—")} · ${esc(t.responsable)} · ${t.fecha_ini} → ${t.fecha_fin} · ${t.cumplimiento}%`;
  tip.classList.remove("hidden");
  tip.style.left = Math.min(e.clientX + 12, innerWidth - 340) + "px"; tip.style.top = e.clientY + 12 + "px";
};
$("pmVista").onmouseleave = () => tip.classList.add("hidden");

// ---------- NUEVA / EDITAR ----------
const ft = $("formTarea");
ft.responsable.innerHTML = opciones(RESPONSABLES);
ft.cumplimiento.oninput = () => $("valCumpl").textContent = ft.cumplimiento.value + "%";
ft.maquina.oninput = () => { const p = ft.maquina.selectionStart; ft.maquina.value = ft.maquina.value.toUpperCase(); ft.maquina.setSelectionRange(p, p); };
function abrirTarea(t) {
  ui.editando = t ?? null;
  ft.reset();
  $("dlgTitulo").textContent = t ? "Editar tarea" : "Nueva tarea";
  $("btnGuardarTarea").textContent = t ? "Guardar" : "Crear tarea";
  $("campoCumpl").hidden = !t;
  const v = t ?? { descripcion: "", maquina: "", responsable: RESPONSABLES[0], fecha_ini: HOY, dias: 1, grupo: "F.V.", cumplimiento: 0 };
  for (const k of ["descripcion", "maquina", "responsable", "fecha_ini", "dias", "grupo", "cumplimiento"]) ft[k].value = v[k] ?? "";
  $("valCumpl").textContent = v.cumplimiento + "%";
  $("dlgTarea").showModal();
}
$("btnNueva").onclick = () => abrirTarea();
$("btnCancelar").onclick = () => $("dlgTarea").close();
ft.onsubmit = async (e) => {
  e.preventDefault();
  const datos = { descripcion: ft.descripcion.value.trim(), maquina: ft.maquina.value.trim() || null, responsable: ft.responsable.value,
    fecha_ini: ft.fecha_ini.value, dias: Number(ft.dias.value) || 1, grupo: ft.grupo.value };
  if (!datos.descripcion) return ft.descripcion.reportValidity();
  $("btnGuardarTarea").disabled = true;
  if (ui.editando) {
    const ok = await guardar(ui.editando.id, { ...datos, cumplimiento: Number(ft.cumplimiento.value) });
    $("btnGuardarTarea").disabled = false;
    if (!ok) return;
  } else {
    // El mes del programa sale del mes de la fecha de inicio
    datos.mes = MES_DE_NUMERO[Number(datos.fecha_ini.slice(5, 7)) - 1];
    const { data, error } = await db.from("programa_mantenimiento").insert(datos).select().single();
    $("btnGuardarTarea").disabled = false;
    if (error) return aviso("No se creó la tarea: " + error.message, true);
    tareas = [data, ...tareas]; ui.pagina = 1;
  }
  $("dlgTarea").close();
  pintarFiltros(); pintar();
  aviso(ui.editando ? "Tarea guardada" : "Tarea creada");
};

// ---------- CSV ----------
function bajarCsv(nombre, filas) {
  const csv = filas.map((f) => f.map((v) => /[",\n;]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : v ?? "").join(",")).join("\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" })), download: nombre });
  a.click(); URL.revokeObjectURL(a.href);
}
$("btnCsv").onclick = () => bajarCsv(`mantenimiento_filtrado_${HOY}.csv`, [
  ["Fecha Ini", "Fecha Fin", "Máquina", "Descripción", "Responsable", "Grupo", "Cumplimiento", "Mes", "Días"],
  ...filtradas().map((t) => [t.fecha_ini, t.fecha_fin, t.maquina, t.descripcion, t.responsable, t.grupo, t.cumplimiento, t.mes, t.dias])]);
$("btnResumen").onclick = () => bajarCsv("resumen_mantenimiento_la_campana.csv", [
  ["Mes", "Total Tareas", "Completadas", "Pendientes", "% Avance"],
  ...MESES.map((m) => { const ts = tareas.filter((t) => t.mes === m), c = ts.filter((t) => t.cumplimiento === 100).length;
    return [m, ts.length, c, ts.length - c, (ts.length ? Math.round(c / ts.length * 100) : 0) + "%"]; })]);
