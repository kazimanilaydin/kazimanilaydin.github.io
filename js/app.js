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
