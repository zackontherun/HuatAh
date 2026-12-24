const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const H = require('../src/engine.js');

// The recap lines of ui.js ("Ah Beng paid Lim $1.2M rent") are built by one pure function between two markers.
const src = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8');
const code = src.slice(src.indexOf('/*RECAP*/'), src.indexOf('/*RECAP END*/'));
const recapOf = new Function(code + '\nreturn recapOf;')();
const fmt = H.fmt || ((n) => '$' + n);
const names = ['Ah Beng', 'Auntie Mei', 'Uncle Lim', 'You'];
const nm = (k) => (k === 3 ? 'you' : names[k].split(' ')[1]);

test('recap lines match the change in cash over 200 bot games', () => {
  let lines = 0, big = 0, others = 0, odd = 0;
  for (let g = 0; g < 200; g++) {
    const s = H.newGame({ players: names.map((name, k) => ({ name, kind: 'bot', token: [3, 1, 2, 0][k], color: '#000' })), maxRounds: 15, botStyle: g % 3 ? 'kiasu' : 'chill', ballot: true, auctions: true, powers: true, chaos: g % 4 === 0, luck: g % 5 !== 0, steady: g % 7 === 0, seed: g + 1 });
    s.seed = 7919 * g + 3;
    let n = 0;
    while (s.phase !== 'over' && n++ < 20000) {
      // a few steps at a time, the way the montage shows them
      const first = s.turn, was = s.players.map((p) => p.cash), evs = [];
      for (let k = 0; k < 1 + (n % 7) && s.phase !== 'over'; k++) evs.push(...(H.botStep(s) || []));
      if (evs.some((e) => e.t === 'bankrupt')) continue; // shown as its own scene
      const out = recapOf(evs, first, nm, H, fmt);
      assert.strictEqual(new Set(out.map((x) => x.p)).size, out.length, 'one line per player');
      s.players.forEach((p, k) => {
        const l = out.find((x) => x.p === k), d = p.cash - was[k];
        assert.strictEqual(l ? l.net : 0, d, 'net change of ' + names[k]);
        if (!l) return;
        lines++;
        assert.strictEqual(l.all.reduce((a, o) => a + o.amt, 0), d, 'the parts add up: ' + l.text);
        // what a player reads: named amounts plus 'other' are exactly the change shown, also after rounding for display
        assert.strictEqual(l.parts.reduce((a, o) => a + o.amt, 0) + l.other, d, 'named plus other: ' + l.text);
        if (l.other) { others++; assert.ok(l.text.endsWith(fmt(Math.abs(l.other)) + ' in other ' + (l.other > 0 ? 'income' : 'costs')), l.text); }
        const read = (t) => { const m = /^\$([\d.]+)(M|k)$/.exec(t); return Math.round(m[1] * (m[2] === 'M' ? 1000 : 1)); };
        const seen = l.parts.reduce((a, o) => a + Math.sign(o.amt) * (o.amt ? read(fmt(Math.abs(o.amt))) : 0), 0) + Math.sign(l.other) * (l.other ? read(fmt(Math.abs(l.other))) : 0);
        assert.ok(Math.abs(seen - (d ? Math.sign(d) * read(fmt(Math.abs(d))) : 0)) <= 10, 'adds up as shown: ' + l.text + ' = ' + fmt(d));
        if (seen !== d) odd++;
        l.parts.filter((o) => o.amt).forEach((o) => assert.ok(l.text.includes(fmt(Math.abs(o.amt))), 'the amount is in the line: ' + l.text));
        // every amount of $500k or more is named, paid or received
        l.all.filter((o) => Math.abs(o.amt) >= 500).forEach((o) => { big++; assert.ok(l.parts.includes(o), 'named: ' + o.s); });
        const paid = {};
        evs.forEach((e) => { if (e.t === 'rent' && e.p === k && e.to !== k) paid[e.to] = 1; });
        Object.keys(paid).forEach((to) => { const o = l.all.find((x) => x.s.startsWith('paid ' + nm(+to) + ' ') && x.s.endsWith(' rent')); if (o) assert.ok(o.amt < 0); });
        assert.ok(!/undefined|NaN|null/.test(l.text), l.text);
        assert.ok(!names.some((x) => l.text.startsWith(x)) && !/^(Beng|Mei|Lim|you) /.test(l.text), 'starts with what the player did: ' + l.text);
        for (let j = 1; j < l.parts.length; j++) assert.ok(l.parts[j - 1].w >= l.parts[j].w, 'biggest first: ' + l.text);
      });
    }
  }
  assert.ok(lines > 5000 && big > 500 && others > 100, lines + ' lines, ' + big + ' big payments, ' + others + ' with other');
  assert.strictEqual(odd, 0, odd + ' lines are off by rounding');
});
