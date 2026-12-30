import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIAS, MODOS } from '../web/js/palabras.js';
import { normalizar } from '../web/js/motor.js';

test('las categorías están bien formadas y no se repiten', () => {
  const nombres = CATEGORIAS.map((c) => normalizar(c.nombre));
  assert.equal(new Set(nombres).size, nombres.length);
  for (const c of CATEGORIAS) {
    assert.ok(MODOS.includes(c.modo), `${c.nombre}: modo desconocido "${c.modo}"`);
    assert.ok(c.emoji, `${c.nombre}: falta el emoji`);
    assert.ok(c.palabras.length >= 15, `${c.nombre}: solo tiene ${c.palabras.length} palabras`);
  }
});

test('cada palabra tiene una pista que no la delata', () => {
  const fallos = [];
  for (const c of CATEGORIAS) {
    const vistas = new Set();
    for (const { palabra, pista } of c.palabras) {
      if (!palabra || !pista) { fallos.push(`${c.nombre}: línea incompleta "${palabra}"`); continue; }
      const p = normalizar(palabra);
      if (vistas.has(p)) fallos.push(`${c.nombre}: "${palabra}" repetida`);
      vistas.add(p);
      const trozos = p.split(/[^a-z0-9ñ]+/).filter((t) => t.length > 3);
      const enPista = normalizar(pista).split(/[^a-z0-9ñ]+/).filter((t) => t.length > 3);
      if (trozos.some((t) => enPista.some((q) => q.startsWith(t.slice(0, 5)) && t.startsWith(q.slice(0, 5))))) {
        fallos.push(`${c.nombre}: la pista de "${palabra}" la delata ("${pista}")`);
      }
    }
  }
  assert.deepEqual(fallos, []);
});
