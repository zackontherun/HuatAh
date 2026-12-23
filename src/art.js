/* Huat Ah! art: small inline SVG drawings. All original. */
var Art = (() => {
  const svg = (inner, vb = '0 0 40 40') => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  const TOKENS = [
    { name: 'Durian Dan', vibe: 'cute', line: 'King of fruits, king of rent.', color: '#5f9e2f', g: `<circle cx="20" cy="20" r="19" fill="#5f9e2f"/><g fill="#a7d36b">${[...Array(12)].map((_, k) => { const a = k * Math.PI / 6, x = 20 + Math.cos(a) * 13, y = 21 + Math.sin(a) * 12; return `<path d="M${x - 3} ${y + 2}L${x} ${y - 4}L${x + 3} ${y + 2}Z"/>`; }).join('')}</g><ellipse cx="20" cy="21" rx="9" ry="8" fill="#c4e27a"/><path d="M20 12v-6" stroke="#6b4a1f" stroke-width="3" stroke-linecap="round"/><circle cx="17" cy="20" r="1.6" fill="#2d3b12"/><circle cx="23" cy="20" r="1.6" fill="#2d3b12"/><path d="M17 24q3 2 6 0" stroke="#2d3b12" stroke-width="1.4" fill="none"/>` },
    { name: 'Kopi Kaki', vibe: 'cute', line: 'Runs on kopi peng.', color: '#8b5a2b', g: `<circle cx="20" cy="20" r="19" fill="#8b5a2b"/><path d="M11 16h16l-2 14a3 3 0 0 1-3 2.5h-6a3 3 0 0 1-3-2.5z" fill="#fff"/><path d="M27 19h2.5a3 3 0 0 1 0 6H26" stroke="#fff" stroke-width="2.2" fill="none"/><path d="M12 17h14v3H12z" fill="#c78b4a"/><path d="M16 13q-2-3 0-5M21 13q-2-3 0-5" stroke="#f3dcc0" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="16.5" cy="24" r="1.5" fill="#3b2414"/><circle cx="21.5" cy="24" r="1.5" fill="#3b2414"/><path d="M17 27.5q2 1.6 4 0" stroke="#3b2414" stroke-width="1.3" fill="none" stroke-linecap="round"/>` },
    { name: 'Otter Ollie', vibe: 'cute', line: 'Has a family in every river.', color: '#6d4c35', g: `<circle cx="20" cy="20" r="19" fill="#3aa0c8"/><circle cx="11" cy="12" r="4" fill="#7a5238"/><circle cx="29" cy="12" r="4" fill="#7a5238"/><ellipse cx="20" cy="21" rx="12" ry="11" fill="#7a5238"/><ellipse cx="20" cy="25" rx="8" ry="6" fill="#e8cfa8"/><circle cx="15.5" cy="19" r="2" fill="#1d1d1d"/><circle cx="24.5" cy="19" r="2" fill="#1d1d1d"/><ellipse cx="20" cy="22.5" rx="2.6" ry="1.8" fill="#1d1d1d"/><path d="M20 24v2M17 27q3 2 6 0" stroke="#1d1d1d" stroke-width="1.2" fill="none"/>` },
    { name: 'Chilli Crabby', vibe: 'cool', line: 'Spicy deals only.', color: '#d8342a', g: `<circle cx="20" cy="20" r="19" fill="#f6b23a"/><path d="M8 15q-3-6 3-8q-1 4 2 5zM32 15q3-6-3-8q1 4-2 5z" fill="#d8342a"/><ellipse cx="20" cy="23" rx="11" ry="8" fill="#d8342a"/><path d="M10 27l-4 4M30 27l4 4M12 30l-3 4M28 30l3 4" stroke="#d8342a" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.4" fill="#fff"/><circle cx="24" cy="16" r="2.4" fill="#fff"/><circle cx="16" cy="16" r="1.1" fill="#222"/><circle cx="24" cy="16" r="1.1" fill="#222"/><path d="M16 25q4 3 8 0" stroke="#7a1410" stroke-width="1.5" fill="none"/>` },
    { name: 'Lucky Ang Bao', vibe: 'cute', line: 'Huat every single roll.', color: '#c8102e', g: `<circle cx="20" cy="20" r="19" fill="#ffd54a"/><rect x="11" y="7" width="18" height="26" rx="2.5" fill="#c8102e"/><path d="M11 13l9 6 9-6" fill="#a50c24"/><circle cx="20" cy="22" r="5" fill="#ffd54a"/><path d="M18 22h4M20 20v4" stroke="#c8102e" stroke-width="1.6"/><circle cx="16.5" cy="10.5" r="1.4" fill="#ffd54a"/><circle cx="23.5" cy="10.5" r="1.4" fill="#ffd54a"/><path d="M17 29.5q3 2 6 0" stroke="#ffd54a" stroke-width="1.4" fill="none" stroke-linecap="round"/>` },
    { name: 'MRT Mo', vibe: 'cool', line: 'Never late. Mostly.', color: '#20639b', g: `<circle cx="20" cy="20" r="19" fill="#20639b"/><rect x="10" y="8" width="20" height="21" rx="5" fill="#eef3f7"/><rect x="13" y="11" width="14" height="8" rx="2" fill="#2b3a4a"/><circle cx="17" cy="15" r="2" fill="#fff"/><circle cx="23" cy="15" r="2" fill="#fff"/><circle cx="17.4" cy="15.4" r="1" fill="#111"/><circle cx="23.4" cy="15.4" r="1" fill="#111"/><path d="M10 22h20" stroke="#e23b3b" stroke-width="3"/><circle cx="14.5" cy="25.5" r="1.6" fill="#ffd54a"/><circle cx="25.5" cy="25.5" r="1.6" fill="#ffd54a"/><path d="M14 29l-3 4M26 29l3 4" stroke="#eef3f7" stroke-width="2"/>` },
    { name: 'Lion Pup', vibe: 'cool', line: 'Roars at bad prices.', color: '#e8902a', g: `<circle cx="20" cy="20" r="19" fill="#e8443a"/>${[...Array(10)].map((_, k) => { const a = k * Math.PI / 5; return `<circle cx="${(20 + Math.cos(a) * 12).toFixed(1)}" cy="${(21 + Math.sin(a) * 12).toFixed(1)}" r="5" fill="#e8902a"/>`; }).join('')}<circle cx="12.5" cy="12.5" r="3.5" fill="#ffd27a"/><circle cx="27.5" cy="12.5" r="3.5" fill="#ffd27a"/><circle cx="20" cy="21" r="10" fill="#ffd27a"/><rect x="11.5" y="16.5" width="7.5" height="5" rx="2.2" fill="#111"/><rect x="21" y="16.5" width="7.5" height="5" rx="2.2" fill="#111"/><path d="M19 18.5h2" stroke="#111" stroke-width="1.4"/><path d="M13 17.5l2.5 0" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M22.5 17.5l2.5 0" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M18.5 24h3l-1.5 1.8z" fill="#7a3b12"/><path d="M17 27q3 2 6 0" stroke="#7a3b12" stroke-width="1.4" fill="none" stroke-linecap="round"/>` },
    { name: 'Shades Cat', vibe: 'cool', line: 'Too cool to pay rent.', color: '#6b5bd6', g: `<circle cx="20" cy="20" r="19" fill="#6b5bd6"/><path d="M9 17L11 5l8 7zM31 17L29 5l-8 7z" fill="#9aa3ad"/><path d="M11.5 13L12 8l3.5 3zM28.5 13L28 8l-3.5 3z" fill="#f2a7b8"/><ellipse cx="20" cy="22" rx="12" ry="10.5" fill="#9aa3ad"/><ellipse cx="20" cy="26.5" rx="5.5" ry="3.8" fill="#e6e9ec"/><rect x="11.5" y="16.5" width="7.5" height="5" rx="2.2" fill="#111"/><rect x="21" y="16.5" width="7.5" height="5" rx="2.2" fill="#111"/><path d="M19 18.5h2" stroke="#111" stroke-width="1.4"/><path d="M13 17.5l2.5 0" stroke="#fff" stroke-width="1" opacity=".7"/><path d="M22.5 17.5l2.5 0" stroke="#fff" stroke-width="1" opacity=".7"/><ellipse cx="20" cy="24.6" rx="1.5" ry="1" fill="#e87a95"/><path d="M18 27.5q2 1.4 4 0M8 24h6M8 27l6-1.5M32 24h-6M32 27l-6-1.5" stroke="#4a4f57" stroke-width="1" fill="none" stroke-linecap="round"/>` },
    { name: 'Robo Ah Bot', vibe: 'cool', line: 'Calculated. Kiasu. Unstoppable.', color: '#1f9d8a', g: `<circle cx="20" cy="20" r="19" fill="#1f9d8a"/><path d="M20 6v5" stroke="#dfe6ee" stroke-width="2"/><circle cx="20" cy="5.5" r="2.2" fill="#ff5a5a"/><rect x="6" y="17" width="4" height="7" rx="1.5" fill="#aab6c3"/><rect x="30" y="17" width="4" height="7" rx="1.5" fill="#aab6c3"/><rect x="9" y="10.5" width="22" height="20" rx="5" fill="#dfe6ee"/><rect x="12" y="14" width="16" height="10" rx="3" fill="#1b2a3a"/><circle cx="16.5" cy="19" r="2.2" fill="#5ff0ff"/><circle cx="23.5" cy="19" r="2.2" fill="#5ff0ff"/><path d="M16 27.5h8" stroke="#8a97a5" stroke-width="1.6" stroke-linecap="round"/><path d="M18 27.5v-1M20 27.5v-1M22 27.5v-1" stroke="#8a97a5" stroke-width="1"/>` },
    { name: 'Kaya Toast', vibe: 'cute', line: 'Soft-boiled and sweet.', color: '#c98a3e', g: `<circle cx="20" cy="20" r="19" fill="#7cc6e8"/><path d="M10 17a6.5 6.5 0 0 1 4-10h12a6.5 6.5 0 0 1 4 10v15H10z" fill="#c98a3e"/><path d="M12.5 17.5a4.5 4.5 0 0 1 2.5-8h10a4.5 4.5 0 0 1 2.5 8V30h-15z" fill="#f6d79a"/><rect x="12.5" y="20.5" width="15" height="3" fill="#7bb24a"/><circle cx="17" cy="16" r="1.5" fill="#3b2a14"/><circle cx="23" cy="16" r="1.5" fill="#3b2a14"/><circle cx="14.5" cy="18" r="1.3" fill="#ff9fb0" opacity=".8"/><circle cx="25.5" cy="18" r="1.3" fill="#ff9fb0" opacity=".8"/><path d="M17.5 26q2.5 2 5 0" stroke="#3b2a14" stroke-width="1.4" fill="none" stroke-linecap="round"/>` },
    { name: 'Boba Bubs', vibe: 'cute', line: 'Half sugar, full hustle.', color: '#e9c9a0', g: `<circle cx="20" cy="20" r="19" fill="#f39bb8"/><path d="M22 13L25 3" stroke="#3a8fd6" stroke-width="3" stroke-linecap="round"/><path d="M12 13h16l-2 19a2 2 0 0 1-2 1.8h-8a2 2 0 0 1-2-1.8z" fill="#e9c9a0"/><rect x="11" y="11" width="18" height="3" rx="1.5" fill="#fff"/><circle cx="16" cy="30" r="1.6" fill="#3b2416"/><circle cx="19" cy="31" r="1.6" fill="#3b2416"/><circle cx="22" cy="30" r="1.6" fill="#3b2416"/><circle cx="24.5" cy="31" r="1.4" fill="#3b2416"/><circle cx="17" cy="20" r="1.5" fill="#3b2416"/><circle cx="23" cy="20" r="1.5" fill="#3b2416"/><circle cx="15" cy="22.5" r="1.3" fill="#ff7fa0" opacity=".7"/><circle cx="25" cy="22.5" r="1.3" fill="#ff7fa0" opacity=".7"/><path d="M18 23.5q2 1.6 4 0" stroke="#3b2416" stroke-width="1.3" fill="none" stroke-linecap="round"/>` },
    { name: 'Chope Tissue', vibe: 'cute', line: 'This square is taken.', color: '#cbd5df', g: `<circle cx="20" cy="20" r="19" fill="#ffd54a"/><rect x="8.5" y="13" width="23" height="18" rx="3.5" fill="#fff" stroke="#b7c3cf" stroke-width="1.2"/><path d="M14.5 15q5.5-9 11 0z" fill="#fff" stroke="#b7c3cf" stroke-width="1.2"/><ellipse cx="20" cy="15.5" rx="6" ry="1.4" fill="#e2e8ee"/><circle cx="16" cy="22" r="1.6" fill="#333"/><circle cx="24" cy="22" r="1.6" fill="#333"/><circle cx="13" cy="25" r="1.5" fill="#ff9fb0" opacity=".75"/><circle cx="27" cy="25" r="1.5" fill="#ff9fb0" opacity=".75"/><path d="M17.5 25.5q2.5 2 5 0" stroke="#333" stroke-width="1.4" fill="none" stroke-linecap="round"/>` },
  ];
  const token = (i) => svg(TOKENS[i].g);
  // Reel symbols for the jackpot machine
  const luck = (k) => svg({
    eight: () => '<circle cx="20" cy="20" r="18" fill="#d3122c" stroke="#ffc21a" stroke-width="3"/><path d="M20 9a5.6 5.6 0 0 1 3.4 10A6.6 6.6 0 1 1 16.6 19 5.6 5.6 0 0 1 20 9zm0 3.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm0 8.2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="#ffd54a" fill-rule="evenodd"/>',
    durian: () => TOKENS[0].g,
    angbao: () => ICON.ang(),
    orange: () => '<circle cx="20" cy="23" r="13.5" fill="#f58a1f"/><circle cx="16" cy="19" r="4" fill="#ffb75e" opacity=".8"/><path d="M20 11q1-6 9-7-1 7-9 7z" fill="#3f9b46"/><path d="M20 12V8" stroke="#6b4423" stroke-width="2" stroke-linecap="round"/>',
    kopi: () => ICON.kopi(),
  }[k]());

  const hdb = (c) => `<rect x="9" y="8" width="22" height="26" rx="1" fill="${c}"/><rect x="9" y="8" width="22" height="4" fill="#00000022"/>${[13, 18, 23, 28].map((y) => [12, 18, 24].map((x) => `<rect x="${x}" y="${y}" width="4" height="3" fill="#fff9e8"/>`).join('')).join('')}<rect x="17" y="30" width="6" height="4" fill="#5b3b25"/>`;
  const condo = (c) => `<rect x="14" y="3" width="12" height="32" rx="1.5" fill="${c}"/><rect x="5" y="15" width="9" height="20" fill="${c}" opacity=".7"/><path d="M14 3l6-3 6 3" fill="${c}"/>${[7, 11, 15, 19, 23, 27].map((y) => `<rect x="16" y="${y}" width="8" height="2.2" fill="#dff4ff"/>`).join('')}${[18, 23, 28].map((y) => `<rect x="7" y="${y}" width="5" height="2" fill="#dff4ff"/>`).join('')}`;
  const gcb = (c) => `<path d="M4 20L20 8l16 12z" fill="#8c3b2a"/><rect x="8" y="19" width="24" height="15" fill="${c}"/><rect x="11" y="23" width="5" height="5" fill="#fff9e8"/><rect x="24" y="23" width="5" height="5" fill="#fff9e8"/><rect x="18" y="25" width="5" height="9" fill="#5b3b25"/><circle cx="35" cy="28" r="4" fill="#2f8f4e"/><rect x="34" y="31" width="2" height="4" fill="#5b3b25"/>`;
  const ICON = {
    jacket: () => `<path d="M12 8l8 4 8-4 7 5-2 21H7L5 13z" fill="#1d1d1f"/><path d="M12 8l8 9 8-9" fill="none" stroke="#3a3a3e" stroke-width="2"/><path d="M20 17v17" stroke="#3a3a3e" stroke-width="1.5"/><path d="M16 12l4 5 4-5-4-2z" fill="#2b2b2f"/><path d="M9 15q2 1 2 5M31 15q-2 1-2 5" stroke="#4a4a50" stroke-width="1.2" fill="none"/><path d="M14 22l3 1M26 22l-3 1" stroke="#6a6a72" stroke-width="1.2"/><rect x="23.5" y="25" width="5" height="3" rx=".6" fill="#76b900"/>`,
    news: () => `<rect x="5" y="8" width="26" height="25" rx="2" fill="#fff" stroke="#333" stroke-width="1.5"/><path d="M31 13h4v17a3 3 0 0 1-3 3h-1" fill="#eee" stroke="#333" stroke-width="1.5"/><rect x="9" y="12" width="18" height="5" fill="#c8102e"/><path d="M9 21h8M9 24h8M9 27h8M20 21h7M20 24h7M20 27h7" stroke="#555" stroke-width="1.4"/>`,
    hdb, condo, gcb,
    mrt: (c) => `<rect x="9" y="6" width="22" height="24" rx="6" fill="#f5f7fa" stroke="${c}" stroke-width="2.5"/><rect x="12" y="10" width="16" height="8" rx="2" fill="#2b3a4a"/><path d="M9 22h22" stroke="${c}" stroke-width="3.5"/><circle cx="14.5" cy="26" r="1.7" fill="#ffd54a"/><circle cx="25.5" cy="26" r="1.7" fill="#ffd54a"/><path d="M14 30l-4 5M26 30l4 5M11 33h18" stroke="#666" stroke-width="2"/>`,
    power: () => `<path d="M23 3L10 22h9l-3 15 14-21h-9z" fill="#ffc21a" stroke="#b07a00" stroke-width="1.5" stroke-linejoin="round"/>`,
    water: () => `<path d="M20 4c7 10 11 15 11 21a11 11 0 0 1-22 0c0-6 4-11 11-21z" fill="#3aa7e0"/><path d="M14 26a6 6 0 0 0 6 6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
    ang: () => `<rect x="11" y="4" width="18" height="30" rx="2.5" fill="#d0102a"/><path d="M11 11l9 7 9-7" fill="#a00b20"/><circle cx="20" cy="22" r="5.5" fill="#ffcf3a"/><path d="M17.5 22h5M20 19.5v5" stroke="#d0102a" stroke-width="1.6"/>`,
    kopi: () => `<path d="M9 14h18l-2 17a3 3 0 0 1-3 2.6h-8a3 3 0 0 1-3-2.6z" fill="#fff" stroke="#6b4423" stroke-width="1.5"/><path d="M27 17h3a3.5 3.5 0 0 1 0 7h-4" stroke="#6b4423" stroke-width="2" fill="none"/><path d="M10 15h16v4H10z" fill="#a8703d"/><path d="M15 10q-2-3 0-6M21 10q-2-3 0-6" stroke="#9a7b5d" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M6 36h28" stroke="#6b4423" stroke-width="2"/>`,
    gst: () => `<path d="M10 4h20v31l-3-2-3 2-4-2-4 2-3-2-3 2z" fill="#fff" stroke="#555" stroke-width="1.4"/><text x="20" y="18" font-size="9" font-weight="800" text-anchor="middle" fill="#c8102e" font-family="sans-serif">9%</text><path d="M14 23h12M14 27h8" stroke="#999" stroke-width="1.6"/>`,
    erp: () => `<rect x="4" y="8" width="32" height="9" rx="2" fill="#2f4858"/><rect x="7" y="10" width="26" height="5" rx="1" fill="#ff7a1a"/><path d="M7 17v19M33 17v19" stroke="#2f4858" stroke-width="3"/><rect x="13" y="25" width="14" height="8" rx="2.5" fill="#e23b3b"/><circle cx="16" cy="34" r="2" fill="#222"/><circle cx="24" cy="34" r="2" fill="#222"/>`,
    payday: () => `<circle cx="15" cy="24" r="10" fill="#ffcf3a" stroke="#b78b00" stroke-width="2"/><circle cx="25" cy="17" r="10" fill="#ffd95e" stroke="#b78b00" stroke-width="2"/><text x="25" y="22" font-size="13" font-weight="900" text-anchor="middle" fill="#9a6a00" font-family="sans-serif">$</text>`,
    tekong: () => `<path d="M3 30q17-10 34 0v6H3z" fill="#4b8b3b"/><path d="M8 24q12-18 24 0z" fill="#5a6b3a"/><rect x="7" y="23" width="26" height="4" rx="2" fill="#3c4a28"/><path d="M14 16l4-3M22 13l3 2" stroke="#7d8f50" stroke-width="1.5"/>`,
    hawker: () => `<path d="M4 15l16-9 16 9z" fill="#e23b3b"/><rect x="6" y="15" width="28" height="3" fill="#f6c343"/><path d="M8 18v17M32 18v17" stroke="#7a5a3a" stroke-width="2.5"/><path d="M12 27h16a8 8 0 0 1-16 0z" fill="#fff"/><path d="M13 27q7-4 14 0" stroke="#f0a030" stroke-width="2" fill="none"/><path d="M24 21l5 5M26 20l4 5" stroke="#5b3b25" stroke-width="1.4"/>`,
    gotekong: () => `<path d="M6 25q14-22 28 0z" fill="#5a6b3a"/><rect x="5" y="24" width="30" height="4" rx="2" fill="#3c4a28"/><path d="M20 30v7M16 33l4 4 4-4" stroke="#c8102e" stroke-width="3" fill="none" stroke-linecap="round"/><text x="20" y="20" font-size="8" font-weight="900" text-anchor="middle" fill="#fff" font-family="sans-serif">NS</text>`,
  };
  function sqIcon(q, H) {
    const vb = '0 0 40 40';
    if (q.type === 'prop') {
      const g = H.GROUPS[q.group];
      return svg(ICON[g.tier](g.color), vb);
    }
    if (q.type === 'mrt') return svg(ICON.mrt(H.MRT_COLORS[q.line]), vb);
    if (q.type === 'util') return svg(ICON[q.kind](), vb);
    if (q.type === 'tax') return svg(q.name === 'GST' ? ICON.gst() : ICON.erp(), vb);
    return svg(ICON[q.type](), vb);
  }
  // The players' own Singapore: every home bought or built adds a building in its owner's colour, so the
  // middle of the board shows who is winning. Plain fills only, so the same drawing works inside the share picture.
  // items: [{ i, slot (0 to 21), lvl (0 to 5), tier, own (owner colour), col (district colour), from (old height level, -1 = new) }]
  const SKIES = {
    day: { sil: '#7fb4cf', sil2: '#a3cbdd', water: '#4fb6d6', ripple: '#ffffff', ground: '#7dbb6a', win: '#ffffff', winOff: '#ffffff', off: 0.35, edge: '#ffffff' },
    gold: { sil: '#e2b98a', sil2: '#ebc79c', water: '#e9b48a', ripple: '#fff3d6', ground: '#b98a5c', win: '#fff0c2', winOff: '#ffffff', off: 0.3, edge: '#fff3d6' },
    night: { sil: '#2b3163', sil2: '#3a3a73', water: '#1d2350', ripple: '#ffcf70', ground: '#141838', win: '#ffe27a', winOff: '#8f9be0', off: 0.35, edge: '#aab6ff' },
  };
  const hash = (n) => { let t = (n + 1) * 2654435761 >>> 0; t ^= t >>> 15; return (Math.imul(t, 2246822519) >>> 0) / 4294967296; };
  const cityHeight = (lvl, h) => h * [0.15, 0.25, 0.36, 0.48, 0.61, 0.76][lvl];
  function cityBuilding(b, w, h, sky) {
    const c = SKIES[sky], gap = w / 22;
    const bw = Math.max(11, Math.min(42, gap * 1.28)) * (b.tier === 'hdb' ? 1.08 : b.tier === 'gcb' ? 1.02 : 0.86);
    const base = h - h * 0.075, x = Math.max(1, Math.min(w - bw - 1, (b.slot + 0.5) * gap - bw / 2)), H0 = cityHeight(b.lvl, h) * (0.94 + hash(b.slot + 31) * 0.1), y = base - H0;
    const n = (v) => Math.round(v * 10) / 10;
    let g = '';
    if (!b.lvl) { // a small home, so every purchase shows
      g = `<path d="M${n(x)} ${n(base)}V${n(y + H0 * 0.42)}L${n(x + bw / 2)} ${n(y)}L${n(x + bw)} ${n(y + H0 * 0.42)}V${n(base)}z" fill="${b.own}"/><rect x="${n(x + bw * 0.36)}" y="${n(base - H0 * 0.34)}" width="${n(bw * 0.28)}" height="${n(H0 * 0.34)}" fill="${c.win}" opacity=".85"/>`;
    } else {
      const top = b.lvl === 5;
      const roof = b.tier === 'condo' ? `M${n(x)} ${n(base)}V${n(y + bw * 0.22)}L${n(x + bw)} ${n(y)}V${n(base)}z` : `M${n(x)} ${n(base)}V${n(y)}H${n(x + bw)}V${n(base)}z`;
      g += `<path d="${roof}" fill="${b.own}" stroke="${c.edge}" stroke-width="1" stroke-opacity=".55"/>`;
      g += `<rect x="${n(x)}" y="${n(base - H0 * 0.4)}" width="${n(bw)}" height="${n(H0 * 0.4)}" fill="#000" opacity=".1"/><path d="M${n(x + bw * 0.8)} ${n(y + (b.tier === 'condo' ? bw * 0.05 : 0))}H${n(x + bw)}V${n(base)}H${n(x + bw * 0.8)}z" fill="#000" opacity=".18"/>`;
      // windows, in two paths so a busy skyline stays light to draw
      const cols = b.tier === 'hdb' ? 4 : 3, ww = bw * 0.72 / cols, rh = Math.max(5, h * 0.045), rows = Math.max(1, Math.floor((H0 - bw * 0.3) / rh));
      let on = '', dark = '';
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const d = `M${n(x + bw * 0.08 + k * ww)} ${n(y + bw * 0.28 + r * rh)}h${n(ww * 0.62)}v${n(rh * 0.5)}h${n(-ww * 0.62)}z`;
        if (hash(b.slot * 97 + r * 13 + k * 7) < (sky === 'night' ? 0.68 : 0.8)) on += d; else dark += d;
      }
      g += `<path d="${on}" fill="${c.win}" opacity="${sky === 'night' ? 0.95 : 0.6}"/><path d="${dark}" fill="${c.winOff}" opacity="${c.off * 0.6}"/>`;
      if (b.tier === 'hdb' && !top) g += `<rect x="${n(x + bw * 0.3)}" y="${n(y - h * 0.022)}" width="${n(bw * 0.3)}" height="${n(h * 0.022)}" fill="${b.own}"/>`;
      if (b.tier === 'gcb' && !top) g += `<path d="M${n(x - bw * 0.06)} ${n(y)}L${n(x + bw / 2)} ${n(y - h * 0.045)}L${n(x + bw * 1.06)} ${n(y)}z" fill="${b.own}"/>`;
      if (top) { // tower: gold crown and a beacon
        const cw = bw * 1.12, cx = x - bw * 0.06, ch = h * 0.05;
        g += `<path d="M${n(cx)} ${n(y + 1)}V${n(y - ch)}l${n(cw / 4)} ${n(ch * 0.55)}l${n(cw / 4)} ${n(-ch * 0.75)}l${n(cw / 4)} ${n(ch * 0.75)}l${n(cw / 4)} ${n(-ch * 0.55)}V${n(y + 1)}z" fill="#ffc21a" stroke="#a86a00" stroke-width=".8"/><circle class="beacon" cx="${n(x + bw / 2)}" cy="${n(y - ch * 1.45)}" r="${n(Math.max(1.6, h * 0.011))}" fill="#ff5b4a"/>`;
      }
      g += `<rect x="${n(x)}" y="${n(base - h * 0.02)}" width="${n(bw)}" height="${n(h * 0.02)}" fill="${b.col}"/>`;
    }
    const up = b.from == null ? '' : ` class="rise" style="--d:${n(b.from < 0 ? H0 + 4 : Math.max(4, H0 - cityHeight(b.from, h)))}px"`;
    return `<g${up} data-b="${b.i}">${g}</g>`;
  }
  // Faint landmarks behind the homes: Flyer, Esplanade, Marina Bay Sands, Gardens by the Bay.
  function landmarks(w, h, sky) {
    const c = SKIES[sky], base = h - h * 0.075, u = h * 0.0062, narrow = w < 420;
    const at = (x, k, body) => `<g transform="translate(${(w * x).toFixed(1)} ${base.toFixed(1)}) scale(${(u * k).toFixed(3)})">${body}</g>`;
    const flyer = `<circle cx="0" cy="-46" r="34" fill="none" stroke="${c.sil}" stroke-width="4"/><path d="M0-46L-16 0M0-46L16 0M-34-46H34M0-80V-12M-24-70L24-22M24-70L-24-22" stroke="${c.sil}" stroke-width="2" fill="none"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<circle cx="${(34 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(-46 + 34 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="3.4" fill="${c.sil}"/>`).join('')}`;
    const esp = `<path d="M-44 0Q-40-30-16-30Q4-30 8 0z" fill="${c.sil2}"/><path d="M2 0Q8-34 32-34Q54-34 58 0z" fill="${c.sil2}"/><path d="M-38-14l6-6 6 6 6-6 6 6 6-6 6 6M12-16l6-6 6 6 6-6 6 6 6-6 6 6" stroke="${c.sil}" stroke-width="2" fill="none"/>`;
    const mbs = `<path d="M-50 0L-43-72h15L-24 0zM-14 0L-10-72H6L12 0zM22 0L26-72h15L50 0z" fill="${c.sil}"/><path d="M-60-72Q-4-92 66-80Q70-74 58-70H-50Q-58-70-60-72z" fill="${c.sil}"/>`;
    const tree = `<path d="M-3 0L-4-40Q-8-52-20-60Q0-54 20-60Q8-52 4-40L3 0z" fill="${c.sil2}"/><path d="M-22-60Q0-50 22-60" stroke="${c.sil}" stroke-width="3" fill="none"/>`;
    const puff = (x, y, k) => `<g transform="translate(${(w * x).toFixed(1)} ${(h * y).toFixed(1)}) scale(${(u * k).toFixed(3)})" fill="#fff" opacity=".85"><circle cx="0" cy="0" r="9"/><circle cx="12" cy="-5" r="12"/><circle cx="26" cy="0" r="9"/><rect x="-9" y="0" width="44" height="9" rx="4.5"/></g>`;
    const air = sky === 'day' ? puff(0.3, 0.2, 0.9) + puff(0.8, 0.12, 0.7) + (narrow ? '' : puff(0.55, 0.1, 0.8)) : '';
    return air + (narrow
      ? at(0.17, 1, flyer) + at(0.6, 1.05, mbs) + at(0.93, 1, tree)
      : at(0.1, 1.15, flyer) + at(0.3, 0.95, esp) + at(0.58, 1.3, mbs) + at(0.83, 1.2, tree) + at(0.88, 0.95, tree) + at(0.94, 1.1, tree));
  }
  function city(w, h, items, sky = 'day') {
    const c = SKIES[sky], g = h * 0.075;
    const row = (even) => items.filter((b) => (b.slot % 2 === 0) === even).map((b) => cityBuilding(b, w, h, sky)).join('');
    let rip = '';
    for (let k = 0; k < w / 26; k++) rip += `M${(k * 26 + hash(k) * 14).toFixed(0)} ${(h - g * (0.15 + hash(k + 50) * 0.5)).toFixed(1)}h${(6 + hash(k + 9) * 10).toFixed(0)}`;
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${landmarks(w, h, sky)}${row(true)}${row(false)}<rect x="0" y="${(h - g).toFixed(1)}" width="${w}" height="${g.toFixed(1)}" fill="${c.water}"/><rect x="0" y="${(h - g).toFixed(1)}" width="${w}" height="${(g * 0.28).toFixed(1)}" fill="${c.ground}"/><path d="${rip}" stroke="${c.ripple}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/></svg>`;
  }
  const DIE_PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  const die = (n) => svg(`<defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f1e6cc"/></linearGradient></defs><rect x="1.5" y="3" width="37" height="36" rx="9" fill="#c9b48a"/><rect x="1.5" y="1" width="37" height="35" rx="9" fill="url(#dg)" stroke="#d9c9a3" stroke-width="1.5"/>${DIE_PIPS[n].map(([c, r]) => `<circle cx="${10 + c * 10}" cy="${9 + r * 9}" r="3.8" fill="${n === 1 || n === 4 ? '#c8102e' : '#2a1a12'}"/>`).join('')}`);
  // The same footprint rises from a single slab to a gold-crowned tower.
  function building(level, color) {
    const roof = 34 - level * 6, top = level === 5;
    const windows = Array.from({length: level}, (_, floor) =>
      `<path d="M10 ${31 - floor * 6}h4m2 0h4m2 0h4" stroke="${top ? '#fff6b1' : '#fff'}" stroke-width="3"/>`).join('');
    return svg(`<ellipse cx="20" cy="36" rx="18" ry="3" fill="#77381d" opacity=".2"/>
      <path d="M7 ${roof}h22V35H7z" fill="#374761" />
      <path d="M29 ${roof}l5 3v${level * 6 - 1}l-5 -2z" fill="${color}"/>
      ${windows}<path d="M5 ${roof}h26" stroke="${top ? '#ffb900' : color}" stroke-width="3"/>
      ${top ? '<path d="M11 4V0l5 2 3-2 3 2 5-2v4z" fill="#ffb900"/>' : ''}
      <path d="M4 35H36" stroke="#374761" stroke-width="2" stroke-linecap="round"/>`);
  }
  return { TOKENS, building, token, sqIcon, luck, city, SKIES, die, ICON, svg };
})();
