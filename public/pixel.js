/* MODELCRAFT pixel art. The cast comes from sprite sheets in assets/cast; backdrops and icons are drawn in code.
   MC.loadCast() -> promise, call once before drawing anyone
   MC.sprite(id, mood) -> canvas (bust, transparent)   MC.ava(id, cls, mood) -> <img> markup
   MC.backdrop(place) -> canvas (256x144)              moods: idle angry shout smug hurt */
(function (G) {
  const MC = G.MC;
  const INK = '#0b0a10';

  // ---------- tiny raster kit ----------
  class Px {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    set(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
    box(x, y, w, h, c, hi, lo) { this.rect(x, y, w, h, c); if (hi) { this.rect(x, y, w, 1, hi); this.rect(x, y, 1, h, hi); } if (lo) { this.rect(x, y + h - 1, w, 1, lo); this.rect(x + w - 1, y, 1, h, lo); } return this; }
    line(x0, y0, x1, y1, c) {
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
      let e = dx + dy;
      for (;;) { this.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      return this;
    }
    // Solid colour, or [highlight, base, shadow] lit from the upper left with a dithered edge.
    ell(cx, cy, rx, ry, t, keep) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const nx = (x - cx) / (rx + 0.35), ny = (y - cy) / (ry + 0.35);
        if (nx * nx + ny * ny > 1 || (keep && !keep(x, y))) continue;
        this.set(x, y, typeof t === 'string' ? t : this.tone(nx, ny, x, y, t));
      }
      return this;
    }
    tone(nx, ny, x, y, t) {
      const l = -nx * 0.75 - ny * 0.6 + ((x + y) % 2 ? 0.07 : -0.07);
      return l > 0.62 ? t[0] : l < -0.3 ? t[2] : t[1];
    }
    poly(pts, t) {
      const xs = pts.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), ys = pts.map((p) => p[1]);
      for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
        const cut = [];
        for (let i = 0; i < pts.length; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
          if ((ay <= y && by > y) || (by <= y && ay > y)) cut.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
        cut.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cut.length; i += 2) for (let x = Math.round(cut[i]); x <= Math.round(cut[i + 1]); x++) {
          if (typeof t === 'string') this.set(x, y, t);
          else { const n = (x - x0) / (x1 - x0 || 1) + ((x + y) % 2 ? 0.02 : -0.02); this.set(x, y, n < 0.16 ? t[0] : n > 0.7 ? t[2] : t[1]); }
        }
      }
      return this;
    }
    dither(x, y, w, h, a, b) { // vertical fade from a to b with an ordered pattern
      const M = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, (j + 0.5) / h * 16 > M[(j % 4) * 4 + (i % 4)] + 0.5 ? b : a);
      return this;
    }
    outline(c) {
      const o = this.d.slice();
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        if (this.d[y * this.w + x]) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) o[y * this.w + x] = c;
      }
      this.d = o;
      return this;
    }
    text(s, x, y, c, k = 1) {
      for (const ch of s.toUpperCase()) {
        const g = FONT[ch];
        if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') this.rect(x + i * k, y + j * k, k, k, c);
        x += 4 * k;
      }
      return this;
    }
    canvas() {
      const cv = document.createElement('canvas');
      cv.width = this.w; cv.height = this.h;
      const cx = cv.getContext('2d'), im = cx.createImageData(this.w, this.h);
      const memo = {};
      this.d.forEach((c, i) => {
        if (!c) return;
        const v = memo[c] || (memo[c] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)));
        im.data.set([v[0], v[1], v[2], 255], i * 4);
      });
      cx.putImageData(im, 0, 0);
      return cv;
    }
  }
  const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
    '&': '010101010101011', '%': '101001010100101', '=': '000111000111000', '+': '000010111010000', '-': '000000111000000', '.': '000000000000010',
    '!': '010010010000010', '?': '110001010000010', '/': '001001010100100', $: '011110010011110', ':': '000010000010000',
  };

  // ---------- people ----------
  // Each assets/cast/<id>.png holds four poses side by side: normal, angry, winning, losing.
  const CAST = {
    you: ['#b9d4ea', '#5b86b4'], dave: ['#a8e0c0', '#2a8a5a'], cfo: ['#d8584c', '#5a1216'], oldmoney: ['#e6d3a0', '#8a6a3a'], research: ['#b79af0', '#6a3fb5'],
    banker: ['#f3cf6b', '#b07a14'], credit: ['#8ac08a', '#2f6b45'], fx: ['#7fc8d8', '#1d5a78'], valuation: ['#9ec3ee', '#2f62b0'],
    pe: ['#7fd0c4', '#17716a'], fund: ['#c9a3b8', '#6a2f4c'], founder: ['#f7a35c', '#d8562a'], scout: ['#f0cf9a', '#b5713a'],
  };
  // People from outside the office have one framed portrait each.
  const CARDS = ['mom', 'it', 'landlord', 'harold', 'kumar', 'gym', 'food'];
  const POSE = { idle: 0, angry: 1, shout: 1, smug: 2, hurt: 3 };
  const art = {};
  const loadCast = () => Promise.all(Object.keys(CAST).map((id) => new Promise((done) => {
    const im = new Image();
    im.onload = () => { art[id] = im; done(); };
    im.onerror = () => done(); // the game still plays without the picture
    im.src = `assets/cast/${id}.png`;
  })));
  const spriteCache = {};
  function sprite(id, mood = 'idle') {
    const im = art[id], k = id + ':' + (POSE[mood] || 0);
    if (spriteCache[k]) return spriteCache[k];
    const cv = document.createElement('canvas');
    cv.width = im ? im.width / 4 : 100; cv.height = im ? im.height : 75;
    if (!im) return cv;
    cv.getContext('2d').drawImage(im, -cv.width * (POSE[mood] || 0), 0);
    return (spriteCache[k] = cv);
  }
  // A portrait on a coloured card: the face on its own, or the whole bust when wide.
  const urlCache = {};
  function spriteUrl(id, mood = 'idle', wide = false, card = true) {
    const k = `${id}:${POSE[mood] || 0}:${wide}:${card}`;
    if (urlCache[k]) return urlCache[k];
    const sp = sprite(id, mood), u = sp.width / 100, [a, b] = CAST[id];
    const w = wide ? sp.width : Math.round(60 * u), h = wide ? Math.round(68 * u) : w;
    const p = new Px(w, h);
    if (card) p.dither(0, 0, w, h, a, b);
    const cv = p.canvas();
    cv.getContext('2d').drawImage(sp, wide ? 0 : -Math.round(24 * u), h - sp.height + (wide ? 0 : Math.round(4 * u)));
    const url = cv.toDataURL();
    if (art[id]) urlCache[k] = url;
    return url;
  }
  const portrait = (id, mood, wide, card) => (CARDS.includes(id) ? `assets/cast/${id}.png` : spriteUrl(id, mood, wide, card));
  const isWide = (cls) => /\b(lg|xl)\b/.test(cls);
  const ava = (id, cls = '', mood = 'idle') => `<span class="ava ${cls}" data-who="${id}"><img src="${portrait(id, mood, isWide(cls), cls !== 'shade')}" alt="" draggable="false"></span>`;
  const tile = (letter, bg) => {
    const p = new Px(16, 16).rect(0, 0, 16, 16, bg);
    p.rect(0, 14, 16, 2, INK).text(letter, letter.length > 1 ? 4 : 5, 3, '#ffffff', letter.length > 1 ? 1 : 2);
    return `<span class="ava"><img src="${p.canvas().toDataURL()}" alt=""></span>`;
  };

  // ---------- backdrops (256x144; the dialogue box covers roughly the bottom third) ----------
  const W = 256, H = 144;
  function skyline(p, y, seed, col, lit, x0 = 0, x1 = W, minH = 14, maxH = 46) {
    const r = MC.rng('sky' + seed);
    for (let x = x0; x < x1;) {
      const w = r.int(9, 20), h = r.int(minH, maxH), ww = Math.min(w, x1 - x);
      p.rect(x, y - h, ww, h, col);
      if (r.chance(0.3) && ww > 8) p.rect(x + (ww >> 1), y - h - 6, 1, 6, col);
      if (lit) for (let j = y - h + 3; j < y - 2; j += 4) for (let i = x + 2; i < x + ww - 2; i += 3) if (r.chance(0.45)) p.rect(i, j, 1, 2, lit);
      x += w + r.int(0, 2);
    }
  }
  function frameWin(p, x, y, w, h, inside, frame = '#59617a', bars = 2) {
    p.rect(x - 3, y - 3, w + 6, h + 6, INK); p.rect(x - 2, y - 2, w + 4, h + 4, frame);
    inside(x, y, w, h);
    for (let k = 1; k < bars + 1; k++) p.rect(x + Math.round((w * k) / (bars + 1)) - 1, y, 2, h, frame);
  }
  function crt(p, x, y, kind = 'up', s = 1) {
    const w = 30 * s, h = 22 * s;
    p.rect(x - 1, y - 1, w + 2, h + 8, INK);
    p.box(x, y, w, h, '#d8cfb2', '#f4eed8', '#8f8468'); p.rect(x + 3, y + 3, w - 6, h - 7, INK); p.rect(x + 4, y + 4, w - 8, h - 9, '#17312e');
    p.rect(x + w - 6, y + h - 3, 3, 1, '#4fc45a'); p.rect(x + 8, y + h, w - 16, 3, '#8f8468'); p.rect(x + 4, y + h + 3, w - 8, 3, '#bdb293');
    const g = kind === 'down' ? '#e8584c' : '#4fc45a';
    if (kind === 'sheet') for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) p.rect(x + 5 + i * 3, y + 5 + j * 2, 2, 1, (i + j) % 4 ? '#2f6b45' : g);
    else { let yy = kind === 'down' ? y + 6 : y + h - 8; for (let i = 0; i < w - 10; i++) { if (i % 3 === 0) yy += kind === 'down' ? (i % 2 ? -1 : 2) : i % 2 ? 1 : -2; yy = Math.max(y + 5, Math.min(y + h - 7, yy)); p.set(x + 5 + i, yy, g); } }
  }
  const desk = (p, y, t = ['#a8743f', '#7d5128', '#4a2d14']) => { p.rect(0, y - 1, W, 1, INK); p.rect(0, y, W, 2, t[0]); p.rect(0, y + 2, W, 5, t[1]); p.rect(0, y + 7, W, H - y - 7, t[2]); for (let x = 12; x < W; x += 46) p.rect(x, y + 8, 1, H, INK); };
  const lamp = (p, x, y) => { p.rect(x, y, 22, 3, '#f4eed8'); p.rect(x, y + 3, 22, 1, '#8b95aa'); };
  const paper = (p, x, y, n) => { for (let k = 0; k < n; k++) p.box(x + (k % 2), y - k * 2, 14, 2, '#f4f1e6', null, '#aab2c6'); };
  const plant = (p, x, y) => { p.box(x, y, 9, 8, '#c9352c', '#f2604e', '#7f1c1e'); for (const [a, b] of [[-3, -8], [1, -12], [5, -11], [10, -7], [4, -6]]) { p.line(x + 4, y, x + a, y + b, '#2f6b45'); p.line(x + 5, y, x + a + 1, y + b, '#4f9a5c'); } };
  const mug = (p, x, y) => { p.box(x, y, 6, 6, '#f4f1e6', null, '#aab2c6'); p.rect(x + 6, y + 1, 2, 3, '#aab2c6'); };

  const PLACES = {
    street(p) {
      p.dither(0, 0, W, 96, '#8fc0e6', '#f6dcb0'); p.ell(206, 26, 9, 9, '#fff2b8');
      skyline(p, 104, 'a', '#8fa9c4', null, 0, W, 34, 78); skyline(p, 106, 'b', '#5f7c9e', '#b9d4ea', 0, W, 20, 58);
      p.rect(86, 22, 86, 92, INK); p.box(87, 23, 84, 91, '#c9b28a', '#ecdcb6', '#8a7350');
      for (let j = 42; j < 80; j += 13) for (let i = 94; i < 164; i += 13) { p.rect(i, j, 8, 9, INK); p.rect(i + 1, j + 1, 6, 7, (i * j) % 5 === 0 ? '#f7d774' : '#4f7fae'); p.rect(i + 1, j + 1, 2, 3, '#b9d4ea'); }
      p.rect(90, 26, 78, 12, INK); p.rect(91, 27, 76, 10, '#c9352c'); p.rect(91, 27, 76, 1, '#f2604e'); p.text('SILVERGIRL & CO', 100, 30, '#ffffff');
      p.rect(118, 84, 24, 30, INK); p.rect(120, 86, 9, 28, '#4f7fae'); p.rect(131, 86, 9, 28, '#4f7fae'); p.rect(120, 86, 3, 28, '#8fc0e6'); p.rect(110, 80, 40, 4, '#7f1c1e');
      p.rect(0, 114, W, 4, '#b9b4a6'); p.rect(0, 118, W, 26, '#4a4656'); for (let x = 4; x < W; x += 28) p.rect(x, 128, 14, 2, '#f7d774');
    },
    office(p, night) {
      p.rect(0, 0, W, 100, night ? '#3a4460' : '#d9cfb4'); p.rect(0, 70, W, 30, night ? '#2c3450' : '#b8a985'); p.rect(0, 69, W, 1, night ? '#1d2338' : '#8f8468');
      frameWin(p, 88, 12, 82, 46, (x, y, w, h) => { night ? p.dither(x, y, w, h, '#131a34', '#4a3a6a') : p.dither(x, y, w, h, '#8fc0e6', '#e6eef0'); skyline(p, y + h, night ? 'on' : 'od', night ? '#0f1428' : '#7f9ab6', night ? '#f7d774' : null, x, x + w, 10, 32); }, '#8f8468', 2);
      p.rect(12, 16, 62, 22, INK); p.rect(13, 17, 60, 20, '#c9352c'); p.rect(13, 17, 60, 1, '#f2604e'); p.text('SILVERGIRL', 24, 21, '#ffffff'); p.text('EST. 1987', 26, 29, '#f7b5ae');
      p.rect(190, 34, 26, 62, INK); for (let k = 0; k < 4; k++) { p.box(191, 35 + k * 15, 24, 14, '#8b95aa', '#c9d0dc', '#59617a'); p.rect(199, 41 + k * 15, 8, 2, '#3c4252'); }
      p.rect(222, 14, 26, 26, INK); p.rect(223, 15, 24, 24, '#f4f1e6'); p.rect(223, 15, 24, 6, '#c9352c'); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) p.rect(225 + i * 4, 24 + j * 4, 2, 2, i + j === 4 ? '#c9352c' : '#aab2c6');
      plant(p, 224, 88); desk(p, 96); crt(p, 112, 68, 'sheet'); paper(p, 152, 94, 5); mug(p, 94, 90);
    },
    officeNight(p) { PLACES.office(p, true); },
    cowork(p) {
      p.rect(0, 0, W, 100, '#f0c48a'); for (let y = 0; y < 100; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < W; x += 16) { p.rect(x, y, 15, 7, '#c8683e'); p.rect(x, y, 15, 1, '#e08a58'); }
      p.rect(72, 10, 112, 30, INK); p.rect(74, 12, 108, 26, '#241d2c'); p.text('MOVE FAST', 92, 16, '#ff8ad0', 2); p.text('BREAK EXCEL', 106, 30, '#7fd0c4');
      for (const x of [30, 56, 226]) { p.rect(x, 0, 1, 12, INK); p.ell(x, 15, 5, 4, '#f7d774'); }
      p.rect(6, 52, 34, 44, INK); p.box(8, 54, 30, 40, '#59617a', '#8b95aa', '#3c4252'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.rect(11 + i * 7, 58 + j * 9, 4, 7, ['#4fc45a', '#f2b632', '#c9352c', '#7fd0c4'][(i + j) % 4]);
      desk(p, 98, ['#ecdcb6', '#c9b28a', '#8a7350']); crt(p, 112, 70, 'up'); mug(p, 152, 92); plant(p, 98, 90);
    },
    club(p) {
      p.rect(0, 0, W, 100, '#4a2d18'); for (let x = 0; x < W; x += 32) { p.rect(x, 0, 2, 96, '#2e1c0c'); p.box(x + 6, 62, 22, 30, '#573a1e', '#8a5f35', '#2e1c0c'); } p.rect(0, 56, W, 3, '#8a5f35');
      const r = MC.rng('books'), shelf = (x) => { p.rect(x, 6, 62, 50, INK); for (let j = 0; j < 3; j++) { p.rect(x + 2, 8 + j * 16, 58, 14, '#2e1c0c'); for (let i = x + 3; i < x + 57;) { const w = r.int(2, 4), h = r.int(8, 12); p.rect(i, 22 + j * 16 - h, w, h, r.pick(['#7f1c1e', '#23402f', '#35587c', '#b07a14', '#d8cfb2'])); i += w + (r.chance(0.2) ? 2 : 0); } } };
      shelf(6); shelf(188);
      p.rect(102, 4, 52, 48, INK); p.box(103, 5, 50, 46, '#d49a1c', '#f7d774', '#8a5d0c'); p.rect(108, 10, 40, 36, '#23402f'); p.ell(128, 24, 6, 8, '#e0b890'); p.rect(118, 33, 20, 13, '#1d1822'); p.rect(125, 33, 6, 8, '#f4f1e6'); p.rect(122, 15, 12, 4, '#c9ccd2'); p.rect(122, 27, 12, 3, '#c9ccd2');
      p.rect(0, 92, W, 8, '#7f1c1e'); p.rect(0, 92, W, 1, '#d49a1c'); desk(p, 98, ['#8a5f35', '#573a1e', '#2e1c0c']); p.rect(112, 74, 20, 6, '#2f6b45'); p.rect(112, 74, 20, 1, '#8ac08a'); p.rect(121, 80, 2, 14, '#f2b632'); p.rect(115, 94, 14, 3, '#f2b632'); paper(p, 150, 96, 4);
    },
    harbour(p) {
      p.rect(0, 0, W, 100, '#1d2a3c'); frameWin(p, 8, 10, 240, 62, (x, y, w, h) => {
        p.dither(x, y, w, h, '#10183a', '#4a6a8c'); p.poly([[x, y + 44], [x + 40, y + 22], [x + 84, y + 30], [x + 130, y + 14], [x + 180, y + 32], [x + 239, y + 24], [x + 239, y + 46], [x, y + 46]], '#16223a');
        skyline(p, y + 46, 'hk1', '#22385a', '#b9e4f0', x, x + w, 14, 34); skyline(p, y + 46, 'hk2', '#101c30', '#f7d774', x, x + w, 6, 20);
        p.rect(x + 150, y + 4, 8, 42, '#2f5a7c'); p.rect(x + 153, y - 0, 2, 5, '#b9e4f0'); for (let k = 8; k < 44; k += 4) p.rect(x + 151, y + k, 6, 1, '#b9e4f0');
        p.rect(x, y + 46, w, h - 46, '#12304a'); const r = MC.rng('harbour'); for (let k = 0; k < 70; k++) p.rect(r.int(x, x + w - 8), r.int(y + 47, y + h - 1), r.int(2, 7), 1, r.pick(['#4a86a4', '#f7d774', '#2a5674']));
        p.rect(x + 92, y + 50, 26, 4, '#2f6b45'); p.rect(x + 95, y + 47, 20, 3, '#f4f1e6'); p.rect(x + 103, y + 44, 4, 3, '#2f6b45'); }, '#8b95aa', 4);
      p.rect(0, 78, W, 22, '#16202e'); for (const [x, t, h, m] of [[22, 'HKG', 3, -5], [52, 'LDN', -5, 2], [206, 'NYC', 0, -6], [234, 'TYO', 5, 1]]) { p.ell(x, 83, 5, 5, '#f4f1e6'); p.line(x, 83, x + Math.sign(h) * 3, 83, INK); p.line(x, 83, x, 83 + Math.sign(m) * 4, INK); p.text(t, x - 5, 91, '#b9e4f0'); }
      desk(p, 98, ['#59617a', '#3c4252', '#1d2029']); crt(p, 94, 70, 'up'); crt(p, 130, 70, 'down'); mug(p, 168, 92);
    },
    corner(p) {
      p.rect(0, 0, W, 100, '#2a0c12'); frameWin(p, 6, 6, 160, 66, (x, y, w, h) => { p.dither(x, y, w, h, '#1a1024', '#c9432c'); skyline(p, y + h, 'cfo1', '#3a1426', '#f7a35c', x, x + w, 18, 52); skyline(p, y + h, 'cfo2', '#14080e', '#f7d774', x, x + w, 8, 28); }, '#59617a', 3);
      p.rect(0, 76, W, 24, '#1a070b'); p.rect(0, 76, W, 1, '#7f1c1e');
      p.rect(182, 6, 64, 22, INK); p.box(183, 7, 62, 20, '#d49a1c', '#f7d774', '#8a5d0c'); p.text('V. LEDGER', 197, 11, INK); p.text('CFO', 208, 18, INK);
      p.rect(196, 34, 36, 62, INK); p.rect(198, 36, 32, 44, '#3a4460'); p.rect(198, 36, 6, 44, '#59617a'); trophy(p, 206, 48); p.rect(198, 80, 32, 15, '#573a1e'); p.rect(206, 85, 16, 5, '#f2b632');
      desk(p, 96, ['#7f1c1e', '#4a0f18', '#24070b']); p.rect(104, 88, 40, 8, INK); p.rect(105, 89, 38, 6, '#f2b632'); p.text('THE BOSS', 109, 90, INK); paper(p, 76, 94, 7);
    },
    research(p) {
      p.rect(0, 0, W, 100, '#463a66'); p.rect(0, 0, W, 8, '#2f2548'); for (const x of [20, 92, 164, 226]) lamp(p, x, 4);
      frameWin(p, 10, 18, 236, 30, (x, y, w, h) => { p.dither(x, y, w, h, '#6a4a8c', '#f2a06a'); skyline(p, y + h, 'r', '#2f2548', '#f7d774', x, x + w, 6, 24); }, '#59617a', 5);
      p.rect(0, 62, W, 38, '#33294e');
      for (let x = 4; x < W; x += 52) { crt(p, x, 66, x % 104 < 52 ? 'up' : 'down'); p.rect(x + 34, 78, 14, 18, '#59617a'); }
      desk(p, 96, ['#8b95aa', '#59617a', '#3c4252']); paper(p, 130, 94, 8); paper(p, 34, 94, 4);
    },
    credit(p) {
      p.rect(0, 0, W, 100, '#23402f'); p.rect(0, 60, W, 40, '#182d21'); for (let x = 0; x < W; x += 32) { p.rect(x, 60, 1, 40, '#0f1f16'); p.box(x + 4, 66, 24, 26, '#1f3a2a', '#2f5a40', '#12241a'); }
      frameWin(p, 96, 10, 64, 40, (x, y, w, h) => { p.rect(x, y, w, h, '#0f1428'); skyline(p, y + h, 'c', '#1d2338', '#f7d774', x, x + w, 8, 30); p.ell(x + 12, y + 9, 4, 4, '#f4f1e6'); }, '#573a1e', 1);
      p.rect(14, 12, 60, 34, INK); p.box(16, 14, 56, 30, '#573a1e', '#8a5f35', '#2e1c0c'); p.rect(19, 17, 50, 24, '#f4f1e6'); p.text('GET MY', 32, 20, '#23402f'); p.text('MONEY', 34, 27, '#c9352c'); p.text('BACK', 36, 34, '#23402f');
      p.ell(206, 28, 14, 14, INK); p.ell(206, 28, 12, 12, '#f4f1e6'); p.line(206, 28, 206, 20, INK); p.line(206, 28, 212, 31, INK);
      desk(p, 96, ['#8a5f35', '#573a1e', '#2e1c0c']); crt(p, 112, 68, 'down'); p.rect(84, 74, 16, 5, '#4fc45a'); p.rect(84, 74, 16, 1, '#b4f0b0'); p.rect(91, 79, 2, 15, '#f2b632'); p.rect(86, 94, 12, 2, '#f2b632'); paper(p, 152, 94, 11);
    },
    warroom(p) {
      p.rect(0, 0, W, 100, '#b9cbe0'); p.rect(0, 74, W, 26, '#8aa2c0'); lamp(p, 30, 3); lamp(p, 117, 3); lamp(p, 204, 3);
      const board = (x, w) => { p.rect(x, 14, w, 52, INK); p.box(x + 1, 15, w - 2, 50, '#ffffff', '#8b95aa', '#8b95aa'); p.rect(x + 6, 66, w - 12, 2, '#59617a'); };
      board(8, 72); board(92, 72); board(176, 72);
      p.text('TV = ?', 20, 22, '#c9352c', 2); p.text('FCF', 34, 40, '#2f62b0'); p.line(22, 47, 58, 47, '#2f62b0'); p.text('WACC - G', 24, 50, '#2f62b0');
      p.text('TV', 112, 22, '#2f62b0', 4); p.rect(108, 46, 38, 2, '#c9352c'); p.text('87% OF EV', 110, 52, '#0b0a10');
      p.line(184, 58, 240, 58, '#0b0a10'); p.line(184, 20, 184, 58, '#0b0a10'); for (let i = 0; i < 52; i++) p.rect(186 + i, Math.round(56 - Math.pow(i / 9.2, 2)), 1, 2, '#c9352c'); p.text('G', 226, 44, '#2f62b0');
      desk(p, 96, ['#ecdcb6', '#c9b28a', '#8a7350']); crt(p, 112, 70, 'sheet'); mug(p, 88, 90); mug(p, 80, 90); mug(p, 98, 90); paper(p, 160, 94, 6);
    },
    bullpen(p) {
      p.rect(0, 0, W, 100, '#2a2238'); p.rect(0, 0, W, 7, '#1a1524'); for (const x of [16, 117, 218]) lamp(p, x, 4);
      frameWin(p, 6, 14, 244, 46, (x, y, w, h) => { p.dither(x, y, w, h, '#0f1230', '#5a2f5c'); skyline(p, y + h, 'm1', '#1a1a3a', '#f7d774', x, x + w, 14, 40); skyline(p, y + h, 'm2', '#0c0c20', '#f2a06a', x, x + w, 6, 22); }, '#8a5d0c', 4);
      p.rect(0, 66, W, 34, '#1f1830'); for (let x = 0; x < W; x += 64) { p.box(x, 72, 60, 24, '#4a3a6a', '#6a5592', '#2a2040'); }
      desk(p, 96, ['#d49a1c', '#8a5d0c', '#4a3006']); crt(p, 112, 68, 'up'); paper(p, 150, 94, 14); paper(p, 88, 94, 9); p.rect(176, 88, 14, 8, '#c9352c'); p.rect(178, 86, 10, 2, '#f4f1e6');
    },
    yacht(p) {
      p.dither(0, 0, W, 62, '#4fb0e0', '#c8ecf4'); p.ell(48, 20, 10, 10, '#fff2b8'); for (const [x, y, w] of [[150, 16, 34], [156, 12, 18], [214, 28, 28], [90, 30, 22]]) p.rect(x, y, w, 4, '#ffffff');
      p.rect(0, 62, W, 40, '#1f8a9c'); const r = MC.rng('sea'); for (let k = 0; k < 90; k++) p.rect(r.int(0, W), r.int(64, 98), r.int(4, 12), 1, r.chance(0.5) ? '#4fc0cc' : '#c8f4f0');
      p.poly([[176, 58], [236, 58], [228, 68], [184, 68]], '#ffffff'); p.rect(194, 50, 26, 8, '#e4e6ee'); p.rect(198, 52, 4, 3, '#17716a'); p.rect(206, 52, 4, 3, '#17716a'); p.rect(206, 36, 1, 14, INK);
      p.rect(0, 80, W, 3, '#ffffff'); p.rect(0, 83, W, 1, '#8b95aa'); for (let x = 6; x < W; x += 30) { p.rect(x, 80, 3, 18, '#ffffff'); p.rect(x + 3, 80, 1, 18, '#8b95aa'); }
      for (let y = 97; y < H; y += 6) { p.rect(0, y, W, 5, '#c98a4c'); p.rect(0, y, W, 1, '#e8b070'); p.rect(0, y + 5, W, 1, '#7d5128'); }
      p.rect(120, 78, 16, 20, INK); p.box(121, 79, 14, 18, '#d8e8f8', '#ffffff', '#8aa2c0'); p.rect(126, 68, 4, 11, '#2f6b45'); p.rect(127, 64, 2, 4, '#f2b632');
    },
    floor(p) {
      p.rect(0, 0, W, 100, '#1a1016'); p.dither(0, 0, W, 60, '#1a1016', '#3a1420');
      p.rect(0, 8, W, 12, INK); p.rect(0, 9, W, 10, '#2a0c12'); p.text('SELL -4.2%  MAX +18.0%  YOU -9.9%  SELL -7.1%', 4, 12, '#e8584c');
      for (const [x, k] of [[8, 'down'], [72, 'down'], [136, 'up'], [200, 'down']]) { p.rect(x - 2, 24, 52, 32, INK); p.rect(x, 26, 48, 28, '#17181f'); const c = k === 'up' ? '#4fc45a' : '#e8584c'; const r = MC.rng('b' + x); let y = k === 'up' ? 48 : 30; for (let i = 0; i < 11; i++) { const h = r.int(3, 9); p.rect(x + 2 + i * 4, y, 2, h, r.chance(0.7) ? c : '#8b95aa'); p.rect(x + 2 + i * 4, y - 2, 1, h + 4, c); y = Math.max(29, Math.min(44, y + (k === 'up' ? -r.int(0, 3) : r.int(0, 3)))); } }
      p.rect(0, 64, W, 36, '#120a10'); for (let x = 2; x < W; x += 37) crt(p, x, 68, x % 2 ? 'down' : 'up');
      desk(p, 96, ['#59617a', '#3c4252', '#1d2029']);
      for (const x of [112, 124, 136]) { p.box(x, 86, 8, 10, '#8a5f35', '#b98a56', '#573a1e'); p.rect(x - 1, 84, 10, 2, '#f4f1e6'); }
    },
    cup(p) {
      p.dither(0, 0, W, 100, '#16305a', '#c9352c'); for (let k = -4; k < 12; k++) p.poly([[128, 44], [k * 34 - 12, 144], [k * 34 + 4, 144]], '#e8584c');
      p.ell(128, 46, 34, 30, '#f7d774'); p.ell(128, 46, 30, 26, '#fff2b8');
      p.rect(88, 78, 80, 24, INK); p.box(89, 79, 78, 22, '#f4f1e6', '#ffffff', '#aab2c6'); p.text('CHAMPION', 112, 87, '#c9352c'); p.rect(0, 100, W, 44, '#2a0c12');
      trophy(p, 112, 24, 2);
      const r = MC.rng('conf'); for (let k = 0; k < 140; k++) p.rect(r.int(0, W), r.int(0, 100), 2, r.int(1, 2), r.pick(['#4fc45a', '#f2b632', '#ffffff', '#7fb0d8', '#f7b5ae']));
    },
  };
  function trophy(p, x, y, s = 1) {
    const g = (a, b, w, h, c) => p.rect(x + a * s, y + b * s, w * s, h * s, c);
    g(-1, 1, 18, 8, INK); g(2, -1, 12, 16, INK); g(5, 14, 6, 6, INK); g(1, 19, 14, 6, INK);
    g(0, 2, 2, 6, '#d49a1c'); g(14, 2, 2, 6, '#8a5d0c'); g(1, 7, 2, 1, '#d49a1c'); g(13, 7, 2, 1, '#8a5d0c');
    g(3, 0, 10, 10, '#f2b632'); g(4, 10, 8, 2, '#f2b632'); g(5, 12, 6, 2, '#d49a1c'); g(3, 0, 2, 9, '#fff2b8'); g(11, 0, 2, 10, '#b07a14');
    for (let j = 0; j < 3; j++) g(6, 2 + j * 3, 4, 1, '#8a5d0c'); g(8, 2, 0.5, 7, '#8a5d0c');
    g(7, 14, 2, 6, '#b07a14'); g(2, 20, 12, 4, '#573a1e'); g(2, 20, 12, 1, '#8a5f35');
  }
  const backCache = {};
  function backdrop(place) {
    if (backCache[place]) return backCache[place];
    const p = new Px(W, H).rect(0, 0, W, H, '#17181f');
    (PLACES[place] || PLACES.office)(p);
    return (backCache[place] = p.canvas());
  }
  // Small icons and repeating patterns for the interface.
  const ICONS = {
    star: ['....1....', '....1....', '...111...', '111111111', '.1111111.', '..11111..', '..11111..', '.111.111.', '.1.....1.'],
    arrow: ['22......', '2122....', '211122..', '21111122', '21111122', '211122..', '2122....', '22......'],
    check: ['.......1', '......11', '1....11.', '11..11..', '.1111...', '..11....'],
    lock: ['..111..', '.1...1.', '.1...1.', '1111111', '1112111', '1112111', '1111111'],
    mail: ['1111111111', '1211111121', '1121111211', '1112112111', '1111221111', '1111111111', '1111111111'],
  };
  const iconCache = {};
  function icon(name, c1, c2 = INK, cls = '') {
    const k = name + c1 + c2, g = ICONS[name];
    if (!iconCache[k]) { const p = new Px(g[0].length, g.length); g.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') p.set(x, y, ch === '1' ? c1 : c2); })); iconCache[k] = p.canvas().toDataURL(); }
    return `<img class="ico ${cls}" src="${iconCache[k]}" style="--iw:${g[0].length};--ih:${g.length}" alt="">`;
  }
  function pattern(a, b) { const p = new Px(4, 4).rect(0, 0, 4, 4, a); p.set(0, 0, b); p.set(2, 2, b); return `url(${p.canvas().toDataURL()})`; }
  function trophyUrl() { const p = new Px(18, 26); trophy(p, 1, 1); return p.canvas().toDataURL(); }

  Object.assign(MC, { sprite, spriteUrl, ava, tile, backdrop, trophyUrl, icon, pattern, PLACE_NAMES: Object.keys(PLACES), CAST_IDS: Object.keys(CAST), loadCast });
})(typeof globalThis !== 'undefined' ? globalThis : window);
