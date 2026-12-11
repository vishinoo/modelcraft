/* MODELCRAFT portraits: small hand-drawn SVG faces for every character. */
(function (G) {
  const MC = G.MC;
  const INK = '#1d1d1f';
  const eyes = (y = 28) => `<circle cx="27.5" cy="${y}" r="1.5" fill="${INK}"/><circle cx="36.5" cy="${y}" r="1.5" fill="${INK}"/>`;
  function face({ bg, skin, back = '', body, front = '', feat = eyes(), mouth = '', neck = true }) {
    return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="64" height="64" fill="${bg}"/>${back}
      ${neck ? `<rect x="27" y="36" width="10" height="10" fill="${skin}"/><rect x="27" y="36" width="10" height="4" fill="#000" opacity=".12"/>` : ''}
      ${body}
      <ellipse cx="32" cy="28" rx="11.5" ry="13" fill="${skin}"/>
      ${feat}${mouth}${front}</svg>`;
  }
  const torso = (fill) => `<path d="M6 64c1-12 11-19 26-19s25 7 26 19z" fill="${fill}"/>`;

  const P = {
    founder: () => face({
      bg: '#e0582f', skin: '#f1c7a0',
      body: torso('#3d4451') + '<path d="M20 46q12 9 24 0" fill="none" stroke="#2a2f39" stroke-width="2"/><path d="M28 50v8M36 50v8" stroke="#e5e7eb" stroke-width="1.5"/>',
      feat: '<path d="M25 28.5q2.5-1.5 5 0M34 28.5q2.5-1.5 5 0" fill="none" stroke="#1d1d1f" stroke-width="1.6"/><path d="M22 33q10 13 20 0q-1 9-10 9t-10-9z" fill="#8a6a50" opacity=".35"/>',
      mouth: '<path d="M27 34q5 5 10 0z" fill="#fff" stroke="#3b2414" stroke-width="1"/>',
      front: '<path d="M20.5 25c0-8 5-12.5 11.5-12.5S43.5 17 43.5 25c-7-2-16-2-23 0z" fill="#1f2937"/><path d="M21 21c-4 0-7.5 1-9 3 3 1.2 6.5 1.2 9.5 0z" fill="#111827"/><rect x="42.5" y="29" width="2.4" height="5" rx="1.2" fill="#fff"/>',
    }),
    research: () => face({
      bg: '#8a3ffc', skin: '#e8b896',
      back: '<path d="M17 31c0-12 6-19 15-19s15 7 15 19v11H17z" fill="#1f1a17"/>',
      body: torso('#26262b') + '<path d="M27 45l5 9 5-9z" fill="#f3f3f3"/>' +
        [[26, 46.5], [29, 48], [32, 48.6], [35, 48], [38, 46.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff"/>`).join(''),
      feat: eyes(28) + '<path d="M23.5 22.8l6-1.6M34 21.5q3.5-2.4 7 0" fill="none" stroke="#1f1a17" stroke-width="1.5"/>',
      mouth: '<path d="M28.5 35.2q3.5 2.2 7 0q-3.5-1.2-7 0z" fill="#b3263e"/>',
      front: '<path d="M20.3 25c2-7.5 7-10.5 11.7-10.5s9.7 3 11.7 10.5c-6-3.2-9.7-4.2-11.7-4.2s-5.7 1-11.7 4.2z" fill="#1f1a17"/>' +
        '<g fill="none" stroke="#111" stroke-width="1.6"><rect x="23" y="25" width="8" height="6" rx="1.5"/><rect x="33" y="25" width="8" height="6" rx="1.5"/><path d="M31 27.5h2"/></g>',
    }),
    credit: () => face({
      bg: '#2b7a4b', skin: '#e7b48f',
      body: torso('#1e2a44') + '<path d="M26 45l6 10 6-10z" fill="#f3f3f3"/><path d="M30.5 46h3l1 3-2.5 9-2.5-9z" fill="#c12a2a"/>',
      feat: eyes(28.5) + '<path d="M23.5 24.5l5.5 1.6M40.5 24.5l-5.5 1.6" stroke="#4b4f56" stroke-width="2"/>',
      mouth: '<path d="M24.5 33.5q3.8-3.2 7.5-1q3.7-2.2 7.5 1q-3.2 2.2-7.5 0q-4.3 2.2-7.5 0z" fill="#6b6f76"/><path d="M29 38q3-1.6 6 0" fill="none" stroke="#5b2a1f" stroke-width="1.2"/>',
      front: '<rect x="19.8" y="23" width="3.2" height="9" rx="1.6" fill="#8a8f98"/><rect x="41" y="23" width="3.2" height="9" rx="1.6" fill="#8a8f98"/><ellipse cx="28" cy="18.5" rx="3.2" ry="1.4" fill="#fff" opacity=".35"/>',
    }),
    valuation: () => face({
      bg: '#1f6feb', skin: '#f0cfb2',
      back: '<path d="M16 27c-2.5-6 1.5-9.5 4-9.5-1-5 4-8.5 7.5-6.5 2-4 8-4 10 0 3.5-2 8.5 1.5 7.5 6.5 3 0 6.5 3.5 4 9.5-2-1-4-1-5 1-1-7.5-7-11.5-12-11.5s-11 4-12 11.5c-1-2-3-2-4-1z" fill="#eef0f3"/>',
      body: torso('#8b5e3c') + '<path d="M27 45l5 7 5-7z" fill="#f3f3f3"/><path d="M26.5 46l5.5 2.8-5.5 2.8zM37.5 46L32 48.8l5.5 2.8z" fill="#c12a2a"/><circle cx="32" cy="48.8" r="1.4" fill="#8f1d1d"/>',
      feat: eyes(28) + '<path d="M21.5 31c1 8 5 12.5 10.5 12.5S41.5 39 42.5 31c-3 3-6 4-10.5 4s-7.5-1-10.5-4z" fill="#eef0f3"/><g fill="none" stroke="#333" stroke-width="1.5"><circle cx="27.5" cy="28" r="4"/><circle cx="36.5" cy="28" r="4"/><path d="M31.5 28h1"/></g>',
      mouth: '<ellipse cx="32" cy="36.2" rx="2.1" ry="1.7" fill="#5b2a1f"/>',
    }),
    banker: () => face({
      bg: '#b8860b', skin: '#c98c63',
      body: torso('#f5f5f5') + '<path d="M28.5 45l3.5 6 3.5-6z" fill="#c98c63"/><path d="M25.5 45l6.5 5.5 6.5-5.5" fill="none" stroke="#c8c8c8" stroke-width="1.2"/><path d="M22.5 47.5l4 16.5M41.5 47.5l-4 16.5" stroke="#c12a2a" stroke-width="3"/>',
      feat: '<path d="M25 28.5q2.5-1.5 5 0M34 28.5q2.5-1.5 5 0" fill="none" stroke="#1d1d1f" stroke-width="1.6"/><path d="M24 23.5q3-1.5 6 0M34 23.5q3-1.5 6 0" fill="none" stroke="#111" stroke-width="1.4"/>',
      mouth: '<path d="M25.5 33q6.5 7 13 0z" fill="#fff" stroke="#5b2a1f" stroke-width="1"/><path d="M27 34.5h10" stroke="#ddd" stroke-width=".6"/>',
      front: '<path d="M20.5 25c0-8 5-12.5 11.5-12.5S43.5 17 43.5 25c-1.5-4.5-5.5-7-11.5-7S22 20.5 20.5 25z" fill="#111"/><path d="M25 16.5q7-3 14 0" fill="none" stroke="#777" stroke-width="1"/>',
    }),
    pe: () => face({
      bg: '#0f766e', skin: '#f3d2b5',
      body: torso('#bcd4f2') + '<path d="M6 64c1-12 11-19 21-19l1 19zM58 64c-1-12-11-19-21-19l-1 19z" fill="#5b6270"/><rect x="40" y="53" width="7" height="2.2" fill="#e5e7eb"/>',
      feat: eyes(28.5),
      mouth: '<path d="M28 35.2q4 2.2 8-1.2" fill="none" stroke="#5b2a1f" stroke-width="1.4"/>',
      front: '<path d="M20.5 26.5c-1.2-9 4.8-14 11.5-14 6.3 0 11.5 3.2 11.5 9.4-4.3-3-9.3-4.2-13.5-2.2-4 1-6.8 3.2-9.5 6.8z" fill="#e2b84f"/><g fill="#1b1b1b"><rect x="22.5" y="14.5" width="8.5" height="4.2" rx="2.1"/><rect x="33" y="14.5" width="8.5" height="4.2" rx="2.1"/><rect x="30.5" y="15.8" width="3" height="1.2"/></g>',
    }),
    fund: () => face({
      bg: '#c12a2a', skin: '#b77b57', neck: false,
      body: torso('#141414') + '<rect x="25.5" y="37" width="13" height="10" rx="3.5" fill="#222"/>',
      feat: eyes(28.5) + '<path d="M23.8 24.5l5.6 2M40.2 24.5l-5.6 2" stroke="#1b1b1b" stroke-width="2.2"/><path d="M25.5 31.2q2 1 4 0M34.5 31.2q2 1 4 0" fill="none" stroke="#6b4129" stroke-width="1"/>',
      mouth: '<path d="M28.5 36.5h7" stroke="#3b2414" stroke-width="1.6"/>',
      front: '<path d="M20.5 25c0-8 5-12.5 11.5-12.5S43.5 17 43.5 25c-3-4-7-5-11.5-5s-8.5 1-11.5 5z" fill="#2b2b2b"/><path d="M19.6 28c0-10 5-15.5 12.4-15.5S44.4 18 44.4 28" fill="none" stroke="#4a4a4a" stroke-width="2"/><rect x="17.5" y="26" width="4.4" height="7.5" rx="1.6" fill="#333"/><path d="M19.6 33.5q1.5 6 8.5 6" fill="none" stroke="#4a4a4a" stroke-width="1.5"/><circle cx="28.3" cy="39.5" r="1.4" fill="#333"/>',
    }),
    you: () => face({
      bg: '#2f6fed', skin: '#e9bd99',
      body: torso('#f4f6fb') + '<path d="M26 45l6 12 6-12" fill="none" stroke="#ffc83d" stroke-width="2"/><rect x="29.3" y="56" width="5.4" height="7" fill="#fff" stroke="#9aa3b2"/>',
      feat: eyes(28.5) + '<path d="M25.5 31q2 1 4 0M34.5 31q2 1 4 0" fill="none" stroke="#a06d4d" stroke-width="1"/>',
      mouth: '<path d="M29 35.5q3 1.8 6 0" fill="none" stroke="#5b2a1f" stroke-width="1.3"/>',
      front: '<path d="M20.3 26.5c-1.2-9.5 5-14.5 11.7-14.5s13 5 11.7 14.5l-2-4-3 2.2-1.2-4.2-4 2.2-2-3.2-3 3.2-3-2.2-1 4-3.2-2z" fill="#5a3a22"/>',
    }),
  };

  const cache = {};
  MC.avatar = (id) => {
    if (cache[id]) return cache[id];
    const f = P[id];
    return (cache[id] = f ? f() : null);
  };
  // Generic phone-contact tile for one-off characters (Mom, IT, Calendar...).
  MC.initialTile = (letter, bg) => `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="${bg}"/><text x="32" y="43" text-anchor="middle" font-family="Archivo, system-ui, sans-serif" font-weight="800" font-size="30" fill="#fff">${letter}</text></svg>`;
})(typeof globalThis !== 'undefined' ? globalThis : window);
