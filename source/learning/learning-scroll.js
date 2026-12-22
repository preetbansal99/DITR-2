// Match the institute's restrained reveal, including its threshold and easing.
// Observe each route only after the existing SPA has mounted it; never animate
// the video player, reading status, or focused controls.
(() => {
  'use strict';
  let observer, root, pending = new Set(), abort;
  const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function reveal(node) {
    if (!pending.delete(node)) return;
    node.classList.remove('study-reveal-pending');
    observer?.unobserve(node);
  }
  function showProgrammes() { for (const node of [...pending]) reveal(node); }
  function disconnect() {
    showProgrammes();
    observer?.disconnect(); observer = undefined;
    abort?.abort(); abort = undefined; root = undefined;
  }
  function connect(container) {
    disconnect();
    if (!container || !window.IntersectionObserver || preference?.matches) return;
    root = container;
    abort = new AbortController();
    const signal = abort.signal;
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
    }, { threshold: .08 });
    // Tasks already above the fold are immediately visible. Keep lecture rows,
    // controls and active notes steady while students play or read.
    for (const node of root.querySelectorAll('.study-row,.course-step,.library-books li')) {
      if (node.getBoundingClientRect().top <= innerHeight * .95 || node.contains(document.activeElement)) continue;
      node.classList.add('study-reveal', 'study-reveal-pending');
      pending.add(node); observer.observe(node);
    }
    root.addEventListener('focusin', event => {
      for (const node of [...pending]) if (node.contains(event.target)) reveal(node);
    }, { signal });
    preference?.addEventListener?.('change', event => { if (event.matches) showProgrammes(); }, { signal });
    window.addEventListener('pageshow', showProgrammes, { signal });
  }
  window.NursepaperMotion = Object.freeze({ connect, disconnect, showProgrammes });
})();
