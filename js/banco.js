'use strict';
// ============================================================
//  Ley de Gay-Lussac · banco de laboratorio (dibujo en SVG)
//  Escala única: 2 px = 1 mm, vista frontal, luz arriba a la
//  izquierda, encimera en y = 552. El material sale del kit del almacén común
//  (boceto aprobado) y de la biblioteca (almacén: laboratorio/material/).
// ============================================================

const K = window.KIT;
const W = 946, H = 692, APOYO = 552;
const XV = 440, XM = 440, XT = 522, XR = 652;      // ejes del vaso, del matraz, del termómetro y de la varilla
const PLT = APOYO - 140;                           // cara de arriba de la placa
const MAG = 1.04;                                  // lo sumergido se ve algo más ancho (vaso cilíndrico)
const YMB = PLT - 24, YTB = PLT - 84;              // fondo del matraz y extremo del bulbo del termómetro
const YPM = 108, YPT = 40;                         // alturas de las dos pinzas
const FONDO_VASO = PLT - 6;                        // fondo interior del vaso
const LUPA = { x: 800, y: 194, r: 107, z: 5 };
const OJO_X = 596;
const MANDOS = { calor: { x: XV - 112, y: APOYO - 48 }, agita: { x: XV + 26, y: APOYO - 48 } };
const JARRA = { x: 800, w: 170, h: 232, cap: 560, lleno: 500, pico: { x: 364, y: 117 } };
const JARRA_ZONA = { x: JARRA.pico.x - (JARRA.w / 2 - 2), y: JARRA.pico.y + JARRA.h };   // dónde queda la base al empezar a verter
const CUBOS_VASO = [[360, 0, 28, 26, -8], [389, 3, 24, 22, 10], [489, -1, 26, 24, 6]];
let LLAVE = { x: 300, y: 36 };

// ── Geometría del baño: cuánta agua hace falta para cada nivel ──
// Radio exterior del matraz (px) a la altura y; 0 fuera de él
function radioMatraz(y) {
    const yc = YMB - 196, yt = YMB - 290;
    if (y > YMB || y < yt) return 0;
    if (y > YMB - 12) return 85;
    if (y >= yc + 6) return 33 + 52 * (y - yc - 6) / (YMB - 12 - yc - 6);
    return 33;
}
// mL que caben en un píxel de altura (0,5 mm) del vaso, descontando el matraz
function mlPorPx(y) { const r = radioMatraz(y) / 2; return 1 / 0.29 - Math.PI * r * r * 0.5 / 1000; }
const NIVELES = (() => { const t = [0]; for (let y = FONDO_VASO - 1; y >= PLT - 290; y--) t.push(t[t.length - 1] + mlPorPx(y + 0.5)); return t; })();
function yDeVolumen(v) {
    if (v <= 0) return FONDO_VASO;
    let i = 0; while (i < NIVELES.length - 1 && NIVELES[i + 1] < v) i++;
    const f = i < NIVELES.length - 1 ? (v - NIVELES[i]) / (NIVELES[i + 1] - NIVELES[i]) : 0;
    return FONDO_VASO - i - Math.min(1, f);
}
const Y_CONO = YMB - 196 + 6;                      // donde el cono se hace cuello
// Parte del aire del matraz que queda bajo el agua (en volumen: el cono, que es casi todo)
function parteCubierta(yNivel) {
    if (yNivel <= Y_CONO + 1) return 1;
    if (yNivel >= YMB - 8) return 0;
    const v = y => { let s = 0; for (let q = YMB - 8; q > y; q--) s += Math.pow(radioMatraz(q), 2); return s; };
    return v(yNivel) / v(Y_CONO);
}

// ── Lienzo ─────────────────────────────────────────────────
let svg = null;
const capa = {};
const vaciar = g => { while (g.firstChild) g.removeChild(g.firstChild); };

function interactivo(g, rotulo, rol) {
    g.setAttribute('class', 'coger');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', rol || 'button');
    g.setAttribute('aria-label', rotulo);
}
function marcoFoco(g, x, y, w, h, r) {
    return K.el('rect', { class: 'foco', x, y, width: w, height: h, rx: r || 8, fill: 'none', stroke: '#005a80', 'stroke-width': 3, 'stroke-dasharray': '7 4' }, g);
}

function crearLienzo() {
    const cont = document.getElementById('lienzo');
    cont.innerHTML = '';
    svg = K.el('svg', { id: 'svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': i18n.t('Banco de laboratorio') }, cont);
    K.defs(svg);
    window.LAB.fondoDisolucion(svg, { placas: [
        { x: 150, texto: i18n.t('Manómetro · 0,1 kPa') },
        { x: XV, texto: i18n.t('Placa · calor y agitador') },
        { x: JARRA.x, texto: i18n.t('Agua con hielo · 500 mL') }] });
    window.LAB.cartelHooke(svg, { x: 22, y: 104, escala: .86, titulo: i18n.t('TERMÓMETRO'), texto: i18n.t('división 1 °C') });
    capa.crono = K.g(svg);

    // soporte y pinzas (por detrás del vidrio)
    K.soporte(svg, { x: XR, base: 230, despl: 40, top: 8 });
    K.pinza(svg, { xn: XR, xo: XM, ro: 33, y: YPM }); K.pinza(svg, { xn: XR, xo: XT, ro: 7, y: YPT });
    window.LAB.nuezHooke(svg, { x: XR, y: YPM, escala: .9 }); window.LAB.nuezHooke(svg, { x: XR, y: YPT, escala: .9 });

    capa.mano = K.g(svg);
    capa.placa = K.g(svg);
    capa.mandoCalor = K.g(svg); capa.mandoAgita = K.g(svg);
    [['mandoCalor', MANDOS.calor, 'Mando del calor de la placa'], ['mandoAgita', MANDOS.agita, 'Mando del agitador']].forEach(q => {
        const g = capa[q[0]];
        interactivo(g, i18n.t(q[2]), 'slider');
        K.el('circle', { cx: q[1].x, cy: q[1].y, r: 31, fill: '#fff', opacity: 0 }, g);
        K.el('circle', { class: 'foco', cx: q[1].x, cy: q[1].y, r: 31, fill: 'none', stroke: '#7fd0f2', 'stroke-width': 3, 'stroke-dasharray': '7 4' }, g);
    });

    // vaso: pared trasera, agua, lo de dentro y vidrio delantero
    const V = capa.V = K.vasoGrande(svg, { x: XV, yb: PLT });
    K.el('ellipse', { cx: XV + 2, cy: PLT + 1, rx: 104, ry: 2.2, fill: '#141d25', opacity: .4, filter: 'url(#kS2)' }, svg);
    capa.agua = K.g(svg);
    capa.iman = K.g(svg);
    const d = K.el('defs', {}, svg);
    capa.clipA = K.el('rect', { x: 0, y: 0, width: W, height: 600 }, K.el('clipPath', { id: 'cSeco' }, d));
    capa.clipB = K.el('rect', { x: 0, y: 600, width: W, height: 0 }, K.el('clipPath', { id: 'cMojado' }, d));
    const a = K.g(svg, { 'clip-path': 'url(#cSeco)' });
    const b = K.g(K.g(svg, { 'clip-path': 'url(#cMojado)' }), { transform: `translate(${XV * (1 - MAG)},0) scale(${MAG},1)` });
    capa.columnas = [];
    let T = null;
    [a, b].forEach(q => {
        const Er = K.erlenmeyer(q, { x: XM, yb: YMB });
        if (q === a) { T = K.tapon(q, { x: XM, yt: Er.yt, largo: 50 }); brida(q, XM, Er.yt); }
        const t = K.termometro(q, { x: XT, yb: YTB, T: 20 });
        capa.columnas.push(t.querySelector('rect[fill="#d8231b"]'));
    });
    capa.hielos = K.g(svg);
    capa.burbujas = K.g(svg);
    capa.velo = K.el('rect', { x: V.xl + 4, y: FONDO_VASO, width: V.W - 8, height: 0, fill: '#8fbfe0', opacity: .13 }, svg);
    K.vasoFrente(svg, V, { nivel: null });
    K.dedos(svg, { xn: XR, xo: XM, ro: 33, y: YPM }); K.dedos(svg, { xn: XR, xo: XT, ro: 7, y: YPT });
    capa.vaho = K.g(svg);

    // tubo de silicona: del codo de vidrio a la llave y de la llave al manómetro
    LLAVE = { x: 300, y: T.ys };
    K.tubo(svg, `M${T.xs + 10} ${T.ys} L347 ${T.ys}`, { w: 11 });
    K.tubo(svg, `M254 ${T.ys} C232 ${T.ys} 236 ${T.ys + 40} 236 ${T.ys + 90} L236 ${APOYO - 156 - 26 + 14}`, { w: 11 });
    capa.llave = K.g(svg);
    capa.llaveToque = K.g(svg);
    interactivo(capa.llaveToque, i18n.t('Llave de paso'), 'switch');
    K.el('rect', { x: LLAVE.x - 34, y: LLAVE.y - 34, width: 68, height: 68, fill: '#fff', opacity: 0 }, capa.llaveToque);
    marcoFoco(capa.llaveToque, LLAVE.x - 34, LLAVE.y - 32, 68, 66);

    // ojo y vista ampliada
    capa.guia = K.g(svg);
    K.lupa(svg, { x: LUPA.x, y: LUPA.y, r: LUPA.r, reticula: 'h', titulo: i18n.t('VISTA AMPLIADA 5x'), contenido: c => { capa.lupa = K.g(c); } });
    capa.ojo = K.g(svg);
    interactivo(capa.ojo, i18n.t('Altura del ojo frente al termómetro'), 'slider');
    capa.ojo.setAttribute('aria-orientation', 'vertical');
    capa.ojoDibujo = K.g(capa.ojo);
    marcoFoco(capa.ojo, -30, -38, 60, 76, 18);

    // jarra con agua y hielo
    capa.pulso = K.g(svg, { class: 'pulso' });
    capa.fantasma = K.g(svg, { opacity: 0 });
    fantasmaJarra();
    capa.jarraSombra = K.g(svg);
    K.sombra(capa.jarraSombra, JARRA.x, JARRA.w, .32);
    capa.chorro = K.g(svg);
    capa.jarra = K.g(svg);
    interactivo(capa.jarra, i18n.t('Jarra con agua y hielo. Intro: echarla en el baño.'));
    capa.jarraDibujo = K.g(capa.jarra);
    marcoFoco(capa.jarra, -JARRA.w / 2 - 6, -JARRA.h - 8, JARRA.w + 12, JARRA.h + 14, 10);
}

// Brida de alambre que sujeta el tapón al cuello: con el aire caliente, la presión lo empuja hacia fuera
function brida(p, x, yt) {
    const g = K.g(p);
    K.el('path', { d: `M${x - 35} ${yt + 12} L${x - 30} ${yt - 33} Q${x} ${yt - 39} ${x + 30} ${yt - 33} L${x + 35} ${yt + 12}`, fill: 'none', stroke: '#55616b', 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, g);
    K.el('path', { d: `M${x - 35} ${yt + 12} L${x - 30} ${yt - 33} Q${x} ${yt - 39} ${x + 30} ${yt - 33} L${x + 35} ${yt + 12}`, fill: 'none', stroke: '#e6ebee', 'stroke-width': 1, 'stroke-linejoin': 'round' }, g);
    K.el('rect', { x: x - 37, y: yt + 9, width: 74, height: 5, rx: 2.5, fill: 'url(#kCromoV)', stroke: '#4d5963', 'stroke-width': .6 }, g);
    K.el('rect', { x: x + 33, y: yt + 6.5, width: 9, height: 10, rx: 2, fill: 'url(#kAlu)', stroke: '#55616b', 'stroke-width': .6 }, g);
}

// ── Piezas que cambian ─────────────────────────────────────
function renderCrono() {
    vaciar(capa.crono);
    const s = Math.floor(E.tLab), mm = String(Math.floor(s / 60) % 100).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
    K.crono(capa.crono, { x: 115, y: 290, t: mm + ':' + ss, pared: true, rotulo: i18n.t('TIEMPO · 10') });
}
function renderManometro() {
    vaciar(capa.mano);
    K.manometroDigital(capa.mano, { x: 150, lectura: i18n.num(E.pantalla, 1), bocaX: 236, estable: E.estable || E.parpadeo, rotulo: i18n.t('PRESIÓN ABSOLUTA') });
}
const NOMBRE_POT = ['apagada', 'baja', 'media', 'alta'];
function renderPlaca() {
    vaciar(capa.placa);
    K.placa(capa.placa, {
        x: XV, calor: E.mandoCalor, agita: E.mandoAgita, caliente: placaCaliente(),
        rotCalor: i18n.t('CALOR'), rotAgita: i18n.t('AGITAR'),
        subCalor: i18n.t(NOMBRE_POT[E.pot]), subAgita: i18n.t(E.agita ? 'girando' : 'parado'),
    });
    capa.mandoCalor.setAttribute('aria-valuetext', i18n.t('Calor: {p}', { p: i18n.t(NOMBRE_POT[E.pot]) }));
    capa.mandoCalor.setAttribute('aria-valuemin', 0); capa.mandoCalor.setAttribute('aria-valuemax', 3); capa.mandoCalor.setAttribute('aria-valuenow', E.pot);
    capa.mandoAgita.setAttribute('aria-valuetext', i18n.t(E.agita ? 'Agitador girando' : 'Agitador parado'));
    capa.mandoAgita.setAttribute('aria-valuemin', 0); capa.mandoAgita.setAttribute('aria-valuemax', 1); capa.mandoAgita.setAttribute('aria-valuenow', E.agita ? 1 : 0);
}
function renderLlave() {
    vaciar(capa.llave);
    K.llavePaso(capa.llave, { x: LLAVE.x, y: LLAVE.y, ang: E.llaveAng });
    capa.llaveToque.setAttribute('aria-checked', String(!E.llave));
    capa.llaveToque.setAttribute('aria-label', i18n.t(E.llave ? 'Llave de paso: abierta' : 'Llave de paso: cerrada'));
}

// Agua del baño, hielo, burbujas y vaho: se rehacen cuando cambia el nivel o el aspecto
function renderBano() {
    const V = capa.V, hay = E.agua > 1, ya = nivelY();
    vaciar(capa.agua);
    if (hay) K.vasoFrente(capa.agua, V, { nivel: ya, soloAgua: true, caliente: E.tAgua > 45, remolino: false });
    capa.clipA.setAttribute('height', hay ? ya + 1 : 600);
    capa.clipB.setAttribute('y', hay ? ya + 1 : 600); capa.clipB.setAttribute('height', hay ? 600 : 0);
    capa.velo.setAttribute('y', ya + 2); capa.velo.setAttribute('height', Math.max(0, FONDO_VASO - ya - 2));
    vaciar(capa.iman);
    K.iman(capa.iman, XV, PLT - 6, E.agita);
    // hielo que flota (sobresale un 9 %) y se va fundiendo
    vaciar(capa.hielos);
    const queda = E.hielo0 > 0 ? Math.sqrt(Math.max(0, E.hielo / E.hielo0)) : 0;
    if (hay && queda > 0.04) CUBOS_VASO.slice(0, E.cubos).forEach(h => {
        if (Math.abs(h[0] - XM) - h[2] / 2 < radioMatraz(ya + 8) * MAG + 3) return;      // no cabe aún entre el vidrio y el matraz
        K.hielo(capa.hielos, h[0], ya + h[1], h[2] * queda, h[3] * queda, h[4]);
    });
    // burbujas pegadas al vidrio cuando el agua está caliente, y hebras de agua caliente que suben si no se agita
    vaciar(capa.burbujas);
    if (hay && E.tAgua > 45) [[344, 250], [345, 300], [343.5, 340], [346, 372], [536.5, 262], [535.5, 318], [537, 356], [344.5, 215], [536, 205], [345.5, 392], [536, 390]].forEach((q, i) => {
        if (q[1] > ya + 6) K.el('circle', { cx: q[0], cy: q[1], r: 1 + (i % 3) * .45, fill: '#fff', opacity: Math.min(.85, (E.tAgua - 45) / 20), stroke: '#7fa9c9', 'stroke-width': .5 }, capa.burbujas);
    });
    if (hay && E.estrat > 0.3) [349, 356, 528, 535].forEach((x, i) => {
        const y1 = FONDO_VASO - 14, y2 = Math.max(ya + 10, y1 - 150);
        let dd = `M${x} ${y1}`;
        for (let y = y1 - 12, k = 0; y > y2; y -= 12, k++) dd += ` q${(k + i) % 2 ? 4 : -4} -6 0 -12`;
        K.el('path', { d: dd, fill: 'none', stroke: '#fff', 'stroke-width': 1.6, opacity: Math.min(.7, E.estrat / 3), 'stroke-linecap': 'round' }, capa.burbujas);
    });
    // vaho por fuera del vaso frío y gotas que resbalan
    vaciar(capa.vaho);
    if (hay && E.tAgua < 9 && FONDO_VASO - ya > 60) {
        const op = Math.min(1, (9 - E.tAgua) / 6);
        K.el('rect', { x: V.xl + 6, y: ya + 10, width: V.W - 12, height: PLT - ya - 24, rx: 10, fill: '#fff', opacity: .2 * op, filter: 'url(#kS3)' }, capa.vaho);
        [[372, 300, 9], [520, 262, 12], [468, 352, 7], [398, 372, 6]].forEach(q => {
            if (q[1] - q[2] * 2.2 < ya + 12) return;
            K.el('path', { d: `M${q[0]} ${q[1] - q[2] * 2.2} L${q[0]} ${q[1]}`, stroke: '#fff', 'stroke-width': 1.2, opacity: .55 * op }, capa.vaho);
            K.el('ellipse', { cx: q[0], cy: q[1], rx: 2.2, ry: 3, fill: '#eaf4fb', stroke: '#7fa9c9', 'stroke-width': .5, opacity: .9 * op }, capa.vaho);
        });
    }
}

// Columna del termómetro (dentro y fuera del agua) y vista ampliada
function renderTermometro() {
    const yT = K.yTermo(YTB, E.tTermo);
    capa.columnas.forEach(r => { r.setAttribute('y', yT); r.setAttribute('height', Math.max(0, YTB - 20 - yT)); });
}
function renderVista() {
    const hay = E.agua > 1, ya = nivelY();
    const yOjo = K.yTermo(YTB, E.ojo), mojado = hay && yOjo > ya, xtv = XV + (XT - XV) * (mojado ? MAG : 1);
    vaciar(capa.guia);
    K.guia(capa.guia, xtv - 13, yOjo - 22, 26, 44, LUPA.x, LUPA.y, LUPA.r);
    vaciar(capa.ojoDibujo);
    K.ojo(capa.ojoDibujo, 0, 0, { linea: [xtv + 12 - OJO_X, 0] });
    capa.ojo.setAttribute('transform', `translate(${OJO_X},${yOjo})`);

    const c = capa.lupa, R = LUPA.r, z = LUPA.z, px = K.TERMO.px * z, w = 7 * z;
    const par = (E.ojo - E.tTermo) / 3;                    // paralaje: la escala se corre respecto a la columna
    const yy = t => -(t - E.ojo) * px;
    vaciar(c);
    K.el('rect', { x: -R, y: -R, width: 2 * R, height: 2 * R, fill: mojado ? '#dbe9f3' : '#eef2f5' }, c);
    if (hay) {                                             // la superficie del agua, si cae dentro de la vista
        const ys = (ya - yOjo) * z;
        if (ys > -R && ys < R) { K.el('rect', { x: -R, y: ys, width: 2 * R, height: R - ys, fill: '#dbe9f3' }, c); K.el('line', { x1: -R, y1: ys, x2: R, y2: ys, stroke: '#7fa9c9', 'stroke-width': 1.5 }, c); }
    }
    K.el('rect', { x: -w, y: -R, width: 2 * w, height: 2 * R, fill: '#f7fafb', stroke: '#6f808d', 'stroke-width': 2 }, c);
    K.el('rect', { x: -26, y: -R, width: 52, height: 2 * R, fill: '#fbf3c8' }, c);
    const lim = R / px + 1;
    for (let t = Math.max(-10, Math.floor(E.ojo - lim)); t <= Math.min(110, E.ojo + lim); t++) {
        const y = yy(t + par), may = t % 10 === 0, med = t % 5 === 0;
        K.el('line', { x1: -25, y1: y, x2: -25 + (may ? 32 : med ? 23 : 15), y2: y, stroke: '#0f1a24', 'stroke-width': may ? 3.4 : 2.2 }, c);
        if (may) K.txt(c, -w - 7, y + 10, String(t).replace('-', '−'), { 'font-size': 28, 'font-weight': 650, 'text-anchor': 'end', 'letter-spacing': -1 });
    }
    K.el('rect', { x: 8, y: -R, width: 8, height: 2 * R, fill: '#e3eaee' }, c);
    K.el('rect', { x: 8, y: yy(E.tTermo), width: 8, height: 2 * R + 400, fill: 'url(#kRojoAlc)' }, c);
    K.el('path', { d: `M8 ${yy(E.tTermo) + 1} q4 -4 8 0`, fill: '#ef4a3d' }, c);
    K.el('rect', { x: -w + 5, y: -R, width: 6, height: 2 * R, fill: '#fff', opacity: .9 }, c);
    K.el('rect', { x: w - 7, y: -R, width: 4, height: 2 * R, fill: '#6f808d', opacity: .25 }, c);

    capa.ojo.setAttribute('aria-valuemin', -10); capa.ojo.setAttribute('aria-valuemax', 110);
    capa.ojo.setAttribute('aria-valuenow', Math.round(E.ojo * 2) / 2);
    capa.ojo.setAttribute('aria-valuetext', i18n.t('Ojo a la altura de {v} °C', { v: i18n.num(Math.round(E.ojo * 2) / 2) }));
}

// ── Jarra (vaso de 600 mL con agua y hielo) ────────────────
function recortar(pol, px, py, nx, ny) {                   // se queda con los puntos donde (p − P)·n ≥ 0
    const out = [];
    for (let i = 0; i < pol.length; i++) {
        const a = pol[i], b = pol[(i + 1) % pol.length];
        const da = (a[0] - px) * nx + (a[1] - py) * ny, db = (b[0] - px) * nx + (b[1] - py) * ny;
        if (da >= 0) out.push(a);
        if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
}
function areaPol(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
const JIN = { x: JARRA.w / 2 - 5, top: -JARRA.h + 3, bot: -7 };          // interior de la jarra, en sus coordenadas (base en 0,0)
const JRECT = [[-JIN.x, JIN.top], [JIN.x, JIN.top], [JIN.x, JIN.bot], [-JIN.x, JIN.bot]];
const JAREA = areaPol(JRECT);
// Agua dentro de la jarra girada «ang» grados: polígono con la superficie horizontal
function aguaJarra(ang, frac) {
    const a = ang * Math.PI / 180, nx = Math.sin(a), ny = Math.cos(a);
    const ds = JRECT.map(p => p[0] * nx + p[1] * ny);
    let lo = Math.min(...ds), hi = Math.max(...ds);
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (areaPol(recortar(JRECT, nx * m, ny * m, nx, ny)) > frac * JAREA) lo = m; else hi = m; }
    return { pol: recortar(JRECT, nx * lo, ny * lo, nx, ny), s: lo, nx, ny };
}
// Lo máximo que aguanta sin derramar a ese ángulo (la superficie llega al pico)
function cabeJarra(ang) {
    const a = ang * Math.PI / 180, nx = Math.sin(a), ny = Math.cos(a);
    return areaPol(recortar(JRECT, JIN.x, JIN.top + 2, nx, ny)) / JAREA;
}
function trazoJarra() {
    const w = JARRA.w / 2, h = JARRA.h;
    return `M${-w - 4} ${-h - 1} Q${-w} ${-h + 1} ${-w} ${-h + 7} L${-w} -14 Q${-w} 0 ${-w + 14} 0 L${w - 14} 0 Q${w} 0 ${w} -14 L${w} ${-h + 7} Q${w + 1} ${-h + 1} ${w + 6} ${-h - 2}`;
}
function fantasmaJarra() {
    const g = capa.fantasma;
    g.setAttribute('transform', `translate(${JARRA_ZONA.x},${JARRA_ZONA.y})`);
    K.el('path', { d: trazoJarra(), fill: '#005a80', 'fill-opacity': .06, stroke: '#005a80', 'stroke-width': 2, 'stroke-dasharray': '8 6', 'stroke-linejoin': 'round' }, g);
    K.el('path', { d: `M0 ${-JARRA.h / 2 - 16} l0 30 m-10 -11 l10 11 l10 -11`, fill: 'none', stroke: '#005a80', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `rotate(-90 0 ${-JARRA.h / 2})` }, g);
}
function renderJarra() {
    const j = E.jarra, g = capa.jarraDibujo, w = JARRA.w / 2, h = JARRA.h;
    capa.jarra.setAttribute('transform', j.enZona
        ? `translate(${JARRA.pico.x},${JARRA.pico.y}) rotate(${j.ang.toFixed(2)}) translate(${-(w - 2)},${h})`
        : `translate(${j.x.toFixed(1)},${j.y.toFixed(1)})`);
    capa.jarraSombra.setAttribute('opacity', j.enZona ? 0 : Math.max(0, 1 - (APOYO - j.y) / 60) * Math.max(0, 1 - Math.abs(j.x - JARRA.x) / 60));
    vaciar(g);
    // pared trasera
    K.el('path', { d: `M${-w} ${-h + 4} Q0 ${-h - 1} ${w} ${-h + 4}`, fill: 'none', stroke: '#8fa9ba', 'stroke-width': 1, opacity: .6 }, g);
    K.el('rect', { x: -w + 3, y: -h + 4, width: 2 * w - 6, height: h - 8, fill: '#f3f8fb', opacity: .3 }, g);
    // agua, con la superficie siempre horizontal
    const frac = j.vol / JARRA.cap;
    if (frac > 0.004) {
        const A = aguaJarra(j.enZona ? j.ang : 0, frac);
        const dd = 'M' + A.pol.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L') + ' Z';
        K.el('path', { d: dd, fill: 'url(#kAgua)', transform: j.enZona ? '' : '' }, g);
        K.el('path', { d: dd, fill: '#a9cde8', opacity: .28 }, g);
        // la superficie: los dos puntos del polígono que están sobre ella
        const sup = A.pol.filter(p => Math.abs(p[0] * A.nx + p[1] * A.ny - A.s) < 0.6);
        if (sup.length >= 2) {
            const p1 = sup[0], p2 = sup[sup.length - 1];
            K.el('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: '#fff', 'stroke-width': 1.6, opacity: .9 }, g);
            // cubitos que quedan, flotando en la superficie
            const n = 3 - E.cubos, ang = j.enZona ? j.ang : 0;
            [[.24, 28, 26, -8], [.52, 24, 22, 10], [.78, 26, 24, 6]].slice(E.cubos).forEach((q, i) => {
                const f = n === 1 ? .5 : q[0], cx = p1[0] + (p2[0] - p1[0]) * f, cy = p1[1] + (p2[1] - p1[1]) * f;
                const gc = K.g(g, { transform: `rotate(${-ang} ${cx} ${cy})` });
                K.hielo(gc, cx, cy + (i % 2), q[1], q[2], q[3]);
            });
        }
    }
    // vidrio delantero: paredes con grosor, fondo grueso, pico, reflejos y graduación
    K.el('path', { d: trazoJarra(), fill: 'none', stroke: '#5d7486', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, g);
    K.el('path', { d: `M${-w + 4} ${-h + 6} L${-w + 4} -13 Q${-w + 4} -6 ${-w + 13} -6 L${w - 13} -6 Q${w - 4} -6 ${w - 4} -13 L${w - 4} ${-h + 6}`, fill: 'none', stroke: '#8fa9ba', 'stroke-width': .8, opacity: .85 }, g);
    K.el('rect', { x: -w, y: -h + 4, width: 2 * w, height: h - 6, fill: 'url(#kVidrio)', opacity: .55 }, g);
    K.el('rect', { x: -w + 15, y: -h + 16, width: 6, height: h - 44, rx: 3, fill: '#fff', opacity: .55 }, g);
    K.el('rect', { x: -w + 25, y: -h + 30, width: 2, height: h - 80, rx: 1, fill: '#fff', opacity: .4 }, g);
    K.el('path', { d: `M${-w + 14} -2 L${w - 14} -2`, stroke: '#fff', 'stroke-width': 1.5, opacity: .7 }, g);
    const e = K.g(g, { opacity: .95 }), pxml = (JIN.bot - JIN.top) / JARRA.cap;
    [100, 200, 300, 400, 500].forEach(v => { const y = JIN.bot - v * pxml; K.el('line', { x1: w - 58, y1: y, x2: w - 34, y2: y, stroke: '#fff', 'stroke-width': 1.7 }, e); K.txt(e, w - 62, y + 3.4, String(v), { 'font-size': 9.5, fill: '#fff', 'font-weight': 700, 'text-anchor': 'end' }); });
    [50, 150, 250, 350, 450].forEach(v => { const y = JIN.bot - v * pxml; K.el('line', { x1: w - 48, y1: y, x2: w - 34, y2: y, stroke: '#fff', 'stroke-width': 1.2 }, e); });
    K.el('rect', { x: -26, y: -64, width: 52, height: 32, rx: 4, fill: '#fff', opacity: .8 }, e);
    K.txt(e, 0, -50, '600 mL', { 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', fill: '#14305c' });
    K.txt(e, 0, -38, 'Boro 3.3', { 'font-size': 8, 'text-anchor': 'middle', fill: '#14305c' });
}
// Chorro de la jarra: cae sobre el hombro del matraz y resbala por el vidrio hasta el agua
function renderChorro() {
    vaciar(capa.chorro);
    if (!E.fluye) return;
    const x0 = JARRA.pico.x, y0 = JARRA.pico.y, ya = nivelY(), grosor = Math.min(7, 2.5 + E.fluye * 40);
    let yFin = ya, xFin = x0 + 5;
    const yChoque = Y_CONO + (XM - xFin - 33 * 1) / 52 * (YMB - 12 - Y_CONO);       // donde el chorro encuentra el cono
    const choca = ya > yChoque + 2;
    if (choca) yFin = yChoque;
    const d = `M${x0} ${y0} Q${x0 + 5} ${y0 + 14} ${xFin} ${yFin}`;
    K.el('path', { d, fill: 'none', stroke: '#8fbfe0', 'stroke-width': grosor, 'stroke-linecap': 'round', opacity: .8 }, capa.chorro);
    K.el('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 1.4, opacity: .85, transform: 'translate(-1,0)' }, capa.chorro);
    if (choca) {
        const yb = Math.min(ya, YMB - 14), xb = XM - radioMatraz(yb) - 3;
        K.el('path', { d: `M${xFin} ${yFin} L${xb} ${yb}`, fill: 'none', stroke: '#8fbfe0', 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: .75 }, capa.chorro);
        if (ya > yb) K.el('path', { d: `M${xb} ${yb} L${xb - 2} ${ya}`, fill: 'none', stroke: '#8fbfe0', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: .75 }, capa.chorro);
    }
    for (let i = 0; i < 4; i++) K.el('circle', { cx: xFin - 9 + ((ahora / 37 + i * 7) % 18), cy: Math.min(ya, FONDO_VASO - 4) - 2 - ((ahora / 23 + i * 5) % 7), r: 1.4, fill: '#fff', stroke: '#7fa9c9', 'stroke-width': .5, opacity: .8 }, capa.chorro);
}

// Aro que late sobre el objeto que toca en el nivel guiado
function renderPulso(p) {
    vaciar(capa.pulso);
    if (!p) return;
    K.el('circle', { cx: p.x, cy: p.y, r: p.r, fill: 'none', stroke: '#00a6d6', 'stroke-width': 3 }, capa.pulso);
}

function dibujarBanco() {
    crearLienzo();
    renderCrono(); renderManometro(); renderPlaca(); renderLlave(); renderBano(); renderTermometro(); renderVista(); renderJarra(); renderChorro();
}
