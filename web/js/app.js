// Pantallas del juego. Las reglas están en motor.js y las palabras en palabras.js.

import { CATEGORIAS, MODOS } from './palabras.js';
import * as motor from './motor.js';
import { abrirSala, codigoNuevo } from './red.js';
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
if (ajustes.movil === 'varios') ajustes.movil = 'sala';
ajustes.apagadas ??= CATEGORIAS.filter((c) => c.modo === 'Picante').map((c) => c.nombre);
let marcador = leer('marcador', {});
let s = leer('sesion', null); // partida en curso; null = pantalla de ajustes
let reparto = null;
let latido = null;
let repaso = null; // mirando otra vez una ficha en el móvil del anfitrión: 'elegir' o el jugador
let alCambiar = null; // la pantalla actual la define para actualizarse sin repintarse entera

// Identifica a este móvil en las salas, para poder volver a entrar.
const miId = leer('id', null) ?? Math.random().toString(36).slice(2, 10);
escribir('id', miId);

const guardarAjustes = () => escribir('ajustes', ajustes);
const elegidas = () => CATEGORIAS.map((_, k) => k).filter((k) => !ajustes.apagadas.includes(CATEGORIAS[k].nombre));

function ir(cambios) {
  repaso = null;
  Object.assign(s, cambios, { huella: motor.HUELLA });
  escribir('sesion', s);
  pintar();
  difundir();
}

// Los avisos que no se repiten solos se mandan varias veces, por si la red falla.
function insistir(m) {
  const esta = sala;
  for (const ms of [0, 250, 600, 1100, 1800]) setTimeout(() => esta?.enviar(m), ms);
}

function salir() {
  if (s?.movil === 'sala') insistir(s.lleva ? { t: 'fin' } : { t: 'salir', id: miId });
  s = null;
  repaso = null;
  escribir('sesion', null);
  if (location.hash) history.replaceState(null, '', location.pathname);
  pintar();
}

// Jugadores que miran su ficha en este móvil.
function aqui() {
  if (s.movil === 'varios') return [s.yo];
  const todos = s.partida.nombres.map((_, k) => k);
  return s.movil === 'sala' ? todos.filter((k) => !s.jugadores[k].id) : todos;
}
const siguienteAqui = (menos = -1) => aqui().find((k) => k !== menos && !s.vistas.includes(k));
const todasVistas = () => s.partida.nombres.every((_, k) => s.vistas.includes(k));

function abrirRonda(ronda, fase = 'ficha') {
  Object.assign(s, { huella: motor.HUELLA, ronda, fase, vistas: [], eliminados: [], elegido: null, ganador: null, descubierta: false, fin: null });
  if (s.movil === 'sala') {
    // En la sala se crea una partida por ronda: así puede entrar y salir gente.
    s.partida = motor.crearPartida({ ...ajustes, nombres: s.jugadores.map((j) => j.n), categorias: elegidas() }, new Set(leer('usadas', [])));
  }
  s.jugador = siguienteAqui() ?? null;
  ir(s.jugador === null && fase === 'ficha' ? { fase: 'esperar' } : {});
  if (s.movil === 'sala') apuntarUsada();
}

function aDebatir() {
  if (todasVistas()) ir({ fase: 'debate', fin: finDebate() });
}
const finDebate = () => (ajustes.minutos ? Date.now() + ajustes.minutos * 60000 : null);

function pintar() {
  clearInterval(latido);
  soltarPantalla();
  alCambiar = null;
  document.getElementById('aviso').classList.remove('ver');
  atenderSala();
  reparto = s?.partida ? motor.repartir(s.partida, s.movil === 'sala' ? 1 : s.ronda) : null;
  app.replaceChildren(...(s ? (repaso === null ? PANTALLAS[s.fase]() : pantallaRepaso()) : pantallaAjustes()).flat().filter(Boolean));
  if (s?.movil === 'sala') sujetarPantalla();
  scrollTo(0, 0);
  const titulo = s && app.querySelector('h1');
  if (titulo) { titulo.tabIndex = -1; titulo.focus({ preventScroll: true }); }
}

// Que no se apague la pantalla mientras se debate con el cronómetro.
let despierta = null;
async function sujetarPantalla() {
  try {
    const cierre = await navigator.wakeLock?.request('screen');
    if (s?.fase === 'debate' || s?.movil === 'sala') despierta = cierre; else cierre?.release();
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
  }, ...[texto].flat())));
  return grupo;
}

function palanca(etiqueta, activa, alCambiar) {
  return h('input.palanca', { type: 'checkbox', role: 'switch', 'aria-label': etiqueta, checked: activa, onchange: (e) => alCambiar(e.target.checked) });
}

function pantallaAjustes(enSala = false) {
  const mesa = h('ul.mesa');
  const notaJugadores = h('p.nota');
  const cuenta = h('output');
  const menos = h('button', { type: 'button', 'aria-label': 'Un impostor menos', onclick: () => cambiarImpostores(-1) }, '−');
  const mas = h('button', { type: 'button', 'aria-label': 'Un impostor más', onclick: () => cambiarImpostores(1) }, '+');
  const filaConocen = h('label.fila', {}, h('span', {}, 'Los impostores se conocen', h('small', {}, 'Cada uno ve en su ficha quién es su compinche.')),
    palanca('Los impostores se conocen', ajustes.seConocen, (v) => { ajustes.seConocen = v; guardarAjustes(); }));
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
    const deSala = ajustes.movil === 'sala';
    // En una sala aún no se sabe cuántos seréis: se recorta al empezar.
    const tope = motor.maxImpostores(deSala ? motor.MAX_JUGADORES : n);
    ajustes.impostores = Math.max(1, deSala || n >= motor.MIN_JUGADORES ? Math.min(ajustes.impostores, tope) : ajustes.impostores);
    mesa.replaceChildren(...ajustes.nombres.map((nombre, k) => h('li', { style: 'position:relative' },
      h(k >= nuevasDesde ? 'div.carta.nueva' : 'div.carta', {}, h('span', {}, nombre)),
      h('button.quitar', { type: 'button', 'aria-label': `Quitar a ${nombre}`, onclick: () => { ajustes.nombres.splice(k, 1); refrescar(); } }, h('i', {}, '×')))));
    const faltan = motor.MIN_JUGADORES - n;
    notaJugadores.textContent = deSala ? 'Añádete a ti y a quien vaya a mirar su ficha en este móvil. Los demás entran con el código y ponen su nombre.' : n === 0 ? 'Escribe un nombre y pulsa Añadir. También valen varios separados por comas.'
      : faltan > 0 ? `${faltan === 1 ? 'Falta 1 jugador' : `Faltan ${faltan} jugadores`} para empezar.`
        : `${n} jugadores en la mesa.`;
    cuenta.textContent = ajustes.impostores;
    menos.disabled = ajustes.impostores <= 1;
    mas.disabled = ajustes.impostores >= tope;
    filaConocen.hidden = ajustes.impostores < 2;
    filaConocen.style.display = ajustes.impostores < 2 ? 'none' : '';
    notaDificultad.textContent = motor.DIFICULTADES[ajustes.dificultad].explica;
    const palabras = motor.contarPalabras(elegidas());
    resumen.textContent = palabras ? `${elegidas().length} categorías, ${palabras.toLocaleString('es-ES')} palabras` : 'Elige al menos una categoría';
    empezar.textContent = enSala ? 'Volver a la sala' : deSala ? 'Crear sala' : 'Repartir fichas';
    empezar.disabled = (!deSala && faltan > 0) || !palabras;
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

  // Que se sepa que el juego ya está entero en el móvil.
  const guardado = h('p.nota', { role: 'status' });
  navigator.serviceWorker?.ready.then(() => { guardado.textContent = 'Guardado en este móvil: ya se abre sin cobertura.'; }).catch(() => {});

  return [
    h('header', {}, h('div.portada', {}, h('h1', {}, 'El impostor'), h('img', { src: './iconos/icono.svg', alt: '' })),
      h('p.lema', {}, 'Todos veis la misma palabra menos uno. Descubridlo antes de que la adivine.'), guardado),
    !enSala && boton('Unirse con un código', () => { s = { movil: 'sala', lleva: false }; ir({ fase: 'codigo' }); }, 'button.boton.dos.unirse'),
    !enSala && h('section.bloque.formas', {}, h('h2', {}, '¿Cómo vais a jugar?'),
      opciones('Cómo vais a jugar', [
        ['uno', [h('b', {}, 'Con un solo móvil'), h('small', {}, 'Todo se lleva desde este. Lo vas pasando y cada uno mira su ficha.')]],
        ['sala', [h('b', {}, 'Cada uno el suyo'), h('small', {}, 'Creas una sala con un código. Entran con su móvil y ven ahí su ficha.')]],
      ], ajustes.movil, (v) => { ajustes.movil = v; refrescar(); })),
    !enSala && h('section.bloque', {}, h('h2', {}, '¿Quién juega?'), alta, notaJugadores, mesa),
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
  if (s) { ir({ fase: 'sala' }); return; } // venía de la sala a cambiar ajustes
  if (ajustes.movil === 'sala') {
    s = { movil: 'sala', lleva: true, codigo: codigoNuevo(), jugadores: ajustes.nombres.map((n) => ({ n, id: null })), partida: null, ronda: 0, vistas: [], eliminados: [], huella: motor.HUELLA };
    ir({ fase: 'sala' });
    return;
  }
  s = { partida: nuevaPartida(ajustes.nombres), movil: 'uno', lleva: true, yo: null };
  abrirRonda(1);
}

const nuevaPartida = (nombres) => motor.crearPartida({ ...ajustes, nombres, categorias: elegidas() }, new Set(leer('usadas', [])));

// -------------------------------------------------------------- sala en directo
// El móvil del anfitrión manda: guarda la partida y difunde su estado completo
// en cada cambio y cada pocos segundos. Los demás solo piden (entrar, vista,
// salir) y repiten hasta ver su petición reflejada, así que da igual que se
// pierda un mensaje.
let sala = null;
let pulso = null;
let envio = null;
let ultimo = 0; // número del último estado recibido
let clavePantalla = '';
let oido = 0;

function atenderSala() {
  const codigo = s?.movil === 'sala' ? s.codigo : null;
  if (sala && sala.codigo !== codigo) {
    const vieja = sala;
    setTimeout(() => vieja.cerrar(), 2500); // deja salir el último mensaje
    sala = null;
    clearInterval(pulso);
  }
  if (codigo && !sala) {
    ultimo = 0; clavePantalla = !s.lleva && s.est ? claveInvitado() : ''; oido = 0;
    const esta = abrirSala(codigo, {
      alRecibir: (m) => { if (sala === esta && s) try { (s.lleva ? atender : seguir)(m); } catch { /* mensaje mal formado */ } },
      alCambiar: () => { if (sala !== esta) return; latir(); alCambiar?.(); },
    });
    sala = esta;
    pulso = setInterval(() => { latir(); alCambiar?.(); }, 3000);
  }
}

function latir() {
  if (!s || !sala) return;
  if (s.lleva) difundir();
  else if (s.nombre) sala.enviar({ t: 'entrar', id: miId, nombre: s.nombre });
  else sala.enviar({ t: 'hola' });
}

function difundir() {
  if (!sala || !s?.lleva || envio) return;
  envio = setTimeout(() => {
    envio = null;
    if (!sala || !s?.lleva) return;
    s.n = Math.max((s.n ?? 0) + 1, Date.now());
    const enRonda = s.fase !== 'sala' && s.fase !== 'ajustes';
    sala.enviar({
      t: 'estado', n: s.n, h: motor.HUELLA, fase: enRonda ? s.fase : 'sala', ronda: s.ronda,
      p: enRonda ? motor.codificar(s.partida) : null,
      j: s.jugadores.map((j) => [j.n, j.id]), v: s.vistas, e: s.eliminados,
      a: s.elegido ?? null, d: Boolean(s.descubierta), g: s.ganador ?? null,
      q: s.fase === 'debate' && s.fin ? Math.max(0, s.fin - Date.now()) : null,
      m: s.fase === 'resultado' ? s.partida.nombres.map((n) => marcador[n] ?? 0) : null,
    });
  }, 100);
}

const limpiarNombre = (t) => String(t).trim().replace(/\s+/g, ' ').slice(0, motor.MAX_NOMBRE).trim();

// Lo que hace el anfitrión con las peticiones de los demás.
function atender(m) {
  const mio = s.jugadores.findIndex((j) => j.id && j.id === m.id);
  const enSala = !s.partida || ['sala', 'ajustes', 'resultado'].includes(s.fase);
  if (m.t === 'hola') { difundir(); return; }
  if (typeof m.id !== 'string' || !/^[a-z0-9]{4,12}$/.test(m.id)) return;
  if (m.t === 'entrar' && mio < 0) {
    const nombre = limpiarNombre(m.nombre);
    if (!nombre) return;
    const k = s.jugadores.findIndex((j) => motor.normalizar(j.n) === motor.normalizar(nombre));
    if (k >= 0 && s.jugadores[k].id) { sala.enviar({ t: 'no', id: m.id, porque: `Ya hay alguien que se llama ${nombre}. Elige otro nombre.` }); return; }
    if (k < 0 && s.jugadores.length >= motor.MAX_JUGADORES) { sala.enviar({ t: 'no', id: m.id, porque: 'La sala está llena.' }); return; }
    if (k >= 0) s.jugadores[k].id = m.id;
    else s.jugadores.push({ n: nombre, id: m.id, solo: true });
  } else if (m.t === 'vista' && mio >= 0 && s.partida?.semilla === m.s && mio < s.partida.nombres.length) {
    if (!s.vistas.includes(mio)) s.vistas.push(mio);
  } else if (m.t === 'salir' && mio >= 0) {
    // A mitad de ronda no se borra a nadie: su ficha pasa a este móvil.
    if (enSala && s.jugadores[mio].solo) s.jugadores.splice(mio, 1);
    else s.jugadores[mio].id = null;
  }
  escribir('sesion', s);
  alCambiar?.();
  difundir();
}

// Lo que hace un invitado con el estado que difunde el anfitrión.
function seguir(m) {
  if (m.t === 'no' && m.id === miId) { s.nombre = null; escribir('sesion', s); clavePantalla = ''; pintar(); avisar(String(m.porque)); return; }
  if (m.t === 'fin') { salir(); avisar('El anfitrión ha cerrado la sala'); return; }
  if (m.t !== 'estado' || !(m.n > ultimo)) return;
  ultimo = m.n;
  oido = Date.now();
  if (m.h !== motor.HUELLA) { s.est = null; s.partida = null; mostrarError('version'); return; }
  const partida = m.p ? motor.descodificar(m.p).partida : null;
  if ((m.p && !partida) || !Array.isArray(m.j) || !Array.isArray(m.v) || !Array.isArray(m.e)) return;
  const yo = m.j.findIndex((j) => j[1] === miId);
  Object.assign(s, {
    est: m, partida, ronda: Number(m.ronda), vistas: m.v, eliminados: m.e,
    yo: partida && yo >= 0 && yo < partida.nombres.length ? yo : null,
    fin: m.q === null ? null : Date.now() + m.q,
  });
  if (yo >= 0) s.nombre = String(m.j[yo][0]);
  escribir('sesion', s);
  avisarVista();
  const clave = claveInvitado();
  if (clave !== clavePantalla) { clavePantalla = clave; pintar(); } else alCambiar?.();
}

// Mientras no cambie, la pantalla del invitado se actualiza sin repintarse: si
// no, se le caería la ficha de la mano a quien la está mirando.
const claveInvitado = () => JSON.stringify([s.est.j.some((j) => j[1] === miId), s.yo, s.est.p, s.est.ronda, s.est.fase === 'resultado']);

// Sin cobertura, todos miran su ficha en el móvil del anfitrión. Si vuelve la
// señal, cada móvil recupera su sitio solo, porque repite su nombre al latir.
const todosAqui = () => s.jugadores.forEach((j) => { j.id = null; });

function avisarVista() {
  if (s.partida && s.mia === s.partida.semilla && !s.vistas.includes(s.yo)) sala?.enviar({ t: 'vista', id: miId, s: s.mia });
}

const codigoBonito = (c) => `${c.slice(0, 3)} ${c.slice(3)}`;

// Alta de un nombre: lo usan la sala y la entrada con código.
function formularioNombre(texto, alEnviar) {
  const campo = h('input', { type: 'text', placeholder: 'Nombre', 'aria-label': 'Nombre del jugador', autocomplete: 'off', autocapitalize: 'words', enterkeyhint: 'done' });
  return h('form.alta', { onsubmit: (e) => { e.preventDefault(); const n = limpiarNombre(campo.value); campo.value = ''; if (n) alEnviar(n); } }, campo, h('button', { type: 'submit' }, texto));
}

function dibujarQr(url) {
  const qr = qrcode(0, 'L');
  qr.addData(url);
  qr.make();
  const dibujo = h('div.qr', { role: 'img', 'aria-label': 'Código QR para entrar en la partida' });
  dibujo.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); // solo cuadrados: la librería no mete texto
  return dibujo;
}

async function copiarUrl(url) {
  try { await navigator.clipboard.writeText(url); avisar('Enlace copiado'); } catch { prompt('Copia el enlace:', url); }
}
async function mandarUrl(url, texto) {
  if (!navigator.share) return copiarUrl(url);
  try { await navigator.share({ title: 'El impostor', text: texto, url }); } catch (e) { if (e.name !== 'AbortError') copiarUrl(url); }
}

// ------------------------------------------------------------ piezas comunes
function botonSalir(texto = 'Salir') {
  return h('button.enlace', { type: 'button', onclick: () => {
    const pregunta = s.fase === 'codigo' ? null : s.movil === 'sala' && s.lleva ? '¿Cerrar la sala? Se cierra para todos. Los puntos se guardan.'
      : s.lleva ? '¿Salir de la partida? Los puntos se guardan.' : '¿Salir de la partida?';
    if (!pregunta || confirm(pregunta)) salir();
  } }, texto);
}

function barra(...derecha) {
  return h('div.barra', {}, h('strong', {}, `Ronda ${s.ronda}`), ...derecha, botonSalir());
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
  // ---- sala: anfitrión
  sala() {
    const url = `${location.origin}${location.pathname}#sala=${s.codigo}`;
    const estado = h('p.nota', { role: 'status' });
    const mesa = h('ul.mesa');
    const empezar = boton('', () => abrirRonda(s.ronda + 1));
    const abierta = Date.now();
    alCambiar = () => {
      const n = s.jugadores.length;
      const imp = Math.min(ajustes.impostores, motor.maxImpostores(n));
      estado.textContent = sala?.conectada ? 'Sala abierta. Deja esta página a la vista mientras entran.'
        : Date.now() - abierta < 8000 ? 'Abriendo la sala…'
          : 'La sala no conecta. Revisa los datos o el wifi. Mientras tanto podéis jugar solo con este móvil o con un enlace sin conexión.';
      mesa.replaceChildren(...s.jugadores.map((j, k) => h('li', { style: 'position:relative' },
        h('div.carta', {}, h('span', {}, j.n, h('small', {}, j.id ? 'Su móvil' : 'Este móvil'))),
        h('button.quitar', { type: 'button', 'aria-label': `Quitar a ${j.n}`, onclick: () => { s.jugadores.splice(k, 1); cambiado(); } }, h('i', {}, '×')))));
      soloEste.hidden = sala?.conectada || !s.jugadores.some((j) => j.id);
      empezar.disabled = n < motor.MIN_JUGADORES;
      empezar.textContent = n < motor.MIN_JUGADORES ? `Falta${motor.MIN_JUGADORES - n === 1 ? '' : 'n'} ${motor.MIN_JUGADORES - n} para empezar`
        : `Empezar: ${n} jugadores, ${imp} impostor${imp > 1 ? 'es' : ''}`;
    };
    const cambiado = () => { escribir('sesion', s); alCambiar(); difundir(); };
    const soloEste = boton('Seguir solo con este móvil', () => { todosAqui(); cambiado(); }, 'button.boton.dos');
    alCambiar();
    return [
      h('div.barra', {}, h('strong', {}, 'Sala'), h('button.enlace', { type: 'button', onclick: () => ir({ fase: 'ajustes' }) }, 'Ajustes'), botonSalir()),
      h('div.entrada', {}, dibujarQr(url), h('div', {}, h('p', {}, 'Código'), h('h1.codigo', { 'aria-label': `Código ${[...s.codigo].join(' ')}` }, codigoBonito(s.codigo)))),
      h('p', {}, 'Entrad en la página, tocad «Unirse con un código» y escribidlo. O escanead el QR.'),
      estado,
      h('section.bloque', {}, h('h2', {}, 'En la mesa'),
        formularioNombre('Añadir', (n) => {
          if (s.jugadores.some((j) => motor.normalizar(j.n) === motor.normalizar(n))) avisar(`${n} ya está en la mesa`);
          else if (s.jugadores.length >= motor.MAX_JUGADORES) avisar(`Caben ${motor.MAX_JUGADORES} jugadores como mucho`);
          else { s.jugadores.push({ n, id: null }); cambiado(); }
        }),
        h('p.nota', {}, 'Añade a mano solo a quien vaya a mirar su ficha en este móvil, tú incluido.'), mesa),
      pie(empezar, soloEste, boton('Mandar enlace', () => mandarUrl(url, `Entra en la sala ${codigoBonito(s.codigo)}:`), 'button.boton.dos'),
        boton('Jugar con un enlace sin conexión', () => {
          const nombres = s.jugadores.map((j) => j.n);
          if (nombres.length < motor.MIN_JUGADORES) { avisar('Añade antes los nombres de todos'); return; }
          if (!confirm('Se cierra la sala y se crea un enlace que funciona sin conexión. ¿Seguir?')) return;
          insistir({ t: 'fin' });
          s = { partida: nuevaPartida(nombres), movil: 'varios', lleva: true, yo: null };
          abrirRonda(1, 'compartir');
        }, 'button.enlace')),
    ];
  },

  ajustes: () => pantallaAjustes(true),

  // Nadie empieza a debatir hasta que todas las fichas se han levantado.
  esperar() {
    const { nombres } = s.partida;
    const manual = s.movil === 'varios'; // sin conexión no hay forma de saberlo: se marca a mano
    const titulo = h('h1.titulo', {});
    const texto = h('p');
    const mesa = h('ul.mesa.sospechosos');
    const debatir = boton('', aDebatir);
    const soloEste = boton('Seguir solo con este móvil', () => {
      todosAqui();
      ir({ jugador: siguienteAqui(), fase: 'ficha' });
    }, 'button.boton.dos');
    alCambiar = () => {
      const faltan = nombres.filter((_, k) => !s.vistas.includes(k));
      const sinRed = !manual && !sala?.conectada && s.jugadores.some((j) => j.id);
      soloEste.hidden = !sinRed || !faltan.length;
      titulo.textContent = faltan.length ? 'Faltan fichas' : 'Todas vistas';
      texto.textContent = !faltan.length ? 'Ya podéis empezar.'
        : manual ? 'Toca a cada uno cuando te diga que ha levantado la suya.'
          : sinRed ? `Sin conexión con los demás móviles. Por levantar: ${lista(faltan)}. Pueden mirarla en este.`
            : `Por levantar: ${lista(faltan)}. Si alguien se ha quedado sin móvil, toca su nombre y que la mire aquí.`;
      debatir.disabled = faltan.length > 0;
      debatir.textContent = faltan.length ? `Falta${faltan.length === 1 ? '' : 'n'} ${faltan.length} por levantar` : 'Empezar el debate';
      mesa.replaceChildren(...nombres.map((nombre, k) => {
        const vista = s.vistas.includes(k);
        return h('li', {}, h(vista ? 'button.carta.vista' : 'button.carta', {
          type: 'button', disabled: vista && !manual, 'aria-label': `${nombre}: ficha ${vista ? 'vista' : 'sin ver'}`,
          onclick: () => {
            if (manual) { s.vistas = vista ? s.vistas.filter((x) => x !== k) : [...s.vistas, k]; escribir('sesion', s); alCambiar(); return; }
            if (!s.jugadores[k].id || confirm(`¿Que ${nombre} mire su ficha en este móvil?`)) { s.jugadores[k].id = null; ir({ jugador: k, fase: 'ficha' }); }
          },
        }, h('span', {}, nombre, h('small', {}, vista ? 'Vista' : 'Sin ver'))));
      }));
    };
    alCambiar();
    return [barra(), titulo, texto, mesa, pie(debatir, soloEste, botonRepaso())];
  },

  // ---- sala: invitados
  codigo() {
    const campo = h('input.codigo', { type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', placeholder: '000 000', 'aria-label': 'Código de la sala' });
    const entrar = boton('Entrar', () => unir());
    const cifras = () => campo.value.replace(/\D/g, '').slice(0, 6);
    const unir = () => { if (cifras().length === 6) ir({ codigo: cifras(), fase: 'invitado', nombre: null, est: null }); };
    campo.addEventListener('input', () => {
      const c = cifras();
      campo.value = c.length > 3 ? codigoBonito(c) : c;
      entrar.disabled = c.length < 6;
    });
    entrar.disabled = true;
    setTimeout(() => campo.focus(), 50);
    return [
      h('div.barra', {}, h('strong', {}, 'Unirse'), botonSalir('Volver')),
      h('form.centro', { onsubmit: (e) => { e.preventDefault(); unir(); } }, h('h1', {}, 'Código de la sala'),
        h('p', {}, 'Lo ves en el móvil de quien ha creado la partida.'), campo),
      pie(entrar),
    ];
  },

  invitado() {
    const m = s.est;
    if (!m) {
      const texto = h('p');
      const desde = Date.now();
      alCambiar = () => {
        texto.textContent = Date.now() - desde < 9000 ? 'Un momento, se tarda unos segundos.'
          : sala?.conectada ? 'No la encuentro. Comprueba el código y que quien la creó tenga la página abierta.'
            : 'Este móvil no consigue conectar. Revisa los datos o el wifi.';
      };
      alCambiar();
      return [h('div.barra', {}, h('strong', {}, 'Unirse'), botonSalir()),
        h('div.centro', {}, h('h1', {}, `Buscando la sala ${codigoBonito(s.codigo)}`), texto),
        h('div.pie', {}, boton('Cambiar el código', () => ir({ fase: 'codigo', codigo: null }), 'button.boton.dos'))];
    }
    const dentro = m.j.some((j) => j[1] === miId);
    const pedir = (nombre) => { s.nombre = nombre; escribir('sesion', s); latir(); };
    if (!dentro) {
      const mesa = h('ul.mesa.sospechosos');
      alCambiar = () => {
        const libres = s.est.j.filter((j) => !j[1]).map((j) => String(j[0]));
        mesa.replaceChildren(...libres.map((n) => h('li', {}, h('button.carta', { type: 'button', onclick: () => pedir(n) }, h('span', {}, n)))));
      };
      alCambiar();
      return [h('div.barra', {}, h('strong', {}, `Sala ${codigoBonito(s.codigo)}`), botonSalir()),
        h('h1.titulo', {}, '¿Cómo te llamas?'), h('p', {}, 'Escribe tu nombre, o tócalo si ya está en la mesa.'),
        h('div', { style: 'margin-top:1rem' }, formularioNombre('Entrar', pedir)), mesa];
    }
    if (s.yo === null || (m.fase !== 'resultado' && !s.partida)) {
      const gente = h('p');
      alCambiar = () => { gente.textContent = `En la mesa: ${lista(s.est.j.map((j) => String(j[0])))}.`; };
      alCambiar();
      return [h('div.barra', {}, h('strong', {}, `Sala ${codigoBonito(s.codigo)}`), botonSalir()),
        h('div.centro', {}, h('h1', {}, `Estás dentro, ${s.nombre}`),
          h('p', {}, s.partida ? 'Hay una ronda en marcha. Entras en la siguiente.' : 'Tu ficha saldrá aquí en cuanto empiece la partida.'), gente)];
    }
    if (m.fase === 'resultado') return [barra(), ...cuerpoResultado(m.g, m.m ?? []), h('p.instruccion', { style: 'margin-top:1.5rem' }, 'La siguiente ronda empieza sola cuando el anfitrión la reparta.')];
    // Durante toda la ronda se queda la ficha, y debajo lo que va pasando.
    const { nombres } = s.partida;
    const texto = h('p.instruccion', { role: 'status' });
    alCambiar = () => {
      const e = s.est;
      const nombre = (k) => nombres[k] ?? '';
      const faltan = nombres.filter((_, k) => !s.vistas.includes(k));
      const queda = s.fin ? Math.max(0, Math.ceil((s.fin - Date.now()) / 1000)) : null;
      const primero = nombres.map((_, k) => (reparto.empieza + k) % nombres.length).find((k) => !s.eliminados.includes(k));
      texto.textContent = Date.now() - oido > 15000 && oido ? 'Sin señal del anfitrión. Tu ficha sigue aquí; si reparten otra ronda, mírala en su móvil.'
        : s.eliminados.includes(s.yo) && e.fase !== 'veredicto' ? 'Estás fuera de esta ronda: ni una palabra.'
          : e.fase === 'debate' ? `Empieza ${nombre(primero)}, y seguís hacia la izquierda.${queda === null ? '' : queda ? ` Quedan ${Math.floor(queda / 60)}:${String(queda % 60).padStart(2, '0')}.` : ' ¡A votar!'}`
            : e.fase === 'votar' ? 'Contad tres y señalad todos a la vez.'
              : e.fase === 'veredicto' ? (e.d ? `${nombre(e.a)} era ${reparto.impostores.includes(e.a) ? 'impostor' : 'inocente'}.` : `Habéis acusado a ${nombre(e.a)}.`)
                : e.fase === 'intento' ? 'Último intento: a ver si adivinan la palabra.'
                  : s.mia !== s.partida.semilla ? 'Levanta tu ficha sin que nadie la vea.'
                    : faltan.length ? `Ficha vista. Por levantar: ${lista(faltan)}.` : 'Todas vistas. El anfitrión da la salida.';
    };
    alCambiar();
    latido = setInterval(alCambiar, 1000);
    const recuerda = h('p.nota', { style: 'text-align:center;margin:0 0 1rem' }, '¿Se te ha olvidado? Levántala otra vez cuando quieras.');
    recuerda.hidden = s.mia !== s.partida.semilla;
    return [
      barra(),
      h('div.reparto', {}, naipe({
        nombre: nombres[s.yo],
        sinVer: s.mia !== s.partida.semilla,
        contenido: () => contenidoFicha(s.yo),
        alVer: () => { s.mia = s.partida.semilla; escribir('sesion', s); avisarVista(); recuerda.hidden = false; alCambiar?.(); },
      })),
      texto,
      recuerda,
    ];
  },

  // ---- enlace sin conexión
  compartir() {
    const url = `${location.origin}${location.pathname}#${motor.codificar(s.partida)}`;
    return [
      barra(),
      h('h1.titulo', {}, 'Que entren todos'),
      h('p', {}, 'Que escaneen el código o abran el enlace, y que cada uno elija su nombre.'),
      dibujarQr(url),
      pie([boton('Mandar enlace', () => mandarUrl(url, 'Entra y elige tu nombre:')), boton('Ya están', () => ir({ fase: s.yo === null ? 'quien' : 'ficha' }), 'button.boton.dos')],
        navigator.share && boton('Copiar enlace', () => copiarUrl(url), 'button.enlace')),
    ];
  },

  quien() {
    return [
      barra(),
      h('h1.titulo', {}, '¿Quién eres?'),
      h('p', {}, 'Toca tu nombre. En este móvil solo saldrá tu ficha.'),
      h('ul.mesa.sospechosos', {}, s.partida.nombres.map((nombre, k) => h('li', {},
        h('button.carta', { type: 'button', onclick: () => ir({ yo: k, jugador: k, fase: 'ficha' }) }, h('span', {}, nombre))))),
    ];
  },

  ficha() {
    const { nombres } = s.partida;
    const propio = s.movil === 'varios';
    const { jugador } = s;
    const proximo = propio ? undefined : siguienteAqui(jugador);
    const vista = () => s.vistas.includes(jugador);
    const siguiente = boton('', () => {
      if (!vista()) return;
      if (propio && !s.lleva) abrirRonda(s.ronda + 1);
      else if (proximo !== undefined) ir({ jugador: proximo });
      else if (s.movil === 'uno') aDebatir();
      else ir({ fase: 'esperar' });
    });
    siguiente.textContent = propio && !s.lleva ? `Pasar a la ronda ${s.ronda + 1}`
      : proximo !== undefined ? `Pasar el móvil a ${nombres[proximo]}`
        : s.movil === 'uno' ? 'Todos la han visto, a debatir' : 'Seguir';
    const instruccion = h('p.instruccion');
    const explicar = () => {
      siguiente.disabled = !vista();
      instruccion.replaceChildren(...(!vista()
        ? (propio ? ['Levanta tu ficha sin que nadie la vea.'] : [h('b', {}, `Turno de ${nombres[jugador]}. `), 'Levántala sin que nadie la vea; al soltarla se tapa.'])
        : propio && !s.lleva
          ? [`Empieza ${nombres[reparto.empieza]}. Cuando acabe la votación, pasa a la ronda ${s.ronda + 1}.`]
          : [s.movil === 'sala' && proximo === undefined ? 'Ficha vista. Devuélvele el móvil al anfitrión.' : 'Ficha vista. Puedes volver a mirarla si no te has quedado con ella.']));
    };
    explicar();
    return [
      barra(propio && s.lleva && h('button.enlace', { type: 'button', onclick: () => ir({ fase: 'compartir' }) }, 'Ver enlace')),
      h('div.reparto', {}, naipe({
        nombre: nombres[jugador],
        sinVer: !vista(),
        contenido: () => contenidoFicha(jugador),
        alVer: () => { if (!vista()) s.vistas.push(jugador); escribir('sesion', s); difundir(); apuntarUsada(); explicar(); },
      })),
      instruccion,
      pie(siguiente,
        propio && !s.lleva && h('div', {},
          s.ronda > 1 && boton(`Volver a la ronda ${s.ronda - 1}`, () => abrirRonda(s.ronda - 1), 'button.enlace'),
          boton(`No soy ${nombres[jugador]}`, () => ir({ fase: 'quien', yo: null, vistas: [] }), 'button.enlace'),
          !vista() && boton('Saltar ronda', () => abrirRonda(s.ronda + 1), 'button.enlace'))),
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
      pie(boton('Señalar a un sospechoso', () => ir({ fase: 'votar', elegido: null })), botonRepaso('button.boton.dos'),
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
        boton('Hay empate, otra vuelta de pistas', () => ir({ fase: 'debate', fin: finDebate() }), 'button.boton.dos'),
        botonRepaso(),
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
      if (estado === 'sigue') ir({ eliminados, fase: 'debate', fin: finDebate() });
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
        alVer: () => { s.descubierta = true; escribir('sesion', s); difundir(); vibrar(culpable ? [80, 60, 200] : 40); contar(); },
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
    const enSala = s.movil === 'sala';
    return [
      barra(),
      ...cuerpoResultado(s.ganador, s.partida.nombres.map((n) => marcador[n] ?? 0)),
      pie(boton('Siguiente ronda', siguienteRonda),
        s.movil === 'varios' && h('p', {}, `Decid a todos que pasen a la ronda ${s.ronda + 1}.`),
        boton(enSala ? 'Volver a la sala' : 'Cambiar jugadores o ajustes', () => (enSala ? ir({ fase: 'sala' }) : salir()), 'button.boton.dos'),
        boton('Poner los puntos a cero', () => { if (confirm('¿Borrar los puntos de todos?')) { marcador = {}; escribir('marcador', marcador); ir({}); } }, 'button.enlace')),
    ];
  },
};

function cuerpoResultado(ganador, puntos) {
  const malos = reparto.impostores.map((k) => s.partida.nombres[k]);
  const orden = s.partida.nombres.map((n, k) => [n, puntos[k] ?? 0]).sort((a, b) => b[1] - a[1]);
  return [
    h('h1.titulo', {}, ganador === 'impostores' ? (malos.length > 1 ? 'Ganan los impostores' : 'Gana el impostor') : 'Ganan los inocentes'),
    h('p', {}, `${malos.length > 1 ? 'Los impostores eran' : 'El impostor era'} ${lista(malos)}.`),
    h('div', { style: 'margin:1rem 0 1.5rem' }, solucion()),
    h('h2', {}, 'Puntos'),
    h('ol.marcador', { style: 'margin-top:.5rem' }, orden.map(([n, p]) => h('li', {}, n, h('b', {}, String(p))))),
  ];
}

// El anfitrión también puede volver a mirar su ficha. No cambia la fase: la
// partida sigue igual para los demás y al volver se está donde se estaba.
function repasar(que) { repaso = que; pintar(); }

function botonRepaso(clase = 'button.enlace') {
  if (s.movil === 'uno') return null;
  const mios = aqui();
  if (!mios.length) return null;
  return boton(mios.length > 1 ? 'Repasar una ficha' : 'Repasar mi ficha', () => repasar(mios.length > 1 ? 'elegir' : mios[0]), clase);
}

function pantallaRepaso() {
  const { nombres } = s.partida;
  const volver = pie(boton('Volver a la partida', () => repasar(null)));
  if (repaso === 'elegir') {
    return [barra(), h('h1.titulo', {}, '¿Quién quiere repasar?'), h('p', {}, 'Toca tu nombre y mira solo tu ficha.'),
      h('ul.mesa.sospechosos', {}, aqui().map((k) => h('li', {}, h('button.carta', { type: 'button', onclick: () => repasar(k) }, h('span', {}, nombres[k]))))), volver];
  }
  return [barra(),
    h('div.reparto', {}, naipe({ nombre: nombres[repaso], contenido: () => contenidoFicha(repaso), alVer() {}, sinVer: false })),
    h('p.instruccion', {}, 'Levántala sin que nadie la vea; al soltarla se tapa.'), volver];
}

function solucion() {
  return h('div.solucion', {}, h('p', {}, 'La palabra era'), h('p.palabra', { style: rotulo(reparto.palabra, 12) }, reparto.palabra),
    h('p', {}, reparto.categoria), h('p', {}, 'Pista: ', h('b', {}, reparto.pista)));
}

function siguienteRonda() {
  if (s.movil === 'sala' && s.jugadores.length < motor.MIN_JUGADORES) ir({ fase: 'sala' });
  else abrirRonda(s.ronda + 1);
}

function terminar(ganador) {
  marcador = motor.puntuar(marcador, s.partida, reparto, ganador);
  escribir('marcador', marcador);
  ir({ ganador, fase: 'resultado' });
}

// ------------------------------------------------------------------ arranque
function mostrarError(error) {
  const version = error === 'version';
  app.replaceChildren(h('div.centro', {}, h('h1', {}, version ? 'Hay una versión nueva' : 'Este enlace no funciona'),
    h('p', {}, version
      ? 'Tu móvil y el que creó la partida tienen listas de palabras distintas. Recargad los dos la página y volved a entrar.'
      : 'Puede que se haya cortado al copiarlo. Pide que te lo manden otra vez.')),
  h('div.pie', {}, version && boton('Recargar', () => location.reload()), boton('Crear mi propia partida', salir, 'button.boton.dos')));
}

function entrarPorEnlace() {
  const codigo = location.hash.slice(1);
  if (!codigo) return false;
  const enSala = codigo.match(/^sala=(\d{6})$/);
  if (enSala) {
    if (s?.movil === 'sala' && s.codigo === enSala[1]) return false;
    s = { movil: 'sala', lleva: false };
    ir({ codigo: enSala[1], fase: 'invitado', nombre: null, est: null, huella: motor.HUELLA });
    return true;
  }
  const { partida, error } = motor.descodificar(codigo);
  if (error) { s = null; atenderSala(); mostrarError(error); return true; }
  if (s?.partida?.semilla === partida.semilla) return false;
  s = { partida, movil: 'varios', lleva: false, yo: null };
  abrirRonda(1, 'quien');
  return true;
}

function arrancar() {
  // Una partida guardada con otra lista de palabras ya no cuadra: se descarta.
  if (s && s.partida && s.huella !== motor.HUELLA) s = null;
  try { if (!entrarPorEnlace()) pintar(); } catch { salir(); }
}

function reengancharse() {
  if (document.hidden || !s) return;
  sala?.despertar();
  latir();
  if (s.movil === 'sala' || s.fase === 'debate') sujetarPantalla();
}
document.addEventListener('visibilitychange', reengancharse);
addEventListener('online', reengancharse);
addEventListener('hashchange', entrarPorEnlace);
arrancar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
