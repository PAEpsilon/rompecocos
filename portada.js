/* Portada: el coco que se rompe y el resumen de la partida de hoy */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);

  const coco = $('coco');
  const TEXTOS = ['Dale un golpe', 'Otro más', '¡Ya casi!', '¡Coco roto! Ahora, a jugar'];
  coco.addEventListener('click', () => {
    const g = (Number(coco.dataset.golpes) + 1) % 4;
    coco.dataset.golpes = g;
    $('toque').textContent = TEXTOS[g];
    window.Coco.golpear(coco);
    if (g) window.Coco.astillas(coco, g === 3 ? 26 : 6);
    if (g && navigator.vibrate) navigator.vibrate(g === 3 ? 30 : 12);
  });

  // Lee (sin tocarlo) el progreso que guarda Docena.
  try {
    const s = JSON.parse(localStorage.getItem('docena-v1'));
    const f = new Date();
    const hoy = [f.getFullYear(), String(f.getMonth() + 1).padStart(2, '0'), String(f.getDate()).padStart(2, '0')].join('-');
    if (s && s.fecha === hoy && (s.terminado || s.inicio)) {
      $('hoy').hidden = false;
      $('hoy').textContent = s.terminado ? `Hoy has hecho ${s.indice}/10. Mañana hay mapas nuevos.` : `Vas por el mapa ${s.indice + 1} de 10.`;
      $('jugar').textContent = s.terminado ? 'Ver mi resultado' : 'Seguir con Docena';
    }
  } catch (e) { /* sin progreso guardado */ }
})();
