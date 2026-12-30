import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CATEGORIAS } from '../web/js/palabras.js';
import * as m from '../web/js/motor.js';

const nombres = (n) => Array.from({ length: n }, (_, i) => `Jugador ${i + 1}`);
const partida = (extra = {}) => m.crearPartida({
  nombres: nombres(6), impostores: 1, dificultad: 1, seConocen: false, categorias: [0, 1, 2], ...extra,
});

test('normalizar quita tildes pero respeta la ñ', () => {
  assert.equal(m.normalizar(' Jamón '), 'jamon');
  assert.notEqual(m.normalizar('Peña'), m.normalizar('pena'));
});

test('siempre empieza habiendo más inocentes que impostores', () => {
  for (let n = 3; n <= 20; n++) {
    const i = m.maxImpostores(n);
    assert.ok(i >= 1 && i < n - i, `${n} jugadores, ${i} impostores`);
  }
});

test('crearPartida recorta los impostores que no caben', () => {
  assert.equal(partida({ nombres: nombres(4), impostores: 9 }).impostores, 1);
});

test('todos los móviles calculan el mismo reparto desde el enlace', () => {
  const p = partida({ nombres: ['Íñigo', 'Begoña', 'Zoë 🎉', 'Ana'], seConocen: true, categorias: [0, 5, CATEGORIAS.length - 1] });
  const { partida: q } = m.descodificar(m.codificar(p));
  assert.deepEqual(q, p);
  for (let r = 1; r <= 50; r++) assert.deepEqual(m.repartir(q, r), m.repartir(p, r));
});

test('no se repite palabra hasta gastar el mazo, y después sigue', () => {
  const p = partida({ categorias: [0, 1] });
  const total = m.contarPalabras([0, 1]);
  const vistas = new Set();
  for (let r = 1; r <= total; r++) vistas.add(m.normalizar(m.repartir(p, r).palabra));
  assert.equal(vistas.size, total);
  assert.ok(m.repartir(p, total + 1).palabra);
});

test('una palabra que está en varias categorías sale una sola vez en el mazo', () => {
  const todas = CATEGORIAS.map((_, k) => k);
  const claves = m.mazo(todas, 'x').map((c) => m.normalizar(c.palabra));
  assert.equal(new Set(claves).size, claves.length);
});

test('a todos les toca ser impostor y empezar más o menos lo mismo', () => {
  const p = partida({ nombres: nombres(5), impostores: 2 });
  const malo = Array(5).fill(0), empieza = Array(5).fill(0);
  for (let r = 1; r <= 3000; r++) {
    const x = m.repartir(p, r);
    assert.equal(new Set(x.impostores).size, 2);
    x.impostores.forEach((k) => malo[k]++);
    empieza[x.empieza]++;
  }
  malo.forEach((v) => assert.ok(v > 1050 && v < 1350, String(malo)));
  empieza.forEach((v) => assert.ok(v > 480 && v < 720, String(empieza)));
});

test('la ficha enseña justo lo que toca en cada dificultad', () => {
  const r = { palabra: 'Uvas', pista: 'doce', categoria: 'Nochevieja', impostores: [0, 2], empieza: 1 };
  const p = partida();
  const ve = (dificultad) => { const f = m.ficha({ ...p, dificultad }, r, 0); return [f.pista, f.categoria]; };
  assert.deepEqual([0, 1, 2, 3].map(ve), [['doce', 'Nochevieja'], ['doce', null], [null, 'Nochevieja'], [null, null]]);
  for (const d of [0, 1, 2, 3]) assert.ok(!JSON.stringify(m.ficha({ ...p, dificultad: d }, r, 0)).includes('Uvas'));
  assert.equal(m.ficha(p, r, 1).palabra, 'Uvas');
  assert.deepEqual(m.ficha(p, r, 0).companeros, []);
  assert.deepEqual(m.ficha({ ...p, seConocen: true }, r, 0).companeros, [p.nombres[2]]);
});

test('la votación termina al cazar a todos o al igualarse', () => {
  const p = partida({ nombres: nombres(6), impostores: 2 });
  const r = { impostores: [0, 1] };
  assert.equal(m.estadoRonda(p, r, []), 'sigue');
  assert.equal(m.estadoRonda(p, r, [0]), 'sigue');
  assert.equal(m.estadoRonda(p, r, [0, 1]), 'cazados');
  assert.equal(m.estadoRonda(p, r, [2, 3]), 'impostores');
});

test('puntos: uno por inocente, dos por impostor, y se acumulan', () => {
  const p = partida({ nombres: ['A', 'B', 'C'] });
  const r = { impostores: [1] };
  const uno = m.puntuar({}, p, r, 'inocentes');
  assert.deepEqual(uno, { A: 1, B: 0, C: 1 });
  assert.deepEqual(m.puntuar(uno, p, r, 'impostores'), { A: 1, B: 2, C: 1 });
});

test('al crear otra partida esquiva las palabras ya vistas', () => {
  const todas = CATEGORIAS.map((_, k) => k);
  const usadas = new Set(m.mazo(todas, 'vieja').slice(0, 60).map((c) => m.normalizar(c.palabra)));
  const p = m.crearPartida({ nombres: nombres(4), impostores: 1, dificultad: 1, categorias: todas }, usadas);
  assert.equal(m.mazo(todas, p.semilla).slice(0, 15).filter((c) => usadas.has(m.normalizar(c.palabra))).length, 0);
});

test('un enlace manipulado o de otra versión se rechaza sin romper nada', () => {
  const cod = (d) => Buffer.from(JSON.stringify(d)).toString('base64url');
  const ok = [m.HUELLA, 'abc', 1, 1, 0, '7', 'A', 'B', 'C'];
  assert.ok(m.descodificar(cod(ok)).partida);
  assert.equal(m.descodificar(cod(['otra', ...ok.slice(1)])).error, 'version');
  const con = (i, v) => { const d = [...ok]; d[i] = v; return cod(d); };
  for (const malo of ['', '%%%', 'abc', cod(null), cod({}), cod([]), con(1, 5), con(2, 2), con(2, '1'), con(3, 9),
    con(5, '0'), con(5, null), con(5, '-!'), con(6, ''), con(6, 'B'), con(6, 'x'.repeat(40)), con(6, 3), cod(ok.slice(0, 8))]) {
    assert.equal(m.descodificar(malo).error, 'roto', malo);
  }
});

test('todo lo que el juego guarda para jugar sin cobertura existe', () => {
  const sw = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8');
  const rutas = [...sw.matchAll(/'\.\/([^']+)'/g)].map((x) => x[1]);
  assert.ok(rutas.length > 5);
  for (const r of rutas) assert.ok(existsSync(new URL(`../web/${r}`, import.meta.url)), r);
});
