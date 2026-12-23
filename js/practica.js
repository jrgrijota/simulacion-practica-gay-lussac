'use strict';
// ============================================================
//  Ley de Gay-Lussac · práctica de laboratorio
//  Estado, física y manejo del banco. El dibujo está en banco.js
//  y el guion y el cuaderno, en cuaderno.js.
//
//  Criterio: nada de ruido oculto. Cada error tiene una causa que
//  se ve (paralaje, placa aún caliente, agua sin remover, matraz
//  sin cubrir, llave abierta) y a eso se suma la incertidumbre
//  propia de cada instrumento.
//  Todo se maneja con gestos sobre el material: se arrastra el ojo,
//  se toca la llave, se giran los mandos y se lleva la jarra al vaso.
// ============================================================

const REDUCIDO = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CLAVE_TEMA = 'sim-practica-gay-lussac-tema';

// ── Física (el tiempo va × 10: un segundo aquí son diez en el laboratorio) ──
const T0K = 273.15;
const TAU_PLACA = 2.6;        // s: la placa guarda calor y lo sigue dando al apagarla
const TAU_PERDIDA = 1200;     // s: el baño pierde calor hacia la sala, muy despacio
const TAU_AIRE = 3;           // s: el aire del matraz tarda en llegar a la temperatura del agua
const TAU_TERMO = 1.2;        // s: el termómetro tarda un poco en marcar
const T_APAGADO = 90;         // °C: el termostato de la placa corta
const CADA_PANTALLA = 0.5;    // s entre lecturas del manómetro digital
const CALOR = [0, 0.35, 0.7, 1.05];   // °C por segundo que sube el agua con cada potencia

// ── Estado ─────────────────────────────────────────────────
const E = {
    nivel: 'guiada', curso: 'eso', tema: 'claro', fijo: false,
    montaje: null,
    agua: 0, tAgua: 0, hielo: 0, hielo0: 0, cubos: 0,
    calorPlaca: 0, pot: 0, mandoCalor: 0, agita: false, mandoAgita: 0, estrat: 0,
    tTermo: 20, tAire: 20, pRef: 94, tRefK: 293,
    llave: true, llaveAng: 0,             // llave abierta (maneta en línea con el tubo)
    tLab: 0, pantalla: 0, tPantalla: 0, estable: true, parpadeo: false, quietas: 0,
    ojo: 30,
    jarra: { x: JARRA.x, y: APOYO, px: JARRA.x, py: APOYO, ang: 0, vol: JARRA.lleno, arrastra: false, enZona: false, auto: false },
    fluye: 0,
    aviso: null, error: null, bloqueado: false, avisoHielo: false, tHielo: 0,
    panX: 206,                            // en el móvil, parte del banco que se ve (0 … 206)
};
let ahora = 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const guiada = () => E.nivel === 'guiada';

// ── Parámetros del enlace ──────────────────────────────────
function leerParametros() {
    const p = new URLSearchParams(location.search);
    if (p.get('nivel') === 'libre') E.nivel = 'libre';
    if (/^bach/i.test(p.get('curso') || '')) E.curso = 'bach';
    const pedido = MONTAJES.find(m => String(m.n) === p.get('montaje'));
    E.montaje = pedido || MONTAJES[Math.floor(Math.random() * MONTAJES.length)];
    E.fijo = p.get('fijo') === '1' && !!pedido;
    let tema = p.get('tema');
    const valido = t => ['claro', 'oscuro', 'contraste'].includes(t);
    if (!valido(tema)) { try { tema = localStorage.getItem(CLAVE_TEMA); } catch (e) { tema = null; } }
    if (valido(tema)) E.tema = tema;
}
function rellenarMontajes() {
    const sel = document.getElementById('select-montaje');
    sel.innerHTML = '';
    MONTAJES.forEach(m => { const o = document.createElement('option'); o.value = m.n; o.textContent = i18n.t('Montaje {n}', { n: m.n }); sel.appendChild(o); });
    sel.value = String(E.montaje.n);
}
function enlaceClase() {
    const u = new URL(location.href), p = new URLSearchParams();
    if (i18n.lang !== 'es') p.set('lang', i18n.lang);
    p.set('nivel', E.nivel); p.set('curso', E.curso); p.set('montaje', E.montaje.n); p.set('fijo', 1);
    u.search = p.toString(); u.hash = '';
    return u.toString();
}

// ── Empezar ────────────────────────────────────────────────
function reiniciar() {
    const M = E.montaje;
    Object.assign(E, {
        agua: 0, tAgua: 0, hielo: 0, hielo0: 0, cubos: 0, calorPlaca: 0, pot: 0, mandoCalor: 0, agita: false, mandoAgita: 0, estrat: 0,
        tTermo: M.tSala, tAire: M.tSala, pRef: M.patm, tRefK: M.tSala + T0K, llave: true, llaveAng: 0,
        tLab: 0, pantalla: M.patm, tPantalla: 0, estable: true, parpadeo: false, quietas: 9,
        ojo: 34, fluye: 0, aviso: null, error: null, avisoHielo: false, tHielo: 0,
    });
    Object.assign(E.jarra, { x: JARRA.x, y: APOYO, px: JARRA.x, py: APOYO, ang: 0, vol: JARRA.lleno, arrastra: false, enZona: false, auto: false });
    arrastre = null;
    ocultarError();
    cuadernoNuevo();
    dibujarBanco();
    Object.keys(visto).forEach(k => delete visto[k]);
    pasoAnterior = -1;
    actualizarMandos();
    actualizarInterfaz();
}
function elegirMontaje(n) {
    E.montaje = MONTAJES.find(m => String(m.n) === String(n)) || E.montaje;
    document.getElementById('select-montaje').value = String(E.montaje.n);
    reiniciar();
}

// ── Avisos y estado ────────────────────────────────────────
function aviso(texto) { E.aviso = { txt: texto, t: ahora }; anunciar(texto); }
let ultimoAnuncio = '';
function anunciar(texto) {
    const a = document.getElementById('anuncio');
    a.textContent = texto === ultimoAnuncio ? texto + ' ' : texto;
    ultimoAnuncio = a.textContent;
}
function nivelY() { return yDeVolumen(E.agua); }
function bulboEnAgua() { return E.agua > 1 && nivelY() < YTB - 12; }
function cubierto() { return E.agua > 1 ? parteCubierta(nivelY()) : 0; }
function calorPorSegundo() { return E.calorPlaca / TAU_PLACA; }
function placaCaliente() { return E.calorPlaca > 0.25 || E.pot > 0 || E.tAgua > 50; }
function tLocalTermo() { return bulboEnAgua() ? E.tAgua - 0.5 * E.estrat : E.montaje.tSala; }
function tAireObjetivo() { return E.montaje.tSala + cubierto() * (E.tAgua - E.montaje.tSala); }
function presion() { return E.pRef * (E.tAire + T0K) / E.tRefK; }
// El termómetro y el manómetro están parados: ya se puede leer
function todoQuieto() {
    return E.pot === 0 && calorPorSegundo() < 0.04 && !E.fluye && Math.abs(E.tAire - tAireObjetivo()) < 0.25
        && Math.abs(E.tTermo - tLocalTermo()) < 0.15;
}
// Paralaje: el capilar está por delante de la escala, así que desde arriba la columna se ve más baja
function lecturaAparente() { return E.tTermo - (E.ojo - E.tTermo) / 3; }
function ojoBien() { return Math.abs(E.ojo - E.tTermo) <= 1.5; }

function estadoChip() {
    if (E.aviso && ahora - E.aviso.t < 7000) return { txt: E.aviso.txt, tipo: 'aviso' };
    if (E.fluye) return { txt: i18n.t('Llenando el baño…'), tipo: 'info' };
    if (E.pot > 0) return { txt: i18n.t('Calentando · potencia {p}', { p: i18n.t(NOMBRE_POT[E.pot]) }) + (E.agita ? '' : ' · ' + i18n.t('sin agitar')), tipo: 'info' };
    if (calorPorSegundo() >= 0.04) return { txt: '! ' + i18n.t('El agua aún sube: la placa sigue caliente'), tipo: 'aviso' };
    if (E.estrat > 0.4 && E.agua > 1) return { txt: '! ' + i18n.t('Sin agitar, el agua de abajo está más caliente'), tipo: 'aviso' };
    if (!todoQuieto()) return { txt: i18n.t('Las lecturas aún cambian…'), tipo: 'info' };
    if (!guiada()) return null;
    if (ojoBien()) return { txt: '✓ ' + i18n.t('Ojo a la altura · lecturas paradas'), tipo: 'ok' };
    if (Math.abs(E.ojo - E.tTermo) > LUPA.r / (K.TERMO.px * LUPA.z)) return { txt: i18n.t('Lleva el ojo hasta el final de la columna roja'), tipo: 'info' };
    return { txt: i18n.t(E.ojo > E.tTermo ? 'Ojo por encima de la columna: error de paralaje' : 'Ojo por debajo de la columna: error de paralaje'), tipo: 'info' };
}
let chipAnterior = '';
function renderChip() {
    const c = estadoChip(), chip = document.getElementById('chip');
    const clave = c ? c.tipo + c.txt : '';
    if (clave === chipAnterior) return;
    chipAnterior = clave;
    chip.hidden = !c;
    if (c) { chip.textContent = c.txt; chip.className = 'estado' + (c.tipo === 'ok' ? '' : ' ' + c.tipo); }
}

// ── Baño, placa y aire del matraz ──────────────────────────
function avanzarBano(dt) {
    E.tLab += dt * 10;
    // La placa guarda calor: al encenderla tarda en calentar y al apagarla sigue dando
    if (E.pot > 0) E.calorPlaca += CALOR[E.pot] * dt;
    const entra = calorPorSegundo() * dt;
    E.calorPlaca -= entra;
    if (E.agua <= 1) return;
    const neto = entra - (E.tAgua - E.montaje.tSala) / TAU_PERDIDA * dt;
    if (E.hielo > 0 && E.tAgua > 0) { const m = Math.min(E.hielo, E.tAgua); E.hielo -= m; E.tAgua -= m; }   // el hielo enfría el agua
    if (E.hielo > 0) {
        // Mientras queda hielo, el calor lo funde y el agua sigue a 0 °C
        E.hielo -= neto; E.tAgua = 0;
        if (E.hielo < 0) { E.tAgua = -E.hielo; E.hielo = 0; }
        if (E.pot > 0) E.tHielo += dt; else E.tHielo = 0;
        if (E.pot > 0 && E.tHielo > 4 && !E.avisoHielo) {
            E.avisoHielo = true;
            aviso(i18n.t('El agua no se calienta todavía: el calor de la placa se gasta en fundir el hielo.'));
        }
    } else E.tAgua += neto;
    if (E.pot > 0 && E.tAgua >= T_APAGADO) {
        ponerPotencia(0, true);
        aviso(i18n.t('El termostato de la placa ha cortado a {t} °C, para que el agua no hierva.', { t: T_APAGADO }));
    }
    // Sin remover, el agua de abajo se calienta antes que la de arriba
    const flujo = calorPorSegundo();
    if (E.agita) E.estrat *= Math.exp(-dt / 0.8);
    else if (flujo > 0.05 && E.hielo <= 0) E.estrat += (flujo * 5 - E.estrat) * Math.min(1, dt / 4);
    else E.estrat *= Math.exp(-dt / 40);
}
function avanzarAire(dt) {
    E.tTermo += (tLocalTermo() - E.tTermo) * Math.min(1, dt / TAU_TERMO);
    E.tAire += (tAireObjetivo() - E.tAire) * Math.min(1, dt / TAU_AIRE);
    if (E.llave) { E.pRef = E.montaje.patm; E.tRefK = E.tAire + T0K; }   // con la llave abierta, la presión es la de la sala
    E.tPantalla += dt;
    if (E.tPantalla >= CADA_PANTALLA) {
        E.tPantalla = 0;
        const nueva = Math.round(presion() * 10) / 10;
        E.quietas = nueva === E.pantalla ? E.quietas + 1 : 0;
        E.pantalla = nueva;
        E.estable = E.quietas >= 3;
        E.parpadeo = !E.parpadeo;
    }
}

// ── Llave, placa y agitador ────────────────────────────────
function pulsarLlave() {
    if (E.bloqueado) return;
    if (!E.llave && guiada()) {
        const hayMedidas = [2, 3, 4, 5, 6].some(filaHecha);
        if (hayMedidas || Math.abs(presion() - E.montaje.patm) > 0.5) {
            E.error = { tipo: presion() > E.montaje.patm ? 'sale' : 'entra', t: ahora };
            E.llave = true; actualizarMandos();
            return;
        }
    }
    E.llave = !E.llave;
    aviso(E.llave
        ? i18n.t('Llave abierta: el matraz comunica con el aire de la sala.')
        : i18n.t('Llave cerrada: el aire del matraz queda encerrado.'));
    actualizarMandos();
    actualizarInterfaz();
}
function ponerPotencia(n, sinAviso) {
    if (E.bloqueado) return;
    n = clamp(n, 0, 3);
    if (n > 0 && E.pot === 0) {
        let pega = '';
        if (E.agua <= 1) pega = i18n.t('El vaso está vacío: no se calienta en seco. Llena antes el baño.');
        else if (guiada() && !filaHecha(2)) pega = i18n.t('Todavía no calientes: antes apunta la fila «Hielo».');
        else if (E.tAgua >= T_APAGADO - 1) pega = i18n.t('El agua ya pasa de {t} °C: el termostato no deja calentar más.', { t: T_APAGADO - 1 });
        if (pega) { E.mandoCalor = 0; aviso(pega); actualizarMandos(); return; }
    }
    const antes = E.pot;
    E.pot = n; E.mandoCalor = n / 3;
    if (!sinAviso && n !== antes) {
        if (n === 0) aviso(i18n.t('Placa apagada. Sigue caliente: el agua subirá un poco más.'));
        else anunciar(i18n.t('Calor: {p}', { p: i18n.t(NOMBRE_POT[n]) }));
    }
    actualizarMandos();
}
function ponerAgitador(on) {
    if (E.bloqueado) return;
    E.agita = !!on; E.mandoAgita = on ? .45 : 0;
    anunciar(i18n.t(on ? 'Agitador girando: el imán remueve el agua y la temperatura se iguala.' : 'Agitador parado.'));
    actualizarMandos();
}

// ── Jarra con agua y hielo ─────────────────────────────────
let pegaJarra = -1e9;
function puedeVerter(callado) {
    const j = E.jarra;
    if (j.vol <= 0) return false;
    if (guiada() && (!filaHecha(1) || E.llave)) {
        if (!callado && ahora - pegaJarra > 3000) {
            pegaJarra = ahora;
            aviso(!filaHecha(1) ? i18n.t('Antes de llenar el baño, apunta la fila «Sala».') : i18n.t('Antes de llenar el baño, cierra la llave para encerrar el aire.'));
        }
        return false;
    }
    return true;
}
function verterSola() {
    const j = E.jarra;
    if (E.bloqueado) return;
    if (j.auto) { j.auto = false; return; }
    if (j.vol <= 0) { aviso(i18n.t('La jarra ya está vacía.')); return; }
    if (puedeVerter()) j.auto = true;
}
function echar(dV) {
    const j = E.jarra, antes = E.agua;
    j.vol -= dV; E.agua += dV;
    if (antes > 1 && E.tAgua > 0) E.tAgua *= antes / E.agua;
    const h = E.montaje.hielo * dV / JARRA.lleno;
    E.hielo += h; E.hielo0 += h;
    const vertido = 1 - j.vol / JARRA.lleno;
    E.cubos = [.6, .8, .94].filter(u => vertido >= u).length;
}
function avanzarJarra(dt) {
    const j = E.jarra, vel = REDUCIDO ? 1e5 : 1;
    let mueve = false;
    const quiere = (j.arrastra && Math.hypot(j.px - JARRA_ZONA.x, j.py - JARRA_ZONA.y) < (j.enZona ? 150 : 90) && puedeVerter()) || (j.auto && puedeVerter(true));
    E.fluye = 0;
    if (j.auto && !j.enZona) {                         // va sola hasta el borde del vaso
        const dx = JARRA_ZONA.x - j.x, dy = JARRA_ZONA.y - j.y, d = Math.hypot(dx, dy), paso = 700 * dt * vel;
        if (d <= paso) { j.x = JARRA_ZONA.x; j.y = JARRA_ZONA.y; j.enZona = true; j.ang = 0; } else { j.x += dx / d * paso; j.y += dy / d * paso; }
        mueve = true;
    } else if (quiere && !j.enZona) { j.enZona = true; j.ang = 0; mueve = true; }
    else if (j.enZona && quiere) {                     // se inclina y sale lo que ya no cabe
        if (j.ang < 88) { j.ang = Math.min(88, j.ang + 30 * dt * vel); mueve = true; }
        const frac = j.vol / JARRA.cap, cabe = cabeJarra(j.ang);
        if (frac > cabe || (j.ang >= 88 && j.vol > 0)) {
            const dV = Math.min(j.vol, j.ang >= 88 ? j.vol : (frac - cabe) * JARRA.cap, 230 * dt * vel + 0.01);
            echar(dV); E.fluye = dV / Math.max(dt, 0.001) / 1000; mueve = true;
        }
        if (j.vol <= 0.01) { j.vol = 0; j.auto = false; }
    } else if (j.enZona) {                             // se endereza
        j.ang -= 300 * dt * vel; mueve = true;
        if (j.ang <= 0) { j.ang = 0; j.enZona = false; j.x = j.arrastra ? j.px : JARRA_ZONA.x; j.y = j.arrastra ? j.py : JARRA_ZONA.y; }
    } else if (j.arrastra) { if (j.x !== j.px || j.y !== j.py) { j.x = j.px; j.y = j.py; mueve = true; } }
    else if (j.x !== JARRA.x || j.y !== APOYO) {       // vuelve a su sitio
        const dx = JARRA.x - j.x, dy = APOYO - j.y, d = Math.hypot(dx, dy), paso = 800 * dt * vel;
        if (d <= paso) { j.x = JARRA.x; j.y = APOYO; } else { j.x += dx / d * paso; j.y += dy / d * paso; }
        mueve = true;
    }
    capa.fantasma.setAttribute('opacity', j.arrastra && !j.enZona && j.vol > 0 && puedeVerter(true) ? 1 : 0);
    return mueve;
}

// ── Errores que obligan a repetir ──────────────────────────
const ERRORES = {
    sale: { titulo: 'Se ha escapado aire del matraz', texto: 'Has abierto la llave con el aire del matraz más caliente que cuando la cerraste. Parte del aire se ha salido, así que ya no tienes la misma cantidad de gas y las medidas anteriores no se pueden comparar con las nuevas. Vuelve a empezar y deja la llave cerrada durante todas las medidas.' },
    entra: { titulo: 'Ha entrado aire en el matraz', texto: 'Has abierto la llave con el aire del matraz más frío que cuando la cerraste. Ha entrado aire de la sala, así que ya no tienes la misma cantidad de gas y las medidas anteriores no se pueden comparar con las nuevas. Vuelve a empezar y deja la llave cerrada durante todas las medidas.' },
};
function vineta(sale) {
    const fl = sale ? '<path class="v-mov" d="M52 20l-8 -8M60 17v-12M68 20l8 -8"/>' : '<path class="v-mov" d="M44 12l8 8M60 5v12M76 12l-8 8"/><path class="v-mov" d="M49 20h6v-6M57 17l3 3l3 -3M71 20h-6v-6"/>';
    return '<svg viewBox="0 0 160 100"><line class="v-mesa" x1="4" y1="92" x2="156" y2="92"/><rect class="v-agua" x="78" y="50" width="60" height="38"/><path class="v-vidrio" d="M76 40V88H140V40"/>'
        + '<path class="v-vidrio-relleno" d="M103 32V46L90 78a3 3 0 0 0 3 4H123a3 3 0 0 0 3-4L113 46V32Z"/><path class="v-vidrio" d="M103 32V46L90 78a3 3 0 0 0 3 4H123a3 3 0 0 0 3-4L113 46V32Z"/>'
        + '<path class="v-vidrio" d="M108 30V24H26"/><rect class="v-llave" x="54" y="20" width="12" height="8" rx="2"/><rect class="v-llave" x="50" y="22" width="20" height="4" rx="2"/>' + fl + '</svg>';
}
function mostrarError(tipo) {
    const e = ERRORES[tipo];
    document.getElementById('error-vineta').innerHTML = vineta(tipo === 'sale');
    document.getElementById('error-titulo').textContent = i18n.t(e.titulo);
    document.getElementById('error-texto').textContent = i18n.t(e.texto);
    document.getElementById('error-lab').hidden = false;
    E.bloqueado = true;
    arrastre = null; E.jarra.arrastra = false; E.jarra.auto = false;
    cerrarGrafica();
    document.getElementById('app').inert = true;
    document.getElementById('error-reiniciar').focus();
}
function ocultarError() {
    const caja = document.getElementById('error-lab');
    if (caja.hidden) return;
    caja.hidden = true;
    E.bloqueado = false;
    document.getElementById('app').inert = false;
}

// ── Lo que diría quien mira los instrumentos ───────────────
function describirInstrumentos() {
    const t = lecturaAparente(), abajo = Math.floor(t + 1e-6), resto = t - abajo;
    let txt = resto < 0.15 || resto > 0.85
        ? i18n.t('Desde la altura del ojo, la columna del termómetro se ve en la raya de {a} °C.', { a: resto < 0.15 ? abajo : abajo + 1 })
        : i18n.t('Desde la altura del ojo, la columna del termómetro se ve entre las rayas de {a} y {b} °C.', { a: abajo, b: abajo + 1 });
    if (!ojoBien()) txt += ' ' + i18n.t(E.ojo > E.tTermo ? 'El ojo está por encima del final de la columna.' : 'El ojo está por debajo del final de la columna.');
    txt += ' ' + i18n.t('El manómetro marca {p} kPa.', { p: i18n.num(E.pantalla, 1) });
    if (!todoQuieto()) txt += ' ' + i18n.t('Las lecturas aún cambian.');
    txt += ' ' + i18n.t(E.llave ? 'La llave está abierta.' : 'La llave está cerrada.');
    txt += ' ' + i18n.t('Calor: {p}', { p: i18n.t(NOMBRE_POT[E.pot]) }) + '. ' + i18n.t(E.agita ? 'Agitador girando' : 'Agitador parado') + '.';
    txt += ' ' + (E.agua <= 1 ? i18n.t('El baño está vacío.') : cubierto() >= 1 ? i18n.t('El agua cubre el matraz entero.') : i18n.t('El agua no cubre el matraz entero.'));
    if (E.hielo > 0) txt += ' ' + i18n.t('Todavía queda hielo.');
    aviso(txt);
}
function moverOjo(t, iman) {
    let v = clamp(t, -10, 110);
    if (iman && Math.abs(v - E.tTermo) < 0.35) v = E.tTermo;
    E.ojo = v;
}

// ── Bucle ──────────────────────────────────────────────────
const visto = {};
function cambia(clave, valor) { if (visto[clave] === valor) return false; visto[clave] = valor; return true; }
let previo = 0, pasoAnterior = -1;
function tic(t) {
    ahora = t;
    const dt = Math.min(0.05, (t - previo) / 1000 || 0);
    previo = t;
    if (!E.bloqueado) {
        const jarraMueve = avanzarJarra(dt);
        avanzarBano(dt);
        avanzarAire(dt);
        // la maneta gira un cuarto de vuelta: en línea, abierta; atravesada, cerrada
        const obj = E.llave ? 0 : 90;
        if (E.llaveAng !== obj) { const p = (REDUCIDO ? 1e4 : 600) * dt; E.llaveAng = Math.abs(obj - E.llaveAng) <= p ? obj : E.llaveAng + Math.sign(obj - E.llaveAng) * p; }
        if (E.error && ahora - E.error.t > 600) { const e = E.error; E.error = null; mostrarError(e.tipo); }

        try {   // un fallo en el cuaderno no debe parar el banco
            cuadernoVigilar();
            const paso = pasoActual();
            if (paso !== pasoAnterior) { pasoAnterior = paso; alCambiarPaso(paso); actualizarInterfaz(); }
        } catch (err) { console.error(err); }

        const ya = nivelY();
        if (cambia('crono', Math.floor(E.tLab))) renderCrono();
        if (cambia('mano', E.pantalla + '|' + (E.estable || E.parpadeo))) renderManometro();
        if (cambia('placa', [E.pot, E.agita, placaCaliente(), E.mandoCalor.toFixed(3), E.mandoAgita.toFixed(3)].join('|'))) renderPlaca();
        if (cambia('llave', E.llaveAng)) renderLlave();
        const bano = cambia('bano', [Math.round(ya * 2), E.tAgua > 43 || E.tAgua < 10 ? Math.round(E.tAgua) : 20, E.cubos, E.hielo0 ? Math.round(E.hielo / E.hielo0 * 25) : 0, E.agita, Math.round(E.estrat * 5)].join('|'));
        if (bano) renderBano();
        const termo = cambia('termo', Math.round(E.tTermo * 50));
        if (termo) renderTermometro();
        if (termo || bano || cambia('ojo', E.ojo)) renderVista();
        if (jarraMueve || cambia('jarra', E.jarra.vol + '|' + E.cubos)) renderJarra();
        if (E.fluye || cambia('fluye', !!E.fluye)) renderChorro();
        if (cambia('pulso', objetoDelPaso())) renderPulso(posPulso(objetoDelPaso()));
    }
    renderChip();
    requestAnimationFrame(tic);
}
// Objeto del banco que toca manejar en el paso guiado
function objetoDelPaso() {
    if (!guiada()) return '';
    const p = pasoActual();
    if (p === 2) return 'llave';
    if (p === 3 && E.jarra.vol > 0 && !E.jarra.arrastra && !E.jarra.auto && !E.jarra.enZona) return 'jarra';
    if (p === 4 && E.pot === 0 && calorPorSegundo() < 0.04 && todoQuieto() && filaActual() >= 3 && E.tTermo < MEDIDAS[filaActual() - 1].min) return E.agita ? 'calor' : 'agita';
    return '';
}
function posPulso(q) {
    return { llave: { x: LLAVE.x, y: LLAVE.y, r: 36 }, jarra: { x: JARRA.x, y: APOYO - JARRA.h / 2, r: 60 }, calor: { x: MANDOS.calor.x, y: MANDOS.calor.y, r: 31 }, agita: { x: MANDOS.agita.x, y: MANDOS.agita.y, r: 31 } }[q] || null;
}

// ── Ratón, dedo y teclado ──────────────────────────────────
let arrastre = null;
function puntoBanco(e) {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
}
function valorMando(cual, q) {
    const c = MANDOS[cual];
    let a = Math.atan2(q.y - c.y, q.x - c.x) * 180 / Math.PI;
    a = (a + 360) % 360; if (a < 90) a += 360;
    return (clamp(a, 135, 405) - 135) / 270;
}
function prepararPuntero() {
    const cont = document.getElementById('lienzo');
    cont.addEventListener('pointerdown', e => {
        if (E.bloqueado || e.button > 0 || arrastre) return;
        const q = puntoBanco(e), en = g => g && g.contains(e.target);
        if (en(capa.ojo)) arrastre = { que: 'ojo', dy: K.yTermo(YTB, E.ojo) - q.y };
        else if (en(capa.llaveToque)) arrastre = { que: 'llave' };
        else if (en(capa.mandoCalor)) arrastre = { que: 'mando', cual: 'calor' };
        else if (en(capa.mandoAgita)) arrastre = { que: 'mando', cual: 'agita' };
        else if (en(capa.jarra)) {
            const j = E.jarra, eraAuto = j.auto;
            arrastre = { que: 'jarra', dx: j.enZona ? 0 : j.x - q.x, dy: j.enZona ? JARRA.h / 2 : j.y - q.y, eraAuto };
            j.auto = false; j.arrastra = true; j.px = j.enZona ? JARRA_ZONA.x : j.x; j.py = j.enZona ? JARRA_ZONA.y : j.y;
        } else if (document.body.classList.contains('movil')) arrastre = { que: 'banco', pan0: E.panX, cx: e.clientX };
        else return;
        Object.assign(arrastre, { id: e.pointerId, x0: q.x, y0: q.y, movido: false });
        const g = { ojo: capa.ojo, jarra: capa.jarra }[arrastre.que]; if (g) g.classList.add('cogido');
        if (arrastre.que !== 'banco') { try { svg.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ } e.preventDefault(); }
    });
    cont.addEventListener('pointermove', e => {
        const a = arrastre;
        if (!a || e.pointerId !== a.id) return;
        if (a.que === 'banco') {
            const s = document.getElementById('banco').clientWidth / 740;
            if (Math.abs(e.clientX - a.cx) > 8) a.movido = true;
            if (a.movido) { E.panX = clamp(a.pan0 - (e.clientX - a.cx) / s, 0, 206); ajustar(true); }
            return;
        }
        const q = puntoBanco(e);
        if (Math.hypot(q.x - a.x0, q.y - a.y0) > 5) a.movido = true;
        if (!a.movido) return;
        if (a.que === 'ojo') moverOjo((YTB - K.TERMO.y_10 - (q.y + a.dy)) / K.TERMO.px - 10, true);
        else if (a.que === 'mando') {
            const v = valorMando(a.cual, q);
            if (a.cual === 'calor') { const n = Math.round(v * 3); if (n !== E.pot) ponerPotencia(n); if (E.pot === n) E.mandoCalor = v; }
            else { if ((v > 0.2) !== E.agita) ponerAgitador(v > 0.2); E.mandoAgita = Math.min(v, .9); }
        } else if (a.que === 'jarra') { E.jarra.px = clamp(q.x + a.dx, 95, W - 95); E.jarra.py = clamp(q.y + a.dy, 250, APOYO); }
    });
    const fin = e => {
        const a = arrastre;
        if (!a || e.pointerId !== a.id) return;
        arrastre = null;
        svg.querySelectorAll('.cogido').forEach(n => n.classList.remove('cogido'));
        if (a.que === 'banco') { E.panX = E.panX > 103 ? 206 : 0; ajustar(); actualizarMandos(); }
        else if (a.que === 'llave') { if (!a.movido) pulsarLlave(); }
        else if (a.que === 'mando') {
            if (a.cual === 'calor') { if (!a.movido) ponerPotencia((E.pot + 1) % 4); E.mandoCalor = E.pot / 3; }
            else { if (!a.movido) ponerAgitador(!E.agita); E.mandoAgita = E.agita ? .45 : 0; }
        } else if (a.que === 'jarra') { E.jarra.arrastra = false; if (!a.movido && !a.eraAuto) verterSola(); }
    };
    cont.addEventListener('pointerup', fin);
    cont.addEventListener('pointercancel', fin);
    // En el móvil, el dedo sobre el material no desplaza la página (touch-action no basta en todos los navegadores)
    cont.addEventListener('touchstart', e => { if (e.target.closest && e.target.closest('.coger')) e.preventDefault(); }, { passive: false });
    cont.addEventListener('touchmove', e => { if (arrastre && arrastre.que !== 'banco') e.preventDefault(); }, { passive: false });

    // Teclado sobre los objetos del banco
    cont.addEventListener('keydown', e => {
        if (E.bloqueado) return;
        const k = e.key, intro = k === 'Enter' || k === ' ', en = g => g === e.target;
        const sube = k === 'ArrowUp' || k === 'ArrowRight', baja = k === 'ArrowDown' || k === 'ArrowLeft';
        let hecho = true;
        if (en(capa.ojo)) {
            const base = Math.round(E.ojo * 2) / 2;
            if (k === 'ArrowUp') moverOjo(base + .5); else if (k === 'ArrowDown') moverOjo(base - .5);
            else if (k === 'PageUp') moverOjo(base + 5); else if (k === 'PageDown') moverOjo(base - 5);
            else if (k === 'Home') moverOjo(-10); else if (k === 'End') moverOjo(110);
            else if (intro) describirInstrumentos(); else hecho = false;
        } else if (en(capa.llaveToque)) { if (intro) pulsarLlave(); else hecho = false; }
        else if (en(capa.mandoCalor)) { if (sube) ponerPotencia(E.pot + 1); else if (baja) ponerPotencia(E.pot - 1); else if (intro) ponerPotencia((E.pot + 1) % 4); else hecho = false; }
        else if (en(capa.mandoAgita)) { if (sube) ponerAgitador(true); else if (baja) ponerAgitador(false); else if (intro) ponerAgitador(!E.agita); else hecho = false; }
        else if (en(capa.jarra)) { if (intro) verterSola(); else hecho = false; }
        else hecho = false;
        if (hecho) e.preventDefault();
    });
}

// ── Botones y cabecera ─────────────────────────────────────
function actualizarMandos() {
    document.querySelectorAll('[data-accion="llave"]').forEach(b => { b.textContent = i18n.t(E.llave ? 'Cerrar la llave' : 'Abrir la llave'); });
    document.querySelectorAll('[data-pot]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.pot === E.pot));
    document.querySelectorAll('[data-accion="agitar"]').forEach(b => b.setAttribute('aria-pressed', E.agita));
    document.querySelectorAll('[data-accion="echar"]').forEach(b => { b.disabled = E.jarra.vol <= 0; });
    document.querySelectorAll('button[data-parte]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.parte === 'termo') === (E.panX > 103)));
}
function accion(b) {
    if (E.bloqueado) return;
    const a = b.dataset.accion;
    if (a === 'llave') pulsarLlave();
    else if (a === 'agitar') ponerAgitador(!E.agita);
    else if (a === 'echar') { E.panX = 0; ajustar(); verterSola(); actualizarMandos(); }
    else if (a === 'pot') ponerPotencia(+b.dataset.pot);
}
function setNivel(n) {
    E.nivel = n;
    document.body.classList.toggle('nivel-guiada', n === 'guiada');
    document.body.classList.toggle('nivel-libre', n === 'libre');
    document.getElementById('nivel-guiada').setAttribute('aria-pressed', n === 'guiada');
    document.getElementById('nivel-libre').setAttribute('aria-pressed', n === 'libre');
}
function setCurso(c) {
    E.curso = c;
    document.body.classList.toggle('curso-eso', c === 'eso');
    document.body.classList.toggle('curso-bach', c === 'bach');
    document.getElementById('curso-eso').setAttribute('aria-pressed', c === 'eso');
    document.getElementById('curso-bach').setAttribute('aria-pressed', c === 'bach');
}
function setTema(tema, guardar) {
    E.tema = tema;
    document.body.dataset.tema = tema;
    document.querySelectorAll('.menu-temas button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === tema));
    if (guardar) { try { localStorage.setItem(CLAVE_TEMA, tema); } catch (e) { /* sin almacenamiento */ } }
}
function actualizarInterfaz() {
    renderGuion();
    renderCuaderno();
    document.getElementById('libre-montaje').textContent = i18n.t('Montaje n.º {n}', { n: E.montaje.n });
}
function prepararControles() {
    const sel = document.getElementById('select-montaje');
    rellenarMontajes();
    sel.addEventListener('change', () => elegirMontaje(sel.value));
    sel.disabled = E.fijo;
    document.body.classList.toggle('fijo', E.fijo);
    const cambiarNivel = n => { if (E.nivel === n) return; setNivel(n); reiniciar(); };
    document.getElementById('nivel-guiada').addEventListener('click', () => cambiarNivel('guiada'));
    document.getElementById('nivel-libre').addEventListener('click', () => cambiarNivel('libre'));
    document.getElementById('curso-eso').addEventListener('click', () => { setCurso('eso'); actualizarInterfaz(); });
    document.getElementById('curso-bach').addEventListener('click', () => { setCurso('bach'); actualizarInterfaz(); });
    document.getElementById('btn-reiniciar').addEventListener('click', reiniciar);
    document.addEventListener('click', e => { const b = e.target.closest('[data-accion]'); if (b) accion(b); });
    document.querySelectorAll('button[data-parte]').forEach(b => b.addEventListener('click', () => { E.panX = b.dataset.parte === 'termo' ? 206 : 0; ajustar(); actualizarMandos(); }));
    document.getElementById('error-reiniciar').addEventListener('click', reiniciar);

    // menú de ajustes
    const menu = document.getElementById('menu-ajustes'), bAj = document.getElementById('btn-ajustes');
    const cerrar = () => { menu.hidden = true; bAj.setAttribute('aria-expanded', 'false'); };
    bAj.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; bAj.setAttribute('aria-expanded', String(!menu.hidden)); });
    document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) cerrar(); });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        if (!menu.hidden) { cerrar(); bAj.focus(); } else cerrarGrafica();
    });
    menu.querySelectorAll('.menu-temas button').forEach(b => b.addEventListener('click', () => setTema(b.dataset.tema, true)));
    document.getElementById('btn-azar').addEventListener('click', () => { const l = MONTAJES.filter(m => m !== E.montaje); elegirMontaje(l[Math.floor(Math.random() * l.length)].n); cerrar(); });
    document.getElementById('btn-describir').addEventListener('click', () => { describirInstrumentos(); cerrar(); });
    document.getElementById('btn-enlace').addEventListener('click', () => {
        const url = enlaceClase(), nota = document.getElementById('nota-enlace');
        const hecho = () => { nota.textContent = i18n.t('Enlace copiado.'); anunciar(i18n.t('Enlace copiado.')); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(hecho, () => { nota.textContent = url; });
        else nota.textContent = url;
    });
    document.getElementById('btn-pantalla').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    });
    const sello = document.getElementById('sello');
    if (['en', 'ca', 'eu', 'gl', 'va', 'pt'].includes(i18n.lang)) sello.href = 'https://simulaciencia.es/' + i18n.lang + '/';

    // pestañas del móvil
    const pest = p => {
        document.body.dataset.pestana = p;
        document.getElementById('tab-guion').setAttribute('aria-selected', p === 'guion');
        document.getElementById('tab-cuaderno').setAttribute('aria-selected', p === 'cuaderno');
    };
    document.getElementById('tab-guion').addEventListener('click', () => pest('guion'));
    document.getElementById('tab-cuaderno').addEventListener('click', () => pest('cuaderno'));
    pest('cuaderno');
}

// ── Tamaño: el diseño de 1366 × 768 se escala entero ───────
function ajustar(sinTransicion) {
    const raiz = document.documentElement;
    const vw = Math.min(window.innerWidth, raiz.clientWidth || window.innerWidth), vh = Math.min(window.innerHeight, raiz.clientHeight || window.innerHeight), b = document.body;
    const app = document.getElementById('app'), banco = document.getElementById('banco'), esc = document.getElementById('escenario');
    // Móvil girado (apaisado y con poco alto): el banco entero a la izquierda, a todo el alto,
    // y el guion y el cuaderno a la derecha con su propio desplazamiento
    const apaisado = vw >= 700 && vh <= 560 && vw > vh;
    const modo = apaisado ? 'apaisado' : vw < 700 ? 'movil' : vw < 1000 ? 'apilado' : 'escritorio';
    b.classList.toggle('escritorio', modo === 'escritorio');
    b.classList.toggle('apilado', modo === 'apilado' || modo === 'movil');
    b.classList.toggle('apaisado', modo === 'apaisado');
    banco.style.width = '';
    b.classList.toggle('movil', modo === 'movil');
    esc.style.transition = sinTransicion === true ? 'none' : '';
    if (modo === 'apaisado') {
        app.style.height = ''; app.style.transform = '';
        const cab = app.querySelector('.cabecera');
        const ew = esc.offsetWidth || 946, eh = esc.offsetHeight || 692;
        const s = Math.max(0.2, Math.min((vh - (cab ? cab.offsetHeight : 44) - 14) / eh, vw * 0.62 / ew));
        esc.style.transform = `scale(${s})`;
        banco.style.width = (ew * s) + 'px';
        banco.style.height = (eh * s) + 'px';
        return;
    }
    if (modo === 'escritorio') {
        const s = Math.min(vw / 1366, vh / 768);
        app.style.height = (vh / s) + 'px';
        app.style.transform = `translate(${Math.max(0, (vw - 1366 * s) / 2)}px, 0) scale(${s})`;
        esc.style.transform = ''; banco.style.height = '';
    } else {
        app.style.height = ''; app.style.transform = '';
        const bw = banco.clientWidth;
        if (modo === 'movil') {
            // El banco se ve por partes (740 de sus 946 unidades de ancho) y se desliza con el dedo
            const s = bw / 740;
            esc.style.transform = `scale(${s}) translate(${-E.panX}px, 0)`;
            banco.style.height = (APOYO + 50) * s + 'px';
        } else {
            const s = bw / W;
            esc.style.transform = `scale(${s})`;
            banco.style.height = (H * s) + 'px';
        }
    }
}

// ── Arranque ───────────────────────────────────────────────
function arrancar() {
    leerParametros();
    setNivel(E.nivel);
    setCurso(E.curso);
    setTema(E.tema, false);
    prepararControles();
    prepararCuaderno();
    ajustar();
    reiniciar();
    prepararPuntero();
    window.addEventListener('resize', () => ajustar());
    requestAnimationFrame(tic);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
else arrancar();
