/*
 * Precalcula los mapas diarios y los guarda en src/mapas.js.
 *
 * Uso:  node herramientas/generar-mapas.js 2026-12-26 2027-12-31 [procesos]
 *
 * Los mapas salen siempre iguales para la misma fecha (el azar parte de la fecha),
 * así que se puede volver a ejecutar para ampliar el rango sin cambiar los días ya publicados.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const D = require('../src/motor.js');

if (!isMainThread) {
  for (const fecha of workerData.fechas) {
    const mapas = [];
    for (let i = 0; i < 10; i++) mapas.push(D.codificar(D.mapaDelDia(fecha, i).celdas));
    parentPort.postMessage({ fecha, mapas });
  }
  return;
}

const [desde, hasta, procesosTxt] = process.argv.slice(2);
if (!desde || !hasta) {
  console.error('Uso: node herramientas/generar-mapas.js AAAA-MM-DD AAAA-MM-DD [procesos]');
  process.exit(1);
}
const procesos = Number(procesosTxt) || 4;

const fechas = [];
for (let d = new Date(desde + 'T12:00:00'); D.hoy(d) <= hasta; d.setDate(d.getDate() + 1)) fechas.push(D.hoy(d));

const salida = path.join(__dirname, '..', 'src', 'mapas.js');
let existentes = {};
if (fs.existsSync(salida)) {
  const txt = fs.readFileSync(salida, 'utf8');
  existentes = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
}
const pendientes = fechas.filter(f => !existentes[f]);
console.log(`${fechas.length} días en el rango, ${pendientes.length} por generar, ${procesos} procesos`);

const inicio = Date.now();
let hechos = 0, vivos = 0;
const resultado = Object.assign({}, existentes);

function guardar() {
  const ordenado = {};
  Object.keys(resultado).sort().forEach(k => { ordenado[k] = resultado[k]; });
  const cuerpo = Object.keys(ordenado).map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(ordenado[k])}`).join(',\n');
  fs.writeFileSync(salida,
    '/* Generado con herramientas/generar-mapas.js. No editar a mano. */\n' +
    'window.DOCENA_MAPAS = {\n' + cuerpo + '\n};\n');
}

for (let p = 0; p < procesos; p++) {
  const parte = pendientes.filter((_, i) => i % procesos === p);
  if (!parte.length) continue;
  vivos++;
  const w = new Worker(__filename, { workerData: { fechas: parte } });
  w.on('message', ({ fecha, mapas }) => {
    resultado[fecha] = mapas;
    hechos++;
    if (hechos % 10 === 0 || hechos === pendientes.length) {
      const seg = Math.round((Date.now() - inicio) / 1000);
      console.log(`${hechos}/${pendientes.length} días · ${seg} s`);
      guardar();
    }
  });
  w.on('error', e => { console.error(e); process.exitCode = 1; });
  w.on('exit', () => { if (--vivos === 0) { guardar(); console.log('Listo:', salida); } });
}
if (!vivos) { guardar(); console.log('Nada que generar.'); }
