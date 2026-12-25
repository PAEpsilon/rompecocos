// Pruebas del motor de Docena.  Ejecutar con:  node --test test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const D = require('../src/motor.js');
const X2 = -2, X3 = -3;

test('dos números se suman', () => {
  assert.equal(D.combinar(5, 7), 12);
  assert.equal(D.combinar(1, 2), 3);
});

test('un número y un multiplicador se multiplican, en cualquier orden', () => {
  assert.equal(D.combinar(6, X2), 12);
  assert.equal(D.combinar(X3, 4), 12);
  assert.equal(D.combinar(X2, 3), 6);
});

test('nada puede pasar de 12', () => {
  assert.equal(D.combinar(7, 6), 0);
  assert.equal(D.combinar(7, X2), 0);
  assert.equal(D.combinar(5, X3), 0);
  assert.equal(D.combinar(12, 1), 0, 'un 12 ya está cerrado');
  assert.equal(D.combinar(12, X2), 0);
});

test('dos multiplicadores no se pueden juntar, ni con una casilla vacía', () => {
  assert.equal(D.combinar(X2, X3), 0);
  assert.equal(D.combinar(X2, X2), 0);
  assert.equal(D.combinar(5, 0), 0);
  assert.equal(D.combinar(0, 5), 0);
});

test('vecinas: solo arriba, abajo, izquierda y derecha', () => {
  // 3 x 3:  0 1 2 / 3 4 5 / 6 7 8
  assert.ok(D.esVecina(3, 4, 1));
  assert.ok(D.esVecina(3, 4, 5));
  assert.ok(!D.esVecina(3, 4, 0), 'la diagonal no vale');
  assert.ok(!D.esVecina(3, 2, 3), 'no se salta de una fila a la siguiente');
});

test('al juntar, la ficha de origen desaparece y el resultado queda en el destino', () => {
  const n = D.aplicar([5, 7, 0], 0, 1);
  assert.deepEqual(n, [0, 12, 0]);
  assert.equal(D.aplicar([7, 7, 0], 0, 1), null);
});

test('las casillas vacías cortan el paso', () => {
  // 3 x 1:  4 . 8  -> no hay jugadas
  assert.deepEqual(D.movimientos(3, 1, [4, 0, 8]), []);
  assert.equal(D.estado(3, 1, [4, 0, 8]), 'atascado');
});

test('se gana cuando todas las fichas valen 12, sin multiplicadores sueltos', () => {
  assert.ok(D.ganado([12, 0, 12]));
  assert.ok(!D.ganado([12, X2, 0]));
  assert.ok(!D.ganado([12, 11, 0]));
  assert.ok(!D.ganado([0, 0, 0]));
});

test('poda: un grupo aislado sin multiplicadores debe sumar múltiplo de 12', () => {
  assert.ok(D.viable(3, 1, [4, 4, 4]));
  assert.ok(!D.viable(3, 1, [4, 4, 0]));
  assert.ok(D.viable(3, 1, [3, 3, X2]));
  assert.ok(!D.viable(3, 1, [X2, 0, 12]), 'un multiplicador solo no se puede usar');
});

test('el solucionador encuentra solución y mide trampas', () => {
  // 4 x 1:  6 6 6 6  -> hay que juntar por parejas; juntar el 2.º con el 3.º es trampa
  const a = D.analizar(4, 1, [6, 6, 6, 6]);
  assert.ok(a.resoluble);
  assert.equal(a.solucion.length, 2);
  assert.ok(a.trampas > 0, 'hay jugadas que dejan sin salida');
  const b = D.analizar(3, 1, [6, 0, 7]);
  assert.ok(!b.resoluble);
});

test('partir reparte el 12 en el número de fichas pedido', () => {
  const r = D.azar(42);
  for (let i = 0; i < 200; i++) {
    const tam = r.entero(3, 5), mult = r.entero(0, Math.min(2, tam - 2));
    const h = D.partir(r, tam, mult);
    if (!h) continue;
    assert.equal(h.length, tam);
    assert.equal(h.filter(x => x < 0).length, mult);
    assert.ok(h.every(x => x !== 0 && x <= 12));
  }
});

test('la misma fecha genera siempre los mismos mapas', () => {
  const a = D.mapaDelDia('2027-01-15', 0), b = D.mapaDelDia('2027-01-15', 0);
  assert.deepEqual(a.celdas, b.celdas);
  const c = D.mapaDelDia('2027-01-16', 0);
  assert.notDeepEqual(a.celdas, c.celdas);
});

test('los 10 mapas de un día: niveles, movimientos, multiplicadores y solución', () => {
  const fecha = '2027-02-01';
  for (let i = 0; i < 10; i++) {
    const m = D.mapaDelDia(fecha, i), nv = D.NIVELES[m.nivel];
    assert.equal(m.nivel, i < 4 ? 'facil' : i < 7 ? 'medio' : 'dificil');
    assert.ok(m.analisis.resoluble, `mapa ${i + 1} resoluble`);
    assert.ok(m.movimientos >= nv.movs[0] && m.movimientos <= nv.movs[1], `mapa ${i + 1}: ${m.movimientos} movimientos`);
    const mult = m.celdas.filter(x => x < 0).length;
    if (m.nivel === 'facil') assert.equal(mult, 0);
    else assert.ok(mult >= nv.mult[0] && mult <= nv.mult[1], `mapa ${i + 1}: ${mult} multiplicadores`);
    assert.ok(!m.celdas.includes(12), 'ningún 12 regalado');
    // jugar la solución lleva a ganar
    let c = m.celdas;
    for (const [a, b] of m.analisis.solucion) c = D.aplicar(c, a, b);
    assert.ok(D.ganado(c));
  }
});

test('codificar y decodificar no pierden nada', () => {
  const c = [0, 1, 9, 10, 11, 12, X2, X3];
  assert.equal(D.codificar(c), '.19abcxy');
  assert.deepEqual(D.decodificar(D.codificar(c)), c);
});

test('los mapas precalculados coinciden con el generador', () => {
  const txt = fs.readFileSync(new URL('../src/mapas.js', import.meta.url), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(txt, ctx);
  const mapas = ctx.window.DOCENA_MAPAS;
  const fecha = Object.keys(mapas)[0];
  assert.equal(mapas[fecha].length, 10);
  for (const i of [0, 5, 9]) {
    assert.deepEqual(D.mapaParaJugar(fecha, i, mapas).celdas, D.mapaDelDia(fecha, i).celdas);
  }
});
