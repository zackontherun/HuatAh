const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the production playback loop with a virtual clock and a recording board.
const ui = fs.readFileSync(path.join(__dirname, '../src/ui.js'), 'utf8');
const playback = [
  ui.match(/const STEP_MS = .*;/)[0],
  ui.match(/const W = .*;/)[0],
  ui.match(/const spd3 = .*;/)[0],
  ui.slice(ui.indexOf('const ROUND_EV ='), ui.indexOf('// "7" pops up'))
].join('\n');
const events = [1, 2, 3].flatMap(p => [
  { t: 'turn', p }, { t: 'dice', p, d: [3, 4] }, { t: 'move', p, from: 0, to: 7 }
]);

async function run(speed, watch = true, skipAt = Infinity) {
  const focus = [], hops = [], lines = [], noop = () => {};
  let elapsed = 0;
  const ctx = vm.createContext({
    prefs: { speed, watch }, runId: 1, S: { turn: 0 }, H: { N: 36 }, G3: true,
    rushing: false, CARRY: { p: 1 }, disp: { pos: [] }, at3: [], Snd: { step: noop },
    pace3: noop, hl: noop, renderDanger: noop, hideBanner: noop, aucClose: noop,
    recapPlan: noop, recapOpen: noop, recapHold: noop, players3: noop, $: noop,
    rollPop: noop, carry: noop, isHuman: noop, hold3: p => p,
    nap: async ms => { elapsed += ms; },
    recapLine: (_, n) => lines.push(n),
    look3: (_, o) => focus.push(...o.ks),
    c3: async (name, p, i, ms) => {
      if (name !== 'hop') return;
      hops.push(p);
      elapsed += ms / vm.runInContext('spd3()', ctx);
      if (hops.length === skipAt) ctx.rushing = true;
    }
  });
  vm.runInContext(playback, ctx);
  await ctx.montage(events, { turn: 1 }, false, false);
  assert.deepEqual(ctx.disp.pos.slice(1), [7, 7, 7]);
  assert.deepEqual(lines, [0, 1, 2]);
  return { elapsed, focus, hops };
}

test('opponents take turns and respect the selected playback rate', async () => {
  for (const speed of [1, 2, 4]) {
    const { focus, hops, elapsed } = await run(speed);
    assert.deepEqual(focus, [1, 2, 3]);
    assert.deepEqual(hops, [1, 2, 3].flatMap(p => Array(7).fill(p)));
    assert.equal(elapsed * speed, 3 * (550 + 7 * 215 + 400) + 200);
  }
});

test('skip and watch-off finish all moves and recaps without extra camera changes', async () => {
  const skipped = await run(1, true, 2);
  assert.deepEqual(skipped.focus, [1]);
  assert.deepEqual(skipped.hops, [1, 1]);
  const off = await run(1, false);
  assert.deepEqual(off.hops, []);
  assert.deepEqual(off.focus, []);
});
