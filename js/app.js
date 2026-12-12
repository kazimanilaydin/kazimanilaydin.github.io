// The sheet draws itself when the page opens. A view that was still below the
// screen at that moment is drawn once more as it first scrolls into sight.
// Nothing waits hidden for this script: without it the page is simply complete.
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let opening = true;
  const watch = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watch.unobserve(entry.target);
      if (opening) continue;
      entry.target.classList.add('again', 'reset');
      void entry.target.offsetWidth;
      entry.target.classList.remove('reset');
    }
    opening = false;
  });
  document.querySelectorAll('.view').forEach((view) => watch.observe(view));
})();

// A crosshair for the pointer, a rabbit that watches it, and lower views inked by scrolling.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sheet = document.querySelector('.sheet');
  const clamp = (v) => Math.max(0, Math.min(1, v));
  // On a wide screen the sheet is scaled to the window; pointer positions are turned back into sheet units.
  const scale = () => sheet.currentCSSZoom ?? (sheet.getBoundingClientRect().width / sheet.offsetWidth || 1);

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const h = Object.assign(document.createElement('i'), { className: 'cross h' });
    const v = Object.assign(document.createElement('i'), { className: 'cross v' });
    const tag = Object.assign(document.createElement('span'), { className: 'coord' });
    for (const el of [h, v, tag]) { el.setAttribute('aria-hidden', 'true'); sheet.append(el); }
    const eye = document.querySelector('.eye');
    const svg = document.querySelector('.fig2 svg');
    sheet.addEventListener('pointermove', (e) => {
      const r = sheet.getBoundingClientRect(), z = scale();
      const x = (e.clientX - r.left) / z, y = (e.clientY - r.top) / z, wide = r.width / z, tall = r.height / z;
      sheet.classList.add('aim');
      h.style.transform = `translateY(${y}px)`;
      v.style.transform = `translateX(${x}px)`;
      const over = e.target.closest?.('.box, .bom, .fig2 svg, .title-block, .name, .notes, .roles')?.getBoundingClientRect();
      tag.textContent = `X ${String(Math.round(x)).padStart(4, '0')}  Y ${String(Math.round(y)).padStart(4, '0')}`
        + (over ? `  ·  W ${Math.round(over.width / z)}  H ${Math.round(over.height / z)}` : '');
      const right = x + 14 + tag.offsetWidth > wide - 16, low = y + 12 + tag.offsetHeight > tall - 16;
      tag.style.transform = `translate(${right ? x - 14 - tag.offsetWidth : x + 14}px, ${low ? y - 12 - tag.offsetHeight : y + 12}px)`;
      const s = svg.getBoundingClientRect();
      const dx = e.clientX - (s.left + s.width * 184 / 264), dy = e.clientY - (s.top + s.height * 82 / 232);
      const d = Math.hypot(dx, dy) || 1, k = Math.min(2.6, d / 40);
      eye.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
    });
    sheet.addEventListener('pointerleave', () => sheet.classList.remove('aim'));
  }

  const parts = document.querySelector('.parts'), foot = document.querySelector('.foot');

  const table = document.querySelector('.bom'), figure = document.querySelector('.fig2');
  const strokes = [...figure.querySelectorAll('.ink')];
  const soft = [...figure.querySelectorAll('.a-fade')];
  const notes = [...foot.querySelectorAll('.notes li, .notes-col .cap')];
  const note = foot.querySelector('.pencil'), block = foot.querySelector('.title-block');
  // What sits at the very end of the page can never climb the screen, so the end of the scroll finishes it.
  const left = () => document.documentElement.scrollHeight - scrollY - innerHeight;
  const seen = (el, span = 0.55) => clamp(Math.max((innerHeight * 0.96 - el.getBoundingClientRect().top) / (innerHeight * span), 1 - left() / (innerHeight * 0.25)));
  const fits = matchMedia('(min-width: 1180px) and (min-aspect-ratio: 4/3)');
  const all = [table, note, block, ...strokes, ...soft, ...notes];
  const paint = () => {
    // The landscape sheet fits the window: nothing scrolls, so it simply draws itself when it opens.
    const still = fits.matches && CSS.supports('zoom', 'tan(atan2(1px, 1px))');
    parts.classList.toggle('scrub', !still); foot.classList.toggle('scrub', !still);
    if (still) { all.forEach((el) => { el.style.clipPath = el.style.opacity = el.style.strokeDashoffset = ''; }); return; }
    const t = seen(table);
    table.style.clipPath = `inset(0 0 ${(1 - t) * 100}% 0)`;
    const f = seen(figure, 0.7);
    strokes.forEach((el, i) => { el.style.strokeDashoffset = 1 - clamp(f * 1.9 - i * 0.1); });
    soft.forEach((el) => { el.style.opacity = clamp(f * 2); });
    notes.forEach((el, i) => { el.style.opacity = clamp(seen(el, 0.25)); });
    const n = seen(note, 0.35);
    note.style.clipPath = `inset(-0.5em ${(1 - n) * 100}% -0.5em -0.5em)`;
    const b = seen(block, 0.45);
    block.style.clipPath = `inset(0 0 ${(1 - b) * 100}% 0)`;
  };
  let queued = false;
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); paint();
})();

// The name lights up near the pointer, hovered parts get measured, a tapped step calls the token.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const sheet = document.querySelector('.sheet');

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const name = document.querySelector('.name');
    const pick = Object.assign(document.createElement('i'), { className: 'pick' });
    pick.setAttribute('aria-hidden', 'true'); sheet.append(pick);
    const TARGETS = '.box, .bom, .fig2 svg, .title-block, .name, .notes, .roles';
    sheet.addEventListener('pointermove', (e) => {
      const n = name.getBoundingClientRect(), z = sheet.currentCSSZoom ?? (sheet.getBoundingClientRect().width / sheet.offsetWidth || 1);
      name.style.setProperty('--mx', `${(e.clientX - n.left) / z}px`);
      name.style.setProperty('--my', `${(e.clientY - n.top) / z}px`);
      const hit = e.target.closest?.(TARGETS);
      if (hit) {
        const s = sheet.getBoundingClientRect(), r = hit.getBoundingClientRect(), pad = 5;
        pick.style.transform = `translate(${(r.left - s.left) / z - pad}px, ${(r.top - s.top) / z - pad}px)`;
        pick.style.width = `${r.width / z + 2 * pad}px`; pick.style.height = `${r.height / z + 2 * pad}px`;
        pick.classList.add('on');
      } else pick.classList.remove('on');
    });
    sheet.addEventListener('pointerleave', () => { name.style.setProperty('--mx', '-400px'); pick.classList.remove('on'); });
  }

  const token = document.querySelector('.token');
  const stations = [...document.querySelectorAll('.station')];
  let timer;
  stations.forEach((station, k) => station.addEventListener('click', () => {
    const now = getComputedStyle(token);
    Object.assign(token.style, { left: now.left, top: now.top, animation: 'none', opacity: 1, transition: 'none' });
    void token.offsetWidth;
    Object.assign(token.style, { transition: 'left 0.55s cubic-bezier(0.5, 0, 0.2, 1), top 0.55s cubic-bezier(0.5, 0, 0.2, 1)', left: `calc(var(--x0) + ${k} * var(--dx))`, top: '68px' });
    stations.forEach((s, j) => { s.classList.toggle('go', j === k); s.querySelector('svg').style.animation = 'none'; });
    clearTimeout(timer);
    timer = setTimeout(() => {
      Object.assign(token.style, { transition: '', left: '', top: '', animation: `walk 12s linear ${-k * 1.8}s infinite` });
      stations.forEach((s, j) => { s.classList.remove('go'); s.querySelector('svg').style.animation = `visit 12s linear ${(j - k) * 1.8}s infinite`; });
    }, 2200);
  }));
})();
