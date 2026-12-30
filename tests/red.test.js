import test from 'node:test';
import assert from 'node:assert/strict';
import { codigoNuevo, trocear } from '../web/js/red.js';

test('los códigos de sala tienen siempre 6 cifras', () => {
  for (let i = 0; i < 2000; i++) assert.match(codigoNuevo(), /^[1-9]\d{5}$/);
});

test('los paquetes de red se recomponen aunque lleguen a trozos', () => {
  const largo = Uint8Array.from([0x30, 200, 1, ...Array(200).fill(7)]);
  const todo = Uint8Array.from([0x20, 2, 0, 0, ...largo, 0xd0, 0]);
  for (let corte = 0; corte <= todo.length; corte++) {
    const salen = [];
    const apuntar = (tipo, cuerpo) => salen.push([tipo, cuerpo.length]);
    const resto = trocear(todo.slice(0, corte), apuntar);
    const final = trocear(Uint8Array.from([...resto, ...todo.slice(corte)]), apuntar);
    assert.deepEqual(salen, [[0x20, 2], [0x30, 200], [0xd0, 0]], `corte en ${corte}`);
    assert.equal(final.length, 0);
  }
});
