'use strict';
// ============================================================
//  Guion de la práctica y cuaderno de laboratorio (nivel guiado)
//  El alumno escribe cada valor y la práctica lo comprueba como
//  lo haría un técnico de laboratorio: condiciones de la medida,
//  valor, cifras y unidad. El técnico solo dice una cosa cada vez.
// ============================================================

const PASOS = [
    ['Leer la temperatura y la presión de la sala', 'Con la llave abierta, el aire del matraz está a la presión de la sala. Arrastra el ojo hasta el final de la columna roja.'],
    ['Cerrar la llave para encerrar el aire', 'La ley vale para una cantidad fija de gas en un volumen fijo. Toca la maneta azul.'],
    ['Llenar el baño con agua y hielo, y leer', 'El agua tiene que cubrir el matraz entero. Lleva la jarra hasta el borde del vaso.'],
    ['Calentar hasta 20, 40, 60 y 80 °C y leer', 'Gira los mandos de la placa. Apaga un poco antes: la placa sigue caliente y el agua aún sube.'],
    ['Probar P / t con la temperatura en °C', '¿Sale constante? Compruébalo con dos medidas.'],
    ['Pasar a kelvin y calcular P / T', 'T = t + 273. ¿Y ahora, se repite el cociente?'],
    ['Alargar la recta de P frente a t hasta P = 0', 'Sube o baja los dos extremos de la regla hasta que pase por tus puntos.'],
    ['Dibujar la gráfica P frente a T en kelvin', 'Cambia la gráfica a «T en K» y mira por dónde pasa la recta.'],
    ['Explicarlo con partículas', '¿Por qué sube la presión al calentar el aire encerrado?'],
];
const N_PASOS = PASOS.length;
const N_FILAS = MEDIDAS.length;

const PREGUNTA = [
    { txt: 'Las partículas del aire se dilatan y ocupan más sitio.',
      exp: 'No. Las partículas no cambian de tamaño al calentarlas. Lo que cambia es lo deprisa que se mueven.' },
    { txt: 'Al calentar aparecen más partículas de aire.',
      exp: 'No. El matraz está cerrado: no entra ni sale aire, y el calor no crea partículas.' },
    { txt: 'Las partículas se mueven más deprisa y chocan con las paredes más veces y con más fuerza.', ok: true,
      exp: 'Eso es. Cada choque es más fuerte y hay más choques por segundo, así que la presión sube. Cuanto más frío, más despacio se mueven: en el cero absoluto la presión sería cero.' },
    { txt: 'El calor es una sustancia que entra en el matraz y empuja las paredes.',
      exp: 'No. El calor no es una sustancia: es energía que pasa del agua al aire y hace que sus partículas se muevan más deprisa.' },
];

let CU = {};
function cuadernoNuevo() {
    CU = { txt: {}, val: {}, ok: {}, tec: null, saltadas: {}, leida: {}, ceroOk: false, cero: null, vistoK: false, resp: null, terminado: false,
        guionAbierto: false, regla: { a: 62, b: 84 }, grafK: false, tecGraf: null };
    cerrarGrafica();
}

function filaHecha(i) { return !!(CU.ok['t' + i] && CU.ok['p' + i]); }
function filaCerrada(i) { return filaHecha(i) || !!CU.saltadas[i]; }
function filasConDatos() { return MEDIDAS.map((_, k) => k + 1).filter(filaHecha); }
function filaActual() { for (let i = 1; i <= N_FILAS; i++) if (!filaCerrada(i)) return i; return 0; }
// Medidas con las que se prueba P / t en °C: las de 40 y 80 °C, o las dos más calientes que haya
function filasPrueba() {
    const pref = [4, 6].filter(filaHecha);
    return pref.length === 2 ? pref : [3, 4, 5, 6].filter(filaHecha).slice(-2);
}
function kelvinHechos() { return filasConDatos().every(i => CU.ok['k' + i] && CU.ok['r' + i]); }
function pasoActual() {
    if (E.nivel !== 'guiada') return 0;
    if (!filaHecha(1)) return 1;
    if (E.llave) return 2;
    if (!filaHecha(2)) return 3;
    if (![3, 4, 5, 6].every(filaCerrada)) return 4;
    if (!(CU.ok.pc1 && CU.ok.pc2)) return 5;
    if (!kelvinHechos()) return 6;
    if (!CU.ceroOk) return 7;
    if (!CU.vistoK) return 8;
    if (!CU.terminado) return 9;
    return 10;
}
function alCambiarPaso(paso) {
    if (paso === 7 && !CU.ceroOk) abrirGrafica();
}

// Si el agua pasa de una temperatura sin que se apunte, esa fila se salta
function cuadernoVigilar() {
    if (E.nivel !== 'guiada' || pasoActual() !== 4) return;
    const fila = filaActual(), m = MEDIDAS[fila - 1];
    if (fila >= 3 && E.tTermo > m.max + 0.5) {
        CU.saltadas[fila] = true;
        ['t' + fila, 'p' + fila].forEach(k => { CU.ok[k] = false; CU.txt[k] = ''; });
        const quedan = [3, 4, 5, 6].filter(i => filaHecha(i) || !filaCerrada(i)).length;
        CU.tec = { tipo: 'revisa', msg: quedan < 2
            ? i18n.t('Te has pasado de {max} °C sin apuntar la medida. Ya no quedan bastantes medidas calientes: empieza de nuevo (↺) y apaga la placa unos grados antes.', { max: m.max })
            : i18n.t('Te has pasado de {max} °C sin apuntar la medida «{r}». No pasa nada: esa fila queda sin hacer y sigues con la siguiente. Apaga la placa unos grados antes.', { max: m.max, r: i18n.t(m.rotulo) }) };
        anunciar(CU.tec.msg);
        renderCuaderno();
    }
}

// ── Guion ──────────────────────────────────────────────────
function renderGuion() {
    if (E.nivel !== 'guiada') return;
    const a = pasoActual() - 1, completo = a >= N_PASOS;
    const li = i => `<li class="ahora" aria-current="step"><i>${i + 1}</i><div><b>${i18n.t(PASOS[i][0])}</b><span>${i18n.t(PASOS[i][1])}</span></div></li>`;
    document.getElementById('lista-pasos').innerHTML = PASOS.map((p, i) => i < a
        ? `<li class="hecho"><i aria-hidden="true">✓</i><span class="sr-only">${i18n.t('Hecho:')} </span>${i18n.t(p[0])}</li>`
        : i === a ? li(i) : `<li><i>${i + 1}</i>${i18n.t(p[0])}</li>`).join('');
    const nota = document.getElementById('guion-paso');
    nota.textContent = completo ? '✓ ' + i18n.t('{n} de {n}', { n: N_PASOS }) : i18n.t('Paso {a} de {n}', { a: a + 1, n: N_PASOS });
    nota.classList.toggle('completo', completo);
    document.getElementById('guion-cab').setAttribute('aria-expanded', String(CU.guionAbierto));
    document.getElementById('guion-cuerpo').hidden = !CU.guionAbierto;
    const plegado = document.getElementById('guion-plegado');
    plegado.hidden = CU.guionAbierto || completo;
    plegado.innerHTML = completo ? '' : li(a);
}

// ── Leer lo que escribe el alumno ──────────────────────────
function leerEntrada(texto) {
    const s = String(texto).trim().replace('−', '-');
    const m = /^(-?\d+(?:[.,]\d+)?)\s*(.*)$/.exec(s);
    if (!m) return null;
    const num = m[1].replace(',', '.');
    const dec = num.includes('.') ? num.split('.')[1].length : 0;
    const unidad = m[2].toLowerCase().replace(/\s+/g, '').replace('º', '°').replace(/\.$/, '');
    return { x: parseFloat(num), dec, unidad };
}
const UNIDADES = { t: ['°c', 'c'], p: ['kpa'], k: ['k'], r: ['kpa/k'], pc: ['kpa/°c', 'kpa/c'] };
const NOMBRE_UNIDAD = { t: 'el termómetro mide en grados Celsius (°C)', p: 'el manómetro mide en kilopascales (kPa)', k: 'la temperatura absoluta va en kelvin (K)', r: 'P / T va en kPa/K', pc: 'este cociente va en kPa/°C' };

// Cada medida se toma en orden y en las condiciones de su fila
function condicionesFila(i) {
    const T = (s, v) => i18n.t(s, v), fila = filaActual();
    if (i !== fila) return T('Ve en orden: ahora toca la fila «{r}».', { r: T(MEDIDAS[fila - 1].rotulo) });
    if (i === 1) {
        if (E.agua > 1) return T('El termómetro ya está en el agua: empieza de nuevo (↺) para leer la sala.');
        if (!todoQuieto()) return T('Espera a que el termómetro se pare.');
        return '';
    }
    if (E.llave) return T('Antes de medir, cierra la llave para encerrar el aire.');
    if (E.fluye) return T('Espera a que el agua se quede quieta.');
    if (cubierto() < 1) return T('El agua no cubre el matraz entero: el aire de arriba no está a la temperatura del baño. Echa toda el agua de la jarra.');
    if (E.pot > 0) return T('La placa está encendida y el agua sigue subiendo: apágala y espera a que el termómetro y el manómetro se paren.');
    if (calorPorSegundo() >= 0.04) return T('Acabas de apagar: la placa sigue caliente y el agua aún sube. Espera a que las lecturas se paren.');
    if (E.estrat > 0.4) return T('El agitador está parado y el agua de arriba está más fría que la de abajo: el termómetro no marca la temperatura del aire del matraz. Pon el agitador y espera.');
    if (!todoQuieto()) return T('La presión aún cambia: el aire del matraz todavía no está a la temperatura del agua. Espera a que las lecturas se paren.');
    if (i === 2 && E.hielo <= 0) return T('Ya no queda hielo: empieza de nuevo (↺) para medir a 0 °C.');
    return '';
}

let pintando = false;
function comprobar(id) {
    const texto = (CU.txt[id] || '').trim();
    if (pintando || !texto || CU.ok[id]) return;
    const tipo = id.replace(/\d+$/, ''), i = parseInt(id.replace(/^\D+/, ''), 10);
    const T = (s, v) => i18n.t(s, v);
    const bien = msg => { CU.ok[id] = true; CU.tec = { tipo: 'bien', msg }; };
    const revisa = msg => { CU.ok[id] = false; CU.tec = { tipo: 'revisa', msg }; };
    const hecho = () => { renderCuaderno(true); renderGuion(); if (CU.tec) anunciar((CU.tec.tipo === 'bien' ? '' : T('Revisa:') + ' ') + CU.tec.msg); };
    const e = leerEntrada(texto);

    if (!e) { revisa(T('Escribe el número que has leído, por ejemplo {ej}.', { ej: i18n.num(21.5, 1) })); return hecho(); }
    if (e.unidad && !UNIDADES[tipo].includes(e.unidad)) { revisa(T('Revisa la unidad: {u}.', { u: T(NOMBRE_UNIDAD[tipo]) })); return hecho(); }
    const x = e.x;
    CU.val[id] = x;

    if (tipo === 't' || tipo === 'p') {
        const pega = condicionesFila(i);
        if (pega) { revisa(pega); return hecho(); }
    }
    if (tipo === 't') {
        const real = E.tTermo, m = MEDIDAS[i - 1], ap = lecturaAparente();
        if (e.dec > 1 || Math.abs(x * 2 - Math.round(x * 2)) > 1e-6) revisa(T('Sobran cifras: con rayas de 1 °C se aprecia, como mucho, medio grado.'));
        else if (i >= 3 && real < m.min) revisa(T('Aún es pronto: esta medida se toma hacia {o} °C. Calienta un poco más.', { o: m.objetivo }));
        else if (Math.abs(x - real) <= 0.52) {
            const raya = Math.round(real);
            if (Math.abs(real - raya) < 0.15) bien(T('Bien: la columna llega justo a la raya de {v} °C.', { v: raya }));
            else bien(T('Válida: la columna queda entre {a} y {b} °C, y vale apreciar medio grado.', { a: Math.floor(real), b: Math.floor(real) + 1 }));
            CU.leida[i] = real;
        }
        else if (!ojoBien() && Math.abs(x - ap) <= 0.76) revisa(T(E.ojo > E.tTermo
            ? 'Revisa: tu ojo está por encima del final de la columna y por eso lees de menos. Ponlo a su altura y vuelve a leer.'
            : 'Revisa: tu ojo está por debajo del final de la columna y por eso lees de más. Ponlo a su altura y vuelve a leer.'));
        else if (Math.abs(x - real) <= 3) revisa(T('Casi. Cuenta las rayas desde el número más cercano: cada raya vale 1 °C.'));
        else revisa(T('Revisa la lectura: lleva el ojo al final de la columna roja y mira la vista ampliada.'));
    } else if (tipo === 'p') {
        if (CU.ok['t' + i] && Math.abs(E.tTermo - CU.leida[i]) > 0.6) {
            CU.ok['t' + i] = false; CU.txt['t' + i] = ''; CU.txt[id] = '';
            CU.tec = { tipo: 'revisa', msg: T('La temperatura ha cambiado desde que la apuntaste: vuelve a leer el termómetro y, después, el manómetro.') };
            return hecho();
        }
        if (e.dec > 1) revisa(T('Sobran cifras: este manómetro solo da décimas de kilopascal.'));
        else if (Math.abs(x - E.pantalla) > 0.051) revisa(T('Revisa: copia el número de la pantalla del manómetro, con su decimal.'));
        else if (e.dec === 0) revisa(T('Faltan cifras: escribe {v}. El cero también es una cifra que da el manómetro.', { v: i18n.num(E.pantalla, 1) }));
        else if (!CU.ok['t' + i]) bien(T('Bien: el manómetro da décimas de kilopascal. Apunta también la temperatura.'));
        else if (i === 1) bien(T('Bien. Con la llave abierta, el aire del matraz está a la presión de la sala.'));
        else if (i === 2) bien(T('Bien. La presión ha bajado porque el aire se ha enfriado, no porque falte aire: el matraz sigue cerrado.'));
        else if (CU.val['t' + i] > MEDIDAS[i - 1].objetivo + 2) bien(T('Vale, aunque te has pasado de {o} °C: la placa sigue calentando después de apagarla. La próxima vez apaga unos grados antes.', { o: MEDIDAS[i - 1].objetivo }));
        else bien(T('Bien apuntada: la temperatura y la presión, con las lecturas paradas.'));
    } else if (tipo === 'pc') {
        const f = filasPrueba()[i - 1], esp = CU.val['p' + f] / CU.val['t' + f];
        if (Math.abs(x - esp) > Math.max(0.01, esp * 0.01)) revisa(T('Revisa la división: tu presión entre tu temperatura en °C de esa medida.'));
        else {
            bien(T('Bien calculado.'));
            if (CU.ok[i === 1 ? 'pc2' : 'pc1']) CU.tec.msg = T('Con °C sale {a} y {b} kPa/°C: no se repite. Al doblar la temperatura en °C la presión no se dobla, porque 0 °C no es la temperatura a la que el aire deja de empujar. Prueba en kelvin.', { a: i18n.num(i === 1 ? x : CU.val.pc1, 2), b: i18n.num(i === 2 ? x : CU.val.pc2, 2) });
        }
    } else if (tipo === 'k') {
        const t = CU.val['t' + i];
        if (Math.abs(x - (t + 273)) <= 0.01 || Math.abs(x - (t + T0K)) <= 0.051) bien(T('Bien: T = t + 273.'));
        else if (Math.abs(x - (t - 273)) < 0.2) revisa(T('Hay que sumar 273, no restar: en kelvin todas las temperaturas son positivas.'));
        else revisa(T('Suma 273 a tu temperatura en °C: T = t + 273.'));
    } else if (tipo === 'r') {
        const esp = CU.val['p' + i] / CU.val['k' + i], t = CU.val['t' + i];
        if (t && Math.abs(x - CU.val['p' + i] / t) < 0.01 && Math.abs(x - esp) > 0.002) revisa(T('Has dividido entre la temperatura en °C. Usa T en kelvin.'));
        else if (Math.abs(x - esp) > 0.0006 + 0.5 * Math.pow(10, -e.dec)) revisa(T('Revisa la división: tu presión entre T en kelvin.'));
        else if (e.dec < 3) revisa(T('Faltan cifras: da P / T con tres decimales.'));
        else if (e.dec > 4) revisa(T('Sobran cifras: con tres decimales basta.'));
        else {
            bien(T('Bien calculado.'));
            CU.ok[id] = true;
            if (kelvinHechos()) resultadoLey();
        }
    }
    if (CU.ok[id]) CU.txt[id] = texto;
    hecho();
}

function kAlumno() {
    const rs = filasConDatos().map(i => CU.val['r' + i]).filter(v => v > 0);
    return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
}
function dispersion() {
    const rs = filasConDatos().map(i => CU.val['r' + i]), k = kAlumno();
    return (Math.max(...rs) - Math.min(...rs)) / k * 100;
}
function resultadoLey() {
    const k = kAlumno(), c = dispersion();
    CU.tec = c < 2
        ? { tipo: 'bien', msg: i18n.t('P / T vale unos {k} kPa/K en todas las medidas: entre la mayor y la menor cambia solo un {c} %. A volumen constante, P / T es constante si la temperatura está en kelvin: es la ley de Gay-Lussac.', { k: i18n.num(k, 3), c: i18n.num(c, 1) }) }
        : { tipo: 'revisa', msg: i18n.t('P / T cambia un {c} % entre la medida mayor y la menor. Es mucho para esta práctica: puede que alguna lectura se tomara antes de tiempo.', { c: i18n.num(c, 1) }) };
}

function elegirRespuesta(k) {
    if (pasoActual() !== 9) return;
    CU.resp = k;
    if (PREGUNTA[k].ok) { CU.terminado = true; CU.tec = null; }
    anunciar(i18n.t(PREGUNTA[k].exp));
    renderGuion(); renderCuaderno();
}

// ── Gráfica con la regla (sobre el banco) ──────────────────
const REGLA_T = { a: -150, b: 80 };
function reglaEn(t) { return CU.regla.a + (CU.regla.b - CU.regla.a) * (t - REGLA_T.a) / (REGLA_T.b - REGLA_T.a); }
function corteRegla() { return CU.regla.b > CU.regla.a ? REGLA_T.a - CU.regla.a * (REGLA_T.b - REGLA_T.a) / (CU.regla.b - CU.regla.a) : NaN; }
function puntosAlumno() { return filasConDatos().map(i => ({ t: CU.val['t' + i], p: CU.val['p' + i], k: CU.val['k' + i] })); }
const menos = s => String(s).replace('-', '−');

function abrirGrafica() {
    if (!filasConDatos().length) return;
    document.getElementById('velo').hidden = false;
    document.getElementById('sobre').hidden = false;
    dibujarGrafica();
    const foco = document.querySelector('#graf [data-asa]') || document.getElementById('sobre-cerrar');
    if (foco && foco.focus) foco.focus({ preventScroll: true });
}
function cerrarGrafica() {
    const s = document.getElementById('sobre');
    if (!s || s.hidden) return;
    s.hidden = true; document.getElementById('velo').hidden = true;
}
function dibujarGrafica() {
    const gs = document.getElementById('graf'), pts = puntosAlumno(), kel = CU.grafK && CU.ceroOk;
    while (gs.firstChild) gs.removeChild(gs.firstChild);
    document.getElementById('graf-c').setAttribute('aria-pressed', !kel);
    document.getElementById('graf-k').setAttribute('aria-pressed', kel);
    document.getElementById('graf-k').disabled = !CU.ceroOk;
    const titulo = document.getElementById('sobre-titulo'), pie = document.getElementById('graf-texto'), fijar = document.getElementById('graf-fijar');
    fijar.hidden = CU.ceroOk;
    if (kel) {
        titulo.textContent = i18n.t('P frente a T · en kelvin');
        const G = K.grafica(gs, { W: 796, H: 446, x0: 0, x1: 400, y0: 0, y1: 120, dx: 50, dy: 20, dxm: 10, dym: 4, ejeX: 'T (K)', ejeY: 'P (kPa)' });
        const k = kAlumno();
        K.el('line', { x1: G.X(0), y1: G.Y(0), x2: G.X(Math.min(396, 118 / k)), y2: G.Y(k * Math.min(396, 118 / k)), stroke: '#005a80', 'stroke-width': 2 }, gs);
        pts.forEach(q => K.punto(gs, G.X(q.k), G.Y(q.p), 0, 0));
        K.el('circle', { cx: G.X(0), cy: G.Y(0), r: 7, fill: 'none', stroke: '#b3261e', 'stroke-width': 2.4 }, gs);
        K.txt(gs, G.X(0) + 30, G.Y(0) - 7, i18n.t('0 K: P = 0'), { 'font-size': 15, 'font-weight': 700, fill: '#b3261e', stroke: '#fffefb', 'stroke-width': 4, 'paint-order': 'stroke' });
        pie.innerHTML = i18n.t('En kelvin la recta pasa por el origen: <b>P = k · T</b>, con k = {k} kPa/K. Si T se dobla, P se dobla.', { k: i18n.num(k, 3) });
        gs.setAttribute('aria-label', i18n.t('Gráfica de la presión frente a la temperatura en kelvin: una recta que pasa por el origen.'));
        return;
    }
    titulo.textContent = i18n.t(CU.ceroOk ? 'P frente a t · en grados Celsius' : 'P frente a t · alarga la recta');
    const G = K.grafica(gs, { W: 796, H: 446, x0: -300, x1: 100, y0: 0, y1: 120, dx: 50, dy: 20, dxm: 10, dym: 4, ejeX: 't (°C)', ejeY: 'P (kPa)' });
    K.el('line', { x1: G.X(0), y1: G.Y(0), x2: G.X(0), y2: G.Y(120), stroke: '#14202b', 'stroke-width': 1.3 }, gs);
    const corte = corteRegla(), hayCorte = corte > -300 && corte < 0;
    // regla transparente: su canto de abajo es la recta
    const tI = -296, tD = 96, x1 = G.X(tI), y1 = G.Y(reglaEn(tI)), x2 = G.X(tD), y2 = G.Y(reglaEn(tD)), L = Math.hypot(x2 - x1, y2 - y1);
    K.el('rect', { x: G.X(-300), y: G.Y(120), width: G.X(100) - G.X(-300), height: G.Y(0) - G.Y(120) }, K.el('clipPath', { id: 'cGraf' }, gs));
    const rg = K.g(K.g(gs, { 'clip-path': 'url(#cGraf)' }), { transform: `translate(${x1},${y1}) rotate(${Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI})` });
    K.el('rect', { x: -6, y: -44, width: L + 12, height: 44, rx: 3, fill: '#bfe3f2', opacity: .42, stroke: '#3d86a6', 'stroke-width': 1 }, rg);
    for (let i = 0; i <= L; i += 6) K.el('line', { x1: i, y1: 0, x2: i, y2: -(i % 60 === 0 ? 14 : i % 30 === 0 ? 10 : 6), stroke: '#2a6a86', 'stroke-width': .8, opacity: .8 }, rg);
    K.el('line', { x1, y1, x2, y2, stroke: '#005a80', 'stroke-width': 2, 'stroke-dasharray': CU.ceroOk ? '' : '7 5' }, gs);
    pts.forEach(q => K.punto(gs, G.X(q.t), G.Y(q.p), 0, 0));
    if (hayCorte) {
        K.el('circle', { cx: G.X(corte), cy: G.Y(0), r: 7, fill: 'none', stroke: '#b3261e', 'stroke-width': 2.4 }, gs);
        K.txt(gs, G.X(corte) + 14, G.Y(0) - 9, 'P = 0', { 'font-size': 15, 'font-weight': 700, fill: '#b3261e', stroke: '#fffefb', 'stroke-width': 4, 'paint-order': 'stroke' });
    }
    if (!CU.ceroOk) ['a', 'b'].forEach(q => {
        const cx = G.X(REGLA_T[q]), cy = G.Y(CU.regla[q]);
        const g = K.g(gs, { class: 'coger', 'data-asa': q, tabindex: 0, role: 'slider', 'aria-orientation': 'vertical', 'aria-label': i18n.t(q === 'a' ? 'Extremo izquierdo de la regla' : 'Extremo derecho de la regla'), 'aria-valuemin': 0, 'aria-valuemax': 120, 'aria-valuenow': Math.round(CU.regla[q]), 'aria-valuetext': i18n.num(CU.regla[q], 1) + ' kPa' });
        K.el('circle', { cx, cy, r: 24, fill: '#fff', opacity: 0 }, g);
        K.el('circle', { cx, cy, r: 15, fill: '#fff', stroke: '#005a80', 'stroke-width': 2.4, filter: 'url(#kSomb)' }, g);
        K.el('path', { d: `M${cx - 5} ${cy - 3} l5 -6 l5 6 M${cx - 5} ${cy + 3} l5 6 l5 -6`, fill: 'none', stroke: '#005a80', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
        K.el('circle', { class: 'foco', cx, cy, r: 20, fill: 'none', stroke: '#005a80', 'stroke-width': 3, 'stroke-dasharray': '6 4' }, g);
    });
    const tuya = hayCorte ? i18n.t('Tu recta corta el eje en <b>t = {t} °C</b>.', { t: menos(Math.round(corte)) }) : i18n.t('Tu recta aún no llega a P = 0 dentro de la gráfica.');
    if (CU.ceroOk) pie.innerHTML = i18n.t('Tu recta llega a P = 0 en <b>t = {t} °C</b>. Valor aceptado: <b>−273,15 °C</b>. Por debajo la presión sería negativa, y eso no puede ser: es la temperatura más baja posible, el cero absoluto.', { t: menos(CU.cero) });
    else pie.innerHTML = (CU.tecGraf ? `<span class="pega">${esc(CU.tecGraf)}</span> ` : i18n.t('Sube o baja los dos extremos de la regla hasta que pase por tus puntos.') + ' ') + tuya;
    gs.setAttribute('aria-label', i18n.t('Gráfica de la presión frente a la temperatura en grados Celsius, con una regla para alargar la recta.'));
}
function fijarRegla() {
    const pts = puntosAlumno(), lejos = pts.reduce((s, q) => s + Math.abs(q.p - reglaEn(q.t)), 0) / pts.length, corte = corteRegla();
    if (lejos > 1.3 || !(corte < 0)) {
        CU.tecGraf = i18n.t('La regla aún no pasa por tus puntos.');
        anunciar(CU.tecGraf);
    } else {
        CU.ceroOk = true; CU.cero = Math.round(corte); CU.tecGraf = null;
        CU.tec = { tipo: 'bien', msg: i18n.t('Tu recta llega a P = 0 hacia {t} °C. El valor aceptado es −273,15 °C: el cero absoluto. La escala Kelvin empieza ahí.', { t: menos(CU.cero) }) };
        anunciar(CU.tec.msg);
        renderGuion(); renderCuaderno();
    }
    dibujarGrafica();
}
function prepararGrafica() {
    const gs = document.getElementById('graf');
    K.defs(gs);
    let asa = null;
    const mover = (q, p) => { CU.regla[q] = clamp(p, q === 'a' ? 0 : 10, 120); CU.tecGraf = null; };
    const aP = e => {
        const pt = gs.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        const y = pt.matrixTransform(gs.getScreenCTM().inverse()).y;
        return (446 - 44 - y) / (446 - 44 - 16) * 120;
    };
    gs.addEventListener('pointerdown', e => {
        const g = e.target.closest('[data-asa]');
        if (!g) return;
        asa = { q: g.dataset.asa, id: e.pointerId, d: CU.regla[g.dataset.asa] - aP(e) };
        try { gs.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
        e.preventDefault();
    });
    gs.addEventListener('pointermove', e => { if (asa && e.pointerId === asa.id) { mover(asa.q, aP(e) + asa.d); dibujarGrafica(); } });
    const fin = e => { if (asa && e.pointerId === asa.id) asa = null; };
    gs.addEventListener('pointerup', fin); gs.addEventListener('pointercancel', fin);
    gs.addEventListener('touchstart', e => { if (e.target.closest && e.target.closest('[data-asa]')) e.preventDefault(); }, { passive: false });
    gs.addEventListener('touchmove', e => { if (asa) e.preventDefault(); }, { passive: false });
    gs.addEventListener('keydown', e => {
        const g = e.target.closest('[data-asa]');
        if (!g) return;
        const q = g.dataset.asa, paso = e.shiftKey ? 5 : 0.5;
        if (e.key === 'ArrowUp') mover(q, CU.regla[q] + paso); else if (e.key === 'ArrowDown') mover(q, CU.regla[q] - paso); else return;
        e.preventDefault(); dibujarGrafica();
        const otra = gs.querySelector(`[data-asa="${q}"]`); if (otra) otra.focus();
    });
    document.getElementById('graf-fijar').addEventListener('click', fijarRegla);
    document.getElementById('sobre-cerrar').addEventListener('click', cerrarGrafica);
    document.getElementById('velo').addEventListener('click', cerrarGrafica);
    document.getElementById('graf-c').addEventListener('click', () => { CU.grafK = false; dibujarGrafica(); });
    document.getElementById('graf-k').addEventListener('click', () => {
        if (!CU.ceroOk) return;
        CU.grafK = true;
        if (!CU.vistoK) { CU.vistoK = true; CU.tec = { tipo: 'bien', msg: i18n.t('En kelvin la recta pasa por el origen: la presión es proporcional a la temperatura absoluta, P = k · T.') }; renderGuion(); renderCuaderno(); }
        dibujarGrafica();
    });
}
function miniGrafica(cont) {
    const ms = K.el('svg', { viewBox: '0 0 360 150', role: 'img', 'aria-label': i18n.t('Tus medidas de presión frente a temperatura') }, cont), pts = puntosAlumno();
    const g2 = K.grafica(ms, { W: 360, H: 150, m: { l: 40, r: 18, t: 8, b: 36 }, x0: -300, x1: 100, y0: 0, y1: 120, dx: 100, dy: 60, dxm: 50, dym: 20, ejeX: '', ejeY: '', fs: 15 });
    if (CU.ceroOk) K.el('line', { x1: g2.X(-296), y1: g2.Y(reglaEn(-296)), x2: g2.X(96), y2: g2.Y(reglaEn(96)), stroke: '#005a80', 'stroke-width': 1.5 }, ms);
    pts.forEach(q => K.el('circle', { cx: g2.X(q.t), cy: g2.Y(q.p), r: 3.4, fill: '#14305c', stroke: '#fff' }, ms));
}

// ── Cuaderno ───────────────────────────────────────────────
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function abierto(id, paso) {
    const tipo = id.replace(/\d+$/, ''), i = parseInt(id.replace(/^\D+/, ''), 10);
    if (CU.ok[id]) return false;
    if (tipo === 't' || tipo === 'p') return i === filaActual() && ((i === 1 && paso === 1) || (i === 2 && paso === 3) || (i >= 3 && paso === 4));
    if (tipo === 'pc') return paso >= 5;
    if (tipo === 'k') return paso >= 6 && filaHecha(i);
    if (tipo === 'r') return paso >= 6 && filaHecha(i) && !!CU.ok['k' + i];
    return false;
}
function renderCuaderno(mantenerFoco) {
    if (E.nivel !== 'guiada' || pintando) return;
    pintando = true;
    try { pintarCuaderno(mantenerFoco); } finally { pintando = false; }
}
function pintarCuaderno(mantenerFoco) {
    const cuerpo = document.getElementById('cuaderno-cuerpo'), pie = document.getElementById('cuaderno-pie');
    const activo = document.activeElement, idFoco = activo && cuerpo.contains(activo) ? activo.id : null;
    const paso = pasoActual(), bach = E.curso === 'bach';
    let primera = true;
    const caja = (id, rot) => {
        const ok = !!CU.ok[id], ab = abierto(id, paso), i = parseInt(id.replace(/^\D+/, ''), 10);
        const salt = /^[tp]\d/.test(id) && CU.saltadas[i];
        const clase = ok ? 'caja hecha' : ab && primera ? 'caja activa' : 'caja';
        if (ab) primera = false;
        return `<input id="dato-${id}" class="${clase}" type="text" inputmode="decimal" autocomplete="off" aria-label="${esc(rot)}" value="${salt ? '—' : esc(CU.txt[id] || '')}" ${ok ? 'readonly' : ab ? '' : 'disabled'}>`;
    };
    const nombres = { t: 'Temperatura en grados Celsius', p: 'Presión en kilopascales', k: 'Temperatura en kelvin', r: 'P entre T' };
    const fa = paso <= 4 ? filaActual() : 0;
    let html = `<table class="t3 gl"><thead><tr><th scope="col">${i18n.t('Medida')}</th><th scope="col">t<small>°C · ± ${i18n.num(0.5, 1)}</small></th><th scope="col">P<small>kPa · ± ${i18n.num(bach ? 0.2 : 0.1, 1)}</small></th><th scope="col">T<small>K</small></th><th scope="col">P / T<small>kPa / K</small></th></tr></thead><tbody>`;
    MEDIDAS.forEach((m, k) => {
        const i = k + 1;
        html += `<tr${i === fa ? ' class="act"' : ''}><th scope="row">${i18n.t(m.rotulo)}</th>` + ['t', 'p', 'k', 'r'].map(q =>
            `<td>${caja(q + i, i18n.t('{q}, medida «{r}»', { q: i18n.t(nombres[q]), r: i18n.t(m.rotulo) }))}</td>`).join('') + '</tr>';
    });
    html += '</tbody></table>';
    if (bach) html += `<p class="nota-tabla">${i18n.t('± 0,5 °C: media división del termómetro. ± 0,2 kPa: exactitud que da el fabricante del manómetro.')}</p>`;
    if (CU.tec) html += `<p class="tecnico${CU.tec.tipo === 'revisa' ? ' revisa' : ''}" id="tecnico">${CU.tec.tipo === 'revisa' ? '<span class="sr-only">' + i18n.t('Revisa:') + ' </span>' : ''}${esc(CU.tec.msg)}</p>`;
    else if (paso === 1) html += `<p class="tecnico pista" id="tecnico">${i18n.t('Escribe lo que leas en cada instrumento y pulsa Intro. El técnico te dice si vale.')}</p>`;

    if (paso >= 5) {
        const fp = filasPrueba();
        html += `<div class="bloque"><h3>${i18n.t('P / t, con t en °C')}</h3>` + fp.map((f, n) =>
            `<div class="fila"><label class="mag" for="dato-pc${n + 1}"><b>${i18n.t(MEDIDAS[f - 1].rotulo)}</b> <span>${esc(CU.txt['p' + f])} / ${esc(CU.txt['t' + f])}</span></label>${caja('pc' + (n + 1), i18n.t('P entre t en grados Celsius, medida «{r}»', { r: i18n.t(MEDIDAS[f - 1].rotulo) }))}<div class="inc">kPa/°C</div><div class="tic" aria-hidden="true">${CU.ok['pc' + (n + 1)] ? '✓' : ''}</div></div>`).join('') + '</div>';
    }
    if (paso >= 7) html += `<div class="bloque"><h3>${i18n.t('Gráfica P frente a t')}</h3><div class="mini" id="mini"></div><div class="otro"><button type="button" class="bot${paso <= 8 ? ' bot-lleno' : ''}" id="btn-grafica">⤢ ${i18n.t(paso === 7 ? 'Abrir la gráfica y colocar la regla' : 'Abrir la gráfica')}</button></div></div>`;
    if (paso >= 9) {
        html += `<div class="bloque"><h3>${i18n.t('¿Por qué sube la presión al calentar?')}</h3><div class="opciones" role="group" aria-label="${i18n.t('¿Por qué sube la presión al calentar?')}">` + PREGUNTA.map((o, k) =>
            `<button type="button" class="opcion${CU.resp === k ? (o.ok ? ' acierto' : ' fallo') : ''}" data-resp="${k}" ${CU.terminado ? 'disabled' : ''}>${i18n.t(o.txt)}</button>`).join('') + '</div>';
        if (CU.resp !== null) html += `<p class="tecnico${PREGUNTA[CU.resp].ok ? '' : ' revisa'}" id="tec-resp">${i18n.t(PREGUNTA[CU.resp].exp)}</p>`;
        html += '</div>';
    }
    if (CU.terminado) {
        const k = kAlumno(), c = dispersion(), dif = Math.abs(CU.cero + T0K);
        html += `<div class="res"><b>P / T = ${i18n.num(k, 3)}${bach ? ' ± ' + i18n.num(Math.max(0.001, k * c / 200), 3) : ''} kPa/K</b><br>${i18n.t('Cero absoluto de tu recta:')} <b class="mat">${menos(CU.cero)} °C</b> (${i18n.t('aceptado')}: −273,15 °C)</div>
            <div class="fia"><b>${i18n.t('¿Cuánto te fías?')}</b> ${i18n.t('P / T cambia un {c} % entre tus medidas, y tu cero absoluto se queda a {d} °C del aceptado. La recta se alarga más de 270 °C fuera de tus medidas: por eso medio grado de error en el termómetro se nota tanto al llegar a P = 0.', { c: i18n.num(c, 1), d: i18n.num(dif, 0) })}</div>
            <div class="otro"><p class="nota">${i18n.t('Práctica terminada. Con otro montaje cambian la presión y la temperatura de la sala, pero P / T también sale constante.')}</p></div>`;
    }
    cuerpo.innerHTML = html;
    pie.innerHTML = `<span class="nota">T = t + 273</span><button type="button" class="bot" id="btn-csv">⤓ ${i18n.t('Exportar CSV')}</button>`;

    cuerpo.querySelectorAll('input.caja').forEach(inp => {
        const id = inp.id.slice(5);
        inp.addEventListener('input', () => { CU.txt[id] = inp.value; });
        inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); comprobar(id); } });
        inp.addEventListener('change', () => comprobar(id));
    });
    const mini = document.getElementById('mini');
    if (mini) { miniGrafica(mini); document.getElementById('btn-grafica').addEventListener('click', abrirGrafica); }
    cuerpo.querySelectorAll('[data-resp]').forEach(b => b.addEventListener('click', () => elegirRespuesta(+b.dataset.resp)));
    document.getElementById('btn-csv').addEventListener('click', exportarCSV);

    // se ve lo último que hay que mirar, y el foco sigue en el cuaderno
    const ultimo = cuerpo.querySelector('.res') || cuerpo.querySelector('#tec-resp') || (paso >= 7 ? cuerpo.querySelector('.bloque:last-of-type') : null) || cuerpo.querySelector('.caja.activa') || cuerpo.querySelector('#tecnico');
    if (ultimo && ultimo.scrollIntoView && cuerpo.scrollHeight > cuerpo.clientHeight) ultimo.scrollIntoView({ block: 'nearest' });
    if (idFoco || mantenerFoco) {
        let destino = idFoco && document.getElementById(idFoco);
        if (!destino || destino.readOnly || destino.disabled) destino = cuerpo.querySelector('.caja.activa');
        if (destino && activo !== document.body) destino.focus({ preventScroll: true });
    }
}

// ── CSV para corregir ──────────────────────────────────────
function exportarCSV() {
    const sep = i18n.lang === 'en' ? ',' : ';';
    const v = k => { if (!CU.ok[k]) return ''; const m = String(CU.txt[k]).match(/-?\d+(?:[.,]\d+)?/); return m ? m[0] : ''; };
    const filas = [[i18n.t('Montaje'), i18n.t('Curso'), i18n.t('Medida'), 't (°C)', 'P (kPa)', 'T (K)', 'P/T (kPa/K)']];
    MEDIDAS.forEach((m, k) => { const i = k + 1; filas.push([E.montaje.n, E.curso === 'bach' ? i18n.t('Bachillerato') : i18n.t('ESO'), i18n.t(m.rotulo), v('t' + i), v('p' + i), v('k' + i), v('r' + i)]); });
    filas.push([E.montaje.n, '', i18n.t('Corte de la recta con P = 0 (°C)'), CU.ceroOk ? CU.cero : '', '', '', '']);
    const texto = '﻿' + filas.map(f => f.map(c => `"${String(c).replace(/"/g, '""')}"`).join(sep)).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
    a.download = `gay-lussac-montaje-${E.montaje.n}-${E.curso}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function prepararCuaderno() {
    document.getElementById('guion-cab').addEventListener('click', () => { CU.guionAbierto = !CU.guionAbierto; renderGuion(); });
    prepararGrafica();
}
