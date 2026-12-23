const test = require('node:test');
const assert = require('node:assert');
const H = require('../src/engine.js');

// Older tests check the base rules, so character powers and auctions are off unless a test turns them on.
const cfg = (n = 4, kind = 'bot', maxRounds = 0, extra = {}) => ({
  players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind, token: i, color: '#000' })),
  maxRounds, powers: false, auctions: false, ...extra,
});

function invariants(s) {
  const N = H.N;
  for (let i = 0; i < N; i++) {
    const q = H.SQ[i];
    if (!H.BUYABLE(q)) { assert.strictEqual(s.own[i], -1, 'non-buyable owned ' + i); continue; }
    if (s.own[i] >= 0) assert.ok(!s.players[s.own[i]].out, 'bankrupt owner at ' + i);
    if (s.own[i] < 0) { assert.strictEqual(s.lvl[i], 0); assert.strictEqual(s.mort[i], false); }
    assert.ok(s.lvl[i] >= 0 && s.lvl[i] <= 5);
    if (s.lvl[i] > 0) {
      assert.ok(H.groupOwned(s, q.group, s.own[i]), 'storeys without set at ' + q.name);
      assert.ok(!s.mort[i]);
      const g = H.GROUP_SQ[q.group].map((j) => s.lvl[j]);
      assert.ok(Math.max(...g) - Math.min(...g) <= 1, 'uneven building ' + q.group + ' ' + g);
    }
  }
  s.players.forEach((p) => {
    if (!p.out && s.phase !== 'debt') assert.ok(p.cash >= 0, p.name + ' negative cash ' + p.cash);
    assert.ok(Number.isFinite(p.cash));
    assert.ok(p.pos >= 0 && p.pos < N);
  });
}

function playBots(seed, opts = {}) {
  const s = H.newGame(cfg(opts.n || 4, 'bot', opts.maxRounds || 0), seed);
  if (opts.human) s.players[0].kind = 'human';
  s.botStyle = opts.style || 'kiasu';
  let steps = 0;
  while (s.phase !== 'over' && steps < 60000) {
    if (s.phase === 'deal') H.answerProposal(s, steps % 2 === 0); else H.botStep(s);
    steps++;
    invariants(s);
    if (s.round > 400) break;
  }
  return { s, steps };
}

test('board has 36 squares with corners in place', () => {
  assert.strictEqual(H.N, 36);
  assert.strictEqual(H.SQ[0].type, 'payday');
  assert.strictEqual(H.SQ[H.TEKONG].type, 'tekong');
  assert.strictEqual(H.SQ[H.HAWKER].type, 'hawker');
  assert.strictEqual(H.SQ[H.GOTEKONG].type, 'gotekong');
  assert.strictEqual(H.SQ.filter((q) => q.type === 'prop').length, 20);
  assert.strictEqual(H.SQ.filter((q) => q.type === 'mrt').length, 4);
  // card goto targets point at the right squares
  [...H.ANG, ...H.KOPI].forEach((c) => {
    if (c.act[0] === 'goto') assert.ok(H.SQ[c.act[1]], c.text);
  });
  const names = { 9: 'Punggol', 34: 'Sentosa Cove', 32: 'Orchard Road', 18: 'Hawker Centre', 29: 'Marina Bay', 21: 'Holland Village', 24: 'Katong', 0: 'Payday' };
  Object.entries(names).forEach(([i, n]) => assert.strictEqual(H.SQ[i].name, n));
});

test('rent ladder rises with storeys and prices', () => {
  H.SQ.filter((q) => q.type === 'prop').forEach((q) => {
    for (let k = 1; k < q.rents.length; k++) assert.ok(q.rents[k] > q.rents[k - 1], q.name);
  });
});

test('payday when passing start', () => {
  const s = H.newGame(cfg(2, 'human'), 1);
  s.players[0].pos = 34;
  H.roll(s, [1, 2]); // to 1
  assert.strictEqual(s.players[0].pos, 1);
  assert.strictEqual(s.players[0].cash, H.START_CASH + H.PAYDAY);
});

test('landing right on Payday pays double', () => {
  const s = H.newGame(cfg(2, 'human'), 1);
  s.players[0].pos = 33;
  const ev = H.roll(s, [1, 2]); // to 0
  assert.strictEqual(s.players[0].pos, 0);
  assert.strictEqual(s.players[0].cash, H.START_CASH + H.PAYDAY * 2);
  assert.ok(ev.some((e) => e.t === 'banner' && e.jackpot));
});

test('buy, set bonus, rent paid', () => {
  const s = H.newGame(cfg(2, 'human'), 2);
  s.own[1] = 0; s.own[3] = 0;
  s.turn = 1; s.players[1].pos = 34; s.players[1].item = 'taxman'; // holding a power-up, so Payday gives no Rent Shield
  const ev = H.roll(s, [1, 2]); // lands on 1 Jurong West
  const rent = H.SQ[1].rents[1];
  assert.ok(ev.some((e) => e.t === 'rent' && e.amt === rent));
  assert.strictEqual(s.players[1].cash, H.START_CASH + H.PAYDAY - rent);
  assert.strictEqual(s.players[0].cash, H.START_CASH + rent);
});

test('doubles give another roll, three doubles send to Tekong', () => {
  const s = H.newGame(cfg(2, 'human'), 3);
  H.roll(s, [1, 1]); if (s.phase === 'buy') H.decline(s);
  H.endTurn(s); assert.strictEqual(s.turn, 0); assert.strictEqual(s.phase, 'roll');
  H.roll(s, [2, 2]); if (s.phase === 'buy') H.decline(s);
  if (s.phase === 'debt') H.payDebt(s);
  H.endTurn(s);
  H.roll(s, [3, 3]);
  assert.ok(s.players[0].jail);
  assert.strictEqual(s.players[0].pos, H.TEKONG);
  H.endTurn(s); assert.strictEqual(s.turn, 1);
});

test('tekong: pay to leave, or leave after 3 tries', () => {
  const s = H.newGame(cfg(2, 'human'), 4);
  s.players[0].jail = true; s.players[0].pos = H.TEKONG;
  H.roll(s, [1, 2]); assert.ok(s.players[0].jail); H.endTurn(s); H.roll(s, [1, 2]); if (s.phase === 'buy') H.decline(s); H.endTurn(s);
  H.roll(s, [1, 3]); assert.ok(s.players[0].jail); H.endTurn(s); H.roll(s, [1, 2]); if (s.phase === 'buy') H.decline(s); H.endTurn(s);
  H.roll(s, [1, 4]); // third try: pays bail and moves
  assert.ok(!s.players[0].jail);
  assert.strictEqual(s.players[0].pos, H.TEKONG + 5);
  const s2 = H.newGame(cfg(2, 'human'), 5);
  s2.players[0].jail = true; s2.players[0].pos = H.TEKONG;
  H.jailPay(s2); assert.ok(!s2.players[0].jail); assert.strictEqual(s2.players[0].cash, H.START_CASH - H.BAIL);
});

test('even building and selling', () => {
  const s = H.newGame(cfg(2, 'human'), 6);
  [1, 3].forEach((i) => (s.own[i] = 0));
  assert.ok(H.canBuild(s, 1));
  H.build(s, 1);
  assert.ok(!H.canBuild(s, 1), 'must build evenly');
  assert.ok(H.canBuild(s, 3));
  H.build(s, 3); H.build(s, 1);
  assert.ok(!H.canSell(s, 3)); assert.ok(H.canSell(s, 1));
  assert.ok(!H.canMortgage(s, 1));
});

test('debt then bankruptcy hands assets to creditor', () => {
  const s = H.newGame(cfg(2, 'human'), 7);
  s.own[35] = 1; s.lvl[35] = 5; s.own[32] = 1; s.own[34] = 1; s.lvl[32] = 5; s.lvl[34] = 5;
  s.players[0].cash = 100; s.own[1] = 0;
  s.players[0].pos = 33;
  H.roll(s, [1, 1]); // lands on 35 with tower
  assert.ok(s.players[0].out);
  assert.strictEqual(s.own[1], 1);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.winner, 1);
});

test('debt phase lets player raise cash then pay', () => {
  const s = H.newGame(cfg(2, 'human'), 8);
  s.own[35] = 1;
  s.players[0].cash = 100; s.own[1] = 0; s.own[3] = 0; s.own[5] = 0;
  s.players[0].pos = 33;
  H.roll(s, [1, 1]);
  assert.strictEqual(s.phase, 'debt');
  H.mortgage(s, 5);
  H.payDebt(s);
  assert.strictEqual(s.phase, 'end');
  assert.ok(s.players[0].cash >= 0);
});

test('trade swaps squares and cash; bot refuses bad deals', () => {
  const s = H.newGame(cfg(2, 'human'), 9);
  s.own[1] = 0; s.own[3] = 1;
  const bad = { from: 0, to: 1, give: [], get: [3], cashGive: 0, cashGet: 0 };
  assert.ok(!H.botJudge(s, bad).ok);
  const good = { from: 0, to: 1, give: [], get: [3], cashGive: 4000, cashGet: 0 };
  assert.ok(H.botJudge(s, good).ok);
  H.applyTrade(s, good);
  assert.strictEqual(s.own[3], 0);
  assert.strictEqual(s.players[0].cash, H.START_CASH - 4000);
});

test('500 all-bot games finish cleanly with invariants held', () => {
  let ended = 0, totalRounds = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const { s } = playBots(seed, { n: 2 + (seed % 3), maxRounds: seed % 2 ? 25 : 0, style: seed % 4 ? 'kiasu' : 'chill' });
    if (s.phase === 'over') { ended++; totalRounds += s.round; assert.ok(s.winner >= 0); }
  }
  assert.ok(ended >= 480, 'games ended: ' + ended);
  console.log('ended', ended, 'avg rounds', (totalRounds / ended).toFixed(1));
});

test('bankruptcy games: unlimited rounds mostly end with one survivor', () => {
  let ended = 0, rounds = [];
  for (let seed = 1000; seed < 1200; seed++) {
    const { s } = playBots(seed, { n: 3, human: seed % 2 === 0 });
    if (s.phase === 'over') { ended++; rounds.push(s.round); }
  }
  rounds.sort((a, b) => a - b);
  console.log('unlimited: ended', ended, '/200 median rounds', rounds[rounds.length >> 1]);
  assert.ok(ended >= 190);
});

test('bot offers a set-completing deal to a human, who can accept', () => {
  const s = H.newGame(cfg(2, 'bot'), 11);
  s.players[0].kind = 'human';
  s.turn = 1; s.own[1] = 1; s.own[3] = 0;
  const ev = H.botStep(s);
  assert.strictEqual(s.phase, 'deal', JSON.stringify(ev));
  assert.ok(s.proposal.cashGive > 0);
  H.answerProposal(s, true);
  assert.strictEqual(s.own[3], 1);
  assert.strictEqual(s.phase, 'roll');
});

test('breaking news is rumoured a round ahead, fires every 3 rounds and lasts 3 rounds', () => {
  let seen = 0, boosted = 0, cleared = 0, rumourTrue = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const s = H.newGame(cfg(3, 'bot', 12), seed);
    let guard = 0, newsRounds = [], rumoured = null;
    while (s.phase !== 'over' && guard++ < 4000) {
      const ev = H.botStep(s);
      for (const e of ev) {
        if (e.t === 'news') {
          seen++; newsRounds.push(s.round);
          assert.strictEqual(s.round % 3, 0);
          assert.ok(H.NEWS[e.idx] && e.head && e.text);
          if (s.news) {
            const g = s.news.g[0], i = H.GROUP_SQ[g][0];
            const saved = [s.own[i], s.lvl[i], s.mort[i]];
            s.own[i] = 0; s.lvl[i] = 0; s.mort[i] = false;
            const withNews = H.rentFor(s, i, 7), n = s.news; s.news = null;
            const plain = H.rentFor(s, i, 7); s.news = n;
            [s.own[i], s.lvl[i], s.mort[i]] = saved;
            assert.strictEqual(withNews, Math.round((plain * n.m) / 10) * 10);
            boosted++;
          }
        }
        if (e.t === 'rumour') { rumoured = e.idx; assert.strictEqual(s.round % 3, 2); }
        if (e.t === 'news' && rumoured != null) { assert.strictEqual(e.idx, rumoured, 'rumour comes true'); rumoured = null; rumourTrue++; }
        if (e.t === 'newsEnd') { cleared++; assert.ok(s.news === null || s.news.until === s.round + H.NEWS_ROUNDS); }
      }
    }
    assert.strictEqual(new Set(newsRounds).size, newsRounds.length, 'one headline per round at most');
    s.players.forEach((p) => assert.ok(Number.isFinite(p.cash)));
  }
  assert.ok(seen > 40, 'news seen ' + seen);
  assert.ok(boosted > 5 && cleared > 5, 'boosted ' + boosted + ' cleared ' + cleared);
  assert.ok(rumourTrue > 20, 'rumours ' + rumourTrue);
});

test('completing a set or all MRT lines fires an Estate Boss event', () => {
  const s = H.newGame(cfg(2, 'human'), 7);
  const g = 'A', sq = H.GROUP_SQ[g];
  sq.slice(1).forEach((i) => (s.own[i] = 0));
  s.players[0].pos = sq[0]; s.phase = 'buy'; s.players[0].cash = 99999;
  const ev = H.buy(s);
  assert.ok(ev.some((e) => e.t === 'set' && e.p === 0 && e.g === g));
  const m = H.SQ.filter((q) => q.type === 'mrt').map((q) => q.i);
  m.slice(1).forEach((i) => (s.own[i] = 0));
  s.players[0].pos = m[0]; s.phase = 'buy';
  assert.ok(H.buy(s).some((e) => e.t === 'set' && e.g === 'MRT'));
});

test('hawker ang bao: pick one of three prizes', () => {
  const s = H.newGame({ players: [{ name: 'A', kind: 'human', token: 0 }, { name: 'B', kind: 'bot', token: 1 }] }, 7);
  s.players[0].pos = H.HAWKER - 3;
  const ev = H.roll(s, [1, 2]);
  assert.equal(s.phase, 'pick');
  const st = ev.find((e) => e.t === 'pickStart');
  assert.ok(st && st.prizes.length === 3);
  st.prizes.forEach((x) => assert.ok(H.ANG_POOL.includes(x)));
  const cash = s.players[0].cash;
  const ev2 = H.pickAng(s, 1);
  assert.equal(s.players[0].cash, cash + st.prizes[1]);
  assert.equal(s.phase, 'end');
  assert.equal(s.stats[0].ang, st.prizes[1]);
  assert.ok(ev2.some((e) => e.t === 'angpick' && e.k === 1));
  assert.deepEqual(H.pickAng(s, 0), []); // no double dipping
});

test('stats track rent, buys and Tekong trips', () => {
  const s = H.newGame({ players: [{ name: 'A', kind: 'human', token: 0 }, { name: 'B', kind: 'bot', token: 1 }] }, 9);
  s.players[0].pos = 0;
  H.roll(s, [1, 2]); // lands on 3
  if (s.phase === 'buy') H.buy(s);
  assert.equal(s.stats[0].bought, H.BUYABLE(H.SQ[3]) ? 1 : 0);
});

test('passing Payday hands out a power-up, one at a time', () => {
  const s = H.newGame(cfg(2, 'human'), 11);
  s.players[0].pos = 34;
  H.roll(s, [1, 2]);
  const it = s.players[0].item;
  assert.ok(['shortcut', 'shield', 'taxman'].includes(it));
  s.phase = 'end'; s.again = false; H.endTurn(s); s.phase = 'end'; H.endTurn(s);
  s.players[0].pos = 34; H.roll(s, [1, 2]);
  assert.equal(s.players[0].item, it, 'keeps the one already held');
});

test('Rent Shield skips one rent, Shortcut adds 3 steps, Taxman takes from the richest', () => {
  const s = H.newGame(cfg(3, 'human'), 12);
  s.own[3] = 1; s.players[0].pos = 0; s.players[0].item = 'shield';
  const c0 = s.players[0].cash, c1 = s.players[1].cash;
  H.roll(s, [1, 2]);
  assert.equal(s.players[0].cash, c0); assert.equal(s.players[1].cash, c1); assert.equal(s.players[0].item, null);
  const s2 = H.newGame(cfg(2, 'human'), 13);
  s2.players[0].pos = 1; s2.players[0].item = 'shortcut';
  H.useItem(s2); const ev = H.roll(s2, [1, 2]);
  assert.equal(ev.find((e) => e.t === 'move').to, 1 + 3 + 3);
  const s3 = H.newGame(cfg(3, 'human'), 14);
  s3.players[2].cash += 5000; s3.players[0].item = 'taxman';
  const a = s3.players[0].cash, b = s3.players[2].cash;
  H.useItem(s3);
  assert.equal(s3.players[0].cash, a + 1000); assert.equal(s3.players[2].cash, b - 1000);
});

test('Huat Hour raises rent by half', () => {
  const s = H.newGame(cfg(2, 'human', 5), 15);
  s.round = 5; s.own[3] = 1; s.players[0].pos = 0;
  const c = s.players[0].cash, r = H.rentFor(s, 3, 3, 1);
  H.roll(s, [1, 2]);
  assert.equal(c - s.players[0].cash, Math.round(r * H.HUAT_MULT / 10) * 10);
});

test('Steady rent settles once per round, after doubles and before scoring', () => {
  const s = H.newGame({...cfg(2, 'human', 2), steady: true}, 81);
  s.own[6] = s.own[8] = s.own[9] = 0;
  s.lvl[6] = s.lvl[8] = s.lvl[9] = 5;
  s.own[3] = s.own[5] = 1;
  s.mort[3] = true;
  assert.equal(H.income(s, 0), 260);
  assert.equal(H.income(s, 1), 0);
  s.turn = 1; s.phase = 'end'; s.again = true;
  H.endTurn(s);
  assert.equal(s.round, 1);
  assert.equal(s.players[0].cash, H.START_CASH);
  s.again = false; s.phase = 'end';
  H.endTurn(s);
  assert.equal(s.players[0].cash, H.START_CASH + 260);
  s.turn = 1; s.phase = 'end';
  s.players[1].cash = H.netWorth(s, 0) - (H.netWorth(s, 1) - s.players[1].cash) + 100;
  const events = H.endTurn(s);
  assert.equal(s.players[0].leases, 520);
  assert.equal(s.winner, 0);
  assert.equal(events.at(-1).t, 'over');
  assert.deepEqual(H.endTurn(s), []);
});

test('Classic, legacy saves and unlimited games keep the original economy', () => {
  for (const rounds of [0, 10, 25]) {
    const s = H.newGame({...cfg(2, 'human', rounds), steady: rounds === 0}, 12);
    if (rounds === 10) delete s.steady;
    s.own[9] = 0; s.lvl[9] = 5;
    assert.equal(H.income(s, 0), 0);
    assert.equal(H.landingRent(s, 9, 7), 8500);
  }
});

test('board and charged rent agree when news and final round stack', () => {
  const s = H.newGame({...cfg(2, 'human', 10), steady:true}, 3);
  s.round = 10; s.own[9] = 1; s.lvl[9] = 5; s.news = {g:['B'],m:2};
  s.players[0].cash = 30000;
  const quote = H.landingRent(s, 9, 9);
  assert.equal(quote, 16580, 'news 2x, then Huat Hour 1.5x');
  H.roll(s, [4,5]);
  assert.equal(s.players[0].cash, 30000 - quote);
  assert.equal(H.lease(s, 9), 100);
});

test('district build catches up uneven lots atomically and respects mortgages and debt', () => {
  const s = H.newGame(cfg(2, 'human', 10), 7);
  s.own[6] = s.own[8] = s.own[9] = 0;
  s.lvl[6] = 1;
  assert.equal(H.setPlan(s,'B').cost, 1000);
  s.players[0].cash = 990;
  assert.deepEqual(H.buildSet(s,'B'), []);
  assert.equal(s.lvl[8], 0);
  s.players[0].cash = 1000;
  s.mort[9] = true;
  assert.deepEqual(H.buildSet(s,'B'), []);
  s.mort[9] = false; s.phase = 'debt';
  assert.deepEqual(H.buildSet(s,'B'), []);
  s.phase = 'roll';
  H.buildSet(s,'B');
  assert.equal(s.players[0].cash, 0);
  assert.deepEqual(H.GROUP_SQ.B.map(i => s.lvl[i]), [1,1,1]);
});

test('BTO Ballot gives everyone 2 homes in different districts, same net worth, no full sets', () => {
  for (let seed = 1; seed <= 60; seed++) {
    for (const n of [2, 3, 4]) {
      const s = H.newGame(Object.assign(cfg(n, 'bot', 10), { ballot: true }), seed);
      assert.strictEqual(s.ballot.length, n);
      const nw = s.players.map((p, k) => H.netWorth(s, k));
      s.ballot.forEach((pair, k) => {
        assert.strictEqual(pair.length, 2);
        assert.notStrictEqual(H.SQ[pair[0]].group, H.SQ[pair[1]].group);
        pair.forEach((i) => assert.strictEqual(s.own[i], k));
        assert.strictEqual(s.players[k].cash, H.START_CASH - H.SQ[pair[0]].price - H.SQ[pair[1]].price);
      });
      nw.forEach((v) => assert.strictEqual(v, nw[0], 'equal net worth'));
      for (const g of Object.keys(H.GROUP_SQ)) s.players.forEach((p, k) => assert.ok(!H.groupOwned(s, g, k), 'no set at start'));
      invariants(s);
    }
  }
  const off = H.newGame(cfg(3, 'bot', 10), 5);
  assert.ok(!off.ballot && off.players.every((p) => p.cash === H.START_CASH));
});

test('bots value sets less as the game runs out', () => {
  const s = H.newGame(cfg(3, 'bot', 10), 1);
  s.round = 1; const early = H.timeLeft(s);
  s.round = 10; const late = H.timeLeft(s);
  assert.ok(early > late && late === 0);
  s.maxRounds = 0; assert.strictEqual(H.timeLeft(s), 1);
});

test('lobang gamble: yes pays cost and maybe prize, no changes nothing, bots decide', () => {
  let wins = 0, losses = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = H.newGame(cfg(2, 'human', 0), seed);
    const idx = H.KOPI.findIndex((c) => c.act && c.act[0] === 'lobang');
    const [, cost, prize, chance] = H.KOPI[idx].act;
    s.phase = 'gamble'; s.gamble = { p: 0, idx, cost, prize, chance };
    const before = s.players[0].cash;
    if (seed % 2) {
      H.gamble(s, false);
      assert.strictEqual(s.players[0].cash, before);
    } else {
      const ev = H.gamble(s, true);
      const r = ev.find((e) => e.t === 'gambleResult');
      assert.ok(r && r.yes);
      assert.strictEqual(s.players[0].cash, before - cost + (r.won ? prize : 0));
      r.won ? wins++ : losses++;
    }
    assert.strictEqual(s.phase, 'end'); assert.strictEqual(s.gamble, null);
  }
  assert.ok(wins > 10 && losses > 10, wins + '/' + losses);
});

test('wild events: en bloc, inheritance, circuit breaker and bubble all happen and keep the game sound', () => {
  const kinds = {};
  for (let seed = 1; seed <= 300; seed++) {
    const s = H.newGame(Object.assign(cfg(3, 'bot', 25), { ballot: true }), seed);
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 6000) {
      const ev = H.botStep(s);
      for (const e of ev) {
        if (e.t === 'wild') kinds[e.kind] = (kinds[e.kind] || 0) + 1;
        if (e.t === 'wild' && e.kind === 'cb') assert.strictEqual(s.cb, s.round);
        if (e.t === 'rent' && s.cb === s.round) assert.fail('rent charged during circuit breaker');
      }
      invariants(s);
    }
  }
  for (const k of ['enbloc', 'inherit', 'cb', 'bubble']) assert.ok(kinds[k] > 0, k + ' ' + JSON.stringify(kinds));
});

test('1.3 counteroffer: paying the ask works, a lowball gets a final middle price', () => {
  const s = H.newGame(cfg(2, 'human'), 11);
  s.players[1].kind = 'bot'; s.botStyle = 'kiasu';
  s.own[1] = 1;
  const o = { from: 0, to: 1, give: [], get: [1], cashGive: 0, cashGet: 0 };
  const r = H.botJudge(s, o);
  assert.ok(!r.ok && r.ask > 0, 'bot names a price for a free grab');
  const paid = H.withExtra(o, r.ask);
  assert.strictEqual(paid.cashGive, r.ask);
  assert.ok(H.tradeValid(s, paid));
  // withExtra takes cash the player asked for off first
  const w = H.withExtra({ from: 0, to: 1, give: [], get: [], cashGive: 0, cashGet: 300 }, 500);
  assert.deepStrictEqual([w.cashGet, w.cashGive], [0, 200]);
  assert.strictEqual(H.haggle(s, o, 1000, 1000).ok, true);
  let finals = 0, oks = 0;
  for (let i = 0; i < 200; i++) { s.seed = i + 1; const h = H.haggle(s, o, 1000, 100); if (h.ok) oks++; else { finals++; assert.ok(h.final && h.ask > 100 && h.ask <= 1000); } }
  assert.strictEqual(oks, 0, 'a 10% offer never wins');
  assert.ok(finals === 200);
});

test('1.3 pick 1 of 2 rolls: every second lap, lands on the chosen roll, refreshes at Payday', () => {
  const s = H.newGame(cfg(2, 'human'), 12);
  const ev = H.rollTwo(s);
  assert.strictEqual(s.phase, 'choose');
  const [a, b] = s.choice;
  assert.ok(a[0] + a[1] !== b[0] + b[1], 'two different totals');
  assert.strictEqual(s.players[0].pick2, false);
  assert.ok(ev.some((e) => e.t === 'choice'));
  H.chooseRoll(s, 1);
  assert.strictEqual(s.players[0].pos, (b[0] + b[1]) % H.N);
  assert.notStrictEqual(s.phase, 'choose');
  // can't use it again this lap
  if (s.phase === 'buy') H.decline(s); if (s.phase === 'gamble') H.gamble(s, false); if (s.phase === 'pick') H.pickAng(s, 0);
  while (s.phase !== 'roll' || s.turn !== 0) { if (s.phase === 'end') H.endTurn(s); else if (s.phase === 'roll') { H.roll(s, [1, 2]); } else if (s.phase === 'buy') H.decline(s); else if (s.phase === 'gamble') H.gamble(s, false); else if (s.phase === 'pick') H.pickAng(s, 0); else if (s.phase === 'debt') H.payDebt(s); else break; }
  s.again = false; s.players[0].jail = false;
  assert.strictEqual(H.rollTwo(s).length, 0, 'used up this lap');
  // 2.2.1: passing Payday gives it back every second lap
  s.players[0].pos = H.N - 2; s.players[0].item = 'taxman'; s.players[0].laps = 0;
  H.roll(s, [1, 2]);
  assert.strictEqual(s.players[0].pick2, false, 'not after one lap');
  s.players[0].laps = 1; s.players[0].pos = H.N - 2; s.phase = 'roll'; s.turn = 0; s.again = false;
  H.roll(s, [1, 2]);
  assert.strictEqual(s.players[0].pick2, true, 'back after the second lap');
});

test('1.3 sabotage: each card works, slipper blocks, max 2 held', () => {
  const s = H.newGame(cfg(3, 'human'), 13);
  const ev = [];
  H.giveSab(s, 0, ev, 'mrt'); H.giveSab(s, 0, ev, 'complain'); H.giveSab(s, 0, ev, 'iras');
  assert.deepStrictEqual(s.players[0].sabs, ['mrt', 'complain'], 'third card goes back');
  // MRT breakdown: target's next roll is cancelled
  H.useSab(s, 0, 1);
  assert.ok(s.players[1].stall);
  // Complain: no rent for target this round and next
  H.useSab(s, 0, 2);
  assert.strictEqual(s.players[2].rentOff, s.round + 1);
  s.own[1] = 2; s.players[0].pos = H.N - 2; s.players[0].item = 'taxman';
  const before = s.players[0].cash;
  const e2 = H.roll(s, [1, 2]);
  assert.ok(e2.some((e) => e.t === 'rentOff'));
  assert.ok(!e2.some((e) => e.t === 'rent'));
  assert.strictEqual(s.players[0].cash, before + H.PAYDAY);
  // stalled player's roll is cancelled
  if (s.phase === 'buy') H.decline(s);
  H.endTurn(s);
  assert.strictEqual(s.turn, 1);
  const p1 = s.players[1].pos;
  const e3a = H.roll(s);
  assert.ok(e3a.some((e) => e.t === 'stallAsk'));
  assert.strictEqual(s.phase, 'stall');
  const cS = s.players[1].cash;
  const e3 = H.stallChoice(s, false);
  assert.ok(e3.some((e) => e.t === 'stall'));
  assert.strictEqual(s.players[1].cash, cS + H.WAIT_PAY);
  assert.strictEqual(s.players[1].pos, p1);
  assert.strictEqual(s.phase, 'end');
  assert.ok(!s.players[1].stall);
  // IRAS hits the richest other player, capped
  s.players[1].sabs = ['iras', 'father'];
  s.players[0].cash = 30000; s.players[2].cash = 2000;
  H.useSab(s, 0);
  assert.strictEqual(s.players[0].cash, 30000 - 1500);
  const c1 = s.players[1].cash;
  H.useSab(s, 0);
  assert.strictEqual(s.players[1].cash, c1 + 1000);
  // Slipper blocks
  s.players[1].sabs = ['mrt']; s.players[0].sabs = ['slipper'];
  const e4 = H.useSab(s, 0, 0);
  assert.ok(e4.some((e) => e.t === 'sab' && e.blocked));
  assert.ok(!s.players[0].stall);
  assert.deepStrictEqual(s.players[0].sabs, []);
  assert.deepStrictEqual(s.players[1].sabs, []);
  // slipper itself can't be played, and you can't target yourself
  s.players[1].sabs = ['slipper', 'mrt'];
  assert.strictEqual(H.useSab(s, 0).length, 0);
  assert.strictEqual(H.useSab(s, 1, 1).length, 0);
});

test('1.3 bots use sabotage and the two-roll pick in real games', () => {
  let sab = 0, two = 0, stall = 0, block = 0, games = 0;
  for (let seed = 1; seed <= 120; seed++) {
    const s = H.newGame(cfg(4, 'bot', 15), seed);
    s.botStyle = 'kiasu';
    let steps = 0;
    while (s.phase !== 'over' && steps < 20000) {
      const ev = s.phase === 'deal' ? H.answerProposal(s, false) : H.botStep(s);
      ev.forEach((e) => { if (e.t === 'sab') { sab++; if (e.blocked) block++; } if (e.t === 'choice') two++; if (e.t === 'stall') stall++; });
      steps++; invariants(s);
    }
    assert.strictEqual(s.phase, 'over');
    games++;
  }
  assert.ok(sab / games > 0.5, 'sabotage played ' + sab);
  assert.ok(two / games > 0.3, 'two-roll used ' + two);
  assert.ok(stall > 0 && block > 0);
});

test('1.4 auction: passing starts bidding, highest bid wins and pays, nobody bids leaves it unsold', () => {
  const s = H.newGame(cfg(3, 'human', 0, { auctions: true }), 21);
  s.players[0].pos = 0;
  H.roll(s, [1, 2]); // lands on a place for sale
  const i = s.players[0].pos;
  assert.strictEqual(s.phase, 'buy');
  const ev = H.decline(s);
  assert.ok(ev.some((e) => e.t === 'auction'));
  assert.strictEqual(s.phase, 'auction');
  assert.strictEqual(H.aucBidder(s), 1, 'the next player bids first');
  H.aucBid(s, 100);        // P1 bids 100
  H.aucBid(s, 500);        // P2 raises to 600
  H.aucBid(s, 0);          // P0 (who passed) drops
  assert.strictEqual(H.aucBidder(s), 1);
  H.aucBid(s, 100);        // P1 700
  const c2 = s.players[2].cash, c1 = s.players[1].cash;
  const end = H.aucBid(s, 0); // P2 drops, P1 wins at 700
  assert.ok(end.some((e) => e.t === 'aucEnd' && e.p === 1 && e.amt === 700));
  assert.strictEqual(s.own[i], 1);
  assert.strictEqual(s.players[1].cash, c1 - 700);
  assert.strictEqual(s.players[2].cash, c2);
  assert.strictEqual(s.phase, 'end');
  // nobody bids
  const t = H.newGame(cfg(2, 'human', 0, { auctions: true }), 22);
  H.roll(t, [1, 2]); const j = t.players[0].pos; H.decline(t);
  H.aucBid(t, 0); H.aucBid(t, 0);
  assert.strictEqual(t.own[j], -1);
  assert.strictEqual(t.phase, 'end');
  // a broke player is skipped automatically
  const u = H.newGame(cfg(3, 'human', 0, { auctions: true }), 23);
  u.players[1].cash = 50;
  H.roll(u, [1, 2]); H.decline(u);
  assert.strictEqual(H.aucBidder(u), 2);
});

test('1.4 character powers each do what they say', () => {
  const mk = (tokens, extra = {}) => { const c = cfg(tokens.length, 'human', 0, { powers: true, ...extra }); c.players.forEach((p, k) => (p.token = tokens[k])); return H.newGame(c, 31); };
  // Durian (0) collects 10% more, Shades Cat (7) pays 15% less
  let s = mk([7, 0]); s.own[1] = 1; s.players[0].pos = H.N - 2; s.players[0].item = 'taxman';
  const base = H.SQ[1].rents[0];
  let ev = H.roll(s, [1, 2]);
  const r = ev.find((e) => e.t === 'rent');
  assert.strictEqual(r.amt, Math.round(Math.round(base * 1.1 / 10) * 10 * 0.85 / 10) * 10);
  // Lion Pup (6) buys 5% cheaper
  s = mk([6, 1]); H.roll(s, [1, 2]); const q = H.SQ[s.players[0].pos]; const c0 = s.players[0].cash; H.buy(s);
  assert.strictEqual(s.players[0].cash, c0 - Math.round(q.price * 0.95 / 10) * 10);
  // Otter (2) starts with the slipper
  s = mk([2, 1]); assert.deepStrictEqual(s.players[0].sabs, ['slipper']); assert.deepStrictEqual(s.players[1].sabs, []);
  // Kaya Toast (9) bails for half
  s = mk([9, 1]); s.players[0].jail = true; s.players[0].pos = H.TEKONG; const k0 = s.players[0].cash; H.jailPay(s);
  assert.strictEqual(s.players[0].cash, k0 - H.BAIL / 2);
  // Boba (10) +150 at Payday, Robo (8) always a sabotage card
  s = mk([10, 8]); s.players[0].pos = H.N - 2; s.players[0].item = 'taxman'; const b0 = s.players[0].cash; H.roll(s, [1, 2]);
  assert.ok(s.players[0].cash >= b0 + H.PAYDAY + 150 - 100);
  s.players[1].pos = H.N - 2; s.players[1].item = 'taxman';
  if (s.phase === 'buy') H.decline(s); H.endTurn(s); H.roll(s, [1, 2]);
  assert.strictEqual(s.players[1].sabs.length, 1);
  // Lucky Ang Bao (4): hawker pays 50% more
  s = mk([4, 1]); s.phase = 'pick'; s.pick = { p: 0, prizes: [500, 800, 1000] }; const a0 = s.players[0].cash; H.pickAng(s, 0);
  assert.strictEqual(s.players[0].cash, a0 + 750);
  // MRT Mo (5): MRT rent +50%
  s = mk([1, 5]); const m = H.SQ.find((x) => x.type === 'mrt').i; s.own[m] = 1;
  assert.strictEqual(H.landingRent(s, m, 7), Math.round(H.MRT_RENT[1] * 1.5 / 10) * 10);
  // Chilli Crabby (3): bots ask 25% less
  s = mk([3, 1]); s.players[1].kind = 'bot'; s.own[1] = 1;
  const o = { from: 0, to: 1, give: [], get: [1], cashGive: 0, cashGet: 0 };
  const crabAsk = H.botJudge(s, o).ask; s.powers = false; const plainAsk = H.botJudge(s, o).ask;
  assert.ok(crabAsk < plainAsk, crabAsk + ' < ' + plainAsk);
  // Chope Tissue (11) pays 10% less for an auction win
  s = mk([1, 11], { auctions: true }); H.roll(s, [1, 2]); H.decline(s); const ch = s.players[1].cash;
  H.aucBid(s, 1000); H.aucBid(s, 0);
  assert.strictEqual(s.players[1].cash, ch - 900);
  // powers off: nothing changes
  s = mk([6, 1]); s.powers = false; H.roll(s, [1, 2]); const p0 = s.players[0].cash; const qq = H.SQ[s.players[0].pos]; H.buy(s);
  assert.strictEqual(s.players[0].cash, p0 - qq.price);
});

test('1.4 Chaos Mode: news every 2 rounds, everyone starts with a sabotage card', () => {
  const s = H.newGame(cfg(4, 'bot', 12, { chaos: true, powers: false }), 41);
  assert.ok(s.players.every((p) => p.sabs.length === 1));
  const newsRounds = new Set();
  let steps = 0;
  while (s.phase !== 'over' && steps < 20000) {
    const ev = s.phase === 'deal' ? H.answerProposal(s, false) : H.botStep(s);
    ev.forEach((e) => { if (e.t === 'news') newsRounds.add(s.round); });
    steps++; invariants(s);
  }
  assert.deepStrictEqual([...newsRounds].sort((a, b) => a - b).slice(0, 3), [2, 4, 6]);
});

test('1.4 bot games with auctions, powers and chaos all finish soundly', () => {
  let auctions = 0, sold = 0, games = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const c = cfg(4, 'bot', seed % 3 ? 10 : 0, { auctions: true, powers: true, chaos: seed % 2 === 0, ballot: seed % 4 === 0 });
    c.players.forEach((p, k) => (p.token = (seed + k * 3) % 12));
    const s = H.newGame(c, seed);
    let steps = 0;
    while (s.phase !== 'over' && steps < 60000) {
      const ev = s.phase === 'deal' ? H.answerProposal(s, steps % 2 === 0) : H.botStep(s);
      ev.forEach((e) => { if (e.t === 'auction') auctions++; if (e.t === 'aucEnd' && e.p >= 0) sold++; });
      steps++; invariants(s);
      if (s.round > 400) break;
    }
    if (s.phase === 'over') games++;
  }
  // 50 of these have no round limit, and about 1 in 20 such bot games is still level at round 400 (same with luck off).
  assert.ok(games >= 144, 'finished ' + games);
  assert.ok(auctions > 50 && sold / auctions > 0.5, auctions + ' auctions, ' + sold + ' sold');
});

test('1.7 MRT Grab, Reverse Uno bounce, revenge, COE bidding war', () => {
  const s = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'human', token: 1 }, { name: 'C', kind: 'bot', token: 2 }], maxRounds: 15 }, 7);
  // Grab: pays and moves
  s.players[0].stall = true;
  const pos0 = s.players[0].pos, c0 = s.players[0].cash;
  H.roll(s); assert.strictEqual(s.phase, 'stall');
  const eg = H.stallChoice(s, true);
  assert.ok(eg.some((e) => e.t === 'dice'));
  assert.notStrictEqual(s.players[0].pos, pos0);
  assert.ok(!s.players[0].stall);
  assert.ok(s.players[0].cash <= c0 - H.GRAB + H.PAYDAY + 2000);
  // Grab not allowed when broke
  const t = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'bot', token: 1 }] }, 3);
  t.players[0].stall = true; t.players[0].cash = 100; H.roll(t);
  assert.deepStrictEqual(H.stallChoice(t, true), []); assert.strictEqual(t.phase, 'stall');
  // Reverse Uno: bounces MRT back to sender
  const r = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'human', token: 1 }] }, 5);
  r.players[0].sabs = ['mrt']; r.players[1].sabs = ['reverse'];
  const er = H.useSab(r, 0, 1);
  assert.ok(er.some((e) => e.bounce));
  assert.ok(r.players[0].stall); assert.ok(!r.players[1].stall);
  assert.deepStrictEqual(r.players[1].sabs, []);
  // revenge cards sometimes come to an unprotected victim
  let got = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const g = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'human', token: 1 }] }, seed);
    g.players[0].sabs = ['complain']; g.players[1].sabs = [];
    H.useSab(g, 0, 1); if (g.players[1].sabs.length) got++;
  }
  assert.ok(got > 8 && got < 32, 'revenge rate ' + got);
  // COE: starts on round 4, bids secret, highest pays and wins 3 picks
  const q = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'human', token: 1 }, { name: 'C', kind: 'bot', token: 2 }], maxRounds: 15 }, 11);
  q.round = 3; q.turn = 2; q.phase = 'end';
  const es = H.endTurn(q);
  assert.ok(es.some((e) => e.t === 'coeStart')); assert.strictEqual(q.phase, 'coe'); assert.strictEqual(q.round, 4);
  assert.strictEqual(H.coeBidder(q), 0);
  H.coeBid(q, 800); assert.strictEqual(H.coeBidder(q), 1);
  H.coeBid(q, 99999); // capped at COE_MAX
  const cB = q.players[1].cash;
  const ev = H.botStep(q);
  const rv = ev.find((e) => e.t === 'coeReveal');
  assert.ok(rv); assert.strictEqual(rv.winner, 1); assert.strictEqual(rv.amt, H.COE_MAX);
  assert.strictEqual(q.players[1].cash, cB - H.COE_MAX); assert.strictEqual(q.players[1].coe, H.COE_PRIZE);
  assert.strictEqual(q.phase, 'roll'); assert.strictEqual(q.turn, 0);
  // COE charges let you pick 1 of 2 even after the lap pick is used
  q.turn = 1; q.players[1].pick2 = false;
  const e2 = H.rollTwo(q); assert.ok(e2.some((e) => e.t === 'choice')); assert.strictEqual(q.players[1].coe, H.COE_PRIZE - 1);
  // never in the final round
  const f = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B', kind: 'bot', token: 1 }], maxRounds: 8 }, 2);
  f.round = 7; f.turn = 1; f.phase = 'end';
  assert.ok(!H.endTurn(f).some((e) => e.t === 'coeStart'));
});
test('1.7 bots finish 15-round games with COE and new sabotage', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const s = H.newGame({ players: [0, 1, 2, 3].map((k) => ({ name: 'B' + k, kind: 'bot', token: k * 3 })), maxRounds: 15, ballot: true, auctions: true, powers: true, chaos: seed % 3 === 0 }, seed);
    let n = 0;
    while (s.phase !== 'over' && n++ < 40000) H.botStep(s);
    assert.strictEqual(s.phase, 'over', 'seed ' + seed + ' stuck in ' + s.phase);
  }
});

// ---------- 1.8 ----------
const four = (over = {}) => H.newGame(Object.assign({ players: ['You', 'Ah Beng', 'Auntie Mei', 'Uncle Lim'].map((name, i) => ({ name, kind: i ? 'bot' : 'human', token: [0, 3, 1, 5][i], color: '#000' })), maxRounds: 15, powers: false }, over), 11);

test('1.8 danger rolls: big rents in reach are listed with fair odds, and safe cases are not', () => {
  const s = four();
  assert.strictEqual(H.dangers(s, 0), null, 'nothing owned, nothing to fear');
  [6, 8, 9].forEach((i) => { s.own[i] = 1; s.lvl[i] = 4; });
  const r = H.dangers(s, 0);
  assert.deepStrictEqual(r.at.map((x) => x.i), [6, 8, 9]);
  assert.strictEqual(r.chance, 5 + 5 + 4, '6, 8 and 9 come up on 14 of 36 rolls');
  assert.strictEqual(r.pain, 2);
  assert.strictEqual(r.max, H.rentDue(s, 0, 9, 9));
  assert.strictEqual(H.dangers(s, 1), null, 'your own places are safe');
  s.mort[6] = true; assert.deepStrictEqual(H.dangers(s, 0).at.map((x) => x.i), [8, 9]); s.mort[6] = false;
  s.players[0].item = 'shield'; assert.strictEqual(H.dangers(s, 0), null, 'a Rent Shield covers it'); s.players[0].item = null;
  s.players[1].rentOff = s.round; assert.strictEqual(H.dangers(s, 0), null, 'no rent while the MP complaint runs'); s.players[1].rentOff = 0;
  s.players[0].jail = true; assert.strictEqual(H.dangers(s, 0), null); s.players[0].jail = false;
  // a small rent hurts when you are nearly broke, but pocket change never does
  s.lvl.fill(0); [6, 8, 9].forEach((i) => { s.lvl[i] = 1; });
  s.players[0].cash = 15000; assert.strictEqual(H.dangers(s, 0), null);
  s.players[0].cash = 1500; assert.strictEqual(H.dangers(s, 0).pain, 1);
});

test('1.8 the dice event says whether the roll hit, or how close it was', () => {
  let hits = 0, misses = 0;
  for (let seed = 0; seed < 400; seed++) {
    const s = four(); s.seed = seed;
    [6, 8, 9].forEach((i) => { s.own[i] = 1; s.lvl[i] = 4; });
    const ev = H.roll(s), e = ev.find((x) => x.t === 'dice'), sum = e.d[0] + e.d[1], rent = ev.find((x) => x.t === 'rent');
    if ([6, 8, 9].includes(sum)) { hits++; assert.ok(e.risk.hit && !e.risk.miss); assert.strictEqual(rent.i, sum); assert.strictEqual(rent.pain, 2); assert.strictEqual(rent.amt, e.risk.at.find((x) => x.i === sum).amt); }
    else { misses++; assert.ok(!e.risk.hit); assert.strictEqual(e.risk.miss.by, Math.min(...[6, 8, 9].map((i) => Math.abs(i - sum)))); }
  }
  assert.ok(hits > 100 && misses > 100);
  const t = four(); [6, 8, 9].forEach((i) => { t.own[i] = 1; t.lvl[i] = 4; });
  assert.strictEqual(H.roll(t, [3, 3])[0].risk, null, 'a hand-picked roll has no suspense');
});

test('1.8 double rent runs for the last 3 rounds, with no COE or wild events in them', () => {
  const s = four();
  for (const [r, on] of [[12, false], [13, true], [14, true], [15, true], [16, false]]) { s.round = r; assert.strictEqual(H.finalRound(s), on, 'round ' + r); }
  s.round = 14; assert.strictEqual(H.lastRound(s), false); s.round = 15; assert.strictEqual(H.lastRound(s), true);
  s.maxRounds = 0; assert.strictEqual(H.finalRound(s), false);
  for (let k = 0; k < 40; k++) {
    const g = four(); g.seed = k * 77; g.players.forEach((p) => { p.kind = 'bot'; });
    let n = 0, shown = 0;
    while (g.phase !== 'over' && n++ < 20000) for (const e of H.botStep(g)) {
      if (e.t === 'finalRound') { shown++; assert.strictEqual(g.round, 13); assert.strictEqual(e.rounds, 3); }
      if (e.t === 'coeStart' || e.t === 'wild') assert.ok(g.round < 13);
    }
    if (g.round > 13) assert.strictEqual(shown, 1);
  }
});

test('1.8 first game leaves out COE, sabotage and rumours', () => {
  for (let k = 0; k < 40; k++) {
    const g = four({ simple: true, powers: true, ballot: true }); g.seed = k * 131; g.players.forEach((p) => { p.kind = 'bot'; });
    let n = 0;
    while (g.phase !== 'over' && n++ < 20000) for (const e of H.botStep(g)) assert.ok(!['coeStart', 'rumour', 'sabGet', 'sab'].includes(e.t), e.t);
    assert.strictEqual(g.phase, 'over');
  }
});

test('1.8 Moment of the Game: remembers rent, escapes, comebacks and the worst deal', () => {
  const s = four();
  // You trade Punggol away, Ah Beng completes the set, and you pay for it later
  s.own[6] = s.own[8] = 1; s.own[9] = 0;
  assert.ok(H.applyTrade(s, { from: 1, to: 0, give: [], get: [9], cashGive: 2000, cashGet: 0 }).length);
  assert.deepStrictEqual([s.sold.B.p, s.sold.B.to, s.sold.B.cash], [0, 1, 2000]);
  [6, 8, 9].forEach((i) => { s.lvl[i] = 3; });
  H.roll(s, [3, 3]);
  assert.ok(s.sold.B.paid > 2000);
  const best = H.bestMoments(s);
  assert.strictEqual(best[0].kind, 'deal');
  assert.ok(best.some((m) => m.kind === 'hit' && m.p === 0 && m.to === 1 && m.i === 6));
  for (let i = 1; i < best.length; i++) assert.ok(best[i - 1].score >= best[i].score);
  // most full games have a story to tell, and the state still saves as plain JSON
  let told = 0;
  for (let k = 0; k < 60; k++) {
    let g = four({ ballot: true }); g.seed = k * 919; g.players.forEach((p) => { p.kind = 'bot'; });
    let n = 0; while (g.phase !== 'over' && n++ < 20000) { H.botStep(g); if (n % 50 === 0) g = JSON.parse(JSON.stringify(g)); }
    if (H.bestMoments(g).length) told++;
    assert.strictEqual(g.hist.length >= 2, true);
  }
  assert.ok(told > 50, 'told ' + told);
});

// ---------------- 1.9: jackpot machine and 4D ----------------
const luckGame = (n = 4, extra = {}) => { const g = H.newGame({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, kind: i ? 'bot' : 'human', token: i + 3, color: 'x' })), maxRounds: 15, ...extra }, 11); g.players.forEach((p) => { p.luckOn = true; }); return g; };
// Tries seeds until `ok` likes the events; the winning seed's state and events come back.
const seek = (make, run, ok) => { for (let k = 1; k < 60000; k++) { const s = make(); s.seed = k * 31; const ev = run(s); if (ok(ev, s)) return { s, ev }; } throw new Error('no seed found'); };

test('2.0 jackpot: a spin costs the bet and a token, and part of a lost bet feeds the pot', () => {
  const { s, ev } = seek(luckGame, (g) => H.spin(g, 400), (e) => { const x = e.find((q) => q.t === 'spin'); return !x.win && !x.item; });
  assert.strictEqual(s.players[0].cash, H.START_CASH - 400);
  assert.strictEqual(s.players[0].spins, 0);
  assert.strictEqual(s.luck.pot, H.POT_START + 400 * H.POT_FEED);
  assert.strictEqual(s.phase, 'roll');
  const r = ev.find((x) => x.t === 'spin').reels;
  assert.ok(!(r[0] === r[1] && r[1] === r[2]), 'a losing spin never shows three of a kind');
  assert.deepStrictEqual(H.spin(s, 400), [], 'no token, no spin');
});

test('2.0 jackpot: the pot drops before its cap, pays by bet size, never goes big, and starts again', () => {
  const g = luckGame(); g.luck.pot = H.POT_CAP; g.luck.mark = H.POT_CAP;
  const ev = H.spin(g, H.SPIN_BETS[1]);
  const sp = ev.find((x) => x.t === 'spin');
  assert.ok(sp.jackpot, 'at the cap the pot always drops');
  assert.deepStrictEqual(sp.reels, [0, 0, 0]);
  assert.strictEqual(sp.win, H.POT_CAP / 2, 'half bet takes half the pot');
  assert.strictEqual(g.phase, 'roll', 'no go big on a jackpot');
  assert.strictEqual(g.players[0].cash, H.START_CASH - H.SPIN_BETS[1] + H.POT_CAP / 2);
  assert.strictEqual(g.luck.pot, Math.max(H.POT_START, H.POT_CAP / 2));
  assert.ok(g.luck.mark >= g.luck.pot && g.luck.mark <= H.POT_CAP);
  assert.strictEqual(H.bestMoments(g)[0].kind, 'jackpot');
  const full = luckGame(); full.luck.pot = 3000; full.luck.mark = 2500;
  assert.strictEqual(H.spin(full, H.SPIN_BETS[2]).find((x) => x.t === 'spin').win, 3000, 'the top bet takes all of it');
  // tax and losing bets never push it past the cap
  const c = luckGame(); c.luck.pot = H.POT_CAP - 10; c.luck.mark = H.POT_CAP;
  for (let k = 1; k < 400 && c.players[0].spins >= 0; k++) { c.seed = k; c.players[0].spins = 1; c.phase = 'roll'; c.big = null; H.spin(c, 200); assert.ok(c.luck.pot <= H.POT_CAP); }
});

test('2.0 jackpot: the machine is kinder to the player in last place', () => {
  const g = luckGame(); g.players[0].cash = 1000; g.players[1].cash = 40000;
  assert.ok(H.kindness(g, 0) > 1 && H.kindness(g, 1) < 1 && H.kindness(g, 2) === 1);
  let lastWins = 0, leadWins = 0;
  for (let k = 1; k <= 3000; k++) {
    const a = luckGame(); a.seed = k; a.players[0].cash = 1000; a.players[1].cash = 40000; a.luck.mark = H.POT_CAP;
    if (H.spin(a, 200).find((x) => x.t === 'spin').win) lastWins++;
    const b = luckGame(); b.seed = k; b.players[0].cash = 40000; b.luck.mark = H.POT_CAP;
    if (H.spin(b, 200).find((x) => x.t === 'spin').win) leadWins++;
  }
  assert.ok(lastWins > leadWins * 1.3, lastWins + ' vs ' + leadWins);
});

test('2.0 go big: one even flip on wins up to the limit; bigger wins pay at once', () => {
  const won = () => { const g = luckGame(); g.phase = 'big'; g.big = { p: 0, win: 800, n: 0, bet: 400, pot: 0, back: 'end' }; return g; };
  const up = seek(won, (g) => H.goBig(g, true), (e) => e.some((x) => x.t === 'bigFlip' && x.won));
  assert.strictEqual(up.s.players[0].cash, H.START_CASH + 1600);
  assert.strictEqual(up.s.phase, 'end', 'one flip only');
  const lost = seek(won, (g) => H.goBig(g, true), (e) => !e[0].won);
  assert.strictEqual(lost.s.players[0].cash, H.START_CASH);
  assert.strictEqual(lost.s.big, null);
  const big = seek(() => { const g = luckGame(); g.luck.mark = H.POT_CAP; return g; }, (g) => H.spin(g, 800), (e) => e.find((x) => x.t === 'spin').win > H.BIG_LIMIT);
  assert.strictEqual(big.s.phase, 'roll', 'a win over the limit is paid straight away');
  assert.ok(big.ev.some((x) => x.t === 'bigHome'));
});

test('2.0 jackpot: three kopi give a free Pick 1 of 2 roll', () => {
  const { s, ev } = seek(() => { const g = luckGame(); g.luck.mark = H.POT_CAP; return g; }, (g) => H.spin(g, 200), (e) => e.find((x) => x.t === 'spin').item === 'pick');
  assert.deepStrictEqual(ev.find((x) => x.t === 'spin').reels, [4, 4, 4]);
  assert.strictEqual(s.players[0].coe, 1);
});

test('2.0 jackpot: Payday gives a spin up to 3, tax feeds the pot, Tekong and bad bets are refused', () => {
  const s = luckGame();
  s.players[0].jail = true; assert.deepStrictEqual(H.spin(s, 200), []);
  s.players[0].jail = false; assert.deepStrictEqual(H.spin(s, 750), []);
  s.players[0].cash = 100; assert.deepStrictEqual(H.spin(s, 200), []);
  const lap = seek(() => { const g = luckGame(); g.players[0].pos = 34; g.players[0].spins = 1; return g; }, (g) => H.roll(g), (e, g) => g.players[0].spins === 2);
  assert.ok(lap.ev.some((x) => x.payday && /jackpot spin/.test(x.sub)));
  const tax = seek(luckGame, (g) => H.roll(g), (e, g) => g.players[0].pos === 4);
  assert.ok(tax.s.luck.pot > H.POT_START && tax.s.luck.pot < H.POT_START + 900, 'part of GST feeds the pot: ' + tax.s.luck.pot);
});

test('2.0 4D pool: tickets fill the pool, the closest number takes it, the bank can roll it over', () => {
  assert.strictEqual(H.fourOff('0010', '9990'), 20, '9999 sits next to 0000');
  const s = luckGame();
  assert.deepStrictEqual(H.buyFour(s, '12a4'), []);
  assert.strictEqual(H.buyFour(s, '0088').length, 2);
  assert.strictEqual(s.players[0].cash, H.START_CASH - H.FOUR_PRICE);
  assert.strictEqual(H.fourPool(s), H.FOUR_SEED + H.FOUR_PRICE);
  assert.deepStrictEqual(H.buyFour(s, '1111'), [], 'one ticket per draw');
  assert.strictEqual(H.fourLeft(s), 3);
  let paid = 0, rolled = 0;
  for (let k = 1; k <= 400 && !(paid && rolled); k++) {
    const g = luckGame(); g.seed = k * 17; g.luck.tix = { 0: '0088', 1: '5000' }; g.luck.pool = 900; g.round = 3; g.turn = 3; g.phase = 'end';
    const d = H.endTurn(g).find((e) => e.t === 'fourDraw');
    const best = Math.min(...d.res.map((r) => r.off));
    if (d.rolled) { rolled++; assert.ok(d.houseOff < best); assert.strictEqual(H.fourPool(g), 900); assert.ok(d.res.every((r) => !r.win)); }
    else { paid++; const w = d.res.filter((r) => r.win); assert.ok(w.every((r) => r.off === best)); assert.strictEqual(w.reduce((a, r) => a + r.win, 0), 900 - (900 % (10 * w.length))); assert.strictEqual(H.fourPool(g), H.FOUR_SEED); }
    assert.deepStrictEqual(g.luck.tix, {});
  }
  assert.ok(paid && rolled, 'saw a pay-out and a roll-over');
  const t = luckGame(); t.round = 15; t.turn = 3; t.phase = 'end'; t.luck.tix = { 0: '1234' };
  const ev = H.endTurn(t);
  const last = ev.find((e) => e.t === 'fourDraw');
  assert.ok(last && !last.rolled && last.res[0].win > 0, 'the last draw always pays the closest ticket');
  const ts = ev.map((e) => e.t);
  assert.ok(ts.indexOf('fourDraw') < ts.indexOf('over'));
});

test('2.1 jackpot and 4D open at a player\'s first Payday', () => {
  const s = H.newGame({ players: [0, 1].map((i) => ({ name: 'P' + i, kind: i ? 'bot' : 'human', token: i + 3, color: 'x' })), maxRounds: 15 }, 4);
  assert.strictEqual(H.luckOpen(s, 0), false);
  assert.deepStrictEqual(H.spin(s, 200), [], 'closed before Payday');
  assert.deepStrictEqual(H.buyFour(s, '1234'), [], 'no 4D before Payday');
  s.players[0].pos = 34;
  let ev = []; for (let k = 1; k < 500; k++) { const g = JSON.parse(JSON.stringify(s)); g.seed = k; ev = H.roll(g); if (g.players[0].pos < 34 && !g.players[0].jail) { Object.assign(s, g); break; } }
  assert.ok(ev.some((e) => e.t === 'luckOpen' && e.p === 0));
  assert.strictEqual(H.luckOpen(s, 0), true);
  assert.strictEqual(s.players[0].spins, 2, 'the first spin plus the Payday spin');
  const old = H.newGame({ players: [0, 1].map((i) => ({ name: 'P' + i, kind: 'bot', token: i + 3, color: 'x' })), maxRounds: 15 }, 4);
  delete old.players[0].luckOn;
  assert.strictEqual(H.luckOpen(old, 0), true, 'games saved before 2.1 stay open');
});

test('1.9 luck can be switched off, and saved games from before it still play on', () => {
  const off = luckGame(4, { luck: false });
  assert.strictEqual(off.luck, null);
  assert.deepStrictEqual(H.spin(off, 500), []);
  assert.deepStrictEqual(H.buyFour(off, '1234'), []);
  const old = luckGame(); delete old.luck; old.players.forEach((p) => { delete p.spins; p.kind = 'bot'; });
  let n = 0; while (old.phase !== 'over' && n++ < 60000) H.botStep(old);
  assert.strictEqual(old.phase, 'over');
});

test('2.2 you can ask a bot for more cash on its deal, once', () => {
  let seen = { more: 0, part: 0, none: 0 };
  for (let g = 0; g < 400 && seen.more + seen.part + seen.none < 60; g++) {
    const s = H.newGame({ players: [{ name: 'You', kind: 'human', token: 0 }, { name: 'B1', kind: 'bot', token: 1 }, { name: 'B2', kind: 'bot', token: 2 }], maxRounds: 15, seed: 900 + g });
    let steps = 0;
    while (s.phase !== 'over' && s.phase !== 'deal' && steps++ < 4000) {
      if (s.players[s.turn].kind === 'bot' || s.phase !== 'roll' && s.phase !== 'end' && s.phase !== 'buy') { H.botStep(s); continue; }
      if (s.phase === 'buy') { H.buy(s); continue; }
      if (s.phase === 'roll') { H.roll(s); continue; }
      H.endTurn(s);
    }
    if (s.phase !== 'deal' || !s.proposal) continue;
    const before = s.proposal.cashGive, bot = s.players[s.proposal.from].cash;
    const ev = H.counterProposal(s, 500);
    assert.equal(ev.length, 1);
    assert.ok(s.proposal.countered);
    assert.equal(H.counterProposal(s, 500).length, 0, 'only one try');
    const add = s.proposal.cashGive - before;
    assert.ok(add >= 0 && add <= 500 && add % 50 === 0);
    assert.ok(add <= bot, 'bot never offers cash it lacks');
    if (add === 500) seen.more++; else if (add) seen.part++; else seen.none++;
    const ev2 = H.answerProposal(s, true);
    assert.ok(ev2.length > 0);
  }
  assert.ok(seen.more + seen.part > 0, 'bots sometimes pay more: ' + JSON.stringify(seen));
});
