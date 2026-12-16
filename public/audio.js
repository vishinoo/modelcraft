/* MODELCRAFT sound: chip effects and three short original loops, synthesised with Web Audio. */
(function (G) {
  const MC = G.MC;
  let ac = null, out = null, musicOut = null, level = 'all'; // all | sfx | off
  let timer = 0, track = null, step = 0, nextAt = 0;

  function ready() {
    if (level === 'off') return false;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      out = ac.createGain(); out.gain.value = 0.16; out.connect(ac.destination);
      musicOut = ac.createGain(); musicOut.gain.value = 0.055; musicOut.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }
  function tone(f, at, dur, { type = 'square', vol = 1, to, dest = out } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(vol, at); g.gain.setValueAtTime(vol, at + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest); o.start(at); o.stop(at + dur + 0.02);
  }
  let noiseBuf = null;
  function noise(at, dur, vol, dest = out) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v; } }
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = noiseBuf; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    s.connect(g).connect(dest); s.start(at); s.stop(at + dur);
  }
  const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const run = (notes, gap, dur, o) => { const t = ac.currentTime; notes.forEach((n, i) => tone(N(n), t + i * gap, dur, o)); };

  const FX = {
    move: () => tone(520, ac.currentTime, 0.045, { vol: 0.5 }),
    pick: () => run([72, 79], 0.06, 0.08, { vol: 0.7 }),
    back: () => run([67, 60], 0.06, 0.08, { vol: 0.6 }),
    blipA: () => tone(380 + Math.random() * 40, ac.currentTime, 0.025, { vol: 0.28 }),
    blipB: () => tone(210 + Math.random() * 30, ac.currentTime, 0.03, { vol: 0.32 }),
    hit: () => { noise(ac.currentTime, 0.12, 0.7); tone(640, ac.currentTime, 0.12, { to: 180, vol: 0.7 }); },
    combo: () => { noise(ac.currentTime, 0.16, 0.8); run([72, 76, 79, 84], 0.045, 0.07, { vol: 0.8 }); },
    hurt: () => { noise(ac.currentTime, 0.1, 0.35); tone(160, ac.currentTime, 0.14, { to: 70, vol: 0.5 }); },
    wrong: () => run([50, 46], 0.09, 0.12, { vol: 0.7, type: 'sawtooth' }),
    good: () => run([76, 83], 0.07, 0.1, { vol: 0.6 }),
    mail: () => run([76, 80, 83, 88], 0.08, 0.1, { vol: 0.6 }),
    text: () => run([86, 86], 0.09, 0.05, { vol: 0.4 }),
    count: () => tone(330, ac.currentTime, 0.14, { vol: 0.8 }),
    go: () => tone(660, ac.currentTime, 0.4, { vol: 0.9 }),
    win: () => run([67, 67, 67, 72, 76, 79, 76, 79, 84], 0.1, 0.12, { vol: 0.8 }),
    lose: () => run([60, 58, 55, 51, 48], 0.17, 0.2, { vol: 0.8, type: 'triangle' }),
  };
  function sfx(name) { if (ready()) FX[name](); }

  // Loops: one character per sixteenth. Lead and bass are note lists (0 = rest), drums: k s h .
  const TRACKS = {
    title: { bpm: 116, lead: [72, 0, 0, 76, 0, 0, 79, 0, 77, 0, 76, 0, 74, 0, 0, 0, 71, 0, 0, 74, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 0, 0, 69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 71, 0, 0, 0, 67, 0, 71, 0, 74, 0, 77, 0, 76, 0, 0, 0, 72, 0, 0, 0],
      bass: [48, 0, 55, 0, 48, 0, 55, 0, 48, 0, 55, 0, 48, 0, 55, 0, 43, 0, 50, 0, 43, 0, 50, 0, 43, 0, 50, 0, 43, 0, 50, 0, 45, 0, 52, 0, 45, 0, 52, 0, 45, 0, 52, 0, 45, 0, 52, 0, 43, 0, 50, 0, 43, 0, 50, 0, 48, 0, 55, 0, 48, 0, 43, 0], drum: 'k.h.s.h.' },
    desk: { bpm: 88, lead: [0, 0, 64, 0, 67, 0, 71, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 62, 0, 65, 0, 69, 0, 0, 0, 67, 0, 0, 0, 0, 0],
      bass: [40, 0, 0, 0, 47, 0, 0, 0, 40, 0, 0, 0, 47, 0, 0, 0, 38, 0, 0, 0, 45, 0, 0, 0, 43, 0, 0, 0, 47, 0, 0, 0], drum: 'k...h...' },
    battle: { bpm: 146, lead: [69, 0, 69, 72, 0, 69, 0, 76, 0, 74, 72, 0, 71, 0, 72, 0, 67, 0, 67, 71, 0, 67, 0, 74, 0, 72, 71, 0, 69, 0, 71, 0, 65, 0, 65, 69, 0, 65, 0, 72, 0, 71, 69, 0, 67, 0, 69, 0, 68, 0, 71, 0, 76, 0, 80, 0, 76, 0, 74, 0, 71, 0, 68, 0],
      bass: [45, 45, 0, 45, 45, 0, 45, 0, 45, 45, 0, 45, 45, 0, 45, 0, 43, 43, 0, 43, 43, 0, 43, 0, 43, 43, 0, 43, 43, 0, 43, 0, 41, 41, 0, 41, 41, 0, 41, 0, 41, 41, 0, 41, 41, 0, 41, 0, 40, 40, 0, 40, 40, 0, 40, 0, 40, 40, 0, 40, 44, 0, 47, 0], drum: 'k.hhs.h.' },
  };
  function pump() {
    if (!track || !ac || ac.state !== 'running') return;
    const T = TRACKS[track], d = 60 / T.bpm / 4;
    if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
    while (nextAt < ac.currentTime + 0.25) {
      const l = T.lead[step % T.lead.length], b = T.bass[step % T.bass.length], k = T.drum[step % T.drum.length];
      if (l) tone(N(l), nextAt, d * 1.6, { vol: 0.6, dest: musicOut });
      if (b) tone(N(b), nextAt, d * 1.5, { vol: 1.5, type: 'triangle', dest: musicOut });
      if (k === 'k') tone(120, nextAt, 0.09, { to: 40, vol: 1.2, type: 'triangle', dest: musicOut });
      if (k === 's') noise(nextAt, 0.1, 0.7, musicOut);
      if (k === 'h') noise(nextAt, 0.03, 0.35, musicOut);
      nextAt += d; step++;
    }
  }
  function music(name) {
    if (track === name) return;
    track = name; step = 0; nextAt = 0;
    clearInterval(timer);
    if (name && level === 'all') timer = setInterval(pump, 60);
  }
  function setLevel(l) {
    level = l;
    const t = track; track = null; clearInterval(timer);
    if (musicOut) musicOut.gain.value = l === 'all' ? 0.055 : 0;
    music(t);
    ready();
  }
  // Browsers only allow sound after a click or key press.
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, ready, { capture: true });
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ready(); });

  MC.audio = { sfx, music, setLevel };
})(window);
