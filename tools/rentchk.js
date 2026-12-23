// Run from the tools folder: node rentchk.js 300
// Every time a mover stops on a square another player owns, the step's events must show rent or a reason for none.
const H = require('../src/engine.js');
const N = +process.argv[2] || 300;
let stops = 0, bad = 0; const ex = [];
const why = new Set(['rent', 'rentOff', 'shield']);
for (let g = 0; g < N; g++) {
  const s = H.newGame({ players: [0, 1, 2, 3].map((i) => ({ name: 'B' + i, kind: 'bot', token: (g + i * 3) % 12 })), maxRounds: 15, botStyle: 'kiasu', ballot: true, auctions: true, powers: true, luck: true, seed: g + 7 });
  let steps = 0;
  while (s.phase !== 'over' && steps++ < 80000) {
    const p = s.turn, before = s.players[p].pos, ph = s.phase, rnd = s.round, dbl = s.players[p].doubles;
    const ev = H.botStep(s);
    const moved = ev.filter((e) => e.t === 'move' && e.p === p);
    if (!moved.length || !ev.some((e) => e.t === 'dice')) continue;
    const at = s.players[p].pos, q = H.SQ[at], o = s.own[at];
    if (!q || !['prop', 'mrt', 'util'].includes(q.type) || o < 0 || o === p || s.players[p].jail) continue;
    if (ev.some((e) => e.t === 'tekong' || e.t === 'card')) continue;
    stops++;
    const ok = ev.some((e) => why.has(e.t)) || ev.some((e) => e.t === 'log' && /No rent|no rent|mortgaged/.test(e.text || ''));
    if (!ok) { bad++; if (ex.length < 6) ex.push({ g, round: rnd, p, at: q.name, owner: o, dblBefore: dbl, phase: ph, evs: ev.map((e) => e.t).join(',') }); }
  }
}
console.log(`stops on others' squares: ${stops}, with no rent and no reason: ${bad}`);
ex.forEach((x) => console.log(JSON.stringify(x)));
