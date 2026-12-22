/* Native details works without JS; these two dismissals add keyboard/click parity. */
(() => {
  const pages = document.querySelector('.edu-all-pages');
  if (!pages) return;
  document.addEventListener('click', event => {
    if (pages.open && !pages.contains(event.target)) pages.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && pages.open) {
      pages.open = false;
      pages.querySelector('summary').focus({preventScroll:true});
    }
  });
  window.addEventListener('pageshow', () => { pages.open = false; });
})();
