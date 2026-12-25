/* Prueba de la interfaz. Abrir test/ui.html en Chrome (o en headless con --dump-dom).
   Escribe el resultado en <pre id="resultado-pruebas">. */
(async function () {
  const D = window.Docena;
  const $ = (id) => document.getElementById(id);
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  const res = [];
  const ok = (cond, txt) => res.push((cond ? 'OK   ' : 'FALLO') + ' ' + txt);
  const visible = (id) => !$(id).hidden;

  function tocar(i) {
    const el = $('tablero').children[i];
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const o = { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true };
    el.dispatchEvent(new PointerEvent('pointerdown', o));
    el.dispatchEvent(new PointerEvent('pointerup', o));
  }
  function arrastrar(a, b) {
    const ea = $('tablero').children[a], eb = $('tablero').children[b];
    const ra = ea.getBoundingClientRect(), rb = eb.getBoundingClientRect();
    ea.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: ra.left + 5, clientY: ra.top + 5, pointerId: 2 }));
    eb.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: rb.left + rb.width / 2, clientY: rb.top + rb.height / 2, pointerId: 2 }));
  }
  const celdasDom = () => [...$('tablero').children].map((b) => {
    const t = b.textContent;
    return !t ? 0 : t[0] === '×' ? -Number(t.slice(1)) : Number(t);
  });
  const vidas = () => document.querySelectorAll('#vidas .vida:not(.perdida)').length;

  try {
    // 1. Pantalla inicial
    ok(visible('pantalla-intro'), 'empieza en la presentación del mapa 1');
    ok($('intro-titulo').textContent === 'Mapa 1 de 10', 'título: ' + $('intro-titulo').textContent);
    ok(document.querySelectorAll('.punto').length === 10, '10 puntos de progreso');
    ok(vidas() === 3, '3 vidas');

    // 2. Empezar
    $('empezar').click();
    ok(visible('pantalla-juego'), 'al pulsar Empezar aparece el tablero');
    const m1 = D.mapaParaJugar(D.hoy(), 0, window.DOCENA_MAPAS);
    ok($('tablero').children.length === m1.w * m1.h, 'el tablero tiene ' + m1.w * m1.h + ' casillas');
    ok(JSON.stringify(celdasDom()) === JSON.stringify(m1.celdas), 'el tablero muestra el mapa del día');
    ok(/^\d+ s$/.test($('reloj').textContent), 'reloj en marcha: ' + $('reloj').textContent);

    // 3. Jugada imposible: buscar dos vecinas que pasen de 12
    let probada = false;
    for (let a = 0; a < m1.celdas.length && !probada; a++) {
      for (const b of [a + 1, a + m1.w]) {
        if (b >= m1.celdas.length || !D.esVecina(m1.w, a, b)) continue;
        if (m1.celdas[a] > 0 && m1.celdas[b] > 0 && !D.combinar(m1.celdas[a], m1.celdas[b])) {
          tocar(a); tocar(b);
          ok($('pista').textContent.includes('12'), 'jugada que pasa de 12: avisa ("' + $('pista').textContent + '")');
          ok(JSON.stringify(celdasDom()) === JSON.stringify(m1.celdas), 'y no cambia el tablero');
          tocar(a); // deseleccionar si quedó elegida
          probada = true;
          break;
        }
      }
    }
    if (!probada) res.push('---   (mapa sin pareja que pase de 12, prueba omitida)');
    document.querySelectorAll('.elegida').length && tocar(Number(document.querySelector('.elegida').dataset.i));

    // 4. Seleccionar marca destinos
    const sol = D.analizar(m1.w, m1.h, m1.celdas).solucion;
    tocar(sol[0][0]);
    ok(document.querySelector('.elegida') && Number(document.querySelector('.elegida').dataset.i) === sol[0][0], 'tocar una ficha la selecciona');
    ok($('tablero').children[sol[0][1]].classList.contains('destino'), 'la vecina válida queda marcada');

    // 5. Resolver el mapa: primera jugada tocando, la segunda arrastrando, el resto tocando
    tocar(sol[0][1]);
    for (let k = 1; k < sol.length; k++) {
      if (k === 1) arrastrar(sol[k][0], sol[k][1]);
      else { tocar(sol[k][0]); tocar(sol[k][1]); }
    }
    ok(D.ganado(celdasDom()), 'tras la solución todas las fichas valen 12');
    await esperar(700);
    ok(visible('pantalla-intro'), 'mapa superado: vuelve a la presentación');
    ok($('intro-aviso').textContent === '¡Mapa superado!', 'aviso de mapa superado');
    ok($('intro-titulo').textContent === 'Mapa 2 de 10', 'siguiente: mapa 2');
    ok(document.querySelectorAll('.punto.hecho').length === 1, 'un punto de progreso completado');
    const guardado = JSON.parse(localStorage.getItem('docena-v1'));
    ok(guardado.indice === 1 && guardado.vidas === 3, 'progreso guardado en localStorage');

    // 6. Rendirse cuesta una vida
    $('empezar').click();
    window.confirm = () => true;
    $('rendirse').click();
    ok(visible('pantalla-fallo'), 'rendirse muestra la pantalla de vida perdida');
    ok($('fallo-titulo').textContent === 'Te has rendido', 'título: ' + $('fallo-titulo').textContent);
    ok(vidas() === 2, 'quedan 2 vidas');

    // 7. Repetir y quedarse sin tiempo
    $('reintentar').click();
    ok(visible('pantalla-juego'), 'repetir vuelve al tablero');
    const m2 = D.mapaParaJugar(D.hoy(), 1, window.DOCENA_MAPAS);
    ok(JSON.stringify(celdasDom()) === JSON.stringify(m2.celdas), 'el mapa 2 empieza de cero');
    const ahora = Date.now;
    Date.now = () => ahora() + 999999;
    await esperar(300);
    Date.now = ahora;
    ok(visible('pantalla-fallo'), 'al acabarse el tiempo se pierde una vida');
    ok($('fallo-titulo').textContent === 'Se acabó el tiempo', 'título: ' + $('fallo-titulo').textContent);
    ok(vidas() === 1, 'queda 1 vida');
    ok($('fallo-detalle').textContent.includes('queda 1 vida'), 'texto en singular');

    // 8. Atascarse: buscar una jugada que deje el mapa sin salida
    $('reintentar').click();
    let atasco = null;
    (function buscar(c, camino) {
      if (atasco || camino.length > 8) return;
      for (const [a, b] of D.movimientos(m2.w, m2.h, c)) {
        const n = D.aplicar(c, a, b), nuevo = camino.concat([[a, b]]);
        if (D.estado(m2.w, m2.h, n) === 'atascado') { atasco = nuevo; return; }
        buscar(n, nuevo);
        if (atasco) return;
      }
    })(m2.celdas, []);
    if (atasco) {
      for (const [a, b] of atasco) { tocar(a); tocar(b); }
      await esperar(700);
      ok(visible('pantalla-fin'), 'sin salida con la última vida: fin del día');
      ok($('fin-resultado').textContent === '1/10', 'resultado: ' + $('fin-resultado').textContent);
      ok(vidas() === 0, '0 vidas');
      ok(document.querySelector('.punto.fallado') !== null, 'el mapa del fallo queda marcado');
      $('compartir').click();
      await esperar(1800);
      const txt = $('copiado').textContent;
      ok(txt.length > 0, 'compartir responde: ' + txt.replace(/\n/g, ' | '));
      ok(/\d+ h \d{2} min/.test($('cuenta-atras').textContent), 'cuenta atrás: ' + $('cuenta-atras').textContent);
    } else {
      res.push('FALLO no se encontró una secuencia que atasque el mapa 2');
    }
  } catch (e) {
    res.push('FALLO excepción: ' + e.message + '\n' + e.stack);
  }

  const fallos = res.filter((r) => r.startsWith('FALLO')).length;
  const pre = document.createElement('pre');
  pre.id = 'resultado-pruebas';
  pre.textContent = res.join('\n') + `\n\n${res.length - fallos} OK, ${fallos} fallos`;
  document.body.appendChild(pre);
})();
