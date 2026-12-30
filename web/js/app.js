// Pantallas del juego. Las reglas están en motor.js y las palabras en palabras.js.

import { CATEGORIAS, MODOS } from './palabras.js';
import * as motor from './motor.js';
import { qrcode } from './vendor/qrcode.js';

const app = document.getElementById('app');

// ---------------------------------------------------------------- utilidades
// h('div.clase', { onclick }, hijos...). El texto entra siempre como texto,
// nunca como HTML, porque los nombres pueden venir de un enlace ajeno.
function h(etiqueta, props = {}, ...hijos) {
  const [nombre, ...clases] = etiqueta.split('.');
  const el = document.createElement(nombre);
  if (clases.length) el.className = clases.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...hijos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

const leer = (clave, defecto) => {
  try { return JSON.parse(localStorage.getItem(`impostor.${clave}`)) ?? defecto; } catch { return defecto; }
};
const escribir = (clave, valor) => {
  try { localStorage.setItem(`impostor.${clave}`, JSON.stringify(valor)); } catch { /* modo privado: se juega sin guardar */ }
};

let relojAviso;
function avisar(texto) {
  const a = document.getElementById('aviso');
  a.textContent = texto;
  a.classList.add('ver');
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => a.classList.remove('ver'), 2800);
}

const vibrar = (patron) => { try { navigator.vibrate?.(patron); } catch { /* sin vibración */ } };

const lista = (nombres) => new Intl.ListFormat('es', { type: 'conjunction' }).format(nombres);

// Tamaño del rótulo para que la palabra más larga quepa en el naipe.
function rotulo(texto, tope = 14) {
  // Las mayúsculas ocupan más: CAPTCHA necesita más sitio que captcha.
  const ancho = (t) => [...t].reduce((n, c) => n + (/\p{Lu}/u.test(c) ? 1.25 : 1), 0);
  const larga = Math.max(...texto.split(/\s+/).map(ancho));
  const porTotal = texto.length > 30 ? 8 : texto.length > 18 ? 10 : tope;
  return `font-size:calc(${Math.min(tope, porTotal, 80 / (larga * 0.86)).toFixed(2)}cqw * var(--encaje, 1))`;
}

// Encoge el texto de la ficha hasta que cabe en la parte que queda a la vista.
function encajar(secreto) {
  for (let k = 1; k >= 0.5; k -= 0.05) {
    secreto.style.setProperty('--encaje', k.toFixed(2));
    if (secreto.scrollHeight <= secreto.clientHeight && secreto.scrollWidth <= secreto.clientWidth) return;
  }
}

// -------------------------------------------------------------------- estado
const ajustes = {
  nombres: [], movil: 'uno', impostores: 1, dificultad: 1, seConocen: false,
  ultimoIntento: true, minutos: 0, apagadas: null, ...leer('ajustes', {}),
};
// De entrada va todo menos el modo picante.
ajustes.apagadas ??= CATEGORIAS.filter((c) => c.modo === 'Picante').map((c) => c.nombre);
let marcador = leer('marcador', {});
let s = leer('sesion', null); // partida en curso; null = pantalla de ajustes
let reparto = null;
let latido = null;

const guardarAjustes = () => escribir('ajustes', ajustes);
const elegidas = () => CATEGORIAS.map((_, k) => k).filter((k) => !ajustes.apagadas.includes(CATEGORIAS[k].nombre));

function ir(cambios) {
  Object.assign(s, cambios);
  escribir('sesion', s);
  pintar();
}

function salir() {
  s = null;
  escribir('sesion', null);
  if (location.hash) history.replaceState(null, '', location.pathname);
  pintar();
}

function abrirRonda(ronda, fase = 'ficha') {
  ir({ huella: motor.HUELLA, ronda, fase, turno: 0, vista: false, eliminados: [], elegido: null, ganador: null, descubierta: false, fin: null });
}

function pintar() {
  clearInterval(latido);
  soltarPantalla();
  document.getElementById('aviso').classList.remove('ver');
  if (!s) { reparto = null; app.replaceChildren(...pantallaAjustes()); scrollTo(0, 0); return; }
  reparto = motor.repartir(s.partida, s.ronda);
  app.replaceChildren(...PANTALLAS[s.fase]().flat().filter(Boolean));
  scrollTo(0, 0);
  const titulo = app.querySelector('h1');
  if (titulo) { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
}

// Que no se apague la pantalla mientras se debate con el cronómetro.
let despierta = null;
async function sujetarPantalla() {
  try {
    const cierre = await navigator.wakeLock?.request('screen');
    if (s?.fase === 'debate') despierta = cierre; else cierre?.release();
  } catch { /* el navegador no lo permite */ }
}
function soltarPantalla() { despierta?.release().catch(() => {}); despierta = null; }

// ------------------------------------------------------------------- ajustes
function opciones(etiqueta, valores, actual, alElegir) {
  const grupo = h('div.opciones', { role: 'group', 'aria-label': etiqueta });
  valores.forEach(([valor, texto]) => grupo.append(h('button', {
    type: 'button',
    'aria-pressed': String(valor === actual),
    onclick: (e) => {
      grupo.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      alElegir(valor);
    },
  }, texto)));
  return grupo;
}

function palanca(etiqueta, activa, alCambiar) {
  return h('input.palanca', { type: 'checkbox', role: 'switch', 'aria-label': etiqueta, checked: activa, onchange: (e) => alCambiar(e.target.checked) });
}

function pantallaAjustes() {
  const mesa = h('ul.mesa');
  const notaJugadores = h('p.nota');
  const cuenta = h('output');
  const menos = h('button', { type: 'button', 'aria-label': 'Un impostor menos', onclick: () => cambiarImpostores(-1) }, '−');
  const mas = h('button', { type: 'button', 'aria-label': 'Un impostor más', onclick: () => cambiarImpostores(1) }, '+');
  const filaConocen = h('label.fila', {}, h('span', {}, 'Los impostores se conocen', h('small', {}, 'Cada uno ve en su ficha quién es su compinche.')),
    palanca('Los impostores se conocen', ajustes.seConocen, (v) => { ajustes.seConocen = v; guardarAjustes(); }));
  const notaMovil = h('p.nota');
  const notaDificultad = h('p.nota');
  const resumen = h('p');
  const empezar = h('button.boton', { type: 'button', onclick: comenzar });
  const zonaModos = h('div');

  const campo = h('input', { type: 'text', placeholder: 'Nombre', 'aria-label': 'Nombre del jugador', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done' });
  const alta = h('form.alta', { onsubmit: (e) => { e.preventDefault(); anadir(campo.value); } }, campo, h('button', { type: 'submit' }, 'Añadir'));

  // Admite varios nombres de golpe separados por comas.
  function anadir(texto) {
    const nuevos = texto.split(',').map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
    if (!nuevos.length) { campo.focus(); return; }
    const problemas = [];
    const antes = ajustes.nombres.length;
    for (const largo of nuevos) {
      const nombre = largo.slice(0, motor.MAX_NOMBRE).trim();
      if (ajustes.nombres.length >= motor.MAX_JUGADORES) { problemas.push(`Caben ${motor.MAX_JUGADORES} jugadores como mucho`); break; }
      if (ajustes.nombres.some((n) => motor.normalizar(n) === motor.normalizar(nombre))) problemas.push(`${nombre} ya está en la mesa`);
      else ajustes.nombres.push(nombre);
    }
    if (problemas.length) avisar(problemas[0]);
    campo.value = '';
    campo.focus();
    refrescar(antes);
  }

  function cambiarImpostores(d) { ajustes.impostores += d; refrescar(); }

  function refrescar(nuevasDesde = Infinity) {
    const n = ajustes.nombres.length;
    const tope = motor.maxImpostores(n);
    ajustes.impostores = Math.min(Math.max(1, ajustes.impostores), n >= motor.MIN_JUGADORES ? tope : Math.max(1, ajustes.impostores));
    mesa.replaceChildren(...ajustes.nombres.map((nombre, k) => h('li', { style: 'position:relative' },
      h(k >= nuevasDesde ? 'div.carta.nueva' : 'div.carta', {}, h('span', {}, nombre)),
      h('button.quitar', { type: 'button', 'aria-label': `Quitar a ${nombre}`, onclick: () => { ajustes.nombres.splice(k, 1); refrescar(); } }, h('i', {}, '×')))));
    const faltan = motor.MIN_JUGADORES - n;
    notaJugadores.textContent = n === 0 ? 'Escribe un nombre y pulsa Añadir. También valen varios separados por comas.'
      : faltan > 0 ? `${faltan === 1 ? 'Falta 1 jugador' : `Faltan ${faltan} jugadores`} para empezar.`
        : `${n} jugadores en la mesa.`;
    cuenta.textContent = ajustes.impostores;
    menos.disabled = ajustes.impostores <= 1;
    mas.disabled = ajustes.impostores >= tope;
    filaConocen.hidden = ajustes.impostores < 2;
    filaConocen.style.display = ajustes.impostores < 2 ? 'none' : '';
    notaMovil.textContent = ajustes.movil === 'uno'
      ? 'El móvil va pasando de mano en mano para que cada uno vea su ficha.'
      : 'Mandas un enlace al grupo y cada uno ve su ficha en su móvil. El tuyo lleva la votación y los puntos.';
    notaDificultad.textContent = motor.DIFICULTADES[ajustes.dificultad].explica;
    const palabras = motor.contarPalabras(elegidas());
    resumen.textContent = palabras ? `${elegidas().length} categorías, ${palabras.toLocaleString('es-ES')} palabras` : 'Elige al menos una categoría';
    empezar.textContent = ajustes.movil === 'uno' ? 'Repartir fichas' : 'Crear enlace';
    empezar.disabled = faltan > 0 || !palabras;
    guardarAjustes();
  }

  function pintarModos() {
    zonaModos.replaceChildren(...MODOS.map((modo) => {
      const cats = CATEGORIAS.filter((c) => c.modo === modo);
      const estado = h('span');
      const todas = palanca(`Todas las de ${modo}`, false, (v) => {
        ajustes.apagadas = ajustes.apagadas.filter((n) => !cats.some((c) => c.nombre === n));
        if (!v) ajustes.apagadas.push(...cats.map((c) => c.nombre));
        actualizar();
      });
      const botones = cats.map((c) => h('button.cat', {
        type: 'button',
        onclick: () => {
          const k = ajustes.apagadas.indexOf(c.nombre);
          if (k >= 0) ajustes.apagadas.splice(k, 1); else ajustes.apagadas.push(c.nombre);
          actualizar();
        },
      }, `${c.emoji} ${c.nombre}`));
      function actualizar() {
        const activas = cats.filter((c) => !ajustes.apagadas.includes(c.nombre)).length;
        botones.forEach((b, k) => b.setAttribute('aria-pressed', String(!ajustes.apagadas.includes(cats[k].nombre))));
        todas.checked = activas > 0;
        estado.textContent = `${activas} de ${cats.length} categorías`;
        refrescar();
      }
      actualizar();
      return h('div.modo', {}, h('div.modo-cabeza', {},
        h('details', {}, h('summary', {}, h('b', {}, modo === 'Picante' ? 'Picante (+18)' : modo), estado), h('div.cats', {}, botones)), todas));
    }));
  }

  pintarModos();
  refrescar();

  return [
    h('header', {}, h('div.portada', {}, h('h1', {}, 'El impostor'), h('img', { src: './iconos/icono.svg', alt: '' })),
      h('p.lema', {}, 'Todos veis la misma palabra menos uno. Descubridlo antes de que la adivine.')),
    h('section.bloque', {}, h('h2', {}, '¿Quién juega?'), alta, notaJugadores, mesa),
    h('section.bloque', {}, h('h2', {}, '¿Con qué móvil?'),
      opciones('Con qué móvil', [['uno', 'Uno para todos'], ['varios', 'Cada uno el suyo']], ajustes.movil, (v) => { ajustes.movil = v; refrescar(); }), notaMovil),
    h('section.bloque', {}, h('h2', {}, 'Dificultad'),
      opciones('Dificultad', motor.DIFICULTADES.map((d, k) => [k, d.nombre]), ajustes.dificultad, (v) => { ajustes.dificultad = v; refrescar(); }), notaDificultad),
    h('section.bloque', {}, h('h2', {}, 'Reglas de la mesa'),
      h('div.fila', {}, h('span', {}, 'Impostores'), h('div.contador', {}, menos, cuenta, mas)),
      filaConocen,
      h('label.fila', {}, h('span', {}, 'Último intento', h('small', {}, 'Si lo pilláis, puede robar la ronda adivinando la palabra.')),
        palanca('Último intento', ajustes.ultimoIntento, (v) => { ajustes.ultimoIntento = v; guardarAjustes(); })),
      h('label.fila', {}, h('span', {}, 'Tiempo de debate'),
        h('select', { onchange: (e) => { ajustes.minutos = Number(e.target.value); guardarAjustes(); } },
          [0, 2, 3, 5, 10].map((m) => h('option', { value: String(m), selected: m === ajustes.minutos }, m ? `${m} minutos` : 'Sin límite'))))),
    h('section.bloque', {}, h('h2', {}, 'Palabras'), zonaModos),
    h('details.bloque.reglas', {}, h('summary', {}, 'Cómo se juega'), h('ol', {},
      h('li', {}, 'Cada uno levanta su ficha sin que nadie la vea. Todos leéis la misma palabra, menos el impostor.'),
      h('li', {}, 'Por turnos, decid una pista corta relacionada, sin repetir y sin decir la palabra.'),
      h('li', {}, 'Debatid quién suena raro y señalad a un sospechoso. Si era inocente, queda fuera y seguís.'),
      h('li', {}, 'Si cazáis al impostor, tiene un último intento para adivinar la palabra. Si queda tanta gente inocente como impostora, ganan los impostores.'),
      h('li', {}, 'Puntos: 1 para cada inocente si ganan ellos, 2 para cada impostor si ganan los impostores.'))),
    h('div.empezar', {}, resumen, empezar),
  ];
}

function comenzar() {
  const usadas = new Set(leer('usadas', []));
  const partida = motor.crearPartida({ ...ajustes, categorias: elegidas() }, usadas);
  s = { partida, movil: ajustes.movil, lleva: true, yo: null };
  abrirRonda(1, ajustes.movil === 'varios' ? 'compartir' : 'ficha');
}

// ------------------------------------------------------------ piezas comunes
function barra(...derecha) {
  return h('div.barra', {}, h('strong', {}, `Ronda ${s.ronda}`), ...derecha,
    h('button.enlace', { type: 'button', onclick: () => {
      if (confirm(s.lleva ? '¿Salir de la partida? Los puntos se guardan.' : '¿Salir de la partida?')) salir();
    } }, 'Salir'));
}

// El botón principal va fijo abajo, a mano del pulgar; lo secundario, encima.
const pie = (principal, ...otros) => {
  const resto = otros.flat().filter(Boolean);
  return [resto.length > 0 && h('div.pie', {}, resto), h('div.fijo', {}, principal)];
};

const boton = (texto, alPulsar, clase = 'button.boton') => h(clase, { type: 'button', onclick: alPulsar }, texto);

// El naipe tapado. Se levanta arrastrando hacia arriba (o con la barra
// espaciadora) y cae solo al soltar. El secreto solo existe en la página
// mientras la tapa está levantada.
// Con `fija`, en cambio, la tapa sale volando y la ficha queda a la vista.
function naipe({ nombre, contenido, alVer, sinVer, fija = false }) {
  const secreto = h('div.secreto', { 'aria-live': 'polite' });
  const tapa = h('button.tapa', { type: 'button', 'aria-label': `Ficha de ${nombre}. Mantén pulsada la barra espaciadora para verla.` },
    h('div.dibujo', {}, h('div.cartel', { style: rotulo(nombre, 13) }, nombre), h('div.tirador', {}, 'Arrastra hacia arriba')));
  if (sinVer) tapa.classList.add('sin-ver');
  let desde = null;
  let visto = false;
  let cerrando;

  function levantar(px) {
    clearTimeout(cerrando);
    if (!secreto.firstChild) { secreto.replaceChildren(...contenido()); encajar(secreto); }
    tapa.classList.remove('sin-ver');
    const alto = tapa.offsetHeight;
    const y = Math.min(Math.max(0, px), alto * 0.64);
    tapa.style.transform = `translateY(${-y}px)`;
    if (y > alto * 0.45 && !visto) {
      visto = true;
      vibrar(15);
      alVer();
      if (fija) { desde = null; tapa.classList.remove('cogida'); tapa.classList.add('fuera'); secreto.classList.add('abierto'); tapa.disabled = true; }
    }
  }
  function soltar() {
    if (fija && visto) return;
    desde = null;
    tapa.classList.remove('cogida');
    tapa.style.transform = '';
    clearTimeout(cerrando);
    cerrando = setTimeout(() => secreto.replaceChildren(), 230);
  }

  tapa.addEventListener('pointerdown', (e) => {
    if (desde !== null || e.button) return;
    desde = e.clientY;
    tapa.setPointerCapture(e.pointerId);
    tapa.classList.add('cogida');
    levantar(0);
  });
  tapa.addEventListener('pointermove', (e) => { if (desde !== null) levantar((desde - e.clientY) * 1.15); });
  for (const fin of ['pointerup', 'pointercancel', 'lostpointercapture']) tapa.addEventListener(fin, soltar);
  tapa.addEventListener('contextmenu', (e) => e.preventDefault());
  tapa.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) levantar(Infinity); }
  });
  tapa.addEventListener('keyup', soltar);
  tapa.addEventListener('blur', soltar);
  if (fija && !sinVer) { secreto.classList.add('abierto'); secreto.append(...contenido()); return h('div.ficha', {}, secreto); }
  return h('div.ficha', {}, secreto, tapa);
}

function contenidoFicha(jugador) {
  const f = motor.ficha(s.partida, reparto, jugador);
  if (!f.impostor) return [h('p', {}, 'La palabra es'), h('p.palabra', { style: rotulo(f.palabra) }, f.palabra), h('p', {}, f.categoria)];
  return [
    h('p', {}, 'Eres el'), h('p.palabra', { style: rotulo('impostor') }, 'Impostor'),
    f.pista && h('p', {}, 'Pista: ', h('b', {}, f.pista)),
    f.categoria && h('p', {}, 'Categoría: ', h('b', {}, f.categoria)),
    !f.pista && !f.categoria && h('p', {}, 'Sin pistas. Improvisa.'),
    f.companeros.length > 0 && h('p', {}, 'Vas con ', h('b', {}, lista(f.companeros))),
  ].filter(Boolean);
}

function apuntarUsada() {
  const clave = motor.normalizar(reparto.palabra);
  const usadas = leer('usadas', []).filter((p) => p !== clave);
  escribir('usadas', [...usadas, clave].slice(-600));
}

// ----------------------------------------------------------------- pantallas
const PANTALLAS = {
  compartir() {
    const url = `${location.origin}${location.pathname}#${motor.codificar(s.partida)}`;
    const qr = qrcode(0, 'L');
    qr.addData(url);
    qr.make();
    const dibujo = h('div.qr', { role: 'img', 'aria-label': 'Código QR con el enlace de la partida' });
    dibujo.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); // solo cuadrados: la librería no mete texto
    const copiar = async () => {
      try { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } catch { prompt('Copia el enlace:', url); }
    };
    const mandar = async () => {
      if (!navigator.share) return copiar();
      try { await navigator.share({ title: 'El impostor', text: 'Entra y elige tu nombre:', url }); } catch (e) { if (e.name !== 'AbortError') copiar(); }
    };
    return [
      barra(),
      h('h1.titulo', {}, 'Que entren todos'),
      h('p', {}, 'Que escaneen el código o abran el enlace, y que cada uno elija su nombre.'),
      dibujo,
      pie([boton('Mandar enlace', mandar), boton('Ya están', () => ir({ fase: s.yo === null ? 'quien' : 'ficha' }), 'button.boton.dos')],
        navigator.share && boton('Copiar enlace', copiar, 'button.enlace')),
    ];
  },

  quien() {
    return [
      barra(),
      h('h1.titulo', {}, '¿Quién eres?'),
      h('p', {}, 'Toca tu nombre. En este móvil solo saldrá tu ficha.'),
      h('ul.mesa.sospechosos', {}, s.partida.nombres.map((nombre, k) => h('li', {},
        h('button.carta', { type: 'button', onclick: () => ir({ yo: k, fase: 'ficha', vista: false }) }, h('span', {}, nombre))))),
    ];
  },

  ficha() {
    const { nombres } = s.partida;
    const propio = s.movil === 'varios';
    const jugador = propio ? s.yo : s.turno;
    const ultimo = propio || s.turno === nombres.length - 1;
    const siguiente = boton('', () => {
      if (propio && !s.lleva) abrirRonda(s.ronda + 1);
      else if (ultimo) ir({ fase: 'debate', fin: ajustes.minutos ? Date.now() + ajustes.minutos * 60000 : null });
      else ir({ turno: s.turno + 1, vista: false });
    });
    siguiente.textContent = propio ? (s.lleva ? 'Todos la han visto, a debatir' : `Pasar a la ronda ${s.ronda + 1}`)
      : ultimo ? 'Todos la han visto, a debatir' : `Pasar el móvil a ${nombres[s.turno + 1]}`;
    siguiente.disabled = !s.vista;
    const instruccion = h('p.instruccion');
    const explicar = () => instruccion.replaceChildren(...(!s.vista
      ? (propio ? ['Levanta tu ficha sin que nadie la vea.'] : [h('b', {}, `Turno de ${nombres[jugador]}. `), 'Levántala sin que nadie la vea; al soltarla se tapa.'])
      : propio && !s.lleva
        ? [`Empieza ${nombres[reparto.empieza]}. Cuando acabe la votación, pasa a la ronda ${s.ronda + 1}.`]
        : ['Ficha vista. Puedes volver a mirarla si no te has quedado con ella.']));
    explicar();
    return [
      barra(propio && s.lleva && h('button.enlace', { type: 'button', onclick: () => ir({ fase: 'compartir' }) }, 'Ver enlace')),
      h('div.reparto', {}, naipe({
        nombre: nombres[jugador],
        sinVer: !s.vista,
        contenido: () => contenidoFicha(jugador),
        alVer: () => { s.vista = true; escribir('sesion', s); apuntarUsada(); siguiente.disabled = false; explicar(); },
      })),
      instruccion,
      pie(siguiente,
        propio && !s.lleva && h('div', {},
          s.ronda > 1 && boton(`Volver a la ronda ${s.ronda - 1}`, () => abrirRonda(s.ronda - 1), 'button.enlace'),
          boton(`No soy ${nombres[jugador]}`, () => ir({ fase: 'quien', yo: null }), 'button.enlace'),
          !s.vista && boton('Saltar ronda', () => abrirRonda(s.ronda + 1), 'button.enlace'))),
    ];
  },

  debate() {
    const vivos = s.partida.nombres.filter((_, k) => !s.eliminados.includes(k));
    const orden = s.partida.nombres.map((_, k) => (reparto.empieza + k) % s.partida.nombres.length).find((k) => !s.eliminados.includes(k));
    const crono = h('p.crono', { role: 'timer' });
    if (s.fin) {
      const marcar = () => {
        const queda = Math.max(0, Math.ceil((s.fin - Date.now()) / 1000));
        crono.textContent = queda ? `${Math.floor(queda / 60)}:${String(queda % 60).padStart(2, '0')}` : '¡A votar!';
        if (!queda) { crono.classList.add('fin'); crono.style.fontSize = 'clamp(2.5rem, 14vw, 4rem)'; clearInterval(latido); }
        return queda;
      };
      if (marcar()) latido = setInterval(() => { if (!marcar()) vibrar([200, 100, 200, 100, 400]); }, 250);
    }
    sujetarPantalla();
    return [
      barra(),
      h('div.centro', {},
        h('h1', {}, `Empieza ${s.partida.nombres[orden]}`),
        h('p', {}, 'Una pista cada uno, siguiendo hacia la izquierda. Sin repetir y sin decir la palabra.'),
        s.fin && crono,
        s.eliminados.length > 0 && h('p', {}, `Seguís ${lista(vivos)}.`)),
      pie(boton('Señalar a un sospechoso', () => ir({ fase: 'votar', elegido: null })),
        s.eliminados.length === 0 && boton('Repartir otra palabra', () => { if (confirm('¿Dejar esta ronda sin puntos y repartir otra palabra?')) siguienteRonda(); }, 'button.enlace')),
    ];
  },

  votar() {
    const quedan = reparto.impostores.filter((k) => !s.eliminados.includes(k)).length;
    const acusar = boton('Elige a alguien', () => ir({ fase: 'veredicto', descubierta: false }));
    acusar.disabled = true;
    const cartas = s.partida.nombres.map((nombre, k) => h('button.carta', {
      type: 'button', 'aria-pressed': 'false', disabled: s.eliminados.includes(k),
      onclick: () => {
        s.elegido = k;
        cartas.forEach((c, j) => c.setAttribute('aria-pressed', String(j === k)));
        acusar.disabled = false;
        acusar.textContent = `Acusar a ${nombre}`;
      },
    }, h('span', {}, nombre)));
    return [
      barra(),
      h('h1.titulo', {}, '¿Quién miente?'),
      h('p', {}, `Contad tres y señalad todos a la vez. Tocad al más votado. ${quedan === 1 ? 'Queda 1 impostor.' : `Quedan ${quedan} impostores.`}`),
      h('ul.mesa.sospechosos', {}, cartas.map((c) => h('li', {}, c))),
      pie(acusar,
        boton('Hay empate, otra vuelta de pistas', () => ir({ fase: 'debate', fin: ajustes.minutos ? Date.now() + ajustes.minutos * 60000 : null }), 'button.boton.dos'),
        boton('Nos rendimos', () => { if (confirm('¿Os rendís? Ganan los impostores.')) terminar('impostores'); }, 'button.enlace')),
    ];
  },

  // El acusado se destapa con el mismo gesto con el que se vio la ficha.
  veredicto() {
    const nombre = s.partida.nombres[s.elegido];
    const culpable = reparto.impostores.includes(s.elegido);
    const eliminados = [...s.eliminados, s.elegido];
    const estado = motor.estadoRonda(s.partida, reparto, eliminados);
    const texto = h('p.instruccion');
    const seguir = boton('Seguir', () => {
      if (estado === 'sigue') ir({ eliminados, fase: 'debate', fin: ajustes.minutos ? Date.now() + ajustes.minutos * 60000 : null });
      else if (estado === 'impostores') { s.eliminados = eliminados; terminar('impostores'); }
      else if (ajustes.ultimoIntento) ir({ eliminados, fase: 'intento', descubierta: false });
      else { s.eliminados = eliminados; terminar('inocentes'); }
    });
    const contar = () => {
      seguir.disabled = !s.descubierta;
      texto.textContent = !s.descubierta ? `Levanta la ficha de ${nombre} delante de todos.`
        : estado === 'cazados' ? (ajustes.ultimoIntento ? '¡Cazado! Pero aún queda un último intento.' : '¡Cazado! Ganan los inocentes.')
          : estado === 'impostores' ? 'Ya no sois mayoría: ganan los impostores.'
            : culpable ? '¡Uno menos! Pero aún queda algún impostor.' : `${nombre} queda fuera y no puede hablar. El impostor sigue ahí.`;
      seguir.textContent = estado === 'cazados' && ajustes.ultimoIntento ? 'Último intento' : estado === 'sigue' ? 'Otra vuelta de pistas' : 'Ver el resultado';
    };
    contar();
    return [
      barra(),
      h('div.reparto', {}, naipe({
        nombre,
        fija: true,
        sinVer: !s.descubierta,
        contenido: () => [h('p', {}, nombre, ' era'), h('p.palabra', { style: rotulo(culpable ? 'impostor' : 'inocente') }, culpable ? 'Impostor' : 'Inocente')],
        alVer: () => { s.descubierta = true; escribir('sesion', s); vibrar(culpable ? [80, 60, 200] : 40); contar(); },
      })),
      texto,
      pie(seguir),
    ];
  },

  intento() {
    const quienes = reparto.impostores.map((k) => s.partida.nombres[k]);
    const varios = quienes.length > 1;
    if (!s.descubierta) {
      return [
        barra(),
        h('div.centro', {}, h('h1', {}, 'Último intento'),
          h('p', {}, `${lista(quienes)}, ${varios ? 'decid' : 'di'} en voz alta qué palabra ${varios ? 'creéis' : 'crees'} que era. Si ${varios ? 'acertáis, robáis' : 'aciertas, robas'} la ronda.`)),
        pie(boton('Ya está dicha, ver la palabra', () => ir({ descubierta: true }))),
      ];
    }
    return [
      barra(),
      h('div.centro', {}, h('h1', {}, '¿La ha clavado?'), solucion()),
      pie([boton('Ha fallado', () => terminar('inocentes')), boton('La ha acertado', () => terminar('impostores'))]),
    ];
  },

  resultado() {
    const malos = reparto.impostores.map((k) => s.partida.nombres[k]);
    const puntos = s.partida.nombres.map((n) => [n, marcador[n] ?? 0]).sort((a, b) => b[1] - a[1]);
    return [
      barra(),
      h('h1.titulo', {}, s.ganador === 'impostores' ? (malos.length > 1 ? 'Ganan los impostores' : 'Gana el impostor') : 'Ganan los inocentes'),
      h('p', {}, `${malos.length > 1 ? 'Los impostores eran' : 'El impostor era'} ${lista(malos)}.`),
      h('div', { style: 'margin:1rem 0 1.5rem' }, solucion()),
      h('h2', {}, 'Puntos'),
      h('ol.marcador', { style: 'margin-top:.5rem' }, puntos.map(([n, p]) => h('li', {}, n, h('b', {}, String(p))))),
      pie(boton('Siguiente ronda', siguienteRonda),
        s.movil === 'varios' && h('p', {}, `Decid a todos que pasen a la ronda ${s.ronda + 1}.`),
        boton('Cambiar jugadores o ajustes', salir, 'button.boton.dos'),
        boton('Poner los puntos a cero', () => { if (confirm('¿Borrar los puntos de todos?')) { marcador = {}; escribir('marcador', marcador); pintar(); } }, 'button.enlace')),
    ];
  },
};

function solucion() {
  return h('div.solucion', {}, h('p', {}, 'La palabra era'), h('p.palabra', { style: rotulo(reparto.palabra, 12) }, reparto.palabra),
    h('p', {}, reparto.categoria), h('p', {}, 'Pista: ', h('b', {}, reparto.pista)));
}

function siguienteRonda() { abrirRonda(s.ronda + 1); }

function terminar(ganador) {
  marcador = motor.puntuar(marcador, s.partida, reparto, ganador);
  escribir('marcador', marcador);
  ir({ ganador, fase: 'resultado' });
}

// ------------------------------------------------------------------ arranque
function entrarPorEnlace() {
  const codigo = location.hash.slice(1);
  if (!codigo) return;
  const { partida, error } = motor.descodificar(codigo);
  if (error) {
    s = null;
    app.replaceChildren(h('div.centro', {}, h('h1', {}, error === 'version' ? 'Hay una versión nueva' : 'Este enlace no funciona'),
      h('p', {}, error === 'version'
        ? 'Tu móvil y el que creó la partida tienen listas de palabras distintas. Recargad los dos la página y cread un enlace nuevo.'
        : 'Puede que se haya cortado al copiarlo. Pide que te lo manden otra vez.')),
    h('div.pie', {}, error === 'version' && boton('Recargar', () => location.reload()), boton('Crear mi propia partida', salir, 'button.boton.dos')));
    return true;
  }
  if (s?.partida.semilla !== partida.semilla) {
    s = { partida, movil: 'varios', lleva: false, yo: null };
    abrirRonda(1, 'quien');
    return true;
  }
}

function arrancar() {
  // Una partida guardada con otra lista de palabras ya no cuadra: se descarta.
  if (s && s.huella !== motor.HUELLA) s = null;
  try { if (!entrarPorEnlace()) pintar(); } catch { salir(); }
}

addEventListener('hashchange', entrarPorEnlace);
arrancar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
