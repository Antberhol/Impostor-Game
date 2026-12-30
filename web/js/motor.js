// Reglas del juego. Aquí no se toca la pantalla: todo son funciones puras.
//
// La idea central: una partida es un objeto pequeño (jugadores, opciones y una
// semilla). A partir de él, cualquier móvil calcula el mismo reparto para la
// ronda que sea, así que no hace falta servidor. Ver docs/adr/0002.

import { CATEGORIAS } from './palabras.js';

export const MIN_JUGADORES = 3;
export const MAX_JUGADORES = 20;
export const MAX_NOMBRE = 14;

export const DIFICULTADES = [
  { nombre: 'Fácil', explica: 'El impostor ve la categoría y una pista.' },
  { nombre: 'Normal', explica: 'El impostor ve solo una pista relacionada con la palabra.' },
  { nombre: 'Difícil', explica: 'El impostor ve solo la categoría, sin pista.' },
  { nombre: 'A ciegas', explica: 'El impostor no ve nada. Le toca improvisar.' },
];

export const normalizar = (t) =>
  t.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC').toLowerCase().trim();

export const maxImpostores = (jugadores) => Math.max(1, Math.floor((jugadores - 1) / 2));

// ------------------------------------------------------------------- azar
function resumir(texto) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

// Generador mulberry32: misma semilla, misma secuencia en todos los móviles.
function azar(clave) {
  let a = resumir(clave);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function barajar(lista, tirar) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(tirar() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

// ---------------------------------------------------------------- partida
// Cambia en cuanto cambia una palabra: detecta móviles con listas distintas.
export const HUELLA = resumir(JSON.stringify(CATEGORIAS)).toString(36);

export function mazo(categorias, semilla, vuelta = 0) {
  const todas = categorias.flatMap((c) =>
    CATEGORIAS[c].palabras.map((p) => ({ ...p, categoria: CATEGORIAS[c].nombre })));
  const vistas = new Set();
  return barajar(todas, azar(`${semilla}/mazo/${vuelta}`)).filter(({ palabra }) => {
    const clave = normalizar(palabra);
    return !vistas.has(clave) && vistas.add(clave);
  });
}

export function contarPalabras(categorias) {
  return new Set(categorias.flatMap((c) => CATEGORIAS[c].palabras.map((p) => normalizar(p.palabra)))).size;
}

export function crearPartida({ nombres, impostores, dificultad, seConocen, categorias }, usadas = new Set(), tirar = Math.random) {
  const cats = [...categorias].sort((a, b) => a - b);
  // Prueba varias semillas y se queda con la que menos palabras ya vistas saca pronto.
  let mejor = null;
  for (let i = 0; i < 60; i++) {
    const semilla = Math.floor(tirar() * 0xffffffff).toString(36);
    const repes = mazo(cats, semilla).slice(0, 15)
      .reduce((n, p, k) => n + (usadas.has(normalizar(p.palabra)) ? 15 - k : 0), 0);
    if (!mejor || repes < mejor.repes) mejor = { semilla, repes };
    if (!repes) break;
  }
  return {
    semilla: mejor.semilla,
    nombres: [...nombres],
    impostores: Math.min(Math.max(1, impostores), maxImpostores(nombres.length)),
    dificultad,
    seConocen: Boolean(seConocen),
    categorias: cats,
  };
}

export function repartir(partida, ronda) {
  const { semilla, nombres, impostores, categorias } = partida;
  let vuelta = 0;
  let i = ronda - 1;
  const largo = mazo(categorias, semilla).length;
  while (i >= largo) { i -= largo; vuelta++; }
  const carta = mazo(categorias, semilla, vuelta)[i];
  const tirar = azar(`${semilla}/ronda/${ronda}`);
  const indices = nombres.map((_, k) => k);
  return {
    ...carta,
    impostores: barajar(indices, tirar).slice(0, impostores).sort((a, b) => a - b),
    // Sale entre todos, impostores incluidos: excluirlos sería una pista.
    empieza: Math.floor(tirar() * nombres.length),
  };
}

// Lo que ve cada jugador en su ficha.
export function ficha(partida, reparto, jugador) {
  if (!reparto.impostores.includes(jugador)) {
    return { impostor: false, palabra: reparto.palabra, categoria: reparto.categoria };
  }
  const d = partida.dificultad;
  return {
    impostor: true,
    pista: d <= 1 ? reparto.pista : null,
    categoria: d === 0 || d === 2 ? reparto.categoria : null,
    companeros: partida.seConocen
      ? reparto.impostores.filter((k) => k !== jugador).map((k) => partida.nombres[k])
      : [],
  };
}

// --------------------------------------------------------------- votación
export function estadoRonda(partida, reparto, eliminados) {
  const vivos = partida.nombres.map((_, k) => k).filter((k) => !eliminados.includes(k));
  const malos = vivos.filter((k) => reparto.impostores.includes(k)).length;
  if (malos === 0) return 'cazados';
  if (malos >= vivos.length - malos) return 'impostores';
  return 'sigue';
}

// Un punto a cada inocente si ganan; dos a cada impostor si ganan ellos.
export function puntuar(marcador, partida, reparto, ganador) {
  const nuevo = { ...marcador };
  partida.nombres.forEach((nombre, k) => {
    const malo = reparto.impostores.includes(k);
    const puntos = ganador === 'impostores' ? (malo ? 2 : 0) : (malo ? 0 : 1);
    nuevo[nombre] = (nuevo[nombre] ?? 0) + puntos;
  });
  return nuevo;
}

// ----------------------------------------------------------------- enlace
export function codificar(p) {
  const mascara = p.categorias.reduce((m, c) => m | (1n << BigInt(c)), 0n).toString(36);
  const datos = [HUELLA, p.semilla, p.impostores, p.dificultad, p.seConocen ? 1 : 0, mascara, ...p.nombres];
  const bytes = new TextEncoder().encode(JSON.stringify(datos));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Devuelve { partida } o { error: 'roto' | 'version' }. El enlace viene de
// fuera, así que se comprueba todo antes de usarlo.
export function descodificar(codigo) {
  try {
    const bin = atob(codigo.replace(/-/g, '+').replace(/_/g, '/'));
    const datos = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (!Array.isArray(datos)) return { error: 'roto' };
    const [huella, semilla, impostores, dificultad, seConocen, mascara, ...nombres] = datos;
    if (typeof huella !== 'string') return { error: 'roto' };
    if (huella !== HUELLA) return { error: 'version' };
    const categorias = CATEGORIAS.map((_, k) => k)
      .filter((k) => (BigInt([...mascara].reduce((m, c) => m * 36n + BigInt(parseInt(c, 36)), 0n)) >> BigInt(k)) & 1n);
    const bien =
      typeof semilla === 'string' && /^[a-z0-9]{1,8}$/.test(semilla) &&
      Number.isInteger(dificultad) && DIFICULTADES[dificultad] &&
      nombres.length >= MIN_JUGADORES && nombres.length <= MAX_JUGADORES &&
      nombres.every((n) => typeof n === 'string' && n && n.length <= MAX_NOMBRE) &&
      new Set(nombres.map(normalizar)).size === nombres.length &&
      Number.isInteger(impostores) && impostores >= 1 && impostores <= maxImpostores(nombres.length) &&
      categorias.length > 0;
    if (!bien) return { error: 'roto' };
    return { partida: { semilla, nombres, impostores, dificultad, seConocen: seConocen === 1, categorias } };
  } catch {
    return { error: 'roto' };
  }
}
