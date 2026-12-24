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
  // ---- Interface icons: one family, chunky shapes with a warm dark outline. 32 x 32. ----
  const RD = '#d6202f', GD = '#ffc93c', CR = '#fff7e6', IK = '#4a1210', BL = '#2f7de1', GR = '#2f9e54', TL = '#2aa39a', PU = '#7b45c9';
  const UI = {
    play: `<path d="M9.5 6.2v19.6a1.8 1.8 0 0 0 2.7 1.5l16-9.8a1.8 1.8 0 0 0 0-3L12.2 4.7a1.8 1.8 0 0 0-2.7 1.5z" fill="${CR}"/>`,
    die: `<g transform="rotate(-10 16 16)"><rect x="4.5" y="4.5" width="23" height="23" rx="6.5" fill="#fffaf0"/><g stroke="none" fill="${RD}"><circle cx="11" cy="11" r="2.4"/><circle cx="21" cy="11" r="2.4"/><circle cx="16" cy="16" r="2.4"/><circle cx="11" cy="21" r="2.4"/><circle cx="21" cy="21" r="2.4"/></g></g>`,
    house: `<path d="M7 14v13h18V14l-9-8z" fill="${CR}"/><path d="M13 27v-7h6v7z" fill="${GD}"/><path d="M3 16.2L16 4.5l13 11.7-2.7 2.9L16 9.9 5.7 19.1z" fill="${RD}"/>`,
    swap: `<path d="M4 7.5h13V3.5l9.5 7-9.5 7v-4H4z" fill="${GD}"/><path d="M28 18.5H15v-4l-9.5 7 9.5 7v-4h13z" fill="${RD}"/>`,
    slot: `<rect x="3" y="6" width="21" height="22" rx="5" fill="${RD}"/><rect x="6.5" y="12" width="14" height="9" rx="2" fill="#fffaf0"/><path d="M11.2 12v9M15.9 12v9" stroke-width="1.6"/><path d="M27.5 20V9" stroke-width="3"/><circle cx="27.5" cy="7" r="3.2" fill="${GD}"/>`,
    friends: `<circle cx="22" cy="11" r="5" fill="${GD}"/><path d="M14 27c0-6 3.6-9 8-9s8 3 8 9z" fill="${GD}"/><circle cx="11" cy="12" r="5.5" fill="${CR}"/><path d="M2 28c0-6.5 4-9.5 9-9.5s9 3 9 9.5z" fill="${RD}"/>`,
    daily: `<rect x="4" y="6" width="24" height="22" rx="5" fill="#fffaf0"/><path d="M4 13V11a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v2z" fill="${RD}"/><path d="M11 3.5v5M21 3.5v5" stroke-width="2.6"/><path d="M16 14.5l1.9 3.8 4.2.6-3 3 .7 4.1-3.8-2-3.8 2 .7-4.1-3-3 4.2-.6z" fill="${GD}" stroke-width="1.5"/>`,
    sliders: `<path d="M5 9h22M5 16h22M5 23h22" stroke-width="3"/><circle cx="21" cy="9" r="3.6" fill="${GD}"/><circle cx="11" cy="16" r="3.6" fill="${RD}"/><circle cx="19" cy="23" r="3.6" fill="${CR}"/>`,
    pad: `<path d="M9.5 9h13c4.6 0 7.5 3.4 7.5 8.6 0 4.3-1.5 7.4-4.2 7.4-2.3 0-3.2-3.6-5.3-3.6h-9C9.4 21.400 8.500 25 6.200 25 3.500 25 2 21.900 2 17.600 2 12.400 4.900 9 9.500 9z" fill="${RD}"/><path d="M10 12.300v6M7 15.300h6" stroke="${CR}" stroke-width="3"/><circle cx="20.300" cy="16.700" r="2.200" fill="${GD}"/><circle cx="24.300" cy="13.300" r="2.200" fill="${GD}"/>`,
    flat: `<path d="M4 28V9h24v19z" fill="${CR}"/><path d="M4 14.500h24M4 20h24" stroke-width="1.600"/><path d="M13.500 28v-4.500h5V28" fill="${GD}"/><path d="M8 11.800h3M14.500 11.800h3M21 11.800h3M8 17.300h3M14.500 17.300h3M21 17.300h3" stroke-width="2.200"/>`,
    condo: `<path d="M9 28V6l7-3 7 3v22z" fill="${CR}"/><path d="M13 9.500h6M13 14h6M13 18.500h6" stroke-width="2.200"/><path d="M13.500 28v-5h5v5" fill="${GD}"/><path d="M4 28h24"/>`,
    bird: `<path d="M7 20c0-7 5-12 11.500-11.500C23 8.900 25 12 25 15c0 6.500-5 11.500-11 11.500-4.500 0-7-2.500-7-6.500z" fill="#33406e"/><path d="M24.500 12.500l6 1.500-5.500 3z" fill="${GD}"/><path d="M8.500 21L2 26.500" stroke-width="3"/><circle cx="20" cy="13.500" r="1.900" fill="${RD}" stroke="none"/>`,
    help: `<circle cx="16" cy="16" r="12.5" fill="${GD}"/><path d="M12.3 12.6a3.8 3.8 0 1 1 5.6 3.3c-1.3.8-1.9 1.5-1.9 3" fill="none" stroke-width="2.8"/><circle cx="16" cy="23" r="1.7" fill="${IK}" stroke="none"/>`,
    news: `<path d="M25 11h4v13a4 4 0 0 1-4 4z" fill="#e9d9b8"/><rect x="3" y="5" width="22" height="23" rx="3" fill="#fffaf0"/><rect x="6.5" y="8.5" width="15" height="5.5" rx="1" fill="${RD}" stroke="none"/><path d="M7 18h6M7 22h6M17 18h4.5M17 22h4.5" stroke-width="1.8"/>`,
    rumour: `<path d="M5 5h22a2.5 2.5 0 0 1 2.5 2.5v12A2.5 2.5 0 0 1 27 22H16l-7 6v-6H5a2.5 2.5 0 0 1-2.5-2.5v-12A2.5 2.5 0 0 1 5 5z" fill="${GD}"/><g fill="${IK}" stroke="none"><circle cx="10" cy="13.5" r="1.9"/><circle cx="16" cy="13.5" r="1.9"/><circle cx="22" cy="13.5" r="1.9"/></g>`,
    army: `<path d="M5 20C5 11 10 6 16 6s11 5 11 14z" fill="#5f8a3c"/><path d="M3 20h26a1.5 1.5 0 0 1 1.5 1.7C30 24.5 27 26 23 26H9c-4 0-7-1.5-7.5-4.3A1.5 1.5 0 0 1 3 20z" fill="#3f6a28"/><path d="M11 12q2-2 4-1M19 14q2-1 3 1" stroke="#b9d58a" stroke-width="2"/>`,
    norent: `<circle cx="16" cy="16" r="12" fill="${CR}"/><path d="M19.5 11.5c-1-1.2-6.8-1.7-6.8 1.5 0 3.7 7 1.9 7 5.7 0 3.3-6 3-7.3 1M16 8.7v14.6" fill="none" stroke-width="2.2"/><path d="M7.5 24.5l17-17" stroke="${RD}" stroke-width="3.6"/>`,
    train: `<rect x="6" y="3.5" width="20" height="22" rx="6" fill="#f4f8fb"/><rect x="9.5" y="8" width="13" height="7" rx="2" fill="${BL}"/><path d="M6.5 19h19" stroke="${RD}" stroke-width="3"/><path d="M10 28.5l2-3M22 28.5l-2-3"/>`,
    bolt: `<path d="M18.5 3L6 18.5h8.5L12.5 29 26 13h-8.5z" fill="${GD}"/>`,
    shield: `<path d="M16 3.5l11 3.7v8.3c0 7-4.7 11-11 13.5C9.7 26.5 5 22.5 5 15.5V7.2z" fill="${BL}"/><path d="M11 16l3.7 3.7L21.5 12" fill="none" stroke="#fff" stroke-width="3"/>`,
    receipt: `<path d="M7 3.5h18V28l-3-2-3 2-3-2-3 2-3-2-3 2z" fill="#fffaf0"/><path d="M11.5 10h9M11.5 14.5h9" stroke-width="1.9"/><path d="M11.5 20h9" stroke="${RD}" stroke-width="3"/>`,
    bomb: `<circle cx="14" cy="19" r="9.5" fill="#3c3f4d"/><path d="M19.5 11l3-3" stroke-width="4.5"/><path d="M22.5 8c1-3 4-3 4.5-.5" fill="none"/><path d="M27.5 8.5l1.8 2.2M28.5 5.8l2-1.3M25.3 4.5L24.6 2" stroke="${GD}" stroke-width="2.2"/><path d="M9.5 16.5q1-3 4-3.7" stroke="#fff" stroke-width="2.2" fill="none"/>`,
    crown: `<path d="M4 25L2.8 10.5l7 5L16 5.5l6.2 10 7-5L28 25z" fill="${GD}"/><circle cx="16" cy="20" r="2.3" fill="${RD}" stroke-width="1.5"/>`,
    camera: `<path d="M4 9.5h5l2-4h10l2 4h5a1.5 1.5 0 0 1 1.5 1.5v14A1.5 1.5 0 0 1 28 26.5H4A1.5 1.5 0 0 1 2.5 25V11A1.5 1.5 0 0 1 4 9.5z" fill="${CR}"/><circle cx="16" cy="17.5" r="5.5" fill="${TL}"/>`,
    sound: `<path d="M4 12v8h5.5l7.5 6V6l-7.5 6z" fill="${GD}"/><path d="M21 11.5a6 6 0 0 1 0 9M24.5 8a11 11 0 0 1 0 16" fill="none" stroke-width="2.6"/>`,
    mute: `<path d="M4 12v8h5.5l7.5 6V6l-7.5 6z" fill="#d9c7a8"/><path d="M22 12.5l7 7M29 12.5l-7 7" stroke="${RD}" stroke-width="3"/>`,
    eye: `<path d="M2.5 16S7.5 7 16 7s13.5 9 13.5 9-5 9-13.5 9S2.5 16 2.5 16z" fill="#fffaf0"/><circle cx="16" cy="16" r="5" fill="${TL}"/><circle cx="16" cy="16" r="1.7" fill="${IK}" stroke="none"/>`,
    timer: `<path d="M13 3.5h6M16 4v4"  stroke-width="2.8"/><circle cx="16" cy="18" r="10.5" fill="#fffaf0"/><path d="M16 12v6l4 2.5" fill="none" stroke="${RD}" stroke-width="2.8"/>`,
    bulb: `<path d="M16 3.5a9 9 0 0 0-5.5 16.1c1 .9 1.5 1.7 1.5 2.9h8c0-1.2.5-2 1.5-2.9A9 9 0 0 0 16 3.5z" fill="${GD}"/><path d="M12.5 26h7M14 29h4" stroke-width="2.6"/>`,
    speed: `<path d="M4 7l10 9-10 9zM16 7l11 9-11 9z" fill="${GD}"/>`,
    gear: `<path d="M13.5 3h5l.8 3.7 2.7 1.1 3.2-2 3.5 3.5-2 3.2 1.1 2.7 3.7.8v5l-3.7.8" fill="none" stroke="none"/><circle cx="16" cy="16" r="8.5" fill="${GD}"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M6.8 6.8l3.5 3.5M21.7 21.7l3.5 3.5M25.2 6.8l-3.5 3.5M10.3 21.7l-3.5 3.5" stroke-width="3.8"/><circle cx="16" cy="16" r="3.5" fill="${CR}"/>`,
    taxi: `<path d="M3 18.5c0-1.5 1-2.6 2.5-3L8 9.5A3 3 0 0 1 10.8 7.5h10.4A3 3 0 0 1 24 9.5l2.5 6c1.5.4 2.5 1.5 2.5 3V24H3z" fill="${GR}"/><path d="M9 14.5l1.7-4h10.6l1.7 4z" fill="#dff4ff"/><circle cx="9.5" cy="24" r="3.2" fill="#3c3f4d"/><circle cx="22.5" cy="24" r="3.2" fill="#3c3f4d"/><path d="M13 7.5V4.5h6v3" fill="${GD}"/>`,
    eyeoff: `<path d="M2.5 16S7.5 7 16 7s13.5 9 13.5 9-5 9-13.5 9S2.5 16 2.5 16z" fill="#fffaf0"/><circle cx="16" cy="16" r="5" fill="#b9a27f"/><path d="M5.5 26.5l21-21" stroke="${RD}" stroke-width="3.4"/>`,
    bank: `<path d="M3 12L16 4l13 8v2.5H3z" fill="${GD}"/><path d="M7.5 15v9M13.2 15v9M18.8 15v9M24.5 15v9" stroke-width="3"/><path d="M3 24.5h26V28H3z" fill="${CR}"/>`,
    phones: `<rect x="3.5" y="7" width="11.5" height="19" rx="3" fill="${CR}"/><rect x="17" y="7" width="11.5" height="19" rx="3" fill="${GD}"/><path d="M8 22.5h2.5M21.5 22.5H24" stroke-width="2.2"/><path d="M12.5 3.5q3.5-2 7 0" fill="none" stroke="${RD}" stroke-width="2.6"/>`,
    pass: `<rect x="9.5" y="3" width="13" height="22" rx="3.5" fill="${CR}"/><path d="M14.5 21h3" stroke-width="2.2"/><path d="M4 18c0 8 8 11.5 15 10" fill="none" stroke="${RD}" stroke-width="2.8"/><path d="M16.5 24.5l4 3.3-4.5 3" fill="none" stroke="${RD}" stroke-width="2.6"/>`,
    share: `<path d="M8 13H6v14.5h20V13h-2" fill="${CR}"/><path d="M8 13H6v14.5h20V13h-2" fill="none"/><path d="M16 20.5V9" stroke-width="3"/><path d="M9.5 11L16 3.5 22.5 11z" fill="${GD}"/>`,
    copy: `<rect x="10" y="9" width="17" height="19" rx="3" fill="${CR}"/><path d="M6 22.5a2 2 0 0 1-1.5-2V6.5a3 3 0 0 1 3-3h12a2 2 0 0 1 2 1.5" fill="none"/>`,
    save: `<path d="M16 4v13" stroke-width="3.4"/><path d="M8.5 13.5L16 22l7.5-8.5z" fill="${GD}"/><path d="M5 21v6.5h22V21" fill="none" stroke-width="3"/>`,
    home: `<path d="M7 14v13h18V14l-9-8z" fill="${GD}"/><path d="M3 16.2L16 4.5l13 11.7-2.7 2.9L16 9.9 5.7 19.1z" fill="${CR}"/><path d="M13 27v-7h6v7z" fill="${RD}"/>`,
    back: `<path d="M20 5.5L9.5 16 20 26.5" fill="none" stroke-width="4"/>`,
    close: `<path d="M8 8l16 16M24 8L8 24" fill="none" stroke-width="4"/>`,
    check: `<path d="M5.5 17l7 7L27 8.5" fill="none" stroke-width="4.4"/>`,
    lock: `<path d="M10 14V10a6 6 0 0 1 12 0v4" fill="none" stroke-width="3"/><rect x="6" y="14" width="20" height="14.5" rx="4" fill="${GD}"/><circle cx="16" cy="21" r="2.3" fill="${IK}" stroke="none"/>`,
    star: `<path d="M16 3l4 8.2 9 1.3-6.5 6.3 1.5 9L16 23.5l-8 4.3 1.5-9L3 12.5l9-1.3z" fill="${GD}"/>`,
    shirt: `<path d="M11 5l-8 5 3 7 4-1.500V28h12V15.500L26 17l3-7-8-5a5 5 0 0 1-10 0z" fill="${RD}"/><path d="M16 14l1.300 2.600 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z" fill="${GD}" stroke-width="1.200"/>`,
    family: `<circle cx="9.500" cy="9" r="4.500" fill="${CR}"/><circle cx="22.500" cy="9" r="4.500" fill="${GD}"/><path d="M2.500 27c0-7 2.500-11 7-11 3 0 5 1.800 6.200 4.500C17 17.800 19.500 16 22.500 16c4.500 0 7 4 7 11z" fill="${RD}"/><circle cx="16" cy="19" r="3.300" fill="${CR}"/><path d="M10.500 28c0-3.500 2-5.500 5.500-5.500s5.500 2 5.500 5.500z" fill="${TL}"/>`,
    coin: `<circle cx="16" cy="16" r="12.5" fill="${GD}"/><circle cx="16" cy="16" r="8.8" fill="none" stroke="#b86a00" stroke-width="1.6"/><path d="M19.5 12c-1-1.3-7-1.7-7 1.3 0 3.6 7.2 1.8 7.2 5.4 0 3.2-6.2 2.9-7.5 1M16 9.5v13" fill="none" stroke-width="2.2"/>`,
    log: `<rect x="5" y="3.5" width="22" height="25" rx="4" fill="#fffaf0"/><path d="M14 10h8.5M14 16h8.5M14 22h8.5" stroke-width="2.2"/><g stroke="none"><circle cx="10" cy="10" r="1.9" fill="${RD}"/><circle cx="10" cy="16" r="1.9" fill="${BL}"/><circle cx="10" cy="22" r="1.9" fill="${GR}"/></g>`,
    gavel: `<path d="M18.5 13.5L29 24a2.5 2.5 0 0 1-3.5 3.5L15 17z" fill="${CR}"/><path d="M6.5 12.5l9-9 7.5 7.5-9 9z" fill="${RD}"/><path d="M5 10.5l3.5 3.5M17 2.5l6.5 6.5M4 27.5h11" stroke-width="3.4"/>`,
    ticket: `<path d="M3 9h26v5a2.5 2.5 0 0 0 0 5v5H3v-5a2.5 2.5 0 0 0 0-5z" fill="${GD}"/><path d="M11 9.5v14" stroke-dasharray="2.5 2.5"/><path d="M16 14.5h8M16 19h6" stroke-width="2.2"/>`,
    key: `<circle cx="10.5" cy="16" r="6.5" fill="${GD}"/><circle cx="10.5" cy="16" r="2" fill="${CR}"/><path d="M17 16h12M25 16v5M20.5 16v4" stroke-width="3.2"/>`,
    letter: `<rect x="3" y="7" width="26" height="18.5" rx="3" fill="#fffaf0"/><path d="M4 9l12 9 12-9" fill="none"/><circle cx="16" cy="19" r="3" fill="${RD}" stroke-width="1.4"/>`,
    up: `<path d="M16 4.5L27 16h-6.5v11h-9V16H5z" fill="${GR}"/>`,
    down: `<path d="M16 27.5L27 16h-6.5V5h-9v11H5z" fill="${RD}"/>`,
    look: `<path d="M9 4H5.5A1.5 1.5 0 0 0 4 5.5V9M23 4h3.5A1.5 1.5 0 0 1 28 5.5V9M9 28H5.5A1.5 1.5 0 0 1 4 26.5V23M23 28h3.5a1.5 1.5 0 0 0 1.5-1.5V23" fill="none" stroke-width="3"/><path d="M10 21v-7h5v-4h7v11z" fill="${GD}"/>`,
    minus: `<path d="M7 16h18" stroke-width="4.4"/>`, plus: `<path d="M7 16h18M16 7v18" stroke-width="4.4"/>`,
    flag: `<path d="M7 3.5v25" stroke-width="3"/><path d="M8 5h17l-4 5.5 4 5.5H8z" fill="${RD}"/>`,
    tower: `<path d="M8 28V13h16v15z" fill="${GD}"/><path d="M8 13l8-9 8 9z" fill="${RD}"/><path d="M12 17.5h2.5M17.5 17.5H20M12 22h2.5M17.5 22H20" stroke-width="2.2"/>`,
  };
  // name, size-free. Icons take their outline colour from the text when `mono` is set.
  const ui = (name, mono) => `<svg class="ui" viewBox="0 0 32 32" aria-hidden="true"><g stroke="${mono ? 'currentColor' : IK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${UI[name] || UI.star}</g></svg>`;
  // Small reaction faces that pop up on a player's card.
  const FACE_BITS = {
    eyes: `<circle cx="11" cy="13" r="2.1" fill="${IK}" stroke="none"/><circle cx="21" cy="13" r="2.1" fill="${IK}" stroke="none"/>`,
    shut: `<path d="M8.5 13.5q2.5-3 5 0M18.5 13.5q2.5-3 5 0" fill="none"/>`,
    grin: `<path d="M9.5 18.5h13c0 4.5-2.8 7-6.5 7s-6.5-2.5-6.5-7z" fill="#fff"/>`,
    brow: `<path d="M8 9.5l5 2M24 9.5l-5 2" stroke-width="2.4"/>`,
  };
  const FACES = {
    happy: FACE_BITS.eyes + `<path d="M10 19q6 6 12 0" fill="none" stroke-width="2.4"/>`,
    laugh: FACE_BITS.shut + FACE_BITS.grin,
    win: `<g fill="${RD}" stroke="none"><path d="M11 8.5l1.4 2.9 3.2.5-2.3 2.2.5 3.2-2.8-1.5-2.9 1.5.6-3.2-2.3-2.2 3.2-.5z"/><path d="M21 8.5l1.4 2.9 3.2.5-2.3 2.2.5 3.2-2.8-1.5-2.9 1.5.6-3.2-2.3-2.2 3.2-.5z"/></g>` + FACE_BITS.grin.replace('18.5h13', '19.5h13'),
    money: `<g fill="none" stroke="${GR}" stroke-width="2"><path d="M13 10.5c-1-1-4.5-1-4.5 1s4.7 1 4.7 3.2-4 2-5 .8M10.8 8v10.5M23.5 10.5c-1-1-4.5-1-4.5 1s4.7 1 4.7 3.2-4 2-5 .8M21.3 8v10.5"/></g><path d="M10 21q6 5 12 0" fill="none" stroke-width="2.4"/>`,
    sad: FACE_BITS.eyes + `<path d="M10.5 23q5.5-5 11 0" fill="none" stroke-width="2.4"/>`,
    cry: FACE_BITS.shut + `<path d="M10.5 24q5.5-5 11 0" fill="none" stroke-width="2.4"/><path d="M9 16.5c2 3 2 5.5 0 5.5s-2-2.5 0-5.5zM23 16.5c2 3 2 5.5 0 5.5s-2-2.5 0-5.5z" fill="#58b8ff" stroke-width="1.2"/>`,
    shock: `<circle cx="11" cy="12.5" r="3" fill="#fff"/><circle cx="21" cy="12.5" r="3" fill="#fff"/><g fill="${IK}" stroke="none"><circle cx="11" cy="12.5" r="1.2"/><circle cx="21" cy="12.5" r="1.2"/></g><ellipse cx="16" cy="22" rx="3" ry="3.8" fill="${IK}" stroke="none"/>`,
    angry: FACE_BITS.eyes + FACE_BITS.brow + `<path d="M10.5 22.5h11" stroke-width="2.6"/>`,
    smug: `<path d="M6 10.5h20l-1 4a3.2 3.2 0 0 1-3.2 2.5h-1.3a3.2 3.2 0 0 1-3.1-2.5L16.7 12h-1.4l-.7 2.5a3.2 3.2 0 0 1-3.1 2.5h-1.3A3.2 3.2 0 0 1 7 14.5z" fill="#23262f"/><path d="M12 22q5 2.5 8.5-1" fill="none" stroke-width="2.4"/>`,
    think: `<circle cx="11" cy="13" r="2.1" fill="${IK}" stroke="none"/><path d="M18.5 13h5M8 8.5q3-2 5.5 0" fill="none" stroke-width="2.2"/><path d="M12 22h7" stroke-width="2.4"/>`,
    phew: FACE_BITS.shut + `<path d="M11 21q5 4 10 0" fill="none" stroke-width="2.4"/><path d="M26 5c2.4 3.2 2.4 5.6 0 5.6s-2.4-2.4 0-5.6z" fill="#58b8ff" stroke-width="1.2"/>`,
    dead: `<path d="M8.5 10.5l5 5M13.5 10.5l-5 5M18.5 10.5l5 5M23.5 10.5l-5 5" stroke-width="2.4"/><ellipse cx="16" cy="22" rx="3.4" ry="2.4" fill="${IK}" stroke="none"/>`,
  };
  const face = (k) => `<svg class="ui" viewBox="0 0 32 32" aria-hidden="true"><g stroke="${IK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><circle cx="16" cy="16" r="13.5" fill="${k === 'angry' ? '#ff8a5c' : k === 'dead' ? '#d9d2c4' : '#ffd54a'}"/>${FACES[k] || FACES.happy}</g></svg>`;
  // ---- Small pictures of the looks in the Collection: cities, dice, outfits. 72 x 56. ----
  const CITY_LOOK = { // sky top, sky bottom, ground, tray, buildings, windows
    classic: ['#3f9ff0', '#d8f1ff', '#7cc956', '#c4182a', ['#ff9f8a', '#ffd36b', '#7fd6c2', '#8fc4f2'], '#fffaf0'],
    garden: ['#8fd8c8', '#f4fbe0', '#4f9f42', '#f2efe2', ['#f4f1e0', '#cfe6c4', '#ffe0ea', '#d8ecf0'], '#5a9a7a'],
    cny: ['#4a0a20', '#c2303a', '#a7853a', '#ffc53d', ['#ff6b5a', '#ffc93c', '#e8443a', '#ff9a4a'], '#fff0b8'],
    neon: ['#0c0626', '#4a1f8a', '#1f1740', '#ff1f8a', ['#2c2456', '#3a2a78', '#231a48', '#34236a'], '#28e0ff'],
  };
  function lookCity(id) {
    const [a, b, gr, tray, bl, win] = CITY_LOOK[id] || CITY_LOOK.classic, hs = [[8, 20], [20, 30], [33, 15], [44, 26], [56, 18]], ex = {
      classic: '<circle cx="58" cy="12" r="6" fill="#fff3c0"/>',
      garden: '<path d="M22 44a14 14 0 0 1 28 0z" fill="#d8fff2" stroke="#d9a94a" stroke-width="1.6"/><path d="M29 44V33M36 44V30M43 44V33" stroke="#d9a94a" stroke-width="1.2"/><circle cx="14" cy="42" r="3" fill="#ff8fd0"/><circle cx="59" cy="41" r="3" fill="#ffd45a"/>',
      cny: '<path d="M4 6q32 14 64 0" stroke="#ffd76a" stroke-width="1.2" fill="none"/><g fill="#ff2a3a" stroke="#ffd76a" stroke-width="1"><ellipse cx="16" cy="14" rx="4.6" ry="4"/><ellipse cx="36" cy="17" rx="5.4" ry="4.8"/><ellipse cx="56" cy="14" rx="4.6" ry="4"/></g>',
      neon: '<path d="M4 47H68" stroke="#ff4fd8" stroke-width="1.6"/><path d="M8 20V8M20 16V6M56 22V10" stroke="#ff4fd8" stroke-width="1.6"/><circle cx="58" cy="10" r="5" fill="none" stroke="#28e0ff" stroke-width="1.8"/>',
    }[id];
    return `<svg viewBox="0 0 72 56" aria-hidden="true"><defs><linearGradient id="lk-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="72" height="56" rx="11" fill="url(#lk-${id})"/>${id === 'garden' ? '' : hs.map(([x, h], k) => `<rect x="${x - 5}" y="${44 - h}" width="11" height="${h}" rx="1.5" fill="${bl[k % 4]}"/>${[0, 1, 2, 3].filter((r) => r * 6 + 6 < h).map((r) => `<path d="M${x - 3} ${48 - h + r * 6}h2.5m2 0h2.5" stroke="${win}" stroke-width="2.2"/>`).join('')}`).join('')}${ex}<path d="M0 44h72v1a11 11 0 0 1-11 11H11A11 11 0 0 1 0 45z" fill="${gr}"/><path d="M0 50h72a11 11 0 0 1-11 6H11A11 11 0 0 1 0 50z" fill="${tray}"/></svg>`;
  }
  const DICE_LOOK = { classic: ['#fffaf0', '#e2cfa6', '#c9b081', '#dc1f33'], jade: ['#4fc08d', '#2c946a', '#1f7f58', '#ffe08a'], gold: ['#ffd968', '#eeb02a', '#c98512', '#8a0f1c'], kopi: ['#7a4526', '#5a3018', '#3c1e0e', '#fff0d8'] };
  function lookDice(id) { const [t, l, r, pip] = DICE_LOOK[id] || DICE_LOOK.classic, e = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${pip}"/>`; return `<svg viewBox="0 0 72 56" aria-hidden="true"><ellipse cx="36" cy="50" rx="21" ry="4" fill="#0002"/><g stroke-linejoin="round" stroke-width="4"><path d="M36 6L57 17 36 28 15 17z" fill="${t}" stroke="${t}"/><path d="M15 18l21 11v20L15 38z" fill="${l}" stroke="${l}"/><path d="M57 18L36 29v20l21-11z" fill="${r}" stroke="${r}"/></g>${e(36, 17, 4.4, 2.5)}${e(21, 27, 2, 2.6)}${e(30, 41, 2, 2.6)}${e(42, 41, 2, 2.6)}${e(46.5, 33.5, 2, 2.6)}${e(51, 26, 2, 2.6)}</svg>`; }
  const OUTFIT_LOOK = {
    none: '<circle cx="36" cy="28" r="17" fill="none" stroke="#b9936a" stroke-width="4"/><path d="M24 40l24-24" stroke="#b9936a" stroke-width="4" stroke-linecap="round"/>',
    party: '<path d="M36 5l15 38q-15 7-30 0z" fill="#ff4f8a"/><path d="M31.5 16l11 4M27.5 26l19 6M23.5 36l22 7" stroke="#ffe27a" stroke-width="4"/><circle cx="36" cy="7" r="5" fill="#35c6e8"/>',
    shades: '<path d="M8 19h56l-3 13a9 9 0 0 1-9 7h-4a9 9 0 0 1-9-7l-1-5h-4l-1 5a9 9 0 0 1-9 7h-4a9 9 0 0 1-9-7z" fill="#1d1b2e"/><path d="M16 24l6 0M44 24l6 0" stroke="#ff4fd8" stroke-width="3" stroke-linecap="round"/>',
    crown: '<path d="M14 42L10 15l14 11L36 8l12 18 14-11-4 27z" fill="#ffc93c" stroke="#c98500" stroke-width="2.5" stroke-linejoin="round"/><circle cx="36" cy="33" r="4" fill="#e2263a"/><circle cx="23" cy="34" r="2.6" fill="#35c6b4"/><circle cx="49" cy="34" r="2.6" fill="#35c6b4"/>',
    helmet: '<path d="M14 36a22 22 0 0 1 44 0z" fill="#ffc21a"/><path d="M31 15h10v17H31z" fill="#ffe27a"/><path d="M8 36h56a3 3 0 0 1 0 8H8a3 3 0 0 1 0-8z" fill="#f0a500"/>',
    army: '<path d="M13 37a23 23 0 0 1 46 0z" fill="#6b8a48"/><path d="M20 30q5-8 12-9l-3 9zM40 20q8 2 12 10l-9 3z" fill="#44602f"/><path d="M10 36h52a3 3 0 0 1 0 7H10a3 3 0 0 1 0-7z" fill="#4f6d37"/><path d="M22 43q14 13 28 0" fill="none" stroke="#33441f" stroke-width="3"/>',
    uncle: '<path d="M22 8h28l9 8-7 9-4-3v26H24V22l-4 3-7-9z" fill="#fff" stroke="#b9936a" stroke-width="2"/><path d="M29 8q7 9 14 0" fill="none" stroke="#b9936a" stroke-width="2.5"/><path d="M28 30h7v8h-7z" fill="#dfeee6"/><path d="M44 27l12 9-3 9-13-7z" fill="#3f9b46"/>',
    lion: '<path d="M12 26Q14 7 36 7t24 19q0 22-24 23Q12 48 12 26z" fill="#e2263a"/><path d="M15 20q21-14 42 0" fill="none" stroke="#ffc93c" stroke-width="5"/><circle cx="27" cy="27" r="6.5" fill="#fff"/><circle cx="45" cy="27" r="6.5" fill="#fff"/><circle cx="28" cy="28" r="3" fill="#1b0a0a"/><circle cx="44" cy="28" r="3" fill="#1b0a0a"/><path d="M22 39q14 9 28 0" fill="none" stroke="#ffe27a" stroke-width="4.500" stroke-linecap="round"/><circle cx="36" cy="9" r="4" fill="#35c6b4"/>',
    koel: '<path d="M22 34c0-13 9-21 20-20 8 .7 12 6 12 12 0 11-9 20-20 20-7 0-12-4-12-12z" fill="#1b2340"/><path d="M24 36L6 47l5 5 18-8z" fill="#141a30"/><path d="M52 21l13 3-12 6z" fill="#cfd8b0"/><circle cx="46" cy="22" r="4.6" fill="#ff3b30"/><circle cx="46.500" cy="22" r="2" fill="#1b0a0a"/><path d="M27 32q9 8 18 1-4 11-13 9z" fill="#2d3a66"/>',
    orange: '<circle cx="36" cy="32" r="17" fill="#ff8a1f"/><circle cx="29" cy="26" r="4.5" fill="#ffb867"/><path d="M36 16q2-10 15-10-1 11-15 10z" fill="#3f9b46"/><path d="M36 17v-7" stroke="#6b4423" stroke-width="3.5" stroke-linecap="round"/>',
  };
  const look = (kind, id) => (kind === 'theme' ? lookCity(id) : kind === 'dice' ? lookDice(id) : `<svg viewBox="0 0 72 56" aria-hidden="true">${OUTFIT_LOOK[id] || OUTFIT_LOOK.none}</svg>`);
  // The red chop on the daily stamp card.
  const stamp = () => '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="#d6202f"/><circle cx="16" cy="16" r="10" fill="none" stroke="#ffd9a0" stroke-width="1.6"/><path d="M16 8.5l2.3 4.7 5.2.8-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L8.5 14l5.2-.8z" fill="#ffe9b8"/></svg>';
  // ---- A small picture for every headline. 64 x 64, same outline as the icons. ----
  const jk = (x = 32, y = 0, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="0" cy="17" r="9" fill="#f2c79a"/><path d="M-9 15q0-10 9-10t9 10q-4-4-9-4t-9 4z" fill="#d9dde3"/><path d="M-6 17h4M2 17h4" stroke-width="2.4"/><path d="M-16 46c0-14 5-19 16-19s16 5 16 19z" fill="#24262e"/><path d="M-5 27l5 8 5-8M0 35v11" stroke="#6b7080" stroke-width="1.8" fill="none"/></g>`;
  const flat = (x, y, h, c, w = 14) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="1.5" fill="${c}"/>${Array.from({ length: Math.floor((h - 4) / 7) }, (_, r) => `<path d="M${x + 3} ${y - h + 5 + r * 7}h3m2.5 0h3" stroke="#fff7e6" stroke-width="2.6"/>`).join('')}`;
  const arrow = (up, x, y) => (up ? `<path d="M${x} ${y}l8-9 8 9h-5v9h-6v-9z" fill="${GR}"/>` : `<path d="M${x} ${y}l8 9 8-9h-5v-9h-6v9z" fill="${RD}"/>`);
  const NEWS_PIC = [
    () => jk(20, 8) + `<rect x="37" y="24" width="21" height="21" rx="4" fill="#2f9e54"/><rect x="42.5" y="29.5" width="10" height="10" rx="2" fill="${GD}"/><path d="M42 24v-5M48 24v-5M54 24v-5M42 45v5M48 45v5M54 45v5" stroke-width="2.4"/>`,
    () => jk(18, 8) + `<g transform="rotate(24 46 34)"><path d="M46 10v46" stroke="#a9744a" stroke-width="2.6"/><rect x="40.5" y="13" width="11" height="8" rx="3.5" fill="#b5532a"/><rect x="40.5" y="23" width="11" height="8" rx="3.5" fill="#c9672f"/><rect x="40.5" y="33" width="11" height="8" rx="3.5" fill="#b5532a"/></g>`,
    () => `<rect x="7" y="18" width="50" height="27" rx="5" fill="#2b2f3f"/><circle cx="21" cy="31.5" r="8.5" fill="#5a6278"/><circle cx="43" cy="31.5" r="8.5" fill="#5a6278"/><path d="M21 25v13M14.5 31.5h13M43 25v13M36.5 31.5h13" stroke-width="2"/><path d="M12 45v6h22v-6" fill="${GD}"/>` + arrow(1, 42, 14),
    () => jk(18, 8) + flat(36, 54, 36, '#4fb3d9') + flat(49, 54, 25, '#8a5a3c', 11),
    () => flat(37, 40, 32, '#4fb3d9', 18) + [9, 19, 29, 39, 49].map((x, k) => `<circle cx="${x + 2}" cy="${45 - k % 2}" r="4" fill="#f2c79a"/><path d="M${x - 3} 59c0-7 2-9 5-9s5 2 5 9z" fill="${[RD, GD, TL, PU, BL][k]}"/>`).join(''),
    () => flat(9, 54, 34, '#e23b3b') + flat(25, 54, 24, '#f2c21b') + `<g stroke="#4aa6ea" stroke-width="3"><path d="M48 14v24M37.5 20l21 12M58.5 20l-21 12"/></g>` + arrow(0, 40, 48),
    () => flat(8, 55, 40, '#d1478f', 18) + `<path d="M34 15h23v15H43l-5 6v-6h-4z" fill="#fffaf0"/><path d="M39 20h13M39 25h9" stroke="${RD}" stroke-width="2.4"/>` + arrow(1, 38, 50),
    () => `<path d="M6 32L25 17l19 15z" fill="#b5532a"/><rect x="10" y="32" width="30" height="21" fill="#fffaf0"/><path d="M21 53V41h8v12z" fill="${GD}"/><path d="M44 21l5-7h8l5 7-9 11z" fill="#7ee0ff"/><path d="M44 21h18" stroke-width="1.8"/>`,
    () => `<path d="M5 40L22 27l17 13z" fill="#dfeaf5"/><rect x="9" y="40" width="26" height="16" fill="#fffaf0"/><circle cx="46" cy="23" r="12" fill="#9fb4c8"/><path d="M42 17h6a3 3 0 0 1 0 6h-6zm0 6h7a3 3 0 0 1 0 6h-7z" fill="none" stroke-width="2.4"/><g fill="#8fd0ff" stroke="none"><circle cx="12" cy="14" r="2.5"/><circle cx="24" cy="9" r="2"/><circle cx="45" cy="47" r="2.5"/><circle cx="56" cy="42" r="2"/></g>`,
    () => `<path d="M7 27L32 12l25 15v4H7z" fill="${GD}"/><path d="M14 31v17M26 31v17M38 31v17M50 31v17" stroke-width="4.5"/><path d="M7 48h50v7H7z" fill="${CR}"/><circle cx="49" cy="18" r="10" fill="${RD}"/><path d="M45 22l8-8" stroke="#fff" stroke-width="2.6"/><circle cx="45.5" cy="15" r="1.6" fill="#fff" stroke="none"/><circle cx="52.5" cy="21.5" r="1.6" fill="#fff" stroke="none"/>`,
    () => flat(10, 50, 34, '#b8a98f') + flat(28, 50, 24, '#a89a82') + `<circle cx="50" cy="17" r="7" fill="#ff9d5a"/><g stroke="#8d8577" stroke-width="4.5" fill="none"><path d="M5 27q9-6 18 0t18 0 18 0"/><path d="M5 39q9-6 18 0t18 0 18 0"/><path d="M5 51q9-6 18 0t18 0 18 0"/></g>`,
    () => `<path d="M20 57V31h24v26z" fill="${RD}"/><path d="M15 27h34v7H15z" fill="${CR}"/><circle cx="32" cy="13" r="7" fill="#f2c79a"/><path d="M22 27c0-5 4-7 10-7s10 2 10 7z" fill="#fff"/><path d="M27 41h10M27 47h10" stroke="#fff" stroke-width="2.6"/><path d="M52 8v18" stroke-width="2.4"/><path d="M52 9h9v5.5h-9z" fill="${RD}"/><path d="M52 14.5h9V20h-9z" fill="#fff"/>`,
    () => `<path d="M6 20h52v10a5 5 0 0 0 0 9v10H6V39a5 5 0 0 0 0-9z" fill="${GD}"/><text x="32" y="41" font-size="17" font-weight="800" text-anchor="middle" font-family="'Baloo 2',sans-serif" fill="${RD}" stroke="none">8888</text><path d="M13 12l3 4M32 8v5M51 12l-3 4" stroke-width="2.6"/>`,
    () => `<rect x="9" y="17" width="28" height="23" rx="7" fill="#9fd6e8"/><circle cx="18" cy="28" r="3" fill="${IK}" stroke="none"/><circle cx="28" cy="28" r="3" fill="${IK}" stroke="none"/><path d="M23 17v-6"/><circle cx="23" cy="9" r="2.6" fill="${RD}"/><path d="M13 55c0-8 3-11 10-11s10 3 10 11z" fill="#5a6278"/>` + flat(44, 55, 24, '#f08a24', 13) + arrow(0, 42, 19),
    () => flat(8, 56, 44, '#f08a24', 18) + `<rect x="33" y="20" width="24" height="31" rx="3" fill="#8b98a1"/><path d="M37 26h16M37 33h16M37 40h16" stroke-width="2.6"/><path d="M36 47q6-7 9 0t10-3" stroke="${RD}" stroke-width="2.8" fill="none"/>`,
    () => jk(18, 8) + `<circle cx="46" cy="31" r="14" fill="#fffaf0"/><path d="M46 22v9l7 4" stroke="${RD}" stroke-width="3" fill="none"/>`,
    () => `<path d="M8 55c0-16 8-22 18-22 12 0 14 12 26 9" fill="none" stroke="#e8602f" stroke-width="10"/><path d="M42 40V21a9 9 0 0 1 18 0v6H50" fill="#e8602f"/><circle cx="51" cy="20" r="2.6" fill="${IK}" stroke="none"/><path d="M42 14l-5-6M48 12l-1-7" stroke-width="3"/><path d="M14 45l5-7M24 40l4-7" stroke="${GD}" stroke-width="3"/><path d="M4 57h56" stroke="#2f9e54" stroke-width="4"/>`,
    () => `<circle cx="27" cy="34" r="19" fill="#a7c14a"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => { const t = k * 0.628; return `<path d="M${(27 + Math.cos(t) * 17).toFixed(1)} ${(34 + Math.sin(t) * 17).toFixed(1)}l${(Math.cos(t) * 7).toFixed(1)} ${(Math.sin(t) * 7).toFixed(1)}" stroke-width="3"/>`; }).join('')}<path d="M27 15v-6" stroke-width="4"/><circle cx="21" cy="32" r="2.5" fill="${IK}" stroke="none"/><circle cx="33" cy="32" r="2.5" fill="${IK}" stroke="none"/><path d="M21 40q6 5 12 0" fill="none"/>` + arrow(0, 45, 49),
    () => `<rect x="14" y="6" width="27" height="50" rx="6" fill="#23262f"/><rect x="18" y="12" width="19" height="35" rx="2" fill="#dff4ff"/><path d="M20 30l7.5-7 7.5 7v10H20z" fill="#e23b3b"/><path d="M42 16h16v12h-8l-4 5v-5h-4z" fill="${GD}"/><path d="M47 22h6" stroke-width="2.4"/>`,
    () => `<path d="M12 24h28l3 31H9z" fill="#ff8fb3"/><path d="M19 24c0-15 14-15 14 0" fill="none" stroke-width="3"/><path d="M40 31h15l2 24H38z" fill="${GD}"/><path d="M43 31c0-10 9-10 9 0" fill="none" stroke-width="2.6"/><path d="M26 33l2.3 4.6 5 .7-3.7 3.5.9 5-4.5-2.3-4.5 2.3.9-5-3.7-3.5 5-.7z" fill="#fff" stroke-width="1.4"/>`,
  ];
  const WILD_PIC = {
    enbloc: () => flat(8, 55, 38, '#d1478f', 17) + flat(27, 55, 29, '#d1478f') + `<path d="M56 57V8H34" stroke="#f0a500" stroke-width="4.5" fill="none"/><path d="M38 8v10" stroke-width="2.2"/><circle cx="38" cy="23" r="5.5" fill="#3c3f4d"/>` + arrow(1, 41, 45),
    inherit: () => `<rect x="10" y="8" width="44" height="48" rx="5" fill="#b8741c"/><rect x="16" y="14" width="32" height="36" fill="#fff3dc"/><circle cx="32" cy="27" r="8.5" fill="#f2c79a"/><path d="M23.5 25q0-9 8.5-9t8.5 9" fill="none" stroke="#d9dde3" stroke-width="4"/><path d="M28 27h3M33 27h3" stroke-width="2.4"/><path d="M29 32q3 2 6 0" fill="none"/><path d="M18 50c0-9 5-13 14-13s14 4 14 13z" fill="${BL}"/>`,
    cb: () => `<rect x="13" y="6" width="38" height="52" rx="6" fill="#e9eef1"/><rect x="22" y="14" width="20" height="36" rx="4" fill="#3c3f4d"/><rect x="25" y="32" width="14" height="15" rx="3" fill="${RD}"/><path d="M29 21h6" stroke="#fff" stroke-width="2.8"/>`,
    bubble: () => flat(16, 50, 27, '#4fb3d9') + flat(32, 50, 37, '#f08a24') + `<circle cx="32" cy="31" r="27" fill="#bfe9ff" fill-opacity=".45"/><path d="M14 24q3-10 12-13" stroke="#fff" stroke-width="4" fill="none"/>`,
  };
  const newsPic = (k) => { const f = typeof k === 'number' ? NEWS_PIC[k] : WILD_PIC[k]; return f ? `<svg viewBox="0 0 64 64" aria-hidden="true"><g stroke="${IK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${f()}</g></svg>` : svg(ICON.news()); };
  return { TOKENS, building, token, sqIcon, luck, city, SKIES, die, ICON, svg, ui, UI, face, FACES, look, stamp, newsPic };
})();

// The Asian koel ('uwu bird'), male song. Rebuilt note by note from the sound charts of three wild birds in Singapore:
// level at about 1.09 kHz, a swell up to 1.35 kHz, then it falls away to 0.9 kHz. The 5th and 7th overtones give it the reedy edge.
// Every call in a series starts about 3% higher and louder, and the gaps get shorter.
var KoelCall = (() => {
  const PITCH = [[0, 1.012], [.02, 1.0], [.06, .993], [.12, 1.003], [.17, 1.014], [.209, 1.034], [.246, 1.066], [.283, 1.115], [.32, 1.175], [.347, 1.212], [.375, 1.238], [.398, 1.24], [.421, 1.226], [.439, 1.188], [.458, 1.13], [.476, 1.072], [.504, 1.03], [.527, .975], [.55, .925], [.577, .882], [.614, .845], [.66, .815]];
  const LOUD = [[0,0], [.012, .24], [.05, .3], [.12, .31], [.165, .26], [.19, .1], [.211, .3], [.246, .42], [.292, .62], [.329, .92], [.356, .86], [.384, 1], [.412, .97], [.435, .8], [.467, .56], [.504, .36], [.55, .22], [.596, .1], [.642, .03], [.678,0]];
  const OVER = [[1, 1, 1], [2, .045, .07], [3, .022, .035], [4, .012, .055], [5, .1, .17], [6, .012, .03], [7, .055, .06], [8, .012, .02], [9, .025, .02], [10, .01, .016], [11, .016, .012]]; // overtone, strength at the start, strength at the top
  const at = (a, t) => { let i = 1; while (i < a.length - 1 && a[i][0] < t) i++; const p = a[i - 1], q = a[i], u = Math.max(0, Math.min(1, (t - p[0]) / (q[0] - p[0]))); return p[1] + (q[1] - p[1]) * u; };
  const GAPS = [1.9, 1.75, 1.6, 1.45, 1.3, 1.2], BASE = 1085, LEN = .72, kept = {};
  // one call as plain samples: n = 1 to 7, its place in the series
  function data(rate, n = 1) {
    const key = rate + ':' + n; if (kept[key]) return kept[key];
    const N = Math.ceil(LEN * rate), w = new Float32Array(N), f0 = BASE * Math.pow(1.029, n - 1), keen = .75 + n * .07; let ph = 0, r = 7 + n, j1 = 0, j2 = 0, b1 = 0, b2 = 0, top = 1e-6;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 1073741823.5 - 1; };
    for (let i = 0; i < N; i++) {
      const t = i / rate; j1 += (rnd() - j1) * (90 / rate); j2 += (rnd() - j2) * (260 / rate); // the small unsteadiness of a living throat
      const f = f0 * at(PITCH, t) * (1 + j1 * .11), loud = at(LOUD, t) * (1 + j2 * .9), up = Math.max(0, Math.min(1, (t - .18) / .18)); ph += f / rate; if (ph > 1e6) ph -= 1e6;
      let s = 0; for (let k = 0; k < OVER.length; k++) { const o = OVER[k]; if (f * o[0] > rate * .46) break; s += Math.sin(6.283185307 * ph * o[0] + o[0] * o[0] * .7) * (o[1] + (o[2] - o[1]) * up) * (k ? keen : 1); }
      const x = rnd(), g = 2 * Math.sin(3.14159265 * Math.min(.24, f / rate)); b2 += g * b1; b1 += g * (x - b2 - b1 * .22); // breath, tuned to the note
      w[i] = (s + b1 * .035) * loud; top = Math.max(top, Math.abs(w[i]));
    }
    // it calls between blocks of flats: a soft early answer from the walls
    const wet = new Float32Array(w); [[.031, .16], [.057, .11], [.093, .075], [.141, .045]].forEach(([d, v]) => { const o = Math.round(d * rate); for (let i = o; i < N; i++) wet[i] += w[i - o] * v; });
    const fade = Math.round(.03 * rate); for (let i = 0; i < N; i++) wet[i] = wet[i] / top * .8 * Math.min(1, (N - i) / fade);
    return (kept[key] = wet);
  }
  return { data, GAPS, LEN };
})();
