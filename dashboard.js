// =====================================================================
//  DASHBOARD: Confiabilidad Operacional. Lee las OT y OS de Supabase (las mismas columnas que el
//  Excel de Consulta) y las pinta con la plantilla #dc-tpl de dashboard.html. Solo admin.
//  Las fórmulas (disponibilidad, plazos de la guía, MTTR…) son las del diseño original.
// =====================================================================
class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); if (window.__dcRender) window.__dcRender(); }
  forceUpdate() { if (window.__dcRender) window.__dcRender(); }
}

class Component extends DCLogic {
  data() {
    const src = (this.state && this.state.raw) || null;
    if (this._data && this._dataSrc === src) return this._data;
    this._dataSrc = src;
    const H = 3600000;
    const RAW = src;   // { ot, os } que arma cargar() desde Supabase
    const ts = (s) => (s ? new Date(String(s).replace(' ', 'T') + ':00-05:00').getTime() : null);
    const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    // Nombres unificados de máquinas y proceso al que pertenecen. eq:false = no es un equipo (no entra en disponibilidad)
    const MAQMAP = {
      'ctl bronx': ['CTL Bronx', 'Corte'],
      'slitter loopco': ['Slitter Loopco', 'Corte'],
      'tuberia british': ['Tubería British', 'Tuberías'],
      'britihs': ['Tubería British', 'Tuberías'],
      'british': ['Tubería British', 'Tuberías'],
      'tuberia oki': ['Tubería OKI', 'Tuberías'],
      'linea tuberia gg80': ['Tubería GG80', 'Tuberías'],
      'tuberia tokyo': ['Tubería Tokyo', 'Tuberías'],
      'formacero': ['Formacero', 'Formadoras'],
      'canal pecho paloma': ['Canal pecho paloma', 'Formadoras'],
      'perlin en c': ['Perlín en C', 'Formadoras'],
      'cubiertas': ['Cubiertas', 'Formadoras', false],
      'puente grua bodega 26': ['Puente grúa bodega 26', 'Izaje y transporte'],
      'puente grua bodega 27': ['Puente grúa bodega 27', 'Izaje y transporte'],
      'montacargua snsc #5': ['Montacarga #5 SNSC', 'Izaje y transporte'],
      'montacarga snsc #5': ['Montacarga #5 SNSC', 'Izaje y transporte'],
      'montacarga toyota #3': ['Montacarga #3 Toyota', 'Izaje y transporte'],
      'montacarga 7': ['Montacarga #7', 'Izaje y transporte'],
      'montacarga 8': ['Montacarga #8', 'Izaje y transporte'],
      'montacarga 9': ['Montacarga #9', 'Izaje y transporte'],
      'maquina sin fin patio vigas': ['Sierra sin fin patio vigas', 'Vigas y planchas'],
      'sierra sin fin centro de mecanizado': ['Sierra sin fin mecanizado', 'Mecanizados'],
      'maquinas pequenas': ['Máquinas pequeñas (general)', 'Máquinas pequeñas'],
      'platina': ['Platina (oxicorte)', 'Vigas y planchas', false],
      // De la lista de la app (sql/38, 51 y 55): no son equipos, no entran en disponibilidad
      'otro': ['Otro', 'Otros', false],
      'sst': ['SST', 'Otros', false],
      'mantenimiento': ['MANTENIMIENTO', 'Otros', false]
    };
    const AREA2PROC = { 'tuberias': 'Tuberías', 'formadoras': 'Formadoras', 'corte': 'Corte', 'corte de vigas y corte de planchas': 'Vigas y planchas', 'mecanica de maquinas pequenas': 'Máquinas pequeñas', 'mecanizados': 'Mecanizados' };
    const people = {};
    const P = (s) => {
      const m = /^(.*?)\s*\((.*)\)\s*$/.exec(String(s || ''));
      const name = (m ? m[1] : String(s || '')).trim();
      if (name && !(name in people)) people[name] = m ? m[2].trim() : '';
      return name;
    };
    const machines = [], mIdx = {};
    const getM = (raw, solName) => {
      const def = MAQMAP[norm(raw)];
      let name, proc, eq;
      if (def) { name = def[0]; proc = def[1]; eq = def[2] !== false; }
      else { name = String(raw || 'Sin máquina').trim(); proc = /^(montacarga|puente grua)/.test(norm(raw)) ? 'Izaje y transporte' : AREA2PROC[norm((people[solName] || '').split(' · ')[1])] || 'Otros'; eq = true; }
      if (!mIdx[name]) { mIdx[name] = { name, frente: proc, eq, lider: null }; machines.push(mIdx[name]); }
      return mIdx[name];
    };
    const ots = RAW.ot.map((r) => {
      const sol = P(r[3]), resp = P(r[4]);
      const m = getM(r[5], sol);
      if (!m.lider) m.lider = sol;
      return { num: r[0], start: ts(r[1]), end: ts(r[2]), sol, resp, m, prio: r[6], c: { code: r[7], desc: r[8] }, rep: r[9], ats: r[10], permiso: r[11], os: [] };
    });
    const otBy = {};
    ots.forEach((o) => { otBy[o.num] = o; });
    const os = RAW.os.map((r) => {
      const sol = P(r.sol), resp = P(r.resp);
      const lines = r.lines.map((l) => ({ m: getM(l[0], sol), desc: l[1] || '', ref: l[2] || '', marca: l[3] || '', codigo: l[4] || '', cant: l[5] || 0, medida: l[6] || '', fn: l[7] || '', entregado: ts(l[8]), recibido: ts(l[9]), listo: ts(l[10]) }));
      const ot = r.ot ? (otBy[r.ot] || null) : null;
      const ms = [];
      lines.forEach((l) => { if (ms.indexOf(l.m) < 0) ms.push(l.m); });
      const s = { num: r.num, t: ts(r.t), end: r.estado === 'Cerrada' ? ts(r.end) : null, listo: ts(r.listo), open: r.estado !== 'Cerrada', sol, resp, prio: r.prio, ot, otRef: r.ot, lines, ms, m: ms[0] };
      if (ot) ot.os.push(s);
      return s;
    });
    ots.sort((a, b) => a.start - b.start);
    os.sort((a, b) => a.t - b.t);
    const all = ots.map((o) => o.start).concat(os.map((s) => s.t));
    const otResp = Array.from(new Set(ots.map((o) => o.resp)));
    const osResp = Array.from(new Set(os.map((s) => s.resp)));
    this._data = { H, machines, ots, os, people, otResp, osResp, firstT: Math.min.apply(null, all), lastT: Math.max.apply(null, all) };
    return this._data;
  }

  fmt(n, dec) {
    return Number(n).toLocaleString('es-CO', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  renderVals() {
    const D = this.data();
    const H = D.H;
    const NOW = Math.max(Date.now(), D.lastT);
    const DAY = 24 * H;
    const st = this.state || {};
    const P = st.period || 30;
    const F = st.frente || 'Todos';
    const MQ = st.maquina || 'Todas';
    const R = st.resp || 'Todos';
    const S = st.sol || 'Todos';
    const horasDia = this.props.horasDia ?? 16;
    const diasSemana = this.props.diasSemana ?? 6;
    const meta = this.props.metaDisponibilidad ?? 90;
    const fmt = (n, d) => this.fmt(n, d);
    const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const MESF = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const loc = (t) => new Date(t - 5 * H);
    const dLabel = (t) => { const x = loc(t); return x.getUTCDate() + ' ' + MES[x.getUTCMonth()]; };
    const dtLabel = (t) => { const x = loc(t); return dLabel(t) + ', ' + String(x.getUTCHours()).padStart(2, '0') + ':' + String(x.getUTCMinutes()).padStart(2, '0'); };
    const ageTxt = (h) => (h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 24 ? Math.floor(h) + ' h' : Math.floor(h / 24) + (Math.floor(h / 24) === 1 ? ' día ' : ' días ') + Math.floor(h % 24) + ' h');
    const hTxt = (h) => (h < 1 ? Math.round(h * 60) + ' min' : fmt(h, h < 10 ? 1 : 0) + ' h');
    const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    const first = (n) => String(n || '').split(' ')[0];

    const RED = '#E10600', RED_DK = '#B00500', AMB = '#d9920a', AMB_TXT = '#8a5f06', GRN = '#1f8a5b', GRN_TXT = '#1f6b47', INK = '#14161a';
    const PSTY = { Rojo: ['rgba(225,6,0,.11)', RED_DK, RED, 'Urgente'], Amarillo: ['rgba(217,146,10,.16)', AMB_TXT, AMB, 'Programable'], Verde: ['rgba(31,138,91,.12)', GRN_TXT, GRN, 'Preventivo'] };
    const pst = (p) => PSTY[p] || ['#eef0f2', '#5a6066', '#949aa1', p];
    const rank = { Rojo: 0, Amarillo: 1, Verde: 2 };

    // Filtros
    const PERS = D.people;
    const areaDe = (n) => PERS[n] || '';
    const inFrente = D.machines.filter((m) => F === 'Todos' || m.frente === F);
    const selM = inFrente.filter((m) => MQ === 'Todas' || m.name === MQ);
    const mset = selM.filter((m) => m.eq);
    const inM = (m) => selM.indexOf(m) >= 0;
    const isAb = D.osResp.indexOf(R) >= 0 && D.otResp.indexOf(R) < 0;
    const okRO = (o) => R === 'Todos' || (isAb ? o.os.some((s) => s.resp === R) : o.resp === R);
    const okRS = (s) => R === 'Todos' || (isAb ? s.resp === R : !!(s.ot && s.ot.resp === R));
    const okSO = (o) => S === 'Todos' || o.sol === S;
    const okSS = (s) => S === 'Todos' || s.sol === S || !!(s.ot && s.ot.sol === S);
    const okO = (o) => inM(o.m) && okRO(o) && okSO(o);
    const okS = (s) => s.ms.some(inM) && okRS(s) && okSS(s);
    const byFrente = (a, b) => areaDe(a).localeCompare(areaDe(b)) || a.localeCompare(b);
    const respNames = Array.from(new Set(D.ots.filter((o) => inM(o.m)).map((o) => o.resp))).sort(byFrente);
    if (R !== 'Todos' && !isAb && respNames.indexOf(R) < 0) respNames.push(R);
    const abNames = D.osResp.filter((n) => D.otResp.indexOf(n) < 0).sort();
    const solNames = Array.from(new Set(D.ots.filter((o) => inM(o.m)).map((o) => o.sol).concat(D.os.filter((s) => s.ms.some(inM)).map((s) => s.sol)))).sort(byFrente);
    if (S !== 'Todos' && solNames.indexOf(S) < 0) solNames.push(S);
    const procs = Array.from(new Set(D.machines.map((m) => m.frente))).sort();

    const hProgM = (days) => days * horasDia * (diasSemana / 7);
    const stats = (w0, w1) => {
      const ots = D.ots.filter((o) => okO(o) && o.start >= w0 && o.start < w1);
      const corr = ots.filter((o) => o.prio !== 'Verde');
      const paro = corr.filter((o) => o.m.eq && o.prio === 'Rojo').reduce((a, o) => a + (Math.min(o.end || NOW, w1) - o.start) / H, 0);
      const closed = corr.filter((o) => o.end);
      const paroClosed = closed.reduce((a, o) => a + (o.end - o.start) / H, 0);
      const hProg = hProgM((w1 - w0) / DAY) * mset.length;
      return { ots, corr, closed, paro, disp: hProg ? Math.max(hProg - paro, 0) / hProg * 100 : 100, mttr: closed.length ? paroClosed / closed.length : 0 };
    };
    const w1 = NOW, w0 = NOW - P * DAY;
    const cur = stats(w0, w1);
    const old = stats(w0 - P * DAY, w0);
    const hasPrev = D.firstT < w0;

    const openOts = D.ots.filter((o) => okO(o) && !o.end);
    const openOs = D.os.filter((s) => okS(s) && s.open);
    const openR = openOts.filter((o) => o.prio === 'Rojo');
    const old24 = openOts.filter((o) => (NOW - o.start) / H > 24);
    const supply = (a, b) => { const xs = D.os.filter((s) => okS(s) && s.end && s.t >= a && s.t < b); return { n: xs.length, h: xs.length ? xs.reduce((acc, s) => acc + (s.end - s.t) / H, 0) / xs.length : 0 }; };
    const supCur = supply(w0, w1), supOld = supply(w0 - P * DAY, w0);

    const cmp = (a, b, higherBetter, unit, dec) => {
      if (!hasPrev) return '';
      const d = a - b;
      if (Math.abs(d) < Math.pow(10, -dec) / 2) return 'Igual que el período anterior.';
      const better = higherBetter ? d > 0 : d < 0;
      return (better ? 'Mejoró ' : 'Empeoró ') + fmt(Math.abs(d), dec) + unit + ' frente al período anterior.';
    };

    // Disponibilidad por máquina
    const dispRaw = mset.map((m) => {
      const c = cur.corr.filter((o) => o.m === m);
      const paro = c.filter((o) => o.prio === 'Rojo').reduce((a, o) => a + (Math.min(o.end || NOW, w1) - o.start) / H, 0);
      const hp = hProgM(P);
      return { m, disp: Math.max((hp - paro) / hp * 100, 0), paro, n: c.length };
    }).sort((a, b) => a.disp - b.disp || b.n - a.n);
    const belowMeta = dispRaw.filter((x) => x.disp < meta);
    const AX = 50;
    const dispShown = st.allMaq ? dispRaw : dispRaw.filter((x) => x.n > 0);
    const dispRows = dispShown.map((x) => ({
      name: x.m.name, frente: x.m.frente,
      w: Math.max(0, (x.disp - AX) / (100 - AX) * 100).toFixed(1) + '%',
      color: x.disp >= meta ? '#3d4248' : 'linear-gradient(90deg, #E10600, #B00500)',
      valColor: x.disp >= meta ? INK : RED, value: fmt(x.disp, 0) + ' %',
      paroTxt: x.n ? (x.paro ? 'parada ' + hTxt(x.paro) + ' · ' : 'sin paradas · ') + plural(x.n, 'falla', 'fallas') : 'sin fallas'
    }));
    const metaLeft = ((meta - AX) / (100 - AX) * 100).toFixed(1) + '%';

    // Estado general
    let status;
    if (cur.disp < meta - 5 || old24.filter((o) => o.prio === 'Rojo').length > 0) status = { label: 'En alerta', dot: RED, ring: 'rgba(225,6,0,.15)', fg: RED_DK, bg: 'rgba(225,6,0,.05)' };
    else if (cur.disp < meta || openR.length > 0) status = { label: 'Atención', dot: AMB, ring: 'rgba(217,146,10,.18)', fg: AMB_TXT, bg: 'rgba(217,146,10,.06)' };
    else status = { label: 'Bien', dot: GRN, ring: 'rgba(31,138,91,.15)', fg: GRN_TXT, bg: 'rgba(31,138,91,.05)' };
    const whys = [];
    if (cur.disp < meta) whys.push('disponibilidad bajo la meta');
    const r24 = old24.filter((o) => o.prio === 'Rojo').length;
    if (r24) whys.push(plural(r24, 'urgencia', 'urgencias') + ' con más de un día');
    else if (openR.length) whys.push(plural(openR.length, 'urgencia abierta', 'urgencias abiertas'));
    status.why = whys.length ? 'Por: ' + whys.join(' y ') + '.' : 'Disponibilidad en meta y sin urgencias abiertas.';

    // Plazos de la guía (sección 4. Prioridades)
    const bizAdd = (t, n) => { let d = t, k = 0; while (k < n) { d += DAY; if (loc(d).getUTCDay() !== 0) k++; } return d; };
    const deadlineOf = (p, t) => (p === 'Rojo' ? t + 4 * H : p === 'Amarillo' ? bizAdd(t, 3) : null);
    const PLAZO = { Rojo: 'Entregar en 4 h', Amarillo: 'Entregar en máx. 3 días hábiles', Verde: 'Entregar en la fecha del plan' };
    const osDone = (s) => (s.lines.length && s.lines.every((l) => l.entregado) ? Math.max.apply(null, s.lines.map((l) => l.entregado)) : s.end);
    const osPer = D.os.filter((s) => okS(s) && s.t >= w0 && s.t < w1);
    const slaOf = (items, startF, doneF) => ['Rojo', 'Amarillo', 'Verde'].map((p) => {
      const xs = items.filter((x) => x.prio === p);
      let ok = 0, late = 0, venc = 0, plazo = 0, sinPlazo = 0;
      xs.forEach((x) => { const dl = deadlineOf(p, startF(x)), dn = doneF(x); if (dl === null) { sinPlazo++; return; } if (dn) { if (dn <= dl) ok++; else late++; } else if (NOW > dl) venc++; else plazo++; });
      const base = ok + late + venc;
      return { p, n: xs.length, ok, late, venc, plazo, sinPlazo, pct: base ? ok / base * 100 : null };
    });
    const slaOT = slaOf(cur.ots, (o) => o.start, (o) => o.end);
    const slaOS = slaOf(osPer, (s) => s.t, osDone);
    const slaRows = (arr, kind) => arr.map((x) => {
      const tot = Math.max(1, x.n - x.sinPlazo);
      const parts = [x.ok ? x.ok + ' a tiempo' : '', x.late ? plural(x.late, 'cerrada tarde', 'cerradas tarde') : '', x.venc ? plural(x.venc, 'vencida sin cerrar', 'vencidas sin cerrar') : '', x.plazo ? plural(x.plazo, 'abierta en plazo', 'abiertas en plazo') : ''].filter(Boolean);
      return {
        prio: pst(x.p)[3], pBg: pst(x.p)[0], pFg: pst(x.p)[1], plazo: PLAZO[x.p],
        pct: x.pct === null ? (x.n ? 'sin medir' : '—') : fmt(x.pct, 0) + ' %',
        pctColor: x.pct === null ? '#5a6066' : x.pct >= 90 ? GRN_TXT : x.pct >= 70 ? AMB_TXT : RED_DK,
        wOk: (x.ok / tot * 100).toFixed(1) + '%', wLate: (x.late / tot * 100).toFixed(1) + '%', wVenc: (x.venc / tot * 100).toFixed(1) + '%', wPlazo: (x.plazo / tot * 100).toFixed(1) + '%',
        txt: !x.n ? 'Sin ' + kind + ' de este color en el período.' : x.sinPlazo ? plural(x.n, kind.slice(0, -1), kind) + ' · sin fecha de plan registrada para medir.' : parts.join(' · ') + ' (de ' + x.n + ').'
      };
    });

    // Resumen en palabras
    const B = (t) => ({ t, w: 700, c: INK });
    const T = (t) => ({ t, w: 400, c: INK });
    const RB = (t) => ({ t, w: 700, c: RED_DK });
    const resumen = [];
    resumen.push({ segs: [T('Las máquinas estuvieron disponibles el '), cur.disp < meta ? RB(fmt(cur.disp, 0) + ' %') : B(fmt(cur.disp, 0) + ' %'), T(' del tiempo programado (meta ' + meta + ' %). ' + cmp(cur.disp, old.disp, true, ' puntos', 1))] });
    const nRojoP = cur.corr.filter((o) => o.prio === 'Rojo').length;
    resumen.push({ segs: cur.corr.length ? [T('Se reportaron '), B(plural(cur.corr.length, 'falla', 'fallas')), T(': '), B(String(nRojoP)), T(nRojoP === 1 ? ' urgente (máquina parada) y ' : ' urgentes (máquina parada) y '), B(String(cur.corr.length - nRojoP)), T(' programables. Las urgentes sumaron '), B(hTxt(cur.paro)), T(' de máquina parada; reparar cada falla tomó en promedio '), B(hTxt(cur.mttr)), T('.')] : [T('No se reportaron fallas en el período.')] });
    const rSla = slaOT[0];
    if (rSla.n) {
      const sg = [T('De las '), B(plural(rSla.n, 'orden urgente', 'órdenes urgentes')), T(', '), rSla.ok ? B(String(rSla.ok)) : RB('ninguna'), T(rSla.ok === 1 ? ' se cerró' : ' se cerraron'), T(' dentro de las 4 h que pide la guía')];
      if (rSla.venc) { sg.push(T(' y ')); sg.push(RB(plural(rSla.venc, 'sigue abierta', 'siguen abiertas') + ' con el plazo vencido')); }
      sg.push(T('.'));
      resumen.push({ segs: sg });
    }
    resumen.push({ segs: openOts.length ? [T('Hay '), B(plural(openOts.length, 'orden de trabajo pendiente', 'órdenes de trabajo pendientes')), T(': '), openR.length ? RB(plural(openR.length, 'urgente', 'urgentes')) : T('ninguna urgente'), T(' y '), B(String(old24.length)), T(old24.length === 1 ? ' lleva más de un día sin cerrarse.' : ' llevan más de un día sin cerrarse.')] : [T('No hay órdenes de trabajo pendientes.')] });
    if (belowMeta.length) {
      const top = belowMeta.slice(0, 3);
      const segs = [T(top.length === 1 ? 'La máquina más afectada es ' : 'Las máquinas más afectadas son ')];
      top.forEach((x, i) => { if (i) segs.push(T(i === top.length - 1 ? ' y ' : ', ')); segs.push(B(x.m.name)); segs.push(T(' (' + fmt(x.disp, 0) + ' %)')); });
      segs.push(T('.'));
      resumen.push({ segs });
    }
    const pcodes = {};
    cur.corr.forEach((o) => { const k = o.c.code; (pcodes[k] = pcodes[k] || { code: k, desc: o.c.desc || 'Sin descripción', n: 0 }).n++; });
    const plist = Object.values(pcodes).sort((a, b) => b.n - a.n);
    const realCodes = plist.filter((c) => c.code !== '83');
    if (realCodes.length) resumen.push({ segs: [T('El tipo de falla más repetido es '), B(realCodes[0].desc.toLowerCase()), T(' (' + plural(realCodes[0].n, 'vez', 'veces') + ')' + (pcodes['83'] ? ', sin contar las marcadas como «Otros».' : '.'))] });
    resumen.push({ segs: [T('Abastecimiento entrega los insumos en '), B(hTxt(supCur.h)), T(' en promedio; '), openOs.length ? B(plural(openOs.length, 'solicitud sigue', 'solicitudes siguen')) : T('no hay solicitudes'), T(openOs.length ? ' pendientes.' : ' pendientes.')] });
    const pctRojo = cur.ots.length ? cur.ots.filter((o) => o.prio === 'Rojo').length / cur.ots.length * 100 : 0;
    if (pctRojo > 50) resumen.push({ segs: [T('El '), RB(fmt(pctRojo, 0) + ' %'), T(' de las órdenes se pidió como urgente. La guía reserva el rojo para emergencias (máquina parada, riesgo para personas o un pedido que se cae hoy): '), B('«si todo es urgente, nada es urgente»'), T('.')] });

    // Cifras clave
    const tag = (ok, warn) => (ok ? { tag: 'Bien', tagBg: 'rgba(31,138,91,.12)', tagFg: GRN_TXT, accent: GRN } : warn ? { tag: 'Atención', tagBg: 'rgba(217,146,10,.16)', tagFg: AMB_TXT, accent: AMB } : { tag: 'Alerta', tagBg: 'rgba(225,6,0,.11)', tagFg: RED_DK, accent: RED });
    const neutral = { tag: 'Info', tagBg: '#eef0f2', tagFg: '#3d4248', accent: '#aeb4ba' };
    const kpis = [
      Object.assign({ label: 'Disponibilidad de las máquinas', value: fmt(cur.disp, 0), unit: '%', color: cur.disp >= meta ? INK : RED, sub: 'Meta: ' + meta + ' %. ' + cmp(cur.disp, old.disp, true, ' pts', 1), help: 'De cada 100 horas programadas, cuántas pudieron trabajar.' }, tag(cur.disp >= meta, cur.disp >= meta - 5)),
      Object.assign({ label: 'Fallas reportadas', value: String(cur.corr.length), unit: cur.corr.length === 1 ? 'falla' : 'fallas', color: INK, sub: 'Paradas en total: ' + hTxt(cur.paro) + '. ' + cmp(cur.corr.length, old.corr.length, false, '', 0), help: 'Órdenes rojas y amarillas. Las verdes son preventivas.' }, neutral),
      Object.assign({ label: 'Tiempo promedio de reparación', value: cur.closed.length ? hTxt(cur.mttr).replace(/ (h|min)$/, '') : '—', unit: cur.closed.length ? (cur.mttr < 1 ? 'min' : 'horas') : '', color: INK, sub: 'Sobre ' + plural(cur.closed.length, 'falla cerrada', 'fallas cerradas') + '. ' + cmp(cur.mttr, old.mttr, false, ' h', 1), help: 'Desde que se abre la orden hasta que se cierra.' }, cur.closed.length ? tag(cur.mttr <= 8, cur.mttr <= 24) : neutral),
      Object.assign({ label: 'Órdenes pendientes', value: String(openOts.length), unit: openOts.length === 1 ? 'orden' : 'órdenes', color: openR.length ? RED : INK, sub: plural(openR.length, 'urgente', 'urgentes') + ' · ' + old24.length + ' con más de un día.', help: 'Órdenes de trabajo que todavía no se cierran.' }, tag(openR.length === 0 && old24.length === 0, r24 === 0)),
      Object.assign({ label: 'Entrega de insumos', value: supCur.n ? hTxt(supCur.h).replace(/ (h|min)$/, '') : '—', unit: supCur.n ? (supCur.h < 1 ? 'min' : 'horas') : '', color: INK, sub: 'Promedio de ' + plural(supCur.n, 'solicitud cerrada', 'solicitudes cerradas') + '. ' + cmp(supCur.h, supOld.h, false, ' h', 1), help: 'Desde que se pide la OS hasta que se cierra.' }, supCur.n ? tag(supCur.h <= 24, supCur.h <= 48) : neutral),
      Object.assign({ label: 'Insumos pendientes', value: String(openOs.length), unit: openOs.length === 1 ? 'solicitud' : 'solicitudes', color: INK, sub: openOs.filter((s) => s.ot && !s.ot.end).length + ' frenan una orden de trabajo abierta.', help: 'Órdenes de Suministro sin cerrar.' }, tag(openOs.length === 0, true))
    ];

    // Qué atender hoy
    const sorted = openOts.slice().sort((a, b) => rank[a.prio] - rank[b.prio] || a.start - b.start);
    const sstTxt = (o) => (o.ats && o.permiso ? 'ATS + permiso' : o.ats ? 'ATS' : o.permiso ? 'permiso de trabajo' : '');
    const toRow = (o) => {
      const ageH = (NOW - o.start) / H;
      const dl = deadlineOf(o.prio, o.start);
      const venc = dl !== null && NOW > dl;
      const late = venc;
      const s = o.os.length ? o.os[o.os.length - 1] : null;
      return {
        plazoTxt: dl === null ? 'Plazo: la fecha del plan de mantenimiento' : venc ? 'Plazo vencido hace ' + ageTxt((NOW - dl) / H) + ' (' + PLAZO[o.prio].toLowerCase() + ')' : 'Quedan ' + ageTxt((dl - NOW) / H) + ' para cumplir el plazo',
        plazoShort: dl === null ? 'según plan' : venc ? 'plazo vencido' : 'en plazo',
        plazoColor: dl === null ? '#5a6066' : venc ? RED_DK : GRN_TXT,
        num: o.num, prio: o.prio, prioTxt: pst(o.prio)[3], pBg: pst(o.prio)[0], pFg: pst(o.prio)[1], pDot: pst(o.prio)[2],
        maq: o.m.name, code: (o.c.desc || 'Sin código') + (o.c.code ? ' (' + o.c.code + ')' : ''), rep: o.rep ? o.rep.charAt(0).toUpperCase() + o.rep.slice(1) : 'Sin descripción',
        sol: o.sol, resp: o.resp, ini: dtLabel(o.start), age: ageTxt(ageH),
        ageColor: late ? RED_DK : '#3d4248', cardBg: late ? 'rgba(225,6,0,.035)' : '#ffffff',
        sst: sstTxt(o), hasSst: !!sstTxt(o), hasOs: !!s, osTxt: s ? s.num + (s.open ? ' pendiente' : ' entregado') : ''
      };
    };
    const openRows = sorted.map(toRow);
    const todo = openRows.slice(0, 6);

    // Pareto
    const ptotal = plist.reduce((a, c) => a + c.n, 0);
    const pmax = plist.length ? plist[0].n : 1;
    let cum = 0;
    const pareto = plist.slice(0, 10).map((c, i) => { const before = cum; cum += c.n; return { rk: String(i + 1), code: c.code, desc: c.desc, count: plural(c.n, 'vez', 'veces'), w: (c.n / pmax * 100).toFixed(1) + '%', color: before / ptotal < 0.8 ? 'linear-gradient(90deg, #E10600, #B00500)' : '#aeb4ba' }; });
    let top80 = 0, acc = 0;
    for (const c of plist) { if (acc / ptotal >= 0.8) break; acc += c.n; top80++; }
    const otros = pcodes['83'] ? pcodes['83'].n : 0;
    const paretoNote = ptotal ? ('Las barras rojas son los ' + plural(top80, 'tipo', 'tipos') + ' de falla que suman el ' + fmt(acc / ptotal * 100, 0) + ' % de los casos: ahí está la mayor oportunidad de mejora.' + (otros ? ' ' + fmt(otros / ptotal * 100, 0) + ' % quedó como «Otros»; registrar un código más preciso ayuda a entender mejor las causas.' : '')) : 'Sin fallas en el período.';

    // Por semana / día
    const daily = P <= 7;
    const step = (daily ? 1 : 7) * DAY;
    const nb = Math.ceil(P * DAY / step);
    const raw = [];
    for (let i = nb - 1; i >= 0; i--) {
      const b1 = NOW - i * step, b0 = Math.max(b1 - step, w0);
      if (b1 <= D.firstT) continue;
      const xs = cur.ots.filter((o) => o.start >= b0 && o.start < b1);
      const cl = xs.filter((o) => o.prio !== 'Verde' && o.end);
      const mt = cl.length ? cl.reduce((a, o) => a + (o.end - o.start) / H, 0) / cl.length : null;
      const x = loc(b0);
      raw.push({ R: xs.filter((o) => o.prio === 'Rojo').length, A: xs.filter((o) => o.prio === 'Amarillo').length, V: xs.filter((o) => o.prio === 'Verde').length, label: daily ? DIA[x.getUTCDay()] + ' ' + x.getUTCDate() : 'Sem. ' + dLabel(b0), mttr: mt === null ? '—' : 'repara ' + hTxt(mt) });
    }
    const bmax = Math.max(1, ...raw.map((b) => b.R + b.A + b.V));
    const px = (n) => (n ? Math.max(18, n / bmax * 150) : 0).toFixed(1) + 'px';
    const buckets = raw.map((b) => ({
      total: plural(b.R + b.A + b.V, 'orden', 'órdenes'), hR: px(b.R), hA: px(b.A), hV: px(b.V),
      nR: b.R ? String(b.R) : '', nA: b.A ? String(b.A) : '', nV: b.V ? String(b.V) : '',
      cR: String(b.R), cA: String(b.A), cV: String(b.V), label: b.label, mttr: b.mttr
    }));

    // Carga por responsable
    const cg = {};
    const addC = (n) => (cg[n] = cg[n] || { name: n, open: 0, rojo: 0, closed: 0, h: 0 });
    openOts.forEach((o) => { const x = addC(o.resp); x.open++; if (o.prio === 'Rojo') x.rojo++; });
    cur.closed.forEach((o) => { const x = addC(o.resp); x.closed++; x.h += (o.end - o.start) / H; });
    const cl = Object.values(cg).sort((a, b) => b.open - a.open || b.rojo - a.rojo || b.closed - a.closed);
    const cmax = Math.max(1, ...cl.map((x) => x.open));
    const carga = cl.map((x) => ({
      name: x.name, area: areaDe(x.name), open: String(x.open),
      wR: (x.rojo / cmax * 100).toFixed(1) + '%', wO: ((x.open - x.rojo) / cmax * 100).toFixed(1) + '%',
      detail: (x.rojo ? plural(x.rojo, 'urgente', 'urgentes') + ' · ' : '') + (x.closed ? plural(x.closed, 'falla cerrada', 'fallas cerradas') + ' en el período, en promedio ' + hTxt(x.h / x.closed) + ' cada una' : 'sin fallas cerradas en el período')
    }));

    // Órdenes por responsable: generadas y cerradas (OT y, aparte, OS)
    const pctCol = (r) => (r >= 0.8 ? GRN_TXT : r >= 0.5 ? AMB_TXT : RED_DK);
    const porResp = (items, ini, fin) => {
      const gen = {};
      items.forEach((o) => { const x = gen[o.resp] = gen[o.resp] || { name: o.resp, g: 0, c: 0, h: 0 }; x.g++; if (fin(o)) { x.c++; x.h += (fin(o) - ini(o)) / H; } });
      const gl = Object.values(gen).sort((a, b) => b.g - a.g || b.c - a.c || a.name.localeCompare(b.name));
      const gmax = Math.max(1, ...gl.map((x) => x.g));
      const rows = gl.map((x) => ({
        name: x.name, area: areaDe(x.name), g: String(x.g), c: String(x.c), p: String(x.g - x.c), pColor: x.g - x.c ? RED_DK : '#5a6066',
        wC: (x.c / gmax * 100).toFixed(1) + '%', wP: ((x.g - x.c) / gmax * 100).toFixed(1) + '%',
        pct: fmt(x.c / x.g * 100, 0) + ' %', pctColor: pctCol(x.c / x.g), prom: x.c ? hTxt(x.h / x.c) : '—'
      }));
      const tg = gl.reduce((a, x) => a + x.g, 0), tc = gl.reduce((a, x) => a + x.c, 0), th = gl.reduce((a, x) => a + x.h, 0);
      const tot = { g: String(tg), c: String(tc), p: String(tg - tc), pColor: tg - tc ? RED_DK : '#5a6066', pct: tg ? fmt(tc / tg * 100, 0) + ' %' : '—', pctColor: tg ? pctCol(tc / tg) : '#5a6066', prom: tc ? hTxt(th / tc) : '—' };
      return [rows, tot];
    };
    const [genRows, genTot] = porResp(cur.ots, (o) => o.start, (o) => o.end);
    const [genOsRows, genOsTot] = porResp(osPer, (s) => s.t, (s) => s.end);

    // Órdenes por solicitante y prioridad
    const sg = {};
    cur.ots.forEach((o) => { const x = sg[o.sol] = sg[o.sol] || { name: o.sol, r: 0, a: 0, v: 0, p: 0 }; if (o.prio === 'Rojo') x.r++; else if (o.prio === 'Amarillo') x.a++; else x.v++; if (!o.end) x.p++; });
    const sl = Object.values(sg).map((x) => Object.assign(x, { t: x.r + x.a + x.v })).sort((a, b) => b.t - a.t || b.r - a.r || a.name.localeCompare(b.name));
    const smax = Math.max(1, ...sl.map((x) => x.t));
    const zc = (n, c) => (n ? c : '#aeb4ba');
    const solRows = sl.map((x) => ({
      name: x.name, area: areaDe(x.name), r: String(x.r), a: String(x.a), v: String(x.v), t: String(x.t),
      cR: zc(x.r, RED_DK), cA: zc(x.a, AMB_TXT), cV: zc(x.v, GRN_TXT),
      wR: (x.r / smax * 100).toFixed(1) + '%', wA: (x.a / smax * 100).toFixed(1) + '%', wV: (x.v / smax * 100).toFixed(1) + '%',
      p: x.p ? plural(x.p, 'pendiente', 'pendientes') : 'todas cerradas', pColor: x.p ? RED_DK : GRN_TXT
    }));
    const sR = sl.reduce((a, x) => a + x.r, 0), sA = sl.reduce((a, x) => a + x.a, 0), sV = sl.reduce((a, x) => a + x.v, 0), sP = sl.reduce((a, x) => a + x.p, 0), sT = sR + sA + sV;
    const solTot = { r: String(sR), a: String(sA), v: String(sV), t: String(sT), p: String(sP), mix: sT ? fmt(sR / sT * 100, 0) + ' % urgentes · ' + fmt(sA / sT * 100, 0) + ' % programables · ' + fmt(sV / sT * 100, 0) + ' % preventivas' : '' };

    // Evolución mes a mes
    const nowD = loc(NOW), fD = loc(D.firstT);
    let nM = (nowD.getUTCFullYear() - fD.getUTCFullYear()) * 12 + nowD.getUTCMonth() - fD.getUTCMonth() + 1;
    nM = Math.max(1, Math.min(6, nM));
    const months = [];
    for (let i = nM - 1; i >= 0; i--) {
      let mm = nowD.getUTCMonth() - i, yy = nowD.getUTCFullYear();
      while (mm < 0) { mm += 12; yy--; }
      months.push({ m: mm, y: yy, t0: Date.UTC(yy, mm, 1) + 5 * H, t1: Date.UTC(yy, mm + 1, 1) + 5 * H, label: MESF[mm] + (i === 0 ? ' *' : '') });
    }
    const lastM = months[nM - 1];
    const daysLast = (NOW - lastM.t0) / DAY;
    const daysPrev = nM > 1 ? (lastM.t0 - Math.max(months[0].t0, D.firstT)) / DAY : 0;
    const fallsAll = D.ots.filter((o) => okO(o) && o.prio !== 'Verde');
    const trendOf = (arr) => {
      const a = arr[arr.length - 1], b = arr.slice(0, -1).reduce((x, y) => x + y, 0);
      if (nM < 2 || daysPrev <= 0) return { t: 'aún sin comparar', c: '#5a6066' };
      if (!a && !b) return { t: 'sin fallas', c: '#5a6066' };
      if (!b) return { t: 'fallas nuevas', c: RED_DK };
      const pct = ((a / daysLast) / (b / daysPrev) - 1) * 100;
      if (Math.abs(pct) < 5) return { t: 'igual', c: '#5a6066' };
      return { t: (pct > 0 ? '▲ más fallas' : '▼ menos fallas'), c: pct > 0 ? RED_DK : GRN_TXT };
    };
    const selCell = st.cell || null;
    const tRaw = selM.filter((m) => m.eq).map((m) => {
      const mine = fallsAll.filter((o) => o.m === m);
      const per = months.map((mo) => { const xs = mine.filter((o) => o.start >= mo.t0 && o.start < mo.t1); return { n: xs.length, r: xs.filter((o) => o.prio === 'Rojo').length, xs }; });
      return { m, per, total: per.reduce((x, y) => x + y.n, 0) };
    }).filter((x) => x.total > 0 || MQ !== 'Todas').sort((a, b) => b.total - a.total);
    const tMax = Math.max(1, ...tRaw.map((x) => Math.max(...x.per.map((p) => p.n))));
    const trendRows = tRaw.map((x) => {
      const tr = trendOf(x.per.map((p) => p.n));
      return {
        name: x.m.name, total: String(x.total), trend: tr.t, trendColor: tr.c,
        cells: x.per.map((p, j) => {
          const al = p.n ? 0.12 + 0.83 * (p.n / tMax) : 0;
          const on = !!(selCell && selCell.m === x.m.name && selCell.j === j);
          return { pick: () => this.setState({ cell: on ? null : { m: x.m.name, j } }), pressed: String(on), border: on ? '2px solid #14161a' : '2px solid transparent', txt: String(p.n), bg: p.n ? 'rgba(225,6,0,' + al.toFixed(2) + ')' : '#f1f2f4', fg: p.n ? (al > 0.5 ? '#ffffff' : INK) : '#949aa1', title: x.m.name + ', ' + months[j].label + ': ' + plural(p.n, 'falla', 'fallas') + '. Toca para ver cuáles.' };
        })
      };
    });
    const trendCols = 'minmax(150px, 1.3fr) repeat(' + nM + ', minmax(64px, 1fr)) 60px 130px';
    let cellSel = { show: false, rows: [], title: '', sub: '' };
    if (selCell) {
      const ent = tRaw.find((x) => x.m.name === selCell.m);
      if (ent && ent.per[selCell.j]) {
        const xs = ent.per[selCell.j].xs.slice().sort((a, b) => a.start - b.start);
        const paroT = xs.reduce((a, o) => a + ((o.end || NOW) - o.start) / H, 0);
        cellSel = {
          show: true, title: ent.m.name + ' · ' + MESF[months[selCell.j].m],
          sub: plural(xs.length, 'falla', 'fallas') + ', ' + hTxt(paroT) + ' de paro',
          rows: xs.map((o) => ({
            prio: pst(o.prio)[3], pBg: pst(o.prio)[0], pFg: pst(o.prio)[1], rep: o.rep || 'Sin descripción', num: o.num, ini: dtLabel(o.start), codeDesc: o.c.desc || 'sin código', resp: o.resp,
            est: o.end ? 'Cerrada' : 'Abierta', estColor: o.end ? GRN_TXT : RED_DK, dur: o.end ? 'en ' + hTxt((o.end - o.start) / H) : 'lleva ' + ageTxt((NOW - o.start) / H)
          }))
        };
      }
    }
    const trendNote = 'Cada recuadro es el número de fallas de esa máquina en el mes; entre más rojo, más fallas. Toca un recuadro para ver cuáles fueron. * ' + MESF[lastM.m] + ' va hasta hoy.' + (nM < 2 ? ' Los datos empiezan el ' + dLabel(D.firstT) + ', así que la comparación entre meses aparece cuando haya un segundo mes.' : '');
    const tab = st.evo || 'heat';
    const tabOn = 'border: 0; padding: 0 14px; min-height: 42px; font-size: 13px; font-weight: 700; background: #14161a; color: #ffffff';
    const tabOff = 'border: 0; padding: 0 14px; min-height: 42px; font-size: 13px; font-weight: 500; background: #ffffff; color: #14161a';

    // Líneas
    const allOtF = D.ots.filter((o) => okO(o));
    const lineRaw = selM.filter((m) => m.eq).map((m) => {
      const mine = allOtF.filter((o) => o.m === m);
      const c = months.map((mo) => mine.filter((o) => o.start >= mo.t0 && o.start < mo.t1).length);
      return { name: m.name, c, total: c.reduce((a, b) => a + b, 0) };
    }).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
    const LPAL = ['#E10600', '#14161a', '#d9920a', '#1f5fd9'];
    const lNames = lineRaw.map((x) => x.name);
    const lsel = (st.lineSel || lineRaw.slice(0, 3).map((x) => x.name)).filter((n) => lNames.indexOf(n) >= 0);
    const lMax = Math.max(1, ...lineRaw.map((x) => Math.max(...x.c)));
    const lStep = lMax <= 5 ? 1 : lMax <= 10 ? 2 : lMax <= 25 ? 5 : 10;
    const lTop = Math.ceil(lMax / lStep) * lStep;
    const LX0 = 100, LX1 = 840, LY0 = 250, LY1 = 26, LVW = 900, LVH = 340;
    const lx = (j) => (nM === 1 ? (LX0 + LX1) / 2 : LX0 + (LX1 - LX0) * j / (nM - 1));
    const ly = (v) => LY0 - (LY0 - LY1) * v / lTop;
    const lineTicks = [];
    for (let v = 0; v <= lTop; v += lStep) lineTicks.push({ y: ly(v).toFixed(1), top: (ly(v) / LVH * 100).toFixed(2) + '%', v: String(v) });
    const lineMonths = months.map((mo, j) => ({ x: lx(j).toFixed(1), left: (lx(j) / LVW * 100).toFixed(2) + '%', full: MESF[mo.m] + (j === nM - 1 ? ' *' : ''), year: String(mo.y) }));
    const mkSeries = (x, color, w, withPts) => {
      const Pt = x.c.map((v, j) => [lx(j).toFixed(1), ly(v).toFixed(1)]);
      const n = Pt.length;
      return {
        d: n > 2 ? 'M' + Pt.slice(0, n - 1).map((p) => p.join(' ')).join(' L') : '',
        dLast: n > 1 ? 'M' + Pt[n - 2].join(' ') + ' L' + Pt[n - 1].join(' ') : '',
        sStyle: 'fill: none; stroke: ' + color + '; stroke-width: ' + w + 'px; stroke-linejoin: round; stroke-linecap: round',
        dStyle: 'fill: none; stroke: ' + color + '; stroke-width: ' + w + 'px; stroke-dasharray: 5 5; stroke-linecap: round',
        pts: withPts ? x.c.map((v, j) => ({ x: Pt[j][0], y: Pt[j][1], left: (Number(Pt[j][0]) / LVW * 100).toFixed(2) + '%', top: ((Number(Pt[j][1]) - 8) / LVH * 100).toFixed(2) + '%', color: color, v: String(v), cStyle: 'fill: ' + (j === n - 1 ? '#ffffff' : color) + '; stroke: ' + color + '; stroke-width: 2px' })) : []
      };
    };
    const lineSeries = lineRaw.filter((x) => lsel.indexOf(x.name) < 0).map((x) => mkSeries(x, '#cfd3d8', 1.5, false)).concat(lsel.map((n, i) => mkSeries(lineRaw.find((x) => x.name === n), LPAL[i], 3, true)));
    const chipOnS = 'display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px; border-radius: 8px; border: 1px solid #14161a; background: #ffffff; font-size: 13px; font-weight: 600; color: #14161a';
    const chipOffS = 'display: inline-flex; align-items: center; gap: 8px; min-height: 42px; padding: 0 12px; border-radius: 8px; border: 1px solid #d2d6db; background: #f5f6f7; font-size: 13px; font-weight: 500; color: #3d4248';
    const lineChips = lineRaw.map((x) => {
      const i = lsel.indexOf(x.name), on = i >= 0;
      return { name: x.name, total: String(x.total), pressed: String(on), color: on ? LPAL[i] : '#cfd3d8', style: on ? chipOnS : chipOffS, pick: () => { let nx = lsel.slice(); if (on) nx = nx.filter((v) => v !== x.name); else { nx.push(x.name); if (nx.length > 4) nx.shift(); } this.setState({ lineSel: nx }); } };
    });
    const lineAria = 'Órdenes de trabajo por máquina mes a mes' + (lsel.length ? ': ' + lsel.map((n) => n + ' ' + lineRaw.find((x) => x.name === n).c.join(', ')).join('; ') : '');

    // Historial de OS: ítem por ítem, cuándo quedó listo para recoger, cuándo se entregó y cuándo se recibió,
    // para ver si la demora fue del responsable o de quien no pasó a recoger. Solo por el responsable de la OS.
    const listoDe = (l, s) => (l.listo && l.entregado ? Math.min(l.listo, l.entregado) : l.listo || l.entregado || s.listo || null);
    const desde = (a, b) => hTxt(Math.max(0, b - a) / H);
    // Al redibujar se pierde dónde iba la lista: se guarda, se repone y se baja al detalle para no tener que buscarlo
    const verOs = (num) => {
      const sr = document.getElementById('dc-root')?.shadowRoot, top = sr?.getElementById('osLista')?.scrollTop ?? 0;
      this.setState({ osSel: num });
      setTimeout(() => { const l = sr?.getElementById('osLista'); if (l) l.scrollTop = top; if (num) sr?.getElementById('osDetalle')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    };
    const osTodas = D.os.filter((s) => s.ms.some(inM) && okSS(s) && (R === 'Todos' || s.resp === R) && s.t >= w0 && s.t < w1).sort((a, b) => b.t - a.t);
    const osHist = osTodas.map((s) => {
      const listos = s.lines.filter((l) => listoDe(l, s)).length;
      return {
        num: s.num, resp: s.resp, sol: s.sol, ini: dtLabel(s.t), listos: listos + ' de ' + s.lines.length,
        lColor: listos === s.lines.length ? GRN_TXT : listos ? AMB_TXT : '#5a6066',
        est: s.end ? 'Cerrada en ' + desde(s.t, s.end) : 'Abierta hace ' + ageTxt((NOW - s.t) / H), eColor: s.end ? GRN_TXT : RED_DK,
        bg: st.osSel === s.num ? 'rgba(225,6,0,.05)' : 'transparent', pick: () => verOs(st.osSel === s.num ? null : s.num)
      };
    });
    const sel = st.osSel ? D.os.find((s) => s.num === st.osSel) : null;
    let osDet = { show: false, items: [], resumen: [] };
    if (sel) {
      const fin = sel.end || NOW;
      const items = sel.lines.map((l) => {
        const L = listoDe(l, sel);
        const quien = l.recibido ? ['Recibido', GRN_TXT] : l.entregado ? ['Entregado, falta firmar el recibido', AMB_TXT]
          : L ? [(sel.end ? 'Listo, no lo recogieron antes del cierre' : 'Listo, esperando que lo recojan hace ' + ageTxt((NOW - L) / H)), AMB_TXT]
          : [(sel.end ? 'Se cerró sin marcarlo listo' : 'Sin marcar listo: pendiente del responsable'), RED_DK];
        return {
          ref: l.ref || l.desc || 'Ítem', cant: fmt(l.cant, l.cant % 1 ? 2 : 0) + ' ' + (l.medida || ''),
          listo: L ? dtLabel(L) : '—', tResp: L ? desde(sel.t, L) : (sel.end ? '—' : 'lleva ' + ageTxt((NOW - sel.t) / H)),
          entregado: l.entregado ? dtLabel(l.entregado) : '—', recibido: l.recibido ? dtLabel(l.recibido) : '—',
          espera: L ? desde(L, l.recibido || fin) + (l.recibido || sel.end ? '' : ' y sigue') : '—',
          est: quien[0], eColor: quien[1]
        };
      });
      const Ls = sel.lines.map((l) => listoDe(l, sel)), todos = Ls.every(Boolean) ? Math.max(...Ls) : null, n = Ls.filter(Boolean).length;
      const resumen = [
        'Pedida el ' + dtLabel(sel.t) + ' por ' + sel.sol.split(' (')[0] + '. Responsable: ' + sel.resp.split(' (')[0] + '.',
        n ? (todos ? 'Todos los ítems quedaron listos a las ' + desde(sel.t, todos) + ' de pedida.' : n + ' de ' + Ls.length + ' ítems listos; el primero a las ' + desde(sel.t, Math.min(...Ls.filter(Boolean))) + ' de pedida.') : 'Ningún ítem se marcó listo para recoger.',
        todos ? (sel.end ? 'Con todo listo, la orden tardó ' + desde(todos, sel.end) + ' más en cerrarse (esperando que recogieran o firmaran).' : 'Todo está listo hace ' + ageTxt((NOW - todos) / H) + ' y falta que lo recojan o firmen el recibido.') : '',
        sel.end ? 'Se cerró el ' + dtLabel(sel.end) + ', ' + desde(sel.t, sel.end) + ' después de pedida.' : 'Sigue abierta: lleva ' + ageTxt((NOW - sel.t) / H) + '.'
      ].filter(Boolean);
      osDet = { show: true, title: sel.num, sub: sel.lines.length + (sel.lines.length === 1 ? ' ítem' : ' ítems'), items, resumen };
    }

    // Insumos pendientes
    const osPend = openOs.slice().sort((a, b) => a.t - b.t).map((s) => {
      const ageH = (NOW - s.t) / H;
      const entregado = s.lines.some((l) => l.entregado);
      const l0 = s.lines[0];
      return {
        que: (l0.ref || l0.desc || 'Insumo') + (s.lines.length > 1 ? ' y ' + plural(s.lines.length - 1, 'ítem más', 'ítems más') : ''),
        num: s.num, maq: s.ms.map((m) => m.name).join(', '), sol: s.sol, age: ageTxt(ageH),
        ageColor: ageH > 48 ? RED_DK : INK, st: entregado ? 'entregado, falta confirmar recibido' : 'por entregar', stColor: entregado ? AMB_TXT : '#5a6066'
      };
    });

    // Lo que más se pide
    const osPeriod = D.os.filter((s) => okS(s) && s.t >= w0 && s.t < w1);
    const n2 = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const byRef = {};
    osPeriod.forEach((s) => s.lines.filter((l) => inM(l.m)).forEach((l) => {
      const key = n2(l.ref || l.desc) + '|' + l.medida;
      const x = byRef[key] = byRef[key] || { l, n: 0, cant: 0, maqs: {}, lh: 0, ln: 0 };
      x.n++; x.cant += Number(l.cant) || 0; x.maqs[l.m.name] = (x.maqs[l.m.name] || 0) + 1;
      if (s.end) { x.lh += (s.end - s.t) / H; x.ln++; }
    }));
    const parts = Object.values(byRef).sort((a, b) => b.n - a.n || b.cant - a.cant).slice(0, 10).map((x) => ({
      ref: x.l.ref || x.l.desc, marca: [x.l.desc !== x.l.ref ? x.l.desc : '', x.l.marca].filter(Boolean).join(' · '),
      maqs: Object.entries(x.maqs).sort((a, b) => b[1] - a[1]).slice(0, 3).map((e) => e[0]).join(', '),
      n: String(x.n), cant: fmt(x.cant, x.cant % 1 ? 2 : 0) + ' ' + (x.l.medida || ''), lead: x.ln ? hTxt(x.lh / x.ln) : 'pendiente'
    }));

    const filt = [];
    if (F !== 'Todos') filt.push(F);
    if (MQ !== 'Todas') filt.push(MQ);
    if (R !== 'Todos') filt.push('atiende ' + first(R));
    if (S !== 'Todos') filt.push('pidió ' + first(S));
    const nOtAll = D.ots.length;

    return {
      dataBadge: 'Datos del ' + dLabel(D.firstT) + ' al ' + dLabel(D.lastT) + ' ' + loc(D.lastT).getUTCFullYear(),
      dataSource: 'Registro de la app · ' + nOtAll + ' OT · ' + D.os.length + ' OS',
      showGuide: !!st.guide, guidePressed: String(!!st.guide), toggleGuide: () => this.setState({ guide: !st.guide }),
      printPage: () => { try { window.print(); } catch (e) {} },
      periodStr: String(P), frente: F, maquina: MQ, resp: R, sol: S,
      periodOpts: [7, 30, 90].map((p) => ({ v: String(p), label: 'Últimos ' + p + ' días' })),
      frenteOpts: [{ v: 'Todos', label: 'Todos los procesos' }].concat(procs.map((f) => ({ v: f, label: f }))),
      maqOpts: [{ v: 'Todas', label: 'Todas las máquinas' }].concat(inFrente.slice().sort((a, b) => a.name.localeCompare(b.name)).map((m) => ({ v: m.name, label: m.name }))),
      respOpts: [{ v: 'Todos', label: 'Todos' }].concat(respNames.map((n) => ({ v: n, label: n }))).concat(abNames.map((n) => ({ v: n, label: n + ' (insumos)' }))),
      solOpts: [{ v: 'Todos', label: 'Todos' }].concat(solNames.map((n) => ({ v: n, label: n }))),
      onPeriod: (e) => this.setState({ period: Number(e.target.value) }),
      onFrente: (e) => this.setState({ frente: e.target.value, maquina: 'Todas' }),
      onMaq: (e) => this.setState({ maquina: e.target.value }),
      onResp: (e) => this.setState({ resp: e.target.value }),
      onSol: (e) => this.setState({ sol: e.target.value }),
      clearFilters: () => this.setState({ period: 30, frente: 'Todos', maquina: 'Todas', resp: 'Todos', sol: 'Todos' }),
      rangeLabel: dLabel(w0) + ' al ' + dLabel(w1), filterTxt: filt.length ? ' · ' + filt.join(' · ') : '',
      status, resumen, kpis,
      todo, openRows, noOpen: openRows.length === 0, showAllOpen: !!st.allOpen, allOpenPressed: String(!!st.allOpen),
      allOpenLabel: st.allOpen ? 'Ocultar tabla' : 'Ver las ' + openRows.length + ' en tabla', toggleAllOpen: () => this.setState({ allOpen: !st.allOpen }),
      dispRows, noDisp: dispRows.length === 0, metaLeft, metaLabel: meta + ' %',
      allMaqPressed: String(!!st.allMaq), allMaqLabel: st.allMaq ? 'Solo las que fallaron' : 'Ver todas (' + dispRaw.length + ')', toggleAllMaq: () => this.setState({ allMaq: !st.allMaq }),
      pareto, noPareto: pareto.length === 0, paretoNote,
      paretoCount: plist.length > 10 ? ' (de ' + plist.length + ' tipos registrados)' : plist.length ? ' (en este período hay ' + plural(plist.length, 'tipo', 'tipos') + ')' : '',
      bucketWord: daily ? 'día' : 'semana', buckets,
      carga, noCarga: carga.length === 0,
      slaOTRows: slaRows(slaOT, 'órdenes'), slaOSRows: slaRows(slaOS, 'solicitudes'),
      genRows, genTot, noGen: genRows.length === 0, genOsRows, genOsTot, noGenOs: genOsRows.length === 0,
      solRows, solTot, noSol: solRows.length === 0,
      isHeat: tab === 'heat', isLine: tab === 'line',
      evoHeat: () => this.setState({ evo: 'heat' }), evoLine: () => this.setState({ evo: 'line' }),
      evoHeatOn: String(tab === 'heat'), evoLineOn: String(tab === 'line'), evoHeatStyle: tab === 'heat' ? tabOn : tabOff, evoLineStyle: tab === 'line' ? tabOn : tabOff,
      evoHelp: tab === 'heat' ? 'Fallas (rojas y amarillas) de cada máquina por mes. No depende del período elegido.' : 'Todas las órdenes de trabajo de cada máquina por mes. No depende del período elegido.',
      trendMonths: months.map((mo) => ({ label: mo.label })), trendRows, trendCols, trendNote, cellSel, closeCell: () => this.setState({ cell: null }),
      lineChips, lineTicks, lineMonths, lineSeries, lineAria,
      osPend, noOsPend: osPend.length === 0, parts, osHist, noOsHist: osHist.length === 0, osDet, osHistOpen: !!st.osHist, osHistAria: String(!!st.osHist), osHistBorde: st.osHist ? '1px solid #e3e5e9' : '0', osHistFlecha: (st.osHist ? 'Ocultar ▴' : 'Ver ' + osHist.length + ' órdenes ▾'), toggleOsHist: () => this.setState({ osHist: !st.osHist }), closeOs: () => this.setState({ osSel: null }),
      horasLabel: horasDia + ' h al día, ' + diasSemana + ' días a la semana'
    };
  }
}

const DC_CSS = ':host{all:initial;display:block;margin:0;background:#f1f2f4}' +
  'a{color:#B00500}a:hover{color:#E10600}' +
  'button,select{font-family:inherit}' +
  'button{cursor:pointer}' +
  'button:focus-visible,select:focus-visible,a:focus-visible,input:focus-visible{outline:2px solid #E10600;outline-offset:2px}' +
  '@media print{.noprint{display:none!important}}' +
  // Celular: solo acomoda lo que no cabe; en computador el diseño queda igual (las clases m-* están en la plantilla)
  '@media (max-width:700px){' +
    '.m-pagina{padding:14px 12px 24px!important;gap:14px!important}' +
    '.m-filtros>div{flex:1 1 100%!important}.m-filtros select{width:100%;max-width:none!important}' +
    '.m-estado{flex:1 1 100%!important;border-right:0!important;border-bottom:1px solid #e3e5e9}' +
    '.m-una-col{grid-template-columns:minmax(0,1fr)!important;padding:12px!important}' +
    // máquinas paradas: nombre y valor arriba, la barra a lo ancho debajo
    '.m-disp{grid-template-columns:minmax(0,1fr) auto!important;gap:6px 12px!important}' +
    '.m-disp>div:nth-child(2){grid-column:1/-1;order:3}' +
    // tablas anchas: cada fila es una tarjeta con el título de cada dato (data-label lo pone el motor)
    '.m-tarjetas{min-width:0!important;display:block}.m-tarjetas thead{display:none}.m-tarjetas tbody{display:block}' +
    '.m-tarjetas tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px 12px;padding:12px 14px;border-bottom:1px solid #e3e5e9}' +
    '.m-tarjetas td{display:block;padding:0!important;border:0!important;text-align:left!important;white-space:normal!important;width:auto!important}' +
    '.m-tarjetas td:first-child{grid-column:1/-1}' +
    '.m-tarjetas td[data-label]:not([data-label=""])::before{content:attr(data-label);display:block;font-size:11px;font-weight:600;color:#5a6066;margin-bottom:2px}' +
  '}';

function iniciarMotor(raw) {
  // Mini motor de plantillas para el dashboard (sc-for, sc-if, {{campos}} y eventos).
  var SVG = 'http://www.w3.org/2000/svg';
  var src = document.getElementById('dc-tpl').textContent;
  var xml = new DOMParser().parseFromString('<div xmlns="http://www.w3.org/1999/xhtml">' + src + '</div>', 'application/xml');
  // El dashboard va aislado (shadow DOM): los estilos de la app no le llegan y se ve igual que el diseño original.
  // Estas son las reglas base que traía el HTML original (body → :host).
  var host = document.getElementById('dc-root');
  var shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>' + DC_CSS + '</style><div></div>';
  var root = shadow.lastChild;
  if (xml.getElementsByTagName('parsererror').length) { root.textContent = 'Error leyendo la plantilla del dashboard.'; return; }
  var tplRoot = xml.documentElement;
  var comp = new Component({});
  comp.state.raw = raw;

  function lookup(path, scopes) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
    var parts = path.split('.');
    for (var i = scopes.length - 1; i >= 0; i--) {
      var s = scopes[i];
      if (s && Object.prototype.hasOwnProperty.call(s, parts[0])) {
        var v = s[parts[0]];
        for (var k = 1; k < parts.length; k++) { if (v == null) return undefined; v = v[parts[k]]; }
        return v;
      }
    }
    return undefined;
  }
  var FULL = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  var ANY = /\{\{\s*([^}]+?)\s*\}\}/g;
  function interp(str, scopes) {
    var m = FULL.exec(str);
    if (m) return lookup(m[1], scopes);
    return str.replace(ANY, function (_, p) { var v = lookup(p, scopes); return v == null ? '' : String(v); });
  }

  function render(node, scopes, out) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (t.indexOf('{{') >= 0) { var v = interp(t, scopes); t = v == null ? '' : String(v); }
      out.appendChild(document.createTextNode(t));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName.toLowerCase();
    var i;
    if (tag === 'sc-for') {
      var list = interp(node.getAttribute('list') || '', scopes) || [];
      var as = node.getAttribute('as') || 'item';
      for (i = 0; i < list.length; i++) {
        var sc = { $index: i }; sc[as] = list[i];
        var s2 = scopes.concat([sc]);
        for (var c = node.firstChild; c; c = c.nextSibling) render(c, s2, out);
      }
      return;
    }
    if (tag === 'sc-if') {
      if (interp(node.getAttribute('value') || '', scopes)) for (var c2 = node.firstChild; c2; c2 = c2.nextSibling) render(c2, scopes, out);
      return;
    }
    var el = node.namespaceURI === SVG ? document.createElementNS(SVG, node.localName) : document.createElement(node.localName);
    var valueProp;
    var attrs = node.attributes;
    for (i = 0; i < attrs.length; i++) {
      var n = attrs[i].name, val = attrs[i].value;
      if (n === 'xmlns' || n.indexOf('hint-') === 0) continue;
      if (n === 'data-opts') {
        var opts = lookup(val, scopes) || [];
        for (var j = 0; j < opts.length; j++) { var op = document.createElement('option'); op.value = opts[j].v; op.textContent = opts[j].label; el.appendChild(op); }
        continue;
      }
      if (/^on[a-z]+$/i.test(n)) {
        var fn = interp(val, scopes);
        if (typeof fn === 'function') el.addEventListener(n.slice(2).toLowerCase(), fn);
        continue;
      }
      if (val.indexOf('{{') >= 0) val = interp(val, scopes);
      if (val === false || val == null) continue;
      if (n === 'value' && (tag === 'select' || tag === 'input')) { valueProp = val; continue; }
      el.setAttribute(n, val === true ? '' : String(val));
    }
    for (var ch = node.firstChild; ch; ch = ch.nextSibling) render(ch, scopes, el);
    if (valueProp !== undefined) el.value = String(valueProp);
    out.appendChild(el);
  }

  var pending = false;
  function doRender() {
    pending = false;
    var vals;
    try { vals = comp.renderVals(); } catch (e) { console.error(e); root.textContent = 'Error calculando el dashboard: ' + e.message; return; }
    var frag = document.createDocumentFragment();
    for (var c = tplRoot.firstChild; c; c = c.nextSibling) render(c, [vals], frag);
    var y = window.scrollY;
    root.replaceChildren(frag);
    // Título de cada columna en sus celdas, para las tablas que en el celular se ven como tarjetas
    root.querySelectorAll('table.m-tarjetas').forEach(function (t) {
      var h = Array.prototype.map.call(t.querySelectorAll('th'), function (x) { return x.textContent.trim(); });
      t.querySelectorAll('tbody tr').forEach(function (tr) { Array.prototype.forEach.call(tr.children, function (td, i) { td.setAttribute('data-label', h[i] || ''); }); });
    });
    window.scrollTo(0, y);
  }
  window.__dcRender = function () { if (pending) return; pending = true; Promise.resolve().then(doRender); };
  doRender();
}

// ---------------- Datos desde Supabase ----------------
// Fecha y hora de Colombia como "AAAA-MM-DD HH:MM", el formato que espera data()
const hora = (f) => f ? new Date(f).toLocaleString("sv-SE", { timeZone: "America/Bogota" }).slice(0, 16) : null;

// Aviso en la pantalla de espera (dashboard.html): error o sin órdenes, con el mismo diseño
function estado(titulo, texto, reintentar) {
  $("dcEstado").closest(".dc-espera").setAttribute("aria-busy", "false");
  $("dcEstado").classList.add(reintentar ? "error" : "vacio");
  $("dcEstadoTitulo").textContent = titulo;
  $("dcEstadoTexto").textContent = texto;
  $("dcReintentar").hidden = !reintentar;
}
$("dcReintentar").onclick = () => location.reload();

async function cargar() {
  // shortcut: trae todas las órdenes (la evolución mes a mes va desde la primera); paginar si pasan de 10.000
  const [ot, os, us] = await Promise.all([
    db.from("ordenes_trabajo").select("numero, creado_en, cerrada_en, estado, creado_por, responsable, maquina, prioridad, requiere_ats, requiere_permiso, " +
      "ot_lineas(codigo_falla, reporte, codigos_falla(descripcion))").order("creado_en").limit(10000),
    db.from("ordenes_suministro").select("numero, creado_en, cerrada_en, listo_recoger_en, estado, creado_por, responsable, prioridad, " +
      "ordenes_trabajo!ordenes_suministro_ot_id_fkey(numero), os_items(id, maquina, descripcion, funcion, referencia, marca, codigo, cantidad, medida, entregado_en, recibido_en, listo_recoger_en)")
      .order("creado_en").limit(10000),
    db.from("usuarios").select("id, nombre, frente, encargo"),
  ]);
  const error = ot.error || os.error || us.error;
  if (error) return estado("No se pudieron cargar las órdenes", error.message + ". Revise la conexión e intente de nuevo.", true);
  if (!ot.data.length && !os.data.length) return estado("Todavía no hay órdenes", "El dashboard se llena solo cuando se registren órdenes de trabajo o de suministro.");
  // "Nombre (Frente · Se encarga de)": de ahí saca data() el área de cada persona
  const nombres = new Map(us.data.map((u) => [u.id, quien(u)]));
  const n = (id) => nombres.get(id) ?? "";
  const raw = {
    ot: ot.data.map((o) => {
      const l = o.ot_lineas[0];   // varias líneas: manda el primer código; los reportes van todos
      return [o.numero, hora(o.creado_en), o.estado === "Cerrada" ? hora(o.cerrada_en) : null, n(o.creado_por), n(o.responsable),
        o.maquina || "Sin máquina", o.prioridad, l ? String(l.codigo_falla).padStart(2, "0") : "S/C", l ? l.codigos_falla?.descripcion ?? "" : "Sin código",
        o.ot_lineas.map((x) => x.reporte).filter(Boolean).join("; "), !!o.requiere_ats, !!o.requiere_permiso];
    }),
    os: os.data.filter((o) => o.os_items.length).map((o) => ({
      num: o.numero, t: hora(o.creado_en), end: o.estado === "Cerrada" ? hora(o.cerrada_en) : null, listo: hora(o.listo_recoger_en), estado: o.estado === "Cerrada" ? "Cerrada" : "Abierta",
      sol: n(o.creado_por), resp: n(o.responsable), prio: o.prioridad, ot: o.ordenes_trabajo?.numero ?? null,
      lines: [...o.os_items].sort((a, b) => a.id - b.id).map((i) => [i.maquina || "Sin máquina", i.descripcion ?? i.funcion, i.referencia, i.marca, i.codigo,
        Math.round((Number(i.cantidad) || 0) * 100) / 100, i.medida, i.funcion, hora(i.entregado_en), hora(i.recibido_en), hora(i.listo_recoger_en)]),
    })),
  };
  iniciarMotor(raw);
}

// Solo el rol admin ve el dashboard; la base tampoco le entrega a otros roles la lista completa de órdenes
iniciarSesion((perfil) => {
  if (perfil.rol === "admin") return cargar();
  $("vistaApp").innerHTML = `<div class="container"><div class="card"><h2>Acceso restringido</h2>
    <p class="nota">El dashboard es solo para la Dirección de Operaciones.</p>
    <p><a class="btn btn-red" href="registro.html">Ir al registro</a></p></div></div>`;
});
