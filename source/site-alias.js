'use strict';
// Destination is the compiled same-origin link, not a query-supplied redirect.
// Replace this transient alias entry so Back reaches the real referring page.
(() => {
  const link = document.querySelector('a[data-alias-target]');
  if (!link) return;
  const to = new URL(link.href);
  if (to.origin !== location.origin || to.pathname === location.pathname) return;
  to.search = location.search;
  to.hash = location.hash;
  link.href = to.href;
  location.replace(to.href);
})();
