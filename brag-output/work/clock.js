// Virtual clock: time moves only when __adv is called, so every frame is exact.
(() => {
  let T = 1000, id = 1, q = [], rafs = [], seed = 7; const seen = new WeakMap();
  performance.now = () => T;
  Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  window.setTimeout = (f, d = 0, ...a) => { q.push({ id, at: T + Math.max(0, +d || 0), f, a }); return id++; };
  window.setInterval = (f, d = 0, ...a) => { const e = Math.max(4, +d || 0); q.push({ id, at: T + e, f, a, e }); return id++; };
  window.clearTimeout = window.clearInterval = (i) => { q = q.filter((x) => x.id !== i); };
  window.requestAnimationFrame = (f) => { rafs.push({ id, f }); return id++; };
  window.cancelAnimationFrame = (i) => { rafs = rafs.filter((x) => x.id !== i); };
  const flush = async () => { for (let i = 0; i < 8; i++) await null; };
  window.__adv = async (dt) => {
    const end = T + dt;
    for (;;) {
      const n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!n) break;
      T = Math.max(T, n.at);
      if (n.e) n.at += n.e; else q = q.filter((x) => x !== n);
      if (typeof n.f === 'function') n.f(...n.a);
      await flush();
    }
    T = end;
    const r = rafs; rafs = []; for (const x of r) x.f(T);
    await flush();
    for (const a of document.getAnimations()) {
      if (!seen.has(a)) { seen.set(a, T); a.pause(); }
      const t = T - seen.get(a), e = a.effect.getComputedTiming().endTime;
      if (t >= e) a.finish(); else a.currentTime = t;
    }
  };
})();
