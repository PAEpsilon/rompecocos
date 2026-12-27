/* Rompecocos · dibuja el coco de la marca en cada <… class="coco" data-golpes="0-3">
   y lanza las astillas de cáscara al romperlo. */
(function () {
  'use strict';

  // Borde dentado por donde se abre: lo comparten la tapa, la base y la grieta.
  const DIENTES = '40 74 58 91 80 72 101 90 122 70 143 89 161 73 180 86';
  const vuelta = DIENTES.split(' ').reduce((a, v, i, l) => (i % 2 ? a : [`${v} ${l[i + 1]}`, ...a]), []).slice(1).join(' ');
  let n = 0;

  function svg() {
    const id = 'coco' + (++n);
    const base = `M20 86 L${DIENTES} C186 140 152 182 101 182 C48 182 14 140 20 86Z`;
    const tapa = `M20 86 C24 44 56 17 99 17 C146 17 176 46 180 86 L${vuelta} 20 86Z`;
    return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <clipPath id="${id}"><path d="${base}"/></clipPath>
      <g class="dentro"><ellipse cx="100" cy="86" rx="79" ry="21" fill="#E6DAC3"/><ellipse cx="100" cy="86" rx="68" ry="15" fill="#FFFCF3"/></g>
      <g class="premio"><circle cx="100" cy="46" r="36" fill="#FFBE3B" stroke="#FFFCF3" stroke-width="6"/><text x="100" y="61" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="43" fill="#4A2618">12</text></g>
      <path d="${base}" fill="#7C452B"/>
      <g clip-path="url(#${id})">
        <path d="M200 60 C196 140 150 172 70 168 L90 200 H200Z" fill="#643520"/>
        <path d="M34 122c3 13 9 23 17 31M27 104c1 5 1 9 3 13M62 160c6 5 13 8 20 10M150 158c7-6 12-12 16-20" fill="none" stroke="#A0633F" stroke-width="4" stroke-linecap="round"/>
      </g>
      <g class="tapa">
        <path d="M98 20C92 4 76-6 56-4c4 16 20 26 42 24z" fill="#18A06C"/><path d="M99 20c0-18 12-32 34-34 2 18-12 32-34 34z" fill="#0F7A55"/>
        <path d="${tapa}" fill="#7C452B" stroke="#7C452B" stroke-width="1"/>
        <path d="M46 55c9-13 21-20 35-24M94 27c5-1 9-1 14 0M38 68l3-6M128 36c9 4 16 9 22 17" fill="none" stroke="#A0633F" stroke-width="4" stroke-linecap="round"/>
      </g>
      <path class="grieta" pathLength="100" d="M20 86 L${DIENTES}" fill="none" stroke="#2E150C" stroke-width="5" stroke-linejoin="round"/>
      <g class="ojos" fill="#2E150C"><ellipse cx="73" cy="113" rx="11" ry="14"/><ellipse cx="127" cy="113" rx="11" ry="14"/><circle cx="77" cy="107" r="4" fill="#FFFCF3"/><circle cx="131" cy="107" r="4" fill="#FFFCF3"/></g>
      <ellipse class="boca" cx="100" cy="144" rx="10" ry="12" fill="#2E150C"/>
    </svg>`;
  }

  function astillas(el, cuantas) {
    if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const colores = ['#7C452B', '#A0633F', '#FFFCF3', '#FFBE3B'];
    for (let i = 0; i < cuantas; i++) {
      const t = 7 + Math.random() * 12;
      const p = document.createElement('i');
      p.style.cssText = `position:fixed;z-index:9;pointer-events:none;left:${r.left + r.width / 2 - t / 2}px;top:${r.top + r.height / 2 - t / 2}px;width:${t}px;height:${t}px;background:${colores[i % 4]};clip-path:polygon(0 25%,70% 0,100% 80%,30% 100%)`;
      document.body.appendChild(p);
      const x = (Math.random() - .5) * r.width * 2.4, y = -r.height * (.3 + Math.random() * .8), giro = Math.random() * 720 - 360;
      p.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translate(${x * .6}px, ${y}px) rotate(${giro / 2}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
        { transform: `translate(${x}px, ${r.height}px) rotate(${giro}deg)`, opacity: 0 }
      ], { duration: 700 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => p.remove();
    }
  }

  function golpear(el) {
    el.classList.remove('golpe'); void el.offsetWidth; el.classList.add('golpe');
  }

  document.querySelectorAll('.coco').forEach((el) => { el.innerHTML = svg(); });
  window.Coco = { astillas, golpear };
})();
