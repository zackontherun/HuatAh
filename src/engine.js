/* Huat Ah! game engine. Pure logic, no DOM. Money is in $k (1000 = $1M). */
var Huat = (() => {
  // ---------- Board ----------
  const GROUPS = {
    A: { name: 'BTO West', color: '#8a5a3c', house: 500, tier: 'hdb' },
    B: { name: 'BTO North East', color: '#4fb3d9', house: 500, tier: 'hdb' },
    C: { name: 'Resale Mature Estates', color: '#d1478f', house: 1000, tier: 'hdb' },
    D: { name: 'Million-dollar Resale', color: '#f08a24', house: 1000, tier: 'hdb' },
    E: { name: 'City Fringe Condos', color: '#e23b3b', house: 1000, tier: 'condo' },
    F: { name: 'Downtown Condos', color: '#f2c21b', house: 1000, tier: 'condo' },
    G: { name: 'Landed & GCB', color: '#1f9d55', house: 1200, tier: 'gcb' },
  };
  const MRT_COLORS = { NS: '#d42e12', EW: '#009645', CC: '#fa9e0d', TE: '#9d5b25' };
  const P = (name, group, price, short) => ({ type: 'prop', name, group, price, short: short || name });
  const SQ = [
    { type: 'payday', name: 'Payday', short: 'Payday' },
    P('Jurong West', 'A', 600, 'Jurong W'),
    { type: 'ang', name: 'Ang Bao', short: 'Ang Bao' },
    P('Woodlands', 'A', 700),
    { type: 'tax', name: 'GST', short: 'GST 9%', amount: 900, note: 'Pay $900k GST on your shopping spree' },
    { type: 'mrt', name: 'North-South Line', short: 'NS Line', line: 'NS', price: 2000 },
    P('Yishun', 'B', 1000),
    { type: 'kopi', name: 'Kopi Talk', short: 'Kopi Talk' },
    P('Sengkang', 'B', 1000),
    P('Punggol', 'B', 1200),
    { type: 'util', name: 'Senoko Power Station', short: 'Senoko Power', price: 1500, kind: 'power' },
    P('Tampines', 'C', 1400),
    P('Bedok', 'C', 1400),
    { type: 'tekong', name: 'Pulau Tekong', short: 'Tekong' },
    P('Toa Payoh', 'C', 1600, 'Toa Payoh'),
    { type: 'mrt', name: 'East-West Line', short: 'EW Line', line: 'EW', price: 2000 },
    P('Bishan', 'D', 1800),
    P('Queenstown', 'D', 1800, 'Queenstwn'),
    { type: 'hawker', name: 'Hawker Centre', short: 'Hawker' },
    P('Tiong Bahru', 'D', 2000, 'Tiong Bahru'),
    { type: 'ang', name: 'Ang Bao', short: 'Ang Bao' },
    P('Holland Village', 'E', 2200, 'Holland V'),
    P('Novena', 'E', 2200),
    { type: 'mrt', name: 'Circle Line', short: 'Circle Line', line: 'CC', price: 2000 },
    P('Katong', 'E', 2400),
    { type: 'util', name: 'Marina Barrage', short: 'Marina Barrage', price: 1500, kind: 'water' },
    P('River Valley', 'F', 2600, 'River Valley'),
    { type: 'kopi', name: 'Kopi Talk', short: 'Kopi Talk' },
    P('Tanjong Pagar', 'F', 2600, 'Tg Pagar'),
    P('Marina Bay', 'F', 2800, 'Marina Bay'),
    { type: 'tax', name: 'ERP Gantry', short: 'ERP', amount: 500, note: 'Peak hour ERP. Pay $500k' },
    { type: 'gotekong', name: 'Kena ICT!', short: 'Kena ICT!' },
    P('Orchard Road', 'G', 3200, 'Orchard Rd'),
    { type: 'mrt', name: 'Thomson-East Coast Line', short: 'TE Line', line: 'TE', price: 2000 },
    P('Sentosa Cove', 'G', 3500, 'Sentosa Cove'),
    P('Nassim Road', 'G', 4000, 'Nassim Rd'),
  ];
  const N = SQ.length; // 36
  const TEKONG = 13, HAWKER = 18, GOTEKONG = 31;
  const ANG_POOL = [100, 300, 500, 800, 1200, 2000]; // hawker ang bao prizes ($k)
  // Power-ups: one held at a time, handed out when passing Payday. Players further behind get better odds of the Taxman.
  const ITEMS = {
    shortcut: { name: 'Grab Shortcut', text: 'Move 3 extra steps on your next roll.' },
    shield: { name: 'Rent Shield', text: 'Covers up to $1.5M of the next rent you owe. Works by itself.' },
    taxman: { name: 'Taxman Visit', text: 'The richest other player pays you up to $1M.' },
  };
  // Sabotage cards: hold up to 2. Kopi Talk and Ang Bao can give you one.
  const SABS = {
    complain: { name: 'Complain to MP', short: 'MP', text: 'Pick a player. They collect no landing rent until the end of next round.', target: true },
    mrt: { name: 'MRT Breakdown', short: 'MRT', text: 'Pick a player. Next turn they pay for a Grab or wait for the train.', target: true },
    iras: { name: 'Report to IRAS', short: 'IRAS', text: 'The richest other player pays the bank 10% of their cash, up to $1.5M.', target: false },
    father: { name: 'Call Your Father', short: 'Dad', text: 'Emergency bailout from Dad: collect $1M.', target: false },
    slipper: { name: 'Mother\'s Slipper', short: 'Slipper', text: 'Blocks the next sabotage played on you. Works by itself.', target: false, passive: true },
    reverse: { name: 'Reverse Uno Lah', short: 'Reverse', text: 'The next sabotage played on you bounces back to the sender. Works by itself.', target: false, passive: true },
  };
  const GRAB = 300, WAIT_PAY = 100, REVENGE = 0.5;
  const SAB_KEYS = Object.keys(SABS), SAB_MAX = 2, IRAS_CAP = 1500;
  // Character powers, in the same order as the characters in art.js.
  const POWERS = [
    { key: 'durian', name: 'King of Rent', text: 'Collects 10% more rent.' },
    { key: 'kopi', name: 'Kopitiam Insider', text: 'Lobangs cost half.' },
    { key: 'otter', name: 'Otter Family', text: 'Starts with Mother\'s Slipper to block a sabotage.' },
    { key: 'crab', name: 'Hard Bargainer', text: 'Bots ask 25% less in deals and haggle easier.' },
    { key: 'ang', name: 'Lucky Hands', text: 'Hawker ang baos pay 50% more.' },
    { key: 'mrt', name: 'Line Master', text: 'MRT lines collect 30% more rent.' },
    { key: 'lion', name: 'Roar Discount', text: 'Buys property 5% cheaper.' },
    { key: 'cat', name: 'Too Cool', text: 'Pays 15% less rent.' },
    { key: 'robo', name: 'Calculated', text: 'Always gets a sabotage card at Payday.' },
    { key: 'kaya', name: 'Soft-Boiled', text: 'Books out of Tekong for half price.' },
    { key: 'boba', name: 'Full Hustle', text: 'Payday pays $150k extra.' },
    { key: 'chope', name: 'Chope Master', text: 'Pays 15% less for auction wins.' },
  ];
  const AUC_STEP = 100;
  const pw = (s, p) => (s.powers && p >= 0 && s.players[p] && POWERS[s.players[p].token] ? POWERS[s.players[p].token].key : '');
  const priceFor = (s, p, i) => (pw(s, p) === 'lion' ? Math.round(SQ[i].price * 0.95 / 10) * 10 : SQ[i].price);
  const bailFor = (s, p) => (pw(s, p) === 'kaya' ? BAIL / 2 : BAIL);
  const SHORTCUT = 3, TAXMAN = 1000, BOBA_BONUS = 150;
  // 2.3.1 balance: later seats start with a little more (the first player won 29% of 4-player games),
  // and a Rent Shield covers up to $1.5M (it used to cover any rent, $1.8M a time on average).
  const SEAT_BONUS = +((typeof process !== 'undefined' && process.env && process.env.SEAT_BONUS) || 250), SHIELD_MAX = 1500;
  const PAYDAY = 2000, START_CASH = 15000, BAIL = 500;
  const RENT_MULT = [1, 2, 6, 18, 45, 65, 85]; // [base, full set, 1..4 storeys, tower]
  const MRT_RENT = [0, 250, 500, 1000, 2000];
  const LEVEL_NAMES = ['', '1 storey', '2 storeys', '3 storeys', '4 storeys', 'Tower'];

  SQ.forEach((s, i) => {
    s.i = i;
    if (s.type === 'prop') {
      s.base = Math.round((s.price * 0.08) / 10) * 10;
      s.houseCost = GROUPS[s.group].house;
      s.rents = RENT_MULT.map((m) => Math.round((s.base * m) / 10) * 10);
    }
  });
  const GROUP_SQ = {};
  SQ.forEach((s) => { if (s.type === 'prop') (GROUP_SQ[s.group] = GROUP_SQ[s.group] || []).push(s.i); });
  const BUYABLE = (s) => s.type === 'prop' || s.type === 'mrt' || s.type === 'util';

  // ---------- Cards ----------
  const ANG = [
    { text: 'Grandma\'s Chinese New Year ang bao is extra thick this year. Collect $500k.', act: ['cash', 500] },
    { text: 'GST Voucher credited to your account. Collect $300k.', act: ['cash', 300] },
    { text: 'Ah Ma gives you a red packet with a sabotage card inside. Steady lah.', act: ['sab'] },
    { text: 'Struck 4D with your car plate number! Collect $1M.', act: ['cash', 1000], huat: true },
    { text: 'Your BTO ballot finally kena! Advance to Punggol.', act: ['goto', 9] },
    { text: 'Year-end bonus came early. Advance to Payday.', act: ['goto', 0] },
    { text: 'Wedding dinner season. Pay $300k in ang bao.', act: ['cash', -300] },
    { text: 'Housewarming party at your place! Every player gives you $100k.', act: ['each', 100] },
    { text: 'CPF top-up from the government. Collect $400k.', act: ['cash', 400] },
    { text: 'Durian season. Mao Shan Wang for the whole family. Pay $200k.', act: ['cash', -200] },
    { text: 'Exemption letter! Keep this card to leave Tekong for free.', act: ['free'] },
    { text: 'Kids\' tuition fees. Pay $500k.', act: ['cash', -500] },
    { text: 'Your stocks huat! Collect $600k.', act: ['cash', 600], huat: true },
    { text: 'IPPT Gold! Collect $200k award money.', act: ['cash', 200] },
    { text: 'Clinic bill after eating too much chilli crab. Pay $150k.', act: ['cash', -150] },
    { text: 'You won the lucky draw at the company D&D. Collect $250k.', act: ['cash', 250] },
    { text: 'Your old condo kena en bloc! Collect $1.5M.', act: ['cash', 1500], huat: true },
    { text: 'Sold your resale flat with cash over valuation. Collect $700k.', act: ['cash', 700], huat: true },
    { text: 'Atas staycation at Sentosa. Advance to Sentosa Cove.', act: ['goto', 34] },
    { text: 'You bought chip stocks right before Leather Jacket Uncle\'s keynote. To the moon! Collect $1.2M.', act: ['cash', 1200], huat: true },
    { text: 'Your durian stall video went viral overnight. Collect $400k.', act: ['cash', 400] },
    { text: 'Won the chope war with just one umbrella. Every player gives you $100k for respect.', act: ['each', 100] },
    { text: 'Singapore passport top in the world again. Fly to Payday.', act: ['goto', 0] },
    { text: 'Ah Ma found $300k of old notes inside her mattress. Collect $300k.', act: ['cash', 300] },
    { text: 'Your "AI startup" is just a spreadsheet. Investors still give you $800k.', act: ['cash', 800], huat: true },
    { text: 'Sold your NDP funpack on the resale market. Collect $150k.', act: ['cash', 150] },
    { text: 'Your cat video got 2 million views. Brand deal! Collect $500k.', act: ['cash', 500] },
  ];

  // Market news: a headline every 3 rounds. g = groups hit, m = rent multiplier for one round, cash = paid to everyone.
  const NEWS = [
    { head: 'Leather Jacket Uncle opens AI chip HQ at one-north', text: '"The more you buy, the more you save!" Downtown condo rents x2 for 3 rounds.', g: ['F'], m: 2, jacket: true },
    { head: 'Leather Jacket Uncle spotted at Lau Pa Sat', text: 'He buys satay for the whole hawker centre. Everyone collects $200k.', cash: 200, jacket: true },
    { head: 'Leather Jacket Uncle buys every GPU in Sim Lim Square', text: 'Your old gaming PC is suddenly worth more than your car. Everyone collects $300k.', cash: 300, jacket: true },
    { head: 'Leather Jacket Uncle says "BTO is the new GPU"', text: 'Everyone rushes to ballot. BTO rents x2 for 3 rounds.', g: ['A', 'B'], m: 2, jacket: true },
    { head: 'Tengah BTO launch 12 times oversubscribed', text: 'Young couples queue in 3 lines. BTO rents x2 for 3 rounds.', g: ['A', 'B'], m: 2 },
    { head: 'Cooling measures! ABSD up again', text: 'Condo buyers wah lau. Condo rents halved for 3 rounds.', g: ['E', 'F'], m: 0.5 },
    { head: 'Toa Payoh flat sells for $1.6M, new record', text: 'Uncle refuses to sell for less. Resale rents x2 for 3 rounds.', g: ['C', 'D'], m: 2 },
    { head: 'Mystery buyer pays $88M for a GCB', text: 'Rumour says it is a crypto bro. Landed rents x2 for 3 rounds.', g: ['G'], m: 2 },
    { head: 'Crypto winter hits the landed estates', text: 'Lambo owners fire-sale their bungalows. Landed rents halved for 3 rounds.', g: ['G'], m: 0.5 },
    { head: 'Mortgage rates go up again', text: 'Everyone pays the bank $200k. Bank says thank you.', cash: -200 },
    { head: 'Haze season is back', text: 'Everyone stays home and orders bubble tea delivery. Everyone pays $100k.', cash: -100 },
    { head: 'National Day Rally gives bigger CPF grant', text: 'PM says "steady lah". Everyone collects $300k.', cash: 300 },
    { head: 'Ah Gong strikes 4D jackpot', text: 'Whole family gets ang bao. Everyone collects $250k.', cash: 250 },
    { head: 'Resale prices crash after AI replaces all property agents', text: 'Resale rents halved for 3 rounds.', g: ['C', 'D'], m: 0.5 },
    { head: 'Leather Jacket Uncle signs a fan\'s HDB letterbox', text: 'Queue at the void deck goes round 3 blocks. Resale rents x2 for 3 rounds.', g: ['C', 'D'], m: 2, jacket: true },
    { head: 'Leather Jacket Uncle\'s keynote runs 3 hours overtime', text: 'Everyone takes MC to watch. Everyone pays $150k in lost OT.', cash: -150, jacket: true },
    { head: 'Netizens discover the Toa Payoh dragon playground is "vintage"', text: 'Mature estate fever! Resale rents x2 for 3 rounds.', g: ['C'], m: 2 },
    { head: 'Durian prices crash, uncles celebrate', text: 'Everyone saves on Mao Shan Wang. Everyone collects $150k.', cash: 150 },
    { head: 'Property agent posts "rare unit, must view" for the 47th time', text: 'Nobody believes him. Condo rents halved for 3 rounds.', g: ['E', 'F'], m: 0.5 },
    { head: 'Orchard Road named "most atas street in Asia"', text: 'Tourists everywhere. City fringe condo rents x2 for 3 rounds.', g: ['E'], m: 2 },
  ];
  const KOPI = [
    { text: 'Uncle at the kopitiam says Orchard is the place. Advance to Orchard Road.', act: ['goto', 32] },
    { text: 'Train fault! Take the next MRT line ahead. If someone owns it, pay double.', act: ['nextmrt'] },
    { text: 'Uncle says sell before the cooling measures! Go back 3 spaces.', act: ['back', 3] },
    { text: 'ICT call-up! Report straight to Tekong. No Payday.', act: ['tekong'] },
    { text: 'You chope a table with a tissue packet. Go to the Hawker Centre.', act: ['goto', 18] },
    { text: 'New cooling measures! Pay $250k per storey and $1M per tower you own.', act: ['repairs', 250, 1000] },
    { text: 'ERP rates went up again. Pay $150k.', act: ['cash', -150] },
    { text: 'COE renewal for the family car. Pay $1M.', act: ['cash', -1000] },
    { text: 'Rooftop bar date night. Advance to Marina Bay.', act: ['goto', 29] },
    { text: 'Weekend brunch hunt. Advance to Holland Village.', act: ['goto', 21] },
    { text: 'Exemption letter! Keep this card to leave Tekong for free.', act: ['free'] },
    { text: 'Caught littering at the void deck. Fine $200k.', act: ['cash', -200] },
    { text: 'Brought durian onto the MRT. Fine $500k.', act: ['cash', -500] },
    { text: 'Your chope-d seat at the hawker centre held! Everyone pays you $50k for the jealousy.', act: ['each', 50] },
    { text: 'Grab a kopi peng. Advance to the nearest MRT line.', act: ['nextmrt1'] },
    { text: 'Your BTO hit MOP! Time to upgrade. Advance to Katong.', act: ['goto', 24] },
    { text: 'Agent fee and stamp duty for your new place. Pay $600k.', act: ['cash', -600] },
    { text: 'BTO delayed again. Rent a room for another year. Pay $300k.', act: ['cash', -300] },
    { text: 'Sold your old sofa online and the buyer was a scammer. Pay $100k.', act: ['cash', -100] },
    { text: 'Caught by Congress for sleeping with a spy! Lawyer fees, pay $800k.', act: ['cash', -800] },
    { text: 'Leather Jacket Uncle sold you an "AI chip" at the pasar malam. Trust me bro. Pay $400k.', act: ['cash', -400] },
    { text: 'Queued 6 hours for a limited-edition plushie. Pay $200k.', act: ['cash', -200] },
    { text: 'Believed the scam message your auntie forwarded to the family chat. Pay $300k.', act: ['cash', -300] },
    { text: 'Uncle at the void deck says AI will take your job. Panic and go back 3 spaces.', act: ['back', 3] },
    { text: 'Said "can can" to your boss on a Friday 6pm. OT all weekend. Pay $150k.', act: ['cash', -150] },
    { text: 'Replied-all "ok noted" to the whole ministry. Go to Tekong to hide.', act: ['tekong'] },
    { text: 'Your Ah Ma joined the family chat and voice-noted everyone at 5am. Pay $100k for earplugs.', act: ['cash', -100] },
    { text: 'Bought a $40 durian puff that went viral. It was mid. Pay $50k in regret.', act: ['cash', -50] },
    { text: 'Your kopitiam kaki slips you a sabotage card. Use it wisely, or not.', act: ['sab'] },
    { text: 'The auntie at the next table hears everything. She passes you a sabotage card.', act: ['sab'] },
    { text: 'Uncle teaches you his old tricks. Take a sabotage card.', act: ['sab'] },
    // Lobang gambles: the player chooses. act: ['lobang', cost, prize, chance]
    { title: 'Uncle got lobang!', text: 'Your uncle says a new MRT station is CONFIRM coming to Yishun. Put in $1M? Half the time it pays $3M.', act: ['lobang', 1000, 3000, 0.5], yes: 'Trust Uncle', no: 'Don\'t play play', win: 'The MRT station really came! Uncle was right for once.', lose: 'Uncle was talking rubbish. The "MRT station" is a bus stop.' },
    { title: 'HuatCoin to the moon?', text: 'Your colleague swears his HuatCoin crypto will 10x. Put in $500k for a 1 in 3 chance at $2M?', act: ['lobang', 500, 2000, 0.34], yes: 'To the moon', no: 'Scam lah', win: 'HuatCoin mooned! Your colleague buys everyone kopi.', lose: 'HuatCoin rugged. Your colleague has gone silent in the group chat.' },
    { title: 'Auntie dreamt a 4D number', text: 'Auntie dreamt of a number last night. Buy $200k of 4D tickets for a 1 in 4 chance at $1.5M?', act: ['lobang', 200, 1500, 0.25], yes: 'Buy big', no: 'Skip', win: 'It came out first prize! Auntie\'s dreams are legit.', lose: 'Not even consolation. Auntie says she dreamt the wrong number.' },
    { title: 'Bubble tea partner wanted', text: 'Your friend is opening bubble tea shop number 47 in Tampines. Put in $800k? Half the time it pays $2M.', act: ['lobang', 800, 2000, 0.5], yes: 'Partner up', no: 'Pass', win: 'Queue round the block! Your share pays out big.', lose: 'Shop number 48 opened next door with 1-for-1. Closed in 3 months.' },
  ];
  // Once-in-a-blue-moon events, rolled at the start of a round.
  const WILD_CHANCE = 0.07;

  // ---------- RNG ----------
  function rng(s) { // mulberry32
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const shuffle = (s, n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rng(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const freshDeck = (s, deck) => { const list = deck === 'ang' ? ANG : KOPI; return shuffle(s, list.length).filter((x) => !(s.simple && list[x].act[0] === 'sab')); };

  // ---------- Setup ----------
  function newGame(cfg, seed) {
    const s = {
      v: 1,
      steady: !!cfg.steady && cfg.maxRounds > 0,
      seed: (seed == null ? (Date.now() ^ (Math.random() * 1e9)) : seed) | 0,
      players: cfg.players.map((p, i) => ({
        id: i, name: p.name, kind: p.kind, token: p.token, color: p.color,
        cash: START_CASH + i * SEAT_BONUS, pos: 0, jail: false, jailTurns: 0, free: 0, out: false, doubles: 0, sabs: [], pick2: false, spins: 1, luckOn: false,
      })),
      own: Array(N).fill(-1), lvl: Array(N).fill(0), mort: Array(N).fill(false),
      turn: 0, phase: 'roll', round: 1, maxRounds: cfg.maxRounds || 0, botStyle: cfg.botStyle || 'kiasu',
      decks: {}, dice: [0, 0], debt: null, winner: -1, again: false, lastCard: null, turns: 0,
      simple: !!cfg.simple, // first game: no COE, sabotage or rumours
      chaos: !!cfg.chaos, auctions: cfg.auctions !== false, powers: cfg.powers !== false, daily: cfg.daily || null,
      luck: cfg.luck === false ? null : { pot: POT_START, mark: null, tix: {}, last: null, pool: FOUR_SEED }, // jackpot pot and 4D tickets
    };
    s.decks.ang = freshDeck(s, 'ang');
    s.decks.kopi = freshDeck(s, 'kopi');
    s.decks.news = shuffle(s, NEWS.length);
    s.news = null;
    s.stats = s.players.map(() => blankStat());
    s.decks.angOut = []; s.decks.kopiOut = []; // held exemption cards (not in deck)
    if (cfg.ballot) ballot(s);
    s.players.forEach((pl, p) => {
      if (pw(s, p) === 'otter' && !s.simple) pl.sabs.push('slipper');
      if (s.chaos && pl.sabs.length < SAB_MAX) pl.sabs.push(SAB_KEYS[Math.floor(rng(s) * SAB_KEYS.length)]);
    });
    logWorth(s);
    return s;
  }
  // BTO Ballot start: each player gets 2 HDB-tier homes from different estates, paid
  // from starting cash, so everyone starts with the same net worth and something to trade.
  const BALLOT_GROUPS = ['A', 'B', 'C', 'D'];
  function ballot(s) {
    const pool = SQ.filter((q) => q.type === 'prop' && BALLOT_GROUPS.includes(q.group)).map((q) => q.i);
    for (let tries = 0; tries < 200; tries++) {
      const order = shuffle(s, pool.length).map((k) => pool[k]);
      const used = new Set(), picks = [];
      let ok = true;
      for (let p = 0; p < s.players.length && ok; p++) {
        const mine = [];
        for (const i of order) {
          if (used.has(i) || mine.some((j) => SQ[j].group === SQ[i].group)) continue;
          mine.push(i); if (mine.length === 2) break;
        }
        if (mine.length < 2) ok = false;
        mine.forEach((i) => used.add(i)); picks.push(mine);
      }
      if (!ok) continue;
      picks.forEach((mine, p) => mine.forEach((i) => { s.own[i] = p; s.players[p].cash -= SQ[i].price; }));
      s.ballot = picks;
      return;
    }
  }

  // ---------- Helpers ----------
  function blankStat() { return { rentPaid: 0, rentGot: 0, bought: 0, doubles: 0, tekong: 0, ang: 0, sab: 0, sabbed: 0 }; }
  // 0 = leader ... 1 = last, by net worth among players still in
  function behind(s, p) {
    const alive = s.players.filter((o) => !o.out);
    if (alive.length < 2) return 0;
    const me = netWorth(s, p);
    const ahead = alive.filter((o) => o.id !== p && netWorth(s, o.id) > me).length;
    return ahead / (alive.length - 1);
  }
  // The final stretch: landing rent doubles for the last 3 rounds (only the last one in a very short game).
  const FINAL_ROUNDS = 3;
  const HUAT_MULT = 1.5; // Huat Hour landing rent (was 2x: a $5M+ lead entering it was lost 17% of the time, now 11%)
  const finalLen = (s) => (s.maxRounds > FINAL_ROUNDS ? FINAL_ROUNDS : 1);
  const finalRound = (s) => !!s.maxRounds && s.maxRounds > 1 && s.round > s.maxRounds - finalLen(s) && s.round <= s.maxRounds;
  const lastRound = (s) => !!s.maxRounds && s.maxRounds > 1 && s.round === s.maxRounds;
  function giveItem(s, p, ev) {
    const pl = s.players[p];
    if (pl.item || pl.out) return;
    const b = behind(s, p), r = rng(s);
    const tax = b * 0.5, shield = 0.3;
    pl.item = r < tax ? 'taxman' : r < tax + shield ? 'shield' : 'shortcut';
    ev.push({ t: 'item', p, item: pl.item, name: ITEMS[pl.item].name });
  }
  function useItem(s) {
    const ev = [];
    const p = s.turn, pl = cur(s);
    if (s.phase !== 'roll' || !pl.item || pl.jail) return ev;
    const it = pl.item;
    if (it === 'shield') return ev; // works by itself
    pl.item = null;
    if (it === 'shortcut') {
      s.boost = SHORTCUT;
      ev.push({ t: 'useItem', p, item: it, name: ITEMS[it].name });
      return ev;
    }
    // taxman: richest other player pays
    let tk = -1, tv = -Infinity;
    s.players.forEach((o) => { if (o.id !== p && !o.out) { const v = netWorth(s, o.id); if (v > tv) { tv = v; tk = o.id; } } });
    const amt = tk < 0 ? 0 : Math.min(TAXMAN, s.players[tk].cash);
    ev.push({ t: 'useItem', p, item: it, name: ITEMS[it].name, to: tk, amt });
    if (amt > 0) { addCash(s, tk, -amt, 'Taxman Visit', ev); addCash(s, p, amt, 'Taxman Visit', ev); }
    return ev;
  }
  // ---------- Sabotage ----------
  function giveSab(s, p, ev, key) {
    if (s.simple) return;
    const pl = s.players[p];
    pl.sabs = pl.sabs || [];
    if (pl.sabs.length >= SAB_MAX) { ev.push({ t: 'log', text: say(pl.name, 'hold') + ' 2 sabotage cards already, so this one goes back.' }); return; }
    const k = key || SAB_KEYS[Math.floor(rng(s) * SAB_KEYS.length)];
    pl.sabs.push(k);
    ev.push({ t: 'sabGet', p, key: k, name: SABS[k].name, text: SABS[k].text });
  }
  function richestOther(s, p) {
    let tk = -1, tv = -Infinity;
    s.players.forEach((o) => { if (o.id !== p && !o.out) { const v = netWorth(s, o.id); if (v > tv) { tv = v; tk = o.id; } } });
    return tk;
  }
  function canSab(s) { return (s.phase === 'roll' || s.phase === 'end') && !s.players[s.turn].out; }
  function useSab(s, n, target) {
    const ev = [];
    const p = s.turn, pl = cur(s);
    if (!canSab(s) || !pl.sabs || !pl.sabs[n]) return ev;
    const key = pl.sabs[n], c = SABS[key];
    if (c.passive) return ev;
    let to = -1;
    if (c.target) { to = target; if (to == null || to === p || !s.players[to] || s.players[to].out) return ev; }
    if (key === 'iras') { to = richestOther(s, p); if (to < 0) return ev; }
    pl.sabs.splice(n, 1);
    stat(s, p).sab++;
    if (to >= 0) {
      const t = s.players[to];
      const sl = (t.sabs || []).indexOf('slipper');
      if (sl >= 0) {
        t.sabs.splice(sl, 1);
        ev.push({ t: 'sab', p, key, name: c.name, to, blocked: true, text: say(pl.name, 'play') + ' ' + c.name + ' on ' + obj(t.name) + ', but Mother\'s Slipper flies out and blocks it!' });
        return ev;
      }
      const rv = (t.sabs || []).indexOf('reverse');
      if (rv >= 0) {
        t.sabs.splice(rv, 1);
        ev.push({ t: 'sab', p: to, key: 'reverse', name: SABS.reverse.name, to: p, bounce: true, text: say(pl.name, 'play') + ' ' + c.name + ' on ' + obj(t.name) + '. Reverse Uno lah! It bounces back to ' + obj(pl.name) + '!' });
        stat(s, to).revenge = (stat(s, to).revenge || 0) + 1;
        to = p;
      } else if (c.target || key === 'iras') {
        stat(s, to).sabbed++;
        if (rng(s) < REVENGE && (t.sabs || []).length < SAB_MAX) {
          ev.push({ t: 'log', text: (t.name === 'You' ? 'You kena' : t.name + ' kena') + ' sabotaged, so the kopitiam uncles slip ' + obj(t.name) + ' a revenge card.' });
          giveSab(s, to, ev);
        }
      }
    }
    if (key === 'complain') {
      s.players[to].rentOff = s.round + 1;
      ev.push({ t: 'sab', p, key, name: c.name, to, text: (to === p ? 'The complaint lands on ' + obj(pl.name) + ' instead' : say(pl.name, 'complain') + ' to the MP about ' + s.players[to].name) + '. No landing rent for ' + (to === p ? obj(pl.name) : 'them') + ' until the end of next round!' });
    } else if (key === 'mrt') {
      s.players[to].stall = true;
      ev.push({ t: 'sab', p, key, name: c.name, to, text: 'MRT breakdown on ' + possessive(s.players[to].name) + ' line! Next turn: pay for a Grab or wait for the train.' });
    } else if (key === 'iras') {
      const amt = Math.min(IRAS_CAP, Math.round(s.players[to].cash * 0.1 / 10) * 10);
      ev.push({ t: 'sab', p, key, name: c.name, to, amt, text: say(pl.name, 'report') + ' ' + s.players[to].name + ' to IRAS. Special tax: ' + fmt(amt) + '.' });
      if (amt > 0) addCash(s, to, -amt, 'IRAS special tax', ev);
    } else if (key === 'father') {
      ev.push({ t: 'sab', p, key, name: c.name, amt: 1000, text: say(pl.name, 'call') + ' Dad. Dad sighs and transfers ' + fmt(1000) + '.' });
      addCash(s, p, 1000, 'Dad', ev);
    }
    return ev;
  }
  // ---------- COE bidding war: everyone bids in secret, highest pays and wins 3 "pick 1 of 2" rolls ----------
  // 2.3: the COE winner's next 2 Paydays each pay $1M extra (the prize used to be Pick 1 of 2 rolls).
  const COE_EVERY = 4, COE_MAX = 3000, COE_STEP = 100, COE_PRIZE = 2, COE_BONUS = 1000;
  function coeBidder(s) { return s.phase === 'coe' && s.coe ? s.coe.order[s.coe.at] : -1; }
  function startCoe(s, ev) {
    const order = s.players.filter((o) => !o.out).map((o) => o.id);
    if (order.length < 2) return;
    s.coe = { order, at: 0, bids: {}, back: s.phase };
    s.phase = 'coe';
    ev.push({ t: 'coeStart', max: COE_MAX, prize: COE_PRIZE });
  }
  function coeBid(s, amount) {
    const ev = [];
    const p = coeBidder(s);
    if (p < 0) return ev;
    const pl = s.players[p];
    const a = Math.max(0, Math.min(Math.floor((+amount || 0) / COE_STEP) * COE_STEP, COE_MAX, Math.floor(pl.cash / COE_STEP) * COE_STEP));
    s.coe.bids[p] = a;
    s.coe.at++;
    ev.push({ t: 'coeBid', p });
    if (s.coe.at < s.coe.order.length) return ev;
    const bids = s.coe.order.map((k) => ({ p: k, amt: s.coe.bids[k] || 0 }));
    const top = Math.max(...bids.map((b) => b.amt));
    let win = -1;
    if (top > 0) {
      const tied = bids.filter((b) => b.amt === top);
      win = tied[Math.floor(rng(s) * tied.length)].p;
      addCash(s, win, -top, 'COE bid', ev);
      s.players[win].coeBonus = (s.players[win].coeBonus || 0) + COE_PRIZE;
      stat(s, win).coe = (stat(s, win).coe || 0) + top;
    }
    ev.push({ t: 'coeReveal', bids, winner: win, amt: top, prize: COE_PRIZE, tie: top > 0 && bids.filter((b) => b.amt === top).length > 1 });
    s.phase = s.coe.back || 'roll';
    s.coe = null;
    return ev;
  }
  function botCoeBid(s) {
    const p = coeBidder(s), pl = s.players[p];
    const left = timeLeft(s);
    const want = (300 + rng(s) * 900) * (0.6 + 0.4 * left) * (s.botStyle === 'chill' ? 0.7 : 1);
    return coeBid(s, Math.max(0, Math.min(want, pl.cash - reserve(s, p), pl.cash * 0.2)));
  }
  function botSab(s, p) {
    const pl = s.players[p];
    if (!pl.sabs || !pl.sabs.length || s.sabTurn === s.turns) return [];
    s.sabTurn = s.turns;
    const lead = richestOther(s, p);
    const ahead = lead >= 0 && netWorth(s, lead) > netWorth(s, p);
    for (let n = 0; n < pl.sabs.length; n++) {
      const k = pl.sabs[n];
      if (k === 'father' && pl.cash < 3000) return useSab(s, n);
      if (k === 'mrt' && lead >= 0) return useSab(s, n, lead);
      if (!ahead) continue;
      if (k === 'iras') return useSab(s, n, lead);
      if (k === 'complain' && SQ.some((q) => s.own[q.i] === lead && q.type === 'prop' && (s.lvl[q.i] > 0 || groupOwned(s, q.group, lead)))) return useSab(s, n, lead);
    }
    return [];
  }
  // ---------- Try your luck: the jackpot machine and 4D (2.0, rebalanced) ----------
  // Built after the way the best party board games keep luck fun without letting it decide the game:
  // - Prizes stay small next to the economy (Fortune Street's slot pays a slice of a level, never a game).
  // - Luck leans toward whoever is behind (Mario Kart's place-based items). The leader gets the stingiest odds.
  // - The pot is a "must drop by" jackpot, like casino mystery jackpots: it starts at $1.5M, can never pass $4M,
  //   and drops on a spin somewhere before $4M. Everyone can see it creeping up, so when to spin is a choice.
  // - Go big is one coin flip, only on wins up to $2M.
  // - 4D is a kopitiam pool: tickets go into one pool, the closest number to the draw takes it, and if the
  //   bank's own number is closest the pool rolls over, like Toto. The bank only adds $200k to start each pool.
  const SPIN_BETS = [200, 400, 800], SPIN_MAX = 3, POT_START = 1500, POT_CAP = 4000, BIG_MAX = 1, BIG_LIMIT = 2000;
  const REELS = ['eight', 'durian', 'angbao', 'orange', 'kopi'];
  // 2.3: three kopi give your bet back (it used to be a free Pick 1 of 2 roll, which is gone).
  const SPIN_PAYS = [{ sym: 1, x: 4, odds: 0.04 }, { sym: 2, x: 2, odds: 0.10 }, { sym: 3, x: 1.5, odds: 0.20 }, { sym: 4, x: 1, odds: 0.04 }];
  const KOPI_ODDS = 0; // kept for older code paths
  const POT_FEED = 0.3; // share of a losing bet that goes into the pot
  const potShare = (bet) => bet / SPIN_BETS[SPIN_BETS.length - 1]; // $800k takes the whole pot, $400k half
  const r10 = (x) => Math.round(x / 10) * 10;
  // How kind the machine is to you: stingiest to the leader, kindest to whoever is last.
  function kindness(s, p) {
    const live = s.players.filter((o) => !o.out).map((o) => o.id);
    if (live.length < 2) return 1;
    const order = live.slice().sort((a, b) => netWorth(s, b) - netWorth(s, a));
    return p === order[0] ? 0.8 : p === order[order.length - 1] ? 1.25 : 1;
  }
  const newMark = (s) => { const from = Math.max(s.luck.pot, POT_START); return from >= POT_CAP ? POT_CAP : r10(from + rng(s) * (POT_CAP - from)); };
  function feedPot(s, amt) { const L = s.luck; if (!L) return 0; const before = L.pot; L.pot = Math.min(POT_CAP, r10(L.pot + amt)); return L.pot - before; }
  const luckOpen = (s, p) => s.players[p].luckOn !== false; // opens at a player's first Payday
  const canSpin = (s, p = s.turn) => !!s.luck && luckOpen(s, p) && (s.phase === 'roll' || s.phase === 'end') && s.turn === p && !s.players[p].out && !s.players[p].jail && s.players[p].spins > 0 && s.players[p].cash >= SPIN_BETS[0];
  function payLuck(s, g, ev) {
    addCash(s, g.p, g.win, 'Jackpot machine', ev);
    const st = stat(s, g.p); st.luckOut = (st.luckOut || 0) + g.win;
    if (g.win >= 1500) remember(s, 'jackpot', g.win * (g.pot ? 1.6 : 1.1), { p: g.p, amt: g.win, bet: g.bet, n: g.n, pot: !!g.pot });
    ev.push({ t: 'bigHome', p: g.p, win: g.win, n: g.n, pot: !!g.pot });
  }
  function spin(s, bet) {
    const ev = [], p = s.turn, pl = cur(s), L = s.luck;
    if (!canSpin(s) || !SPIN_BETS.includes(bet) || pl.cash < bet) return ev;
    if (L.pot > POT_CAP) L.pot = POT_CAP; // games saved before 2.0
    if (L.mark == null || L.mark > POT_CAP) L.mark = newMark(s);
    pl.spins--;
    addCash(s, p, -bet, 'Jackpot machine', ev);
    const st = stat(s, p); st.spins = (st.spins || 0) + 1; st.luckIn = (st.luckIn || 0) + bet;
    const pot = L.pot, k = kindness(s, p);
    let u = rng(s), sym = -1, win = 0, item = null;
    if (pot >= L.mark) { sym = 0; win = r10(pot * potShare(bet)); }
    else {
      for (const o of SPIN_PAYS) { const od = o.odds * k; if (u < od) { sym = o.sym; win = bet * o.x; break; } u -= od; }
    }
    let reels = [sym, sym, sym];
    if (sym < 0) do { reels = [0, 1, 2].map(() => Math.floor(rng(s) * REELS.length)); } while (reels[0] === reels[1] && reels[1] === reels[2]);
    if (sym === 0) { L.pot = Math.max(POT_START, pot - win); L.mark = newMark(s); }
    else if (sym < 0) feedPot(s, bet * POT_FEED);
    ev.push({ t: 'spin', p, bet, reels, win, item, jackpot: sym === 0, share: sym === 0 ? potShare(bet) : 0, pot, potNow: L.pot, kind: k });
    if (win) {
      const g = { p, win, n: 0, bet, pot: sym === 0 ? pot : 0, back: s.phase, reels };
      if (sym === 0 || win > BIG_LIMIT) payLuck(s, g, ev); else { s.big = g; s.phase = 'big'; }
    }
    return ev;
  }
  // Go big (one even chance to double it) or go home with the money.
  function goBig(s, yes) {
    const ev = [], g = s.big;
    if (s.phase !== 'big' || !g) return ev;
    const home = () => { s.phase = g.back; s.big = null; payLuck(s, g, ev); };
    if (!yes || g.n >= BIG_MAX) { home(); return ev; }
    g.n++;
    if (rng(s) < 0.5) {
      g.win *= 2;
      ev.push({ t: 'bigFlip', p: g.p, won: true, win: g.win, n: g.n });
      home();
    } else {
      feedPot(s, g.bet * POT_FEED);
      if (g.win >= 1000) remember(s, 'gobig', g.win * 1.1, { p: g.p, amt: g.win, bet: g.bet, n: g.n, pot: false });
      s.phase = g.back; s.big = null;
      ev.push({ t: 'bigFlip', p: g.p, won: false, win: g.win, n: g.n, potNow: s.luck.pot });
    }
    return ev;
  }
  // 4D pool: one ticket each per draw. One number comes out every 3 rounds and once more when the game ends.
  // The ticket closest to it takes the whole pool (ties share). If the bank's own number is closer than every
  // ticket, the pool rolls over to the next draw. At the last draw the closest ticket always wins.
  const FOUR_PRICE = 200, FOUR_EVERY = 3, FOUR_SEED = 200, FOUR_CAP = 1500;
  const fourLeft = (s) => { // rounds until the next draw, 0 = when the game ends this round
    const r = s.round, next = r + FOUR_EVERY - ((r - 1) % FOUR_EVERY);
    return s.maxRounds && next > s.maxRounds ? s.maxRounds - r : next - r;
  };
  const fourPool = (s) => (s.luck ? (s.luck.pool == null ? FOUR_SEED : s.luck.pool) : 0);
  const canFour = (s, p = s.turn) => !!s.luck && luckOpen(s, p) && (s.phase === 'roll' || s.phase === 'end') && s.turn === p && !s.players[p].out && s.luck.tix[p] == null && s.players[p].cash >= FOUR_PRICE;
  function buyFour(s, num) {
    const ev = [], p = s.turn;
    num = String(num);
    if (!canFour(s) || !/^\d{4}$/.test(num)) return ev;
    addCash(s, p, -FOUR_PRICE, '4D ticket', ev);
    s.luck.tix[p] = num;
    s.luck.pool = Math.min(FOUR_CAP, fourPool(s) + FOUR_PRICE);
    const st = stat(s, p); st.luckIn = (st.luckIn || 0) + FOUR_PRICE;
    ev.push({ t: 'fourBuy', p, num, pool: s.luck.pool });
    return ev;
  }
  const digits = (s) => Array.from({ length: 4 }, () => Math.floor(rng(s) * 10)).join('');
  const fourOff = (a, b) => { const d = Math.abs(+a - +b); return Math.min(d, 10000 - d); }; // 9999 sits next to 0000
  function drawFour(s, ev, last) {
    const L = s.luck;
    if (!L) return;
    const tix = Object.keys(L.tix).map(Number).filter((p) => !s.players[p].out);
    if (tix.length) {
      const num = digits(s), house = digits(s), pool = fourPool(s), houseOff = fourOff(house, num);
      const res = tix.map((p) => ({ p, num: L.tix[p], off: fourOff(L.tix[p], num), win: 0 }));
      const best = Math.min(...res.map((r) => r.off));
      const rolled = !last && houseOff < best;
      if (!rolled) {
        const ws = res.filter((r) => r.off === best), each = r10(pool / ws.length);
        ws.forEach((r) => { r.win = each; });
        L.pool = FOUR_SEED;
      }
      ev.push({ t: 'fourDraw', num, house, houseOff, res, pool, rolled, poolNow: fourPool(s), last: !!last });
      res.forEach((r) => {
        if (!r.win) return;
        addCash(s, r.p, r.win, '4D pool', ev);
        const st = stat(s, r.p); st.luckOut = (st.luckOut || 0) + r.win;
        if (r.win >= 1000) remember(s, 'strike', r.win * 1.2, { p: r.p, amt: r.win, num: r.num, off: r.off });
      });
      L.last = num;
    }
    L.tix = {};
  }
  // Huat Hour hands everyone a spin, and two to whoever is last, so nobody is out of it.
  function lateSpins(s, ev) {
    if (!s.luck) return;
    const live = s.players.filter((o) => !o.out).map((o) => o.id);
    const last = live.slice().sort((a, b) => netWorth(s, a) - netWorth(s, b))[0];
    live.forEach((p) => { s.players[p].luckOn = true; s.players[p].spins = Math.min(SPIN_MAX, (s.players[p].spins || 0) + (p === last ? 2 : 1)); });
    ev.push({ t: 'lateSpins', last });
  }
  // Bots play too. Some characters are braver than others.
  const nerve = (pl) => 0.25 + ((pl.token * 7) % 5) * 0.12;
  function botLuck(s, p) {
    const pl = s.players[p];
    if (!s.luck || s.luckTurn === s.turns || pl.jail) return [];
    s.luckTurn = s.turns;
    const spare = pl.cash - reserve(s, p), hot = s.luck.pot >= POT_CAP * 0.8 ? 0.35 : 0;
    if (canSpin(s) && rng(s) < nerve(pl) + hot) {
      const bets = SPIN_BETS.filter((b) => b <= spare * 0.35 + (hot ? 500 : 0) && b <= pl.cash);
      const bet = hot ? bets.pop() : bets[Math.min(bets.length - 1, Math.floor(rng(s) * bets.length))];
      if (bet) return spin(s, bet);
    }
    if (canFour(s) && spare > FOUR_PRICE && rng(s) < 0.6) return buyFour(s, digits(s));
    return [];
  }

  // ---------- Pick 1 of 2 rolls (one at the start, then every second lap) ----------
  const PICK_LAPS = 2, ROLL_TWO = false;
  function rollTwo(s) {
    const ev = [];
    const p = s.turn, pl = cur(s);
    // 2.3: Pick 1 of 2 rolls is gone: dice decide where you land. Kept only so an old saved choice can finish.
    if (!ROLL_TWO || s.phase !== 'roll' || pl.jail || pl.stall || !(pl.pick2 || pl.coe > 0) || s.again) return ev;
    if (pl.coe > 0) pl.coe--; else pl.pick2 = false;
    const die = () => 1 + Math.floor(rng(s) * 6);
    const a = [die(), die()];
    let b = [die(), die()];
    for (let t = 0; t < 6 && b[0] + b[1] === a[0] + a[1]; t++) b = [die(), die()];
    s.choice = [a, b]; s.phase = 'choose';
    ev.push({ t: 'choice', p, opts: [a, b] });
    return ev;
  }
  function chooseRoll(s, k) {
    if (s.phase !== 'choose' || !s.choice) return [];
    const d = s.choice[k ? 1 : 0];
    s.choice = null; s.phase = 'roll';
    const ev = [{ t: 'chosen', p: s.turn, d }];
    return ev.concat(roll(s, d));
  }
  // What landing after this roll would roughly cost (negative = good), for bots and the choice sheet.
  function destOf(s, p, sum) { return (s.players[p].pos + sum + (s.turn === p ? (s.boost || 0) : 0)) % N; }
  function destCost(s, p, sum) {
    const i = destOf(s, p, sum), q = SQ[i], o = s.own[i];
    if (BUYABLE(q)) {
      if (o < 0) return s.players[p].cash >= q.price ? -400 : 0;
      return rentDue(s, p, i, sum);
    }
    if (q.type === 'tax') return q.amount;
    if (q.type === 'gotekong') return 800;
    if (q.type === 'ang' || q.type === 'hawker') return -200;
    return 0;
  }
  // What player p would pay in rent for landing on square i right now (0 = nothing to pay).
  function rentDue(s, p, i, sum, mult = 1) {
    const o = s.own[i];
    if (!BUYABLE(SQ[i]) || o < 0 || o === p || s.mort[i] || s.cb === s.round || s.players[o].rentOff >= s.round) return 0;
    const rent = landingRent(s, i, sum, mult);
    return pw(s, p) === 'cat' ? Math.round(rent * 0.85 / 10) * 10 : rent;
  }
  // How badly a rent hurts: 0 = everyday, 1 = big ($1M, or a fifth of your cash), 2 = huge ($3M, or half your cash).
  const BIG_RENT = 1000, HUGE_RENT = 3000, BIG_FLOOR = 600;
  function rentPain(s, p, amt) {
    const cash = Math.max(0, s.players[p].cash);
    if (amt >= HUGE_RENT || (amt >= BIG_RENT && amt >= cash * 0.5)) return 2;
    return amt >= BIG_RENT || (amt >= BIG_FLOOR && amt >= cash * 0.2) ? 1 : 0;
  }
  // Danger roll: the big rents player p could land on with the next roll. null when there are none.
  // chance = how many of the 36 dice results hit one; pain = the worst of them.
  const ODDS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  function dangers(s, p = s.turn) {
    const pl = s.players[p];
    if (!pl || pl.out || pl.jail || pl.item === 'shield') return null;
    const at = [];
    let chance = 0, max = 0, pain = 0;
    for (let sum = 2; sum <= 12; sum++) {
      const i = destOf(s, p, sum), amt = rentDue(s, p, i, sum), hurt = rentPain(s, p, amt);
      if (!hurt) continue;
      at.push({ i, amt, sum }); chance += ODDS[sum]; max = Math.max(max, amt); pain = Math.max(pain, hurt);
    }
    return at.length ? { at, chance, max, pain } : null;
  }
  // ---------- Moment of the Game ----------
  // Remembers the best story of each kind; the results screen tells the highest score. Lives in the
  // game state, so saved games keep it and online guests see it too.
  function remember(s, kind, score, data) {
    s.moments = s.moments || {};
    if ([data.p, data.to].some((k) => k >= 0 && s.players[k].kind !== 'bot')) score *= 1.35; // people's own stories come first
    const old = s.moments[kind];
    if (!old || score > old.score) s.moments[kind] = Object.assign({ kind, score: Math.round(score), round: s.round }, data);
  }
  // Net worth of everyone at the start of each round, for the race chart.
  function logWorth(s) {
    s.hist = s.hist || [];
    s.hist[s.round - 1] = s.players.map((pl, p) => (pl.out ? 0 : netWorth(s, p)));
  }
  // The stories worth telling, best first.
  function bestMoments(s) {
    const list = Object.values(s.moments || {});
    const sold = Object.values(s.sold || {}).filter((d) => d.paid >= 1500 && d.paid > d.cash);
    sold.sort((a, b) => b.paid - a.paid);
    if (sold[0]) list.push(Object.assign({ kind: 'deal', score: Math.round(sold[0].paid * (s.players[sold[0].p].kind !== 'bot' ? 2 : 1.4)) }, sold[0]));
    if (s.winner >= 0 && s.hist && s.hist.length >= 6 && !s.players[s.winner].out) {
      // comeback: the winner was dead last from halfway on
      const n = s.players.length, w = s.winner;
      for (let r = s.hist.length - 1; r >= Math.floor(s.hist.length / 2); r--) {
        const row = s.hist[r];
        if (!row || n < 3) continue;
        const top = Math.max(...row), last = row.every((v, k) => k === w || v === 0 || v > row[w]);
        if (last && row[w] > 0 && top > row[w]) { list.push({ kind: 'comeback', score: 3000 + (top - row[w]) * 0.6, p: w, round: r + 1, gap: top - row[w] }); break; }
      }
    }
    return list.sort((a, b) => b.score - a.score);
  }
  function stat(s, p) { if (!s.stats) s.stats = s.players.map(() => blankStat()); if (!s.stats[p]) s.stats[p] = blankStat(); return s.stats[p]; }
  const say = (name, verb, third = verb + 's') => name + ' ' + (name === 'You' ? verb : third);
  const cur = (s) => s.players[s.turn];
  const obj = (n) => (n === 'You' ? 'you' : n);
  const possessive = (n) => (n === 'You' ? 'your' : n + (/s$/i.test(n) ? "'" : "'s"));
  const fmt = (k) => {
    const neg = k < 0; k = Math.abs(k);
    const t = k >= 1000 ? '$' + (Math.round(k / 10) / 100).toString() + 'M' : '$' + k + 'k';
    return (neg ? '-' : '') + t;
  };
  const owns = (s, p, i) => s.own[i] === p;
  const groupOwned = (s, g, p) => GROUP_SQ[g].every((i) => s.own[i] === p);
  const countType = (s, p, type) => SQ.filter((q) => q.type === type && s.own[q.i] === p).length;
  const newsMult = (s, g) => (s.news && s.news.g && s.news.g.includes(g) ? s.news.m : 1);
  const NEWS_ROUNDS = 3; // a headline's rent change lasts until the next headline
  function nextNews(s) {
    if (!s.decks.news || !s.decks.news.length) s.decks.news = shuffle(s, NEWS.length);
    return s.decks.news.shift();
  }
  // The round before a headline, the kopitiam hears a rumour of it, so players can plan.
  function rumour(s, ev) {
    if (s.rumour != null || s.simple) return;
    s.rumour = nextNews(s);
    const n = NEWS[s.rumour];
    ev.push({ t: 'rumour', idx: s.rumour, head: n.head, text: n.text, jacket: !!n.jacket });
  }
  function drawNews(s, ev) {
    const idx = s.rumour != null ? s.rumour : nextNews(s);
    s.rumour = null;
    const n = NEWS[idx];
    s.news = n.g ? { idx, g: n.g, m: n.m, until: s.round + NEWS_ROUNDS } : null;
    ev.push({ t: 'news', idx, head: n.head, text: n.text, jacket: !!n.jacket, good: n.m ? n.m > 1 : n.cash > 0 });
    if (n.cash) {
      s.players.forEach((o, k) => {
        if (o.out || s.phase === 'over') return;
        if (n.cash > 0) addCash(s, k, n.cash, 'News', ev);
        else if (o.cash >= -n.cash) addCash(s, k, n.cash, 'News', ev);
        else { const left = o.cash; if (left > 0) addCash(s, k, -left, 'News', ev); }
      });
    }
  }
  // The deed, board and actual charge share one rent schedule. Indices are
  // base, set, one to four storeys, then tower. Keep old saves on Classic.
  function deedRent(s, i, tier) {
    const q = SQ[i], base = q.rents[tier];
    const rate = s.steady && tier >= 4 ? 0.65 : 1;
    return Math.round(base * rate * newsMult(s, q.group) / 10) * 10;
  }
  function landingRent(s, i, diceTotal, mult = 1) {
    let r = rentFor(s, i, diceTotal, mult);
    if (finalRound(s)) r = Math.round(r * HUAT_MULT / 10) * 10;
    const o = s.own[i], k = pw(s, o);
    if (k === 'durian') r = Math.round(r * 1.1 / 10) * 10;
    if (k === 'mrt' && SQ[i].type === 'mrt') r = Math.round(r * 1.3 / 10) * 10;
    return r;
  }
  const LEASE_PERCENT = [1, 2, 3, 4, 5, 6, 8];
  function lease(s, i) {
    const q = SQ[i], owner = s.own[i];
    if (!s.steady || q.type !== 'prop' || owner < 0 || s.mort[i] || s.players[owner].out) return 0;
    const tier = s.lvl[i] ? s.lvl[i] + 1 : Number(groupOwned(s, q.group, owner));
    return Math.round(q.price * LEASE_PERCENT[tier] / 1000) * 10;
  }
  // Built-up places pay their owner a little at every Payday, so building always pays off.
  const TENANT_PCT = 0.06;
  function tenants(s, p) {
    if (s.steady) return 0;
    return SQ.reduce((sum, q) => (q.type === 'prop' && s.own[q.i] === p && !s.mort[q.i] && s.lvl[q.i] > 0 ? sum + Math.round(q.rents[s.lvl[q.i] + 1] * TENANT_PCT / 10) * 10 : sum), 0);
  }
  function income(s, p) {
    return SQ.reduce((sum, q) => sum + (s.own[q.i] === p ? lease(s, q.i) : 0), 0);
  }
  function payLeases(s, ev) {
    s.players.forEach((pl, p) => {
      const amount = income(s, p);
      if (!amount) return;
      addCash(s, p, amount, 'Lease income', ev);
      pl.leases = (pl.leases || 0) + amount;
    });
  }
  function rentFor(s, i, diceTotal, mult = 1) {
    const q = SQ[i], o = s.own[i];
    if (o < 0 || s.mort[i]) return 0;
    if (q.type === 'prop') {
      const l = s.lvl[i];
      return deedRent(s, i, l ? l + 1 : Number(groupOwned(s, q.group, o)));
    }
    if (q.type === 'mrt') return MRT_RENT[countType(s, o, 'mrt')] * mult;
    if (q.type === 'util') return diceTotal * (mult > 1 ? 100 : countType(s, o, 'util') === 2 ? 100 : 40);
    return 0;
  }
  const mortValue = (i) => Math.round(SQ[i].price / 2);
  const unmortCost = (i) => Math.round(mortValue(i) * 1.1 / 10) * 10;
  function liquidValue(s, p) { // cash obtainable by selling everything
    let v = 0;
    SQ.forEach((q) => {
      if (s.own[q.i] !== p) return;
      if (q.type === 'prop') v += (s.lvl[q.i] * q.houseCost) / 2;
      if (!s.mort[q.i]) v += mortValue(q.i);
    });
    return v;
  }
  function netWorth(s, p) {
    let v = s.players[p].cash;
    SQ.forEach((q) => {
      if (s.own[q.i] !== p) return;
      v += s.mort[q.i] ? mortValue(q.i) : q.price;
      if (q.type === 'prop') v += s.lvl[q.i] * q.houseCost;
    });
    return v;
  }
  const alive = (s) => s.players.filter((p) => !p.out);

  // ---------- Building rules (even building) ----------
  function canBuild(s, i, p = s.turn) {
    const q = SQ[i];
    if (q.type !== 'prop' || s.own[i] !== p || s.lvl[i] >= 5) return false;
    if (!groupOwned(s, q.group, p)) return false;
    const g = GROUP_SQ[q.group];
    if (g.some((j) => s.mort[j])) return false;
    const min = Math.min(...g.map((j) => s.lvl[j]));
    if (s.lvl[i] > min) return false;
    return s.players[p].cash >= q.houseCost;
  }
  function canSell(s, i, p = s.turn) {
    const q = SQ[i];
    if (q.type !== 'prop' || s.own[i] !== p || s.lvl[i] <= 0) return false;
    const max = Math.max(...GROUP_SQ[q.group].map((j) => s.lvl[j]));
    return s.lvl[i] >= max;
  }
  function canMortgage(s, i, p = s.turn) {
    const q = SQ[i];
    if (!BUYABLE(q) || s.own[i] !== p || s.mort[i]) return false;
    if (q.type === 'prop' && GROUP_SQ[q.group].some((j) => s.lvl[j] > 0)) return false;
    return true;
  }
  const canUnmortgage = (s, i, p = s.turn) => s.own[i] === p && s.mort[i] && s.players[p].cash >= unmortCost(i);

  // ---------- Money ----------
  function addCash(s, p, d, reason, ev) {
    s.players[p].cash += d;
    ev.push({ t: 'cash', p, d, reason });
  }
  // Try to charge player p `amt`, paying `to` (player index or -1 bank).
  function charge(s, p, amt, to, reason, ev) {
    if (amt <= 0) return true;
    const pl = s.players[p];
    if (pl.cash >= amt) {
      addCash(s, p, -amt, reason, ev);
      if (to >= 0) addCash(s, to, amt, reason, ev);
      return true;
    }
    if (pl.cash + liquidValue(s, p) >= amt) {
      s.debt = { p, amt, to, reason };
      s.phase = 'debt';
      ev.push({ t: 'debt', p, amt, to });
      return false;
    }
    bankrupt(s, p, to, ev);
    return false;
  }
  function bankrupt(s, p, to, ev) {
    const pl = s.players[p];
    // sell all storeys to bank
    let houseCash = 0;
    SQ.forEach((q) => { if (s.own[q.i] === p && s.lvl[q.i]) { houseCash += (s.lvl[q.i] * q.houseCost) / 2; s.lvl[q.i] = 0; } });
    const total = pl.cash + houseCash;
    if (to >= 0) {
      s.players[to].cash += total;
      ev.push({ t: 'cash', p: to, d: total, reason: pl.name + ' went bankrupt' });
      s.players[to].free += pl.free;
    } else {
      // return held exemption cards to decks
    }
    SQ.forEach((q) => {
      if (s.own[q.i] !== p) return;
      if (to >= 0) s.own[q.i] = to; else { s.own[q.i] = -1; s.mort[q.i] = false; }
    });
    pl.cash = 0; pl.free = 0; pl.out = true; pl.jail = false;
    s.debt = null; s.pendingMove = 0;
    if (to >= 0) remember(s, 'broke', 4500, { p, to, i: pl.pos });
    ev.push({ t: 'bankrupt', p, to });
    ev.push({ t: 'banner', text: 'GG!', sub: say(pl.name, 'are', 'is') + ' bankrupt', kind: 'bad' });
    if (alive(s).length <= 1) finish(s, ev);
    else if (s.turn === p) { s.phase = 'end'; s.again = false; }
  }
  function finish(s, ev) {
    s.phase = 'over';
    s.hist = s.hist || [];
    s.hist.push(s.players.map((pl, p) => (pl.out ? 0 : netWorth(s, p))));
    let best = -1, bv = -Infinity;
    s.players.forEach((pl, i) => { if (!pl.out) { const v = netWorth(s, i); if (v > bv) { bv = v; best = i; } } });
    s.winner = best;
    ev.push({ t: 'over', winner: best });
  }

  // ---------- Movement ----------
  function moveTo(s, p, to, ev, opts = {}) {
    const pl = s.players[p];
    const from = pl.pos;
    const passed = !opts.back && !opts.direct && (to < from || (opts.steps && to === from)) ;
    pl.pos = to;
    ev.push({ t: 'move', p, from, to, back: !!opts.back, direct: !!opts.direct, steps: opts.steps });
    if (passed && !opts.noPay) {
      const jackpot = to === 0 && !opts.direct;
      const amt = jackpot ? PAYDAY * 2 : PAYDAY;
      addCash(s, p, amt, 'Payday', ev);
      const opened = s.luck && pl.luckOn === false;
      if (opened) pl.luckOn = true;
      const spun = s.luck && (pl.spins || 0) < SPIN_MAX;
      if (spun) pl.spins = (pl.spins || 0) + 1;
      if (opened) ev.push({ t: 'luckOpen', p });
      ev.push({ t: 'banner', text: jackpot ? 'Double Payday!' : 'Payday!', sub: (jackpot ? 'Landed right on it: +' + fmt(amt) : '+' + fmt(amt)) + (spun ? ' and a jackpot spin' : ''), kind: 'huat', payday: true, jackpot });
      if (pw(s, p) === 'boba') addCash(s, p, BOBA_BONUS, 'Full Hustle bonus', ev);
      const ten = tenants(s, p);
      if (ten > 0) { addCash(s, p, ten, 'Tenants', ev); stat(s, p).tenants = (stat(s, p).tenants || 0) + ten; ev.push({ t: 'tenants', p, amt: ten, text: 'Tenants pay ' + pl.name + ' ' + fmt(ten) + ' rent at Payday.' }); }
      if ((pl.sabs || []).length < SAB_MAX && (s.chaos || pw(s, p) === 'robo' || rng(s) < 0.5)) giveSab(s, p, ev); // Payday often comes with a sabotage card too
      giveItem(s, p, ev);
      pl.laps = (pl.laps || 0) + 1;
      if (pl.coeBonus > 0) { pl.coeBonus--; addCash(s, p, COE_BONUS, 'COE Payday bonus', ev); ev.push({ t: 'log', text: 'COE bonus: ' + pl.name + ' gets ' + fmt(COE_BONUS) + ' extra at Payday' + (pl.coeBonus ? ' (' + pl.coeBonus + ' more to come).' : '.') }); }
    }
  }
  function sendTekong(s, p, ev) {
    const pl = s.players[p];
    pl.pos = TEKONG; pl.jail = true; pl.jailTurns = 0; pl.doubles = 0;
    stat(s, p).tekong++;
    ev.push({ t: 'move', p, from: -1, to: TEKONG, direct: true });
    ev.push({ t: 'banner', text: 'Kena ICT!', sub: say(pl.name, 'report') + ' to Tekong', kind: 'bad' });
    s.again = false;
    s.phase = 'end';
  }

  function resolve(s, ev, mult = 1) {
    const p = s.turn, pl = cur(s), q = SQ[pl.pos];
    s.phase = 'end';
    if (BUYABLE(q)) {
      const o = s.own[q.i];
      if (o < 0) { s.phase = 'buy'; ev.push({ t: 'offer', p, i: q.i }); return; }
      if (o === p) return;
      if (s.mort[q.i]) { ev.push({ t: 'log', text: q.name + ' is mortgaged. No rent.', noRent: q.i }); return; }
      if (s.cb === s.round) { ev.push({ t: 'log', text: 'Circuit breaker: no rent this round. Phew!', noRent: q.i }); return; }
      if (s.players[o].rentOff >= s.round) { ev.push({ t: 'rentOff', p, to: o, i: q.i, text: possessive(s.players[o].name) + ' tenants complained to the MP. No rent here this round!' }); return; }
      const rentAll = rentDue(s, p, q.i, s.dice[0] + s.dice[1], mult);
      let rent = rentAll;
      if (pl.item === 'shield' && rentAll > 0) {
        pl.item = null;
        const saved = Math.min(rentAll, SHIELD_MAX);
        ev.push({ t: 'shield', p, to: o, i: q.i, amt: saved, part: saved < rentAll });
        rent = rentAll - saved;
        if (rent <= 0) return;
      }
      const pain = rentPain(s, p, rent);
      ev.push({ t: 'rent', p, to: o, i: q.i, amt: rent, final: finalRound(s), pain });
      stat(s, p).rentPaid += rent; stat(s, o).rentGot += rent;
      if (pain) remember(s, 'hit', rent * (pain > 1 ? 1.2 : 1), { p, to: o, i: q.i, amt: rent, lvl: s.lvl[q.i] });
      if (q.type === 'prop' && s.sold && s.sold[q.group] && s.sold[q.group].p === p && s.sold[q.group].to === o) s.sold[q.group].paid += rent;
      const ok = charge(s, p, rent, o, 'Rent for ' + q.name, ev);
      if (ok && rent >= 1500) ev.push({ t: 'banner', text: 'Kena!', sub: 'Paid ' + fmt(rent) + ' to ' + s.players[o].name, kind: 'bad', shake: true });
      return;
    }
    if (q.type === 'tax') {
      charge(s, p, q.amount, -1, q.name, ev);
      if (s.luck && !pl.out) { const d = feedPot(s, q.amount * POT_FEED); if (d) ev.push({ t: 'pot', d, pot: s.luck.pot, why: q.name }); }
      return;
    }
    if (q.type === 'gotekong') { sendTekong(s, p, ev); return; }
    if (q.type === 'ang' || q.type === 'kopi') { drawCard(s, q.type, ev); return; }
    if (q.type === 'hawker') {
      const prizes = shuffle(s, ANG_POOL.length).slice(0, 3).map((k) => ANG_POOL[k]);
      s.pick = { p, prizes };
      s.phase = 'pick';
      ev.push({ t: 'pickStart', p, prizes });
    }
  }
  // Player taps one of the three ang baos laid out at the hawker centre.
  function pickAng(s, k) {
    const ev = [];
    if (s.phase !== 'pick' || !s.pick) return ev;
    const { p, prizes } = s.pick;
    k = Math.max(0, Math.min(prizes.length - 1, k | 0));
    const amt = pw(s, p) === 'ang' ? Math.round(prizes[k] * 1.5 / 10) * 10 : prizes[k];
    ev.push({ t: 'angpick', p, k, prizes, amt, lucky: pw(s, p) === 'ang', best: amt === Math.max(...prizes) });
    addCash(s, p, amt, 'Hawker ang bao', ev);
    stat(s, p).ang += amt;
    s.pick = null;
    s.phase = 'end';
    return ev;
  }

  function drawCard(s, deck, ev) {
    const list = deck === 'ang' ? ANG : KOPI;
    let d = s.decks[deck];
    if (!d.length) { // reshuffle excluding held exemption cards
      const held = s.decks[deck + 'Out'];
      d = s.decks[deck] = freshDeck(s, deck).filter((x) => !held.includes(x));
    }
    const idx = d.shift();
    const c = list[idx];
    const p = s.turn, pl = cur(s);
    s.lastCard = { deck, idx };
    const [k, a, b] = c.act;
    if (k === 'lobang') {
      d.push(idx);
      const cost = pw(s, p) === 'kopi' ? a / 2 : a;
      if (pl.cash < cost) { ev.push({ t: 'card', deck, idx, text: c.text + ' But you don\'t have the cash, so you skip it.', p }); return; }
      s.gamble = { p, idx, cost, prize: b, chance: c.act[3], half: cost !== a };
      s.phase = 'gamble';
      ev.push({ t: 'gamble', p, idx, title: c.title, text: c.text, yes: c.yes, no: c.no });
      return;
    }
    ev.push({ t: 'card', deck, idx, text: c.text, p });
    if (k === 'sab') { d.push(idx); giveSab(s, p, ev); return; }
    if (k === 'free') { pl.free++; s.decks[deck + 'Out'].push(idx); ev.push({ t: 'log', text: say(pl.name, 'keep') + ' an exemption letter.' }); return; }
    d.push(idx); // back to bottom
    if (k === 'cash') {
      if (a > 0) { addCash(s, p, a, 'Card', ev); if (c.huat) ev.push({ t: 'banner', text: 'Huat Ah!', sub: '+' + fmt(a), kind: 'huat' }); }
      else charge(s, p, -a, -1, 'Card', ev);
      return;
    }
    if (k === 'each') {
      s.players.forEach((o, i) => {
        if (i === p || o.out || s.phase === 'over') return;
        const savedTurn = s.turn, savedPhase = s.phase;
        // others pay; if they can't, they liquidate automatically (bots and humans alike)
        if (o.cash < a) autoRaise(s, i, a, ev);
        if (s.players[i].cash >= a) { addCash(s, i, -a, 'Gift', ev); addCash(s, p, a, 'Gift', ev); }
        else bankrupt(s, i, p, ev);
        s.turn = savedTurn; if (s.phase !== 'over') s.phase = savedPhase;
      });
      return;
    }
    if (k === 'goto') { moveTo(s, p, a, ev, { steps: (a - pl.pos + N) % N || N }); resolve(s, ev); return; }
    if (k === 'back') { moveTo(s, p, (pl.pos - a + N) % N, ev, { back: true }); resolve(s, ev); return; }
    if (k === 'tekong') { sendTekong(s, p, ev); return; }
    if (k === 'nextmrt' || k === 'nextmrt1') {
      let t = pl.pos; do { t = (t + 1) % N; } while (SQ[t].type !== 'mrt');
      moveTo(s, p, t, ev, { steps: (t - pl.pos + N) % N });
      resolve(s, ev, k === 'nextmrt' ? 2 : 1);
      return;
    }
    if (k === 'repairs') {
      let tot = 0;
      SQ.forEach((q) => { if (s.own[q.i] === p && s.lvl[q.i]) tot += s.lvl[q.i] === 5 ? b : a * s.lvl[q.i]; });
      if (tot) charge(s, p, tot, -1, 'Cooling measures', ev); else ev.push({ t: 'log', text: 'No storeys, no cooling tax. Steady!' });
    }
  }

  // Player answers a lobang: true = put the money in.
  function gamble(s, yes) {
    const ev = [];
    if (s.phase !== 'gamble' || !s.gamble) return ev;
    const g = s.gamble, c = KOPI[g.idx], pl = s.players[g.p];
    s.gamble = null; s.phase = 'end';
    if (!yes || pl.cash < g.cost) { ev.push({ t: 'gambleResult', p: g.p, yes: false, text: say(pl.name, 'play') + ' safe.' }); return ev; }
    const won = rng(s) < g.chance;
    addCash(s, g.p, -g.cost, 'Lobang', ev);
    ev.push({ t: 'gambleResult', p: g.p, yes: true, won, cost: g.cost, prize: g.prize, text: won ? c.win : c.lose });
    if (won) { remember(s, 'lobang', (g.prize - g.cost) * 0.9, { p: g.p, amt: g.prize, cost: g.cost }); addCash(s, g.p, g.prize, 'Lobang', ev); stat(s, g.p).lobang = (stat(s, g.p).lobang || 0) + g.prize - g.cost; }
    else stat(s, g.p).lobang = (stat(s, g.p).lobang || 0) - g.cost;
    return ev;
  }
  // Rare events. Each returns false when it can't happen now, so another is tried.
  function wild(s, ev) {
    const alive = s.players.map((o, k) => k).filter((k) => !s.players[k].out);
    const pick = (a) => a[Math.floor(rng(s) * a.length)];
    const kinds = shuffle(s, 4);
    for (const k of kinds) {
      if (k === 0) { // en bloc: developer buys a plain home at double the price
        const opts = SQ.filter((q) => q.type === 'prop' && s.own[q.i] >= 0 && !s.players[s.own[q.i]].out && !s.lvl[q.i] && !s.mort[q.i] && !groupOwned(s, q.group, s.own[q.i]));
        if (!opts.length) continue;
        const q = pick(opts), o = s.own[q.i], pay = q.price * 2;
        s.own[q.i] = -1;
        ev.push({ t: 'wild', kind: 'enbloc', p: o, i: q.i, head: 'En bloc jackpot!', text: 'A developer buys ' + possessive(s.players[o].name) + ' ' + q.name + ' home for double the price: ' + fmt(pay) + '! It goes back on the market.' });
        addCash(s, o, pay, 'En bloc', ev);
        remember(s, 'enbloc', pay * 0.45, { p: o, i: q.i, amt: pay });
        return true;
      }
      if (k === 1) { // inheritance: furthest behind gets a free home
        const opts = SQ.filter((q) => q.type === 'prop' && s.own[q.i] < 0 && q.price <= 2600);
        if (!opts.length || alive.length < 2) continue;
        let lo = alive[0];
        alive.forEach((p) => { if (netWorth(s, p) < netWorth(s, lo)) lo = p; });
        const q = pick(opts);
        s.own[q.i] = lo;
        ev.push({ t: 'wild', kind: 'inherit', p: lo, i: q.i, head: 'Ah Gong\'s inheritance!', text: 'Ah Gong left ' + obj(s.players[lo].name) + ' a home in ' + q.name + ' in his will. Free!' });
        const g = SQ[q.i].group;
        if (groupOwned(s, g, lo)) ev.push({ t: 'set', p: lo, g });
        return true;
      }
      if (k === 2) { // circuit breaker: no landing rent this round
        s.cb = s.round;
        ev.push({ t: 'wild', kind: 'cb', head: 'Circuit breaker!', text: 'Everyone stays home. No one pays landing rent this whole round.' });
        return true;
      }
      // property bubble: everyone gets 10% of what their homes cost
      const pay = alive.map((p) => Math.round(SQ.reduce((v, q) => v + (s.own[q.i] === p && q.type === 'prop' ? q.price : 0), 0) / 100) * 10);
      if (!pay.some((x) => x > 0)) continue;
      ev.push({ t: 'wild', kind: 'bubble', head: 'Property bubble!', text: 'Prices go crazy. Every owner cashes in 10% of what their homes cost.' });
      alive.forEach((p, n) => { if (pay[n]) addCash(s, p, pay[n], 'Property bubble', ev); });
      return true;
    }
    return false;
  }

  // ---------- Actions ----------
  function roll(s, forced) {
    const ev = [];
    if (s.phase !== 'roll') return ev;
    const pl = cur(s);
    if (pl.stall && !pl.jail && !forced) {
      s.phase = 'stall';
      ev.push({ t: 'stallAsk', p: s.turn, grab: GRAB, wait: WAIT_PAY });
      return ev;
    }
    const d = forced || [1 + Math.floor(rng(s) * 6), 1 + Math.floor(rng(s) * 6)];
    s.dice = d;
    const dbl = d[0] === d[1];
    const risk = forced ? null : dangers(s); // no suspense when the roll was hand-picked
    ev.push({ t: 'dice', d, p: s.turn, risk });
    if (pl.jail) {
      pl.jailTurns++;
      if (dbl) {
        pl.jail = false; pl.jailTurns = 0;
        ev.push({ t: 'banner', text: 'Book out!', sub: 'Doubles! ' + say(pl.name, 'leave') + ' Tekong', kind: 'good' });
      } else if (pl.jailTurns >= 3) {
        ev.push({ t: 'log', text: pl.name + ' served 3 turns and paid ' + fmt(bailFor(s, s.turn)) + ' to book out.' });
        pl.jail = false; pl.jailTurns = 0;
        if (!charge(s, s.turn, bailFor(s, s.turn), -1, 'Book out of Tekong', ev)) { if (s.phase === 'debt') s.pendingMove = d[0] + d[1]; return ev; }
      } else {
        ev.push({ t: 'log', text: say(pl.name, 'stay') + ' in Tekong. No doubles.' });
        s.phase = 'end'; s.again = false;
        return ev;
      }
      s.again = false; // no extra roll after leaving on doubles
      doMove(s, d[0] + d[1], ev);
      return ev;
    }
    if (dbl) {
      pl.doubles++; stat(s, s.turn).doubles++;
      if (pl.doubles >= 3) { ev.push({ t: 'log', text: 'Three doubles in a row! Speeding.' }); sendTekong(s, s.turn, ev); return ev; }
      s.again = true;
    } else { s.again = false; pl.doubles = 0; }
    if (risk) dodge(s, risk, d[0] + d[1], ev);
    doMove(s, d[0] + d[1], ev);
    return ev;
  }
  // Rolled past the big rents: note the narrowest escape on the dice event for the "Heng ah!" show.
  function dodge(s, risk, sum, ev) {
    if (risk.at.some((x) => x.sum === sum)) { risk.hit = true; return; }
    const p = s.turn;
    const near = risk.at.slice().sort((a, b) => Math.abs(a.sum - sum) - Math.abs(b.sum - sum) || b.amt - a.amt)[0];
    const by = Math.abs(near.sum - sum);
    risk.miss = { i: near.i, amt: near.amt, by, to: s.own[near.i] };
    stat(s, p).dodged = (stat(s, p).dodged || 0) + 1;
    if (by <= 2) remember(s, 'dodge', near.amt * (by === 1 ? 0.65 : 0.4), { p, to: s.own[near.i], i: near.i, amt: near.amt, by });
  }
  // MRT breakdown: pay for a Grab and roll as normal, or wait (no move) and get compensation.
  function stallChoice(s, grab) {
    const ev = [];
    if (s.phase !== 'stall') return ev;
    const p = s.turn, pl = cur(s);
    if (grab && pl.cash < GRAB) return ev;
    pl.stall = false;
    if (grab) {
      addCash(s, p, -GRAB, 'Grab ride', ev);
      s.phase = 'roll';
      ev.push({ t: 'stall', p, grab: true, text: say(pl.name, 'book') + ' a Grab for ' + fmt(GRAB) + '. Surge pricing, but still moving!' });
      return ev.concat(roll(s));
    }
    s.again = false; pl.doubles = 0; s.boost = 0; s.phase = 'end';
    ev.push({ t: 'stall', p, text: say(pl.name, 'wait', 'waits') + ' for service recovery. No move this turn, but gets ' + fmt(WAIT_PAY) + ' delay compensation.' });
    addCash(s, p, WAIT_PAY, 'Train delay compensation', ev);
    return ev;
  }
  function doMove(s, steps, ev) {
    const pl = cur(s);
    if (s.boost) { steps += s.boost; ev.push({ t: 'log', text: say(pl.name, 'take') + ' a Grab shortcut: +' + s.boost + ' steps.' }); s.boost = 0; }
    moveTo(s, s.turn, (pl.pos + steps) % N, ev, { steps });
    resolve(s, ev);
  }
  function afterAction(s) { // after a buy decision / debt settled
    if (s.phase === 'over') return;
    if (s.pendingMove) { const m = s.pendingMove; s.pendingMove = 0; const ev = []; doMove(s, m, ev); return ev; }
    s.phase = 'end';
  }
  function buy(s) {
    const ev = [];
    if (s.phase !== 'buy') return ev;
    const p = s.turn, pl = cur(s), q = SQ[pl.pos], price = priceFor(s, p, q.i);
    if (pl.cash < price) return ev;
    addCash(s, p, -price, 'Bought ' + q.name, ev);
    s.own[q.i] = p;
    stat(s, p).bought++;
    ev.push({ t: 'bought', p, i: q.i });
    if (q.type === 'prop' && groupOwned(s, q.group, p)) ev.push({ t: 'set', p, g: q.group });
    if (q.type === 'mrt' && countType(s, p, 'mrt') === SQ.filter((x) => x.type === 'mrt').length) ev.push({ t: 'set', p, g: 'MRT' });
    s.phase = 'end';
    return ev;
  }
  function decline(s) {
    const ev = [];
    if (s.phase !== 'buy') return ev;
    s.phase = 'end';
    const i = cur(s).pos;
    if (s.auctions && BUYABLE(SQ[i]) && s.own[i] < 0) startAuction(s, i, ev);
    return ev;
  }
  // ---------- Auctions: when someone passes on a place, everyone bids ----------
  function startAuction(s, i, ev) {
    const n = s.players.length, order = [];
    for (let k = 1; k <= n; k++) { const j = (s.turn + k) % n; if (!s.players[j].out) order.push(j); }
    const cap = {};
    order.forEach((p) => { cap[p] = botAucMax(s, p, i) ; });
    s.auc = { i, bid: 0, lead: -1, in: order, at: 0, cap };
    s.phase = 'auction';
    ev.push({ t: 'auction', p: s.turn, i });
    skipBroke(s, ev);
  }
  // Drop anyone who can't afford the next bid, so the sheet never shows a useless turn.
  function skipBroke(s, ev) {
    const a = s.auc;
    while (a && a.in.length && !(a.in.length === 1 && a.in[0] === a.lead)) {
      const p = a.in[a.at];
      if (p === a.lead) { a.at = (a.at + 1) % a.in.length; continue; }
      if (s.players[p].cash >= a.bid + AUC_STEP) break;
      a.in.splice(a.at, 1); if (a.at >= a.in.length) a.at = 0;
      ev.push({ t: 'aucOut', p, i: a.i, broke: true });
    }
    if (a && (!a.in.length || (a.in.length === 1 && a.in[0] === a.lead))) endAuction(s, ev);
  }
  function aucBidder(s) { return s.phase === 'auction' && s.auc ? s.auc.in[s.auc.at] : -1; }
  // amount > 0 raises the bid by that much; 0 drops out.
  function aucBid(s, amount) {
    const ev = [];
    if (s.phase !== 'auction' || !s.auc) return ev;
    const a = s.auc, p = a.in[a.at], pl = s.players[p];
    const to = a.bid + (amount | 0);
    if (amount > 0 && pl.cash >= to && p !== a.lead) {
      a.bid = to; a.lead = p;
      ev.push({ t: 'bid', p, amt: to, i: a.i });
      a.at = (a.at + 1) % a.in.length;
    } else {
      a.in.splice(a.at, 1); if (a.at >= a.in.length) a.at = 0;
      ev.push({ t: 'aucOut', p, i: a.i });
    }
    skipBroke(s, ev);
    return ev;
  }
  function endAuction(s, ev) {
    const a = s.auc; s.auc = null; s.phase = 'end';
    if (a.lead < 0) { ev.push({ t: 'aucEnd', i: a.i, p: -1 }); return; }
    const p = a.lead, q = SQ[a.i];
    const pay = pw(s, p) === 'chope' ? Math.round(a.bid * 0.85 / 10) * 10 : a.bid;
    addCash(s, p, -pay, 'Auction: ' + q.name, ev);
    s.own[a.i] = p;
    stat(s, p).bought++;
    ev.push({ t: 'aucEnd', i: a.i, p, amt: pay, bid: a.bid });
    if (q.type === 'prop' && groupOwned(s, q.group, p)) ev.push({ t: 'set', p, g: q.group });
    if (q.type === 'mrt' && countType(s, p, 'mrt') === SQ.filter((x) => x.type === 'mrt').length) ev.push({ t: 'set', p, g: 'MRT' });
  }
  // The most a bot would pay at auction (with a little personal noise).
  function botAucMax(s, p, i) {
    const q = SQ[i], pl = s.players[p];
    let f = 0.7;
    if (q.type === 'prop') {
      const g = GROUP_SQ[q.group], mine = g.filter((j) => s.own[j] === p).length;
      const block = g.filter((j) => s.own[j] >= 0 && s.own[j] !== p).length === g.length - 1;
      if (mine === g.length - 1) f = 1.25; else if (block) f = 1.0; else if (mine) f = 0.9;
    } else if (q.type === 'mrt' && countType(s, p, 'mrt') >= 2) f = 1.0;
    f *= (s.botStyle === 'chill' ? 0.85 : 1) * (0.9 + rng(s) * 0.2) * (0.6 + 0.4 * timeLeft(s));
    const room = pl.cash - reserve(s, p) * 0.4;
    return Math.max(0, Math.floor(Math.min(q.price * f, room) / AUC_STEP) * AUC_STEP);
  }
  // Bots act for every bot in a row, so a whole bot-only auction takes one step.
  function botAuction(s) {
    let ev = [];
    for (let guard = 0; guard < 200 && s.phase === 'auction'; guard++) {
      const a = s.auc, p = a.in[a.at];
      if (guard > 0 && s.players[p].kind !== 'bot') break;
      const max = a.cap[p] || 0, gap = max - a.bid;
      ev = ev.concat(aucBid(s, gap >= AUC_STEP ? (gap >= 1000 && a.bid < q50(s, a.i) ? 500 : AUC_STEP) : 0));
    }
    return ev;
  }
  const q50 = (s, i) => SQ[i].price / 2;
  function jailPay(s) {
    const ev = [], pl = cur(s);
    const bail = bailFor(s, s.turn);
    if (!pl.jail || s.phase !== 'roll' || pl.cash < bail) return ev;
    addCash(s, s.turn, -bail, 'Book out of Tekong', ev);
    pl.jail = false; pl.jailTurns = 0;
    ev.push({ t: 'banner', text: 'Book out!', sub: pl.name + ' paid ' + fmt(bail), kind: 'good' });
    return ev;
  }
  function jailCard(s) {
    const ev = [], pl = cur(s);
    if (!pl.jail || s.phase !== 'roll' || pl.free <= 0) return ev;
    pl.free--;
    // return a held card to its deck
    const src = s.decks.angOut.length ? 'ang' : 'kopi';
    const idx = s.decks[src + 'Out'].shift();
    if (idx != null) s.decks[src].push(idx);
    pl.jail = false; pl.jailTurns = 0;
    ev.push({ t: 'banner', text: 'Exempted!', sub: say(pl.name, 'use') + ' the letter', kind: 'good' });
    return ev;
  }
  const firstAlive = (s) => s.players.findIndex((o) => !o.out);
  function endTurn(s) {
    const ev = [];
    if (s.phase !== 'end') return ev;
    if (s.again && !cur(s).out && !cur(s).jail) { s.phase = 'roll'; ev.push({ t: 'again', p: s.turn }); return ev; }
    cur(s).doubles = 0;
    s.again = false;
    s.boost = 0;
    let n = s.turn;
    do {
      n = (n + 1) % s.players.length;
      if (n === 0) {
        if (s.steady) payLeases(s, ev);
        s.round++;
      }
    } while (s.players[n].out);
    s.turn = n;
    s.turns++;
    s.phase = 'roll';
    if (s.maxRounds && s.round > s.maxRounds) { drawFour(s, ev, true); finish(s, ev); return ev; }
    if (n === firstAlive(s)) logWorth(s);
    if (n === firstAlive(s) && s.luck && s.round > 1 && (s.round - 1) % FOUR_EVERY === 0 && s.luck.drawn !== s.round) { s.luck.drawn = s.round; drawFour(s, ev); }
    if (s.news && s.round >= s.news.until) { s.news = null; ev.push({ t: 'newsEnd' }); }
    if (n === firstAlive(s) && finalRound(s) && !s.finalShown) { s.finalShown = true; ev.push({ t: 'finalRound', rounds: finalLen(s) }); lateSpins(s, ev); }
    const every = s.chaos ? 2 : 3;
    if (n === firstAlive(s) && s.round > 1 && s.round % every === 0 && s.lastNewsRound !== s.round) { s.lastNewsRound = s.round; drawNews(s, ev); }
    else if (n === firstAlive(s) && s.round % every === every - 1 && (!s.maxRounds || s.round < s.maxRounds)) rumour(s, ev);
    if (n === firstAlive(s) && s.round > 2 && !finalRound(s) && s.lastWild !== s.round && rng(s) < WILD_CHANCE * (s.chaos ? 3 : 1)) { s.lastWild = s.round; wild(s, ev); }
    ev.push({ t: 'turn', p: n });
    if (n === firstAlive(s) && s.coeOn !== false && !s.simple && s.round % COE_EVERY === 0 && !finalRound(s) && s.lastCoe !== s.round && s.phase === 'roll') { s.lastCoe = s.round; startCoe(s, ev); }
    return ev;
  }
  function build(s, i) {
    const ev = [];
    if (!canBuild(s, i)) return ev;
    const q = SQ[i];
    addCash(s, s.turn, -q.houseCost, 'Built on ' + q.name, ev);
    s.lvl[i]++;
    ev.push({ t: 'build', i, lvl: s.lvl[i] });
    return ev;
  }
  // Raise the lowest properties to the next even level, or buy nothing.
  function setPlan(s, group) {
    const ids = GROUP_SQ[group];
    if (!ids || s.phase === 'debt' || s.phase === 'over' || !groupOwned(s, group, s.turn)) return null;
    const level = Math.min(...ids.map(i => s.lvl[i]));
    if (level >= 5 || ids.some(i => s.mort[i])) return null;
    const targets = ids.filter(i => s.lvl[i] === level);
    const cost = targets.reduce((v, i) => v + SQ[i].houseCost, 0);
    return { targets, cost, level: level + 1, affordable: cur(s).cash >= cost };
  }
  function buildSet(s, group) {
    const plan = setPlan(s, group);
    if (!plan || !plan.affordable) return [];
    return plan.targets.flatMap(i => build(s, i));
  }
  function sell(s, i, p = s.turn) {
    const ev = [];
    if (!canSell(s, i, p)) return ev;
    s.lvl[i]--;
    addCash(s, p, SQ[i].houseCost / 2, 'Sold storey', ev);
    ev.push({ t: 'build', i, lvl: s.lvl[i], down: true });
    return ev;
  }
  function mortgage(s, i, p = s.turn) {
    const ev = [];
    if (!canMortgage(s, i, p)) return ev;
    s.mort[i] = true;
    addCash(s, p, mortValue(i), 'Mortgaged ' + SQ[i].name, ev);
    ev.push({ t: 'mort', i, on: true });
    return ev;
  }
  function unmortgage(s, i, p = s.turn) {
    const ev = [];
    if (!canUnmortgage(s, i, p)) return ev;
    addCash(s, p, -unmortCost(i), 'Redeemed ' + SQ[i].name, ev);
    s.mort[i] = false;
    ev.push({ t: 'mort', i, on: false });
    return ev;
  }
  function payDebt(s) {
    const ev = [];
    if (s.phase !== 'debt' || !s.debt) return ev;
    const { p, amt, to, reason } = s.debt;
    if (s.players[p].cash < amt) return ev;
    s.debt = null;
    addCash(s, p, -amt, reason, ev);
    if (to >= 0) addCash(s, to, amt, reason, ev);
    s.phase = 'end';
    const more = afterAction(s); if (more) ev.push(...more);
    return ev;
  }
  function giveUp(s) {
    const ev = [];
    if (s.phase !== 'debt' || !s.debt) return ev;
    bankrupt(s, s.debt.p, s.debt.to, ev);
    return ev;
  }
  // sell/mortgage cheapest-first until player has `need` cash
  function autoRaise(s, p, need, ev) {
    const mine = () => SQ.filter((q) => s.own[q.i] === p);
    let guard = 200;
    while (s.players[p].cash < need && guard-- > 0) {
      // 1. sell storeys from groups, highest level first
      const sellable = mine().filter((q) => canSell(s, q.i, p)).sort((a, b) => a.houseCost - b.houseCost);
      if (sellable.length) { ev.push(...sell(s, sellable[0].i, p)); continue; }
      // 2. mortgage: utilities, mrt, then props not in full sets, cheapest
      const m = mine().filter((q) => canMortgage(s, q.i, p)).sort((a, b) => score(a) - score(b));
      if (m.length) { ev.push(...mortgage(s, m[0].i, p)); continue; }
      break;
    }
    function score(q) { return (q.type === 'prop' && groupOwned(s, q.group, p) ? 10000 : 0) + q.price; }
    return s.players[p].cash >= need;
  }

  // ---------- Trading ----------
  // offer: {from, to, give:[sq], get:[sq], cashGive, cashGet}
  function tradeValid(s, o) {
    const A = s.players[o.from], B = s.players[o.to];
    if (!A || !B || A.out || B.out || o.from === o.to) return false;
    if (!o.give.length && !o.get.length && !o.cashGive && !o.cashGet) return false;
    if (!Number.isSafeInteger(o.cashGive) || !Number.isSafeInteger(o.cashGet)) return false;
    if (o.cashGive < 0 || o.cashGet < 0 || A.cash < o.cashGive || B.cash < o.cashGet) return false;
    const okSq = (i, p) => s.own[i] === p && (SQ[i].type !== 'prop' || GROUP_SQ[SQ[i].group].every((j) => s.lvl[j] === 0));
    return o.give.every((i) => okSq(i, o.from)) && o.get.every((i) => okSq(i, o.to));
  }
  function applyTrade(s, o) {
    const ev = [];
    if (!tradeValid(s, o)) return ev;
    o.give.forEach((i) => (s.own[i] = o.to));
    o.get.forEach((i) => (s.own[i] = o.from));
    if (o.cashGive) { addCash(s, o.from, -o.cashGive, 'Trade', ev); addCash(s, o.to, o.cashGive, 'Trade', ev); }
    if (o.cashGet) { addCash(s, o.to, -o.cashGet, 'Trade', ev); addCash(s, o.from, o.cashGet, 'Trade', ev); }
    ev.push({ t: 'trade', o });
    [[o.give, o.from, o.to, o.cashGet - o.cashGive], [o.get, o.to, o.from, o.cashGive - o.cashGet]].forEach(([sqs, p, to, cash]) => {
      sqs.filter((i) => SQ[i].type === 'prop' && groupOwned(s, SQ[i].group, to)).forEach((i) => {
        s.sold = s.sold || {};
        s.sold[SQ[i].group] = { p, to, i, cash: Math.max(0, cash), round: s.round, paid: 0 };
      });
    });
    [o.from, o.to].forEach((p) => {
      const g = new Set([...o.give, ...o.get].filter((i) => SQ[i].type === 'prop').map((i) => SQ[i].group));
      g.forEach((gr) => { if (groupOwned(s, gr, p) && [...o.give, ...o.get].some((i) => SQ[i].group === gr && s.own[i] === p)) ev.push({ t: 'set', p, g: gr }); });
      if ([...o.give, ...o.get].some((i) => SQ[i].type === 'mrt' && s.own[i] === p) && countType(s, p, 'mrt') === SQ.filter((x) => x.type === 'mrt').length) ev.push({ t: 'set', p, g: 'MRT' });
    });
    return ev;
  }
  // 1 = plenty of game left, falls towards 0 as the last round nears, so a set bought
  // late is not worth a big premium (there is no time to earn the rent back).
  function timeLeft(s) {
    if (!s.maxRounds) return 1;
    const left = s.maxRounds - s.round + 1;
    return Math.max(0, Math.min(1, (left - 1) / 12));
  }
  // how much player p values square i (for bots)
  function sqValue(s, p, i, gain) {
    const q = SQ[i];
    let v = s.mort[i] ? q.price * 0.55 : q.price;
    if (q.type === 'prop') {
      const g = GROUP_SQ[q.group];
      const mine = g.filter((j) => s.own[j] === p && j !== i).length;
      const others = g.filter((j) => s.own[j] >= 0 && s.own[j] !== p && j !== i);
      const f = timeLeft(s), setX = 1 + 1.6 * f;
      if (gain && mine === g.length - 1) v *= setX; // would complete my set
      else if (gain && mine > 0) v *= 1 + 0.3 * f;
      if (!gain && mine === g.length - 1) v *= setX; // losing it breaks my set
      if (others.length) v *= 0.9;
    }
    if (q.type === 'mrt') v *= 1 + 0.25 * countType(s, p, 'mrt');
    return v;
  }
  // does giving these squares complete a set for the receiver?
  function completesFor(s, sqs, p) {
    const groups = new Set(sqs.filter((i) => SQ[i].type === 'prop').map((i) => SQ[i].group));
    return [...groups].some((g) => GROUP_SQ[g].every((j) => s.own[j] === p || sqs.includes(j)));
  }
  // Bot `o.to` judges an offer. Returns {ok, why}
  function botJudge(s, o) {
    if (!tradeValid(s, o)) return { ok: false, why: 'That trade is not possible right now.' };
    const b = o.to;
    let gain = o.cashGive - o.cashGet;
    o.give.forEach((i) => (gain += sqValue(s, b, i, true)));
    o.get.forEach((i) => (gain -= sqValue(s, b, i, false)));
    // giving away a set-completing card to the human needs a premium
    if (o.get.length && completesFor(s, o.get, o.from)) gain -= Math.round(1500 * timeLeft(s));
    const short = (200 - gain) * (pw(s, o.from) === 'crab' ? 0.75 : 1);
    const ok = short <= 0;
    let why, ask = 0;
    if (ok) why = 'Ok lah, deal!';
    else {
      ask = Math.ceil(short / 50) * 50;
      const room = s.players[o.from].cash - o.cashGive + o.cashGet;
      if (ask <= Math.max(1500, SQ.reduce((v, q) => v + (o.get.includes(q.i) ? q.price : 0), 0)) && ask <= room) why = 'You think I yesterday born ah? Add ' + fmt(ask) + ' more and we got deal.';
      else if (gain > -800) why = 'Aiyo, a bit more can?';
      else why = 'Walao, you think I blur ah? No deal.';
    }
    return { ok, why, gain, ask };
  }
  // Counteroffer: after a bot names its price, the player offers less. Chill bots meet you more often.
  function haggle(s, o, ask, offer) {
    const bot = s.players[o.to];
    const crab = pw(s, o.from) === 'crab';
    const need = ask * (s.botStyle === 'chill' ? 0.5 : 0.7) * (crab ? 0.8 : 1);
    if (offer >= ask) return { ok: true, why: 'Shiok, deal!' };
    if (offer >= need && rng(s) < (s.botStyle === 'chill' ? 0.8 : 0.55) + (crab ? 0.2 : 0)) return { ok: true, why: 'Aiya, ok lah. Deal!' };
    const meet = Math.ceil((offer + ask) / 2 / 50) * 50;
    if (meet >= ask) return { ok: false, final: true, ask, why: 'Cannot lah. ' + fmt(ask) + ' is my last price.' };
    return { ok: false, final: true, ask: meet, why: 'Cannot lah. Meet in the middle: ' + fmt(meet) + ' more, final.' };
  }
  // Add extra money to the player's side of a deal: first ask for less, then pay more.
  function withExtra(o, x) {
    const n = Object.assign({}, o, { give: o.give.slice(), get: o.get.slice() });
    const cut = Math.min(n.cashGet, x);
    n.cashGet -= cut; n.cashGive += x - cut;
    return n;
  }
  // Bot proposes nothing (kept simple); human proposes to bots.

  // ---------- Bots ----------
  function reserve(s, p) {
    const base = s.botStyle === 'chill' ? 2500 : 1200;
    // keep more cash when lots of developed opponent props exist
    let danger = 0;
    SQ.forEach((q) => { if (s.own[q.i] >= 0 && s.own[q.i] !== p && !s.mort[q.i]) danger = Math.max(danger, rentFor(s, q.i, 7)); });
    return base + Math.min(danger * 0.5, 3000);
  }
  function botWantsBuy(s, p, i) {
    const q = SQ[i], c = s.players[p].cash, price = priceFor(s, p, i);
    if (c < price) return false;
    let keep = reserve(s, p) * 0.5;
    if (q.type === 'prop') {
      const g = GROUP_SQ[q.group];
      const mine = g.filter((j) => s.own[j] === p).length;
      const block = g.some((j) => s.own[j] >= 0 && s.own[j] !== p) && g.filter((j) => s.own[j] >= 0 && s.own[j] !== p).length === g.length - 1;
      if (mine === g.length - 1 || block) keep = 0; // completes or blocks a set
    }
    return c - price >= keep;
  }
  // One step of bot play. Returns events; call repeatedly while current player is bot.
  function botStep(s) {
    const p = s.turn, pl = cur(s);
    if (s.phase === 'over') return [];
    if (s.phase === 'coe') return botCoeBid(s);
    if (s.phase === 'stall') return stallChoice(s, pl.cash >= GRAB + reserve(s, p) * 0.5 && rng(s) < 0.75);
    if (s.phase === 'debt') {
      const ev = [];
      const d = s.debt;
      autoRaise(s, d.p, d.amt, ev);
      if (s.players[d.p].cash >= d.amt) ev.push(...payDebt(s)); else ev.push(...giveUp(s));
      return ev;
    }
    if (s.phase === 'roll') {
      if (pl.jail) {
        if (pl.free > 0) return jailCard(s);
        const early = SQ.filter((q) => BUYABLE(q) && s.own[q.i] < 0).length > 8;
        if (early && pl.cash > BAIL + reserve(s, p)) return jailPay(s);
      }
      if (s.tradeTurn !== s.turns) {
        s.tradeTurn = s.turns;
        const t = botPropose(s, p);
        if (t) return t;
      }
      // build before rolling
      const b = botBuildOnce(s, p);
      if (b.length) return b;
      const sb = botSab(s, p);
      if (sb.length) return sb;
      if (!pl.jail && (pl.item === 'taxman' || pl.item === 'shortcut')) return useItem(s);
      return roll(s);
    }
    if (s.phase === 'auction') return botAuction(s);
    if (s.phase === 'pick') return pickAng(s, Math.floor(rng(s) * 3));
    if (s.phase === 'choose') { const c = s.choice; return chooseRoll(s, destCost(s, p, c[1][0] + c[1][1]) < destCost(s, p, c[0][0] + c[0][1]) ? 1 : 0); }
    if (s.phase === 'big') return goBig(s, !s.big.pot && s.big.n < 2 && rng(s) < nerve(pl) * 0.8);
    if (s.phase === 'gamble') return gamble(s, !!s.gamble && pl.cash - s.gamble.cost >= reserve(s, p) * (s.botStyle === 'chill' ? 1 : 0.5));
    if (s.phase === 'buy') {
      const i = pl.pos;
      return botWantsBuy(s, p, i) ? buy(s) : decline(s);
    }
    if (s.phase === 'end') {
      const r = botRedeemOnce(s, p); if (r.length) return r;
      const b = botBuildOnce(s, p); if (b.length) return b;
      const lk = s.again ? [] : botLuck(s, p); if (lk.length) return lk;
      return endTurn(s);
    }
    return [];
  }
  // Bot looks for a deal that completes one of its sets. Bot targets accept or refuse at once;
  // a human target gets s.proposal set and the UI asks them.
  function botPropose(s, p) {
    const pl = s.players[p];
    const keep = reserve(s, p) * 0.6;
    s.tradeNo = s.tradeNo || {};
    for (const g of Object.keys(GROUP_SQ)) {
      const sqs = GROUP_SQ[g];
      if (sqs.some((j) => s.lvl[j] > 0)) continue;
      const missing = sqs.filter((j) => s.own[j] !== p);
      if (missing.length !== 1 || sqs.length < 2) continue;
      const i = missing[0], q = s.own[i];
      if (q < 0 || s.players[q].out) continue;
      const key = p + ':' + i;
      if (s.tradeNo[key] && s.round - s.tradeNo[key] < 6) continue;
      // try a swap that also completes a set for q
      let give = [];
      for (const g2 of Object.keys(GROUP_SQ)) {
        if (g2 === g) continue;
        const s2 = GROUP_SQ[g2];
        if (s2.some((j) => s.lvl[j] > 0)) continue;
        const miss2 = s2.filter((j) => s.own[j] !== q);
        if (miss2.length === 1 && s.own[miss2[0]] === p) { give = [miss2[0]]; break; }
      }
      const o = { from: p, to: q, give, get: [i], cashGive: 0, cashGet: 0, bot: true };
      const human = s.players[q].kind !== 'bot';
      if (human) {
        const cash = Math.ceil(Math.min(sqValue(s, p, i, true) * 1.1, SQ[i].price * (give.length ? 0.4 : 1.7)) / 50) * 50;
        if (pl.cash - cash < keep) { s.tradeNo[key] = s.round; continue; }
        o.cashGive = cash;
      }
      // find cash that makes q happy
      const j0 = human ? { ok: true } : botJudge(s, o);
      if (!j0.ok) {
        const need = Math.ceil((200 - j0.gain) / 50) * 50;
        const cap = sqValue(s, p, i, true) * (s.players[q].kind === 'bot' ? 1.4 : 1.2);
        if (need > cap || pl.cash - need < keep) { s.tradeNo[key] = s.round; continue; }
        o.cashGive = need;
      } else if (give.length && j0.gain > 1200) {
        // sweetener the other way not needed; keep simple
      }
      if (!tradeValid(s, o)) { s.tradeNo[key] = s.round; continue; }
      if (s.players[q].kind === 'bot') {
        const r = botJudge(s, o);
        s.tradeNo[key] = s.round;
        if (r.ok) return applyTrade(s, o);
        continue;
      }
      s.tradeNo[key] = s.round;
      s.proposal = o;
      s.phase = 'deal';
      return [{ t: 'proposal', o }];
    }
    return null;
  }
  // A human offers a deal to another human on a different phone (online play).
  function propose(s, o) {
    if (s.phase === 'deal' || !tradeValid(s, o) || s.players[o.to].kind === 'bot') return [];
    s.proposal = Object.assign({}, o, { back: s.phase });
    s.phase = 'deal';
    return [{ t: 'proposal', o: s.proposal }];
  }
  // A bot offered you a deal: ask it for more cash, once. It pays what the deal is worth to it,
  // meets you partway, or holds its price.
  const COUNTER_ASKS = [200, 500, 1000];
  function counterProposal(s, extra) {
    const o = s.proposal;
    if (s.phase !== 'deal' || !o || s.players[o.from].kind !== 'bot' || o.countered) return [];
    extra = Math.max(50, Math.round((+extra || 0) / 50) * 50);
    const b = o.from;
    // The most the bot will pay: a premium over what the place is worth to it (more for a chill bot).
    let top = o.cashGet;
    o.get.forEach((i) => (top += sqValue(s, b, i, true) * (s.botStyle === 'chill' ? 1.5 : 1.35)));
    o.give.forEach((i) => (top -= sqValue(s, b, i, false)));
    const room = Math.max(0, top - o.cashGive), cash = Math.max(0, s.players[b].cash - o.cashGive - reserve(s, b));
    const r50 = (x) => Math.floor(x / 50) * 50;
    let add = extra <= room * 0.6 && extra <= cash ? extra : r50(Math.min(room, cash, extra / 2));
    if (add < 50) add = 0;
    o.countered = true;
    const name = s.players[b].name;
    if (add >= extra) o.reply = 'Wah, you drive a hard bargain. Ok, ' + fmt(add) + ' more. Deal?';
    else if (add) o.reply = 'Cannot lah. Meet you partway: ' + fmt(add) + ' more, final.';
    else o.reply = 'Already my best price leh. Take it or leave it.';
    o.cashGive += add;
    return [{ t: 'counter', p: b, to: o.to, ask: extra, add, text: name + ': "' + o.reply + '"' }];
  }
  function answerProposal(s, yes) {
    const ev = [];
    if (s.phase !== 'deal' || !s.proposal) return ev;
    const o = s.proposal;
    s.proposal = null;
    s.phase = o.back || 'roll';
    if (yes) ev.push(...applyTrade(s, o));
    else ev.push({ t: 'log', text: s.players[o.to].name + ' said no to ' + s.players[o.from].name + '.' });
    return ev;
  }
  function botBuildOnce(s, p) {
    const pl = s.players[p];
    const keep = reserve(s, p);
    const opts = SQ.filter((q) => canBuild(s, q.i, p) && pl.cash - q.houseCost >= keep).sort((a, b) => s.lvl[a.i] - s.lvl[b.i] || b.price - a.price);
    return opts.length ? build(s, opts[0].i) : [];
  }
  function botRedeemOnce(s, p) {
    const pl = s.players[p];
    const keep = reserve(s, p) * 1.5;
    const opts = SQ.filter((q) => canUnmortgage(s, q.i, p) && pl.cash - unmortCost(q.i) >= keep).sort((a, b) => b.price - a.price);
    return opts.length ? unmortgage(s, opts[0].i, p) : [];
  }

  return {
    SQ, N, GROUPS, NEWS_ROUNDS, tenants, stallChoice, GRAB, WAIT_PAY, coeBid, coeBidder, COE_MAX, COE_STEP, COE_PRIZE, COE_BONUS, COE_EVERY, POWERS, pw, priceFor, bailFor, aucBid, aucBidder, AUC_STEP, timeLeft, gamble, wild, SABS, SAB_MAX, giveSab, useSab, canSab, rollTwo, chooseRoll, destCost, destOf, haggle, withExtra, GROUP_SQ, MRT_COLORS, ANG, KOPI, NEWS, TEKONG, HAWKER, GOTEKONG, ANG_POOL, pickAng, ITEMS, useItem, giveItem, behind, finalRound, PAYDAY, START_CASH, BAIL, LEVEL_NAMES, MRT_RENT,
    SPIN_BETS, SPIN_PAYS, KOPI_ODDS, REELS, BIG_MAX, BIG_LIMIT, SPIN_MAX, POT_START, POT_CAP, POT_FEED, potShare, kindness, canSpin, spin, goBig, FOUR_PRICE, FOUR_EVERY, FOUR_SEED, fourPool, fourOff, fourLeft, canFour, buyFour,
    dangers, rentDue, rentPain, bestMoments, completesFor, finalLen, lastRound, ODDS, HUAT_MULT, luckOpen,
    PICK_LAPS, SEAT_BONUS, SHIELD_MAX, newGame, propose, answerProposal, counterProposal, COUNTER_ASKS, roll, buy, decline, endTurn, build, sell, mortgage, unmortgage, jailPay, jailCard, payDebt, giveUp, autoRaise,
    applyTrade, tradeValid, botJudge, botStep, rentFor, canBuild, canSell, canMortgage, canUnmortgage, mortValue, unmortCost,
    setPlan, buildSet, landingRent, deedRent, income, lease, say, netWorth, liquidValue, groupOwned, fmt, BUYABLE, alive, finish,
  };
})();
if (typeof module !== 'undefined') module.exports = Huat;
