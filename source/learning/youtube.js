(function () {
  'use strict';

  // Pure URL builder. Mount the iframe only on Play; keep the local poster for null.
  // The caller may request autoplay in that click handler, never on navigation.
  function embedUrl(id, options) {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const src = 'https://www.youtube-nocookie.com/embed/' + id + '?playsinline=1&rel=0';
    const start = Number.isSafeInteger(options?.start) && options.start > 0 ? '&start=' + options.start : '';
    const origin = typeof options?.apiOrigin==='string' && /^https?:\/\/[^/?#@]+$/.test(options.apiOrigin)
      ? '&enablejsapi=1&origin=' + encodeURIComponent(options.apiOrigin) : '';
    return src + origin + (options?.controls === false ? '&controls=0' : '') + (options?.autoplay === true ? '&autoplay=1' : '') + start;
  }

  const api = Object.freeze({ embedUrl });
  if (typeof window !== 'undefined') window.NursepaperYouTube = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
