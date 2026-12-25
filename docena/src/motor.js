/*
 * Docena · motor del juego
 * Reglas, generador de mapas diarios y solucionador.
 * Sin dependencias: funciona en el navegador (window.Docena) y en Node (require).
 *
 * Celdas: 0 = vacía, 1..12 = número, -2 = ficha ×2, -3 = ficha ×3.
 */
(function (root) {
  'use strict';

  var OBJETIVO = 12;

  var NIVELES = {
    facil:   { nombre: 'Fácil',   w: 4, h: 4, grupos: 2, tam: [3, 4], mult: [0, 0], movs: [4, 6],   tiempo: 45,  t: [0, 0.3] },
    medio:   { nombre: 'Medio',   w: 5, h: 5, grupos: 3, tam: [3, 5], mult: [1, 2], movs: [7, 10],  tiempo: 75,  t: [0.3, 0.45] },
    dificil: { nombre: 'Difícil', w: 5, h: 5, grupos: 4, tam: [3, 5], mult: [2, 4], movs: [11, 15], tiempo: 120, t: [0.45, 1] }
  };
  var ORDEN = ['facil', 'facil', 'facil', 'facil', 'medio', 'medio', 'medio', 'dificil', 'dificil', 'dificil'];
  var LIMITE_ESTADOS = 60000;
  var INTENTOS = 300;      // a partir de aquí acepta el más cercano a su nivel
  var INTENTOS_MAX = 5000;  // nunca se rinde antes de encontrar uno resoluble

  /* ---------- Azar reproducible: la misma fecha da los mismos mapas ---------- */

  function hash(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }

  function azar(semilla) {
    var a = semilla >>> 0;
    var f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.entero = function (min, max) { return min + Math.floor(f() * (max - min + 1)); };
    f.elegir = function (lista) { return lista[Math.floor(f() * lista.length)]; };
    f.barajar = function (lista) {
      for (var i = lista.length - 1; i > 0; i--) {
        var j = Math.floor(f() * (i + 1));
        var t = lista[i]; lista[i] = lista[j]; lista[j] = t;
      }
      return lista;
    };
    return f;
  }

  /* ---------- Reglas ---------- */

  var cacheVecinos = {};
  function vecinos(w, h) {
    var k = w + 'x' + h;
    if (cacheVecinos[k]) return cacheVecinos[k];
    var v = [];
    for (var i = 0; i < w * h; i++) {
      var x = i % w, y = (i - x) / w, l = [];
      if (y > 0) l.push(i - w);
      if (x < w - 1) l.push(i + 1);
      if (y < h - 1) l.push(i + w);
      if (x > 0) l.push(i - 1);
      v.push(l);
    }
    return (cacheVecinos[k] = v);
  }

  /* Resultado de juntar la ficha a con la b, o 0 si no se puede. */
  function combinar(va, vb) {
    if (!va || !vb) return 0;
    if (va < 0 && vb < 0) return 0;
    var r = va < 0 ? vb * -va : vb < 0 ? va * -vb : va + vb;
    return r <= OBJETIVO ? r : 0;
  }

  function esVecina(w, a, b) {
    var dx = Math.abs((a % w) - (b % w)), dy = Math.abs(Math.floor(a / w) - Math.floor(b / w));
    return dx + dy === 1;
  }

  /* Movimientos legales: [origen, destino]. La ficha de origen se mueve sobre la de destino. */
  function movimientos(w, h, c) {
    var v = vecinos(w, h), l = [];
    for (var a = 0; a < c.length; a++) {
      if (!c[a]) continue;
      for (var j = 0; j < v[a].length; j++) {
        var b = v[a][j];
        if (combinar(c[a], c[b])) l.push([a, b]);
      }
    }
    return l;
  }

  function aplicar(c, a, b) {
    var r = combinar(c[a], c[b]);
    if (!r) return null;
    var n = c.slice();
    n[b] = r;
    n[a] = 0;
    return n;
  }

  function ganado(c) {
    var hay = false;
    for (var i = 0; i < c.length; i++) {
      if (!c[i]) continue;
      if (c[i] !== OBJETIVO) return false;
      hay = true;
    }
    return hay;
  }

  function estado(w, h, c) {
    if (ganado(c)) return 'ganado';
    return movimientos(w, h, c).length ? 'jugando' : 'atascado';
  }

  /* Poda rápida: cada grupo de fichas conectadas se resuelve por separado.
     Un grupo sin multiplicadores tiene que sumar un múltiplo de 12. */
  function viable(w, h, c) {
    var v = vecinos(w, h), visto = new Uint8Array(c.length);
    for (var i = 0; i < c.length; i++) {
      if (!c[i] || visto[i]) continue;
      var pila = [i], suma = 0, mult = 0, nums = 0;
      visto[i] = 1;
      while (pila.length) {
        var a = pila.pop();
        if (c[a] < 0) mult++; else { suma += c[a]; if (c[a] !== OBJETIVO) nums++; }
        for (var j = 0; j < v[a].length; j++) {
          var b = v[a][j];
          if (c[b] && !visto[b]) { visto[b] = 1; pila.push(b); }
        }
      }
      if (mult && !nums) return false;
      if (!mult && suma % OBJETIVO) return false;
    }
    return true;
  }

  /* Clave corta de una posición, para recordar las ya analizadas. */
  function clave(c) { return String.fromCharCode.apply(null, c.map(function (x) { return x + 4; })); }

  /* ---------- Solucionador ----------
     Recorre todas las partidas posibles y mide:
     - p: probabilidad de ganar jugando al azar (cuanto más baja, más difícil);
     - caminos: número de secuencias de jugadas que ganan;
     - trampas: de las jugadas posibles en posiciones aún ganables, cuántas te dejan sin salida;
     - ramas: media de jugadas posibles en esas posiciones. */
  function analizar(w, h, celdas, limite) {
    limite = limite || LIMITE_ESTADOS;
    var memo = new Map(), jugadas = 0, trampas = 0, posiciones = 0, abortado = false;
    var PERDIDO = { p: 0, v: 0 };

    function rec(c) {
      var k = clave(c);
      var r = memo.get(k);
      if (r) return r;
      if (abortado || memo.size >= limite) { abortado = true; return PERDIDO; }
      if (ganado(c)) r = { p: 1, v: 1 };
      else if (!viable(w, h, c)) r = PERDIDO;
      else {
        var ms = movimientos(w, h, c);
        if (!ms.length) r = PERDIDO;
        else {
          var sp = 0, sv = 0, malas = 0;
          for (var i = 0; i < ms.length; i++) {
            var hijo = rec(aplicar(c, ms[i][0], ms[i][1]));
            sp += hijo.p; sv += hijo.v;
            if (!hijo.v) malas++;
          }
          r = { p: sp / ms.length, v: sv };
          if (sv) { posiciones++; jugadas += ms.length; trampas += malas; }
        }
      }
      memo.set(k, r);
      return r;
    }

    var raiz = rec(celdas);
    var solucion = [];
    if (!abortado && raiz.v) {
      var c = celdas;
      while (!ganado(c)) {
        var ms = movimientos(w, h, c);
        for (var i = 0; i < ms.length; i++) {
          var n = aplicar(c, ms[i][0], ms[i][1]);
          var m = memo.get(clave(n));
          if (m && m.v) { solucion.push(ms[i]); c = n; break; }
        }
      }
    }
    return {
      resoluble: !abortado && raiz.v > 0,
      abortado: abortado,
      p: raiz.p,
      caminos: raiz.v,
      trampas: jugadas ? trampas / jugadas : 0,
      ramas: posiciones ? jugadas / posiciones : 0,
      estados: memo.size,
      solucion: solucion
    };
  }

  /* ---------- Generador ---------- */

  /* Parte el 12 en "tam" fichas, con "mult" fichas multiplicadoras. */
  function partir(r, tam, mult) {
    var hojas = [OBJETIVO], quedanMult = mult;
    while (hojas.length < tam) {
      var faltan = tam - hojas.length;
      var tocaMult = quedanMult > 0 && (faltan === quedanMult || r() < 0.5);
      if (tocaMult) {
        var cand = [];
        for (var i = 0; i < hojas.length; i++) {
          if (hojas[i] > 1 && (hojas[i] % 2 === 0 || hojas[i] % 3 === 0)) cand.push(i);
        }
        if (!cand.length) return null;
        var k = r.elegir(cand), v = hojas[k];
        var fs = [];
        if (v % 2 === 0) fs.push(2);
        if (v % 3 === 0) fs.push(3);
        var f = r.elegir(fs);
        hojas[k] = v / f;
        hojas.push(-f);
        quedanMult--;
      } else {
        var cs = [];
        for (var j = 0; j < hojas.length; j++) if (hojas[j] >= 2) cs.push(j);
        if (!cs.length) return null;
        var q = r.elegir(cs), val = hojas[q];
        var a = r.entero(1, val - 1);
        hojas[q] = a;
        hojas.push(val - a);
      }
    }
    return hojas;
  }

  /* Hace crecer una zona conectada de "tam" casillas libres. */
  function zona(r, w, h, ocupado, tam) {
    var v = vecinos(w, h), libres = [];
    for (var i = 0; i < w * h; i++) if (!ocupado[i]) libres.push(i);
    if (!libres.length) return null;
    var z = [r.elegir(libres)], dentro = {};
    dentro[z[0]] = 1;
    while (z.length < tam) {
      var borde = [];
      for (var a = 0; a < z.length; a++) {
        for (var j = 0; j < v[z[a]].length; j++) {
          var b = v[z[a]][j];
          if (!ocupado[b] && !dentro[b]) borde.push(b);
        }
      }
      if (!borde.length) return null;
      var n = r.elegir(borde);
      dentro[n] = 1;
      z.push(n);
    }
    return z;
  }

  function candidato(r, nv) {
    var w = nv.w, h = nv.h, total = w * h;
    var celdas = new Array(total), ocupado = new Uint8Array(total);
    for (var i = 0; i < total; i++) celdas[i] = 0;
    var mult = r.entero(nv.mult[0], nv.mult[1]);
    var reparto = [];
    for (var g = 0; g < nv.grupos; g++) reparto.push(0);
    for (var m = 0; m < mult; m++) reparto[r.entero(0, nv.grupos - 1)]++;
    for (g = 0; g < nv.grupos; g++) {
      var tam = Math.max(r.entero(nv.tam[0], nv.tam[1]), reparto[g] + 2);
      var hojas = partir(r, tam, reparto[g]);
      if (!hojas) return null;
      var z = zona(r, w, h, ocupado, tam);
      if (!z) return null;
      r.barajar(hojas);
      for (var k = 0; k < z.length; k++) { ocupado[z[k]] = 1; celdas[z[k]] = hojas[k]; }
    }
    return celdas;
  }

  function contar(c) { var n = 0; for (var i = 0; i < c.length; i++) if (c[i]) n++; return n; }
  function contarDoces(c) { var n = 0; for (var i = 0; i < c.length; i++) if (c[i] > 0) n += c[i]; return n; }

  function distancia(x, rango) { return x < rango[0] ? rango[0] - x : x > rango[1] ? x - rango[1] : 0; }

  /* Genera un mapa del nivel indicado a partir de una semilla de texto. */
  function generarMapa(semilla, clave) {
    var nv = NIVELES[clave], r = azar(hash(semilla)), mejor = null;
    for (var intento = 0; intento < INTENTOS_MAX; intento++) {
      if (mejor && intento >= INTENTOS) break;
      var celdas = candidato(r, nv);
      if (!celdas) continue;
      var movs = contar(celdas) - nv.grupos;
      if (movs < nv.movs[0] || movs > nv.movs[1]) continue;
      if (celdas.some(function (x) { return x === OBJETIVO; })) continue;
      var a = analizar(nv.w, nv.h, celdas);
      if (!a.resoluble) continue;
      var d = distancia(a.trampas, nv.t);
      if (!mejor || d < mejor.d) mejor = { d: d, celdas: celdas, a: a, intento: intento };
      if (d === 0) break;
    }
    if (!mejor) throw new Error('No se ha podido generar un mapa para ' + semilla);
    return {
      nivel: clave,
      nombreNivel: nv.nombre,
      w: nv.w,
      h: nv.h,
      tiempo: nv.tiempo,
      celdas: mejor.celdas,
      movimientos: mejor.a.solucion.length,
      analisis: mejor.a,
      intentos: mejor.intento + 1
    };
  }

  /* Fecha local en formato AAAA-MM-DD. */
  function hoy(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dia = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dia < 10 ? '0' : '') + dia;
  }

  function mapaDelDia(fecha, indice) {
    return generarMapa('docena:' + fecha + ':' + indice, ORDEN[indice]);
  }

  /* Un carácter por casilla: . vacía, 1-9, a=10, b=11, c=12, x=×2, y=×3 */
  var CHARS = '.123456789abc';
  function codificar(c) {
    return c.map(function (v) { return v === -2 ? 'x' : v === -3 ? 'y' : CHARS[v]; }).join('');
  }
  function decodificar(str) {
    return str.split('').map(function (ch) { return ch === 'x' ? -2 : ch === 'y' ? -3 : CHARS.indexOf(ch); });
  }

  /* Mapa listo para jugar a partir de los mapas precalculados, o generado al vuelo. */
  function mapaParaJugar(fecha, indice, guardados) {
    var clave = ORDEN[indice], nv = NIVELES[clave];
    if (guardados && guardados[fecha]) {
      return { nivel: clave, nombreNivel: nv.nombre, w: nv.w, h: nv.h, tiempo: nv.tiempo, celdas: decodificar(guardados[fecha][indice]) };
    }
    return mapaDelDia(fecha, indice);
  }

  var Docena = {
    OBJETIVO: OBJETIVO,
    NIVELES: NIVELES,
    ORDEN: ORDEN,
    VIDAS: 3,
    hash: hash,
    azar: azar,
    combinar: combinar,
    esVecina: esVecina,
    movimientos: movimientos,
    aplicar: aplicar,
    ganado: ganado,
    estado: estado,
    viable: viable,
    analizar: analizar,
    partir: partir,
    generarMapa: generarMapa,
    mapaDelDia: mapaDelDia,
    hoy: hoy,
    codificar: codificar,
    decodificar: decodificar,
    mapaParaJugar: mapaParaJugar,
    _contarDoces: contarDoces
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Docena;
  else root.Docena = Docena;
})(typeof window !== 'undefined' ? window : this);
