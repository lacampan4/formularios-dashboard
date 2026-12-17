// =====================================================================
//  REGISTRO: OT (FO-OPE-001), OS (FO-OPE-002), ATS (FR-SST-011), Permiso (FR-SST-039)
// =====================================================================
const FORMS = ["OT", "OS", "ATS", "Permiso"];
const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }); // AAAA-MM-DD

// ---------------- Lectura de campos ----------------
const valor = (el) => {
  if (el.type === "checkbox") return el.checked;  // casilla de stock de la OS (sql/32_os_libras_stock.sql)
  const v = el.value.trim();
  if (v === "") return null;
  if (el.dataset.tipo === "num") return Number(v);
  if (el.dataset.tipo === "pesos") return aPesos(v);
  if (el.dataset.tipo === "bool") return v === "true";
  return v;
};
// Campos del encabezado (con name, fuera de las tablas). Checkbox con value propio = lista (tipos del permiso).
function datos(form) {
  const d = {};
  for (const el of form.elements) {
    if (!el.name || el.name.startsWith("x-") || el.closest(".tabla")) continue;
    if (el.closest(".perm") && !form.classList.contains("perm")) continue;   // el permiso dentro del ATS va en "permiso"
    if (el.type === "checkbox") {
      if (el.value === "on") d[el.name] = el.checked;
      else (d[el.name] ??= []).push(...(el.checked ? [el.value] : []));
    } else if (el.type === "radio") { if (el.checked) d[el.name] = el.value; else d[el.name] ??= null; }
    else d[el.name] = valor(el);
  }
  return d;
}
const filas = (tabla) => [...tabla.tBodies[0].rows].map((tr) =>
  Object.fromEntries([...tr.querySelectorAll("[data-k]")].map((el) => [el.dataset.k, valor(el)])));

function agregarFila(tabla) {
  tabla.tBodies[0].append($("fila-" + tabla.dataset.fila).content.cloneNode(true));
  etiquetar(tabla);
}
// Costo total de cada ítem = cantidad × costo unitario, y total de la orden, en vivo.
// La base lo vuelve a calcular al guardar (sql/13_os_total_sin_fotos.sql); esto es solo para verlo.
function totalesOS() {
  for (const tr of $("formOS").querySelector(".tabla").tBodies[0].rows) {
    const [cant, unit] = ["cantidad", "costo_unitario"].map((k) => valor(tr.querySelector(`[data-k=${k}]`)));
    tr.querySelector("[data-k=costo_total]").value = cant != null && unit != null ? Math.round(cant * unit * 100) / 100 : "";
  }
  const totales = [...$("formOS").querySelectorAll(".tabla [data-k=costo_total]")].map(valor).filter((v) => v != null);
  $("osTotal").textContent = totales.length ? pesos(totales.reduce((s, v) => s + v, 0)) : "—";
}
$("formOS").addEventListener("input", totalesOS);

function reiniciar(form) {
  form.reset();
  form.querySelectorAll(".tabla").forEach((t) => { t.tBodies[0].innerHTML = ""; agregarFila(t); });
  form.querySelectorAll(".alerta").forEach((a) => a.classList.add("hidden"));
  if (form.fecha_apertura) form.fecha_apertura.value = hoy();
  if (form.id === "formATS") { $("atsCoord").required = false; $("lblCoord").classList.remove("req"); }
  permisos.forEach((r) => { P(r, "bloqueElectrico").hidden = true; mostrarSeccionesPermiso(r); });
  $("otMaquina").onchange();
  totalesOS();
}

// Guarda con el botón bloqueado; los errores de la base de datos se muestran tal cual.
async function guardar(form, accion) {
  const m = form.querySelector(".msg");
  if (!form.reportValidity()) return msg(m, "Revise los campos marcados.", "error");
  const btn = form.querySelector(".btn-guardar");
  btn.disabled = true; msg(m, "Guardando...");
  try {
    const texto = await accion();
    msg(m, ""); aviso(texto); reiniciar(form); cargarListas();
  } catch (e) {
    msg(m, e.message, "error");
  }
  btn.disabled = false;
}
const ok = ({ data, error }) => { if (error) throw error; return data; };

// ---------------- Pestañas ----------------
FORMS.forEach((f) => $("tab" + f).onclick = () => FORMS.forEach((g) => {
  $("tab" + g).setAttribute("aria-selected", f === g);
  $("form" + g).classList.toggle("hidden", f !== g);
}));

// Agregar / quitar filas (deja siempre una) y limpiar. closest(): el clic puede caer en el ícono del botón.
document.addEventListener("click", (e) => {
  const agregar = e.target.closest("[data-agregar]"), quitar = e.target.closest("[data-quitar]"), limpiar = e.target.closest("[data-limpiar]");
  if (agregar) agregarFila(agregar.closest(".bloque").querySelector(".tabla")); // la tabla de su propia sección
  if (quitar) { const tb = quitar.closest("tbody"); if (tb.rows.length > 1) quitar.closest("tr").remove(); totalesOS(); }
  if (limpiar && confirm("¿Borrar todo lo escrito en este formulario?")) { reiniciar(limpiar.form); msg(limpiar.form.querySelector(".msg"), ""); }
});

// ---------------- Catálogos fijos ----------------
$("dl-personas").innerHTML = opciones(PERSONAS);
let editando = null; // máquina que el admin está editando (modoMaquina)
let esAdmin = false; // solo el admin ve "+ Nueva máquina" y "+ Nuevo código"; la base de datos también lo exige
// Máquinas: tabla maquinas (sql/17_cierre_roles_maquinas.sql). Mientras no exista, la lista fija de config.js.
let maquinas = MAQUINAS.map((nombre) => ({ nombre, linea: LINEA_DE_MAQUINA[nombre] ?? null }));
const lineaDe = (nombre) => maquinas.find((m) => m.nombre === nombre)?.linea;
// "+ Nueva máquina" (solo admin) de primero, como "+ Nuevo código"; "OTRO" al final, sin campo para escribir cuál
// (escrita a mano, la misma máquina salía repetida en el dashboard: sql/36 y 38). Si falta una, la agrega el admin.
// OTRO solo en la OT; SST y MANTENIMIENTO solo en la OS (sql/51 y 55), ambos al final
const SOLO_OS = ["SST", "MANTENIMIENTO"];   // máquinas que solo salen en la OS (sql/51 y 55)
const sinOtro = () => maquinas.map((m) => m.nombre).filter((n) => n !== "OTRO" && !SOLO_OS.includes(n));
function pintarMaquinas(v = $("otMaquina").value) {
  $("otMaquina").innerHTML = opciones([], "Seleccione") + (esAdmin ? `<option value="nueva">+ Nueva máquina</option>` : "") +
    opciones([...sinOtro(), "OTRO"]);
  $("otMaquina").value = v;
  // OS: solo máquinas de la lista (sql/28_os_maquina_lista.sql); las agrega el admin desde la OT
  const html = opciones([...sinOtro(), ...SOLO_OS], "Seleccione");   // en la OS no va OTRO
  $("fila-os").content.querySelector(".sel-maquina").innerHTML = html;
  $("formOS").querySelectorAll(".sel-maquina").forEach((s) => { const x = s.value; s.innerHTML = html; s.value = x; });
}
async function cargarMaquinas() {
  const { data, error } = await db.from("maquinas").select("nombre, linea").order("nombre");
  if (!error) maquinas = data;
  pintarMaquinas();
}
pintarMaquinas();

// Menú de máquinas con submenús: las que empiezan con la misma palabra (MONTACARGAS …) salen juntas en un
// submenú. Con mouse se abre al lado al pasar por encima; en el celular (o pantalla angosta) se toca el grupo y la
// lista cambia a sus máquinas, con "‹ Volver". El <select> sigue guardando el valor (validación y teclado).
const menuMaq = document.createElement("div");
menuMaq.className = "menu-maq"; menuMaq.hidden = true; menuMaq.setAttribute("role", "menu");
const subMaq = menuMaq.cloneNode(); subMaq.classList.add("sub");
document.body.append(menuMaq, subMaq);
let selMaq = null, toque = null;
const tactil = () => !matchMedia("(hover: hover)").matches;
const angosto = () => tactil() || innerWidth <= 700;
const abajo = () => innerWidth <= 700 ? 84 : 8;   // en el celular, encima del menú de abajo
const cerrarMenuMaq = () => { menuMaq.hidden = subMaq.hidden = true; selMaq = null; };
const itemMaq = (o) => `<button type="button" role="menuitem" data-v="${esc(o.value)}"${o.value === selMaq.value ? ' aria-current="true"' : ""}>${esc(o.text)}</button>`;
function abrirMenuMaq(sel) {
  selMaq = sel;
  const ops = [...sel.options], palabra = (o) => o.value && o.value !== "nueva" ? o.text.split(/\s+/)[0].toUpperCase() : null;
  const cuenta = {}; ops.forEach((o) => { const p = palabra(o); if (p) cuenta[p] = (cuenta[p] ?? 0) + 1; });
  const hechos = new Set();
  menuMaq.innerHTML = ops.map((o) => {
    const p = palabra(o);
    if (!p || cuenta[p] < 2) return itemMaq(o);
    if (hechos.has(p)) return "";
    hechos.add(p);
    return `<button type="button" role="menuitem" aria-haspopup="true" class="maq-grupo" data-grupo="${esc(p)}">${esc(p)} (${cuenta[p]})<span aria-hidden="true">›</span></button>`;
  }).join("");
  // Debajo del campo; si no cabe y arriba hay más espacio, encima
  const r = sel.getBoundingClientRect(), debajo = innerHeight - abajo() - r.bottom - 4, encima = r.top - 12;
  Object.assign(menuMaq.style, { left: "0px", top: "0px", minWidth: Math.min(r.width, innerWidth - 16) + "px", maxHeight: Math.max(debajo, encima) + "px" });
  subMaq.hidden = true; menuMaq.hidden = false;
  const h = menuMaq.offsetHeight, w = menuMaq.offsetWidth;
  menuMaq.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  menuMaq.style.top = (h > debajo && encima > debajo ? r.top - 4 - h : r.bottom + 4) + "px";
}
function abrirSubMaq(btn) {
  menuMaq.querySelectorAll(".maq-grupo").forEach((b) => b.classList.toggle("activo", b === btn));
  const items = [...selMaq.options].filter((o) => o.value && o.text.split(/\s+/)[0].toUpperCase() === btn.dataset.grupo).map(itemMaq).join("");
  subMaq.innerHTML = items;
  Object.assign(subMaq.style, { minWidth: "", maxHeight: "", left: "0px", top: "0px" });
  subMaq.hidden = false;
  const r = btn.getBoundingClientRect(), w = subMaq.offsetWidth;
  if (angosto() || (r.right + w > innerWidth && r.left - w < 0)) {   // sin espacio al lado: tapa la lista, con Volver
    subMaq.insertAdjacentHTML("afterbegin", `<button type="button" class="maq-volver">‹ Volver</button>`);
    const m = menuMaq.getBoundingClientRect();
    Object.assign(subMaq.style, { left: m.left + "px", top: m.top + "px", minWidth: m.width + "px", maxHeight: menuMaq.style.maxHeight });
    return;
  }
  Object.assign(subMaq.style, { left: (r.right + w > innerWidth ? r.left - w : r.right) + "px", top: Math.max(8, Math.min(r.top, innerHeight - subMaq.offsetHeight - 8)) + "px" });
}
const tocarSel = (sel) => selMaq === sel ? cerrarMenuMaq() : abrirMenuMaq(sel);
document.addEventListener("mousedown", (e) => {
  const sel = e.target.closest("#otMaquina, .sel-maquina");
  if (sel && e.button === 0 && !sel.disabled) { e.preventDefault(); sel.focus(); return tocarSel(sel); }
  if (!e.target.closest(".menu-maq")) cerrarMenuMaq();
});
// Celular: el toque abre este menú en vez de la lista del teléfono; si el dedo se movió, era para desplazarse
document.addEventListener("touchstart", (e) => { const t = e.touches[0]; toque = { x: t.clientX, y: t.clientY }; }, { passive: true });
document.addEventListener("touchend", (e) => {
  const sel = e.target.closest?.("#otMaquina, .sel-maquina"), t = e.changedTouches[0];
  if (!sel || sel.disabled || (toque && Math.hypot(t.clientX - toque.x, t.clientY - toque.y) > 10)) return;
  e.preventDefault(); tocarSel(sel);
});
menuMaq.addEventListener("mouseover", (e) => {
  const b = e.target.closest("button");
  if (!b || angosto() || (!subMaq.hidden && subMaq.querySelector(".maq-volver"))) return;
  if (b.classList.contains("maq-grupo")) abrirSubMaq(b);
  else { subMaq.hidden = true; menuMaq.querySelectorAll(".maq-grupo.activo").forEach((g) => g.classList.remove("activo")); }
});
[menuMaq, subMaq].forEach((m) => m.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.classList.contains("maq-volver")) { subMaq.hidden = true; subMaq.innerHTML = ""; return; }
  if (b.classList.contains("maq-grupo")) return abrirSubMaq(b);
  const sel = selMaq;
  sel.value = b.dataset.v; cerrarMenuMaq();
  if (!tactil()) sel.focus();   // en el celular, enfocar el select abriría la lista del teléfono
  sel.dispatchEvent(new Event("change", { bubbles: true })); sel.dispatchEvent(new Event("input", { bubbles: true }));
}));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && selMaq) { const s = selMaq; cerrarMenuMaq(); s.focus(); } });
addEventListener("resize", () => { if (!tactil()) cerrarMenuMaq(); });   // en el celular la barra del navegador cambia el alto
addEventListener("scroll", (e) => { if (!e.target.closest?.(".menu-maq")) cerrarMenuMaq(); }, true);

$("osArea").innerHTML = opciones([...FRENTES.map((f) => ({ v: f.area, t: `${f.area} (${f.frente})` })),
  ...AREAS_SOLO_OS.map((a) => ({ v: a, t: a }))], "Seleccione");
const SINO = opciones([{ v: "true", t: "Sí" }, { v: "false", t: "No" }], "—");
// ---------------- Permiso: preguntas del FR-SST-039 completo (config.js, PERMISO_*) ----------------
// Las secciones del permiso van en la pestaña Permiso y, copiadas, dentro del ATS (sql/48): por eso se buscan
// con data-p dentro de su formulario y no por id. Los grupos que no aplican quedan ocultos y deshabilitados (no se exigen).
const P = (raiz, k) => raiz.querySelector(`[data-p="${k}"]`);
const SINA = ["SÍ", "NO", "N/A"];
const fp = $("formPermiso");
P(fp, "tiposPermiso").innerHTML = Object.entries(TIPOS_PERMISO).map(([v, t]) => `<label class="check"><input type="checkbox" name="tipos" value="${v}"> ${esc(t)}</label>`).join("");
P(fp, "permGeneralidades").innerHTML = PERMISO_GENERALIDADES.map((t, i) => pregunta(`x-g-${i}`, t, SINA)).join("");
P(fp, "permEspecificas").innerHTML = PERMISO_ESPECIFICAS.map((g, gi) => `<fieldset class="grupo" data-tipos="${g.tipos.join(" ")}" hidden disabled>
  <h4>${esc(g.titulo)}</h4>${g.items.map((t, i) => pregunta(`x-e-${gi}-${i}`, t, SINA)).join("")}</fieldset>`).join("");
P(fp, "equiposCaliente").innerHTML = PERMISO_CALIENTE.map((q, qi) => `<label class="check"><input type="checkbox" name="x-eq" value="${qi}"> ${esc(q.titulo)}</label>`).join("");
P(fp, "permCaliente").innerHTML = PERMISO_CALIENTE.map((q, qi) => `<fieldset class="grupo" data-equipo="${qi}" hidden disabled>
  <h4>Lista de verificación: ${esc(q.titulo)}</h4>${listaEquipo(q, qi)}</fieldset>`).join("");
const cierre = (lado) => PERMISO_CIERRE[lado].map((t, i) => `<label class="campo"><span>${esc(t)}</span>
  <select name="x-k${lado}-${i}"><option value="">Pendiente</option><option>SÍ</option><option>NO</option></select></label>`).join("");
P(fp, "cierreTrabajador").innerHTML = cierre("trabajador");
P(fp, "cierreSst").innerHTML = cierre("sst");
P(fp, "eppLista").innerHTML = EPP.map((e) => `<label class="campo"><span class="req">${esc(e)}</span><select data-epp="${esc(e)}" data-tipo="bool" required>${SINO}</select></label>`).join("");

// El ATS lleva el permiso completo (sql/48), después de "1. Fechas y responsables" (sql/49): las mismas secciones, sin la OT ni el ATS relacionado
const atsPerm = Object.assign(document.createElement("fieldset"), { className: "perm" });
atsPerm.innerHTML = `<div class="page-head" style="margin-top:8px"><span class="ico ico-lg" data-icono="escudo"></span>
  <div><h2>Permiso de Trabajo Tareas de Alto Riesgo</h2><p>FR-SST-039 · Versión 1 · Área de Mantenimiento, con las listas de chequeo de cada herramienta</p></div></div>`;
fp.querySelectorAll(":scope > section.bloque").forEach((sec) => {
  const c = sec.cloneNode(true);
  c.querySelectorAll("[name=ot_id], [name=ats_id], [name=vigente_hasta]").forEach((el) => el.closest("label").remove());
  const h = c.querySelector("h3.seccion").lastChild;
  h.textContent = h.textContent.replace(/^(\d+)\./, (_, n) => `${Number(n) + 1}.`);   // sigue la numeración del ATS (1)
  atsPerm.append(c);
});
$("formATS").querySelector(".acciones").before(atsPerm);
const permisos = [fp, atsPerm];

// Muestra las medidas específicas de cada tipo marcado y, en trabajo en caliente, la lista de cada equipo elegido
function mostrarSeccionesPermiso(r) {
  const tipos = [...r.querySelectorAll("[name=tipos]:checked")].map((c) => c.value);
  r.querySelectorAll("[data-p=permEspecificas] [data-tipos]").forEach((g) => g.hidden = g.disabled = !g.dataset.tipos.split(" ").some((t) => tipos.includes(t)));
  P(r, "notaEspecificas").hidden = tipos.length > 0;
  const caliente = tipos.includes("caliente");
  P(r, "bloqueCaliente").hidden = !caliente;
  r.querySelectorAll("[name=x-eq]").forEach((c) => c.disabled = !caliente);
  r.querySelectorAll("[data-p=permCaliente] [data-equipo]").forEach((g) =>
    g.hidden = g.disabled = !(caliente && r.querySelector(`[name=x-eq][value="${g.dataset.equipo}"]`).checked));
}

// Vigencia del permiso ("válido hasta"): después de la fecha y hora de inicio, sin máximo.
// La del ATS no se escribe: la pone la base al guardar y lo cierra a las 24 h (sql/29_ats_vencimiento.sql).
const local = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);  // formato de datetime-local
const campo = (r, n) => r.querySelector(`[name="${n}"]`);
function vigenciaPermiso(r) {
  const v = campo(r, "vigente_hasta"), fe = campo(r, "fecha_ejecucion").value, hi = campo(r, "hora_inicio").value;
  if (!v) return;   // el ATS no lo tiene: vale 24 h desde que se guarda
  const inicio = fe && hi ? new Date(`${fe}T${hi}`) : null;
  v.min = inicio ? local(new Date(inicio.getTime() + 6e4)) : "";
  const fin = v.value ? new Date(v.value) : null;
  v.setCustomValidity(inicio && fin && fin <= inicio ? "La vigencia debe terminar después del inicio" : "");
}
permisos.forEach((r) => {
  r.addEventListener("input", (e) => { if (["fecha_ejecucion", "hora_inicio", "vigente_hasta"].includes(e.target.name)) vigenciaPermiso(r); });
  r.addEventListener("change", (e) => {
    if (e.target.name === "x-eq") mostrarSeccionesPermiso(r);
    if (e.target.name !== "tipos") return;
    // Riesgo eléctrico: marcar energizado/desenergizado
    const electrico = r.querySelector("[name=tipos][value=electrico]").checked;
    P(r, "bloqueElectrico").hidden = !electrico;
    r.querySelectorAll("[name=metodo_electrico]").forEach((x) => x.required = electrico);
    r.querySelector("[name=tipos]").setCustomValidity("");
    mostrarSeccionesPermiso(r);
  });
});

$("fila-os").content.querySelector(".sel-medida").innerHTML = opciones(MEDIDAS, "—");

// ---------------- Reglas en pantalla ----------------
// "+ Nueva máquina": muestra el campo para agregarla; mientras esté elegida no se puede guardar
$("otMaquina").onchange = () => {
  const v = $("otMaquina").value, nueva = v === "nueva";
  modoMaquina(null);
  $("nuevaMaquina").hidden = !nueva;
  $("editarMaquinaBox").hidden = !(esAdmin && v !== "OTRO" && maquinas.some((m) => m.nombre === v));
  $("otMaquina").setCustomValidity(nueva ? "Agregue la máquina nueva o elija una de la lista" : "");
  if (nueva) $("nmNombre").focus();
  pintarCodigos();
};
// El mismo cuadro sirve para agregar una máquina nueva o editar la elegida (editando = su nombre actual)
function modoMaquina(actual) {
  editando = actual;
  const m = maquinas.find((x) => x.nombre === actual);
  $("nmTitulo").textContent = actual ? "Editar máquina" : "Máquina nueva";
  $("btnAgregarMaquina").lastChild.textContent = actual ? "Guardar cambios" : "Agregar máquina";
  $("nmNombre").value = actual ?? ""; $("nmLinea").value = m?.linea ?? "";
}
$("btnEditarMaquina").onclick = () => {
  modoMaquina($("otMaquina").value);
  $("editarMaquinaBox").hidden = true; $("nuevaMaquina").hidden = false; $("nmNombre").focus();
};
$("btnAgregarMaquina").onclick = async () => {
  if (!$("nmNombre").value.trim()) return $("nmNombre").focus();
  $("btnAgregarMaquina").disabled = true;
  const datos = { nombre: $("nmNombre").value, linea: $("nmLinea").value || null };
  const { data: nombre, error } = editando ? await db.rpc("editar_maquina", { actual: editando, ...datos }) : await db.rpc("agregar_maquina", datos);
  $("btnAgregarMaquina").disabled = false;
  if (error) return aviso(error.message, true);
  const fue = editando;
  await cargarMaquinas();
  $("otMaquina").value = nombre; $("otMaquina").onchange();
  aviso(fue ? `Máquina ${nombre} actualizada` : `Máquina ${nombre} agregada a la lista`);
};
// "+ Nuevo código" (solo admin) abre en esa fila el campo para escribirlo; mientras esté elegido no se puede guardar
$("formOT").addEventListener("change", (e) => {
  const s = e.target.closest(".sel-codigo");
  if (!s) return;
  const nuevo = s.value === "nuevo";
  s.nextElementSibling.hidden = !nuevo;
  s.setCustomValidity(nuevo ? "Agregue el nuevo código o elija uno de la lista" : "");
  if (nuevo) s.nextElementSibling.querySelector("input").focus();
});
$("formOT").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-nuevo-codigo]");
  if (!b) return;
  const input = b.previousElementSibling, s = b.parentElement.previousElementSibling;
  if (!input.value.trim()) return input.focus();
  b.disabled = true;
  const { data: codigo, error } = await db.rpc("agregar_codigo", { descripcion: input.value });
  b.disabled = false;
  if (error) return aviso(error.message, true);
  await cargarCodigos();
  s.value = codigo; input.value = ""; s.dispatchEvent(new Event("change", { bubbles: true }));
  aviso(`Código ${String(codigo).padStart(2, "0")} agregado a la lista`);
});
// En alturas firma el coordinador
// En el ATS con trabajo en alturas firma el coordinador
atsPerm.addEventListener("change", (e) => {
  if (e.target.name !== "tipos") return;
  const alturas = atsPerm.querySelector("[name=tipos][value=alturas]").checked;
  $("atsCoord").required = alturas; $("lblCoord").classList.toggle("req", alturas);
});

// ---------------- Guardar ----------------
$("formOT").onsubmit = (e) => { e.preventDefault(); guardar(e.target, async () => {
  const orden = datos(e.target);
  const numero = ok(await db.rpc("crear_ot", { orden, lineas: filas(e.target.querySelector(".tabla")) }));
  return `${numero} guardada`;
}); };

// OS: al escoger una máquina numerada aparece su número en la misma tarjeta
$("formOS").onsubmit = (e) => { e.preventDefault(); guardar(e.target, async () => {
  const tabla = e.target.querySelector(".tabla"), items = filas(tabla);
  const numero = ok(await db.rpc("crear_os", { orden: datos(e.target), items }));
  return `${numero} guardada`;
}); };

// Validaciones del permiso que el navegador no hace solo: al menos un tipo, los equipos en caliente y la vigencia
function validarPermiso(r) {
  r.querySelector("[name=tipos]").setCustomValidity(r.querySelector("[name=tipos]:checked") ? "" : "Marque al menos un tipo de tarea");
  const primerEquipo = r.querySelector("[name=x-eq]");
  primerEquipo.setCustomValidity(!primerEquipo.disabled && !r.querySelector("[name=x-eq]:checked") ? "Marque los equipos que se van a usar" : "");
  vigenciaPermiso(r);
}
// El permiso como fila de permisos_trabajo. Secciones 4 a 10 en detalle_extra, como listas [pregunta, respuesta]
// para conservar el orden del formato (un objeto jsonb ordena sus claves); solo van los grupos que aplican.
// Listas de chequeo y verificación diaria: día 1 en dias[0]; los días 2 a 7 se agregan en Consulta (sql/48)
function leerPermiso(r) {
  const d = datos(r);
  d.epp = Object.fromEntries([...r.querySelectorAll("[data-epp]")].map((s) => [s.dataset.epp, valor(s)]));
  if (!d.tipos.includes("electrico")) { d.metodo_electrico = null; d.nivel_tension = null; }
  const marcado = (n) => r.querySelector(`[name="${n}"]:checked`)?.value ?? null;
  const texto = (n) => r.querySelector(`[name="${n}"]`)?.value.trim() || null;
  const activo = (sel) => !r.querySelector(sel).disabled;
  const sino = (lado) => PERMISO_CIERRE[lado].map((t, i) => [t, texto(`x-k${lado}-${i}`)]);
  const cierreT = sino("trabajador"), cierreS = sino("sst");
  d.detalle_extra = {
    generalidades: PERMISO_GENERALIDADES.map((t, i) => [t, marcado(`x-g-${i}`)]),
    especificas: PERMISO_ESPECIFICAS.flatMap((g, gi) => activo(`[data-tipos="${g.tipos.join(" ")}"]`)
      ? [{ titulo: g.titulo, respuestas: g.items.map((t, i) => [t, marcado(`x-e-${gi}-${i}`)]) }] : []),
    dias: [{
      fecha: hoy(),
      verificacion: [["Responsable de SST", P(r, "verifSst").value.trim()], ["Responsable de inspección del equipo", P(r, "verifInspeccion").value.trim()]],
      caliente: PERMISO_CALIENTE.flatMap((q, qi) => activo(`[data-equipo="${qi}"]`) ? [leerEquipo(r, q, qi)] : []),
    }],
    anexos: [["Observaciones afiliación a seguridad social", P(r, "obsAfiliacion").value.trim() || null],
      ["Observaciones aptitud médica", P(r, "obsAptitud").value.trim() || null]],
    cierre: { trabajador: cierreT, sst: cierreS,
      cc_trabajador: P(r, "ccTrabajador").value.trim() || null, cc_emisor: P(r, "ccEmisor").value.trim() || null },
  };
  // Las columnas de cierre de siempre: SÍ si todo es SÍ, NO si hay algún NO, pendiente si falta algo
  const resumen = (o) => { const v = o.map(([, x]) => x); return v.every((x) => x === "SÍ") ? true : v.includes("NO") ? false : null; };
  d.cierre_trabajador = resumen(cierreT); d.cierre_sst = resumen(cierreS);
  return d;
}

$("formATS").onsubmit = (e) => {
  e.preventDefault();
  validarPermiso(atsPerm);
  guardar(e.target, async () => {
    // Sin trabajadores, descripción ni paso a paso (sql/49): el ATS es "Fechas y responsables" más el permiso completo
    const d = datos(e.target);
    d.permiso = leerPermiso(atsPerm);
    ["alturas", "caliente", "energias"].forEach((t) => d[t] = d.permiso.tipos.includes(t));
    Object.assign(d, { sede: d.permiso.sede, area: d.permiso.ubicacion, descripcion_labor: d.permiso.tarea, equipos: d.permiso.herramientas });
    const id = ok(await db.rpc("crear_ats", { datos: d, trabajadores: [], pasos: [] }));
    const { numero } = ok(await db.from("ats").select("numero").eq("id", id).single());
    return `${numero} guardado`;
  });
};

$("formPermiso").onsubmit = (e) => {
  e.preventDefault();
  validarPermiso(fp);
  guardar(fp, async () => {
    const { numero } = ok(await db.from("permisos_trabajo").insert(leerPermiso(fp)).select("numero").single());
    return `${numero} guardado`;
  });
};

// ---------------- Listas desde Supabase ----------------
async function cargarListas() {
  const [ots, atss] = await Promise.all([
    db.from("ordenes_trabajo").select("id, numero, maquina, estado, alto_riesgo").order("id", { ascending: false }).limit(300),
    db.from("ats").select("id, numero, fecha_apertura, ordenes_trabajo!ats_ot_id_fkey(numero)") /* !fk: permisos_trabajo también une ATS y OT */.order("id", { ascending: false }).limit(300),
  ]);
  if (ots.error || atss.error) return aviso("No se pudieron cargar las órdenes: " + (ots.error || atss.error).message, true);
  const lista = ots.data.map((o) => ({ v: o.id, t: `${o.numero} · ${o.maquina}${o.alto_riesgo ? " · alto riesgo" : ""} (${o.estado})` }));
  document.querySelectorAll(".sel-ot").forEach((s) => { const v = s.value; s.innerHTML = opciones(lista, "Seleccione"); s.value = v; });
  $("selATS").innerHTML = opciones(atss.data.map((a) => ({ v: a.id, t: `${a.numero} · ${a.ordenes_trabajo?.numero ?? ""} · ${a.fecha_apertura}` })), "Ninguno");
}

// En la plantilla de fila y en las filas ya puestas, sin perder lo elegido

let codigos = [];
async function cargarCodigos() {
  const { data, error } = await db.from("codigos_falla").select("*").order("codigo");
  if (error) return aviso("No se pudieron cargar los códigos de falla: " + error.message, true);
  codigos = data;
  pintarCodigos();
}
// Con una máquina de la lista: solo los códigos generales y los de su línea (guía, anexo de códigos).
// Sin máquina u OTRO no se sabe la línea: se muestran todos.
function pintarCodigos() {
  const maquina = $("otMaquina").value, linea = lineaDe(maquina);
  const filtrar = maquina && maquina !== "nueva" && maquina !== "OTRO";   // con OTRO no se sabe la línea: todos
  // "+ Nuevo código" de primero, para no tener que bajar hasta el final de la lista
  const html = opciones([], "Seleccione") + (esAdmin ? `<option value="nuevo">+ Nuevo código</option>` : "") +
    opciones(codigos.filter((c) => !c.anterior && (!filtrar || !c.lineas?.length || c.lineas.includes(linea)))
      .map((c) => ({ v: c.codigo, t: `${String(c.codigo).padStart(2, "0")} – ${c.descripcion}` })));
  $("fila-ot").content.querySelector(".sel-codigo").innerHTML = html;
  $("formOT").querySelectorAll(".sel-codigo").forEach((s) => { const v = s.value; s.innerHTML = html; s.value = v; });
}

async function alEntrar(perfil) {
  // Solo las pestañas de los formatos de su rol más sus formularios adicionales (sql/30_formatos_extra.sql);
  // la base de datos también lo impone. Sin el sql/30, solo los del rol.
  let { data: formatos, error: sinSql30 } = await db.rpc("mis_formatos");
  if (sinSql30) formatos = ((await db.from("rol_formatos").select("formato").eq("rol", perfil.rol)).data ?? []).map((r) => r.formato);
  const permitidos = perfil.rol === "admin" ? FORMS : FORMS.filter((f) => (formatos ?? []).includes(f.toUpperCase()));
  FORMS.forEach((f) => $("tab" + f).hidden = !permitidos.includes(f));
  if (!permitidos.length) {
    $("vistaApp").innerHTML = `<div class="card"><h2>Sin formularios asignados</h2>
      <p class="nota">Su usuario todavía no tiene un rol. Pida a la Dirección de Operaciones que se lo asigne.</p></div>`;
    return;
  }
  $("tab" + permitidos[0]).click();

  // Solicitante = quien tiene la sesión (la base de datos guarda creado_por); defaultValue sobrevive a form.reset()
  document.querySelectorAll(".solicitante").forEach((i) => i.defaultValue = quien(perfil));
  esAdmin = perfil.rol === "admin";
  const [{ data: usuarios, error }] = await Promise.all([db.rpc("usuarios_activos"), cargarCodigos(), cargarMaquinas()]);
  if (error) aviso("No se pudo cargar la lista de responsables: " + error.message, true);
  const responsables = opciones((usuarios ?? []).map((u) => ({ v: u.id, t: quien(u) })), "Seleccione");
  document.querySelectorAll(".sel-responsable").forEach((s) => s.innerHTML = responsables);
  // Área solicitante de la OS: las de la guía más los encargos que el admin agregó en Usuarios (ej. "Mecánica montacargas y camiones")
  const areas = new Map(FRENTES.map((f) => [f.area, f.frente]));
  AREAS_SOLO_OS.forEach((a) => areas.set(a, ""));
  (usuarios ?? []).forEach((u) => { if (u.encargo && !areas.has(u.encargo)) areas.set(u.encargo, u.frente); });
  $("osArea").innerHTML = opciones([...areas].map(([a, fr]) => ({ v: a, t: fr ? `${a} (${fr})` : a })), "Seleccione");
  FORMS.forEach((f) => reiniciar($("form" + f)));
  await cargarListas();
  // registro.html?ot=5[&formato=ATS|Permiso] viene de los botones "Generar…" del detalle de la OT: abre ese formato (OS si no dice) enlazado a esa OT
  const p = new URLSearchParams(location.search), ot = p.get("ot"), f = p.get("formato") ?? "OS";
  if (ot && FORMS.includes(f) && !$("tab" + f).hidden) { $("tab" + f).click(); $("form" + f).ot_id.value = ot; }
}

iniciarSesion(alEntrar);
