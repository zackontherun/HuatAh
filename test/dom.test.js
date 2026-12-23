const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { Window } = require('happy-dom');

async function boot(w, h, prefs, saved) {
  const win = new Window({ width: w, height: h, url: 'https://example.test/', settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true, navigator: { userAgent: 'test' } } });
  const errors = [];
  win.addEventListener('error', (e) => { const t = String(e.error || e.message); if (!/external stylesheet/.test(t)) errors.push(t); });
  win.console.error = (...a) => { const t = a.join(' '); if (!/external stylesheet/.test(t)) errors.push(t); };
  win.localStorage.setItem('huat.prefs.v1', JSON.stringify(Object.assign({ sound: false, speed: 400, ballot: false }, prefs || {})));
  if (saved) win.localStorage.setItem('huat.save.v1', saved);
  const html = fs.readFileSync(__dirname + '/../dist/index.html', 'utf8');
  win.document.write(html);
  await win.happyDOM.waitUntilComplete();
  // 1.7: the home screen has 4 buttons; these tests use the Custom game form.
  if (!saved) { const cu = win.document.querySelector('#setup #custom'); if (cu) cu.click(); }
  return { win, doc: win.document, errors };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function drive(win, doc, maxSteps = 6000, choose = {}) {
  const hk = win.__huat;
  let steps = 0, picks = 0, buys = 0, cards = 0, deals = 0, debts = 0, trades = 0, manages = 0, coe = 0, stalls = 0;
  while (steps++ < maxSteps) {
    await sleep(2);
    if (hk.S && hk.S.phase === 'over') break;
    const m = doc.querySelector('#modal.show');
    if (m) {
      const id = (s) => m.querySelector(s);
      if (id('#aout')) { if (steps % 3 === 0 && id('#a1') && !id('#a1').disabled) id('#a1').click(); else id('#aout').click(); continue; }
      if (id('#yes') || id('#no')) { if (id('#yes') && !id('#yes').disabled && steps % 3) { id('#yes').click(); buys++; } else id('#no').click(); continue; }
      if (id('.cardbox #ok')) { id('#ok').click(); cards++; continue; }
      if (id('#ok')) { id('#ok').click(); continue; }
      if (id('#pr')) { id('#pr').click(); continue; }
      if (id('#cb')) { const r = id('#cr'); if (r && !r.disabled) { r.value = String(Math.min(+r.max, (steps % 4) * 300)); r.dispatchEvent(new win.Event('input')); } id('#cb').click(); coe++; continue; }
      if (id('#sg')) { (steps % 2 && !id('#sg').disabled ? id('#sg') : id('#sw')).click(); stalls++; continue; }
      if (id('#twoGo')) { id(steps % 3 ? '#twoGo' : '#twoNo').click(); continue; }
      if (id('[data-ang]')) { const bs = [...m.querySelectorAll('[data-ang]')].filter((b) => !b.disabled); if (bs.length) { bs[steps % bs.length].click(); picks++; } continue; }
      if (id('#y') && id('#n')) { (steps % 2 ? id('#y') : id('#n')).click(); deals++; continue; }
      if (id('#pay')) { debts++; if (!id('#pay').disabled) id('#pay').click(); else if (debts % 2) id('#auto').click(); else id('#gg').click(); continue; }
      if (id('#again')) break;
      if (id('#x')) { id('#x').click(); continue; }
      continue;
    }
    if (hk.busy) continue;
    const acts = [...doc.querySelectorAll('#acts button')];
    if (!acts.length) continue;
    // sometimes open manager and build, sometimes trade
    if (choose.extras && steps % 37 === 0) {
      const mp = acts.find((b) => b.dataset.k === 'prop');
      if (mp) { mp.click(); manages++; await sleep(1); const mm = doc.querySelector('#modal.show'); const b = mm && [...mm.querySelectorAll('[data-a]')].find((x) => !x.disabled && x.dataset.a[0] === 'b'); if (b) b.click(); const x = doc.querySelector('#modal.show #x'); if (x) x.click(); continue; }
    }
    if (choose.extras && steps % 53 === 0) {
      const tb = acts.find((b) => b.dataset.k === 'trade');
      if (tb) { tb.click(); trades++; await sleep(1); let mm = doc.querySelector('#modal.show'); const c = mm.querySelector('[data-s="r"]'); if (c) c.click(); mm = doc.querySelector('#modal.show'); const plus = mm.querySelector('[data-c="g+"]'); if (plus) plus.click(); mm = doc.querySelector('#modal.show'); mm.querySelector('#go').click(); await sleep(1); const x = doc.querySelector('#modal.show #x'); if (x) x.click(); continue; }
    }
    const main = acts.find((b) => b.classList.contains('big') && !b.disabled) || acts.find((b) => !b.disabled);
    if (main) main.click();
  }
  return { steps, picks, buys, cards, deals, debts, trades, manages, coe, stalls };
}

for (const [w, h] of [[747, 253], [932, 430], [390, 844]]) {
  test(`full game at ${w}x${h} with a human and 3 bots, no script errors`, async () => {
    const { win, doc, errors } = await boot(w, h, { len: 15 });
    assert.ok(doc.querySelector('#setup #go'), 'setup screen shows');
    doc.querySelector('#setup #go').click();
    await sleep(5);
    assert.strictEqual(doc.querySelectorAll('.cell').length, 36);
    const r = await drive(win, doc, 32000, { extras: true });
    const S = win.__huat.S;
    console.log(w + 'x' + h, JSON.stringify(r), 'phase', S && S.phase, 'round', S && S.round);
    assert.strictEqual(S.phase, 'over', 'game finished');
    for (let n = 0; n < 500 && !doc.querySelector('#modal.show #again'); n++) await sleep(4); // the last 4D draw plays first
    assert.ok(doc.querySelector('#modal.show #again'), 'game over sheet');
    assert.deepStrictEqual(errors, []);
    // layout: board fits viewport
    const board = doc.querySelector('#board');
    const bw = parseFloat(board.style.width), bh = parseFloat(board.style.height);
    assert.ok(bw <= w && bh <= h, `board ${bw}x${bh} fits ${w}x${h}`);
    await win.happyDOM.close();
  });
}

test('pass-and-play with two people and saved game resumes', async () => {
  const { win, doc, errors } = await boot(747, 253, { len: 15, seats: [
    { name: 'Zac', kind: 'human', token: 0 }, { name: 'Wife', kind: 'human', token: 4 }, { name: 'Ah Beng', kind: 'bot', token: 3 }, { name: 'x', kind: 'off', token: 2 }] });
  doc.querySelector('#setup #go').click();
  await sleep(5);
  await drive(win, doc, 300);
  const saved = win.localStorage.getItem('huat.save.v1');
  assert.ok(saved, 'game saved');
  const st = JSON.parse(saved);
  assert.strictEqual(st.players.length, 3);
  assert.deepStrictEqual(errors, []);
  await win.happyDOM.close();
  const b = await boot(747, 253, {}, saved);
  assert.ok(b.doc.querySelector('#resume'), 'continue button shows');
  b.doc.querySelector('#resume').click();
  await sleep(5);
  assert.strictEqual(b.win.__huat.S.players[1].name, 'Wife');
  const r = await drive(b.win, b.doc, 20000);
  assert.strictEqual(b.win.__huat.S.phase, 'over');
  assert.deepStrictEqual(b.errors, []);
  await b.win.happyDOM.close();
});

test('Steady rent setup, offer preview, district build and final rent labels', async () => {
  const { win, doc, errors } = await boot(390, 844, {len: 10, tut: 1});
  const get = selector => doc.querySelector(selector);
  try {
    get('#steady').click();
    get('#setup #go').click();
    const game = win.__huat, s = game.S;
    assert.equal(s.steady, true);
    s.own[6] = s.own[8] = 0;
    s.own[9] = 1;
    s.round = 10;
    game.renderAll();
    assert.match(get('#round').textContent, /Final/);
    assert.match(get('#c9 .pr').textContent, /150k/);
    get('[data-k="trade"]').click();
    get('[data-s="r"][data-i="9"]').click();
    for (const n of [1000,1000,500,100]) get('[data-c^="g"][data-amount="' + n + '"]').click();
    assert.match(get('.step b').textContent, /2.6M/);
    assert.match(get('.setNote').textContent, /You complete BTO North East/);
    assert.equal(s.own[9], 1, 'preview does not transfer the title');
    get('#x').click();
    s.own[9] = 0;
    game.renderAll();
    get('[data-k="prop"]').click();
    for (let i = 0; i < 5; i++) get('[data-a="gB"]').click();
    assert.equal(s.lvl[9], 5);
    assert.equal(s.players[0].cash, 7500);
    assert.ok(get('#c9 .ic svg'));
    assert.equal(get('#c9 .pr').textContent, game.H.fmt(game.H.landingRent(s,9,7)));
    assert.equal(get('[data-a="gB"]'), null);
    assert.deepEqual(errors, []);
  } finally {
    await win.happyDOM.close();
  }
});

test('one tap on Roll again actually rolls the dice', async () => {
  const { win, doc, errors } = await boot(390,844,{tut:1});
  try {
    doc.querySelector('#setup #go').click();
    const game = win.__huat;
    game.S.phase = 'end';
    game.S.again = true;
    game.S.dice = [0,0];
    game.renderAll();
    doc.querySelector('[data-k="roll"]').click();
    assert.ok(game.S.dice.every(n => n > 0));
    assert.equal(game.S.turn, 0);
    assert.equal(game.S.round, 1);
    assert.deepEqual(errors, []);
  } finally {
    await win.happyDOM.close();
  }
});

test('BTO Ballot game at iPhone size plays to the end with the ballot sheet and lobangs', async () => {
  const { win, doc, errors } = await boot(390, 844, { len: 10, ballot: true, tut: 1 });
  assert.ok(doc.querySelector('#ballot').checked);
  doc.querySelector('#setup #go').click();
  await sleep(5);
  assert.ok(doc.querySelector('#modal.show .sheet.ballot'), 'ballot sheet shows');
  assert.strictEqual(win.__huat.S.own.filter((o) => o >= 0).length, 8);
  const r = await drive(win, doc, 32000, { extras: true });
  assert.strictEqual(win.__huat.S.phase, 'over', JSON.stringify(r));
  assert.deepStrictEqual(errors, []);
  await win.happyDOM.close();
});

test('1.8 danger lights, deal warning, half-price bail, and no banner over a sheet', async () => {
  const { win, doc, errors } = await boot(390, 844, { tut: 1, speed: 400 });
  const get = (q) => doc.querySelector(q);
  try {
    get('#setup #go').click();
    const game = win.__huat, s = game.S;
    assert.strictEqual(s.players.length, 4, 'four players by default');
    s.own.fill(-1); s.players.forEach((p) => { p.pos = 0; }); s.players[0].token = 0;
    [6, 8, 9].forEach((i) => { s.own[i] = 1; s.lvl[i] = 4; });
    game.sync(); game.renderAll();
    assert.ok(get('#board').classList.contains('danger'));
    assert.deepStrictEqual([...doc.querySelectorAll('.cell.deadly')].map((c) => +c.dataset.i), [6, 8, 9]);
    assert.match(get('#msg .tx').textContent, /Danger ahead: 39% chance of paying up to/);
    assert.ok(get('#acts [data-k="roll"]').classList.contains('hot'));
    assert.strictEqual(doc.querySelectorAll('#city [data-b]').length, 3, 'three buildings in the city');
    // roll into it: lights go off again when the turn's events are done
    await game.act(game.H.roll);
    assert.ok(!doc.querySelector('.cell.deadly') || game.S.again);
    // deal offer that hands over a set
    s.own.fill(-1); s.lvl.fill(0); s.own[6] = s.own[8] = 1; s.own[9] = 0;
    s.turn = 1; s.phase = 'deal'; s.proposal = { from: 1, to: 0, give: [], get: [9], cashGive: 2000, cashGet: 0, bot: true };
    doc.querySelector('#modal').classList.remove('show');
    get('#banner').className = 'show bad';
    game.next();
    assert.match(get('.dealNote.bad').textContent, /Ah Beng completes BTO North East/);
    assert.strictEqual(get('#banner').className, '', 'the banner makes way for the sheet');
    // 2.2: ask the bot for more, once; the sheet comes back with its answer and no more asks
    const asks = doc.querySelectorAll('#modal [data-x]');
    assert.strictEqual(asks.length, 3);
    const before = s.proposal.cashGive;
    doc.querySelector('#modal [data-x="500"]').click();
    for (let t = 0; t < 60 && !(doc.querySelector('#modal.show #y')); t++) await sleep(20);
    assert.ok(game.S.proposal && game.S.proposal.countered, 'still a deal on the table');
    assert.ok(game.S.proposal.cashGive >= before && game.S.proposal.cashGive <= before + 500);
    assert.strictEqual(doc.querySelectorAll('#modal [data-x]').length, 0, 'one try only');
    assert.match(get('#modal .reply').textContent, /more|best price/);
    get('#n').click(); await sleep(20);
    // Soft-Boiled pays half to leave Tekong
    s.turn = 0; s.phase = 'roll'; s.again = false; s.players[0].token = 9; s.players[0].jail = true; s.players[0].pos = 13; s.players[0].cash = 300;
    doc.querySelector('#modal').classList.remove('show');
    game.sync(); game.renderAll();
    const bail = get('#acts [data-k="bail"]');
    assert.match(bail.textContent, /\$250k/); assert.strictEqual(bail.disabled, false);
    assert.deepStrictEqual(errors, []);
  } finally { await win.happyDOM.close(); }
});

test('1.8 Play now: 4 players, first game is simpler, and the results tell a moment', async () => {
  const { win, doc, errors } = await boot(390, 844, { tut: 1, speed: 400 });
  try {
    doc.querySelector('#setup #back').click();
    doc.querySelector('#now').click(); await sleep(5);
    const game = win.__huat, s = game.S;
    assert.strictEqual(s.players.length, 4); assert.strictEqual(s.simple, true);
    s.own[6] = s.own[8] = s.own[9] = 1; [6, 8, 9].forEach((i) => { s.lvl[i] = 5; });
    s.players[0].pos = 0; game.H.roll(s, [3, 3]);
    s.round = 15; if (s.phase === 'debt') game.H.giveUp(s); if (s.phase !== 'over') game.H.finish(s, []);
    doc.querySelector('#modal').classList.remove('show'); game.sync(); game.next();
    assert.ok(doc.querySelector('.sheet.over .mom strong').textContent.length > 1);
    assert.match(doc.querySelector('.unlock').textContent, /Unlocked/);
    assert.strictEqual(JSON.parse(win.localStorage.getItem('huat.prefs.v1')).done, 1);
    doc.querySelector('#again').click(); await sleep(5);
    assert.strictEqual(win.__huat.S.simple, false, 'the rematch has everything');
    assert.deepStrictEqual(errors, []);
  } finally { await win.happyDOM.close(); }
});

test('2.0 jackpot and 4D: spin, choose, and buy a number from the sheet', async () => {
  const { win, doc, errors } = await boot(390, 664, { len: 10, tut: 1, done: 1, ballot: false });
  const until = async (f, n = 1500) => { while (n-- > 0 && !f()) await sleep(4); return f(); };
  doc.querySelector('#setup #back').click(); // boot() opens the custom form
  doc.querySelector('#now').click();
  const luck = () => doc.querySelector('#acts [data-k="luck"]');
  const roll = () => doc.querySelector('#acts [data-k="roll"]');
  assert.ok(await until(() => { const b = doc.querySelector('#modal.show button'); if (b && !roll()) b.click(); if (doc.querySelector('#modal.show')) win.document.querySelector('#modal').classList.remove('show'); return roll(); }), 'your turn starts');
  const S = () => win.__huat.S;
  assert.strictEqual(luck(), null, 'the machine opens at your first Payday');
  S().players[0].luckOn = true; win.__huat.renderAll();
  assert.ok(luck(), 'button shows once open');
  assert.match(doc.querySelector('#potSign b').textContent, /^\$1\.5M$/);
  // a spin that wins
  const H2 = win.__huat.H;
  S().luck.mark = H2.POT_CAP; let k = 1; for (; ; k++) { const c = JSON.parse(JSON.stringify(S())); c.seed = k; if (H2.spin(c, 400).find((e) => e.t === 'spin').win === 800) break; }
  S().seed = k;
  luck().click();
  assert.ok(doc.querySelector('.sheet.luck #spin'));
  doc.querySelector('[data-bet="400"]').click();
  doc.querySelector('#spin').click();
  assert.ok(await until(() => doc.querySelector('#home')), 'go big or go home shows');
  const before = S().players[0].cash;
  doc.querySelector('#home').click();
  assert.ok(await until(() => !win.__huat.busy && S().phase === 'roll'));
  assert.strictEqual(S().players[0].cash, before + 800);
  // a 4D ticket
  luck().click();
  const f = doc.querySelector('#fnum'); f.value = '8838'; doc.querySelector('#b4').click();
  assert.ok(await until(() => doc.querySelector('.slip b')), 'ticket shows');
  assert.strictEqual(doc.querySelector('.slip b').textContent, '8838');
  assert.strictEqual(S().luck.tix[0], '8838');
  assert.deepStrictEqual(errors, []);
  await win.happyDOM.close();
});

test('2.3.1 the Who\'s playing sheet shows each character and power once at the start', async () => {
  const { win, doc, errors } = await boot(390, 844, { len: 10, ballot: true, tut: 1 });
  try {
    doc.querySelector('#setup #go').click(); await sleep(5);
    const s = win.__huat.S;
    assert.ok(s.powers, 'powers are on by default');
    doc.querySelector('#modal.show .sheet.ballot #ok').click(); await sleep(5);
    const meet = doc.querySelector('#modal.show .sheet.meet');
    assert.ok(meet, 'Who\'s playing sheet shows after the ballot');
    assert.strictEqual(meet.querySelectorAll('.li').length, s.players.length);
    assert.match(meet.textContent, /Every character has a power/);
    meet.querySelector('#ok').click(); await sleep(5);
    assert.ok(s.metShown);
    assert.ok(!doc.querySelector('#modal.show .sheet.meet'), 'it closes and does not come back');
    assert.deepStrictEqual(errors, []);
  } finally { await win.happyDOM.close(); }
});
