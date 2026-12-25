/* Docena · interfaz del juego */
(function () {
  'use strict';

  const D = window.Docena;
  const MAPAS = window.DOCENA_MAPAS || {};
  const CLAVE = 'docena-v1';
  const TOTAL = D.ORDEN.length;
  const $ = (id) => document.getElementById(id);

  // Modo admin (solo en local): index.html?admin  ·  index.html?admin&fecha=2027-01-15
  const params = new URLSearchParams(location.search);
  const admin = params.has('admin') && !location.protocol.startsWith('http');
  const fechaParam = params.get('fecha');
  const fecha = admin && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam || '') ? fechaParam : D.hoy();
  /* Analítica anónima (GoatCounter): solo el nombre de la acción, sin datos personales.
     En local (file://) no se envía nada. */
  function contar(accion) {
    if (!location.protocol.startsWith('http')) return;
    try {
      if (window.goatcounter && window.goatcounter.count) {
        window.goatcounter.count({ path: 'docena/' + accion, title: accion, event: true });
      }
    } catch (e) { /* la analítica nunca debe romper el juego */ }
  }

  const cacheMapas = {};
  const mapa = (i) => cacheMapas[i] || (cacheMapas[i] = D.mapaParaJugar(fecha, i, MAPAS));

  /* ---------- Estado guardado del día ---------- */
  // { fecha, indice, vidas, fallos: [índices], celdas, limite, terminado, inicio, fin, ultimo }
  let st = cargar();
  let seleccion = null;
  let foco = null;
  let temporizador = null;

  function nuevoDia() {
    return { fecha, indice: 0, vidas: D.VIDAS, fallos: [], celdas: null, limite: null, terminado: false, inicio: null, fin: null, ultimo: null };
  }
  function cargar() {
    try {
      const s = JSON.parse(localStorage.getItem(CLAVE));
      if (s && s.fecha === fecha) return s;
    } catch (e) { /* datos corruptos: se empieza de cero */ }
    return nuevoDia();
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(st)); } catch (e) { /* modo privado */ }
  }

  /* ---------- Pantallas ---------- */
  const PANTALLAS = ['pantalla-intro', 'pantalla-juego', 'pantalla-fallo', 'pantalla-fin'];
  function mostrar(id) {
    PANTALLAS.forEach((p) => { $(p).hidden = p !== id; });
  }

  // Cada vida es un coco; al perderla se queda solo la silueta.
  const vida = '<svg class="vida" viewBox="0 0 24 24" aria-hidden="true"><circle class="bola" cx="12" cy="12" r="10"/><g class="cara"><ellipse cx="8.4" cy="11" rx="1.6" ry="2"/><ellipse cx="15.6" cy="11" rx="1.6" ry="2"/><circle cx="12" cy="16" r="1.5"/></g></svg>';

  function pintarCabecera(vidaPerdida) {
    const v = $('vidas');
    v.innerHTML = '';
    for (let i = 0; i < D.VIDAS; i++) {
      v.insertAdjacentHTML('beforeend', vida);
      const svg = v.lastElementChild;
      if (i >= st.vidas) svg.classList.add('perdida');
      if (vidaPerdida && i === st.vidas) svg.classList.add('cae');
    }
    v.setAttribute('aria-label', `${st.vidas} de ${D.VIDAS} vidas`);

    const p = $('progreso');
    p.innerHTML = '';
    for (let i = 0; i < TOTAL; i++) {
      const d = document.createElement('span');
      d.className = 'punto';
      d.dataset.nivel = D.ORDEN[i];
      if (i < st.indice) d.classList.add('hecho');
      else if (i === st.indice && !st.terminado) d.classList.add('actual');
      else if (i === st.indice && st.terminado && st.vidas === 0) d.classList.add('fallado');
      p.appendChild(d);
    }
    document.body.dataset.nivel = D.ORDEN[Math.min(st.indice, TOTAL - 1)];
    const tema = document.querySelector('meta[name="theme-color"]');
    if (tema) tema.content = getComputedStyle(document.body).getPropertyValue('--fondo').trim();
  }

  function pantallaIntro(aviso) {
    const m = mapa(st.indice);
    pintarCabecera();
    $('intro-aviso').textContent = aviso || '';
    $('intro-nivel').textContent = m.nombreNivel;
    $('intro-titulo').textContent = `Mapa ${st.indice + 1} de ${TOTAL}`;
    $('intro-detalle').textContent = `Tienes ${m.tiempo} segundos. El reloj empieza cuando pulses el botón.`;
    $('empezar').textContent = st.indice === 0 ? 'Empezar' : 'Siguiente mapa';
    $('coco-intro').dataset.golpes = aviso ? 3 : D.VIDAS - st.vidas;
    mostrar('pantalla-intro');
    if (aviso) window.Coco.astillas($('coco-intro'), 22);
    $('empezar').focus();
  }

  function empezarMapa() {
    const m = mapa(st.indice);
    st.celdas = m.celdas.slice();
    st.limite = Date.now() + m.tiempo * 1000;
    if (!st.inicio) { st.inicio = Date.now(); contar('empezar'); }
    guardar();
    seleccion = null;
    foco = primeraFicha();
    pantallaJuego();
  }

  function pantallaJuego() {
    const m = mapa(st.indice);
    pintarCabecera();
    $('juego-mapa').textContent = `Mapa ${st.indice + 1} · ${m.nombreNivel}`;
    mostrar('pantalla-juego');
    pintarTablero();
    arrancarReloj();
  }

  /* ---------- Reloj ---------- */
  function arrancarReloj() {
    pararReloj();
    tic();
    temporizador = setInterval(tic, 100);
  }
  function pararReloj() {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
  }
  function tic() {
    const total = mapa(st.indice).tiempo * 1000;
    const quedan = Math.max(0, st.limite - Date.now());
    const seg = Math.ceil(quedan / 1000);
    const r = $('reloj');
    r.textContent = `${seg} s`;
    r.classList.toggle('prisa', seg <= 10);
    $('tiempo-relleno').style.transform = `scaleX(${quedan / total})`;
    if (quedan <= 0) perderVida('tiempo');
  }

  /* ---------- Tablero ---------- */
  function primeraFicha() {
    return st.celdas.findIndex((v) => v && v !== D.OBJETIVO);
  }

  function destinos(a) {
    const m = mapa(st.indice);
    return D.movimientos(m.w, m.h, st.celdas).filter(([o]) => o === a).map(([, b]) => b);
  }

  function pintarTablero(animar) {
    const m = mapa(st.indice);
    const t = $('tablero');
    t.style.setProperty('--w', m.w);
    t.innerHTML = '';
    const validos = seleccion !== null ? destinos(seleccion) : [];
    st.celdas.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'celda';
      b.dataset.i = i;
      b.tabIndex = i === foco ? 0 : -1;
      const fila = Math.floor(i / m.w) + 1, col = (i % m.w) + 1;
      if (!v) {
        b.classList.add('vacia');
        b.setAttribute('aria-label', `vacía, fila ${fila}, columna ${col}`);
      } else {
        const txt = v < 0 ? `×${-v}` : String(v);
        b.textContent = txt;
        b.classList.add(v < 0 ? 'mult' : v === D.OBJETIVO ? 'doce' : 'num');
        b.setAttribute('aria-label', `${v < 0 ? 'por ' + -v : v}${v === D.OBJETIVO ? ', cerrada' : ''}, fila ${fila}, columna ${col}`);
      }
      if (i === seleccion) { b.classList.add('elegida'); b.setAttribute('aria-pressed', 'true'); }
      if (validos.includes(i)) b.classList.add('destino');
      if (animar && animar.i === i) b.classList.add(animar.clase);
      t.appendChild(b);
    });
    if (foco !== null && foco >= 0 && document.activeElement && document.activeElement.closest('#tablero')) {
      t.children[foco].focus();
    }
  }

  function pista(txt) { $('pista').textContent = txt; }

  function elegir(i) {
    const v = st.celdas[i];
    if (seleccion === null) {
      if (!v || v === D.OBJETIVO) return;
      seleccion = i;
      foco = i;
      pista(destinos(i).length ? 'Ahora toca una vecina marcada.' : 'Esta ficha no se puede juntar con ninguna vecina.');
      pintarTablero();
      return;
    }
    if (i === seleccion) { seleccion = null; pista(''); pintarTablero(); return; }
    const m = mapa(st.indice);
    if (D.esVecina(m.w, seleccion, i) && D.combinar(st.celdas[seleccion], v)) { mover(seleccion, i); return; }
    if (D.esVecina(m.w, seleccion, i) && v) {
      const r = st.celdas[seleccion] < 0 && v < 0 ? 'Dos multiplicadores no se pueden juntar.' : 'Así pasarías de 12.';
      pista(r);
      sacudir(i);
      return;
    }
    if (v && v !== D.OBJETIVO) { seleccion = null; elegir(i); return; }
    seleccion = null; pista(''); pintarTablero();
  }

  function sacudir(i) {
    const el = $('tablero').children[i];
    if (!el) return;
    el.classList.remove('no'); void el.offsetWidth; el.classList.add('no');
  }

  function mover(a, b) {
    const n = D.aplicar(st.celdas, a, b);
    if (!n) return;
    deslizar(a, b);
    st.celdas = n;
    seleccion = null;
    foco = b;
    guardar();
    pintarTablero({ i: b, clase: n[b] === D.OBJETIVO ? 'cerrada' : 'pop' });
    if (n[b] === D.OBJETIVO) window.Coco.astillas($('tablero').children[b], 9);
    vibrar(n[b] === D.OBJETIVO ? 25 : 10);
    const m = mapa(st.indice);
    const e = D.estado(m.w, m.h, n);
    if (e === 'ganado') { pararReloj(); setTimeout(mapaSuperado, 450); }
    else if (e === 'atascado') { pararReloj(); setTimeout(() => perderVida('atascado'), 500); }
    else pista('');
  }

  // Una copia de la ficha viaja hasta su destino; el tablero ya muestra el resultado.
  function deslizar(a, b) {
    const el = $('tablero').children[a], fin = $('tablero').children[b].getBoundingClientRect();
    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const copia = el.cloneNode(true);
    copia.classList.add('viajera');
    copia.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    copia.setAttribute('aria-hidden', 'true');
    copia.tabIndex = -1;
    document.body.appendChild(copia);
    copia.animate(
      [{ transform: 'none', opacity: 1 }, { transform: `translate(${fin.left - r.left}px, ${fin.top - r.top}px) scale(.7)`, opacity: .2 }],
      { duration: 130, easing: 'ease-in' }
    ).onfinish = () => copia.remove();
  }

  function vibrar(ms) { if (navigator.vibrate) navigator.vibrate(ms); }

  /* ---------- Resultado de cada mapa ---------- */
  function mapaSuperado() {
    contar('superado/' + (st.indice + 1));
    st.indice++;
    st.celdas = null;
    st.limite = null;
    st.ultimo = 'superado';
    if (st.indice >= TOTAL) { terminar(); return; }
    guardar();
    pantallaIntro('¡Mapa superado!');
  }

  function perderVida(motivo) {
    if ($('pantalla-juego').hidden) return;
    pararReloj();
    contar(`vida/${st.indice + 1}/${motivo}`);
    st.vidas--;
    st.fallos.push(st.indice);
    st.celdas = null;
    st.limite = null;
    vibrar([40, 60, 40]);
    if (st.vidas <= 0) { st.vidas = 0; terminar(true); return; }
    guardar();
    pintarCabecera(true);
    $('fallo-titulo').textContent = motivo === 'tiempo' ? 'Se acabó el tiempo' : motivo === 'rendirse' ? 'Te has rendido' : 'Sin salida';
    $('fallo-detalle').textContent = `${motivo === 'atascado' ? 'No queda ninguna jugada posible. ' : ''}Te ${st.vidas === 1 ? 'queda 1 vida' : `quedan ${st.vidas} vidas`}. El mapa vuelve a empezar con el reloj completo.`;
    $('coco-fallo').dataset.golpes = D.VIDAS - st.vidas;
    mostrar('pantalla-fallo');
    window.Coco.golpear($('coco-fallo'));
    $('reintentar').focus();
  }

  function terminar(sinVidas) {
    st.terminado = true;
    st.fin = Date.now();
    guardar();
    contar('fin/' + superados());
    pantallaFin(sinVidas);
  }

  /* ---------- Fin del día ---------- */
  function superados() { return st.vidas > 0 && st.indice >= TOTAL ? TOTAL : st.indice; }

  function fechaCorta() {
    const [a, m, d] = fecha.split('-');
    return `${d}/${m}/${a}`;
  }

  function pantallaFin(vidaPerdida) {
    pintarCabecera(vidaPerdida);
    const n = superados();
    $('fin-fecha').textContent = `Docena del ${fechaCorta()}`;
    $('fin-titulo').textContent = n === TOTAL ? (st.vidas === D.VIDAS ? '¡Perfecto!' : '¡Los 10!') : n >= 7 ? '¡Muy bien!' : n >= 4 ? 'Buen intento' : 'Mañana más';
    $('fin-resultado').textContent = `${n}/${TOTAL}`;
    const min = st.inicio && st.fin ? Math.round((st.fin - st.inicio) / 60000) : null;
    $('fin-detalle').textContent = n === TOTAL
      ? `Con ${st.vidas} de ${D.VIDAS} vidas${min !== null ? ` y en unos ${Math.max(1, min)} min` : ''}.`
      : `Te quedaste sin vidas en el mapa ${st.indice + 1} (${mapa(st.indice).nombreNivel.toLowerCase()}).`;
    $('copiado').textContent = '';
    $('coco-fin').dataset.golpes = n === TOTAL ? 3 : 2;
    mostrar('pantalla-fin');
    if (n === TOTAL) window.Coco.astillas($('coco-fin'), 30);
    cuentaAtras();
  }

  function textoCompartir() {
    const n = superados();
    let linea = '';
    for (let i = 0; i < TOTAL; i++) linea += i < n ? '🥥' : (i === st.indice && st.vidas === 0 ? '💥' : '⚪');
    return `Docena ${fechaCorta()}\n${n}/${TOTAL} · ${st.vidas}/${D.VIDAS} vidas\n${linea}`;
  }

  async function compartir() {
    contar('compartir');
    const texto = textoCompartir();
    const url = location.protocol.startsWith('http') ? location.href.split('#')[0] : '';
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text: texto, url: url || undefined });
        return;
      }
      if (!navigator.clipboard) throw new Error('sin portapapeles');
      const espera = new Promise((_, no) => setTimeout(() => no(new Error('sin respuesta')), 1500));
      await Promise.race([navigator.clipboard.writeText(url ? `${texto}\n${url}` : texto), espera]);
      $('copiado').textContent = 'Resultado copiado. Pégalo donde quieras.';
    } catch (e) {
      $('copiado').textContent = texto;
    }
  }

  let relojFin = null;
  function cuentaAtras() {
    clearInterval(relojFin);
    const pintar = () => {
      const ahora = new Date();
      const manana = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1);
      const s = Math.max(0, Math.floor((manana - ahora) / 1000));
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
      $('cuenta-atras').textContent = `${h} h ${String(m).padStart(2, '0')} min ${String(ss).padStart(2, '0')} s`;
      if (D.hoy() !== fecha) location.reload();
    };
    pintar();
    relojFin = setInterval(pintar, 1000);
  }

  /* ---------- Entrada: toque, arrastre y teclado ---------- */
  let arrastre = null;
  const tablero = $('tablero');

  tablero.addEventListener('pointerdown', (e) => {
    const c = e.target.closest('.celda');
    if (!c) return;
    arrastre = { i: Number(c.dataset.i), x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  // La ficha sigue al dedo mientras se arrastra.
  function soltar() {
    const el = arrastre && tablero.children[arrastre.i];
    if (el) { el.style.transform = ''; el.classList.remove('arrastrada'); }
  }
  tablero.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const v = st.celdas && st.celdas[arrastre.i];
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    const el = tablero.children[arrastre.i];
    if (!v || v === D.OBJETIVO || !el) return;
    if (!el.classList.contains('arrastrada')) {
      if (Math.hypot(dx, dy) <= 14) return;
      el.classList.add('arrastrada');
      tablero.setPointerCapture(e.pointerId);
    }
    el.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
  });
  tablero.addEventListener('pointerup', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    soltar();
    const origen = arrastre.i;
    const lejos = Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 14;
    arrastre = null;
    const bajo = document.elementFromPoint(e.clientX, e.clientY);
    const c = bajo && bajo.closest('.celda');
    if (lejos && c && Number(c.dataset.i) !== origen) {
      const destino = Number(c.dataset.i);
      if (D.combinar(st.celdas[origen], st.celdas[destino]) && D.esVecina(mapa(st.indice).w, origen, destino)) {
        mover(origen, destino);
      } else {
        seleccion = null; pintarTablero(); sacudir(destino);
      }
      return;
    }
    if (!lejos) elegir(origen);
  });
  tablero.addEventListener('pointercancel', () => { soltar(); arrastre = null; });
  // Enter y espacio llegan como click sin puntero (detail === 0)
  tablero.addEventListener('click', (e) => {
    if (e.detail !== 0) return;
    const c = e.target.closest('.celda');
    if (c) elegir(Number(c.dataset.i));
  });
  tablero.addEventListener('keydown', (e) => {
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (e.key === 'Escape') { seleccion = null; pista(''); pintarTablero(); return; }
    if (!dirs[e.key]) return;
    e.preventDefault();
    const m = mapa(st.indice);
    const desde = seleccion !== null ? seleccion : (foco >= 0 ? foco : 0);
    const x = (desde % m.w) + dirs[e.key][0], y = Math.floor(desde / m.w) + dirs[e.key][1];
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return;
    const j = y * m.w + x;
    if (seleccion !== null) { elegir(j); return; }
    foco = j;
    pintarTablero();
    tablero.children[j].focus();
  });

  /* ---------- Botones ---------- */
  $('empezar').addEventListener('click', empezarMapa);
  $('reintentar').addEventListener('click', empezarMapa);
  $('rendirse').addEventListener('click', () => {
    if (confirm('¿Rendirte? Pierdes 1 vida y el mapa vuelve a empezar.')) perderVida('rendirse');
  });
  $('compartir').addEventListener('click', compartir);
  $('abrir-ayuda').addEventListener('click', () => $('ayuda').showModal());

  /* ---------- Modo admin ---------- */
  function barraAdmin() {
    const b = document.createElement('div');
    b.className = 'admin';
    b.innerHTML = `<span>Admin · ${fecha}</span>
      <button type="button" id="admin-reiniciar">Reiniciar día</button>
      <button type="button" id="admin-otro">Otro día</button>`;
    document.body.prepend(b);
    $('admin-reiniciar').addEventListener('click', () => {
      localStorage.removeItem(CLAVE);
      location.reload();
    });
    $('admin-otro').addEventListener('click', () => {
      const f = prompt('Fecha (AAAA-MM-DD):', fecha);
      if (!f || !/^\d{4}-\d{2}-\d{2}$/.test(f)) return;
      localStorage.removeItem(CLAVE);
      location.search = `?admin&fecha=${f}`;
    });
  }

  /* ---------- Arranque ---------- */
  function arrancar() {
    if (admin) barraAdmin();
    if (st.terminado) { pantallaFin(); return; }
    if (st.celdas && st.limite) {
      // Recargar no detiene el reloj: si el tiempo pasó, la vida se pierde.
      foco = primeraFicha();
      pantallaJuego();
      const m = mapa(st.indice);
      if (D.estado(m.w, m.h, st.celdas) === 'atascado') perderVida('atascado');
      return;
    }
    pantallaIntro();
    if (!localStorage.getItem(CLAVE + '-ayuda')) {
      try { localStorage.setItem(CLAVE + '-ayuda', '1'); } catch (e) { /* nada */ }
      $('ayuda').showModal();
    }
  }
  arrancar();
})();
