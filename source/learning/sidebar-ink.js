// A quieter version of the workbook's cobalt pixel trail, confined to the rail.
(() => {
  'use strict';
  const allowed = window.matchMedia?.(
    '(min-width: 841px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
  );
  const lifetime = 440, limit = 36;
  const snap = n => Math.round(n / 4) * 4;
  let detach;

  function mount(sidebar) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return;
    canvas.className = 'sidebar-ink';
    canvas.setAttribute('aria-hidden', 'true');
    sidebar.appendChild(canvas);

    const pixels = [];
    let frame = null, pending = null, last = null;
    function move(event) {
      if (event.pointerType !== 'mouse' || document.hidden) return;
      // Coalesce high-frequency input into one measurement per animation frame.
      pending = {x: event.clientX, y: event.clientY};
      if (frame === null) frame = requestAnimationFrame(paint);
    }
    function leave() { pending = last = null; }
    function sample(now) {
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width), h = Math.round(rect.height);
      const x = pending.x - rect.left, y = pending.y - rect.top;
      pending = null;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        pixels.length = 0;
        last = null;
      }
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const from = last ?? {x, y};
      const distance = Math.hypot(x - from.x, y - from.y);
      if (last && distance < 6) return;
      const count = Math.min(6, Math.max(1, Math.floor(distance / 7)));
      for (let i = 1; i <= count; i++) {
        const t = i / count, shift = (i % 3 - 1) * 4;
        pixels.push({
          x: snap(from.x + (x - from.x) * t + shift),
          y: snap(from.y + (y - from.y) * t - shift),
          born: now
        });
      }
      if (pixels.length > limit) pixels.splice(0, pixels.length - limit);
      last = {x, y};
    }
    function paint(now) {
      frame = null;
      while (pixels.length && now - pixels[0].born >= lifetime) pixels.shift();
      if (!pixels.length) last = null;
      if (pending) sample(now);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#2448af';
      for (const pixel of pixels) {
        ctx.globalAlpha = .34 * (1 - (now - pixel.born) / lifetime);
        ctx.fillRect(pixel.x, pixel.y, 4, 4);
      }
      if (pixels.length) frame = requestAnimationFrame(paint);
    }
    sidebar.addEventListener('pointermove', move, {passive: true});
    sidebar.addEventListener('pointerleave', leave);
    sidebar.addEventListener('pointercancel', leave);
    return () => {
      sidebar.removeEventListener('pointermove', move);
      sidebar.removeEventListener('pointerleave', leave);
      sidebar.removeEventListener('pointercancel', leave);
      if (frame !== null) cancelAnimationFrame(frame);
      canvas.remove();
    };
  }

  function disconnect() {
    detach?.();
    detach = null;
  }
  function connect(root) {
    disconnect();
    const sidebar = root.querySelector('#study-sidebar');
    if (!sidebar || !allowed?.addEventListener) return;
    let unmount;
    function sync() {
      unmount?.();
      unmount = allowed.matches && !document.hidden ? mount(sidebar) : null;
    }
    allowed.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    detach = () => {
      allowed.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      unmount?.();
    };
    sync();
  }
  window.NursepaperSidebarInk = Object.freeze({connect, disconnect});
})();
