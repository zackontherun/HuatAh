/* Huat Ah! UI */
{
const H = Huat, $ = (q, el = document) => el.querySelector(q);
const SAVE = 'huat.save.v1', PREFS = 'huat.prefs.v1';
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const fmt = n => n === 0 ? '$0' : H.fmt(n);
const possessive = name => name === 'You' ? 'Your' : name + "'s";
const finalFactor = () => H.finalRound(S) ? H.HUAT_MULT : 1;
const r10 = (x) => Math.round(x / 10) * 10;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let S = null;               // engine state
let disp = { cash: [], pos: [] };
let busy = false, botTimer = 0;
let NET = null;             // online room: { host, me, code, ... }
let prefs = Object.assign({ sound: true, speed: 1, seats: null, len: 15, style: 'kiasu', tips: true, tut: 0, auctions: true, powers: true, chaos: false, watch: true, autoEnd: true }, store.get(PREFS) || {});
if (prefs.ballot == null) prefs.ballot = true;
let L = { cs: 42, cw: 42, ch: 42, land: true };
// Routine bot moves run faster so you spend your time deciding, not waiting.
// Anything that touches a person, plus news and big moments, keeps normal speed.
const BOT_X = 2.5;
let fastNow = false;
// Every pause in a show goes through nap(), so one tap can cut the rest of the show short.
const naps = new Set();
let runId = 0; // goes up when a game starts or ends, so a show left over from the last one stops itself
let rushing = false, theirs = false; // rushing: the player tapped to skip. theirs: the show is someone else's turn.
const nap = (ms) => new Promise((ok) => { const x = { end: () => { clearTimeout(x.t); naps.delete(x); ok(); } }; x.t = setTimeout(x.end, rushing ? Math.min(ms, 40) : ms); naps.add(x); });
const W = (ms) => nap(ms / (prefs.speed * (fastNow ? BOT_X : 1)));
// Text people need to read stays up at least `min` real ms, even at 4x.
const Wread = (ms, min) => nap(Math.max(ms / (prefs.speed * (fastNow ? BOT_X : 1)), min));
const SLOW_EV = new Set(['news', 'rumour', 'wild', 'gamble', 'gambleResult', 'set', 'finalRound', 'card', 'angpick', 'proposal', 'over', 'bankrupt', 'useItem', 'shield', 'auction', 'aucEnd', 'sab', 'sabGet', 'stall', 'choice', 'rentOff', 'fourDraw']);
function routine(e) {
  if (!S || isHuman(S.turn) || SLOW_EV.has(e.t) || e.t === 'move' || (e.t === 'dice' && e.risk)) return false;
  if (e.t === 'rent' || e.t === 'cash' || e.t === 'banner') return !(isHuman(e.to) || isHuman(e.p)) && !(lastRent && (isHuman(lastRent.to) || lastRent.pain > 1));
  return true;
}

// ---------------- Sound ----------------
// Portraits of the 3D characters (src/thumbs.js: Thumbs.face[token][mood]) replace the drawings when they are there.
const PMOOD = { smug: 'happy', shock: 'cry' }; // moods without a portrait of their own
const faceSrc = (token, mood = 'neutral') => { const f = typeof Thumbs !== 'undefined' && Thumbs && Thumbs.face && Thumbs.face[token], src = f && (f[mood] || f[PMOOD[mood]] || (mood === 'neutral' && f.happy)); return typeof src === 'string' && src.startsWith('data:image/') ? src : ''; };
const portrait = (token, mood) => { const src = faceSrc(token, mood); return src ? `<svg viewBox="0 0 100 100" aria-hidden="true" style="border-radius:50%"><image href="${src}" width="100" height="100" preserveAspectRatio="xMidYMid slice"/></svg>` : ''; };
const drawnToken = Art.token;
try { Art.token = (i, mood) => portrait(i, mood) || drawnToken(i); } catch (e) { /* drawings it is */ }
// A drawing that becomes an image itself (a canvas, the demo) must not carry a photo inside: some browsers leave it blank.
const withDrawings = (f) => { const now = Art.token; Art.token = drawnToken; try { return f(); } finally { Art.token = now; } };
const Snd = (() => {
  let ctx = null, out = null, wet = null;
  function setup() {
    // master chain: dry + short room reverb -> gentle compressor -> speakers
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    const master = ctx.createGain(); master.gain.value = 0.9;
    comp.connect(master).connect(ctx.destination);
    out = ctx.createGain(); out.connect(comp);
    const len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const rev = ctx.createConvolver(); rev.buffer = ir;
    wet = ctx.createGain(); wet.gain.value = 0.22; wet.connect(rev).connect(comp);
  }
  // iPad/iPhone Safari can leave the sound engine 'interrupted' or 'suspended' after the screen
  // locks, another app plays audio, or the tab sleeps. A resume() that hasn't worked a second
  // later means the engine is stuck, so the next tap builds a fresh one (inside that tap, which
  // iOS requires) instead of staying silent for the rest of the game.
  let tried = 0;
  function make() {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); setup(); tried = 0; }
    catch (e) { ctx = null; return false; }
    ctx.onstatechange = () => { if (ctx && ctx.state !== 'running' && !document.hidden) wake(); };
    return true;
  }
  function wake() { if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') { tried = tried || Date.now(); const c = ctx; c.resume().then(() => { if (c.state === 'running') tried = 0; }).catch(() => {}); } }
  function unlock() {
    if (ctx && (stale || ctx.state === 'closed' || (ctx.state !== 'running' && tried && Date.now() - tried > 1000))) {
      try { ctx.close(); } catch (e) { /* ignore */ }
      ctx = null; out = null; wet = null;
    }
    stale = false;
    if (!ctx && !make()) return;
    if (ctx.state !== 'running') wake(); else tried = 0;
    try { const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ }
  }
  ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((t) => addEventListener(t, unlock, { passive: true }));
  // iOS can bring the page back with the engine claiming to run while playing nothing, so a
  // trip away (app switch, lock, another tab) marks it stale and the first tap back builds a new one.
  let stale = false;
  const away = () => { stale = true; try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch (e) { /* ignore */ } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else wake(); });
  addEventListener('pagehide', away); document.addEventListener('freeze', away);
  addEventListener('pageshow', wake); addEventListener('focus', wake);
  const ok = () => prefs.sound && ctx && ctx.state === 'running' && out;
  const send = (node, rv = 1) => { node.connect(out); if (rv) { const g = ctx.createGain(); g.gain.value = rv; node.connect(g).connect(wet); } };
  // a soft "bell" voice: sine + a few quiet partials, quick attack, natural decay
  function bell(f, { at = 0, d = 0.5, v = 0.14, partials = [[2, 0.35], [3, 0.12], [4.2, 0.06]], type = 'sine', rv = 1, bend = 0 } = {}) {
    if (!ok()) return;
    const t = ctx.currentTime + at, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    send(g, rv);
    [[1, 1], ...partials].forEach(([m, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = m === 1 ? type : 'sine'; o.frequency.setValueAtTime(f * m, t);
      if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(30, (f + bend) * m), t + d);
      og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + d + 0.05);
    });
  }
  // filtered noise burst: clacks, shakers, swooshes
  function hiss({ at = 0, d = 0.06, v = 0.2, f = 2500, q = 1.2, type = 'bandpass', sweep = 0, rv = 0.4 } = {}) {
    if (!ok()) return;
    const n = Math.max(1, Math.floor(ctx.sampleRate * d)), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
    fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(Math.max(60, f + sweep), t + d);
    g.gain.value = v; src.buffer = b; src.connect(fl).connect(g); send(g, rv); src.start(t);
  }
  // low thump for impacts
  function thump(f = 120, { at = 0, d = 0.18, v = 0.35 } = {}) {
    if (!ok()) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); send(g, 0.15); o.start(t); o.stop(t + d + 0.05);
  }
  // one hard plastic-on-wood impact: tiny noise burst ringing a few inharmonic high-Q modes, plus a woody knock
  let clickBuf = null;
  function clack(at = 0, v = 0.5, bright = 1) {
    if (!ok()) return;
    if (!clickBuf) { const n = Math.floor(ctx.sampleRate * 0.004); clickBuf = ctx.createBuffer(1, n, ctx.sampleRate); const a = clickBuf.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.5); }
    const t = ctx.currentTime + at, j = () => 0.9 + Math.random() * 0.2;
    const bus = ctx.createGain(); bus.gain.value = v; send(bus, 0.12);
    const modes = [[2350, 0.9, 22], [3650, 0.7, 26], [5100, 0.5, 30], [7400, 0.35, 34]];
    modes.forEach(([f, a, q]) => {
      const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = clickBuf; bp.type = 'bandpass'; bp.frequency.value = f * j() * bright; bp.Q.value = q; g.gain.value = a * 3;
      src.connect(bp).connect(g).connect(bus); src.start(t);
    });
    const raw = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), rg = ctx.createGain();
    raw.buffer = clickBuf; hp.type = 'highpass'; hp.frequency.value = 1500; rg.gain.value = 0.6; raw.connect(hp).connect(rg).connect(bus); raw.start(t);
    // table knock
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.setValueAtTime(320 * j(), t); o.frequency.exponentialRampToValueAtTime(140, t + 0.05);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.35, t + 0.002); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og).connect(bus); o.start(t); o.stop(t + 0.08);
  }
  // a coin put down on a kopitiam table: a warm wooden knock, then a small brass ring that falls away
  const coinRing = (at = 0, v = 0.09) => {
    const p = 0.95 + Math.random() * 0.1; thump(230 * p, { at, d: 0.055, v: v * 2.6 }); hiss({ at, d: 0.016, v: v * 1.3, f: 1150 * p, q: 3.5, rv: 0.15 });
    bell(1390 * p, { at: at + 0.012, d: 0.26, v: v * 0.62, partials: [[2.74, 0.34], [5.38, 0.13]], bend: -110, rv: 0.5 }); bell(1010 * p, { at: at + 0.085, d: 0.42, v: v * 0.5, partials: [[2.74, 0.22]], bend: -60, rv: 0.6 });
  };
  return {
    // dice tumbling on a wooden table: uneven clacks that slow down, then a settle knock
    // real dice: shaken in the hand (dice knock each other), thrown, then each die bounces with shrinking gaps and rolls to a stop
    dice() {
      let t = 0;
      for (let i = 0; i < 7; i++) { t += 0.028 + Math.random() * 0.03; clack(t, 0.12 + Math.random() * 0.08, 1.15); }
      const land = t + 0.14;
      for (let d = 0; d < 2; d++) {
        let at = land + d * (0.03 + Math.random() * 0.03), gap = 0.11 + Math.random() * 0.03, v = 0.6;
        for (let b = 0; b < 7 && gap > 0.012; b++) { clack(at, v, 1 - b * 0.03); at += gap; gap *= 0.62 + Math.random() * 0.08; v *= 0.62; }
        for (let r = 0; r < 4; r++) { clack(at + r * 0.018, 0.05 * (1 - r / 4), 0.85); }
      }
    },
    // jackpot machine: lever, reel ticks, reel stop, and the big win
    lever() { hiss({ d: 0.18, v: 0.2, f: 500, sweep: 1400, q: 1.5 }); thump(110, { at: 0.14, d: 0.12, v: 0.35 }); clack(0.16, 0.4, 0.8); },
    reel() { bell(1250 + Math.random() * 200, { d: 0.035, v: 0.03, partials: [], rv: 0 }); },
    reelStop(j = 0) { thump(150 + j * 25, { d: 0.1, v: 0.35 }); clack(0, 0.45, 0.9 + j * 0.1); },
    jackpot() { for (let i = 0; i < 14; i++) bell([784, 988, 1175, 1568][i % 4], { at: i * 0.09, d: 0.3, v: 0.11, type: 'triangle', rv: 0.7 }); for (let i = 0; i < 12; i++) coinRing(0.3 + i * 0.12, 0.08); thump(60, { d: 0.8, v: 0.5 }); bell(1568, { at: 1.3, d: 1.6, v: 0.14, rv: 1 }); },
    // soft wooden tick for each step
    step(p = 1) { bell(880 * p, { d: 0.09, v: 0.07, partials: [[2.4, 0.2]], rv: 0.2 }); hiss({ d: 0.02, v: 0.06, f: 3500, q: 3, rv: 0 }); },
    // danger roll: a heartbeat, the hit, and the breath of relief
    heart(v = 0.42) { thump(62, { d: 0.16, v }); thump(52, { at: 0.17, d: 0.2, v: v * 0.75 }); },
    slam() { thump(48, { d: 0.7, v: 0.6 }); thump(95, { d: 0.25, v: 0.4 }); hiss({ d: 0.5, v: 0.3, f: 900, sweep: -700, q: 0.6, type: 'lowpass', rv: 0.8 }); },
    heng() { hiss({ d: 0.45, v: 0.12, f: 2600, sweep: -2000, q: 0.7, rv: 0.5 }); [523, 659, 784, 1046].forEach((f, i) => bell(f, { at: 0.12 + i * 0.07, d: 0.5, v: 0.1, type: 'triangle', rv: 0.8 })); },
    // a tower going up: rising knocks, then a bright chord
    tower() { for (let i = 0; i < 6; i++) { thump(150 + i * 35, { at: i * 0.09, d: 0.08, v: 0.22 }); hiss({ at: i * 0.09, d: 0.03, v: 0.12, f: 1800 + i * 300, q: 2 }); } [784, 988, 1175, 1568].forEach((f, i) => bell(f, { at: 0.56 + i * 0.04, d: 0.9, v: 0.09, rv: 0.9 })); },
    firework() { hiss({ d: 0.35, v: 0.06, f: 700, sweep: 2600, q: 3, rv: 0.3 }); hiss({ at: 0.36, d: 0.7, v: 0.22, f: 2400, sweep: -1900, q: 0.5, rv: 0.9 }); thump(80, { at: 0.36, d: 0.25, v: 0.25 }); },
    coin() { coinRing(0); },
    // a few coins falling: payday / rent received
    coins() { for (let i = 0; i < 5; i++) coinRing(i * 0.06 + Math.random() * 0.03, 0.07); },
    // paying out: soft descending "womp" with a muted coin
    pay() { bell(392, { d: 0.35, v: 0.12, type: 'triangle', bend: -120, partials: [[2, 0.2]], rv: 0.3 }); bell(294, { at: 0.12, d: 0.4, v: 0.1, type: 'triangle', bend: -80, partials: [[2, 0.2]], rv: 0.3 }); },
    // huat fanfare: bright major arpeggio with gong + coin shower
    huat() { thump(70, { d: 0.6, v: 0.3 }); bell(196, { d: 1.6, v: 0.12, partials: [[2.01, 0.5], [2.98, 0.3], [4.1, 0.2], [5.3, 0.1]], rv: 1 }); [523, 659, 784, 1046, 1318].forEach((f, i) => bell(f, { at: 0.08 + i * 0.08, d: 0.6, v: 0.11, type: 'triangle', rv: 0.8 })); bell(1568, { at: 0.5, d: 1.1, v: 0.09, rv: 1 }); for (let i = 0; i < 8; i++) coinRing(0.35 + i * 0.07, 0.05); },
    // sad trombone
    bad() { [[311, 0], [294, 0.28], [277, 0.56]].forEach(([f, at]) => bell(f, { at, d: 0.32, v: 0.1, type: 'triangle', partials: [[2, 0.3], [3, 0.1]], rv: 0.4 })); bell(262, { at: 0.84, d: 0.9, v: 0.11, type: 'triangle', bend: -20, partials: [[2, 0.3], [3, 0.1]], rv: 0.5 }); },
    good() { [659, 880, 1046].forEach((f, i) => bell(f, { at: i * 0.07, d: 0.45, v: 0.1, rv: 0.7 })); },
    // buying: cash register "cha-ching"
    stamp() { thump(140, { d: 0.12, v: 0.3 }); hiss({ at: 0.02, d: 0.05, v: 0.25, f: 4000, q: 2, rv: 0.2 }); bell(2093, { at: 0.08, d: 0.5, v: 0.1, partials: [[1.5, 0.3], [2.5, 0.1]], rv: 0.7 }); bell(2637, { at: 0.16, d: 0.8, v: 0.11, partials: [[1.5, 0.3]], rv: 0.8 }); },
    // building: two hammer knocks and a sparkle
    build() { thump(300, { d: 0.07, v: 0.2 }); hiss({ d: 0.03, v: 0.15, f: 2000, q: 2 }); thump(300, { at: 0.12, d: 0.07, v: 0.2 }); hiss({ at: 0.12, d: 0.03, v: 0.15, f: 2000, q: 2 }); [1046, 1318, 1568].forEach((f, i) => bell(f, { at: 0.24 + i * 0.05, d: 0.35, v: 0.06, rv: 0.8 })); },
    // card flip: paper swoosh + chime
    card() { hiss({ d: 0.16, v: 0.16, f: 900, sweep: 3000, q: 0.8, rv: 0.3 }); bell(1175, { at: 0.12, d: 0.4, v: 0.08, rv: 0.6 }); },
    // breaking news: gong
    news() { thump(60, { d: 0.5, v: 0.25 }); bell(147, { d: 2.2, v: 0.16, partials: [[2.02, 0.6], [2.97, 0.4], [4.07, 0.25], [5.4, 0.15], [6.8, 0.08]], rv: 1 }); },
    // bot chatter blip
    talk() { [0, 0.07, 0.13].forEach((at, i) => bell(520 + Math.random() * 260, { at, d: 0.06, v: 0.05, type: 'triangle', partials: [], rv: 0.1, bend: i === 2 ? 120 : 0 })); },
    // drumroll building up, then a cymbal crash
    drumroll(len = 1.6) { let t = 0, n = 0; while (t < len) { const g = 0.05 + (t / len) * 0.25; hiss({ at: t, d: 0.03, v: g, f: 1200, q: 0.9, rv: 0.2 }); thump(110, { at: t, d: 0.04, v: g * 0.6 }); t += Math.max(0.028, 0.07 - t * 0.03); n++; } hiss({ at: len + 0.05, d: 1.2, v: 0.35, f: 6000, q: 0.5, type: 'highpass', rv: 0.9 }); thump(80, { at: len + 0.05, d: 0.4, v: 0.4 }); },
    reveal() { bell(784, { d: 0.25, v: 0.08, type: 'triangle', rv: 0.5 }); },
    // the uwu bird, as measured from real ones (KoelCall in art.js). Call 1 to 7 of a series: each a little higher and louder.
    koel(level = 1) {
      if (!ok()) return; const n = Math.max(1, Math.min(7, Math.round(level)));
      try { const d = KoelCall.data(ctx.sampleRate, n), b = ctx.createBuffer(1, d.length, ctx.sampleRate), q = ctx.createBufferSource(), g = ctx.createGain(); b.getChannelData(0).set(d); q.buffer = b; g.gain.value = 0.07 + n * 0.028; q.connect(g); send(g, 0.55); q.start(ctx.currentTime + 0.01); } catch (e) { /* no sound, no bird */ }
    },
    audio: () => (ok() ? { ctx, out } : null), // mini games play through the same speaker chain
    click() { bell(1400, { d: 0.05, v: 0.05, partials: [], rv: 0 }); },
  };
})();

// ---------------- Particles ----------------
const FX = (() => {
  const cv = $('#fx'); let cx = null;
  try { cx = cv.getContext('2d'); } catch (e) { cx = null; }
  if (!cx) return { burst() {}, fireworks() {} };
  let parts = [], raf = 0;
  function size() { const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  const show = (on) => { cv.style.visibility = on ? 'visible' : 'hidden'; }; show(false); // an empty layer over the city still costs every frame
  addEventListener('resize', size); size();
  function burst(x, y, n = 40, kind = 'coin') {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (G3 && kind === 'coin') { if (!modal.classList.contains('show')) { const k = actorNow(); if (k >= 0) c3('pay', null, k, Math.min(40, n / 2)); return; } kind = 'confetti'; }
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 7;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 4 + Math.random() * 5, life: 60 + Math.random() * 40, rot: Math.random() * 6, kind, c: kind === 'confetti' ? ['#ffcc33', '#e23b3b', '#4fb3d9', '#9cf07a', '#fff'][i % 5] : null });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    show(true); cx.clearRect(0, 0, innerWidth, innerHeight); const spot = G3 ? c3('faceSpot') : null;
    parts = parts.filter((p) => p.life-- > 0);
    parts.forEach((p) => {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.rot += 0.2;
      if (spot && Math.hypot(p.x - spot.x, p.y - spot.y) < spot.r + p.r) return;
      cx.save(); cx.translate(p.x, p.y); cx.globalAlpha = Math.min(1, p.life / 30);
      if (p.kind === 'coin') {
        const w = Math.abs(Math.cos(p.rot)) * p.r + 1;
        cx.fillStyle = '#ffcc33'; cx.strokeStyle = '#a86f00'; cx.lineWidth = 1.5;
        cx.beginPath(); cx.ellipse(0, 0, w, p.r, 0, 0, 7); cx.fill(); cx.stroke();
      } else if (p.kind === 'spark') { cx.fillStyle = p.c; cx.beginPath(); cx.arc(0, 0, Math.max(0.6, p.life / 22), 0, 7); cx.fill(); p.vy -= 0.24; p.vx *= 0.97; }
      else { cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); }
      cx.restore();
    });
    raf = parts.length ? requestAnimationFrame(tick) : (cx.clearRect(0, 0, innerWidth, innerHeight), show(false), 0);
  }
  // fireworks over the city: n rockets, one after another
  function fireworks(n = 5, box = { x: 0, y: 0, w: innerWidth, h: innerHeight }) {
    if (calm()) return;
    if (G3 && !modal.classList.contains('show')) { FX3(n); return; }
    for (let k = 0; k < n; k++) setTimeout(() => {
      const x = box.x + box.w * (0.12 + Math.random() * 0.76), y = box.y + box.h * (0.12 + Math.random() * 0.4), c = ['#ffd24a', '#ff6b6b', '#7ee0ff', '#b9ff8a', '#ff9df0'][k % 5];
      Snd.firework();
      setTimeout(() => {
        for (let i = 0; i < 46; i++) { const a = i / 46 * Math.PI * 2, v = 3.2 + (i % 3) * 1.5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, r: 5, life: 44 + Math.random() * 26, rot: a, kind: 'spark', c }); }
        if (!raf) raf = requestAnimationFrame(tick);
      }, 360);
    }, k * 380 / Math.min(prefs.speed, 4));
  }
  return { burst, fireworks };
})();
// Fireworks belong in the city's sky when there is one.
const FX3 = (n) => { for (let k = 0; k < n; k++) setTimeout(() => Snd.firework(), k * 230); c3('fireworks', n); };
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// A short buzz on phones that can. Never needed to follow the game.
const buzz = (p) => { try { if (prefs.sound && navigator.vibrate && !calm()) navigator.vibrate(p); } catch (e) { /* ignore */ } };

// ---------------- The 3D city ----------------
// G3 is true while the 3D city draws the board. Every call goes through c3(), so a function the scene does not
// have, or one that breaks, is skipped and the game plays on. If 3D can't run at all, the flat board takes over.
let G3 = false, state3 = 'off', load3P = null; // state3: off, loading, ready
let photo = null;                              // photo mode: { back } while the controls are hidden
const gl = $('#gl'), bodyC = document.body.classList;
const can3 = () => !!(gl && window.WebGL2RenderingContext && prefs.flat !== true && !/[?&]flat=1/.test(location.search));
const oops3 = new Set();
function c3(name, ...a) {
  const C = G3 && window.City; if (!C || typeof C[name] !== 'function') return undefined;
  try { return C[name](...a); } catch (e) { if (!oops3.has(name)) { oops3.add(name); console.warn('City.' + name + ': ' + (e && e.message)); } return undefined; }
}
const spd3 = () => (rushing ? 12 : Math.min(12, prefs.speed * (fastNow ? BOT_X : 1)));
// Wait for something in the city to finish, but never much longer than `ms` of game time: a lost promise must not stop the game.
const hold3 = (p, ms) => (p && p.then ? Promise.race([p.catch(() => {}), nap(ms / spd3() * 1.3 + 420)]) : Promise.resolve());
let rate3 = 0;
function pace3() { const s = spd3(); if (G3 && s !== rate3) { rate3 = s; c3('setSpeed', s); } }
let view3 = 'orbit', free3 = false; // free3: the player asked to look around, so leave the camera alone
function look3(mode, o = {}) {
  view3 = mode; if (mode === 'over' && G3) { clearTimeout(insT); measure3(); o = Object.assign({}, insWas, o); } // the whole island, framed in what the HUD leaves free
  c3('look', mode, o);
}
// Where the camera belongs when nothing special is going on.
function rest3() {
  if (!G3 || !S || S.phase === 'over' || photo || overlay3()) return;
  const k = S.turn; look3(isHuman(k) || view3 === 'orbit' ? 'follow' : 'wide', { k });
}
// Storeys the current events are still going to show, so the city grows one step at a time.
let PEND3 = null;
const lvl3 = (i) => { const p = PEND3 && PEND3.get(i); return p && p.length ? p[0].lvl + (p[0].down ? 1 : -1) : S.lvl[i]; };
function info3(i) {
  const q = H.SQ[i], o = S.own[i];
  const trend = S.news && q.type === 'prop' && S.news.g.includes(q.group) ? (S.news.m > 1 ? 1 : -1) : 0;
  if (o < 0) return { color: null, token: null, lvl: 0, foot: H.BUYABLE(q) ? fmt(q.price) : '', mort: false, boss: false, trend };
  const boss = (q.type === 'prop' && H.groupOwned(S, q.group, o)) || (q.type === 'mrt' && H.SQ.every((x) => x.type !== 'mrt' || S.own[x.i] === o));
  const bn = S.born || (S.born = {}); if (!bn[i] || bn[i][0] !== o) bn[i] = [o, S.round]; const stage = Math.max(0, Math.min(3, S.round - bn[i][1]));
  return { color: S.players[o].color, token: S.players[o].token, lvl: lvl3(i), stage, foot: S.mort[i] ? 'No rent' : fmt(H.landingRent(S, i, 7)), mort: !!S.mort[i], boss, trend };
}
let T3 = [], at3 = [];
// Sends every square to the city. New homes and new storeys drop in, unless `still`.
function tile3(i) { if (!G3) { return null; } const x = info3(i); T3[i] = x; return c3('setTile', i, x, true); }
function cells3(still) {
  if (!G3 || !S) return null;
  const go = [];
  H.SQ.forEach((q, i) => {
    const x = info3(i), was = T3[i], up = !still && was && x.color && (was.color !== x.color || was.lvl < x.lvl), nicer = !still && was && was.color === x.color && was.stage < x.stage;
    T3[i] = x; const p = c3('setTile', i, x, !!(up || nicer)); if (up && p && p.then) go.push(p);
  });
  return go.length ? Promise.all(go) : null;
}
let skyWas = '';
function sky3(now) { const k = skyNow(); if (k === skyWas && !now) return; skyWas = k; c3('setSky', k, !!now); }
function put3() {
  S.players.forEach((p, k) => { if (p.out) { out3(k); return; } if (at3[k] !== disp.pos[k]) { at3[k] = disp.pos[k]; c3('place', k, disp.pos[k]); } });
  c3('seat');
}
function out3(k) {
  if (at3[k] === -1) return; at3[k] = -1;
  if (window.City && City.setOut) c3('setOut', k, true); else if (window.City && City.pieces && City.pieces[k]) City.pieces[k].out = true;
  c3('seat');
}
// The whole game as it stands now, drawn at once: new game, saved game, or 3D arriving mid-game.
function enter3() {
  if (!G3 || !S) return;
  T3 = []; at3 = []; PEND3 = null; photo = null; bodyC.remove('photo');
  const w = worn(), first = S.players.findIndex((p, k) => isHuman(k)); if (!NET && first >= 0) S.players[first].outfit = w.outfit;
  c3('showcase', null); c3('setTheme', w.theme);
  c3('setPlayers', S.players.map((p) => ({ token: p.token, color: p.color, out: p.out, outfit: p.outfit || 'none' })));
  put3(); cells3(true); sky3(true); c3('hideDice'); c3('danger', null); c3('reach', null); c3('spotlight', null); c3('highlight', -1);
  rate3 = 0; pace3();
}
// Tell the city which part of the screen the controls cover, so the action stays in the open part.
let insT = 0, insWas = null;
function insets3() { if (!G3) return; clearTimeout(insT); insT = setTimeout(measure3, 40); }
function measure3() {
  if (!G3) return;
  const W0 = innerWidth, H0 = innerHeight, r = (q) => { const el = $(q); return el ? el.getBoundingClientRect() : null; }, side = W0 > H0 && H0 <= 520;
  let top = 0, bottom = 0, left = 0, right = 0;
  if (!photo && !modal.classList.contains('peek')) {
    if (bodyC.contains('home')) {
      const a = r('.logo'), b = r('.homeb');
      const cu = $('.cust'); if (cu) { if (side) right = cu.offsetWidth; else bottom = H0 - cu.offsetTop; }
      if (a && b && !modal.classList.contains('show')) { if (side) { left = a.right * 0.5; right = W0 - b.left; } else { top = a.bottom * 0.9; bottom = H0 - b.top; } }
    } else if (!bodyC.contains('ended')) { const a = r('#hudT'), b = r('#hudL'); if (a) top = a.bottom; if (b && b.height) bottom = H0 - b.top; const wr = r('#who.show'); if (side && wr) { left = wr.right; bottom = 70; } }
    const rv = bodyC.contains('show1') && $('.rvB'); if (rv) { const a = $('.rvT').getBoundingClientRect(); if (side) right = W0 - rv.getBoundingClientRect().left; else { top = a.bottom; bottom = H0 - rv.getBoundingClientRect().top; } }
    const box = !rv && modal.classList.contains('show') && modal.firstElementChild;
    if (box) { if (side) { right = Math.max(right, box.offsetWidth); bottom = 0; } else bottom = Math.max(bottom, H0 - box.offsetTop); }
  }
  if (W0 >= 900 && !side && bottom > H0 * 0.6) bottom = H0 * 0.25; // wide screens show the city on both sides of a tall sheet
  if (!side) bottom = Math.min(bottom, H0 - top - H0 * 0.34); // a tall sheet still leaves the camera something to aim at
  const o = { top: Math.round(top), bottom: Math.round(Math.max(0, bottom)), left: Math.round(left), right: Math.round(Math.min(right, W0 * 0.6)) };
  if (insWas && Object.keys(o).every((k) => Math.abs(o[k] - insWas[k]) < 6)) return;
  insWas = o; c3('setInsets', o);
}
// Someone else's show: a tap anywhere skips to the end of it.
// early: your buttons are already up while the others finish hopping. Tapping one skips to the end and does it.
let early = false, queued = null;
const canRush = () => busy && theirs && !rushing && !modal.classList.contains('show') && !photo;
function rush() { rushing = true; pace3(); c3('skip'); [...naps].forEach((x) => x.end()); hideBanner(); $('#hint3').classList.remove('on'); }
let hinted = 0;
function rushHint() { if (!G3 || hinted > 2) return; hinted++; const h = $('#hint3'); h.textContent = 'Tap to skip'; h.classList.add('on'); clearTimeout(rushHint.t); rushHint.t = setTimeout(() => h.classList.remove('on'), 2600); }
function tap3(i) {
  if (rushing || Date.now() - spotAt < 350 || photo || !S || S.phase === 'over' || bodyC.contains('home') || modal.classList.contains('show')) return;
  Snd.click(); showSquare(i);
}
// Loads three.js after the home screen is already up, then swaps the city in, even in the middle of a game.
function load3() {
  if (load3P) return load3P;
  if (!can3()) { heroFlat(); return (load3P = Promise.resolve(false)); }
  state3 = 'loading'; bodyC.add('wait3');
  const lib = window.THREE ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'three.min.js'; s.onload = ok; s.onerror = () => no(new Error('three.js did not load')); document.head.appendChild(s);
  });
  // The names on the squares are painted once, so wait a moment for the game's own letters.
  const fonts = Promise.race([Promise.all(['800 40px "Baloo 2"', '800 16px Nunito'].map((f) => document.fonts.load(f))).catch(() => {}), sleep(2500)]);
  load3P = Promise.all([lib, fonts]).then(() => {
    const C = window.City || window.__cityCode();
    if (C.init(gl, { onTile: tap3, onPiece: (k) => { if (S && !rushing && !photo && !modal.classList.contains('show') && !bodyC.contains('home')) spotlight(k); }, onTap: (x) => { if (x && x.koel && !photo && !modal.classList.contains('show')) koelTap(); }, onLost: () => flat3('The 3D view stopped, so here is the flat board. Your game is safe.') }) === false) throw new Error('no WebGL');
    state3 = 'ready'; G3 = true; insWas = null; bodyC.remove('flat', 'wait3'); bodyC.add('g3');
    c3('pause', !!document.hidden);
    if (S && !bodyC.contains('home')) { enter3(); buildBoard(); rest3(); } else home3();
    insets3(); return true;
  }).catch((e) => { console.warn('3D off: ' + (e && e.message)); state3 = 'off'; G3 = false; bodyC.remove('g3', 'wait3'); bodyC.add('flat'); heroFlat(); return false; });
  return load3P;
}
// Back to the flat board without losing the game: the 3D view is gone for good, or the player turned it off.
function flat3(why) {
  if (!G3) return;
  c3('pause', true); G3 = false; state3 = 'off'; photo = null;
  bodyC.remove('g3', 'photo'); bodyC.add('flat'); $('#vig').className = '';
  if (S && !bodyC.contains('home')) { CITY.sig = ''; buildBoard(); placeAll(); }
  if (why) toast(why);
}
let toastT = 0;
function toast(t) { const el = $('#toast'); if (!el) return; if (G3) talkOff(); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 4200); }
document.addEventListener('visibilitychange', () => c3('pause', !!document.hidden));
// Photo mode: controls away, camera free. A tap brings everything back.
function photoOn(back) {
  if (!G3 || photo) return;
  photo = { back, at: Date.now() }; bodyC.add('photo'); look3('photo'); insets3();
  const h = $('#hint3'); h.textContent = 'Drag to look around. Tap to go back.'; h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 3200);
}
let downAt = 0, moved = 0;
addEventListener('pointerdown', () => { downAt = Date.now(); moved = 0; }, true);
addEventListener('pointermove', (e) => { moved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); }, true);
addEventListener('pointerup', (e) => {
  if (spotK >= 0 && !boardOn && moved < 10 && Date.now() - downAt < 350 && e.target === gl) { spotEnd(); return; }
  if (canRush() && moved < 10 && Date.now() - downAt < 350 && !(e.target.closest && e.target.closest('button'))) { rush(); return; }
  if (!photo || moved > 9 || Date.now() - downAt > 350 || Date.now() - photo.at < 350) return;
  const b = photo.back; photo = null; bodyC.remove('photo'); $('#hint3').classList.remove('on'); insets3(); if (b) b(); else rest3();
}, true);

// ---------------- Layout ----------------
const board = $('#board');
function coord(i) {
  let r, c;
  if (i <= 13) { r = 0; c = i; } else if (i <= 17) { r = i - 13; c = 13; } else if (i <= 31) { r = 5; c = 13 - (i - 18); } else { r = 5 - (i - 31); c = 0; }
  return L.land ? { r, c } : { r: c, c: 5 - r };
}
const GAP = 2;
const MINI = { 10: 'Senoko', 23: 'Circle', 25: 'Barrage', 7: 'Kopi', 27: 'Kopi', 31: 'Kena ICT', 34: 'Sentosa', 26: 'R. Valley' };
H.SQ.forEach((q) => { q.short = { Queenstwn: 'Queenstown', 'Jurong W': 'Jurong West' }[q.short] || q.short; }); // printed in full everywhere
const SHORT = (q) => q.short;
function cellBox(i) { const { r, c } = coord(i); return { x: c * L.cw, y: r * L.ch, w: L.cw, h: L.ch }; }
function fitText(root) {
  root.querySelectorAll('.nm, .pr').forEach((el) => {
    let n = 0;
    while (n < 6 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) { const f = parseFloat(getComputedStyle(el).fontSize) || 10; if (f <= 7) break; el.style.fontSize = (f - 1) + 'px'; n++; }
  });
}
function buildHud() {
  $('#hud').innerHTML = `<div id="hudT"><div id="players"></div><div id="bar"><button class="pill" id="round" aria-label="Standings"></button><button class="pill" id="ticker" aria-label="News"></button><span class="sp"></span><button class="pill" id="potSign" aria-label="Jackpot and 4D"><i>${Art.ui('slot')}</i><small>Jackpot</small><b></b></button><button class="pill rnd" id="bSpeed" aria-label="Game speed">${prefs.speed}x</button><button class="pill rnd" id="bMenu" aria-label="Menu">${MENU_IC}</button></div></div>
  <div id="hudL"><button id="see" aria-label="See the whole board"></button><div id="leg"></div><div id="swap"></div><div id="recap" aria-live="polite"></div><div id="who"></div><div id="msg"><span class="who"></span><span class="tx"></span></div><div id="acts"></div></div>`;
  boardOn = false; bodyC.remove('board'); $('#see').innerHTML = Art.ui('eye') + '<span>See board</span>'; $('#see').onclick = () => { Snd.click(); seeBoard(); };
  $('#round').onclick = $('#ticker').onclick = $('#msg').onclick = $('#recap').onclick = () => { if (!modal.classList.contains('show')) { Snd.click(); standSheet(); } };
}
function wireTools() {
  $('#bMenu').onclick = menu;
  $('#bSpeed').onclick = () => { prefs.speed = prefs.speed === 1 ? 2 : prefs.speed === 2 ? 4 : 1; $('#bSpeed').textContent = prefs.speed + 'x'; store.set(PREFS, prefs); pace3(); Snd.click(); };
}
function buildBoard() {
  if (G3) { board.innerHTML = ''; buildHud(); wireTools(); if (S) { renderAll(); placeAll(); } insets3(); return; }
  $('#hud').innerHTML = '';
  const app = $('#app');
  const cs = getComputedStyle(app);
  const pad = (k) => parseFloat(cs[k]) || 0;
  const Wd = (app.clientWidth || innerWidth) - pad('paddingLeft') - pad('paddingRight');
  const Ht = (app.clientHeight || innerHeight) - pad('paddingTop') - pad('paddingBottom');
  L.land = Wd >= Ht;
  const C = L.land ? 14 : 6, R = L.land ? 6 : 14, m = 12;
  let cw = Math.floor((Wd - m) / C), ch = Math.floor((Ht - m) / R);
  ch = Math.min(ch, Math.round(cw * 1.3));
  cw = Math.min(cw, Math.round(ch * 1.6));
  cw = Math.max(cw, 20); ch = Math.max(ch, 20);
  L.cw = cw; L.ch = ch; L.cs = Math.min(cw, ch);
  L.mw = (C - 2) * cw - GAP; L.mh = (R - 2) * ch - GAP; CITY.sig = '';
  const u = L.cs, fs = Math.max(9, Math.min(13, Math.round(Math.min(cw * 0.19, ch * 0.21))));
  const root = document.documentElement.style;
  root.setProperty('--cs', u + 'px'); root.setProperty('--u', u + 'px'); root.setProperty('--fs', fs + 'px');
  board.style.width = C * cw + 'px'; board.style.height = R * ch + 'px';
  const tiny = ch < 50;
  board.classList.toggle('tiny', tiny);
  let h = '';
  H.SQ.forEach((q, i) => {
    const b = cellBox(i);
    const corner = [0, 13, 18, 31].includes(i);
    const cls = 'cell' + (corner ? ' corner c-' + q.type : ' t-' + q.type);
    h += `<div class="${cls}" id="c${i}" data-i="${i}" style="left:${b.x + GAP / 2}px;top:${b.y + GAP / 2}px;width:${b.w - GAP}px;height:${b.h - GAP}px"><div class="band"></div><div class="nm${q.type === 'prop' && !tiny ? '' : ' one'}">${esc((tiny || i === 10 || i === 25) && MINI[i] ? MINI[i] : q.short)}</div><div class="ic">${Art.sqIcon(q, H)}</div><div class="pr"></div></div>`;
  });
  const mw = (C - 2) * cw - GAP, mh = (R - 2) * ch - GAP;
  const tight = L.land && (mh < 230 || mw < 620);
  const wideFeed = L.land && !tight && mw >= 620 && mh >= 300;
  h += `<div id="mid" class="${L.land ? '' : 'port'}${tight ? ' tight' : ''}${wideFeed ? ' wide' : ''}" style="left:${cw + GAP / 2}px;top:${ch + GAP / 2}px;width:${mw}px;height:${mh}px"><div id="city"></div><div id="title">Huat Ah!</div>
    <div id="hudTop"><div id="players"></div><div id="tools"><span id="round"></span><button id="potSign" aria-label="Jackpot and 4D"><i class="pi">${Art.ui('slot')}</i><small>Jackpot</small><b></b></button><button id="bSpeed" aria-label="Game speed">${prefs.speed}x</button><button id="bMenu" aria-label="Menu">${MENU_IC}</button></div></div>
    <div id="ticker"></div><div id="race"></div><div id="spot"></div>
    <div id="hudMain"><div id="dice"></div><div id="center"><div id="msg"><span class="who"></span><span class="tx"></span></div><div id="acts"></div></div></div>
    <div id="feed"></div></div>`;
  h += S ? S.players.map((p, k) => `<div class="tok" id="t${k}" style="--pc:${p.color}">${Art.token(p.token)}</div>`).join('') : '';
  board.innerHTML = h;
  fitText(board);
  board.querySelectorAll('.cell').forEach((el) => el.addEventListener('click', () => { if (!$('#modal').classList.contains('show')) showSquare(+el.dataset.i); }));
  wireTools();
  if (S) { renderAll(); S.players.forEach((p, k) => placeTok(k, false)); }
}
const MENU_IC = '<svg class="ui" viewBox="0 0 32 32" aria-hidden="true"><path d="M7 9.5h18M7 16h18M7 22.5h18" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>';
let rsz = 0;
// Turning the phone: iOS sends resize before the new size and safe areas settle, and can leave the page
// scrolled so taps land beside the buttons. Rebuild a few times as it settles, and scroll back to the top.
const relayout = () => { clearTimeout(rsz); rsz = setTimeout(() => { try { scrollTo(0, 0); document.body.scrollTop = 0; } catch (e) { /* ignore */ } if (G3) insets3(); else if (S) buildBoard(); }, 120); };
addEventListener('resize', relayout);
addEventListener('orientationchange', () => [200, 500, 1000].forEach((t) => setTimeout(relayout, t)));
if (window.visualViewport) visualViewport.addEventListener('resize', relayout);

function placeTok(k, hop = true) {
  if (G3) return;
  const el = $('#t' + k); if (!el) return;
  const p = S.players[k];
  el.style.display = p.out ? 'none' : '';
  const pos = disp.pos[k];
  const b = cellBox(pos);
  const here = S.players.map((q, j) => j).filter((j) => !S.players[j].out && disp.pos[j] === pos);
  const n = here.indexOf(k);
  const solo = here.length === 1;
  const u = Math.min(b.w, b.h), sz = Math.round(u * (solo ? 0.6 : 0.46));
  // Sit tokens on the inner edge of the square so the name and price stay readable.
  const { r, c } = coord(pos), R = L.land ? 6 : 14, C = L.land ? 14 : 6;
  const ix = c === 0 ? 1 : c === C - 1 ? -1 : 0, iy = r === 0 ? 1 : r === R - 1 ? -1 : 0;
  const spread = solo ? 0 : (n - (here.length - 1) / 2) * sz * 0.62;
  let cx = b.x + b.w / 2 + ix * (b.w * 0.5 + sz * 0.3), cy = b.y + b.h / 2 + iy * (b.h * 0.5 + sz * 0.3);
  if (iy && !ix) cx += spread; else if (ix && !iy) cy += spread; else { cx += spread * 0.7 * -ix; cy += spread * 0.7 * iy; }
  let x = cx - sz / 2, y = cy - sz / 2;
  el.style.left = x + 'px'; el.style.top = y + 'px';
  el.style.width = el.style.height = sz + 'px';
  el.classList.toggle('me', k === S.turn && S.phase !== 'over');
  if (hop) { el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); }
}
function placeAll() { if (G3) { put3(); return; } S.players.forEach((p, k) => placeTok(k, false)); }
// Where a square is on the screen, for labels that pop up over it.
function spotOf(i) {
  if (G3) { const p = c3('screenTile', i); return p && p.on ? p : { x: innerWidth / 2, y: innerHeight * 0.42 }; }
  const c = $('#c' + i); if (!c) return null;
  const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
function stampAt(i, text, color) {
  if (G3) { const p = spotOf(i), d = document.createElement('div'); d.className = 'sold'; d.textContent = text; d.style.cssText = `left:${p.x}px;top:${p.y}px;--k:${color}`; document.body.appendChild(d); setTimeout(() => d.remove(), 1300); return; }
  const b = cellBox(i), s = document.createElement('div');
  s.className = 'stamp'; s.textContent = text;
  if (color) { s.style.color = color; s.style.borderColor = color; }
  s.style.left = b.x + b.w * 0.05 + 'px'; s.style.top = b.y + b.h * 0.3 + 'px';
  board.appendChild(s); setTimeout(() => s.remove(), 1300);
}
function floatAt(i, text, color) { const p = spotOf(i); if (p) floatXY(p.x, p.y - 24, text, color, 'tag2'); }
function floatXY(x, y, text, color, cls = '') {
  if (photo) return;
  const f = document.createElement('div'), n = document.querySelectorAll('.float').length; if (n > 5) return;
  f.className = 'float ' + cls; f.textContent = text; f.style.setProperty('--k', color);
  document.body.appendChild(f);
  const half = f.offsetWidth / 2 + 8, X = Math.max(half, Math.min(innerWidth - half, x)); let Y = Math.max(150, y - (G3 ? 0 : 0));
  if (G3) { const taken = [...document.querySelectorAll('.float')].filter((q) => q !== f && Math.abs(parseFloat(q.style.left) - X) < half + q.offsetWidth / 2); for (let g = 0; g < 6 && taken.some((q) => Math.abs(parseFloat(q.style.top) - Y) < 30); g++) Y += 32; }
  f.style.left = X + 'px'; f.style.top = Y + 'px';
  setTimeout(() => f.remove(), 1400);
}

// ---------------- Rendering ----------------
function renderCells() {
  if (G3) { const p = cells3(); renderCity(); renderDanger(); return p; }
  H.SQ.forEach((q, i) => {
    const el = $('#c' + i); if (!el) return;
    const band = el.querySelector('.band'), pr = el.querySelector('.pr');
    if (q.type === 'prop') {
      band.style.background = H.GROUPS[q.group].color;
      const l = S.lvl[i];
      band.innerHTML = l === 5 ? '<b class="towerFlag">★</b>' : '<i class="st"></i>'.repeat(l);
      if (el.dataset.level !== String(l)) {
        el.dataset.level = l;
        el.classList.toggle('built', l > 0);
        el.querySelector('.ic').innerHTML = l ? Art.building(l, H.GROUPS[q.group].color) : '';
        el.querySelector('.nm').style.fontSize = ''; fitText(el);
      }
    } else if (q.type === 'mrt') { band.style.background = H.MRT_COLORS[q.line]; band.innerHTML = ''; } else band.style.display = 'none';
    const o = S.own[i];
    let t = '', cls = 'pr', bg = '';
    if (H.BUYABLE(q)) {
      if (o < 0) t = fmt(q.price);
      else if (S.mort[i]) { t = 'No rent'; cls += ' mort'; }
      else { const r = H.landingRent(S, i, 7); t = (q.type === 'util' ? '≈' : '') + fmt(r); cls += ' own'; bg = S.players[o].color; }
    }
    pr.className = cls; pr.textContent = t; pr.style.background = bg; pr.style.display = t ? '' : 'none';
    el.classList.toggle('owned', o >= 0);
    if (o >= 0) {
      el.style.setProperty('--oc', S.players[o].color);
      pr.innerHTML = '<i class="pt">' + Art.token(S.players[o].token) + '</i>' + esc(t);
    }
    el.classList.toggle('mort', !!S.mort[i]);
    const boss = o >= 0 && ((q.type === 'prop' && H.groupOwned(S, q.group, o)) || (q.type === 'mrt' && H.SQ.filter((x) => x.type === 'mrt').every((x) => S.own[x.i] === o)));
    el.classList.toggle('boss', !!boss);
    const nm = S.news && q.type === 'prop' && S.news.g.includes(q.group) ? S.news.m : 1;
    el.classList.toggle('nup', nm > 1); el.classList.toggle('ndown', nm < 1);
  });
  renderCity();
  renderDanger();
}
// The city in the middle: every home a player owns stands there in their colour, and grows as they build.
// The sky follows the game. In 15 rounds: day until round 6, golden hour from 7, night from 10.
const CITY = { sig: '', lvl: {}, hold: false, towers: {} };
const PROPS = H.SQ.filter((q) => q.type === 'prop').map((q) => q.i);
function skyNow(s = S) {
  const max = s.maxRounds || 15, r = s.maxRounds ? s.round : (s.round - 1) % 15 + 1; // no round limit: the days go by
  if (H.finalRound(s) || r > max * 0.6) return 'night';
  return r > max * 0.4 ? 'gold' : 'day';
}
function cityItems(s, was) {
  return PROPS.map((i, slot) => {
    const o = s.own[i]; if (o < 0) return null;
    const q = H.SQ[i], lvl = s.lvl[i];
    const from = !was || was[i] === lvl ? null : was[i] == null ? -1 : was[i] < lvl ? was[i] : null;
    return { i, slot, lvl, tier: H.GROUPS[q.group].tier, own: s.players[o].color, col: H.GROUPS[q.group].color, from };
  }).filter(Boolean);
}
function renderCity() {
  if (G3) { if (S) sky3(); return; }
  const el = $('#city'), mid = $('#mid'); if (!el || !S || CITY.hold) return;
  const sky = skyNow();
  const sig = sky + '|' + L.mw + 'x' + L.mh + '|' + PROPS.map((i) => S.own[i] + ':' + S.lvl[i]).join();
  if (sig === CITY.sig) return;
  const was = CITY.sig ? CITY.lvl : null; // new game or redrawn board: nothing to animate
  CITY.sig = sig;
  const h = Math.round(L.mh * (L.land ? 0.5 : 0.27));
  el.style.height = h + 'px'; mid.style.setProperty('--city', h + 'px');
  mid.dataset.sky = sky;
  el.innerHTML = Art.city(Math.round(L.mw), h, cityItems(S, was), sky);
  CITY.lvl = {}; PROPS.forEach((i) => { if (S.own[i] >= 0) CITY.lvl[i] = S.lvl[i]; });
}

// Storeys built from the Property sheet go up once the sheet is out of the way, so you see them rise.
const BUILT = new Map();
function showBuilt() {
  CITY.hold = false;
  if (!BUILT.size || !S) return;
  const list = [...BUILT.keys()].filter((i) => S.lvl[i] > 0); BUILT.clear();
  renderCity();
  if (G3) { // the city already grew while the sheet was open
    const t = list.find((i) => S.lvl[i] === 5 && !CITY.towers[i]);
    if (t == null) { const a = list[list.length - 1]; if (a != null) { free3 = true; look3('tile', { i: a }); boom3(a, 40); setTimeout(() => { free3 = false; if (!busy && !modal.classList.contains('show')) { rest3(); renderDanger(); } }, 1500); } return; }
    CITY.towers[t] = 1; free3 = true; look3('tile', { i: t }); Snd.tower(); boom3(t, 90); banner('Tower up!', H.SQ[t].name + ' now charges ' + fmt(H.landingRent(S, t, 7)), 'huat'); setTimeout(() => { free3 = false; if (!busy && !modal.classList.contains('show')) rest3(); }, 2400);
    return;
  }
  let top = null;
  list.forEach((i, n) => setTimeout(() => {
    if (!S) return;
    growAt(i); floatAt(i, 'Rent ' + fmt(H.landingRent(S, i, 7)), '#1f7a45');
    if (S.lvl[i] < 5) Snd.build();
  }, n * 160 / Math.min(prefs.speed, 4)));
  list.forEach((i) => { if (S.lvl[i] === 5 && !CITY.towers[i]) { CITY.towers[i] = 1; if (top == null || S.lvl[i] >= S.lvl[top]) top = i; } });
  if (top != null) { Snd.tower(); banner('Tower up!', H.SQ[top].name + ' now charges ' + fmt(H.landingRent(S, top, 7)), 'huat'); }
}

// ---------------- Danger rolls ----------------
// When the next roll could land on a big rent, the board dims and only the deadly squares stay lit.
// Before a person rolls it is a warning; during the roll it is the show (STAGE).
const ODDS = H.ODDS;
let STAGE = null;
const beams3 = (risk) => { const m = {}; risk.at.forEach((x) => { m[x.i] = Math.max(m[x.i] || 0, x.amt || risk.max || 1); }); return Object.entries(m).map(([i, a]) => ({ i: +i, heat: 0.4 + 0.6 * Math.min(1, a / (risk.max || a)) })); };
const boom3 = (i, n = 60, cols = ['#ffc93c', '#fff3c4', '#ff5a4a']) => { const h = (window.City && City.heights && City.heights[i]) || 1; c3('burst', c3('at', i, h), cols, n, 3); };
// The price tags over deadly squares are a warning before your roll. Once the dice fly, only red rings stay, and they go before anything else is shown.
let ringsOn = false;
function clearTags() { if (G3) { lightsOff(); c3('reach', null); } }
function lightsOff() {
  if (G3) { c3('danger', null); if (ringsOn) { ringsOn = false; c3('reach', null); } $('#vig').className = ''; return; }
  board.classList.remove('danger', 'huge', 'rolling');
  board.querySelectorAll('.cell.deadly').forEach((c) => c.classList.remove('deadly', 'past'));
}
function lightsOn(risk, rolling) {
  if (G3) { if (rolling) { c3('danger', null); ringsOn = true; c3('reach', beams3(risk).map((x) => ({ i: x.i, odds: 0.167, kind: 'risk' }))); } else c3('danger', beams3(risk)); $('#vig').className = 'on' + (rolling ? ' roll' : '') + (risk.pain > 1 ? ' huge' : ''); return; }
  lightsOff();
  board.classList.add('danger'); board.classList.toggle('huge', risk.pain > 1); board.classList.toggle('rolling', !!rolling);
  risk.at.forEach((x) => { const c = $('#c' + x.i); if (c) c.classList.add('deadly'); });
}
const chanceText = (risk) => Math.max(1, Math.round(risk.chance / 36 * 100)) + '%';
const ALARM = 3.6; // under 10% (3.6 of 36 rolls) is only a small risk
const danger3 = (k, risk) => look3('danger', { k, list: beams3(risk) });
const cutLabel = (p, risk) => { const base = 'Use ' + H.ITEMS[p.item].name; if (!G3 || p.item !== 'shortcut') return base; const c = viaCut(); return risk || c ? 'Shortcut +3: ' + (c ? pctOf(c) + ' risk' : 'no risk') : base; };
const dangerNow = () => {
  if (!S || busy || !isHuman(S.turn) || !(S.phase === 'roll' || (S.phase === 'end' && S.again))) return null;
  return H.dangers(S, S.turn);
};
// Camera: lean in on a square. camera(-1) goes back to the whole board.
function camera(i, z = 1.14) {
  if (G3) { if (i >= 0) look3('tile', { i }); return; }
  if (i < 0 || calm()) { board.style.transform = ''; return; }
  const b = cellBox(i);
  board.style.transformOrigin = (b.x + b.w / 2) + 'px ' + (b.y + b.h / 2) + 'px';
  board.style.transform = 'scale(' + z + ')';
}
function stageOff() { if (!STAGE) return; STAGE = null; lightsOff(); camera(-1); }
// Start of a danger roll: lights down, the odds, a heartbeat or a drumroll, and only then the dice.
async function stageOn(e) {
  const r = e.risk, me = isHuman(e.p), n = r.at.length;
  STAGE = { risk: r, p: e.p };
  if (G3) { c3('reach', null); look3(r.chance >= ALARM ? 'close' : 'follow', { k: e.p }); } lightsOn(r, true);
  msg((me ? '' : S.players[e.p].name + ': ') + chanceText(r) + ' chance to pay ' + (n > 1 ? 'up to ' : '') + fmt(r.max) + '!', true);
  const owners = new Set(r.at.map((x) => S.own[x.i]));
  const mine = [...owners].some((o) => isHuman(o));
  if (r.pain > 1) { Snd.drumroll(0.9 / Math.min(prefs.speed, 4)); await W(me || mine ? 1150 : 850); }
  else { Snd.heart(); await W(550); }
}
// The narrow escape gets its moment too: yours, or the one that got away from your tower.
async function stageMiss() {
  const { risk, p } = STAGE, m = risk.miss;
  if (!m) { stageOff(); return; }
  const place = H.SQ[m.i].name, steps = m.by + (m.by === 1 ? ' step' : ' steps'), close = m.by <= 2;
  camera(-1);
  if (isHuman(p) && (close || risk.pain > 1)) {
    banner('HENG AH!', close ? 'Missed ' + place + ' by ' + steps + '. ' + fmt(m.amt) + ' saved!' : 'Slipped past ' + fmt(risk.max) + ' of rent!', 'heng');
    face(p, 'phew'); if (G3) boom3(disp.pos[p], 50, ['#7dffb0', '#ffffff', '#ffc93c']); feed('Heng ah! Missed ' + fmt(m.amt) + ' at ' + place + ' by ' + steps, p);
    lightsOff(); await W(1350);
  } else if (isHuman(m.to) && close) {
    banner('SO CLOSE!', S.players[p].name + ' missed your ' + place + ' by ' + steps, 'close');
    face(p, 'phew'); face(m.to, 'sad'); botSay(p, 'heng', true); feed('Missed ' + place + ' (' + fmt(m.amt) + ') by ' + steps, p);
    lightsOff(); await W(1250);
  } else {
    lightsOff(); face(p, 'phew');
    if (close) { floatAt(m.i, 'Heng ah!', '#1f7a45'); botSay(p, 'heng'); feed('Heng ah! Missed ' + fmt(m.amt) + ' at ' + place + ' by ' + steps, p); }
    await W(350);
  }
  stageOff();
}
// Before a person rolls: mark the squares 2 to 12 steps ahead, or the full danger lights when a big rent is in reach.
function renderDanger() {
  if (G3) {
    if (STAGE || overlay3()) return;
    const risk = dangerNow();
    if (risk && risk.chance >= ALARM) { lightsOn(risk, false); danger3(S.turn, risk); tip('danger', 'Red squares mean big rent. Roll and hope, or keep cash ready to pay.'); } else lightsOff();
    const k = S ? S.turn : -1, p = S && S.players[k];
    if (!p || busy || S.phase !== 'roll' || !isHuman(k) || p.jail || p.out) { c3('reach', null); return; }
    const pos = disp.pos[k] != null ? disp.pos[k] : p.pos, list = [];
    for (let n = 2; n <= 12; n++) { const i = (pos + (S.boost || 0) + n) % H.N, o = S.own[i]; list.push({ i, odds: ODDS[n] / 6, kind: o === k ? 'mine' : o >= 0 && !S.mort[i] ? 'risk' : 'free' }); }
    c3('reach', list); return;
  }
  board.querySelectorAll('.cell.dz').forEach((c) => { c.classList.remove('dz', 'risk', 'mine'); c.style.removeProperty('--dzo'); });
  if (!STAGE) lightsOff();
  if (!S || busy || STAGE) return;
  const risk = dangerNow();
  if (risk) { lightsOn(risk, false); tip('danger', 'Red squares mean big rent. Roll and hope, or keep cash ready to pay.'); }
  if (S.phase !== 'roll') return;
  const k = S.turn, p = S.players[k];
  if (!p || !isHuman(k) || p.jail || p.out) return;
  const pos = disp.pos[k] != null ? disp.pos[k] : p.pos;
  for (let n = 2; n <= 12; n++) {
    const i = (pos + (S.boost || 0) + n) % H.N, c = $('#c' + i); if (!c) continue;
    const o = S.own[i];
    c.classList.add('dz');
    c.style.setProperty('--dzo', (0.35 + ODDS[n] / 6 * 0.65).toFixed(2));
    if (o >= 0 && o !== k && !S.mort[i]) c.classList.add('risk');
    else if (o === k) c.classList.add('mine');
  }
}
let FEED = [];
function feed(text, k) {
  FEED.unshift({ text, k: k === undefined ? -1 : k });
  if (FEED.length > 30) FEED.length = 30;
  renderFeed();
}
function renderFeed() {
  const el = $('#feed'); if (!el || !S || G3) return;
  el.innerHTML = FEED.slice(0, 12).map((f, n) => `<div class="fl${n ? '' : ' new'}">${f.k >= 0 && S.players[f.k] ? `<i class="ft" style="--pc:${S.players[f.k].color}">${Art.token(S.players[f.k].token)}</i>` : ''}<span>${esc(f.text)}</span></div>`).join('');
}
function renderSpot(k = S ? S.turn : 0) {
  const el = $('#spot'); if (!el || !S) return;
  const p = S.players[k]; if (!p || p.out) { el.innerHTML = ''; return; }
  const i = disp.pos[k] != null ? disp.pos[k] : p.pos, q = H.SQ[i];
  const col = q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : '#a3101f';
  const sub = q.type === 'prop' ? H.GROUPS[q.group].name : q.type === 'mrt' ? 'MRT line' : q.type === 'util' ? 'Utility' : '';
  let line;
  if (H.BUYABLE(q)) {
    const o = S.own[i];
    if (o < 0) line = 'For sale &middot; <b>' + fmt(q.price) + '</b>';
    else if (S.mort[i]) line = 'Owned by <b>' + esc(S.players[o].name) + '</b> &middot; mortgaged, no rent';
    else line = 'Owned by <b style="color:' + S.players[o].color + '">' + esc(S.players[o].name) + '</b> &middot; rent <b>' + fmt(H.landingRent(S, i, S.dice[0] + S.dice[1] || 7)) + '</b>' + (S.lvl[i] ? ' &middot; ' + esc(H.LEVEL_NAMES[S.lvl[i]]) : '');
  } else line = esc({ payday: 'Collect ' + fmt(H.PAYDAY) + ' when you pass', tekong: p.jail ? 'Stuck here till you book out' : 'Just visiting', hawker: 'Pick 1 of 3 ang baos for free money', gotekong: 'Go straight to Tekong', tax: q.note || '', ang: 'Draw an Ang Bao card', kopi: 'Draw a Kopi Talk card' }[q.type] || '');
  el.innerHTML = `<div class="sb" style="background:${col}"></div><div class="si">${Art.sqIcon(q, H)}</div><div class="st2"><div class="sn">${p.name === 'You' ? 'You\'re on' : esc(p.name) + ' is on'} <b>${esc(q.name)}</b>${sub ? ' <small>' + esc(sub) + '</small>' : ''}</div><div class="sl">${line}</div></div>`;
  el.onclick = () => { if (!$('#modal').classList.contains('show')) showSquare(i); };
}
const ITEM_SHORT = { shortcut: 'Shortcut', shield: 'Shield', taxman: 'Taxman' };
const ITEM_ICON = { shortcut: 'bolt', shield: 'shield', taxman: 'receipt' };
function ranks() {
  const alive = S.players.filter((p) => !p.out).map((p) => ({ k: p.id, v: H.netWorth(S, p.id) })).sort((a, b) => b.v - a.v);
  const r = {}; alive.forEach((x, n) => { r[x.k] = n; }); return r;
}
function renderPlayers() {
  const el = $('#players'); if (!el) return;
  if (G3) { players3(); return; }
  const final = H.finalRound(S);
  const round = $('#round');
  round.textContent = H.lastRound(S) ? 'Final · ' + H.HUAT_MULT + '× rent' : 'Round ' + (S.maxRounds ? Math.min(S.round, S.maxRounds) + '/' + S.maxRounds : S.round) + (final ? ' · ' + H.HUAT_MULT + '×' : '');
  round.classList.toggle('final', final);
  const rk = ranks(), ORD = ['1st', '2nd', '3rd', '4th'];
  el.innerHTML = S.players.map((p, k) => {
    const cash = disp.cash[k] ?? p.cash, worth = H.netWorth(S, k) - p.cash + cash;
    // Small icons after the name keep the card the same size whatever is going on. Tap a card for the words.
    const tags = p.out ? '' : (p.jail ? `<span class="ic" title="In Tekong">${Art.ui('army')}</span>` : '')
      + (p.rentOff >= S.round ? `<span class="ic" title="No rent this round">${Art.ui('norent')}</span>` : '') + (p.stall ? `<span class="ic" title="MRT breakdown">${Art.ui('train')}</span>` : '')
      + (p.item ? `<span class="ic" title="${ITEM_SHORT[p.item]}">${Art.ui(ITEM_ICON[p.item])}</span>` : '');
    const sab = p.out || !(p.sabs && p.sabs.length) ? '' : `<span class="ic sab" title="Sabotage cards">${Art.ui('bomb')}${p.sabs.length}</span>`;
    const w1 = worth >= 10000 ? '$' + (worth / 1000).toFixed(1) + 'M' : fmt(worth);
    return `<div class="pl${k === S.turn && S.phase !== 'over' ? ' on' : ''}${k === spotK ? ' pick' : ''}${p.out ? ' out' : ''}" id="pl${k}" style="--pc:${p.color}"><div class="tk">${Art.token(p.token)}${p.out ? '' : `<span class="rk r${rk[k]}">${ORD[rk[k]]}</span>`}</div><div class="plb"><div class="nm"><span class="nmT">${esc(p.name)}</span>${tags}</div>`
      + (p.out ? '<div class="cash">Bankrupt</div>' : `<div class="cash${cash < 500 ? ' low' : ''}">${fmt(cash)}<small> cash</small></div><div class="worth"><span class="wv">Worth ${w1}</span>${sab}</div>`)
      + '</div></div>';
  }).join('');
  const who = $('#msg .who');
  if (who && S.players[S.turn]) who.innerHTML = Art.token(S.players[S.turn].token);
  renderRace();
}
// The 3D cards are updated in place, so a bubble, a face or the turn glow is never cut short.
// Dark or white letters, whichever reads better on a player's colour.
const inkOn = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.3 ? '#2a1210' : '#fff'; };
// The same tag everywhere for "whose is it": face and name on the player's own colour.
const ownTag = (k, name) => `<span class="otag" style="--pc:${S.players[k].color};--pi:${inkOn(S.players[k].color)}">${Art.token(S.players[k].token)}${esc(name || S.players[k].name)}</span>`;
const nick = (n) => (n.length > 6 ? n.replace(/^(Auntie|Uncle|Ah) /, '') : n);
function players3() {
  const el = $('#players'), rk = ranks(), key = S.players.map((p) => p.name + p.token + p.color).join();
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = S.players.map((p, k) => `<button class="pl" id="pl${k}" style="--pc:${p.color};--pi:${inkOn(p.color)}"><span class="tk">${Art.token(p.token)}</span><span class="nmT">${esc(nick(p.name))}</span><span class="cash"></span><span class="rk"></span><span class="now"></span><span class="tags"></span></button>`).join('');
  }
  S.players.forEach((p, k) => {
    const c = $('#pl' + k), cash = disp.cash[k] ?? p.cash, m = $('.cash', c), r = $('.rk', c), t = $('.tags', c), txt = p.out ? 'Out' : fmt(cash);
    const on = !MONT && k === S.turn && S.phase !== 'over'; c.classList.toggle('on', on); c.classList.toggle('mv', !!MONT && MONT.has(k)); c.classList.toggle('out', !!p.out); c.classList.toggle('pick', k === spotK);
    if (on) { const w = isHuman(k) ? (humans() > 1 ? 'Go!' : 'Your turn') : isBot(k) ? 'Playing' : 'Their turn', z = $('.now', c); if (z.textContent !== w) z.textContent = w; }
    if (m.textContent !== txt) {
      const was = m.dataset.v, d = cash - was; m.textContent = txt;
      if (was != null && d) { m.classList.remove('up', 'dn'); m.classList.add(d > 0 ? 'up' : 'dn'); clearTimeout(m.t); m.t = setTimeout(() => m.classList.remove('up', 'dn'), 1100); }
    }
    m.dataset.v = cash; m.classList.toggle('low', !p.out && cash < 500);
    const n = p.out ? -1 : rk[k], wv = p.out ? 0 : H.netWorth(S, k) - p.cash + cash, rs = n + '|' + (wv >= 9950 ? '$' + Math.round(wv / 1000) + 'M' : wv >= 1000 ? '$' + (wv / 1000).toFixed(1) + 'M' : fmt(r10(wv)));
    if (r.dataset.n !== rs) { r.dataset.n = rs; r.className = 'rk r' + n; r.innerHTML = n < 0 ? '' : (n === 0 ? Art.ui('crown') : ['1st', '2nd', '3rd', '4th'][n] + ' <s>&middot;</s>') + ' ' + rs.split('|')[1]; }
    const ic = (name, title, num) => `<i title="${title}">${Art.ui(name)}${num > 1 ? `<em>${num}</em>` : ''}</i>`;
    const tags = p.out ? '' : (p.jail ? ic('army', 'In Tekong') : '') + (p.rentOff >= S.round ? ic('norent', 'No rent this round') : '') + (p.stall ? ic('train', 'MRT breakdown') : '') + (p.item ? ic(ITEM_ICON[p.item], ITEM_SHORT[p.item]) : '') + (p.sabs && p.sabs.length ? ic('bomb', 'Sabotage cards', p.sabs.length) : '');
    if (t.dataset.h !== tags) { t.dataset.h = tags; t.innerHTML = tags; }
  });
  if (G3) c3('setLeader', S.turns > 0 ? S.players.findIndex((p, k) => rk[k] === 0) : -1); // a small crown on the richest piece
  const q = $('#round'), left = S.maxRounds ? S.maxRounds - S.round : 0, fin = H.finalRound(S);
  q.classList.toggle('final', fin);
  q.innerHTML = fin ? `<span class="w">Huat Hour</span>${H.HUAT_MULT}x <s>&middot;</s> ${H.lastRound(S) ? 'Last round' : left + ' left'}` : `<span class="w">Round</span>${S.maxRounds ? Math.min(S.round, S.maxRounds) + '/' + S.maxRounds : S.round}${S.maxRounds ? `<u style="width:${Math.round(100 * (S.maxRounds - left) / S.maxRounds)}%"></u>` : ''}`;
  msgFace(); fitBar();
}
function msgFace() { const who = $('#msg .who'), k = msgK != null ? msgK : actorNow(), p = S && S.players[k]; if (who && p && who.dataset.k !== String(p.token)) { who.dataset.k = p.token; who.innerHTML = Art.token(p.token); } }
// "Paid $1.89M rent" says who paid: the name goes in front of what they did.
const logLine = (f) => { const p = f.k >= 0 && S.players[f.k], t = String(f.text), verb = /^(Rolled|Paid|Bought|Built|Sold|Passed|Bid|Won|Lost|Took|Went|Got|Used|Picked|Dropped|Sealed|Waited|Played|Traded|Moved|Collected|Missed|Kena|Left|Is|Dropped)\b/i.test(t); return p ? `<b>${esc(p.name)}</b> ${verb ? esc(t[0].toLowerCase() + t.slice(1)) : esc(t)}` : esc(t); };
// Standings, the news in force and what just happened, one tap away.
function standSheet() {
  if (!S) return;
  const list = S.players.map((p, k) => ({ p, k, v: p.out ? 0 : H.netWorth(S, k) })).sort((a, b) => (a.p.out - b.p.out) || b.v - a.v), top = list.filter((x) => !x.p.out), tot = top.reduce((a, x) => a + Math.max(1, x.v), 0) || 1;
  const left = S.maxRounds ? S.maxRounds - S.round : -1, gap = top.length > 1 ? top[0].v - top[1].v : 0;
  const n = S.news && H.NEWS[S.news.idx], r = S.rumour != null && H.NEWS[S.rumour], wait = n ? Math.max(1, S.news.until - S.round) : 0;
  soft(true);
  openModal(`<div class="sheet stand"><h2>Standings<small>${top.length < 2 ? '' : gap < 50 ? 'Neck and neck!' : esc(H.say(top[0].p.name, 'lead')) + ' by ' + fmt(gap)}${H.lastRound(S) ? ' · final round' : left > 0 ? ' · ' + left + (left === 1 ? ' round' : ' rounds') + ' to go' : ''}</small></h2>
    <div class="rbar">${top.map((x) => `<span style="flex:${Math.max(1, x.v) / tot};background:${x.p.color}"></span>`).join('')}</div>
    <div class="list">${list.map((x, i) => { const own = S.own.filter((o) => o === x.k).length; return `<div class="li" style="border-left-color:${x.p.color}"><span class="rkn">${i + 1}</span><span class="tk">${Art.token(x.p.token)}</span><div class="t"><b>${esc(x.p.name)}</b><small>${x.p.out ? 'Bankrupt' : own + (own === 1 ? ' property' : ' properties') + (S.powers && H.POWERS[x.p.token] ? '. ' + esc(H.POWERS[x.p.token].name) : '')}</small></div>${x.p.out ? '' : `<div class="cash">${fmt(x.v)}<small>${fmt(x.p.cash)} cash</small></div>`}</div>`; }).join('')}</div>
    ${n || r ? '<h3>In the news</h3>' : ''}${n ? `<div class="newsL">${Art.newsPic(S.news.idx)}<div><b>${esc(n.head)}</b>${esc(n.text)} ${wait} round${wait > 1 ? 's' : ''} left.</div></div>` : ''}${r ? `<div class="newsL">${Art.ui('rumour')}<div><b>Rumour, next round</b>${esc(r.head)}</div></div>` : ''}
    ${FEED.length ? `<h3>What happened</h3><div class="logl">${FEED.slice(0, 14).map((f) => `<div>${f.k >= 0 && S.players[f.k] ? `<span class="tk">${Art.token(S.players[f.k].token)}</span>` : `<span class="tk">${Art.ui('news')}</span>`}<span>${logLine(f)}</span></div>`).join('')}</div>` : ''}
    <div class="row foot"><button class="big" id="x">Back to game</button></div></div>`, (m) => { $('#x', m).onclick = closeModal; });
}
let spotK = -1, spotT = 0;
function spotlight(k) {
  clearTimeout(spotT);
  if (G3) { spot3(k); return; }
  const off = () => { spotK = -1; board.classList.remove('spot'); board.querySelectorAll('.cell.pick').forEach((c) => c.classList.remove('pick')); document.querySelectorAll('.pl.pick').forEach((x) => x.classList.remove('pick')); };
  if (spotK === k || k < 0) { off(); return; }
  off(); spotK = k;
  const mine = H.SQ.filter((q) => S.own[q.i] === k);
  board.classList.add('spot');
  mine.forEach((q) => { const c = $('#c' + q.i); if (c) c.classList.add('pick'); });
  const pl = $('#pl' + k); if (pl) pl.classList.add('pick');
  const sabN = (S.players[k].sabs || []).length;
  const pwr = ' Cash ' + fmt(S.players[k].cash) + ', worth ' + fmt(H.netWorth(S, k)) + '.' + (sabN ? ' Holds ' + sabN + ' sabotage card' + (sabN > 1 ? 's' : '') + '.' : '') + (S.powers && H.POWERS[S.players[k].token] ? ' Power: ' + H.POWERS[S.players[k].token].text : '');
  msg((mine.length ? H.say(S.players[k].name, 'own') + ' ' + mine.length + ' ' + (mine.length === 1 ? 'property' : 'properties') + '.' : H.say(S.players[k].name, 'own') + ' nothing yet.') + pwr);
  Snd.click();
  spotT = setTimeout(off, 5000);
}
// One player's places stand out in the city, with a card that lists them set by set. It stays until you tap away.
const placesOf = (k) => H.SQ.filter((q) => S.own[q.i] === k);
let boardOn = false, spotAt = 0; // boardOn: the "See board" view
const overlay3 = () => spotK >= 0 || boardOn;
function light3(k) { c3('danger', null); c3('reach', null); c3('highlight', -1); $('#vig').className = ''; c3('spotlight', k >= 0 ? placesOf(k).map((q) => q.i) : null); }
function spotEnd(quiet) {
  if (spotK < 0) return; spotK = -1; spotAt = Date.now();
  const w = $('#who'); if (w) { w.className = ''; w.innerHTML = ''; } if ($('#msg')) $('#msg').style.display = '';
  c3('spotlight', null); players3(); insets3(); if (!quiet && !busy) { if (boardOn) legend3(); else { rest3(); renderDanger(); } }
}
function spot3(k) {
  const w = $('#who'); if (!w || !S) return;
  if (k < 0 || spotK === k) { spotEnd(); return; }
  const p = S.players[k], mine = placesOf(k), n = (p.sabs || []).length, w2 = S.powers && H.POWERS[p.token], sets = [];
  for (const g in H.GROUP_SQ) { const l = mine.filter((q) => q.group === g); if (l.length) sets.push([H.GROUPS[g].name, H.GROUPS[g].color, l, H.GROUP_SQ[g].length]); }
  const mrt = mine.filter((q) => q.type === 'mrt'), util = mine.filter((q) => q.type === 'util');
  if (mrt.length) sets.push(['MRT lines', '#8b98a1', mrt, 4]); if (util.length) sets.push(['Utilities', '#8b98a1', util, 2]);
  sets.sort((a, b) => b[2].length / b[3] - a[2].length / a[3]);
  spotK = k; tipOff(); recapClose(); players3(); Snd.click(); if (boardOn) legend3();
  w.style.setProperty('--pc', p.color); w.style.setProperty('--pi', inkOn(p.color));
  w.innerHTML = `<div class="wh"><span class="tk">${Art.token(p.token)}</span><div><h3>${esc(p.name)}</h3><span>${p.out ? 'Bankrupt' : 'Worth ' + fmt(H.netWorth(S, k)) + ', ' + fmt(p.cash) + ' of it cash'}</span></div><button class="mX" aria-label="Close">${Art.ui('close', true)}</button></div>
    <div class="wl">${sets.map(([nm, c, l, of]) => [nm, c, l.filter((q) => !S.mort[q.i]), of, l.length]).filter((x) => x[2].length).map(([nm, c, l, of, n]) => `<div style="--g:${c}"><b>${esc(nm)} <em${n === of ? ' class="full"' : ''}>${n} of ${of}</em></b><span>${l.map((q) => esc(q.short) + ' <u>' + fmt(H.landingRent(S, q.i, 7)) + '</u>').join(', ')}</span></div>`).join('')}${mine.some((q) => S.mort[q.i]) ? `<p class="mo">Mortgaged: ${mine.filter((q) => S.mort[q.i]).map((q) => esc(q.short)).join(', ')}</p>` : ''}${mine.length ? '' : '<p>No property yet.</p>'}</div>
    ${w2 ? `<p><b>${esc(w2.name)}:</b> ${esc(w2.text)}${n ? ' Holds ' + n + ' sabotage card' + (n > 1 ? 's.' : '.') : ''}</p>` : ''}`;
  $('.mX', w).onclick = () => { Snd.click(); spotEnd(); };
  w.className = 'show'; $('#msg').style.display = 'none';
  light3(k); if (!busy) look3('over'); insets3();
}
// "See board": the whole island from above, with who is who. Tap a face to light up their places.
function seeBoard(on = !boardOn) {
  if (!G3 || !S) return; spotEnd(true); boardOn = on; bodyC.toggle('board', on); const b = $('#see'); if (b) b.innerHTML = Art.ui(on ? 'back' : 'eye', on) + '<span>' + (on ? 'Back' : 'See board') + '</span>';
  if (on) { tipOff(); recapClose(); light3(-1); look3('over'); legend3(); } else { const l = $('#leg'); if (l) l.innerHTML = ''; c3('spotlight', null); if (!busy) { rest3(); renderDanger(); } }
  insets3();
}
function legend3() {
  const el = $('#leg'); if (!el) return;
  el.innerHTML = S.players.map((p, k) => (p.out ? '' : `<button data-l="${k}" class="${spotK === k ? 'on' : ''}" style="--pc:${p.color};--pi:${inkOn(p.color)}">${Art.token(p.token)}<b>${placesOf(k).length}</b><span>${esc(nick(p.name))}</span></button>`)).join('');
  el.querySelectorAll('[data-l]').forEach((b) => b.onclick = () => { const k = +b.dataset.l; if (spotK === k) spotEnd(); else spot3(k); });
}
document.addEventListener('click', (ev) => { const pl = ev.target.closest && ev.target.closest('.pl'); if (pl && S) { spotlight(+pl.id.slice(2)); } });
// The spin class used to stay on, so every later redraw of the dice restarted the spin and the
// dice seemed to roll again. Now a redraw with the same faces leaves them alone, and the class
// comes off once the spin is done.
let diceKey = '', diceT = 0;
function setDice(d, anim) {
  const el = $('#dice'); if (!el || G3) return;
  const key = d && d[0] ? d[0] + '-' + d[1] : '';
  if (!anim && key === diceKey && el.childElementCount === (key ? 2 : 0)) return;
  if (!anim) el.classList.remove('roll');
  el.innerHTML = key ? Art.die(d[0]) + Art.die(d[1]) : '';
  diceKey = key;
  if (anim) { clearTimeout(diceT); el.classList.remove('roll'); void el.offsetWidth; el.classList.add('roll'); diceT = setTimeout(() => el.classList.remove('roll'), 750); }
}
let msgK = null; // whose event is being shown, for the face beside the words
function msg(t, hot) { const m = $('#msg .tx'); if (!m) return; m.textContent = t; if (G3) msgFace(); if (G3) { $('#msg').classList.toggle('hot', !!hot); if (hot) m.innerHTML = esc(t).replace(/(\d+%)/, '<em>$1</em>'); if (!busy) insets3(); } }
function renderRace() {
  const el = $('#race'); if (!el || !S) return;
  const alive = S.players.filter((p) => !p.out).map((p) => ({ p, v: Math.max(0, H.netWorth(S, p.id)) })).sort((a, b) => b.v - a.v);
  if (alive.length < 2 || S.phase === 'over') { el.innerHTML = ''; return; }
  const tot = alive.reduce((x, y) => x + y.v, 0) || 1, gap = alive[0].v - alive[1].v;
  const left = S.maxRounds ? S.maxRounds - S.round : 0, final = H.finalRound(S);
  const lead = alive[0].p.name === 'You' ? 'You lead' : alive[0].p.name + ' leads';
  el.className = final ? 'final' : '';
  el.innerHTML = `<div class="rbar">${alive.map((x) => `<span style="flex:${x.v / tot};background:${x.p.color}" title="${esc(x.p.name)} ${fmt(x.v)}"></span>`).join('')}</div><span class="rtx">${gap < 50 ? 'Neck and neck!' : esc(lead) + ' by ' + fmt(gap)}${H.lastRound(S) ? ' \u00b7 final round' : left > 0 ? ' \u00b7 ' + left + ' to go' : ''}</span>`;
}
function renderAll() { renderPot(); renderRace(); renderCells(); renderPlayers(); setDice(S.dice, false); renderActs(); renderSpot(); renderFeed(); renderTicker(); }
// isHuman means 'played on this phone'. Online, other people's seats count as remote.
const isHuman = (k) => !!(S && k != null && S.players[k] && S.players[k].kind !== 'bot' && (!NET || NET.me === k));
const isBot = (k) => !!(S && k != null && S.players[k] && S.players[k].kind === 'bot');
const humans = () => S.players.filter((p) => p.kind !== 'bot' && !p.out).length;

// Ends a quiet turn by itself after a short countdown. Any tap stops it.
let autoEndT = 0;
function stopAutoEnd() { if (autoEndT) { clearInterval(autoEndT); autoEndT = 0; const x = $('#acts [data-k="end"] span'); if (x) x.textContent = 'End turn'; } }
addEventListener('pointerdown', (e) => { if (autoEndT && !(e.target.closest && e.target.closest('[data-k="end"]'))) stopAutoEnd(); }, true);
function autoEnd(btn) {
  stopAutoEnd();
  let n = 4;
  const sp = btn.querySelector('span');
  const tickF = () => {
    if (!S || S.phase !== 'end' || busy || modal.classList.contains('show') || !document.body.contains(btn)) { stopAutoEnd(); return; }
    n -= 1;
    if (n <= 0) { stopAutoEnd(); act(H.endTurn); return; }
    if (sp) sp.textContent = 'End turn (' + n + ')';
  };
  if (sp) sp.textContent = 'End turn (' + n + ')';
  autoEndT = setInterval(tickF, 1000);
}
// What the odds would be with the shortcut in hand, so using it is a real choice.
const viaCut = () => { const p = S.players[S.turn]; if (p.item !== 'shortcut' || S.boost) return null; const s = clone(S); s.boost = 3; return H.dangers(s, S.turn); };
const pctOf = (r) => (r ? Math.max(1, Math.round(r.chance / 36 * 100)) : 0) + '%';
const dangerMsg = (risk) => G3 && risk.chance < ALARM ? 'Small risk: ' + chanceText(risk) + ' chance to pay ' + fmt(risk.max) : G3 ? (humans() > 1 ? S.players[S.turn].name + ', d' : 'D') + 'anger! ' + chanceText(risk) + ' chance to pay ' + (risk.at.length > 1 ? 'up to ' : '') + fmt(risk.max) : (humans() > 1 ? S.players[S.turn].name + ', danger' : 'Danger') + ' ahead: ' + chanceText(risk) + ' chance of paying ' + (risk.at.length > 1 ? 'up to ' : '') + fmt(risk.max);
function renderActs() {
  stopAutoEnd();
  const a = $('#acts'); if (!a) return;
  a.innerHTML = '';
  if (allOut()) { const b0 = document.createElement('button'); b0.className = 'big'; b0.dataset.k = 'skip'; b0.textContent = 'Skip to the results'; b0.onclick = () => { Snd.click(); skipToEnd(); }; a.appendChild(b0); if (G3) { dock3(a); if (!busy) msg('You are out. Watch the rest, or skip ahead.'); } return; }
  if (!S || (busy && !early) || S.phase === 'over') { if (G3) insets3(); return; }
  const p = S.players[S.turn];
  if (S.phase === 'auction') {
    const k = H.aucBidder(S);
    if (!isHuman(k)) { msg('Auction for ' + H.SQ[S.auc.i].name + (isBot(k) ? '...' : ': waiting for ' + S.players[k].name)); return; }
    msg((humans() > 1 ? S.players[k].name + ': your bid' : 'Your bid') + ' for ' + H.SQ[S.auc.i].name);
    const b0 = document.createElement('button'); b0.className = 'big go'; b0.dataset.k = 'auction'; b0.textContent = 'Open auction'; b0.onclick = () => { Snd.click(); auctionSheet(); }; a.appendChild(b0);
    return;
  }
  if (S.phase === 'coe') {
    const k = H.coeBidder(S);
    if (!isHuman(k)) { msg('COE bidding war: ' + (isBot(k) ? S.players[k].name + ' is bidding in secret...' : 'waiting for ' + S.players[k].name + ' to bid')); return; }
    msg((humans() > 1 ? S.players[k].name + ': your' : 'Your') + ' secret COE bid');
    const c0 = document.createElement('button'); c0.className = 'big go'; c0.dataset.k = 'coe'; c0.textContent = 'Place secret bid'; c0.onclick = () => { Snd.click(); coeSheet(); }; a.appendChild(c0);
    return;
  }
  if (S.phase === 'deal' && S.proposal && isHuman(S.proposal.to)) {
    msg(S.players[S.proposal.from].name + ' wants to make a deal with ' + (humans() > 1 ? S.players[S.proposal.to].name : 'you'));
    const d0 = document.createElement('button'); d0.className = 'big go'; d0.dataset.k = 'offer'; d0.textContent = 'See the offer'; d0.onclick = () => { Snd.click(); proposalSheet(); }; a.appendChild(d0);
    return;
  }
  if (S.phase === 'deal' && S.proposal && !isHuman(S.proposal.to)) { msg('Waiting for ' + S.players[S.proposal.to].name + ' to answer the deal...'); return; }
  if (!isHuman(S.turn)) { msg(isBot(S.turn) ? (G3 ? '' : p.name + ' is thinking...') : 'Waiting for ' + p.name + '...'); return; }
  const b = (label, fn, cls = '', dis = false, key = '', icon = '') => { const x = document.createElement('button'); x.innerHTML = (icon ? Art.ui(icon) : '') + '<span>' + esc(label) + '</span>'; x.className = cls; x.disabled = dis; if (key) x.dataset.k = key; x.onclick = () => { Snd.click(); if (busy && early) { queued = fn; early = false; renderActs(); rush(); return; } fn(); }; a.appendChild(x); return x; };
  const extras = () => { b('Property', manage, 'sm', false, 'prop', 'house'); b('Trade', trade, 'sm', false, 'trade', 'swap'); if (S.luck && H.luckOpen(S, S.turn)) { const n = p.jail ? 0 : spinsOf(S.turn); b(G3 ? 'Jackpot' : 'Jackpot & 4D', luckSheet, 'sm luckB' + (n ? ' glow' : ''), false, 'luck', 'slot'); if (n) $('#acts .luckB').insertAdjacentHTML('beforeend', `<em>${n}</em>`); } };
  const sabBtn = (pl) => { const n = (pl.sabs || []).filter((x) => !H.SABS[x].passive).length; if (n) { const x = b(G3 ? 'Sabotage' : 'Sabotage (' + n + ')', sabSheet, 'sm sab', false, 'sab', 'bomb'); if (G3) x.insertAdjacentHTML('beforeend', `<em>${n}</em>`); } };
  if (S.phase === 'stall') {
    msg('MRT breakdown! Take a Grab or wait for the train?');
    b('Grab ' + fmt(H.GRAB), () => act(H.stallChoice, true), 'big go', p.cash < H.GRAB, 'grab', 'taxi');
    b('Wait +' + fmt(H.WAIT_PAY), () => act(H.stallChoice, false), 'big', false, 'wait', 'train');
    dock3(a); return;
  }
  if (S.phase === 'roll') {
    if (p.jail) {
      msg((humans() > 1 ? p.name + ', you are' : 'You are') + ' in Tekong. Roll doubles to book out.');
      b('Roll doubles', () => act(H.roll), 'big go', false, 'roll', 'die');
      b('Pay ' + fmt(H.bailFor(S, S.turn)), () => act(H.jailPay), 'sm', p.cash < H.bailFor(S, S.turn), 'bail', 'key');
      if (p.free) b('Use letter', () => act(H.jailCard), 'sm', false, 'letter', 'letter');
    } else {
      const risk = dangerNow();
      msg(risk ? dangerMsg(risk) : S.again ? 'Doubles! Roll again.' : (humans() > 1 ? p.name + ', tap Roll' : 'Your turn, tap Roll'), risk && risk.chance >= ALARM);
      b(S.again ? 'Roll again' : 'Roll', () => act(H.roll), 'big go' + (risk && risk.chance >= ALARM ? ' hot' : ''), false, 'roll', 'die');
      if (p.item && p.item !== 'shield') b(cutLabel(p, risk), () => act(H.useItem), 'sm item', false, 'item', ITEM_ICON[p.item]);
    }
    sabBtn(p);
    extras();
  } else if (S.phase === 'end') {
    if (S.again) {
      const risk = dangerNow();
      msg(risk ? 'Doubles! ' + dangerMsg(risk) : 'Doubles! Roll again.', risk && risk.chance >= ALARM);
      b('Roll again', () => act(CMD_X.rollAgain), 'big go' + (risk && risk.chance >= ALARM ? ' hot' : ''), false, 'roll', 'die');
      if (!p.jail && p.item && p.item !== 'shield') b(cutLabel(p, risk), () => act(CMD_X.itemAgain), 'sm item', false, 'item', ITEM_ICON[p.item]);
    }
    else {
      const eb = b('End turn', () => act(H.endTurn), 'big', false, 'end');
      msg('All done? Tap End turn.');
      if (prefs.autoEnd !== false && !p.sabs?.some((x) => !H.SABS[x].passive)) autoEnd(eb);
    }
    sabBtn(p);
    extras();
  } else if (S.phase === 'buy') {
    const q = H.SQ[p.pos], price = H.priceFor(S, S.turn, q.i), can = p.cash >= price;
    const r0 = q.type === 'prop' ? r10(H.deedRent(S, q.i, 0) * finalFactor()) : q.type === 'mrt' ? r10(H.MRT_RENT[1] * finalFactor()) : 0;
    msg(can ? 'Buy ' + q.name + '? Others pay you ' + (r0 ? fmt(r0) + ' or more' : 'rent') + ' when they land here.' : 'Not enough cash for ' + q.name + '. Mortgage something, or tap Pass.');
    tip('buy', can ? 'Buy places you land on. Anyone who lands there later pays you rent.' : 'Short of cash? Tap Property to mortgage something, or just Pass.');
    b('Buy ' + fmt(price), () => act(H.buy), 'big go', !can, 'buy');
    b(S.auctions ? 'Pass to auction' : 'Pass', () => act(H.decline), 'sm', false, 'pass');
    b('Details', () => showBuy(), 'sm', false, 'offer');
    if (!can) b('Property', () => manage(), 'sm', false, 'prop', 'house');
  } else if (S.phase === 'choose') {
    msg('Pick one of your two rolls.');
    b('See both rolls', chooseSheet, 'big go', false, 'choose', 'die');
  } else if (S.phase === 'pick') {
    msg('Makan break! Pick an ang bao.');
    b('Pick ang bao', pickSheet, 'big go', false, 'pick');
  } else if (S.phase === 'big') {
    b('Go big or go home?', bigSheet, 'big go', false, 'big');
    msg('You won ' + fmt(S.big.win) + '. Go big or go home?');
  } else if (S.phase === 'gamble') {
    b('See the lobang', gambleSheet, 'big go', false, 'gamble');
  } else if (S.phase === 'debt') {
    b('Raise cash', debtSheet, 'big go', false, 'debt');
  }
  dock3(a);
}
// Over the city: one big button in the middle, the tools as tiles on both sides, anything else in a row above.
function dock3(a) {
  if (!G3) return;
  const ORDER = ['prop', 'trade', 'luck', 'sab'], bs = [...a.children], key = (b) => b.dataset.k, tools = bs.filter((b) => ORDER.includes(key(b))).sort((x, y) => ORDER.indexOf(key(x)) - ORDER.indexOf(key(y))), main = bs.filter((b) => b.classList.contains('big')), also = bs.filter((b) => !tools.includes(b) && !main.includes(b));
  const box = (c, list) => { const d = document.createElement('div'); d.className = c; list.forEach((x) => d.appendChild(x)); return d; };
  a.innerHTML = '';
  if (also.length) a.appendChild(box('also', also));
  main.forEach((b) => b.classList.toggle('two', b.textContent.length > 8));
  // The same number of tiles on both sides of the big button. "See board" fills the gap, or floats above when there is none.
  if (main.length === 1 && tools.length && tools.length % 2) { const s = document.createElement('button'); s.className = 'sm'; s.dataset.k = 'board'; s.innerHTML = Art.ui('eye') + '<span>Board</span>'; s.setAttribute('aria-label', 'See the whole board'); s.onclick = () => { Snd.click(); seeBoard(); }; tools.push(s); }
  bodyC.toggle('eyeIn', tools.some((b) => key(b) === 'board'));
  if (main.length === 1 && tools.length) { const n = Math.ceil(tools.length / 2); a.appendChild(box('dock', [box('dl', tools.slice(0, n)), main[0], box('dr', tools.slice(n))])); }
  else { if (main.length) a.appendChild(box('mains', main)); if (tools.length) a.appendChild(box('also', tools)); }
  insets3();
}

// ---------------- Event playback ----------------
function chipPos(k) {
  const el = $('#pl' + k);
  if (el) { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top }; }
  const tk = $('#t' + k);
  if (tk) { const t = tk.getBoundingClientRect(); return { x: t.left + t.width / 2, y: t.top }; }
  return { x: innerWidth / 2, y: innerHeight / 2 }; // the board is gone (back at the home screen)
}
function floatText(k, text, color) {
  const at = G3 && c3('screen', k), big = text.length > 8 ? 'tag2' : '';
  if (!G3) { const { x, y } = at && at.on ? { x: at.x, y: at.y - 26 } : chipPos(k); floatXY(x, y, text, color, big); return; }
  const hud = $('#hudT'), low = (hud ? hud.getBoundingClientRect().bottom : 150) + 92, card = chipPos(k); // it rises 62 px: start low enough to end under the bar
  if (at && at.on && at.y - 26 > low) floatXY(at.x, at.y - 26, text, color, big); else floatXY(card.x, low, text, color, big);
}
let banT = 0;
function hideBanner() { clearTimeout(banT); const b = $('#banner'); if (b) b.className = ''; }
const LOOKB = { 'Auction!': ['stamp', 'gavel'], 'Sold!': ['stamp', 'gavel'], 'COE bidding war!': ['stamp', 'taxi'], 'Kena ICT!': ['army', 'army'], 'GG!': ['gg', ''], 'JACKPOT!': ['jack', 'slot'], 'Huat Hour!': ['neon', ''], 'Estate Boss!': ['boss', 'crown'], 'MRT Tycoon!': ['boss', 'train'], 'Tower up!': ['rise', 'tower'], 'Taxman Visit!': ['stamp', 'receipt'], 'Report to IRAS!': ['stamp', 'receipt'], 'HENG AH!': ['dash', ''], 'SO CLOSE!': ['dash', ''], 'Reverse Uno lah!': ['dash', 'swap'], 'Double Payday!': ['rays', 'coin'], 'Kena con!': ['gg', ''] };
function calm3() {
  const b = c3('calmBox'); if (b && b.w > 120 && b.h > 70) return b;
  const t = $('#hudT'), y = (t ? t.getBoundingClientRect().bottom : 60) + 14; return { x: 12, y, w: innerWidth - 24, h: Math.max(110, innerHeight * 0.24) };
}
function banner(text, sub, kind, amt) {
  const b = $('#banner'), am = b.querySelector('i'), t = b.querySelector('b'), ic = b.querySelector('u'), lk = LOOKB[text] || [kind === 'huat' && amt ? 'rays' : '', ''];
  if (/^huat ah!$/i.test(text)) text = 'HUAT AH!';
  if (G3) tipHold(); talkOff(); toastOff(); b.className = ''; void b.offsetWidth;
  am.style.display = amt ? '' : 'none'; if (amt) { am.textContent = fmt(0); countUp(am, amt, 120, 700 / Math.min(prefs.speed, 4)); }
  t.textContent = text; b.querySelector('span').textContent = sub || ''; b.querySelector('span').style.display = sub ? '' : 'none';
  if (ic) { ic.innerHTML = G3 && lk[1] ? Art.ui(lk[1]) : ''; ic.style.display = G3 && lk[1] ? '' : 'none'; }
  const long = (sub || '').length > 28;
  clearTimeout(banT); banT = setTimeout(() => b.classList.add('bye'), Math.max(900, (amt ? 2250 : kind === 'heng' || kind === 'close' ? 1400 : long ? 2600 : 1500) / Math.min(prefs.speed, 3)));
  if (G3) {
    const r = calm3(), side = innerWidth > innerHeight && innerHeight <= 520, room = r.h - (amt ? 78 : 0) - (sub ? 46 : 0) - (lk[1] ? 50 : 0), w = innerWidth - 32;
    b.style.cssText = `left:16px;top:${r.y}px;width:${w}px;height:${r.h}px`; t.className = '';
    const px = Math.max(38, Math.min(w * (side ? 0.8 : 1.62) / Math.max(5, text.length), room * 1.05, lk[0] === 'stamp' ? 88 : 150)); t.style.fontSize = px + 'px';
    const most = lk[0] === 'stamp' ? Math.min(w - 34, 460) : w - 14; if (t.offsetWidth > most) t.style.fontSize = Math.floor(px * most / t.offsetWidth) + 'px'; // never past the edges, tilt included
    const hud = $('#hudT'), low = (hud ? hud.getBoundingClientRect().bottom : 0) + 8 + t.offsetWidth * 0.06, tall = [...b.children].reduce((a, x) => a + (x.offsetHeight || 0) + 8, 0), y0 = r.y + (r.h - tall) / 2; // and never over the top bar
    if (y0 < low) { b.style.top = low + 'px'; b.style.height = tall + 'px'; }
  } else { b.style.cssText = ''; t.style.fontSize = ''; t.className = text.length > 13 ? 'vlong' : text.length > 7 ? 'long' : ''; }
  document.querySelectorAll('.float').forEach((f) => f.remove());
  b.className = 'show ' + (kind || '') + (lk[0] ? ' k-' + lk[0] : '');
  if (G3) msg('');
  if (kind === 'huat') { Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); }
  else if (kind === 'heng') { Snd.heng(); FX.burst(innerWidth / 2, innerHeight / 2, 26, 'confetti'); }
  else if (kind === 'good') { Snd.good(); if (!G3) FX.burst(innerWidth / 2, innerHeight / 2, 50, 'confetti'); }
  else Snd.bad();
}
// Small news: a slip of paper at the top, not a slam. In the flat board it is still a banner.
function slip(icon, title, text, kind) {
  if (!G3) { banner(title, text, kind || 'good'); return; }
  talkOff(); const el = $('#slip'); clearTimeout(slip.t); el.className = ''; void el.offsetWidth;
  el.innerHTML = `<i>${Art.ui(icon)}</i><span><b>${esc(title)}</b>${text ? ' ' + esc(text) : ''}</span>`; el.className = 'on ' + (kind || 'good');
  if (kind === 'bad') Snd.pay(); else if (kind === 'huat') Snd.coins(); else Snd.card();
  slip.t = setTimeout(() => el.classList.remove('on'), Math.max(1500, (1100 + (title + text).length * 26) / Math.min(prefs.speed, 2.5)));
}
function toastOff() { clearTimeout(slip.t); const s = $('#slip'), t = $('#toast'); if (s) s.className = ''; if (t) t.classList.remove('on'); }
// A staged scene in the city: the two pieces act it out. Resolves when the acting is done.
const act3 = (type, o, ms = 3400) => { if (!G3 || !window.City || !City.moment) return null; const p = c3('moment', type, o); if (!p || !p.then) return null; theirs = true; view3 = 'moment'; rushHint(); return onStage(hold3(p, ms)); };
// While something is acted out the bottom bar is gone, so 'Tap to skip' never sits on a button. next() always brings it back.
let stageNo = 0;
function onStage(p) { const n = ++stageNo; bodyC.add('acting'); p.then(() => { if (n === stageNo) bodyC.remove('acting'); }); return p; }
function shake(n = 0.35) { if (G3) c3('shake', n); const a = $('#stage'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
function growAt(i) { if (G3) { boom3(i, 26); return; } const c = $('#c' + i); if (!c) return; c.classList.remove('grow'); void c.offsetWidth; c.classList.add('grow'); const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.bottom - 6, 8, 'confetti'); }
function pulse(i) { if (G3) { c3('pulse', i); return; } const c = $('#c' + i); if (!c) return; c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); }
function hl(i) { if (G3) { c3('highlight', i); return; } board.querySelectorAll('.cell.hl').forEach((c) => c.classList.remove('hl')); if (i >= 0) { const c = $('#c' + i); if (c) c.classList.add('hl'); } }

let lastRent = null;
const BIG_LINES = ['Walao eh, I pay you rent until can buy another house already.', 'There goes my retirement. And my children\'s retirement.', 'Can I pay in NTUC vouchers?', 'Better I go and stay in Johor.', 'Aiyo, my CPF crying now.'];
// Big rent gets a moment: lights on the square, the slam, money flying from payer to landlord, both react.
async function bigRent(e) {
  const from = $('#pl' + e.p), to = $('#pl' + e.to), c = $('#c' + e.i);
  const huge = e.pain > 1, me = isHuman(e.p), mine = isHuman(e.to) && !me, names = S.players;
  e.shown = huge || me || mine;
  if (e.shown) {
    if (G3 && mine) { STAGE = null; lightsOff(); STAGE = { risk: { at: [{ i: e.i }], pain: 0, hit: true }, p: e.p }; } // your own payday: no red light
    else if (!STAGE || G3) { STAGE = { risk: { at: [{ i: e.i }], pain: e.pain || 1, hit: true }, p: e.p }; lightsOn(STAGE.risk, true); }
    if (huge || G3) camera(e.i, 1.24);
    Snd.heart(0.55); msg('Uh oh... ' + H.SQ[e.i].name + ' belongs to ' + (names[e.to].name === 'You' ? 'you' : names[e.to].name) + '!', !mine);
    await W(G3 ? (me || mine ? 650 : 420) : huge ? 600 : 350);
  }
  const scene = G3 && (me || mine) ? act3(mine ? 'huat' : 'walao', mine ? { k: e.to, to: e.p, i: e.i, amt: e.amt } : { k: e.p, to: e.to, i: e.i, amt: e.amt }) : null;
  if (G3 && e.shown) { face(e.p, 'cry'); face(e.to, mine ? 'win' : 'smug'); if (!scene) c3('pay', e.p, e.to, Math.min(90, 26 + e.amt / 60)); Snd.coins(); await W(scene ? 950 : 350); } // see it happen, then the word
  Snd.slam(); shake(huge ? 0.6 : 0.35); pulse(e.i); if (me || mine) buzz(huge ? [90, 50, 200] : 90);
  if (G3) { if (!e.shown) c3('pay', e.p, e.to, 20); boom3(e.i, huge ? 90 : 50, ['#ffc93c', '#ff5a4a']); }
  else if (from && to) {
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (let n = 0; n < (huge ? 14 : 7); n++) setTimeout(() => flyCoin(a.left + a.width / 2, a.top + a.height / 2, b.left + b.width / 2, b.top + b.height / 2), n * 60);
  } else if (c) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 40, 'coin'); }
  if (!G3) Snd.coins(); else if (e.shown) { lightsOff(); c3('highlight', e.i); } // the slam carries the amount, so the red price tag goes
  if (e.shown) {
    const place = H.SQ[e.i].name;
    if (mine) banner('HUAT AH!', names[e.p].name + ' pays you for ' + place, 'huat', e.amt);
    else banner('WALAO!', me ? 'You pay ' + (names[e.to].name === 'You' ? 'yourself' : names[e.to].name) + ' for ' + place : names[e.p].name + ' pays ' + names[e.to].name, 'bad', e.amt);
  }
  if (!me) botTalk(e.p, BIG_LINES[Math.floor(Math.random() * BIG_LINES.length)], 'paidRent');
  else if (!isHuman(e.to)) setTimeout(() => botSay(e.to, 'gotRent', true), 900 / prefs.speed);
  await W(e.shown ? (me || mine ? (huge ? 1900 : 1500) : 1150) : 350); if (scene) await scene;
  stageOff();
}
function flyCoin(x0, y0, x1, y1) {
  const d = document.createElement('div');
  d.className = 'flycoin'; d.style.left = x0 + 'px'; d.style.top = y0 + 'px';
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = `translate(${x1 - x0}px,${y1 - y0}px) scale(.7)`; d.style.opacity = '.2'; });
  setTimeout(() => d.remove(), 900);
}
// The walk in 3D: one hop per square with the camera behind, and the last steps of a tense roll slow and close.
let kenaAt = null, kenaK = 0; // where the MP came knocking, and for whom
async function walk3(e) {
  const me = isHuman(e.p);
  if (!e.direct && e.from >= 0 && prefs.watch === false && !me) {
    disp.pos[e.p] = e.to; placeAll(); hl(e.to); Snd.step(); await W(450); c3('hideDice'); if (STAGE && !STAGE.risk.hit) await stageMiss(); return;
  }
  if (e.from < 0 && e.to === H.TEKONG && me && window.City && City.moment) { stageOff(); kenaK = e.p; kenaAt = disp.pos[e.p]; disp.pos[e.p] = at3[e.p] = e.to; return; }
  if (e.direct || e.from < 0) {
    stageOff(); look3('wide', { k: e.p }); Snd.card(); disp.pos[e.p] = at3[e.p] = e.to; await hold3(c3('fly', e.p, e.to), 900); c3('seat'); hl(e.to); if (me) look3('follow', { k: e.p }); await W(250); return;
  }
  const show = STAGE && STAGE.p === e.p && !STAGE.walked ? STAGE : null; if (show) show.walked = true;
  let k = e.from, left = e.back ? (e.from - e.to + H.N) % H.N : (e.to - e.from + H.N) % H.N;
  look3(me ? 'follow' : 'wide', { k: e.p }); c3('hideDice');
  while (k !== e.to) {
    k = e.back ? (k - 1 + H.N) % H.N : (k + 1) % H.N; left--;
    const tense = show && left < 3, huge = show && show.risk.pain > 1; let ms = me ? 215 : 130;
    if (tense) { ms = (huge ? [620, 540, 440] : [430, 380, 330])[left]; look3('close', { k: e.p }); Snd.heart(huge ? 0.5 - left * 0.08 : 0.34); }
    Snd.step(tense ? 1.5 - left * 0.17 : 1); disp.pos[e.p] = at3[e.p] = k;
    const h = c3('hop', e.p, k, ms, tense ? 0.8 : 0.5); if (h) await hold3(h, ms); else await W(ms);
  }
  c3('seat'); c3('faceCam', e.p); c3('hideDice'); hl(e.to);
  if (show && !show.risk.hit) { await stageMiss(); return; }
  await W(show ? 120 : me ? 260 : 90);
}
let lastOut = 0; // who went bankrupt last
const lastCash = (ev, e, k) => { let v = 0; for (const x of ev) { if (x === e) break; if (x.t === 'cash' && x.p === k && x.d > 0) v = x.d; } return v; };
async function play(ev) {
  lastRent = null;
  if (G3) { PEND3 = new Map(); ev.forEach((e) => { if (e.t === 'build') { if (!PEND3.has(e.i)) PEND3.set(e.i, []); PEND3.get(e.i).push({ lvl: e.lvl, down: !!e.down }); } }); }
  msgK = null; if (G3) msg('');
  carry(ev);
  try { await playAll(ev); } finally { PEND3 = null; fastNow = false; msgK = null; pace3(); }
}
async function playAll(ev) {
  const id = runId;
  for (const e of ev) {
    if (id !== runId || !S) return;
    if (e.p != null && e.p >= 0) msgK = e.p;
    fastNow = routine(e); pace3();
    if (G3 && e.t !== 'dice' && e.t !== 'move') lightsOff(); // one show at a time
    switch (e.t) {
      case 'dice': if (e.risk) await stageOn(e); else if (H.lastRound(S) && !fastNow) { msg(S.players[e.p].name + ' rolls in the final round...'); Snd.drumroll(0.8); await W(850); } if (G3) { look3(isHuman(e.p) ? 'follow' : 'wide', { k: e.p }); if (!e.risk) { clearTags(); msg(H.say(S.players[e.p].name, 'roll') + '...'); } c3('setDice', isHuman(e.p) ? worn().dice : 'classic'); Snd.dice(); await hold3(c3('roll', e.d), 1110); } else { Snd.dice(); setDice(e.d, true); } msg(S.players[e.p].name + ' rolled ' + (e.d[0] + e.d[1]) + (e.d[0] === e.d[1] ? ', doubles!' : '')); feed('Rolled ' + (e.d[0] + e.d[1]) + (e.d[0] === e.d[1] ? ' (doubles)' : ''), e.p); await W(G3 ? (isHuman(e.p) ? 380 : 260) : isHuman(e.p) ? 650 : 850); break;
      case 'move': {
        if (G3) { await walk3(e); break; }
        if (!e.direct && e.from >= 0 && prefs.watch === false && !isHuman(e.p)) { disp.pos[e.p] = e.to; placeAll(); placeTok(e.p, true); hl(e.to); renderSpot(e.p); Snd.step(); await W(450); if (STAGE && !STAGE.risk.hit) await stageMiss(); break; }
        if (e.direct || e.from < 0) { stageOff(); disp.pos[e.p] = e.to; placeAll(); placeTok(e.p, true); renderSpot(e.p); Snd.step(); await W(350); break; }
        let k = e.from;
        const show = STAGE && STAGE.p === e.p && !STAGE.walked ? STAGE : null;
        if (show) show.walked = true;
        const quick = !show && !isHuman(e.p); // quiet bot walks are brisk, so the tense ones stand out
        let left = e.steps || 0;
        while (k !== e.to) {
          k = e.back ? (k - 1 + H.N) % H.N : (k + 1) % H.N;
          left--;
          disp.pos[e.p] = k; placeTok(e.p, true);
          if (show && left < 3) { // the last steps: slower, higher, closer
            const huge = show.risk.pain > 1;
            Snd.step(1.5 - left * 0.17); if (huge) { Snd.heart(0.5 - left * 0.08); camera(k, 1.2 - left * 0.04); }
            await W((huge ? [620, 520, 380] : [380, 320, 270])[Math.max(0, left)]);
          } else { Snd.step(); await W(quick ? 150 : 220); }
          if (show) { const c = $('#c' + k); if (c && k !== e.to && c.classList.contains('deadly')) c.classList.add('past'); }
        }
        placeAll(); hl(e.to); renderSpot(e.p);
        if (show && !show.risk.hit) { await stageMiss(); break; }
        await W(show ? 150 : quick ? 320 : 450); break;
      }
      case 'cash': {
        disp.cash[e.p] += e.d;
        if (TALKING && TALKING.k === e.p && /^(heng|paidRent|lost)$/.test(TALKING.kind || '') && e.d > 0) talkOff(); // the joke must fit what is happening now
        if (e.reason === 'Lease income') feed('Lease income +' + fmt(e.d), e.p);
        if (Math.abs(e.d) > 0) { if (!(G3 && lastRent && lastRent.shown && (e.p === lastRent.p || e.p === lastRent.to))) floatText(e.p, (e.d > 0 ? '+' : '-') + fmt(Math.abs(e.d)), e.d > 0 ? '#16a34a' : '#c8102e'); if (G3 && Math.abs(e.d) >= 300 && !(lastRent && (e.p === lastRent.p || e.p === lastRent.to))) c3('pay', e.d > 0 ? null : e.p, e.d > 0 ? e.p : null, Math.min(40, 8 + Math.abs(e.d) / 60)); e.d > 0 ? (e.d >= 500 ? Snd.coins() : Snd.coin()) : Snd.pay(); }
        renderPlayers(); await W(220); break;
      }
      case 'banner': {
        if (e.shake && lastRent && lastRent.shown) break; // the big-rent show already said it
        const me = isHuman(S.turn), txt = String(e.text), amt = lastCash(ev, e, S.turn);
        if (e.payday && me) tip('payday', e.jackpot ? 'Landing right on Payday pays double. Huat!' : 'You collect ' + fmt(H.PAYDAY) + ' every time you pass Payday. Land right on it for double!');
        if (!G3) {
          if (e.shake && lastRent && !isHuman(lastRent.p) && isHuman(lastRent.to)) banner('HUAT AH!', H.say(S.players[lastRent.to].name, 'collect') + ' ' + fmt(lastRent.amt) + ' rent', 'huat');
          else { banner(e.text, e.sub, e.kind); if (e.shake) shake(); if (e.kind === 'huat') botSay(S.turn, 'huat'); }
          await W(1150); break;
        }
        if (e.shake) break; // small rent: the message already says who paid whom
        if (txt === 'Kena ICT!') { const kk = kenaAt != null ? kenaK : S.turn; face(kk, 'sad'); const sc = kenaAt != null ? act3('tekong', { k: kk, i: kenaAt }, 5600) : null; kenaAt = null; await W(sc ? 900 : 200); banner(txt, e.sub, 'bad'); await W(1300); if (sc) await sc; at3[kk] = null; put3(); if (me) tip('tekong', 'Stuck in Tekong: roll doubles or pay ' + fmt(H.bailFor(S, S.turn)) + ' to get out.'); break; }
        if (txt === 'GG!') { const sc = act3('bankrupt', { k: e.p != null ? e.p : lastOut }); await W(sc ? 900 : 200); banner(txt, e.sub, 'bad'); await W(1500); if (sc) await sc; break; }
        if (/Book out|Exempted/.test(txt)) { face(S.turn, 'happy'); const sc = act3('bookout', { k: S.turn }); slip('key', txt, e.sub, 'good'); await W(850); if (sc && me) await sc; break; }
        if (e.payday && !e.jackpot) { face(S.turn, 'happy'); slip('coin', txt, e.sub, 'huat'); await W(me ? 650 : 300); break; }
        if (me && (e.jackpot || amt >= 1000)) { face(S.turn, 'win'); const sc = act3('huat', { k: S.turn, amt }); await W(350); banner(e.jackpot ? txt : 'HUAT AH!', e.jackpot ? e.sub : '', 'huat', e.jackpot ? 0 : amt); await W(1400); if (sc) await sc; break; }
        slip(e.kind === 'bad' ? 'receipt' : 'coin', txt, e.sub, e.kind); if (e.kind === 'huat') botSay(S.turn, 'huat'); await W(700); break;
      }
      case 'set': {
        if (isHuman(e.p)) note3('set');
        const isM = e.g === 'MRT', gname = isM ? 'all 4 MRT lines' : H.GROUPS[e.g].name;
        renderCells();
        const cells = isM ? H.SQ.filter((x) => x.type === 'mrt').map((x) => x.i) : H.GROUP_SQ[e.g];
        const scE = G3 ? act3('estate', { k: e.p, i: cells[Math.floor(cells.length / 2)] }, 5200) : null; if (G3) { if (!scE) look3('over'); FX3(4); }
        cells.forEach((i, n) => setTimeout(() => { pulse(i); if (G3) boom3(i, 30); const c = $('#c' + i); if (c) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 14, 'coin'); } }, n * 120));
        if (G3) await W(isHuman(e.p) ? 650 : 350); banner(isM ? 'MRT Tycoon!' : 'Estate Boss!', H.say(S.players[e.p].name, 'own') + ' ' + gname + '. Rent doubled!', 'huat');
        feed((isM ? 'MRT Tycoon: owns ' : 'Estate Boss: owns ') + gname, e.p);
        botSay(e.p, 'boss', true); face(e.p, 'win');
        if (isHuman(e.p)) tip('set', 'Owning the whole set doubles its rent. Tap Property to build storeys for even more.');
        await W(G3 && !isHuman(e.p) ? 950 : 1500); if (scE) await scE; else if (G3 && isHuman(e.p) && cells.length) { look3('tile', { i: cells[Math.floor(cells.length / 2)] }); await W(1100); } break; // admire it for a second
      }
      case 'mini': await miniShow(e); break;
      case 'news': Snd.news(); feed('News: ' + e.head); tip('news', 'News hits every 3 rounds. The news bar shows what it changed.'); if (G3) { const g = (H.NEWS[e.idx] || {}).g; look3('over'); renderCells(); if (g) c3('spotlight', g.flatMap((x) => H.GROUP_SQ[x])); } await showNews(e); c3('spotlight', null); renderTicker(); renderCells(); renderSpot(); break;
      case 'pickStart': feed('Makan break at the Hawker Centre', e.p); msg(H.say(S.players[e.p].name, 'pick') + ' an ang bao from the hawker uncle'); if (isHuman(e.p)) tip('pick', 'Hawker Centre: pick 1 of 3 ang baos. Every one has money inside, some more than others.'); break;
      case 'angpick': {
        feed('Hawker ang bao: +' + fmt(e.amt) + (e.best ? ' (the biggest one!)' : ''), e.p);
        if (!isHuman(e.p)) { await botPickShow(e); botSay(e.p, e.best ? 'huat' : 'ang'); }
        else if (e.best) banner('Jackpot ang bao!', '+' + fmt(e.amt), 'huat');
        break;
      }
      case 'item': {
        const it = H.ITEMS[e.item];
        feed('Power-up: ' + it.name, e.p);
        if (isHuman(e.p)) { await W(G3 ? 150 : 500); slip(ITEM_ICON[e.item], G3 ? it.name + '!' : 'Power-up!', G3 ? it.text : it.name + ': ' + it.text, 'good'); tip('item', 'Power-ups come from Payday. Use Shortcut or Taxman with the button ' + (G3 ? 'above' : 'next to') + ' Roll. A Rent Shield works by itself.'); await Wread(G3 ? 900 : 1300, G3 ? 900 : 2800); }
        else { floatText(e.p, 'Power-up: ' + it.name, '#7a3cc2'); await Wread(400, 1200); }
        renderPlayers();
        break;
      }
      case 'useItem': {
        const who = S.players[e.p].name;
        if (e.item === 'shortcut') { feed('Used Grab Shortcut: +3 steps next roll', e.p); Snd.good(); floatText(e.p, 'Shortcut +3', '#1f9d55'); msg(who + ' grabs a shortcut: +3 steps'); await Wread(700, 1600); }
        else {
          const to = e.to >= 0 ? S.players[e.to].name : 'nobody'; let scT = null;
          feed('Taxman Visit: ' + to + ' pays ' + fmt(e.amt), e.p);
          if (G3) { face(e.p, 'smug'); if (e.to >= 0) face(e.to, 'cry'); scT = e.to >= 0 ? act3('taxman', { k: e.to, to: e.p, amt: e.amt }) : null; if (scT) await W(700); } // the one who pays is on stage
          if (isHuman(e.to) && !isHuman(e.p)) { banner('Taxman Visit!', who + ' sent the taxman. You pay ' + fmt(e.amt) + '.', 'bad'); shake(); }
          else banner('Taxman Visit!', to + ' pays ' + who + ' ' + fmt(e.amt), 'huat');
          if (!isHuman(e.p)) botSay(e.p, 'huat');
          await Wread(1400, 2800); if (scT) await scT;
        }
        renderPlayers();
        break;
      }
      case 'shield': {
        stageOff(); face(e.p, 'smug');
        feed('Rent Shield blocked ' + fmt(e.amt) + ' rent at ' + H.SQ[e.i].name, e.p);
        pulse(e.i); floatAt(e.i, 'Shielded!', '#2f7de1');
        if (G3 || e.amt < 1000) { slip('shield', 'Rent Shield!', e.part ? 'Covers ' + fmt(e.amt) + ' of the rent. The rest is still due.' : H.say(S.players[e.p].name, 'skip') + ' ' + fmt(e.amt) + ' rent', isHuman(e.p) ? 'good' : 'bad'); if (!isHuman(e.to) && isHuman(e.p)) botSay(e.to, 'blocked', true); await W(1100); renderPlayers(); break; }
        banner('Rent Shield!', e.part ? 'Covers ' + fmt(e.amt) + ' of the rent. The rest is still due.' : H.say(S.players[e.p].name, 'skip') + ' ' + fmt(e.amt) + ' rent', isHuman(e.p) ? 'good' : 'bad');
        if (!isHuman(e.to) && isHuman(e.p)) botSay(e.to, 'blocked');
        await Wread(1200, 2400); renderPlayers();
        break;
      }
      case 'finalRound': { // the last stretch: night falls and rent doubles
        const n = e.rounds || 1, last = n > 1 ? 'Last ' + n + ' rounds' : 'Last round';
        feed('Huat Hour! ' + last + ', landing rent is 1.5x.');
        if (G3) skyWas = 'night';
        renderCells(); renderPlayers(); // night falls over the city
        Snd.news(); banner('Huat Hour!', last + ': all landing rent is 1.5x', 'huat'); shake();
        if (G3) { theirs = true; rushHint(); const show = c3('huatHour'); if (show && show.then) { view3 = 'over'; recapClose(); await onStage(hold3(show, 7000)); hideBanner(); break; } look3('over'); FX3(8); } else { const b = $('#mid').getBoundingClientRect(); FX.fireworks(6, { x: b.left, y: b.top, w: b.width, h: b.height }); }
        await W(2900);
        break;
      }
      case 'newsEnd': renderTicker(); renderCells(); break;
      case 'rumour': Snd.news(); feed('Kopitiam rumour for next round: ' + e.head); renderTicker(); slip('rumour', G3 ? 'Kopitiam rumour:' : 'Kopitiam rumour', G3 ? e.head : 'Next round: ' + e.head, 'good'); tip('rumour', 'A rumour comes one round before the news, so you can plan. The news bar shows it.'); await W(G3 ? 1300 : 2600); break;
      case 'wild': feed(e.head + ' ' + e.text, e.p); if (G3) look3(e.i != null ? 'tile' : 'over', e.i != null ? { i: e.i } : {}); await showNews({ head: e.head, text: e.text, good: e.kind !== 'cb', wild: true, kind: e.kind }); if (e.i != null) { renderCells(); pulse(e.i); } if (e.kind === 'enbloc' || e.kind === 'inherit') { Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); if (e.p != null && !isHuman(e.p)) botSay(e.p, 'huat', true); } renderPlayers(); break;
      case 'spin': await spinShow(e); break;
      case 'bigFlip': await flipShow(e); break;
      case 'bigHome': await homeShow(e); break;
      case 'fourBuy': feed('Bought 4D: ' + e.num + (e.pool ? ' (pool ' + fmt(e.pool) + ')' : ''), e.p); if (!isHuman(e.p)) { floatText(e.p, '4D ' + e.num, '#1d4e9e'); await W(250); } break;
      case 'fourDraw': await fourShow(e); break;
      case 'pot': disp.pot = e.pot; renderPot(); feed(e.why + ' feeds the jackpot: ' + fmt(e.pot)); break;
      case 'luckOpen': if (isHuman(e.p)) tip('luck', 'The jackpot machine and 4D pool are open. You have a spin to use: tap Jackpot & 4D. Every Payday gives you another.'); break;
      case 'lateSpins': feed('Huat Hour: everyone gets a free jackpot spin. ' + S.players[e.last].name + ' gets 2.'); break;
      case 'gamble': feed('Lobang: ' + e.title, e.p); if (!isHuman(e.p)) await botGambleShow(e); break;
      case 'gambleResult': {
        const nm = S.players[e.p].name;
        if (!e.yes) { feed(H.say(nm, 'play') + ' safe', e.p); msg(H.say(nm, 'play') + ' safe'); await W(500); break; }
        feed((e.won ? 'Lobang paid off: +' + fmt(e.prize) : 'Lobang flopped: -' + fmt(e.cost)), e.p);
        banner(e.won ? 'Lobang huat!' : 'Kena con!', e.text, e.won ? 'huat' : 'bad');
        if (!e.won) shake();
        face(e.p, e.won ? 'win' : 'shock');
        if (!isHuman(e.p)) botSay(e.p, e.won ? 'huat' : 'lost', true);
        await W(1900); break;
      }
      case 'card': Snd.card(); if (isHuman(e.p)) tip('card', 'Ang Bao cards are mostly good luck. Kopi Talk can go either way.'); feed((e.deck === 'ang' ? 'Ang Bao: ' : 'Kopi Talk: ') + e.text, e.p); await showCard(e); break;
      case 'rent': lastRent = e; if (isHuman(e.to)) note3('rent', e.amt); if (G3 && !e.pain && !(STAGE && STAGE.risk.hit)) c3('pay', e.p, e.to, 14); if (e.pain || (STAGE && STAGE.risk.hit)) await bigRent(e); if (isHuman(e.p)) tip('rent', 'Someone owns this place, so you pay them rent. Buy your own places to collect rent too.'); else if (isHuman(e.to)) tip('collect', 'Ka-ching! Others pay you whenever they land on your places.'); if (!isHuman(e.to)) botSay(e.to, 'gotRent'); else botSay(e.p, 'paidRent'); feed('Paid ' + fmt(e.amt) + ' rent to ' + S.players[e.to].name + ' at ' + H.SQ[e.i].name, e.p); face(e.p, e.amt >= 1500 ? 'cry' : 'shock'); face(e.to, 'money'); msg(H.say(S.players[e.p].name, 'pay') + ' ' + fmt(e.amt) + ' rent to ' + S.players[e.to].name); pulse(e.i); if (!G3) floatAt(e.i, 'Rent ' + fmt(e.amt), '#c8102e'); { const c = $('#c' + e.i); if (c && c.classList.contains('boss')) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 26, 'coin'); Snd.coins(); } } if (isHuman(e.p) || isHuman(e.to)) await W(G3 ? (e.shown ? 150 : 750) : 1100); break;
      case 'bought': {
        const q = H.SQ[e.i];
        feed('Bought ' + q.name + ' for ' + fmt(q.price), e.p); Snd.stamp(); if (G3 && isHuman(e.p)) look3('tile', { i: e.i }); { const up = renderCells(); pulse(e.i); stampAt(e.i, 'SOLD', S.players[e.p].color); if (G3) { boom3(e.i, isHuman(e.p) ? 70 : 24, [S.players[e.p].color, '#ffffff', '#ffc93c']); msg(S.players[e.p].name + ' bought ' + q.name + '!'); await hold3(up, 900); } } msg(S.players[e.p].name + ' bought ' + q.name + '!'); botSay(e.p, 'buy'); face(e.p, 'smug');
        const mine = S.own.filter((o) => o === e.p).length;
        if (isHuman(e.p) && mine === 1) { await W(450); banner('First property!', 'Huat ah, ' + S.players[e.p].name + '!', 'good'); await W(900); }
        else if (q.type === 'prop') {
          const g = H.GROUP_SQ[q.group], have = g.filter((i) => S.own[i] === e.p).length;
          if (have === g.length - 1 && g.every((i) => S.own[i] === e.p || S.own[i] < 0)) floatAt(e.i, '1 more for Estate Boss!', '#b7791f');
        }
        await W(450); break;
      }
      case 'build': {
        const o = S.own[e.i];
        { const w = PEND3 && PEND3.get(e.i); if (w) w.shift(); }
        if (e.down) { feed('Sold a storey on ' + H.SQ[e.i].name, o); Snd.pay(); renderCells(); pulse(e.i); await W(200); break; }
        feed('Built on ' + H.SQ[e.i].name, o); botSay(o, 'build'); if (G3 && view3 !== 'tile' + e.i) { look3('tile', { i: e.i }); view3 = 'tile' + e.i; await W(isHuman(o) ? 450 : 500); } { const up = renderCells(); if (e.lvl < 5) Snd.build(); await hold3(up, e.lvl === 5 ? 2400 : 700); } growAt(e.i);
        if (e.lvl === 5) {
          if (isHuman(o)) note3('tower');
          Snd.tower(); floatAt(e.i, 'Tower!', '#b7791f'); feed('Tower at ' + H.SQ[e.i].name + '! Rent ' + fmt(H.landingRent(S, e.i, 7)), o);
          if (!CITY.towers[e.i]) { CITY.towers[e.i] = 1; banner('Tower up!', (S.players[o].name === 'You' ? 'Your ' : S.players[o].name + "'s ") + H.SQ[e.i].name + ' now charges ' + fmt(H.landingRent(S, e.i, 7)), isHuman(o) ? 'huat' : 'bad'); await W(isHuman(o) ? 1300 : 800); }
        } else { if (!G3) Snd.build(); floatAt(e.i, '+1 storey', '#1f7a45'); }
        await W(260); break;
      }
      case 'mort': renderCells(); break;
      case 'trade': {
        const side = (sqs, cash) => sqs.map((i) => H.SQ[i]).map(SHORT).concat(cash ? [fmt(cash)] : []).join(' + ') || 'nothing';
        const a = S.players[e.o.from].name, z = S.players[e.o.to].name;
        const line = a + ' gave ' + side(e.o.give, e.o.cashGive) + ' to ' + (z === 'You' ? 'you' : z) + ' for ' + side(e.o.get, e.o.cashGet);
        feed(line, e.o.from); if (G3) look3('city'); renderCells(); [...e.o.give, ...e.o.get].forEach(pulse); msg(line + '.'); Snd.good(); await Wread(1100, 900); break;
      }
      case 'bankrupt': lastOut = e.p; feed('Went bankrupt', e.p); botSay(e.p, 'broke', true); face(e.p, 'dead'); S.players.forEach((o, j) => { if (j !== e.p && !o.out) face(j, 'laugh'); }); renderPlayers(); placeAll(); renderCells(); break;
      case 'log': if (/No storeys, no cooling/.test(e.text)) e.text = H.say(S.players[S.turn].name, 'pay') + ' $0. No storeys, no tax. Heng ah.'; msg(e.text); feed(e.text); if (e.noRent != null) { pulse(e.noRent); floatAt(e.noRent, 'No rent', '#2f7de1'); await W(1100); } else await W(500); break;
      case 'auction': feed('Passed on ' + H.SQ[e.i].name + ', so it goes to auction', e.p); Snd.news(); hl(e.i); pulse(e.i); if (G3) look3('tile', { i: e.i }); banner('Auction!', H.SQ[e.i].name + ' goes to the highest bidder', 'good'); tip('auction', 'Auction: everyone takes turns to raise the bid or drop out. Highest bid wins the place.'); await W(G3 ? 850 : 1100); break;
      case 'bid': aucShow(e); floatText(e.p, 'Bid ' + fmt(e.amt), '#b7791f'); Snd.coin(); feed('Bid ' + fmt(e.amt) + ' for ' + H.SQ[e.i].name, e.p); if (!isHuman(e.p) && Math.random() < 0.3) botSay(e.p, 'buy'); await W(isHuman(e.p) ? 250 : 520); break;
      case 'aucOut': aucShow(e); if (!e.broke) floatText(e.p, 'Out', '#7a6250'); feed((e.broke ? 'Not enough cash to bid' : 'Dropped out of the auction'), e.p); await W(e.broke ? 120 : 360); break;
      case 'aucEnd': {
        aucClose();
        const q = H.SQ[e.i];
        if (e.p < 0) { feed('Nobody bid. ' + q.name + ' stays for sale.'); msg('Nobody bid. ' + q.name + ' stays for sale.'); await W(700); break; }
        feed('Won the auction for ' + q.name + ' at ' + fmt(e.amt), e.p); Snd.stamp(); renderCells(); pulse(e.i); stampAt(e.i, 'SOLD', S.players[e.p].color);
        banner('Sold!', H.say(S.players[e.p].name, 'win') + ' ' + q.name + ' for ' + fmt(e.amt) + (e.amt < e.bid ? ' (Chope Master: 10% off)' : ''), isHuman(e.p) ? 'huat' : 'good');
        face(e.p, 'money'); if (!isHuman(e.p)) botSay(e.p, 'buy', true);
        await W(isHuman(e.p) ? 1300 : 800); break;
      }
      case 'choice': feed('Rolled two options to pick from', e.p); msg(H.say(S.players[e.p].name, 'roll') + ' twice and picks one'); if (!isHuman(e.p)) await botChoiceShow(e); break;
      case 'chosen': if (!isHuman(e.p)) { feed('Picked a ' + (e.d[0] + e.d[1]), e.p); face(e.p, 'think'); } break;
      case 'stallAsk': feed('MRT breakdown: Grab or wait?', e.p); msg('MRT breakdown! ' + H.say(S.players[e.p].name, 'pick') + ': Grab or wait'); face(e.p, 'sad'); Snd.bad(); break;
      case 'stall':
        if (e.grab) { feed('Took a Grab for ' + fmt(H.GRAB), e.p); Snd.pay(); slip('taxi', 'Grab!', e.text, 'good'); face(e.p, 'smug'); }
        else { feed('Waited for the train', e.p); Snd.bad(); slip('train', 'Waiting for the train.', e.text, isHuman(e.p) ? 'bad' : 'good'); face(e.p, 'angry'); }
        await W(1500); renderPlayers(); break;
      case 'tenants': feed('Tenants paid ' + fmt(e.amt), e.p); floatText(e.p, 'Tenants +' + fmt(e.amt), '#1f7a45'); Snd.coin(); if (isHuman(e.p)) tip('tenants', 'Places with storeys pay you a little rent from tenants every Payday, even if nobody lands there.'); await W(500); break;
      case 'coeStart': Snd.news(); feed('COE bidding war! Everyone bids in secret.'); banner('COE bidding war!', 'Everyone bids in secret. Top bid gets ' + fmt(H.COE_BONUS) + ' extra at each of their next ' + e.prize + ' Paydays.', 'huat'); shake(); await W(G3 ? 1300 : 1700); break;
      case 'coeBid': floatText(e.p, 'Bid sealed', '#7a3cc2'); feed('Sealed a COE bid', e.p); Snd.stamp(); await W(isHuman(e.p) ? 200 : 450); break;
      case 'coeReveal': await coeReveal(e); renderPlayers(); break;
      case 'sabGet': {
        feed('Got a sabotage card: ' + e.name, e.p);
        if (isHuman(e.p)) { await W(G3 ? 100 : 300); slip('bomb', G3 ? 'Sabotage card: ' + e.name + '.' : 'Sabotage card!', G3 ? e.text : e.name + ': ' + e.text, 'good'); tip('sab', 'Sabotage cards: tap Sabotage on your turn to play one. Mother\'s Slipper blocks one played on you.'); await Wread(G3 ? 1000 : 1400, G3 ? 1000 : 2800); }
        else { floatText(e.p, '+1 sabotage', '#7a3cc2'); face(e.p, 'smug'); }
        renderPlayers(); break;
      }
      case 'sab': {
        const who = S.players[e.p].name;
        feed(e.text, e.p); Snd.news();
        if (e.bounce) { banner('Reverse Uno lah!', e.text, isHuman(e.p) ? 'huat' : isHuman(e.to) ? 'bad' : 'good'); FX.burst(innerWidth / 2, innerHeight / 2, 18, 'coin'); face(e.p, 'smug'); face(e.to, 'shock'); if (!isHuman(e.p)) botSay(e.p, 'huat', true); }
        else if (e.blocked) { banner('Slipper block!', e.text, isHuman(e.to) ? 'good' : 'bad'); face(e.to, 'smug'); face(e.p, 'shock'); }
        else if (e.to != null && e.to >= 0) { banner(e.name + '!', e.text, isHuman(e.to) && !isHuman(e.p) ? 'bad' : 'huat'); shake(); face(e.p, 'smug'); face(e.to, 'angry'); if (!isHuman(e.p)) botSay(e.p, 'huat', true); }
        else { banner(e.name + '!', e.text, 'good'); face(e.p, 'happy'); }
        await Wread(1900, 2800); renderPlayers(); break;
      }
      case 'counter': msg(e.text); feed(e.text, e.p); face(e.p, e.add >= e.ask ? 'sad' : e.add ? 'think' : 'angry'); if (e.add) Snd.coins(); else Snd.bad(); await W(700); break;
      case 'rentOff': feed(e.text, e.p); pulse(e.i); floatAt(e.i, 'Complained!', '#2f7de1'); face(e.p, 'phew'); face(e.to, 'angry'); msg(e.text); await W(1100); break;
      case 'debt': msg(H.say(S.players[e.p].name, 'owe') + ' ' + fmt(e.amt) + ' and must raise cash.'); if (isHuman(e.p)) tip('debt', 'Not enough cash? Tap Raise cash to sell storeys or mortgage places.'); break;
      case 'turn': hl(-1); placeAll(); renderSpot(e.p); if (G3) { c3('hideDice'); players3(); look3(isHuman(e.p) ? 'follow' : 'wide', { k: e.p }); if (isHuman(e.p)) { Snd.good(); c3('faceCam', e.p); } } msg(possessive(S.players[e.p].name) + ' turn'); await W(300); break;
      case 'again': msg('Doubles! ' + H.say(S.players[e.p].name, 'roll') + ' again.'); break;
      case 'over': break;
      default: break;
    }
  }
}
function sync() { disp.cash = S.players.map((p) => p.cash); disp.pos = S.players.map((p) => p.pos); disp.pot = S.luck ? S.luck.pot : null; }

const CMD_X = {
  rollAgain: (s) => [...H.endTurn(s), ...H.roll(s)],
  itemAgain: (s) => [...H.endTurn(s), ...H.useItem(s)],
};
async function act(fn, ...args) {
  if (busy) return;
  if (isHuman(actorNow())) { recapClose(); if ($('#swap')) $('#swap').className = ''; if (G3) { spotEnd(true); if (boardOn) seeBoard(false); } }
  CITY.hold = false; free3 = false;
  if (NET && !NET.host) { netSend({ t: 'cmd', c: cmdName(fn), a: args }); busy = true; renderActs(); return; }
  const id = runId; theirs = !isHuman(actorNow()); rushing = false; busy = true; clearTags(); renderActs(); if (G3 && $('#msg').classList.contains('hot')) msg('');
  try {
    const ev = fn(S, ...args) || [];
    if (NET && NET.host) netBcast({ t: 'ev', ev, S });
    await play(ev);
  } finally {
    if (id !== runId || !S) return;
    stageOff(); busy = false; rushing = false; pace3(); sync(); renderAll(); placeAll(); save(); next();
    if (NET && NET.host) setTimeout(netDrain, 0);
  }
}
// ---------------- Everyone else's turns, all at once ----------------
// Bots play until something happens that a person should see. The quiet part is shown as one lively montage:
// pieces hop together, totals pop on their cards, and one line says what each of them did.
const person = (s, k) => k != null && k >= 0 && !!s.players[k] && s.players[k].kind !== 'bot';
const botPlays = (s, k) => k >= 0 && (!person(s, k) || !!(NET && NET.host && NET.auto === k));
function loud(ev, was, s) {
  const some = s.players.some((p) => p.kind !== 'bot' && !p.out), me = (k) => person(s, k);
  if (s.phase === 'over') return true;
  if (some && ((was.phase === 'auction' && was.auc && was.auc.in.some(me)) || was.phase === 'coe')) return true;
  return ev.some((e) => {
    switch (e.t) {
      case 'news': case 'wild': case 'finalRound': case 'set': case 'bankrupt': case 'over': return true;
      case 'build': return e.lvl === 5 && !e.down;
      case 'rent': return me(e.p) || e.pain > 1 || (me(e.to) && (e.amt >= 1000 || !!e.pain)); // small rent coming in is shown inside the montage
      case 'shield': case 'sab': case 'rentOff': case 'useItem': return me(e.p) || me(e.to);
      case 'trade': return me(e.o.from) || me(e.o.to);
      case 'proposal': return me(e.o && e.o.to);
      case 'auction': case 'coeStart': return some;
      case 'spin': return !!e.jackpot || me(e.p);
      case 'fourDraw': return e.res.some((r) => me(r.p));
      default: return false;
    }
  });
}
function stepBot(s) {
  if (s.phase === 'deal' && s.proposal) return H.answerProposal(s, false) || [];
  const k = actorOf(s), real = s.players[k].kind; s.players[k].kind = 'bot'; // a person who is away gets a bot for this turn only
  try { return H.botStep(s) || []; } finally { s.players[k].kind = real; }
}
// ---------------- Fair trades ----------------
// Two bots swapping a place that finishes a set used to decide the game before anyone could react: in 2,000 bot games it
// happened before round 4 in 7 out of 10, and that player won 3 out of 4. So bots hold such trades back until round 4,
// and from then on you may match the price first. The rules in engine.js stay as they are: a bot simply does not ask yet.
const TRADE_FROM = 4;
// The trade this bot is about to make with another bot, if it finishes a set for either of them.
function setTradeAhead(s) {
  if (s.phase !== 'roll' || s.tradeTurn === s.turns) return null;
  const c = clone(s), ev = stepBot(c), t = ev.find((e) => e.t === 'trade');
  return t && ev.some((e) => e.t === 'set') && !person(s, t.o.from) && !person(s, t.o.to) ? t.o : null;
}
// Your price to get there first: what the seller asks, and never less than the bot pays.
function matchOffer(s, o) {
  if (NET || !G3) return null; const l = s.players.map((p, k) => k).filter((k) => person(s, k) && !s.players[k].out); if (l.length !== 1) return null;
  const k = l[0], key = o.from + ':' + o.get[0]; if (!o.get.length || (s.matchNo && s.matchNo[key]) || (s.matchAt && s.round - s.matchAt < 2)) return null;
  const twin = o.give.length && H.completesFor(s, o.give, o.to), m = { from: k, to: o.to, give: [], get: o.get.slice(), cashGive: o.cashGive + o.give.reduce((v, i) => v + Math.round(H.SQ[i].price * (twin ? 2.6 : 1.1) / 50) * 50, 0), cashGet: 0 };
  for (let n = 0; n < 6; n++) { if (m.cashGive > s.players[k].cash - 500 || !H.tradeValid(s, m)) return null; const r = H.botJudge(s, m); if (r.ok) return { m, o, key, k }; m.cashGive += Math.max(50, Math.ceil((r.ask || 50) / 50) * 50); }
  return null;
}
function matchSheet(x) {
  return new Promise((res) => {
    const a = S.players[x.o.from], b = S.players[x.o.to], q = H.SQ[x.o.get[0]], pays = x.o.give.map((i) => H.SQ[i].name).concat(x.o.cashGive ? [fmt(x.o.cashGive)] : []).join(' and '), g = q.type === 'prop' ? H.GROUPS[q.group].name : 'the set', done = (v) => { closeModal(); res(v); };
    soft(false); look3('tile', { i: q.i });
    openModal(`<div class="sheet"><h2 class="sh2"><span class="tk">${Art.token(a.token)}</span><span>${esc(a.name)} wants ${esc(q.name)}<small>Get there first?</small></span></h2><div class="swapv"><div><small>${esc(nick(a.name))} offers ${esc(nick(b.name))}</small><b>${esc(pays)}</b><small>and finishes ${esc(g)}</small></div>${Art.ui('swap')}<div><small>You pay ${esc(nick(b.name))}</small><b>${fmt(x.m.cashGive)}</b><small>and ${esc(q.short)} is yours</small></div></div><p class="mgH">You have ${fmt(S.players[x.k].cash)}.</p><div class="row foot"><button class="alt" id="mtN">Let it go</button><button class="big" id="mtY" style="flex-grow:2">Pay ${fmt(x.m.cashGive)}</button></div></div>`, (m) => { $('#mtY', m).onclick = () => { Snd.stamp(); done(true); }; $('#mtN', m).onclick = () => { Snd.click(); done(false); }; });
    Snd.news();
  });
}
async function botsGo() {
  if (busy || !S) return;
  if (!NET && G3 && overlay3()) { clearTimeout(botTimer); botTimer = setTimeout(botsGo, 300); return; } // someone is studying the board: wait
  const quiet = [], was = { turn: S.turn }, alive = S.players.filter((p) => !p.out).length;
  let cur = S, big = null, turns = 0;
  for (let n = 0; n < 90 && cur.phase !== 'over'; n++) {
    if (!botPlays(cur, actorOf(cur)) || (n && miniDue(cur))) break;
    const deal = setTradeAhead(cur);
    if (deal && cur.round < TRADE_FROM) { cur = clone(cur); cur.tradeTurn = cur.turns; } // too early: play on without it
    else if (deal) { const x = matchOffer(cur, deal); if (x) { big = { match: x }; break; } }
    const nx = clone(cur), ev = stepBot(nx);
    if (loud(ev, cur, nx) || (!ev.length && nx.phase === cur.phase && nx.turn === cur.turn)) { big = { ev, S: nx }; break; }
    quiet.push(...ev); cur = nx; turns += ev.filter((e) => e.t === 'turn').length;
    if (turns >= alive - 1 || (NET && NET.auto != null && ev.some((e) => e.t === 'turn'))) break;
  }
  const id = runId; theirs = true; rushing = false; busy = true; clearTags(); renderActs(); if (G3 && $('#msg').classList.contains('hot')) msg('');
  try {
    if (quiet.length) { S = cur; if (NET && NET.host) netBcast({ t: 'mon', ev: quiet, was, S }); await montage(quiet, was, !big && isHuman(actorOf(cur)) && cur.phase === 'roll' && !miniDue(cur), !!big); if (id !== runId || !S) return; sync(); if (!G3) renderAll(); }
    if (big && big.match) {
      const x = big.match; S = clone(cur); S.matchAt = S.round; renderAll(); const yes = await matchSheet(x); if (id !== runId || !S) return;
      let ev; if (yes) { S.tradeTurn = S.turns; ev = H.applyTrade(S, x.m); } else { (S.matchNo = S.matchNo || {})[x.key] = 1; ev = stepBot(S); }
      await play(ev);
    } else if (big) { S = big.S; seatKinds(); if (NET && NET.host) netBcast({ t: 'ev', ev: big.ev, S }); await play(big.ev); }
  } finally {
    if (id !== runId || !S) return;
    stageOff(); busy = false; rushing = false; pace3(); sync(); renderAll(); placeAll(); save(); early = false; const q = queued; queued = null; next(); if (q && !busy && isHuman(actorNow())) q();
    if (NET && NET.host) setTimeout(netDrain, 0);
  }
}
const ROUND_EV = new Set(['newsEnd', 'rumour', 'fourDraw', 'lateSpins']);
let MONT = null; // the players hopping right now
async function montage(evs, was, yours, more) {
  const id = runId;
  const tracks = [], after = []; let cur = null, p = was.turn; if (CARRY.p !== p) CARRY = { p, ev: [] };
  evs.forEach((e) => {
    if (e.t === 'turn') { p = e.p; cur = null; return; }
    if (ROUND_EV.has(e.t)) { after.push(e); return; }
    if (!cur) tracks.push(cur = { p, ev: [] });
    cur.ev.push(e);
  });
  fastNow = false; pace3(); hl(-1); renderDanger(); hideBanner(); aucClose();
  if (tracks.length) {
    MONT = new Set(tracks.map((t) => t.p));
    PEND3 = new Map(); evs.forEach((e) => { if (e.t === 'build') { if (!PEND3.has(e.i)) PEND3.set(e.i, []); PEND3.get(e.i).push({ lvl: e.lvl, down: !!e.down }); } });
    if (G3) { c3('hideDice'); c3('reach', null); look3('montage', { ks: [...MONT] }); players3(); }
    const plan = recapPlan(tracks), done = [], shown = []; recapOpen(plan); if (yours) nap(650 / Math.min(prefs.speed, 4)).then(() => { if (busy && MONT && id === runId && !rushing) { early = true; renderActs(); } });
    try { await Promise.all(tracks.map(async (t, n) => { await W(20 + n * 110); await track3(t, id, more); if (id === runId && S) { done[n] = 1; tracks.forEach((_, q) => { if (!shown[q] && done.slice(0, q + 1).filter(Boolean).length === q + 1) { shown[q] = 1; recapLine(plan, q); } }); } })); }
    finally { PEND3 = null; MONT = null; early = false; }
  }
  carry(evs); if (id !== runId || !S) return;
  if (isHuman(S.turn) && S.phase === 'roll') Snd.good();
  after.forEach((e) => {
    if (e.t === 'rumour') { feed('Kopitiam rumour for next round: ' + e.head); if (tracks.length) recapNote('rumour', 'Rumour: ' + e.head); tip('rumour', 'A rumour comes one round before the news, so you can plan. The news bar shows it.'); }
    if (e.t === 'fourDraw') { e.res.forEach((r) => feed(r.win ? '4D ' + r.num + ' takes ' + fmt(r.win) + ' from the pool!' : '4D ' + r.num + ': ' + r.off + ' away', r.p)); const w = e.res.find((r) => r.win); if (w) recapNote('ticket', S.players[w.p].name + ' won ' + fmt(w.win) + ' at 4D'); }
  });
  await W(yours || !tracks.length ? 40 : more ? 220 : 200);
}
async function track3(t, id, more) {
  const steps = t.ev.reduce((a, e) => a + (e.t === 'move' && !e.direct && e.from >= 0 ? (e.back ? (e.from - e.to + H.N) % H.N : (e.to - e.from + H.N) % H.N) : 0), 0), ms = Math.max(65, Math.min(140, (more ? 720 : 900) / Math.max(1, steps)));
  for (const e of t.ev) if (id !== runId || !S) return; else switch (e.t) {
    case 'dice': rollPop(e.p, e.d[0] + e.d[1], e.d[0] === e.d[1]); await W(90); break;
    case 'move': {
      if (e.direct || e.from < 0 || (prefs.watch === false)) { disp.pos[e.p] = at3[e.p] = e.to; if (G3) { if (prefs.watch === false) c3('place', e.p, e.to); else await hold3(c3('fly', e.p, e.to), 900); } else { placeTok(e.p, true); await W(150); } break; }
      let k = e.from;
      while (k !== e.to && id === runId) { k = e.back ? (k - 1 + H.N) % H.N : (k + 1) % H.N; disp.pos[e.p] = at3[e.p] = k; Snd.step(0.8); if (G3) await hold3(c3('hop', e.p, k, ms, 0.5), ms); else { placeTok(e.p, true); await W(ms); } }
      c3('seat'); break;
    }
    case 'cash': disp.cash[e.p] += e.d; if (isHuman(e.p)) floatText(e.p, (e.d > 0 ? '+' : '-') + fmt(Math.abs(e.d)), e.d > 0 ? '#16a34a' : '#c8102e'); renderPlayers(); break;
    case 'rent': if (isHuman(e.to)) { note3('rent', e.amt); face(e.to, 'happy'); } if (G3) c3('pay', e.p, e.to, isHuman(e.to) ? 22 : 12); if (isHuman(e.to)) Snd.coins(); else Snd.coin(); await W(120); break;
    case 'bought': Snd.stamp(); if (G3) { tile3(e.i); boom3(e.i, 18, [S.players[e.p].color, '#ffffff', '#ffc93c']); } else { renderCells(); stampAt(e.i, 'SOLD', S.players[e.p].color); } await W(110); break;
    case 'aucEnd': if (e.p >= 0) { if (G3) tile3(e.i); else renderCells(); } break;
    case 'build': { const w = PEND3 && PEND3.get(e.i); if (w) w.shift(); if (G3) tile3(e.i); else renderCells(); if (!e.down) Snd.build(); await W(90); break; }
    case 'trade': if (G3) [...e.o.give, ...e.o.get].forEach(tile3); else renderCells(); break;
    case 'mort': if (G3) tile3(e.i); break;
    case 'spin': case 'bigFlip': if (e.potNow != null) { disp.pot = e.potNow; renderPot(); } break;
    case 'pot': disp.pot = e.pot; renderPot(); break;
    default: break;
  }
}
// "7" pops up on the card of whoever rolled it.
function rollPop(k, n, dbl) {
  const c = $('#pl' + k); if (!c) return; const old = $('.rollB', c); if (old) old.remove();
  const d = document.createElement('span'); d.className = 'rollB' + (dbl ? ' dbl' : ''); d.innerHTML = Art.ui('die') + '<b>' + n + '</b>'; c.appendChild(d); setTimeout(() => d.remove(), 1900 / Math.min(prefs.speed, 2));
}
/*RECAP*/
// What everyone did, built from the money that really moved: one actor per line, the biggest thing first, and the
// change in cash at the end. Every payment of $500k or more is named, and named items plus 'other' are always that change. Pure: test/recap.test.js runs it over 200 bot games.
// evs: engine events; first: whose turn they start in; nm(k): how to call player k. Gives [{p, net, parts: [{amt, w, s}], text}].
function recapOf(evs, first, nm, H, fmt) {
  const L = new Map(), line = (p) => { if (!L.has(p)) L.set(p, { p, net: 0, g: new Map(), moved: -1 }); return L.get(p); };
  const $$ = (n) => fmt(Math.abs(n)), place = (n) => { const q = H.SQ.find((x) => x.name === n); return q && q.name.length > 14 ? q.short : n; }, at = (i) => place(H.SQ[i].name);
  const put = (p, key, amt, say, w) => { const g = line(p).g, o = g.get(key) || { amt: 0, n: 0, say, w: 0 }; o.amt += amt; o.n++; o.say = say; o.w = Math.max(o.w, w || 0); g.set(key, o); };
  const swaps = new Set(); let cur = first, deck = '', deal = null; const rent = {};
  const twin = (e, j) => { for (let k = j + 1; k < evs.length && k < j + 4; k++) if (evs[k].t === 'trade') return evs[k].o; return deal; };
  evs.forEach((e, j) => {
    const p = e.p;
    if (e.t === 'turn') { cur = p; return; }
    if (e.t === 'move') line(p).moved = e.to;
    else if (e.t === 'card') deck = e.deck;
    else if (e.t === 'rent') rent[H.SQ[e.i].name] = e;
    else if (e.t === 'trade') { deal = e.o; [[e.o.from, e.o.to], [e.o.to, e.o.from]].forEach(([a, b]) => { if (!swaps.has(a + '-' + b)) put(a, 'swap' + b, 0, () => 'swapped places with ' + nm(b), 900); swaps.add(a + '-' + b); }); }
    else if (e.t === 'sab') put(p, 'sab' + j, 0, () => 'played ' + e.name + (e.to != null && e.to >= 0 && e.to !== p ? ' on ' + nm(e.to) : ''), 700);
    else if (e.t === 'stall' && !e.grab) put(p, 'stall', 0, () => 'waited for the train', 300);
    else if (e.t === 'banner' && e.text === 'Kena ICT!') put(cur, 'ict', 0, () => 'kena ICT, off to Tekong', 800);
    else if (e.t === 'log' && /stay/.test(e.text)) put(cur, 'stay', 0, () => 'is stuck in Tekong', 300);
    else if (e.t === 'dice' && e.risk && !e.risk.hit && e.risk.miss && nm(e.risk.miss.to) === 'you' && e.risk.miss.by <= 2) put(p, 'miss', 0, () => 'missed your ' + at(e.risk.miss.i) + ' by ' + e.risk.miss.by + (e.risk.miss.by === 1 ? ' step' : ' steps'), 850);
    if (e.t !== 'cash' || !e.d) return;
    const r = String(e.reason || ''), d = e.d, up = d > 0; line(p).net += d; let m;
    if ((m = /^Rent for (.+)$/.exec(r))) { const x = rent[m[1]] || {}; if (up) put(p, 'rin' + x.p, d, (a) => 'collected ' + $$(a) + ' rent' + (x.p != null ? ' from ' + nm(x.p) : '')); else put(p, 'rent' + x.to, d, (a) => 'paid ' + (x.to != null ? nm(x.to) + ' ' : '') + $$(a) + ' rent'); }
    else if ((m = /^Bought (.+)$/.exec(r))) put(p, r, d, (a) => 'bought ' + place(m[1]) + ' for ' + $$(a));
    else if ((m = /^Auction: (.+)$/.exec(r))) put(p, r, d, (a) => 'won ' + place(m[1]) + ' at auction for ' + $$(a), 1200);
    else if ((m = /^Built on (.+)$/.exec(r))) { const k = 'built', o = line(p).g.get(k), where = o ? o.where : new Set(); where.add(m[1]); put(p, k, d, (a, n) => 'built ' + (n === 1 ? 'a storey' : n + ' storeys') + (where.size === 1 ? ' at ' + place([...where][0]) : '') + ' for ' + $$(a), 1000); line(p).g.get(k).where = where; }
    else if (/^Sold storey/.test(r)) put(p, 'sold', d, (a, n) => 'sold ' + (n === 1 ? 'a storey' : n + ' storeys') + ' for ' + $$(a));
    else if ((m = /^Mortgaged (.+)$/.exec(r))) put(p, 'mort', d, (a, n) => 'mortgaged ' + (n === 1 ? place(m[1]) : n + ' places') + ' for ' + $$(a));
    else if ((m = /^Redeemed (.+)$/.exec(r))) put(p, 'redeem', d, (a, n) => 'cleared ' + (n === 1 ? 'the mortgage on ' + place(m[1]) : n + ' mortgages') + ' for ' + $$(a));
    else if (r === 'Trade') { const o = twin(e, j), b = o ? (o.from === p ? o.to : o.from) : null, who = b != null ? nm(b) : 'someone'; swaps.add(p + '-' + b); line(p).g.delete('swap' + b); put(p, 'trade' + b, d, (a) => (a < 0 ? 'paid ' + who + ' ' + $$(a) + ' in a trade' : 'got ' + $$(a) + ' from ' + who + ' in a trade'), 900); }
    else if (r === 'Payday' || r === 'COE Payday bonus') put(p, 'payday', d, (a) => 'collected ' + $$(a) + ' at Payday');
    else if (r === 'Tenants' || r === 'Lease income') put(p, 'tenants', d, (a) => 'got ' + $$(a) + ' from tenants');
    else if (r === 'Jackpot machine') put(p, 'jack', d, (a) => (a > 0 ? 'won ' : 'lost ') + $$(a) + ' at the jackpot machine', 200);
    else if (r === '4D ticket') put(p, '4d', d, (a) => 'bought a 4D number for ' + $$(a));
    else if (r === '4D pool') put(p, '4dw', d, (a) => 'won ' + $$(a) + ' at 4D', 600);
    else if (r === 'Card') { const k = deck; put(p, 'card' + k, d, (a) => (a > 0 ? 'got ' : 'lost ') + $$(a) + (k === 'ang' ? (a > 0 ? ' from an ang bao' : ' to an ang bao') : (a > 0 ? ' from Kopi Talk' : ' to Kopi Talk')), 200); }
    else if (r === 'Lobang') put(p, 'lobang', d, (a) => (a > 0 ? 'made ' : 'lost ') + $$(a) + ' on a lobang', 500);
    else if (r === 'Taxman Visit' || r === 'IRAS special tax') put(p, 'tax' + up, d, (a) => (a > 0 ? 'got ' + $$(a) + ' from the taxman' : 'paid the taxman ' + $$(a)));
    else if (r === 'Gift') put(p, 'gift' + up, d, (a) => (a > 0 ? 'got ' + $$(a) + ' in gifts' : 'gave ' + $$(a) + ' in gifts'));
    else if (r === 'COE bid') put(p, r, d, (a) => 'paid ' + $$(a) + ' for a COE');
    else if (r === 'Hawker ang bao') put(p, r, d, (a) => 'got ' + $$(a) + ' from the hawker uncle');
    else if (r === 'ERP Gantry' || r === 'GST') put(p, r, d, (a) => 'paid ' + $$(a) + ' ' + r.replace(' Gantry', ''));
    else if (r === 'Book out of Tekong') put(p, r, d, (a) => 'paid ' + $$(a) + ' to leave Tekong');
    else if (r === 'Grab ride') put(p, r, d, (a) => 'took a Grab for ' + $$(a));
    else put(p, r + up, d, (a) => (a > 0 ? 'got ' : 'paid ') + $$(a) + (r === 'News' ? ' in the news' : r === 'Dad' ? ' from Dad' : r ? ' (' + r + ')' : ''));
  });
  return [...L.values()].map((x) => {
    const all = [...x.g.values()].filter((o) => o.amt || o.w).map((o) => ({ amt: o.amt, w: Math.max(Math.abs(o.amt), o.amt ? 0 : o.w), s: o.say(o.amt, o.n), low: o.amt === 0 && o.n > 1 && !o.w })).filter((o) => !o.low).sort((a, b) => b.w - a.w);
    let parts = all.filter((o, j) => Math.abs(o.amt) >= 500 || j < 2), other = 0; const rest = all.filter((o) => o.amt && !parts.includes(o));
    if (rest.length === 1) parts = parts.concat(rest); else other = rest.reduce((a, o) => a + o.amt, 0); // one more small thing is simply named
    const s = parts.map((o) => o.s); if (other) s.push((other > 0 ? 'got ' : 'paid ') + $$(other) + ' in other ' + (other > 0 ? 'income' : 'costs'));
    return { p: x.p, net: x.net, all, parts, other, text: s.length ? s.length > 1 ? s.slice(0, -1).join(', ') + ' and ' + s[s.length - 1] : s[0] : x.moved >= 0 ? 'moved to ' + at(x.moved) : '' };
  });
}
/*RECAP END*/
let recapT = 0;
// The turn that a big scene cut in two: its first half belongs in the line too.
let CARRY = { p: -1, ev: [] };
const carry = (evs) => evs.forEach((e) => { if (e.t === 'turn') CARRY = { p: e.p, ev: [] }; else CARRY.ev.push(e); });
const recapNm = (k) => (S.players[k].name === 'You' ? 'you' : isHuman(k) ? S.players[k].name : nick(S.players[k].name));
// Lines for these tracks. Each one is shown when the last hop that touches it is done.
function recapPlan(tracks) {
  const evs = []; tracks.forEach((t, n) => { if (n) evs.push({ t: 'turn', p: t.p }); else if (CARRY.p === t.p || (CARRY.p < 0 && CARRY.ev.length)) evs.push(...CARRY.ev); evs.push(...t.ev); });
  const last = {}; tracks.forEach((t, n) => { last[t.p] = n; t.ev.forEach((e) => { if (e.t === 'cash') last[e.p] = n; }); });
  return recapOf(evs, tracks[0].p, recapNm, H, fmt).filter((x) => x.text && !(person(S, x.p) && (!NET || isHuman(x.p))) && (tracks.some((t) => t.p === x.p) || x.parts.some((o) => Math.abs(o.amt) >= 500)))
    .map((x) => { const t = x.p === tracks[0].p && CARRY.ev.length ? recapOf(tracks[0].ev, x.p, recapNm, H, fmt).find((y) => y.p === x.p && y.all.length) : x; return Object.assign(x, { log: t ? t.text : '' }); })
    .map((x) => Object.assign(x, { at: last[x.p] != null ? last[x.p] : tracks.length - 1, rolls: tracks.some((t) => t.p === x.p && t.ev.some((e) => e.t === 'dice')) }))
    .sort((a, b) => (tracks.findIndex((t) => t.p === a.p) + 99) % 99 - (tracks.findIndex((t) => t.p === b.p) + 99) % 99);
}
function recapOpen(plan) {
  const el = $('#recap'); if (!el) return; if (!plan.length) { recapClose(); return; }
  clearTimeout(recapT); el.innerHTML = plan.map((x) => `<div id="rc${x.p}"${x.rolls ? '' : ' style="display:none"'}><span class="tk">${Art.token(S.players[x.p].token)}</span><span><b>${esc(S.players[x.p].name)}</b> <i>rolls...</i></span></div>`).join('');
  el.className = 'on'; msg(''); insets3();
}
function recapLine(plan, n) {
  plan.filter((x) => x.at === n).forEach((x) => {
    const d = $('#rc' + x.p); if (x.log) feed(x.log[0].toUpperCase() + x.log.slice(1), x.p);
    if (d) { d.classList.add('in'); d.style.display = ''; $('i', d).textContent = x.text; if (x.net) d.insertAdjacentHTML('beforeend', `<em class="${x.net > 0 ? 'up' : 'dn'}">${x.net > 0 ? '+' : '-'}${fmt(Math.abs(x.net))}</em>`); }
  });
  recapHold();
}
function recapNote(icon, text) { const el = $('#recap'); if (!el || !el.classList.contains('on')) return; el.insertAdjacentHTML('beforeend', `<div class="in"><span class="tk">${Art.ui(icon)}</span><span>${esc(text)}</span></div>`); insets3(); recapHold(); }
const recapHold = () => { clearTimeout(recapT); recapT = setTimeout(recapClose, 5200 / Math.min(prefs.speed, 2)); };
function recapClose() { clearTimeout(recapT); const el = $('#recap'); if (el && el.classList.contains('on')) { el.className = ''; el.innerHTML = ''; insets3(); } }
// Out of the game? See how it ends without sitting through it.
const allOut = () => !!(S && !NET && S.phase !== 'over' && S.players.some((p) => p.kind !== 'bot') && humans() === 0);
let endNow = false;
function skipToEnd() {
  endNow = true; if (busy) { rush(); return; }
  clearTimeout(botTimer); let n = 0;
  while (S.phase !== 'over' && n++ < 20000) { if (S.round < TRADE_FROM && setTradeAhead(S)) S.tradeTurn = S.turns; stepBot(S); }
  endNow = false; sync(); renderAll(); placeAll(); next();
}
function next() {
  clearTimeout(botTimer);
  if (!S) return; { const h = $('#hint3'); if (h) h.classList.remove('on'); bodyC.remove('acting'); }
  if (tip.turn != null && S.turns !== tip.turn && $('#tip').classList.contains('show')) tipOff();
  if (endNow && S.phase !== 'over') { skipToEnd(); return; }
  if (S.phase === 'over') { store.del(SAVE); if (NET) dropRoom(); const mine = S.players.findIndex((p, k) => isHuman(k) && !p.out && placesOf(k).length); if (G3 && mine >= 0 && !S.flown && prefs.speed < 100) { S.flown = 1; myStreets(mine).then(() => { if (S && S.phase === 'over') gameOver(); }); } else gameOver(); return; }
  const runsBots = !NET || NET.host;
  if (NET) { if (NET.host) { seatKinds(); if (NET.auto != null && actorNow() !== NET.auto) NET.auto = null; } keepRoom(NET.host); }
  if (NET && !NET.host && S.mini) { if (!mgLive) { busy = true; mgLive = { round: S.mini.round, guest: true }; mgWaitCard('The others are playing. Back in a moment.'); } return; } // came back in the middle of one
  if (runsBots && miniDue(S)) { miniRound(); return; }
  if (NET && NET.host && NET.auto != null) { botTimer = setTimeout(botsGo, 300); return; }
  idleArm();
  if (S.phase === 'deal' && S.proposal) { if (isHuman(S.proposal.to)) proposalSheet(); return; }
  if (S.phase === 'auction') {
    const b = H.aucBidder(S);
    if (isBot(b)) { if (runsBots) botTimer = setTimeout(S.auc.in.some((x) => person(S, x)) ? () => act(H.botStep) : botsGo, 260 / (prefs.speed * BOT_X)); return; }
    if (isHuman(b)) auctionSheet();
    return;
  }
  if (S.phase === 'coe') {
    const b = H.coeBidder(S);
    if (isBot(b)) { if (runsBots) botTimer = setTimeout(() => act(H.botStep), 300 / (prefs.speed * BOT_X)); return; }
    if (isHuman(b)) coeSheet();
    return;
  }
  const k = S.turn;
  if (G3 && !isBot(k)) { rest3(); renderDanger(); if (isHuman(k)) swapCard(); }
  if (isBot(k)) { if (runsBots) botTimer = setTimeout(botsGo, 160 / Math.min(prefs.speed, 4)); return; }
  if (!isHuman(k)) return;
  if (S.phase === 'buy') showBuy();
  else if (S.phase === 'pick') pickSheet();
  else if (S.phase === 'gamble') gambleSheet();
  else if (S.phase === 'big') bigSheet();
  else if (LUCK.after && (S.phase === 'roll' || S.phase === 'end')) luckSheet();
  else if (S.phase === 'choose') chooseSheet();
  else if (S.phase === 'debt') debtSheet();
  else if (S.phase === 'stall') stallSheet();
}
// Only a whole game can be continued; anything else is left alone until the next save replaces it.
const okSave = (s) => !!(s && Array.isArray(s.players) && s.players.length > 1 && s.players.every((p) => p && p.name != null && Number.isFinite(p.cash)) && [s.own, s.lvl, s.mort].every((a) => Array.isArray(a) && a.length === H.N) && s.players[s.turn] && s.phase && s.phase !== 'over');
function save() { if (S && S.phase !== 'over' && !NET) store.set(SAVE, S); }

// ---------------- Modals ----------------
const modal = $('#modal');
let modalCancel = null; // runs only when the player closes a sheet themselves (X, Look at the board, tap outside)
// opt.need: the sheet asks for a choice the game waits on. It still closes, the action bar keeps a button to come back,
// and the status line says how. opt.peek: sheet hides so the board shows, any tap brings it back (game over).
let pendingOpt = null;
function modalOpt(o) { pendingOpt = o; } // options for the very next openModal call
function openModal(html, bind, opt) {
  free3 = false; if (G3) { spotEnd(true); tipHold(); }
  opt = opt || pendingOpt; pendingOpt = null;
  modalCancel = null; if (G3) c3('hideDice'); hideBanner(); // a banner must never sit on top of buttons
  modal.classList.remove('peek');
  modal.innerHTML = html; modal.classList.add('show');
  const box = modal.firstElementChild;
  if (box && modal.dataset.soft === '1' && !(opt && opt.need)) {
    const x = document.createElement('button'); x.className = 'mX'; x.setAttribute('aria-label', 'Close'); x.innerHTML = Art.ui('close', true);
    x.onclick = () => { Snd.click(); dismiss(); }; box.prepend(x);
  }
  if (box && opt && (opt.need || opt.peek)) {
    const lk = document.createElement('button'); lk.className = 'lookB'; lk.innerHTML = Art.ui('eye') + '<span>See board</span>';
    lk.onclick = (e) => { e.stopPropagation(); Snd.click(); if (opt.peek) peek(); else { dismiss(); if (G3 && S) { free3 = true; seeBoard(true); } } }; box.prepend(lk);
  }
  if (bind) bind(modal);
  if (opt && opt.need && !modalCancel) modalCancel = () => msg('Still your choice. ' + opt.need + ' when you are ready.');
  insets3();
}
function closeModal() {
  modal.classList.remove('show', 'peek'); modal.innerHTML = ''; modalCancel = null;
  if (!G3) return;
  insets3(); setTimeout(() => { if (S && !busy && !modal.classList.contains('show') && !bodyC.contains('home') && !free3) { rest3(); renderDanger(); } }, 0);
}
function dismiss() { const f = modalCancel; closeModal(); if (f) f(); }
function peek() {
  modal.classList.add('peek'); bodyC.add('photo'); look3('photo'); insets3();
  const back = () => { modal.classList.remove('peek'); bodyC.remove('photo'); if (S) final3(); insets3(); };
  let pill = $('.peekPill', modal);
  if (!pill) { pill = document.createElement('button'); pill.className = 'peekPill'; pill.textContent = 'Back to results'; pill.onclick = (e) => { e.stopPropagation(); Snd.click(); back(); pill.remove(); }; modal.appendChild(pill); }
}
modal.addEventListener('click', (e) => {
  if (modal.classList.contains('peek')) { e.stopPropagation(); modal.classList.remove('peek'); bodyC.remove('photo'); const pl = $('.peekPill', modal); if (pl) pl.remove(); return; }
  if (e.target === modal && modal.dataset.soft === '1') dismiss();
});
function soft(on) { modal.dataset.soft = on ? '1' : '0'; }

// ---------------- Hawker ang bao pick ----------------
const ANGBAO = '<svg viewBox="0 0 60 84" aria-hidden="true"><rect x="3" y="3" width="54" height="78" rx="7" fill="#d71920" stroke="#8f0d12" stroke-width="2"/><path d="M3 10q27 22 54 0V9a6 6 0 0 0-6-6H9a6 6 0 0 0-6 6z" fill="#b5121a"/><circle cx="30" cy="27" r="11" fill="#f6c343" stroke="#a86a00" stroke-width="2"/><text x="30" y="32.5" font-size="15" font-weight="800" text-anchor="middle" fill="#8f0d12">$</text><path d="M12 62h36M12 69h36" stroke="#f6c343" stroke-width="2" stroke-linecap="round" opacity=".7"/></svg>';
let picking = false;
function angRow(prizes, k) {
  return `<div class="angs">${[0, 1, 2].map((j) => `<button class="angb${k == null ? '' : j === k ? ' mine' : ' other'}" data-ang="${j}"${k == null ? '' : ' disabled'} aria-label="Ang bao ${j + 1}">${ANGBAO}<b class="amt">${k == null ? '' : '+' + fmt(prizes[j])}</b></button>`).join('')}</div>`;
}
function pickSheet() {
  if (!S || S.phase !== 'pick' || !S.pick || picking || modal.classList.contains('show')) return;
  const pl = S.players[S.pick.p];
  if (G3) look3('close', { k: S.pick.p });
  soft(true); modalOpt({ need: 'Tap Pick ang bao' });
  openModal(`<div class="sheet angsheet"><h2>Makan break!</h2><p class="sub" style="text-align:center">${humans() > 1 ? esc(pl.name) + ', the' : 'The'} hawker uncle hid money in 3 ang baos. Tap one.</p>${angRow(S.pick.prizes)}<p class="angmsg"></p></div>`, (m) => {
    m.querySelectorAll('[data-ang]').forEach((b) => b.onclick = () => {
      if (picking || !S.pick) return;
      picking = true;
      const k = +b.dataset.ang, pr = S.pick.prizes, best = Math.max(...pr), amt = pr[k];
      Snd.card();
      $('.angs', m).outerHTML = angRow(pr, k);
      $('.angmsg', m).textContent = amt === best ? 'Wah, you picked the biggest one!' : 'Not bad! The biggest was ' + fmt(best) + '. Sian.';
      setTimeout(() => { closeModal(); picking = false; act(H.pickAng, k); }, 1700 / prefs.speed);
    });
  });
}
async function botPickShow(e) {
  soft(true);
  openModal(`<div class="sheet angsheet"><h2>${esc(S.players[e.p].name)} picks an ang bao</h2>${angRow(e.prizes)}<p class="angmsg"></p></div>`);
  await W(700);
  if (!modal.classList.contains('show')) return;
  const box = $('.angs', modal); if (box) box.outerHTML = angRow(e.prizes, e.k);
  const t = $('.angmsg', modal); if (t) t.textContent = '+' + fmt(e.amt) + (e.best ? '. The biggest one!' : '');
  Snd.card();
  await W(1300);
  if (modal.classList.contains('show') && $('.angsheet', modal)) closeModal();
}

// The title deed: colour, price, and the rent drawn as a skyline that climbs with every storey.
const deedColor = (q) => (q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : q.kind === 'power' ? '#c98f00' : '#2387bd');
function deedHead(q) {
  const sub = q.type === 'prop' ? H.GROUPS[q.group].name : q.type === 'mrt' ? 'MRT line' : 'Utility', o = S.own[q.i], c = o >= 0 ? S.players[o].color : '';
  return `<div class="dh${c ? ' own' : ''}" style="--g:${deedColor(q)}${c ? ';--pc:' + c + ';--pi:' + inkOn(c) : ''}"><div class="pic">${Art.sqIcon(q, H)}</div><div><h2>${esc(q.name)}</h2><small>${esc(sub)}</small></div></div>`;
}
function deedHTML(i) {
  const q = H.SQ[i], o = S.own[i];
  let bars, cur = -1, few = '';
  if (q.type === 'prop') {
    cur = o >= 0 ? (S.lvl[i] ? S.lvl[i] + 1 : H.groupOwned(S, q.group, o) ? 1 : 0) : -1;
    bars = q.rents.map((_, k) => [['Rent', 'Full set', '1', '2', '3', '4', 'Tower'][k], r10(H.deedRent(S, i, k) * finalFactor())]);
  } else if (q.type === 'mrt') {
    cur = o >= 0 ? H.SQ.filter((x) => x.type === 'mrt' && S.own[x.i] === o).length - 1 : -1;
    bars = [1, 2, 3, 4].map((k) => [k + (k > 1 ? ' lines' : ' line'), r10(H.MRT_RENT[k] * finalFactor())]);
  } else { few = ' few'; bars = [['Own 1', 40 * finalFactor()], ['Own both', 100 * finalFactor()]]; }
  const top = Math.max(...bars.map((x) => x[1]));
  const notes = [q.type === 'prop' ? 'Each storey costs <b>' + fmt(q.houseCost) + '</b>.' : q.type === 'util' ? 'Rent is the dice total times this.' : 'Own more lines, collect more on every one.', 'Mortgage value <b>' + fmt(H.mortValue(i)) + '</b>.'];
  if (H.finalRound(S) || S.news?.g?.includes(q.group)) notes.push('Current rent modifiers included.');
  return `<div class="lad${few}" style="--g:${S.players[o >= 0 ? o : Math.max(0, isHuman(S.turn) ? S.turn : 0)].color}">${bars.map(([l, v], k) => `<div class="${k === cur ? 'cur' : ''}"><b>${q.type === 'util' ? 'x ' : ''}${fmt(v)}</b><i style="--h:${Math.max(3, Math.round(92 * v / top))}px"></i>${l}</div>`).join('')}</div><p class="dnote">${notes.join(' ')}</p>`;
}
// Who holds the rest of the set, and what this place would add for you.
function setSummary(q, buying) {
  if (q.type !== 'prop') return '';
  const k = S.turn, ids = H.GROUP_SQ[q.group];
  const projected = buying ? { ...S, own: S.own.slice() } : S;
  if (buying) projected.own[q.i] = k;
  const missing = ids.filter((i) => projected.own[i] !== k);
  const delta = buying ? H.income(projected, k) - H.income(S, k) : H.lease(S, q.i);
  const who = (i) => projected.own[i];
  return `<div class="sets">${ids.map((i) => `<span class="${who(i) >= 0 ? 'has' : ''}"${who(i) >= 0 ? ` style="--pc:${S.players[who(i)].color};--pi:${inkOn(S.players[who(i)].color)}"` : ''}><i>${who(i) >= 0 ? Art.token(S.players[who(i)].token) : ''}</i>${esc(SHORT(H.SQ[i]))}</span>`).join('')}</div>
    <p class="dnote">${missing.length ? (buying ? 'After buying you hold ' : 'You hold ') + (ids.length - missing.length) + ' of ' + ids.length + '. A full set doubles the rent and lets you build.' : 'Full set! Base rent doubles, and you can build.'}${delta ? ' <strong>+' + fmt(delta) + '/round' + (buying ? ' for your portfolio' : ' on this lot') + '.</strong>' : ''}</p>`;
}
const myBail = () => { const k = S.players.findIndex((p, j) => isHuman(j)); return isHuman(S.turn) ? S.turn : Math.max(0, k); };
function showSquare(i) {
  if (!S) return;
  const q = H.SQ[i];
  if (H.BUYABLE(q)) {
    const o = S.own[i];
    const who = o >= 0 ? `<p class="whose">Owned by ${ownTag(o, S.players[o].name === 'You' ? 'you' : '')}${S.mort[i] ? ' <b>Mortgaged, no rent</b>' : ` <span>Rent <b>${fmt(H.landingRent(S, i, 7))}</b></span>`}</p>` : `<p class="whose"><b class="sale">For sale</b> <span>Nobody owns this yet.</span></p>`;
    soft(true); if (G3) look3('tile', { i });
    openModal(`<div class="sheet deed">${deedHead(q)}${who}${o >= 0 ? '' : `<div class="dp"><div class="pricebig">${fmt(q.price)}</div></div>`}${deedHTML(i)}${setSummary(q, false)}<div class="row"><button class="big" id="x">Close</button></div></div>`, (m) => { $('#x', m).onclick = closeModal; });
    return;
  }
  const info = {
    payday: `Pass or land here to collect ${fmt(H.PAYDAY)}. Bonus, AWS and CPF all in one.`,
    tekong: 'Just visiting the island. If you kena ICT, you stay here until you roll doubles, pay ' + fmt(H.bailFor(S, myBail())) + ', or use an exemption letter.',
    hawker: 'Makan break. Pick 1 of 3 ang baos, each with free money inside.',
    gotekong: 'Kena ICT! Go straight to Tekong. No Payday.',
    tax: q.note,
    ang: 'Draw an Ang Bao card. Mostly money, mostly good news.',
    kopi: 'Draw a Kopi Talk card. Uncle\'s gossip sends you places.',
  }[q.type];
  soft(true);
  if (G3) look3('tile', { i });
  openModal(`<div class="cardbox kopi" style="${q.type === 'ang' || q.type === 'gotekong' ? 'background:linear-gradient(#cf1c31,#8e1220)' : ''}"><div class="med">${Art.sqIcon(q, H)}</div><h3>${esc(q.name)}</h3><p>${esc(info)}</p><button class="big" id="x">Close</button></div>`, (m) => { $('#x', m).onclick = closeModal; });
}
function showBuy() {
  if (S.phase !== 'buy' || !isHuman(S.turn)) return;
  const p = S.players[S.turn], i = p.pos, q = H.SQ[i], price = H.priceFor(S, S.turn, i);
  const can = p.cash >= price;
  soft(true);
  if (G3) look3('tile', { i });
  openModal(`<div class="sheet deed">${deedHead(q)}<div class="dp"><div class="pricebig">${fmt(price)}${price < q.price ? ` <small class="was">${fmt(q.price)}</small>` : ''}</div><span${can ? '' : ' class="short"'}>${can ? '<b>' + fmt(p.cash - price) + '</b> cash left after buying' : 'Short by <b>' + fmt(price - p.cash) + '</b>. Mortgage or sell first.'}</span></div>${deedHTML(i)}${setSummary(q, true)}${S.auctions ? '<p class="dnote">If you pass, everyone bids for it in an auction, you included.</p>' : ''}<div class="row foot"><button class="alt" id="no">${S.auctions ? 'Pass to auction' : 'Pass'}</button>${can ? '' : '<button class="alt" id="mg">My property</button>'}<button class="big" id="yes" style="flex-grow:3"${can ? '' : ' disabled'}>Buy ${fmt(price)}</button></div></div>`, (m) => {
    $('#yes', m).onclick = () => { closeModal(); act(H.buy); };
    $('#no', m).onclick = () => { closeModal(); act(H.decline); };
    const mg = $('#mg', m); if (mg) mg.onclick = () => { closeModal(); manage(() => showBuy()); };
    modalCancel = () => msg('Still your choice. Tap Buy or Pass when you are ready.');
  });
}
function showNews(e) {
  return new Promise((res) => {
    const icon = Art.newsPic(e.wild ? e.kind : e.idx);
    soft(false);
    openModal(`<div class="cardbox news ${e.wild ? 'wild' : e.good ? 'up' : 'down'}"><div class="brk">${e.wild ? 'Once in a blue moon' : 'Breaking news'}</div>${icon}<h3>${esc(e.head)}</h3><p>${esc(e.text)}</p>${!e.wild && H.NEWS[e.idx] && H.NEWS[e.idx].g ? `<p class="lasts">${newsTag(H.NEWS[e.idx])}<span>for ${H.NEWS_ROUNDS} rounds</span></p>` : ''}<button class="big" id="ok">${e.good ? 'Huat!' : 'Wah lau'}</button></div>`, (m) => {
      let t = 0;
      const done = () => { clearTimeout(t); closeModal(); res(); };
      $('#ok', m).onclick = done;
      if (prefs.speed >= 100 || NET) t = setTimeout(done, NET ? 9000 : 4200 / prefs.speed); // online, nobody waits for one phone
    });
  });
}
const NEWS_SET = { AB: ['flat', 'BTO'], CD: ['flat', 'Resale'], C: ['flat', 'Mature'], D: ['flat', 'Resale'], EF: ['condo', 'Condo'], E: ['condo', 'City condo'], F: ['condo', 'Downtown'], G: ['house', 'Landed'] };
const newsTag = (n) => { const x = NEWS_SET[(n.g || []).join('')] || ['house', 'Some']; return `${Art.ui(x[0])}<span>${x[1]} <b class="${n.m > 1 ? 'up' : 'dn'}">${n.m > 1 ? 'x2' : '\u00bd'}</b></span>`; };
// The bar on narrow phones: give up the speed button, then the little picture, then the pot, before any words are cut.
function fitBar() {
  const b = $('#bar'); if (!G3 || !b) return; const key = innerWidth + b.textContent; if (b.dataset.fit === key) return; b.dataset.fit = key; b.classList.remove('t1', 't2', 't3'); // measured only when the words change
  const cut = () => { const r = b.getBoundingClientRect(), t = $('#ticker'), s = t && t.lastElementChild, k = [...b.children].filter((x) => x.offsetWidth); return (s && s.scrollWidth > s.offsetWidth + 1) || (k.length && k[k.length - 1].getBoundingClientRect().right > r.right + 1); };
  for (const c of ['t1', 't2', 't3']) { if (!cut()) return; b.classList.add(c); }
}
function renderTicker() {
  const el = $('#ticker'); if (!el || !S) return;
  const n = S.news && H.NEWS[S.news.idx], r = S.rumour != null && H.NEWS[S.rumour];
  el.classList.toggle('on', !!(n || r));
  if (G3) {
    const h = n && n.g ? newsTag(n) : r ? Art.ui('rumour') + '<span>Rumour</span>' : ''; if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; } el.classList.toggle('on', !!h); fitBar();
    return;
  }
  const left = n ? Math.max(1, S.news.until - S.round) : 0;
  el.innerHTML = (n ? `<span class="tk2">${Art.svg(n.jacket ? Art.ICON.jacket() : Art.ICON.news())}</span><span class="nt">${esc(n.text.replace(/^"[^"]*" /, ''))} <i class="tkl">${left} round${left > 1 ? 's' : ''} left</i></span>` : '')
    + (r ? `<span class="rum"><b>Rumour, next round:</b> ${esc(r.head)}</span>` : '');
}
// Bot trash talk
const TALK = {
  buy: ['Leather Jacket Uncle says buy, I buy.', 'The more I buy, the more I save.', 'Ballot no need, I buy outright.', 'Chope! Mine already.', 'Wah, this price steal lah.', 'Buy first, think later.', 'Confirm plus chop, huat!', 'My CPF very happy now.', 'Can can, one more for my empire.'],
  gotRent: ['Your money now my money.', 'Thank you for your contribution to my BTO fund.', 'Ka-ching! Kopi C kosong on you.', 'Thank you boss!', 'Pay up lah, no discount.', 'Huat ah! Kopi on me later.', 'Steady lah, rent collected.', 'You kena already.'],
  paidRent: ['This rent more expensive than my COE.', 'I report you to the Town Council!', 'Can pay by GST voucher or not?', 'Wah lau eh, daylight robbery!', 'Aiyo my retirement fund...', 'Can give student discount or not?', 'Siao ah, so expensive!', 'Never mind, money can earn back.'],
  broke: ['I go Johor stay already, cheaper.', 'Time to become a private hire driver.', 'Ok lah, I go back to the BTO queue.', 'Bankrupt also must keep smiling.', 'Next game confirm win one.'],
  build: ['Build until tall tall!', 'Renovation done, rent go up.', 'Like that then shiok.'],
  heng: ['Heng ah! Almost die.', 'Phew. My heart cannot take it.', 'Siam! Cannot catch me.', 'Ah Gong bless me one.', 'Next time I take bus.'],
  huat: ['Huat ah!!!', 'Wah, today my lucky day.', 'Ong ah! Ong ah!'],
  ang: ['Free money, I take!', 'Hawker uncle so generous.', 'Can buy chicken rice for one year.', 'Small small also money.'],
  blocked: ['Wah, got shield also?', 'Never mind, next time confirm kena.', 'Cheat one lah!'],
  lost: ['Uncle, you say confirm one!', 'Never mind, act cool.', 'My money... gone already.'],
  boss: ['Estate Boss reporting for duty.', 'Whole estate mine. Pay rent or sleep at void deck.', 'Call me Landlord-sama.', 'This one generational wealth already.', 'Kneel before your landlord.'],
};
let lastTalk = 0;
function botSay(k, kind, force) {
  if (!S || k == null || !isBot(k) || !TALK[kind]) return;
  const now = Date.now();
  if (!force && (now - lastTalk < 3500 / prefs.speed || Math.random() > 0.65)) return;
  lastTalk = now;
  const pool = TALK[kind], line = pool[Math.floor(Math.random() * pool.length)];
  botTalk(k, line, kind);
}
function botTalk(k, line, kind) {
  if (!S || k == null || !isBot(k)) return;
  lastTalk = Date.now(); feed('"' + line + '"', k);
  if (G3) { talk3(k, line, kind); return; }
  const pl = $('#pl' + k); if (!pl) return;
  pl.querySelectorAll('.bub').forEach((b) => b.remove());
  const b = document.createElement('div');
  b.className = 'bub'; b.textContent = line; pl.appendChild(b); Snd.talk();
  setTimeout(() => b.remove(), 4200 / Math.max(1, prefs.speed / 2));
}
let TALKING = null;
function talkOff() { if (!TALKING) return; TALKING = null; const el = $('#talk'); if (el) el.className = ''; }
const talkBusy = () => modal.classList.contains('show') || ($('#banner').classList.contains('show') && !$('#banner').classList.contains('bye'));
function talk3(k, line, kind, tries = 0) {
  const el = $('#talk'); if (!el || !S || !S.players[k]) return;
  const me = { k, kind }; if (talkBusy() || !c3('screen', k)?.on) { if (tries < 5) setTimeout(() => { if (!TALKING) talk3(k, line, kind, tries + 1); }, 550); return; }
  TALKING = me; el.style.setProperty('--pc', S.players[k].color); el.style.setProperty('--pi', inkOn(S.players[k].color)); el.innerHTML = `<b>${esc(nick(S.players[k].name))}</b>${esc(line)}`; el.className = 'mea';
  const w = el.offsetWidth, h = el.offsetHeight, end = Date.now() + (1500 + line.length * 45) / Math.min(prefs.speed, 2); let first = true, top = 0, low = 0, readAt = 0, wasC = '';
  const put = () => {
    if (TALKING !== me) return; const p = c3('screen', k);
    if (Date.now() > end || !p || !p.on || !S || talkBusy()) { talkOff(); return; }
    if (Date.now() - readAt > 400) { readAt = Date.now(); const t = $('#hudT'), l = $('#hudL'); top = (t ? t.getBoundingClientRect().bottom : 0) + 8; low = (l ? l.getBoundingClientRect().top : innerHeight) - 8; }
    let x = Math.max(10, Math.min(innerWidth - w - 10, p.x - w * 0.5)), y = p.y - h - 16, cls = 'on';
    if (y < top) { y = p.y - h * 0.4; x = p.x > innerWidth / 2 ? p.x - w - 44 : p.x + 44; cls = 'on side'; }
    if (x < 6 || x + w > innerWidth - 6 || y < top || y + h > low) { talkOff(); return; }
    el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; el.style.setProperty('--bx', Math.max(18, Math.min(w - 18, p.x - x)) + 'px'); cls += p.x < x ? ' r' : ''; if (cls !== wasC) el.className = wasC = cls;
    if (first) { first = false; Snd.talk(); } requestAnimationFrame(put);
  };
  put();
}
function showCard(e) {
  return new Promise((res) => {
    const human = isHuman(e.p), ang = e.deck === 'ang', tear = ang && G3 && human && !calm() && prefs.speed < 100;
    const icon = Art.svg(ang ? Art.ICON.ang() : Art.ICON.kopi()), good = !/\b(pay|pays|lose|lost|fine)\b/i.test(e.text);
    soft(false);
    openModal(`<div class="cardbox ${e.deck}${tear ? ' tear' : ''}">${tear ? '<div class="pkt" role="button" tabindex="0" aria-label="Tear it open"><i class="slp"></i><i class="bdy"><u>$</u></i><i class="flp"></i></div>' : icon}<h3>${ang ? 'Ang Bao' : 'Kopi Talk'}</h3>${humans() > 1 || !human ? `<small>For ${esc(S.players[e.p].name)}</small>` : ''}${tear ? '<p class="hnt">Tear it open!</p>' : ''}<p class="txt">${esc(e.text)}</p><button class="big" id="ok">Ok</button></div>`, (m) => {
      let t = 0, open = !tear; const box = m.firstElementChild;
      const done = () => { clearTimeout(t); closeModal(); res(); };
      const rip = () => { if (open) return; open = true; clearTimeout(t); box.classList.add('open'); Snd.card(); buzz(30); const r = $('.pkt', m).getBoundingClientRect(); setTimeout(() => { if (!box.isConnected) return; if (good) { Snd.coins(); FX.burst(r.left + r.width / 2, r.top + 20, 34, 'coin'); } else Snd.pay(); }, 260); t = setTimeout(done, 7000 / prefs.speed); };
      $('#ok', m).onclick = done; t = setTimeout(tear ? rip : done, tear ? 2600 / Math.min(prefs.speed, 2) : (human ? 6000 : 4200) / prefs.speed);
      if (tear) { let y0 = null; box.addEventListener('pointerdown', (ev) => { y0 = [ev.clientX, ev.clientY]; }); box.addEventListener('pointermove', (ev) => { if (y0 && Math.hypot(ev.clientX - y0[0], ev.clientY - y0[1]) > 18) rip(); }); box.addEventListener('click', (ev) => { if (!open) { ev.stopPropagation(); rip(); } }, true); }
    });
  });
}

// Property manager. Works for the current human player.
function manage(after) {
  const k = S.turn, p = S.players[k];
  if (!isHuman(k)) return;
  const mine = H.SQ.filter((q) => S.own[q.i] === k);
  const btn = (id, label, ok) => `<button data-a="${id}"${ok ? '' : ' disabled'}>${label}</button>`, pips = (l) => (l ? `<span class="pips${l === 5 ? ' top' : ''}">${'<i></i>'.repeat(l)}</span>` : '');
  const rows = mine.map((q) => {
    const i = q.i, col = q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : '#999';
    const lvl = S.lvl[i];
    let heading = '';
    if (q.type === 'prop') {
      const group = H.GROUP_SQ[q.group], owned = group.filter(j => S.own[j] === k);
      if (owned[0] === i) {
        const plan = H.setPlan(S, q.group);
        const missing = group.filter(j => S.own[j] !== k).map(j => esc(SHORT(H.SQ[j])) + (S.own[j] >= 0 ? ' (' + esc(S.players[S.own[j]].name) + ')' : ''));
        heading = `<div class="setHead" style="--g:${col}"><div><b>${H.GROUPS[q.group].name} · ${owned.length}/${group.length}</b>
          ${missing.length ? '<small>Need ' + missing.join(', ') + '</small>' : ''}</div>
          ${plan && plan.targets.length > 1 ? btn('g' + q.group, 'Build on ' + plan.targets.length + ' · ' + fmt(plan.cost), plan.affordable) : ''}</div>`;
      }
    }
    const sub = q.type === 'prop' ? (lvl ? H.LEVEL_NAMES[lvl] : H.groupOwned(S, q.group, k) ? 'Full set' : 'Land') : q.type === 'mrt' ? 'MRT line' : 'Utility';
    const rent = H.landingRent(S, i, 7);
    let b = '';
    if (q.type === 'prop' && H.groupOwned(S, q.group, k)) {
      if (lvl < 5) b += btn('b' + i, 'Build ' + fmt(q.houseCost), H.canBuild(S, i, k) && S.phase !== 'debt');
      if (lvl) b += btn('s' + i, 'Sell +' + fmt(q.houseCost / 2), H.canSell(S, i, k));
    }
    if (!lvl) b += S.mort[i] ? btn('u' + i, 'Redeem ' + fmt(H.unmortCost(i)), H.canUnmortgage(S, i, k) && S.phase !== 'debt') : btn('m' + i, 'Mortgage +' + fmt(H.mortValue(i)), H.canMortgage(S, i, k));
    const pic = q.type === 'prop' && lvl ? Art.building(lvl, p.color) : Art.sqIcon(q, H);
    return `${heading}<div class="li lot${S.mort[i] ? ' mort' : ''}" style="border-left-color:${p.color}"><span class="bl">${pic}</span><div class="t"><b>${esc(q.name)}${pips(lvl)}</b><small>${S.mort[i] ? 'Mortgaged, no rent' : sub}${rent ? ' &middot; rent ' + fmt(rent) : ''}${H.lease(S, i) ? ' &middot; +' + fmt(H.lease(S, i)) + '/round' : ''}</small></div>${b}</div>`;
  }).join('');
  const debt = S.phase === 'debt' && S.debt ? `<p class="owe"><b>You owe ${fmt(S.debt.amt)}.</b> Cash ${fmt(p.cash)}.</p>` : '';
  soft(true);
  openModal(`<div class="sheet half"><h2>${esc(possessive(p.name))} property</h2>${debt}<div class="purse"><span>Cash<b>${fmt(p.cash)}</b></span><span>Worth<b>${fmt(H.netWorth(S, k))}</b></span>${S.steady ? '<span>Leases<b>+' + fmt(H.income(S, k)) + '/round</b></span>' : ''}</div>${rows ? '<p class="hintc">Build evenly across a full set. Sell storeys for half price.</p>' : ''}<div class="list">${rows || `<div class="empty">${Art.ui('house')}<p>No property yet. Go buy something lah!</p></div>`}</div><div class="row foot"><button class="big" id="x">${S.phase === 'debt' ? 'Back' : 'Done'}</button></div></div>`, (m) => {
    const back = () => { showBuilt(); if (after) after(); else if (S.phase === 'debt') debtSheet(); };
    modalCancel = back;
    $('#x', m).onclick = () => { closeModal(); back(); };
    m.querySelectorAll('[data-a]').forEach((el) => el.onclick = () => {
      const a = el.dataset.a, i = +a.slice(1);
      const fn = { b: H.build, s: H.sell, m: H.mortgage, u: H.unmortgage }[a[0]];
      const scroll = $('.sheet', m).scrollTop;
      if (NET && !NET.host) { NET.onState = () => manage(after); netSend({ t: 'mg', a }); return; }
      const ev = a[0] === 'g' ? H.buildSet(S, a.slice(1)) : fn(S, i, k);
      if (NET) netBcast({ t: 'st', S });
      ev.forEach((e) => { if (e.t === 'cash') floatText(k, (e.d > 0 ? '+' : '-') + fmt(Math.abs(e.d)), e.d > 0 ? '#16a34a' : '#c8102e'); });
      if (a[0] === 'b' || a[0] === 'g') { Snd.build(); if (!G3) CITY.hold = true; else { const x = ev.find((q) => q.t === 'build'); if (x) { look3('tile', { i: x.i }); setTimeout(() => boom3(x.i, 40), 420); } } ev.filter(e => e.t === 'build').forEach(e => { BUILT.set(e.i, e.lvl); if (e.lvl === 5) note3('tower'); }); } else Snd.coin();
      sync(); renderCells(); renderPlayers(); save();
      manage(after); if ($('.sheet', m)) $('.sheet', m).style.animation = 'none';
      $('.sheet', m).scrollTop = scroll;
    });
  });
}
let soldNote = '';
function soldSay(ev) {
  const down = new Map(), mt = []; ev.forEach((e) => { if (e.t === 'build' && e.down) down.set(e.i, (down.get(e.i) || 0) + 1); else if (e.t === 'mort' && e.on) mt.push(SHORT(H.SQ[e.i])); });
  const a = [...down].map(([i, n]) => n + (n === 1 ? ' storey' : ' storeys') + ' at ' + SHORT(H.SQ[i])), some = (l) => (l.length > 3 ? l.slice(0, 3).join(', ') + ' and ' + (l.length - 3) + ' more' : l.join(', '));
  return [a.length ? 'Sold ' + some(a) + '.' : '', mt.length ? 'Mortgaged ' + some(mt) + '.' : ''].filter(Boolean).join(' ');
}
function debtSheet() {
  if (S.phase !== 'debt' || !S.debt || !isHuman(S.debt.p)) return;
  const d = S.debt, p = S.players[d.p];
  const to = d.to >= 0 ? S.players[d.to].name : 'the bank';
  soft(true); modalOpt({ need: 'Tap Raise cash' });
  openModal(`<div class="sheet"><h2>Aiyo, not enough cash!</h2><p>You owe <b>${fmt(d.amt)}</b> to ${esc(to)} for ${esc(d.reason)}.</p><div class="purse"><span>You owe<b style="color:#c4162a">${fmt(d.amt)}</b></span><span>You have<b>${fmt(p.cash)}</b></span></div>${soldNote ? `<p class="setNote"><b>To raise the cash</b>${esc(soldNote)}</p>` : p.cash >= d.amt ? '' : '<p>Sell storeys or mortgage property to raise the rest.</p>'}<div class="row"><button class="big" id="pay" style="flex-basis:100%"${p.cash >= d.amt ? '' : ' disabled'}>Pay ${fmt(d.amt)}</button><button class="alt" id="mg">My property</button><button class="alt" id="auto">Raise it for me</button></div><div class="row"><button class="ghost" id="gg" style="background:none;color:#765040;box-shadow:inset 0 0 0 2px #ecd7b0">Declare bankrupt</button></div></div>`, (m) => {
    $('#pay', m).onclick = () => { closeModal(); if (soldNote) { slip('receipt', 'Paid.', soldNote, 'good'); feed(soldNote, d.p); soldNote = ''; } act(H.payDebt); };
    $('#mg', m).onclick = () => { closeModal(); manage(); };
    $('#auto', m).onclick = () => {
      if (NET && !NET.host) { NET.onState = debtSheet; netSend({ t: 'auto' }); return; }
      const rv = []; H.autoRaise(S, d.p, d.amt, rv); soldNote = soldSay(rv); if (NET) netBcast({ t: 'st', S }); sync(); renderAll(); save(); debtSheet();
    };
    $('#gg', m).onclick = () => { closeModal(); act(H.giveUp); };
  });
}
// Sets a deal would complete, for either side: [{ who, g, max }], max = the set's best tower rent.
function setsMade(o) {
  const after = { ...S, own: S.own.slice() }, out = [];
  o.give.forEach((i) => { after.own[i] = o.to; }); o.get.forEach((i) => { after.own[i] = o.from; });
  for (const who of [o.from, o.to]) for (const g in H.GROUPS) {
    if (H.groupOwned(S, g, who) || !H.groupOwned(after, g, who)) continue;
    after.lvl = S.lvl.slice(); H.GROUP_SQ[g].forEach((i) => { after.lvl[i] = 5; });
    out.push({ who, g, max: Math.max(...H.GROUP_SQ[g].map((i) => H.SQ[i].rents[6])) });
  }
  return out;
}
function dealNotes(o, me) {
  return setsMade(o).map((x) => x.who === me
    ? `<p class="dealNote good"><b>You complete ${esc(H.GROUPS[x.g].name)}.</b> You can build there, up to ${fmt(x.max)} rent.</p>`
    : `<p class="dealNote bad"><b>Careful: ${esc(S.players[x.who].name)} ${S.players[x.who].name === 'You' ? 'complete' : 'completes'} ${esc(H.GROUPS[x.g].name)}.</b> Rent there doubles now, and can reach ${fmt(x.max)} with towers.</p>`).join('');
}
function proposalSheet() {
  const o = S.proposal, from = S.players[o.from], me = S.players[o.to];
  const names = (a) => a.map((i) => esc(H.SQ[i].name)).join(', ');
  const getsLine = (o.give.length ? names(o.give) + (o.cashGive ? ' and ' : '') : '') + (o.cashGive ? fmt(o.cashGive) + (o.give.length ? '' : ' cash') : '');
  const lines = ['Bro, I need this one to complete my set. Help lah!', 'Eh, you sell me this, I treat you kopi.', 'Swee deal for you. Confirm plus chop.', 'Sell to me lah, you keep it also no use.'];
  soft(true); modalOpt({ need: 'Tap See the offer' });
  if (G3) look3('city');
  openModal(`<div class="sheet"><h2 class="sh2"><span class="tk">${Art.token(from.token)}</span><span>${esc(from.name)} wants a deal</span></h2><div class="reply">"${esc(o.reply || lines[(S.turns + o.get[0]) % lines.length])}"</div>${humans() > 1 ? '<p>' + esc(me.name) + ', this offer is for you.</p>' : ''}<div class="swapv"><div><small>They want</small><b>${names(o.get)}</b><small>List price ${fmt(o.get.reduce((v, i) => v + H.SQ[i].price, 0))}</small></div>${Art.ui('swap')}<div><small>You get</small><b>${getsLine}</b></div></div>${dealNotes(o, o.to)}${o.countered ? '' : `<p class="haggleAsk"><b>Want more?</b> Ask ${esc(from.name)} to add cash. You get one try.</p><div class="haggle">${H.COUNTER_ASKS.map((x) => `<button data-x="${x}">Ask ${fmt(x)} more</button>`).join('')}</div>`}<div class="row foot"><button class="alt" id="n">No thanks</button><button class="big" id="y">Deal</button></div></div>`, (m) => {
    m.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { closeModal(); act(H.counterProposal, +b.dataset.x); });
    $('#y', m).onclick = () => { closeModal(); act(H.answerProposal, true); };
    $('#n', m).onclick = () => { closeModal(); act(H.answerProposal, false); };
  });
}

// Looks for a deal a bot would say yes to that finishes one of your sets: the cheapest one, with you paying the least.
function goodDeal(k) {
  if (!S || !person(S, k)) return null; const out = [], me = S.players[k];
  const spare = H.SQ.filter((q) => S.own[q.i] === k && (q.type !== 'prop' || (H.GROUP_SQ[q.group].every((j) => S.lvl[j] === 0) && H.GROUP_SQ[q.group].filter((j) => S.own[j] === k).length < H.GROUP_SQ[q.group].length - 1)));
  for (const g in H.GROUP_SQ) {
    const ids = H.GROUP_SQ[g], miss = ids.filter((i) => S.own[i] !== k); if (miss.length !== 1 || ids.some((i) => S.lvl[i])) continue;
    const i = miss[0], to = S.own[i]; if (to < 0 || !isBot(to) || S.players[to].out || H.groupOwned(S, g, to)) continue;
    for (const gv of [[], ...spare.map((q) => [q.i])]) {
      const o = { from: k, to, give: gv, get: [i], cashGive: 0, cashGet: 0 }; let r = gv.length || true ? H.botJudge(S, o) : null;
      if (r && !r.ok && r.ask > 0) { o.cashGive = Math.ceil(r.ask / 50) * 50; if (o.cashGive > me.cash * 0.6) continue; r = H.botJudge(S, o); }
      if (!r || !r.ok || !H.tradeValid(S, o) || setsMade(o).some((x) => x.who === to)) continue;
      out.push({ o, g, cost: o.cashGive + gv.reduce((v, j) => v + H.SQ[j].price * 1.1, 0) });
    }
  }
  return out.sort((a, b) => a.cost - b.cost)[0] || null;
}
// Lots of cash and nothing to build: say once what would help, and open the trade with it filled in.
function nudgeFor(k) {
  const p = S.players[k]; if (p.cash < 8000 || (S.nudged && S.nudged[k]) || S.round < 4 || H.finalRound(S) || H.SQ.some((q) => H.canBuild(S, q.i, k))) return null;
  const l = []; for (const g in H.GROUP_SQ) { const ids = H.GROUP_SQ[g], miss = ids.filter((i) => S.own[i] !== k); if (!miss.length || miss.length > 2 || miss.length === ids.length || ids.some((i) => S.lvl[i])) continue; const i = miss.find((j) => S.own[j] >= 0 && !S.players[S.own[j]].out); if (i == null || miss.some((j) => S.own[j] < 0 && miss.length === 1)) continue; l.push({ g, i, to: S.own[i], n: miss.length }); }
  return l.sort((a, b) => a.n - b.n)[0] || null;
}
function nudgeCard(el, k, x) {
  const to = S.players[x.to], q = H.SQ[x.i]; (S.nudged = S.nudged || {})[k] = S.round;
  el.innerHTML = `<span class="tk">${Art.token(to.token)}</span><div><b>You have ${fmt(S.players[k].cash)} and nothing to build.</b><small>Trade for ${esc(q.short)} to ${x.n === 1 ? 'finish' : 'get closer to'} ${esc(H.GROUPS[x.g].name)}.</small></div><button class="go" id="swY">Trade</button><button class="alt" id="swN" aria-label="Not now">${Art.ui('close', true)}</button>`;
  el.style.setProperty('--pc', to.color); el.className = 'on'; insets3();
  $('#swY').onclick = () => { Snd.click(); el.className = ''; trade({ to: x.to, get: [x.i], cashGive: Math.round(q.price * 1.5 / 100) * 100 }); }; $('#swN').onclick = () => { Snd.click(); el.className = ''; insets3(); };
}
const dealSay = (o) => o.give.map((i) => SHORT(H.SQ[i])).concat(o.cashGive ? [fmt(o.cashGive)] : []).join(' + ');
// Now and then, on a calm turn, one card offers that deal. Never while in danger or in debt.
function swapCard() {
  const el = $('#swap'); if (!el) return; el.className = ''; el.innerHTML = '';
  if (!G3 || !S || busy || S.phase !== 'roll' || S.again || !isHuman(S.turn) || modal.classList.contains('show')) return;
  const k = S.turn, p = S.players[k], seen = S.swapAt || (S.swapAt = {}); if (p.jail || p.out || (seen[k] && S.round - seen[k] < 2 && seen[k] !== S.round)) return;
  if (S.swapNo === S.round * 10 + k) return; const risk = dangerNow(); if (risk && risk.chance >= ALARM) return;
  const d = goodDeal(k), rich = !d && nudgeFor(k); if (rich) { nudgeCard(el, k, rich); return; } if (!d) return; seen[k] = S.round; const to = S.players[d.o.to];
  el.innerHTML = `<span class="tk">${Art.token(to.token)}</span><div><b>${d.o.give.length ? 'Swap with ' + esc(nick(to.name)) : 'Buy ' + esc(SHORT(H.SQ[d.o.get[0]])) + ' from ' + esc(nick(to.name))} to finish ${esc(H.GROUPS[d.g].name)}?</b><small>You give ${esc(dealSay(d.o))}${d.o.give.length ? ' for ' + esc(SHORT(H.SQ[d.o.get[0]])) : ''}.</small></div><button class="go" id="swY">Deal</button><button class="alt" id="swN" aria-label="Not now">${Art.ui('close', true)}</button>`;
  el.style.setProperty('--pc', to.color); el.className = 'on'; insets3();
  $('#swY').onclick = () => { Snd.stamp(); el.className = ''; act(H.applyTrade, d.o); }; $('#swN').onclick = () => { Snd.click(); S.swapNo = S.round * 10 + k; el.className = ''; insets3(); };
}
// Trade builder (current human proposes)
function trade(pre) {
  const k = S.turn;
  const others = S.players.map((p, j) => j).filter((j) => j !== k && !S.players[j].out);
  if (!others.length) return;
  const st = { to: others[0], give: [], get: [], cashGive: 0, cashGet: 0, reply: '', ask: 0, final: false };
  if (pre && pre.get && others.includes(pre.to)) Object.assign(st, { to: pre.to, get: pre.get.slice(), cashGive: Math.min(pre.cashGive || 0, S.players[k].cash) });
  const tradeable = (p) => H.SQ.filter((q) => S.own[q.i] === p && (q.type !== 'prop' || H.GROUP_SQ[q.group].every((j) => S.lvl[j] === 0)));
  const chip = (q, sel, side) => { const col = q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : '#999'; return `<button aria-pressed="${sel}" class="chip${sel ? ' sel' : ''}" data-s="${side}" data-i="${q.i}" style="--g:${col}">${esc(SHORT(q))}${S.mort[q.i] ? ' (m)' : ''}</button>`; };
  function cashControl(side, amount) {
    const label = side === 'g' ? 'give' : 'get';
    return `<div class="cashBox">
      <div class="step"><button data-c="${side}-" data-amount="-100" aria-label="Reduce cash you ${label} by $100k">${Art.ui('minus')}</button>
        <b>${fmt(amount)}</b><button data-c="${side}+" data-amount="100" aria-label="Increase cash you ${label} by $100k">${Art.ui('plus')}</button></div>
      <div class="jumps">${[500,1000,0].map(n => `<button data-c="${side}" data-amount="${n}">${n ? '+' + fmt(n) : 'Clear'}</button>`).join('')}</div>
    </div>`;
  }
  function preview() {
    const after = { ...S, own: S.own.slice() };
    st.get.forEach(i => after.own[i] = k);
    st.give.forEach(i => after.own[i] = st.to);
    const cash = S.players[k].cash + st.cashGet - st.cashGive;
    const worth = H.netWorth(after, k) + st.cashGet - st.cashGive;
    const sets = [];
    for (const j of [k, st.to]) {
      for (const g in H.GROUPS) {
        if (!H.groupOwned(S, g, j) && H.groupOwned(after, g, j))
          sets.push(esc(H.say(j === k ? 'You' : S.players[j].name, 'complete')) + ' ' + H.GROUPS[g].name);
      }
    }
    return `<div class="setNote" aria-live="polite"><b>After the deal</b>
      Cash ${fmt(cash)} · Worth ${fmt(worth)}${S.steady ? ' · +' + fmt(H.income(after, k)) + '/round' : ''}
      ${sets.map(line => `<strong>${line}</strong>`).join('')}</div>`;
  }
  const best = goodDeal(k);
  const offerNow = () => ({ from: k, to: st.to, give: st.give.slice(), get: st.get.slice(), cashGive: st.cashGive, cashGet: st.cashGet });
  const halfAsk = () => Math.max(50, Math.round(st.ask / 2 / 50) * 50);
  const deal = (o, why) => { closeModal(); act(H.applyTrade, o); slip('swap', 'Deal!', S.players[o.to].name + ': "' + why + '"', 'good'); face(o.to, 'happy'); };
  let drawn = false;
  function draw() {
    const P = S.players[st.to], me = S.players[k];
    soft(true);
    openModal(`<div class="sheet tradeSheet"><h2>Trade</h2><div class="tabs">${others.map((j) => `<button data-t="${j}" class="${j === st.to ? 'sel' : ''}" style="--pc:${S.players[j].color};--pi:${inkOn(S.players[j].color)}"><span class="tk">${Art.token(S.players[j].token)}</span>${esc(nick(S.players[j].name))}</button>`).join('')}</div>
      <div class="cols"><div style="--pc:${me.color};--pi:${inkOn(me.color)}"><b>You give</b><div class="chips">${tradeable(k).map((q) => chip(q, st.give.includes(q.i), 'g')).join('') || '<small>Nothing to trade</small>'}</div>${cashControl('g', st.cashGive)}</div>
      <div style="--pc:${P.color};--pi:${inkOn(P.color)}"><b>You get</b><div class="chips">${tradeable(st.to).map((q) => chip(q, st.get.includes(q.i), 'r')).join('') || '<small>Nothing to trade</small>'}</div>${cashControl('r', st.cashGet)}</div></div>
      ${best && !(st.get.length === 1 && st.get[0] === best.o.get[0] && st.to === best.o.to) ? `<button class="goodD" id="gd">${Art.ui('star')}<span><b>Good deal</b> ${esc(dealSay(best.o))} for ${esc(SHORT(H.SQ[best.o.get[0]]))} finishes ${esc(H.GROUPS[best.g].name)}</span></button>` : ''}
      ${preview()}
      ${st.reply ? `<div class="reply">${esc(P.name)}: "${esc(st.reply)}"</div>` : ''}
      ${st.ask > 0 ? `<div class="haggle"><button class="go" id="payAsk"${H.tradeValid(S, H.withExtra(offerNow(), st.ask)) ? '' : ' disabled'}>Pay ${fmt(st.ask)} more</button>${st.final ? '' : `<button id="half">Offer ${fmt(halfAsk())} more</button>`}<button class="alt" id="walk">Walk away</button></div>` : ''}
      <p><small>Property with storeys in its set can't be traded. You have ${fmt(me.cash)}, ${esc(P.name)} has ${fmt(P.cash)}.</small></p>
      <div class="row foot"><button class="alt" id="x">Close</button><button class="big" id="go" style="flex-grow:2">Propose</button></div></div>`, (m) => {
      if (drawn) $('.sheet', m).style.animation = 'none'; drawn = true;
      $('#x', m).onclick = closeModal;
      m.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => { st.to = +b.dataset.t; st.get = []; st.cashGet = 0; st.reply = ''; st.ask = 0; st.ask = 0; draw(); });
      m.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { const arr = b.dataset.s === 'g' ? st.give : st.get, i = +b.dataset.i; const x = arr.indexOf(i); x >= 0 ? arr.splice(x, 1) : arr.push(i); st.reply = ''; st.ask = 0; draw(); });
      m.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
        const c = b.dataset.c, key = c[0] === 'g' ? 'cashGive' : 'cashGet', max = c[0] === 'g' ? me.cash : P.cash;
        const amount = Number(b.dataset.amount);
        st[key] = amount ? Math.max(0, Math.min(max, st[key] + amount)) : 0;
        st.reply = ''; st.ask = 0;
        const sheet = $('.sheet', m), scroll = sheet.scrollTop;
        draw();
        const nextSheet = $('.sheet', m);
        nextSheet.scrollTop = scroll;
        nextSheet.querySelector(`[data-c="${c}"][data-amount="${amount}"]`).focus({preventScroll:true});
      });
      if ($('#gd', m)) $('#gd', m).onclick = () => { Snd.good(); Object.assign(st, { to: best.o.to, give: best.o.give.slice(), get: best.o.get.slice(), cashGive: best.o.cashGive, cashGet: 0, reply: '', ask: 0 }); draw(); };
      if ($('#walk', m)) {
        $('#walk', m).onclick = () => { st.ask = 0; st.reply = 'Ok lah, next time.'; draw(); };
        $('#payAsk', m).onclick = () => { const o = H.withExtra(offerNow(), st.ask); if (H.tradeValid(S, o)) deal(o, 'Shiok, deal!'); };
        if ($('#half', m)) $('#half', m).onclick = () => {
          const x = halfAsk(), o = H.withExtra(offerNow(), x);
          if (!H.tradeValid(S, o)) { st.reply = 'Wah, you also don\'t have that much.'; draw(); return; }
          const r = H.haggle(S, offerNow(), st.ask, x);
          if (r.ok) deal(o, r.why);
          else { st.reply = r.why; st.ask = r.ask; st.final = true; Snd.bad(); draw(); }
        };
      }
      $('#go', m).onclick = () => {
        const o = { from: k, to: st.to, give: st.give.slice(), get: st.get.slice(), cashGive: st.cashGive, cashGet: st.cashGet };
        if (!H.tradeValid(S, o)) { st.reply = 'Huh? Put something in the deal first.'; draw(); return; }
        if (P.kind === 'bot') {
          const r = H.botJudge(S, o);
          if (r.ok) { closeModal(); act(H.applyTrade, o); slip('swap', 'Deal!', P.name + ': "' + r.why + '"', 'good'); }
          else { st.reply = r.why; st.ask = r.ask > 0 ? r.ask : 0; st.final = false; Snd.bad(); draw(); }
        } else if (NET) {
          closeModal(); act(H.propose, o); slip('swap', 'Offer sent.', 'Waiting for ' + P.name + ' to answer.', 'good');
        } else {
          openModal(`<div class="sheet"><h2>Pass the phone to ${esc(P.name)}</h2><p>${esc(me.name)} offers ${o.give.map((i) => esc(H.SQ[i].name)).concat(o.cashGive ? [fmt(o.cashGive)] : []).join(', ') || 'nothing'} for ${o.get.map((i) => esc(H.SQ[i].name)).concat(o.cashGet ? [fmt(o.cashGet)] : []).join(', ') || 'nothing'}.</p>${dealNotes(o, o.to)}<div class="row"><button class="big" id="y">Accept</button><button class="alt" id="n">Reject</button></div></div>`, (m2) => {
            $('#y', m2).onclick = () => { closeModal(); act(H.applyTrade, o); };
            $('#n', m2).onclick = () => { st.reply = 'No deal.'; draw(); };
          });
        }
      };
    });
  }
  draw();
}

function fullRulesHTML() {
  return `<ul class="rules"><li>Everyone starts with ${fmt(H.START_CASH)}, plus ${fmt(H.SEAT_BONUS)} more for each seat after the first, since going first is an edge. With the BTO Ballot on, everyone also gets 2 HDB homes in different estates, paid from that money. Roll two dice and move around the island.</li><li>Land on unowned property to buy it. Others pay you rent when they land on yours. If you pass, it goes to auction: everyone takes turns to raise the bid or drop out, and the top bid wins.</li><li>Every character has a small power, like collecting 10% more rent or buying 5% cheaper. You see it when you pick a character.</li><li>Chaos Mode: news every 2 rounds, wild events three times as often, and everyone starts with a sabotage card and gets one at every Payday.</li><li>Mini games: three times in a 15-round game, everybody plays a quick game at once. First place gets ${fmt(MG_PRIZE[0])}, last place ${fmt(MG_LAST)}. You can skip one, or switch them off before you start.</li><li>Daily challenge: the same starting board for everyone today. Beat your best score.</li><li>Unowned squares show their price. Owned ones show a tag in the owner's colour with the rent you pay there.</li><li>Every 3 rounds a breaking news headline hits, with a kopitiam rumour one round before. It can pay or charge everyone, or double or halve rents for some areas for 3 rounds.</li><li>Kopi Talk sometimes brings a lobang: put money in for a chance at a big payout, or play safe. Your choice.</li><li>Once in a blue moon, something wild happens: an en bloc jackpot, Ah Gong's inheritance, a circuit breaker or a property bubble.</li><li>Jackpot machine: you start with one spin and get another at every Payday. Bet ${H.SPIN_BETS.map(fmt).join(', ')}. Three durians pay ${H.SPIN_PAYS[0].x}x, three ang baos ${H.SPIN_PAYS[1].x}x, three oranges ${H.SPIN_PAYS[2].x}x, and three kopi give your bet back. The sheet shows your chance of a cash win before you spin. The machine is kinder to whoever is last and stingier to whoever leads.</li><li>The jackpot pot starts at ${fmt(H.POT_START)} and must drop before ${fmt(H.POT_CAP)}. Part of every losing bet, plus some GST and ERP, grows it. When it drops, a ${fmt(H.SPIN_BETS[2])} bet takes all of it, ${fmt(H.SPIN_BETS[1])} takes half and ${fmt(H.SPIN_BETS[0])} a quarter. After a win of up to ${fmt(H.BIG_LIMIT)}, go home with it or go big once: an even chance to double it. Huat Hour gives everyone a free spin, and 2 to whoever is last.</li><li>4D pool: buy one ${fmt(H.FOUR_PRICE)} number per draw. One number comes out every ${H.FOUR_EVERY} rounds and once more when the game ends. The closest ticket takes the whole pool. If the bank's own number is closer than everyone's, the pool rolls over to the next draw.</li><li>Danger rolls: when a big rent is within reach of your next roll, the deadly squares light up red, with the odds of landing on one.</li><li>Own a whole colour set to double the rent and build storeys (up to 4, then a Tower). Build evenly.</li><li>Pass Payday to collect ${fmt(H.PAYDAY)} and a power-up, if you're not holding one: Grab Shortcut (+3 steps), Rent Shield (skip your next rent) or Taxman Visit (the richest other player pays you up to $1M). The further behind you are, the better your odds of the Taxman.</li><li>Hawker Centre: pick 1 of 3 ang baos.</li><li>Sabotage cards come from Payday, Kopi Talk and Ang Bao. Hold up to 2. Complain to MP stops a player's rent for a round, MRT Breakdown cancels their next roll, Report to IRAS taxes the richest player, Call Your Father pays you $1M, and Mother's Slipper blocks the next sabotage played on you.</li><li>MRT lines pay more the more lines you own. Senoko and Marina Barrage charge by the dice roll.</li><li>Kena ICT sends you to Tekong. Roll doubles, pay ${fmt(H.BAIL)} or use an exemption letter to book out. Three doubles in a row also sends you there.</li><li>Short of cash? Sell storeys or mortgage property. Can't pay at all? Bankrupt, GG.</li><li>Trade anytime on your turn. If a bot names a price, you can pay it, offer less, or walk away. Bots may offer you deals too.</li><li>With a round limit, the last 3 rounds are Huat Hour: night falls and landing rent is 1.5x. The richest player (cash plus property) wins when time is up.</li><li>The GitHub version counts how many games are played, with no names and no cookies.</li></ul>`;
}
const HOWTO = [
  { ic: 'die', h: 'Roll and move', t: 'Tap Roll. Your piece walks around Singapore.' },
  { ic: 'house', h: 'Buy where you land', t: 'Land on an empty place? Buy it if you like. It turns your colour.' },
  { ic: 'coin', h: 'Collect rent', t: 'When others land on your place, they pay you. When you land on theirs, you pay.' },
  { ic: 'crown', h: 'Richest wins', t: 'Your score is cash plus property and buildings. Highest net worth wins.' },
];
function howToHTML() {
  return `<div class="howto">${HOWTO.map((x, n) => `<div class="hstep"><div class="hn">${n + 1}</div><div class="hic">${Art.ui(x.ic)}</div><div><b>${x.h}</b><p>${x.t}</p></div></div>`).join('')}</div>`;
}
function rulesHTML() {
  const steady = S ? S.steady : prefs.steady && prefs.len;
  return howToHTML() + (steady ? '<p class="setNote"><b>Steady rent is on</b>At the end of each round, including the last, the bank pays 1% of each unmortgaged home’s price, 2% for a full set, 3–6% for 1–4 storeys and 8% for a tower. Payments round to $10k. Landing rent drops 35% from three storeys up. Only landing rent gets news and final bonuses.</p>' : '') + `<details class="more"><summary>All the rules</summary>${fullRulesHTML()}</details>`;
}
function showHowTo(after) {
  soft(true);
  openModal(`<div class="sheet"><h2>How to play</h2>${rulesHTML()}<div class="row foot"><button class="big" id="x">Let's go!</button></div></div>`, (m) => { const go = () => { prefs.tut = 1; store.set(PREFS, prefs); if (after) after(); }; modalCancel = go; $('#x', m).onclick = () => { closeModal(); go(); }; });
}
// one-line tips the first time something happens in a game
let TIPS_SEEN = new Set();
let tipQ = null, tipTimer = 0;
function tip(key, text) {
  if (!prefs.tips || TIPS_SEEN.has(key) || !S || humans() === 0) return;
  TIPS_SEEN.add(key); tipQ = { text, turn: S.turns, at: Date.now() }; tipShow();
}
// A tip waits until nothing else is talking, and leaves when the turn does.
function tipShow() {
  clearTimeout(tipTimer); if (!tipQ) return; const el = $('#tip'); if (!el || !S) { tipQ = null; return; }
  if (Date.now() - tipQ.at > 14000) { tipQ = null; return; }
  if (G3 && (bodyC.contains('mgon') || TALKING || talkBusy() || $('#slip').classList.contains('on') || $('#toast').classList.contains('on') || overlay3())) { tipTimer = setTimeout(tipShow, 450); return; }
  const text = tipQ.text; tipQ = null;
  el.querySelector('span').textContent = text; el.querySelector('i').innerHTML = Art.ui('bulb');
  el.onclick = tipOff; tip.turn = S.turns; tip.at = Date.now();
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(tip.t); tip.t = setTimeout(tipOff, 6500 / Math.min(prefs.speed, 2));
}
// A sheet or a title is coming: the tip steps aside and gets its turn later.
function tipHold() { const el = $('#tip'); if (!el || !el.classList.contains('show')) return; const text = el.querySelector('span').textContent, early2 = Date.now() - (tip.at || 0) < 1800; tipOff(); if (early2) { tipQ = { text, turn: S ? S.turns : 0, at: Date.now() }; tipTimer = setTimeout(tipShow, 600); } }
function tipOff() { clearTimeout(tip.t); clearTimeout(tipTimer); tipQ = null; $('#tip').classList.remove('show'); }
// One small line about speed, so a player can tell us how their phone copes. The city draws fewer frames behind a sheet
// on purpose, so this shows the last reading from play. Level 8 of 8 is the full picture.
let perfWas = null;
function perfLook() { if (!G3 || !S || document.hidden || mgOn || modal.classList.contains('show')) return; const s = c3('stats'); if (s && s.fps > 0) perfWas = s; }
function perf3() {
  const s = G3 && perfWas; if (!s) return '';
  const more = [s.scale ? 'scale ' + (+s.scale).toFixed(2) : '', s.passes ? s.passes + ' passes' : '', s.ms ? (+s.ms).toFixed(1) + ' ms' : ''].filter(Boolean).join(' · ');
  return Math.round(s.fps) + ' fps' + (Number.isFinite(s.level) ? ' · level ' + Math.max(1, 8 - s.level) + ' of 8' : s.quality ? ' · ' + esc(String(s.quality)) + ' quality' : '') + (more ? '<small>' + more + '</small>' : '');
}
function menu() {
  perfLook();
  soft(true);
  const tg = (id, icon, label, val, on = true, cls = '') => `<button id="${id}" class="${cls}">${Art.ui(icon)}<span>${label}</span><em class="${on ? '' : 'off'}">${val}</em></button>`, yn = (v) => (v ? 'On' : 'Off'), cam = G3 || state3 === 'loading' || prefs.flat;
  openModal(`<div class="sheet"><h2>Menu</h2><div class="togs">${tg('snd', prefs.sound ? 'sound' : 'mute', 'Sound', yn(prefs.sound), prefs.sound)}${tg('spd', 'speed', 'Speed', prefs.speed + 'x')}${tg('tips', 'bulb', 'Tips', yn(prefs.tips), prefs.tips)}${tg('aend', 'timer', 'Auto end turn', yn(prefs.autoEnd !== false), prefs.autoEnd !== false)}${G3 ? tg('koelB', 'bird', 'Uwu bird alarm', prefs.koel === false ? 'Off: it lets you sleep' : 'On: it calls when you take very long', koelOn(), 'w2') : ''}${tg('watch', 'eye', "Watch opponents' moves", prefs.watch === false ? 'Off: pieces jump to where they land' : 'On: you see every step', prefs.watch !== false, 'w2')}${G3 ? tg('photo', 'camera', 'Photo mode', 'Hide the controls') : ''}${cam ? tg('flat', 'tower', '3D city', G3 || state3 === 'loading' ? 'On' : 'Off: flat board', !prefs.flat) : ''}</div>${perf3() ? `<p class="perf">${perf3()}</p>` : ''}<details class="more"><summary>How to play</summary>${rulesHTML()}</details><div class="row foot"><button class="alt" id="quit">Main menu</button><button class="big" id="x" style="flex-grow:2">Back to game</button></div></div>`, (m) => {
    $('#x', m).onclick = closeModal;
    if ($('#photo', m)) $('#photo', m).onclick = () => { closeModal(); photoOn(); };
    if ($('#flat', m)) $('#flat', m).onclick = () => { prefs.flat = !!(G3 || state3 === 'loading'); store.set(PREFS, prefs); closeModal(); if (prefs.flat) flat3(); else { load3P = null; load3().then((ok) => { if (!ok) toast('This phone can\'t show the 3D city right now.'); }); } };
    $('#snd', m).onclick = () => { prefs.sound = !prefs.sound; store.set(PREFS, prefs); menu(); };
    $('#tips', m).onclick = () => { prefs.tips = !prefs.tips; store.set(PREFS, prefs); menu(); };
    $('#watch', m).onclick = () => { prefs.watch = prefs.watch === false; store.set(PREFS, prefs); menu(); };
    if ($('#koelB', m)) $('#koelB', m).onclick = () => { prefs.koel = prefs.koel === false; store.set(PREFS, prefs); if (koelOn()) Snd.koel(3); menu(); };
    $('#aend', m).onclick = () => { prefs.autoEnd = prefs.autoEnd === false; store.set(PREFS, prefs); menu(); };
    $('#spd', m).onclick = () => { prefs.speed = prefs.speed === 1 ? 2 : prefs.speed === 2 ? 4 : 1; store.set(PREFS, prefs); const b = $('#bSpeed'); if (b) b.textContent = prefs.speed + 'x'; pace3(); menu(); };
    $('#quit', m).onclick = () => {
      openModal(`<div class="sheet"><h2>Leave this game?</h2><p>${NET ? "You will leave the room. A bot takes your seat." : "This game will end and go back to the main menu."}</p><div class="row"><button class="alt" id="y">Main menu</button><button class="big" id="n">Keep playing</button></div></div>`, (m2) => {
        $('#y', m2).onclick = () => { closeModal(); clearTimeout(botTimer); if (NET) netLeave(); else store.del(SAVE); S = null; busy = false; setup(); };
        $('#n', m2).onclick = closeModal;
      });
    };
  });
}
// ---------------- Awards and win tally ----------------
const WINS = 'huat.wins.v1';
const AWARDS = [
  ['rentGot', 'Biggest Landlord', (v) => 'collected ' + fmt(v) + ' in rent'],
  ['rentPaid', 'Kena Most Rent', (v) => 'paid ' + fmt(v) + ' in rent'],
  ['bought', 'Shopaholic', (v) => v + ' places bought'],
  ['ang', 'Ang Bao King', (v) => fmt(v) + ' from hawker ang baos'],
  ['tekong', 'Tekong Regular', (v) => v + (v > 1 ? ' trips' : ' trip') + ' to Tekong'],
  ['doubles', 'Doubles Master', (v) => v + ' doubles rolled'],
];
function awardsHTML(delay) {
  const st = S.stats || [], out = [];
  for (const [key, title, desc] of AWARDS) {
    let bk = -1, bv = 0;
    st.forEach((x, k) => { if (x && x[key] > bv) { bv = x[key]; bk = k; } });
    if (bk < 0) continue;
    const p = S.players[bk];
    out.push(`<div class="aw rv" style="animation-delay:${(delay + out.length * 0.25).toFixed(2)}s"><span class="awt">${title}</span><b style="color:${p.color}">${esc(p.name)}</b><small>${desc(bv)}</small></div>`);
    if (out.length >= 4) break;
  }
  return out.length ? `<div class="awards"><div class="awh">Awards</div>${out.join('')}</div>` : '';
}
// One roast per player, from what happened in their game.
function roastAll(rank) {
  const st = S.stats || [], N = H.SQ.filter((q) => q.type === 'prop' || q.type === 'mrt').length;
  const g = (k, key) => (st[k] && st[k][key]) || 0;
  const top = (key) => { let bk = -1, bv = 0; S.players.forEach((p, k) => { if (!p.out && g(k, key) > bv) { bv = g(k, key); bk = k; } }); return bk; };
  const out = {}, used = new Set();
  const give = (k, t, line) => { if (k < 0 || out[k] || used.has(t)) return; out[k] = [t, line]; used.add(t); };
  const broke = [
    ['Financial Disaster', (n) => n ? 'Bought ' + n + (n === 1 ? ' place' : ' places') + '. Could not pay the bills. Back to the BTO queue.' : 'Ran out of cash before the fun started.'],
    ['Kena Bankrupt', () => 'Spent big, earned small. The bank says bye bye.'],
    ['Back to Renting', () => 'Sold everything to pay rent. Now sharing a room in Yishun.'],
  ];
  let bi = 0;
  rank.slice().reverse().forEach((r) => { if (r.p.out && bi < broke.length) { const [t, f] = broke[bi++]; give(r.k, t, f(g(r.k, 'bought'))); } });
  const lh = S.moments && S.moments.hit; if (lh && S.maxRounds && lh.round >= S.maxRounds && lh.amt >= 3000 && lh.p !== rank[0].k && !S.players[lh.p].out) give(lh.p, 'Heroic Last-Round Sponsor', 'Paid ' + fmt(lh.amt) + ' in the final round. The whole kopitiam stood up for you.');
  const w = rank[0].k, owns = S.own.filter((o) => o === w).length;
  if (owns >= N * 0.35) give(w, 'Property Tycoon', 'Owns ' + owns + ' places. Still complains about GST.');
  else give(w, 'Quiet Millionaire', 'Never showed off. Just counted the money.');
  const k1 = top('rentGot'); if (k1 >= 0 && g(k1, 'rentGot') > 1500) give(k1, 'Biggest Landlord', 'Collected ' + fmt(g(k1, 'rentGot')) + ' in rent. The tenants send their regards.');
  const k2 = top('rentPaid'); if (k2 >= 0 && g(k2, 'rentPaid') > 1500) give(k2, 'Kena Most Rent', 'Paid ' + fmt(g(k2, 'rentPaid')) + ' in rent. Generous to a fault.');
  const net = S.players.map((p, k) => (p.out ? 0 : g(k, 'luckOut') - g(k, 'luckIn'))), lk = net.indexOf(Math.max(...net)), un = net.indexOf(Math.min(...net));
  if (net[lk] >= 1500) give(lk, 'Lucky Star', 'Up ' + fmt(net[lk]) + ' from jackpot and 4D. Please touch my ticket.');
  if (net[un] <= -2000) give(un, 'Jackpot Sponsor', 'Fed the machine ' + fmt(-net[un]) + '. Very generous.');
  const k3 = top('sabbed'); if (k3 >= 0 && g(k3, 'sabbed') >= 2) give(k3, 'Everyone\'s Target', 'Sabotaged ' + g(k3, 'sabbed') + ' times. Must be the face.');
  const k4 = top('sab'); if (k4 >= 0 && g(k4, 'sab') >= 2) give(k4, 'Chief Troublemaker', 'Played ' + g(k4, 'sab') + ' sabotage cards. The MP office knows them by name.');
  const k5 = top('coe'); if (k5 >= 0) give(k5, 'COE Warrior', 'Paid big for a COE. Worth it, trust me.');
  const k6 = top('tekong'); if (k6 >= 0 && g(k6, 'tekong') >= 2) give(k6, 'Tekong Regular', g(k6, 'tekong') + ' trips to Tekong. Practically a resident.');
  const k7 = top('tenants'); if (k7 >= 0 && g(k7, 'tenants') > 300) give(k7, 'Landlord Life', 'Tenants paid ' + fmt(g(k7, 'tenants')) + '. Passive income king.');
  const k8 = top('ang'); if (k8 >= 0 && g(k8, 'ang') > 0) give(k8, 'Ang Bao Hunter', fmt(g(k8, 'ang')) + ' from hawker ang baos. Uncle\'s favourite.');
  const k9 = top('bought'); if (k9 >= 0) give(k9, 'Shopaholic', g(k9, 'bought') + (g(k9, 'bought') === 1 ? ' place' : ' places') + ' bought. Never saw a showflat they did not like.');
  const last = rank[rank.length - 1].k;
  if (!S.players[last].out) give(last, 'Still Renting', 'Next game confirm huat. Maybe.');
  rank.forEach((r) => { if (!r.p.out) give(r.k, 'Steady Lah', 'Middle of the pack, zero drama.'); });
  rank.forEach((r) => { if (!out[r.k]) out[r.k] = r.p.out ? ['Game Over Lah', 'Ran out of money. Better luck next CNY.'] : ['Steady Lah', 'Middle of the pack, zero drama.']; });
  return out;
}
function countUp(el, v, delay, dur) {
  setTimeout(() => {
    const t0 = performance.now();
    const f = (t) => { const x = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - x, 3); el.textContent = fmt(Math.round(v * e / 10) * 10); if (x < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }, delay);
}
// ---------------- Looks and records ----------------
// Everything here is earned by playing. Kept on this phone, with a version number.
const LOOKS = 'huat.looks.v1', RUN = 'huat.run.v1';
const SHELF = {
  theme: [
    { id: 'classic', name: 'Classic', line: 'The Singapore you know.' },
    { id: 'garden', name: 'Glasshouse', line: 'Orchids, lily ponds and one big waterfall.', need: ['games', 8] },
    { id: 'cny', name: 'Reunion Night', line: 'Lanterns, lion dance, kumquats everywhere.', pack: 'cny' },
    { id: 'neon', name: 'Neon Night', line: 'Rain, neon and supper at 2am.', pack: 'neon' },
  ],
  dice: [
    { id: 'classic', name: 'Classic', line: 'Honest dice. Mostly.' },
    { id: 'kopi', name: 'Kopi', line: 'Kopi O, siu dai, double six.', need: ['games', 3] },
    { id: 'jade', name: 'Jade', line: 'Ah Ma says jade brings luck.', need: ['sets', 5] },
    { id: 'gold', name: 'Gold', line: 'Very subtle. Very humble.', need: ['cards', 1] },
  ],
  outfit: [
    { id: 'none', name: 'No outfit', line: 'Simple. Classic. You.' },
    { id: 'party', name: 'Party hat', line: 'You finished a game. Party!', need: ['games', 1] },
    { id: 'helmet', name: 'Site helmet', line: 'For people who build tall tall.', need: ['towers', 5] },
    { id: 'crown', name: 'Crown', line: 'Landlord of landlords.', need: ['wins', 3] },
    { id: 'orange', name: 'Mandarin', line: 'Carry two. Wear one.', pack: 'cny' },
    { id: 'shades', name: 'Shades', line: 'Too cool to pay rent.', pack: 'neon' },
    { id: 'army', name: 'Reservist', line: 'Kena ICT so often, might as well.', need: ['ict', 5] },
    { id: 'uncle', name: 'Kopitiam uncle', line: 'Knows everybody. Owns half of it.', need: ['games', 15] },
    { id: 'lion', name: 'Lion dance', line: 'Dong dong chiang!', need: ['sets', 12] },
    { id: 'koel', name: 'Uwu bird', line: 'Sits on your head. Calls when you win.', secret: 'Somebody is noisy at 5am.' },
  ],
};
const PACKS = { cny: { theme: 'cny', outfit: 'orange', dice: 'gold' }, neon: { theme: 'neon', outfit: 'shades' } };
const KIND = { theme: ['Cities', 'city'], dice: ['Dice', 'dice'], outfit: ['Outfits', 'outfit'] };
const NEED = {
  games: (n) => (n === 1 ? 'Finish a game' : 'Finish ' + n + ' games'), wins: (n) => 'Win ' + n + ' games', towers: (n) => 'Build ' + n + ' towers',
  sets: (n) => 'Complete ' + n + ' full sets', ict: (n) => 'Go to Tekong ' + n + ' times', cards: () => 'Fill a stamp card: 7 daily challenges',
};
let LK = null;
function looks() {
  if (LK) return LK;
  const x = store.get(LOOKS), ok = x && x.v === 1 && x.stats && x.eq;
  LK = { v: 1, eq: Object.assign({ theme: 'classic', dice: 'classic', outfit: 'none' }, ok ? x.eq : {}), stats: Object.assign({ ict: 0, games: 0, wins: 0, towers: 0, sets: 0, cards: 0, rent: 0, tower: 0, best: 0, streak: 0 }, ok ? x.stats : {}), got: ok && Array.isArray(x.got) ? x.got : [], fresh: ok && Array.isArray(x.fresh) ? x.fresh : [], tried: ok && Array.isArray(x.tried) ? x.tried : [] };
  if (!ok) { // someone who played before 3.0 keeps the credit for it
    const w = store.get(WINS) || {}, d = store.get('huat.daily.v1') || {};
    LK.stats.games = Object.values(w).reduce((a, b) => a + (+b || 0), 0); LK.stats.wins = +w.You || 0; LK.stats.best = Math.max(0, ...Object.values(d).map((v) => +v || 0));
    if (LK.stats.games) earn();
  }
  for (const k in SHELF) if (!SHELF[k].some((it) => it.id === LK.eq[k] && have(k, it))) LK.eq[k] = SHELF[k][0].id;
  return LK;
}
const saveLooks = () => store.set(LOOKS, LK);
const have = (kind, it) => !it.need && !it.pack && !it.secret ? true : LK.got.includes(kind + ':' + it.id);
const pay4 = (it) => Math.min(it.need[1], LK.stats[it.need[0]] || 0); // progress so far
// Hands out whatever has just been reached. Returns the new ones.
function earn() {
  const L = LK || looks(), out = [];
  for (const kind in SHELF) for (const it of SHELF[kind]) if (it.need && !have(kind, it) && pay4(it) >= it.need[1]) { L.got.push(kind + ':' + it.id); L.fresh.push(kind + ':' + it.id); out.push({ kind, it }); }
  saveLooks(); return out;
}
const findLook = (key) => { const [kind, id] = key.split(':'), it = (SHELF[kind] || []).find((x) => x.id === id); return it ? { kind, it } : null; };
// What this phone's player is wearing now. A pack on trial counts for that one game.
function worn() { const e = looks().eq, t = S && S.trial && PACKS[S.trial]; return t ? Object.assign({}, e, t) : e; }
const myToken = () => { const q = prefs.seats || DEF; return (q.find((x) => x.kind === 'human') || q[0]).token; };
// What happened in the game being played, for records and unlocks. Survives closing the app.
let RUNX = null;
function runOf() {
  const id = S.gid || (S.gid = Date.now() + '-' + Math.floor(Math.random() * 1e6));
  if (RUNX && RUNX.id === id) return RUNX;
  const x = store.get(RUN); RUNX = x && x.v === 1 && x.id === id ? x : { v: 1, id, towers: 0, sets: 0, rent: 0, tower: 0 }; return RUNX;
}
function note3(kind, v) {
  if (!S) return; const r = runOf();
  if (kind === 'tower') { r.towers++; if (!r.tower) r.tower = S.round; } else if (kind === 'set') r.sets++; else if (kind === 'rent') r.rent = Math.max(r.rent, v);
  store.set(RUN, r);
}
// Called once when a game ends on this phone.
function tallyGame() {
  if (!S || S.tallied || !S.players.some((p, k) => isHuman(k))) return []; S.tallied = true;
  const L = looks(), r = runOf(), st = L.stats;
  st.games++; if (isHuman(S.winner)) st.wins++; const me = S.players.findIndex((p, k) => isHuman(k)); st.ict = (st.ict || 0) + ((S.stats && S.stats[me] && S.stats[me].tekong) || 0); st.towers += r.towers; st.sets += r.sets; st.rent = Math.max(st.rent, r.rent); if (r.tower && (!st.tower || r.tower < st.tower)) st.tower = r.tower;
  if (S.trial && !L.tried.includes(S.trial)) L.tried.push(S.trial);
  store.del(RUN); RUNX = null; return earn();
}
// The home screen shows your own city, with your own piece walking about in it.
function home3() {
  if (!G3) return; const e = looks().eq; insWas = null;
  c3('showcase', null); c3('setTheme', e.theme); c3('setDice', e.dice); c3('setSky', 'day', true); skyWas = ''; c3('attract');
  try { const p = window.City.pieces[0]; if (p) { p.token = myToken(); p.color = COLORS[0]; p.outfit = ''; c3('setOutfit', 0, e.outfit); } } catch (x) { /* the borrowed piece will do */ }
  view3 = 'attract'; insets3();
}
// ---------------- Collection ----------------
// Real pictures from the 3D world (src/thumbs.js) when they are there, drawings when not.
function lookPic(kind, id) {
  const T = typeof Thumbs !== 'undefined' ? Thumbs : null, src = T && ((T[kind] && T[kind][id]) || T[kind + ':' + id] || T[kind + '-' + id] || T[id]);
  return typeof src === 'string' && src.startsWith('data:image/') ? `<img src="${src}" alt="" class="thP">` : kind === 'mini' ? '' : Art.look(kind, id);
}
// What stands under a lock: the goal and how far you are.
const goalLine = (it) => (it.secret ? it.secret : it.pack ? 'Coming soon' : `${NEED[it.need[0]](it.need[1])}<u><i style="width:${Math.round(100 * pay4(it) / it.need[1])}%"></i></u>${pay4(it)} of ${it.need[1]}`);
let cityT = 0;
function showLook(o) { if (!G3) return; const e = looks().eq; c3('showcase', Object.assign({ theme: e.theme, dice: e.dice, outfit: e.outfit, token: myToken(), color: COLORS[0] }, o)); view3 = 'shop'; insets3(); }
function showCity(id) { if (!G3) return; c3('showcase', null); c3('setTheme', id); if (view3 !== 'attract') { c3('setSky', 'day', true); c3('attract'); view3 = 'attract'; } insets3(); }
function collection(tab = 'theme', pickId) {
  const L = looks(); let sel = pickId || L.eq[tab] || 'classic';
  bodyC.add('shelf');
  const close = () => { clearTimeout(cityT); bodyC.remove('shelf'); L.fresh = []; saveLooks(); home3(); if (redrawHome) redrawHome(); };
  // A city you tap comes alive behind the sheet for ten seconds, then your own comes back.
  const show = () => { clearTimeout(cityT); if (tab === 'theme') { showCity(sel); if (sel !== L.eq.theme) cityT = setTimeout(() => { if (bodyC.contains('shelf') && tab === 'theme') showCity(L.eq.theme); }, 10000); } else if (tab === 'dice') showLook({ dice: sel }); else if (tab === 'outfit') showLook({ outfit: sel, hideDice: true }); else showLook({}); };
  function detail(kind, it) {
    const on = L.eq[kind] === it.id, got = have(kind, it);
    if (got) return `<div class="lkD"><div><b>${esc(it.name)}</b><p>${esc(it.line)}</p></div>${on ? `<span class="ok1">${Art.ui('check')}In use</span>` : `<button class="big" id="lkUse">Use it</button>`}</div>`;
    if (it.secret) return `<div class="lkD"><div><b>???</b><p>${esc(it.secret)}</p></div></div>`;
    if (it.pack) { const t = L.tried.includes(it.pack); return `<div class="lkD"><div><b>${esc(it.name)}</b><p>${esc(it.line)}</p><p class="soon">Festive pack, coming soon.${t ? ' Hope you liked your try.' : ''}</p></div>${t ? '' : '<button class="big" id="lkTry">Try it for one game</button>'}</div>`; }
    const n = pay4(it), of = it.need[1];
    return `<div class="lkD"><div><b>${esc(it.name)}</b><p>${esc(it.line)}</p><div class="prog"><i style="width:${Math.round(100 * n / of)}%"></i><span>${NEED[it.need[0]](of)}</span><em>${n} of ${of}</em></div></div></div>`;
  }
  const records = () => { const s = L.stats, row = (icon, label, v) => `<div>${Art.ui(icon)}<span>${label}</span><b>${v}</b></div>`; return `<div class="recs">${row('crown', 'Wins', s.wins)}${row('flag', 'Games finished', s.games)}${row('coin', 'Biggest rent collected', s.rent ? fmt(s.rent) : 'None yet')}${row('tower', 'Fastest tower', s.tower ? 'Round ' + s.tower : 'None yet')}${row('daily', 'Best daily score', s.best ? fmt(s.best) : 'None yet')}${row('star', 'Longest daily streak', s.streak ? s.streak + (s.streak === 1 ? ' day' : ' days') : 'None yet')}</div>`; };
  let first = true;
  function draw() {
    const kind = tab === 'rec' ? null : tab, it = kind && SHELF[kind].find((x) => x.id === sel);
    soft(true);
    openModal(`<div class="sheet shelfS"${first ? '' : ' style="animation:none"'}><h2>Collection</h2><div class="tabs lk">${Object.keys(SHELF).map((k) => `<button data-tab="${k}" class="${k === tab ? 'sel' : ''}">${KIND[k][0]}${L.fresh.some((f) => f.startsWith(k + ':')) ? '<i class="dot"></i>' : ''}</button>`).join('')}<button data-tab="rec" class="${tab === 'rec' ? 'sel' : ''}">Records</button></div>
      ${kind ? `<div class="lkG${SHELF[kind].length > 6 ? ' rowS' : ''}">${SHELF[kind].map((x) => `<button data-id="${x.id}" class="${x.id === sel ? 'sel' : ''}${have(kind, x) ? '' : x.secret ? ' no dark' : ' no'}">${x.secret && !have(kind, x) ? Art.look(kind, x.id) : lookPic(kind, x.id)}<span>${have(kind, x) || !x.secret ? esc(x.name) : '???'}</span>${have(kind, x) ? '' : `<small>${goalLine(x)}</small>`}${L.eq[kind] === x.id ? `<i class="bd in">${Art.ui('check', true)}</i>` : have(kind, x) ? '' : `<i class="bd">${Art.ui('lock')}</i>`}</button>`).join('')}</div>${detail(kind, it)}${kind === 'outfit' ? `<button class="chpc" id="lkP"><span class="tk">${Art.token(myToken())}</span><span>${esc(Art.TOKENS[myToken()].name)}</span><em>Change character</em></button>` : ''}` : records()}</div>`, (m) => {
      modalCancel = close; first = false;
      { const row = $('.rowS', m), on = row && $('.sel', row); if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2; }
      m.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { Snd.click(); tab = b.dataset.tab; sel = L.eq[tab] || ''; draw(); show(); });
      m.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { Snd.click(); sel = b.dataset.id; draw(); show(); });
      if ($('#lkUse', m)) $('#lkUse', m).onclick = () => { Snd.stamp(); L.eq[kind] = sel; saveLooks(); draw(); };
      if ($('#lkTry', m)) $('#lkTry', m).onclick = () => { Snd.huat(); const pack = it.pack; closeModal(); bodyC.remove('shelf'); L.fresh = []; saveLooks(); playNow(pack); };
      if ($('#lkP', m)) $('#lkP', m).onclick = () => { Snd.click(); const q = (prefs.seats || DEF).map((x) => Object.assign({}, x)), k = Math.max(0, q.findIndex((x) => x.kind === 'human')); charSheet(q, k, () => { prefs.seats = q; store.set(PREFS, prefs); first = true; draw(); show(); }, true); };
    });
    insets3();
  }
  draw(); show();
}
let redrawHome = null, playNow = () => {};
// A new look gets its own moment: the city clears, the thing itself on a stand, and one question.
function reveal(list, done) {
  const L = looks(), todo = list.slice(), el = $('#reveal');
  const step = () => {
    const x = todo.shift(); if (!x) { el.className = ''; el.innerHTML = ''; bodyC.remove('show1'); insets3(); done(); return; }
    bodyC.add('show1'); bodyC.remove('ended', 'photo');
    if (x.kind === 'theme') { c3('showcase', null); c3('setTheme', x.it.id); c3('setSky', 'gold', true); look3('orbit', { near: 1 }); } else showLook(x.kind === 'dice' ? { dice: x.it.id } : { outfit: x.it.id, hideDice: true });
    el.innerHTML = `<div class="rvT"><small>New ${KIND[x.kind][1]}!</small><b>${esc(x.it.name)}</b></div><div class="rvB"><p>${esc(x.it.line)}</p><div class="row"><button class="alt" data-v="0">Later</button><button class="big" data-v="1">${x.kind === 'outfit' ? 'Wear it' : 'Use it'}</button></div></div>${G3 ? '' : `<div class="rvP">${Art.look(x.kind, x.it.id)}</div>`}`;
    el.className = 'on'; insets3(); Snd.huat(); buzz([60, 40, 120]); FX.burst(innerWidth / 2, innerHeight * 0.3, 70, 'confetti'); setTimeout(() => c3('confetti', c3('at', 0, 3), 60, 2, 3), 300);
    el.querySelectorAll('[data-v]').forEach((b) => b.onclick = () => { if (b.dataset.v === '1') { L.eq[x.kind] = x.it.id; Snd.stamp(); } else Snd.click(); L.fresh = L.fresh.filter((f) => f !== x.kind + ':' + x.it.id); saveLooks(); step(); });
  };
  step();
}
// ---------------- Daily streak ----------------
// One stamp a day, seven to a card. One missed day in any week is forgiven.
const STREAK = 'huat.streak.v1';
const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function streak(days, today = new Date()) {
  const had = new Set(days), d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12), back = () => d.setDate(d.getDate() - 1);
  let n = 0, since = 99; const done = had.has(dayKey(d)); if (!done) back();
  for (let g = 0; g < 4000; g++) {
    if (had.has(dayKey(d))) { n++; since++; back(); continue; }
    if (since < 7) break; // already used this week's free miss
    back(); if (!had.has(dayKey(d))) break; since = 0;
  }
  return { n, done };
}
function dailyDays() { const x = store.get(STREAK); return x && x.v === 1 && Array.isArray(x.days) ? x.days : []; }
function stampToday() {
  const days = dailyDays(), k = todayKey(); if (days.includes(k)) return; days.push(k); store.set(STREAK, { v: 1, days: days.slice(-400) });
  const n = streak(days).n, L = looks(); L.stats.streak = Math.max(L.stats.streak, n); if (n % 7 === 0) L.stats.cards++; saveLooks();
}
const stampsHTML = (n, done) => { const on = n ? (n - 1) % 7 + 1 : 0, next = !done && on < 7 ? on : -1; return `<span class="stamps">${Array.from({ length: 7 }, (_, i) => `<i class="${i < (done || on < 7 ? on : 0) ? 'on' : i === (on === 7 && !done ? 0 : next) ? 'nx' : ''}">${i < (done || on < 7 ? on : 0) ? Art.stamp() : i + 1}</i>`).join('')}</span>`; };
const streakLine = ({ n, done }) => (done ? (n > 1 ? n + ' days in a row. New board tomorrow.' : 'Stamped for today. New board tomorrow.') : n ? n + (n === 1 ? ' stamp' : ' stamps') + ' so far. Today’s board is ready.' : 'Same board for everyone. One stamp a day.');
// ---------------- Moment of the Game and the share picture ----------------
// Turns the best story the engine remembered into words. null when nothing dramatic happened.
function theMoment() {
  const m = H.bestMoments(S)[0]; if (!m) return null;
  const nm = (k) => S.players[k].name, you = (k) => (nm(k) === 'You' ? 'you' : nm(k)), poss = (k) => (nm(k) === 'You' ? 'your' : possessive(nm(k)));
  const at = m.i != null ? H.SQ[m.i].name : '', who = [m.p, m.to].filter((k) => k != null && k >= 0);
  const x = {
    hit: () => ['WALAO!', fmt(m.amt), nm(m.p) + ' landed on ' + poss(m.to) + ' ' + at + (m.lvl === 5 ? ' tower' : '') + '. Ouch.'],
    dodge: () => ['HENG AH!', fmt(m.amt), nm(m.p) + ' missed ' + poss(m.to) + ' ' + at + ' by ' + m.by + (m.by === 1 ? ' step' : ' steps') + '. Money saved.'],
    broke: () => ['GG!', 'Bankrupt', nm(m.p) + ' went broke at ' + poss(m.to) + ' ' + at + '.'],
    deal: () => ['WORST DEAL EVER', fmt(m.paid), nm(m.p) + ' traded ' + at + ' to ' + you(m.to) + (m.cash ? ' for ' + fmt(m.cash) : '') + ', then paid all this rent there.'],
    comeback: () => ['COMEBACK!', fmt(m.gap) + ' behind', nm(m.p) + ' came from dead last in round ' + m.round + ' to win it all.'],
    lobang: () => ['LOBANG HUAT!', fmt(m.amt), nm(m.p) + ' put in ' + fmt(m.cost) + ' and walked away with this.'],
    jackpot: () => [m.pot ? 'JACKPOT!' : 'WENT BIG!', fmt(m.amt), nm(m.p) + (m.pot ? ' was at the machine when the pot dropped' : ' bet ' + fmt(m.bet) + ' at the jackpot machine' + (m.n ? ' and doubled it' : '')) + '.'],
    gobig: () => ['SWAY!', fmt(m.amt), nm(m.p) + ' could have gone home with this. Went big and lost it all.'],
    strike: () => ['4D POOL!', fmt(m.amt), nm(m.p) + ' bought ' + m.num + (m.off ? ', only ' + m.off + ' away from the draw, and took the pool.' : ' and hit the number exactly.')],
    enbloc: () => ['EN BLOC!', fmt(m.amt), 'A developer bought ' + poss(m.p) + ' ' + at + ' home.'],
  }[m.kind];
  if (!x) return null;
  const [tag, big, text] = x();
  return { tag, big, text, who, i: m.i, lvl: m.lvl || 0, round: Math.min(m.round || S.round, S.maxRounds || Infinity), kind: m.kind };
}
const GAME_URL = () => (/github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://zackontherun.github.io/HuatAh/');
function shareText(rank, roasts, mom) {
  const lines = rank.map((r, n) => (n + 1) + '. ' + r.p.name + ' ' + (r.p.out ? 'bankrupt' : fmt(r.v)) + ' - ' + roasts[r.k][0]);
  return 'Huat Ah! results\n' + lines.join('\n') + (mom ? '\n' + mom.tag + ' ' + mom.big + ': ' + mom.text : '') + '\nPlay: ' + GAME_URL();
}
// Draws the result as a 1080 x 1350 picture made for the group chat: the city, the moment with the face
// that went with it, one line of Singlish, and who came where.
const SHARE_LINES = {
  hit: ['Confirm must eat Maggi for one month.', 'Even my CPF also cry.', 'Can pay by GST voucher or not?'], dodge: ['Heng ah. Almost sleep at void deck.', 'Ah Gong bless me one.'], broke: ['Go Johor stay already, cheaper.', 'Back to the BTO queue.'],
  deal: ['Swee deal, they said.', 'Never trade when hungry.'], comeback: ['Never say die, only say huat.', 'Last to first. You see lah.'], lobang: ['Uncle was right for once.', 'This lobang confirm plus chop.'], jackpot: ['Ong until cannot stop.', 'Today my lucky day.'],
  gobig: ['Should have gone home.', 'Greedy, then like that lor.'], strike: ['Please touch my ticket.', 'Tua pek kong bless me.'], enbloc: ['Developer calls, I answer.', 'Tear it down. I also happy.'],
};
const SHARE_FACE = { hit: ['cry', 'money'], dodge: ['phew', 'angry'], broke: ['dead', 'smug'], deal: ['cry', 'money'], comeback: ['win'], lobang: ['win'], jackpot: ['win'], gobig: ['cry'], strike: ['win'], enbloc: ['money'] };
async function sharePicture(rank, roasts, mom) {
  const PW = 1080, PH = 1350, cv = document.createElement('canvas'), c = cv.getContext && cv.getContext('2d');
  if (!c || !cv.toBlob) return null;
  cv.width = PW; cv.height = PH;
  try { await Promise.all(['800 90px "Baloo 2"', '800 34px Nunito'].map((f) => document.fonts.load(f))); } catch (e) { /* system fonts will do */ }
  const pic = (svg, w, h) => new Promise((ok) => {
    const im = new Image(), fix = svg.replace(/^<svg /, '<svg xmlns="http://www.w3.org/2000/svg" ' + (/ width="/.test(svg.slice(0, 160)) ? '' : `width="${w}" height="${h}" `));
    im.onload = () => ok(im); im.onerror = () => ok(null); im.src = /^data:image\//.test(svg) ? svg : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fix);
  });
  const draw = (im, x, y, w, h) => { if (im) c.drawImage(im, x, y, w, h); };
  const font = (px, fam = "'Baloo 2'") => { c.font = `800 ${px}px ${fam}, system-ui, sans-serif`; };
  const text = (t, x, y, { fill = '#fff', stroke, sw = 0, align = 'left', max } = {}) => { c.textAlign = align; c.lineJoin = 'round'; if (stroke) { c.strokeStyle = stroke; c.lineWidth = sw; c.strokeText(t, x, y, max); } c.fillStyle = fill; c.fillText(t, x, y, max); };
  const box = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const wrap = (t, w) => { const out = []; let line = ''; t.split(' ').forEach((x) => { const n = line ? line + ' ' + x : x; if (c.measureText(n).width > w && line) { out.push(line); line = x; } else line = n; }); out.push(line); return out; };
  const fit = (t, px, w) => { for (font(px); px > 30 && c.measureText(t).width > w; px -= 4) font(px - 4); };
  const TOP = 640, kind = mom ? mom.kind : 'win', who = mom && mom.who.length ? mom.who : [rank[0].k], faces = SHARE_FACE[kind] || ['win'];
  const toks = await Promise.all(S.players.map((p) => pic(faceSrc(p.token) || Art.token(p.token), 260, 260))), moods = await Promise.all(who.map((_, n) => pic(Art.face(faces[n] || 'happy'), 200, 200)));
  let shot = null; if (G3) { shot = c3('snapshot', PW, TOP, mom && mom.i != null ? { i: mom.i } : undefined); if (shot && shot.then) shot = await shot; }
  const city = shot || await pic(Art.city(PW, 420, cityItems(S), 'night'), PW, 420), tower = mom && mom.i != null && mom.lvl ? await pic(Art.building(mom.lvl, S.players[who[1] != null ? who[1] : who[0]].color), 200, 200) : null;
  const g = c.createLinearGradient(0, TOP - 200, 0, PH); g.addColorStop(0, '#a5101f'); g.addColorStop(1, '#5c0a16'); c.fillStyle = shot ? g : '#2c2560'; c.fillRect(0, 0, PW, PH);
  if (shot) draw(shot, 0, 0, PW, TOP); else { draw(city, 0, TOP - 420, PW, 420); c.fillStyle = g; c.fillRect(0, TOP, PW, PH - TOP); }
  const f = c.createLinearGradient(0, TOP - 190, 0, TOP + 2); f.addColorStop(0, '#a5101f00'); f.addColorStop(1, '#a5101f'); c.fillStyle = f; c.fillRect(0, TOP - 190, PW, 192);
  c.save(); c.translate(250, 112); c.rotate(-0.05); font(104); text('Huat Ah!', 0, 0, { fill: '#ffc93c', stroke: '#8e1220', sw: 24, align: 'center' }); c.restore();
  // the moment
  const face = (k, im, x, y, d, tilt) => { c.save(); c.translate(x, y); c.rotate(tilt); c.beginPath(); c.arc(0, 0, d / 2 + 15, 0, 7); c.fillStyle = S.players[k].color; c.fill(); c.beginPath(); c.arc(0, 0, d / 2 + 6, 0, 7); c.fillStyle = '#fff'; c.fill(); draw(toks[k], -d / 2, -d / 2, d, d); draw(im, d * 0.1, d * 0.02, d * 0.62, d * 0.62); c.restore(); };
  if (tower) draw(tower, 830, TOP - 268, 210, 210);
  if (who[1] != null) face(who[1], moods[1], 372, TOP - 118, 150, 0.09);
  face(who[0], moods[0], 188, TOP - 72, 236, -0.08);
  let y = TOP + 150; const tag = mom ? mom.tag : 'HUAT AH!', big = mom ? mom.big : fmt(Math.max(0, rank[0].v));
  c.save(); c.translate(64, y); c.rotate(-0.025); fit(tag, 150, 940); text(tag, 0, 0, { fill: '#fff6cf', stroke: '#3a0610', sw: 30 }); c.restore();
  fit(big, 128, 800); const bw = c.measureText(big).width; box(60, y + 40, bw + 76, 148, 38); const gd = c.createLinearGradient(0, y + 40, 0, y + 188); gd.addColorStop(0, '#ffeb9e'); gd.addColorStop(1, '#ffab12'); c.fillStyle = gd; c.fill(); text(big, 98, y + 160, { fill: '#5a1d00' });
  const pool = SHARE_LINES[kind] || ['Next game confirm huat.'], line = '\u201c' + pool[(S.turns || 0) % pool.length] + '\u201d', ry = PH - 214;
  const from = y + 40 + 148 + 20, room = ry - 26 - from; let px = 44, a = [], b = [], tall = 0;
  for (; px >= 22; px -= 2) { font(px, 'Nunito'); a = wrap(mom ? mom.text : H.say(rank[0].p.name, 'own') + ' Singapore now.', PW - 128); font(px + 4); b = wrap(line, PW - 128); tall = a.length * px * 1.22 + 14 + b.length * (px + 4) * 1.16; if (tall <= room) break; }
  let ty = from + Math.max(0, Math.min(18, (room - tall) / 2)) + px; font(px, 'Nunito'); a.forEach((l) => { text(l, 64, ty, { max: PW - 128 }); ty += px * 1.22; });
  ty += 14; font(px + 4); b.forEach((l) => { text(l, 64, ty, { fill: '#ffdf6b', max: PW - 128 }); ty += (px + 4) * 1.16; });
  sharePicture.fit = { px, lines: a.length + b.length, end: Math.round(ty - (px + 4) * 1.16 + px * 0.3), limit: ry }; // read by the layout check
  // who came where, each in their own colour
  const n = rank.length, cw = (PW - 128 - (n - 1) * 16) / n;
  rank.forEach((r, q) => { const x = 64 + q * (cw + 16), ink = inkOn(r.p.color); box(x, ry, cw, 128, 26); c.fillStyle = r.p.color; c.fill(); if (!q) { c.lineWidth = 7; c.strokeStyle = '#ffc93c'; c.stroke(); } draw(toks[r.k], x + 12, ry + 14, 62, 62); font(32); text((q + 1) + '. ' + nick(r.p.name), x + 84, ry + 57, { fill: ink, max: cw - 94 }); font(36); text(r.p.out ? 'Bankrupt' : fmt(r.v), x + cw / 2, ry + 112, { fill: ink, align: 'center', max: cw - 20 }); });
  font(32, 'Nunito'); text('Play free: ' + GAME_URL().replace(/^https?:\/\//, '').replace(/\/$/, ''), PW / 2, PH - 30, { fill: '#ffe7a8', align: 'center' });
  return new Promise((ok) => cv.toBlob((bl) => ok(bl), 'image/png'));
}
// The picture on screen, with Share where the phone can share pictures, and Save everywhere.
async function showPicture(ready, txt, btn) {
  const lb = btn.querySelector('span') || btn, label = lb.textContent; btn.disabled = true; lb.textContent = 'Drawing...';
  let blob = null; try { blob = await ready(); } catch (e) { blob = null; }
  btn.disabled = false; lb.textContent = label;
  const copy = (b) => { const ok = () => { const t = b.textContent; b.textContent = 'Copied!'; setTimeout(() => { b.textContent = t; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, () => {}); else ok(); };
  track('share', 'Shared result');
  if (!blob) { if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else copy(btn); return; }
  const url = URL.createObjectURL(blob);
  let file = null; try { file = new File([blob], 'huat-ah.png', { type: 'image/png' }); } catch (e) { file = null; }
  const canPic = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
  const w = document.createElement('div'); w.className = 'picWrap';
  w.innerHTML = `<div class="picBox"><img alt="Your Huat Ah! result picture"><div class="row">${canPic ? '<button class="big" data-p="share">Share picture</button>' : ''}<a class="big" data-p="save" download="huat-ah.png">Save picture</a><button class="alt" data-p="copy">Copy as text</button><button class="alt" data-p="x">Back</button></div></div>`;
  w.querySelector('img').src = url; w.querySelector('[data-p="save"]').href = url;
  const done = () => { w.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  w.onclick = (e) => {
    e.stopPropagation();
    const p = e.target.dataset && e.target.dataset.p;
    if (e.target === w || p === 'x') done();
    else if (p === 'share') navigator.share({ files: [file], text: 'Huat Ah! Play: ' + GAME_URL() }).catch(() => {});
    else if (p === 'copy') copy(e.target);
  };
  modal.appendChild(w);
}
function recordWin() {
  if (!S || S.winCounted || S.winner < 0) return;
  S.winCounted = true;
  const w = store.get(WINS) || {}, n = S.players[S.winner].name;
  w[n] = (w[n] || 0) + 1;
  store.set(WINS, w);
}
function tallyHTML(names, hiName) {
  const w = store.get(WINS) || {};
  let rows = names ? names.map((n) => [n, w[n] || 0]) : Object.entries(w);
  rows = rows.sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (!rows.some((r) => r[1] > 0)) return '';
  return `<div class="tally"><div class="awh">Wins</div>${rows.map(([n, c]) => `<span class="tl${n === hiName ? ' hi' : ''}">${esc(n)} <b>${c}</b></span>`).join('')}</div>`;
}

// The look you are closest to earning, and today's stamp: a reason to come back.
function nextUp() {
  if (!S.players.some((p, k) => isHuman(k))) return ''; const L = looks(), l = [];
  for (const kind in SHELF) for (const it of SHELF[kind]) if (it.need && !have(kind, it)) l.push({ kind, it, r: pay4(it) / it.need[1] });
  l.sort((a, b) => b.r - a.r || a.it.need[1] - b.it.need[1]); const x = l[0], z = streak(dailyDays()); if (!x && z.done) return '';
  return `<div class="nextU rv" data-at="0">${x ? `<div class="nx1"><span>${Art.look(x.kind, x.it.id)}</span><div><b>Next: ${esc(x.it.name)}</b><div class="prog"><i style="width:${Math.round(100 * x.r)}%"></i><span>${NEED[x.it.need[0]](x.it.need[1])}</span><em>${pay4(x.it)} of ${x.it.need[1]}</em></div></div></div>` : ''}${z.done || S.daily ? '' : `<div class="nx2"><span>${z.n ? 'Today’s stamp is still open.' : 'Play the daily for your first stamp.'}</span>${stampsHTML(z.n, false)}</div>`}</div>`;
}
// The winner's moment in the city.
function final3() { if (!G3) return; if (window.City && City.finale) c3('finale', S.winner); else look3('orbit', { near: 1 }); view3 = 'over'; }
// Before the results: a short flight over your own streets, and what they brought you. A tap skips it.
async function myStreets(k) {
  const id = runId, l = placesOf(k), up = l.filter((q) => S.lvl[q.i] > 0).length, got = (S.stats && S.stats[k] && S.stats[k].rentGot) || 0, n = up || l.length;
  busy = true; theirs = true; rushing = false; renderActs(); clearTags(); recapClose(); spotEnd(true); if (boardOn) seeBoard(false); c3('hideDice');
  look3('mine', { k, near: 1 });
  banner(S.players[k].name === 'You' ? 'Your Singapore' : S.players[k].name + '’s Singapore', H.say(S.players[k].name, up ? 'build' : 'own', up ? 'builds' : 'owns').replace(/ builds?$/, ' built') + (up ? ' up ' : ' ') + n + (n === 1 ? ' place' : ' places') + (got ? ' and collected ' + fmt(got) + ' rent.' : '.'), 'good');
  clearTimeout(banT); rushHint.done = 0; const h = $('#hint3'); if (h) { h.textContent = 'Tap to skip'; h.classList.add('on'); }
  await nap(5000); if (h) h.classList.remove('on'); hideBanner(); if (id === runId) { busy = false; rushing = false; theirs = false; }
}
let owed = []; // looks earned but not yet shown properly
function gameOver() {
  if (S && !S.tracked) { S.tracked = true; track('finish-' + (NET && !S.daily ? 'online' : gameKind(S)), 'Game finished'); }
  recordWin(); const newLooks = tallyGame(), teased = dailyResult();
  if (S.daily) newLooks.push(...earn());
  $('#tip').classList.remove('show');
  const rank = S.players.map((p, k) => ({ p, k, v: p.out ? -1 : H.netWorth(S, k) })).sort((a, b) => b.v - a.v);
  const w = S.players[S.winner];
  const mom = theMoment(), lead = mom ? 3 : 0; // the Moment of the Game plays first, then the ranking
  const steps = rank.length, gap = 0.9, roll = lead + gap * (steps - 1) + 1.4;
  const roasts = roastAll(rank), unlocked = !!S.simple;
  const revealAt = (n) => (n === 0 ? roll : lead + gap * (steps - 1 - n)).toFixed(2);
  if (!prefs.done) { prefs.done = 1; store.set(PREFS, prefs); }
  soft(false); modalOpt({ peek: true });
  bodyC.remove('photo'); photo = null; if (G3) { lightsOff(); c3('reach', null); c3('spotlight', null); c3('hideDice'); if (mom) { if (mom.i != null) look3('tile', { i: mom.i }); else look3('close', { k: mom.who[0] }); } else final3(); }
  bodyC.add('ended');
  const podium = [rank[1], rank[0], rank[2], rank[3]].filter(Boolean), at = (r) => rank.indexOf(r);
  openModal(`<div class="sheet over${mom ? ' first' : ''}"><h2 class="ovh"><span class="wait">And the richest one is...</span><span class="won">${esc(H.say(w.name, 'win'))}!</span></h2>
    ${mom ? `<div class="mom m-${mom.kind}"><div class="momH"><span>Moment of the Game</span><span>Round ${mom.round}</span></div><div class="momB"><div class="momW">${mom.who.map((k) => `<i style="--pc:${S.players[k].color}">${Art.token(S.players[k].token)}</i>`).join('')}</div><div><b>${esc(mom.tag)}</b><strong>${esc(mom.big)}</strong></div></div><p>${esc(mom.text)}</p></div>` : ''}
    <div class="pod">${podium.map((r) => { const n = at(r); return `<div class="p${n}" data-at="${revealAt(n)}" style="--pc:${r.p.color};--pi:${inkOn(r.p.color)}"><span class="tk">${n ? '' : `<span class="cr">${Art.ui('crown')}</span>`}${Art.token(r.p.token)}</span><b>${esc(nick(r.p.name))}</b>${r.p.out ? '<span class="bk">Bankrupt</span>' : `<span class="cnt" data-v="${r.v}" data-d="${revealAt(n)}">$0</span>`}<u>${n + 1}</u></div>`; }).join('')}</div>
    ${nextUp()}<div class="roasts">${rank.map((r, n) => `<div class="li rv" data-at="${(+revealAt(n) + 0.25).toFixed(2)}" style="border-left-color:${r.p.color}"><span class="tk">${Art.token(r.p.token)}</span><div class="t"><b>${esc(roasts[r.k][0])}</b><small class="roast">${esc(roasts[r.k][1])}</small>${r.p.out ? '' : `<small class="breakdown">${fmt(r.p.cash)} cash + ${fmt(r.v - r.p.cash)} property${S.steady ? ' · Lease earnings ' + fmt(r.p.leases || 0) : ''}</small>`}</div></div>`).join('')}</div>
    ${teased}${newLooks.length ? `<button class="tease rv" id="tease" data-at="${(roll + 0.5).toFixed(2)}"><span>${Art.look(newLooks[0].kind, newLooks[0].it.id)}</span><b>${newLooks.length > 1 ? newLooks.length + ' new looks' : 'New ' + KIND[newLooks[0].kind][1] + '!'}</b><small>Tap to see ${newLooks.length > 1 ? 'them' : 'it'}</small></button>` : ''}${unlocked ? `<div class="unlock rv" data-at="${(roll + 0.6).toFixed(2)}"><b>Unlocked for your next game</b><small>Sabotage cards, the COE bidding war and kopitiam rumours. Now you can play dirty.</small></div>` : ''}<div class="tallywrap rv" data-at="${(roll + 0.9).toFixed(2)}">${tallyHTML(S.players.map((p) => p.name), w.name)}</div>
    ${NET && !NET.host ? `<p class="wait">The host can start a rematch.</p><div class="row foot"><button class="alt" id="set">Leave room</button><button class="big ib" id="share">${Art.ui('camera')}<span>Share picture</span></button></div>` : `<div class="row foot"><button class="alt" id="set" style="padding:8px 10px">${NET ? 'Close room' : 'Main menu'}</button><button class="alt ib" id="share" style="padding:8px 12px">${Art.ui('camera')}<span>Share</span></button><button class="big" id="again" style="flex-grow:2">Rematch</button></div>`}</div>`, (m) => {
    m.querySelectorAll('[data-at]').forEach((x) => { if (x.classList.contains('nextU')) x.dataset.at = roll + 0.8; setTimeout(() => x.classList.add('in'), +x.dataset.at * 1000); });
    if (mom) setTimeout(() => { const b = $('.sheet.over', m); if (!b) return; b.classList.remove('first'); $('.roasts', b).before($('.mom', b)); $('.mom', b).style.animation = 'none'; b.scrollTop = 0; if (G3 && S && S.phase === 'over' && !modal.classList.contains('peek')) final3(); insets3(); }, Math.max(0, lead - 0.2) * 1000);
    m.querySelectorAll('.cnt').forEach((c) => countUp(c, +c.dataset.v, +c.dataset.d * 1000, 900));
    const sh = $('#share', m);
    let made = null; const ready = () => (made = made || sharePicture(rank, roasts, mom));
    if (sh) sh.onclick = () => { Snd.click(); showPicture(ready, shareText(rank, roasts, mom), sh); };
    // A new look is shown properly when you leave for the menu, or as soon as you tap it.
    // A rematch starts at once: the look then waits for the next time you leave the results.
    owed.push(...newLooks);
    const first = (go) => { const l = owed.splice(0); if (!l.length) { go(); return; } modal.style.visibility = 'hidden'; reveal(l, () => { modal.style.visibility = ''; go(); }); };
    if ($('#tease', m)) $('#tease', m).onclick = () => { Snd.click(); $('#tease', m).remove(); first(() => { c3('showcase', null); c3('setTheme', worn().theme); bodyC.add('ended'); if (S && S.phase === 'over') final3(); insets3(); }); };
    const ag = $('#again', m);
    if (ag) ag.onclick = () => { closeModal(); track('rematch', 'Rematch'); if (NET && NET.host) { NET.guests.forEach((g) => { g.seat = null; }); if (NET.guests.length) hostStart(); else { netLeave(); S = null; setup(); toast('Everyone has left the room.'); } } else if (lastCfg && lastCfg.daily) startDaily(lastCfg.players.map((p) => ({ name: p.name, kind: p.kind, token: p.token }))); else startGame(Object.assign({}, lastCfg, { simple: false, trial: null })); };
    $('#set', m).onclick = () => first(() => { closeModal(); if (NET) netLeave(); S = null; setup(); });
    if (mom) { if (mom.kind === 'hit' || mom.kind === 'deal' || mom.kind === 'broke') Snd.slam(); else Snd.heng(); }
    setTimeout(() => { if ($('.sheet.over', m)) Snd.drumroll(roll - lead); }, lead * 1000);
    for (let n = steps - 1; n > 0; n--) setTimeout(() => Snd.reveal(), (lead + gap * (steps - 1 - n)) * 1000);
    setTimeout(() => {
      const box = $('.sheet.over', m); if (!box || !S || S.phase !== 'over') return;
      box.classList.add('done');
      Snd.huat(); if (G3) FX3(8);
      FX.burst(innerWidth * 0.3, innerHeight * 0.4, 50, 'confetti'); FX.burst(innerWidth * 0.7, innerHeight * 0.4, 50, 'confetti');
      if (isHuman(S.winner)) { FX.fireworks(7); if (worn().outfit === 'koel') [3, 5, 7].forEach((l, k) => setTimeout(() => Snd.koel(l), 900 + k * 1000)); }
      if (!isHuman(S.winner)) botSay(S.winner, 'boss', true);
    }, roll * 1000 + 80);
  });
}

// ---------------- Setup ----------------
// Player colours stay clear of the eight district colours, and of each other for colour-blind players.
const COLORS = ['#2a50fb', '#f88f05', '#fb62cc', '#24924f']; // blue, orange, pink, green
// Games saved before 3.0 used darker colours: bring them along.
const OLD_COLORS = { '#1746c7': COLORS[0], '#b85cf5': COLORS[1], '#23262f': COLORS[2], '#066b70': COLORS[3], '#2a4dff': COLORS[0], '#cf6bff': COLORS[1], '#00a99a': COLORS[2], '#a9dc14': COLORS[3] };
const DEF = [
  { name: 'You', kind: 'human', token: 0 },
  { name: 'Ah Beng', kind: 'bot', token: 3 },
  { name: 'Auntie Mei', kind: 'bot', token: 1 },
  { name: 'Uncle Lim', kind: 'bot', token: 5 },
];
let lastCfg = null;
const firstGame = () => !prefs.done && !store.get(WINS);
const SAB_TOKENS = H.POWERS.map((p, i) => (p.key === 'otter' || p.key === 'robo' ? i : -1)).filter((i) => i >= 0); // powers that need sabotage cards
function charSheet(seats, k, done, fromShelf) {
  const who = (seats[k].name || '').trim() || 'Player ' + (k + 1), was = seats[k].token;
  const taken = (i) => seats.findIndex((x, j) => j !== k && x.kind !== 'off' && x.token === i);
  let on = was;
  const show = () => { if (G3) showLook({ token: on, color: COLORS[k] || COLORS[0], outfit: seats[k].kind === 'human' && seats.findIndex((x) => x.kind === 'human') === k ? looks().eq.outfit : 'none', hideDice: true }); };
  const about = () => { const t = Art.TOKENS[on], p = H.POWERS[on]; return `${G3 ? '' : `<span class="ct">${Art.token(on)}</span>`}<div><b>${esc(t.name)}</b><small>${esc(t.line)}</small>${prefs.powers !== false && p ? `<em>${Art.ui('star')}<span>${esc(p.text)}</span></em>` : ''}</div>`; };
  bodyC.add('shelf'); soft(true);
  const end = () => { bodyC.remove('shelf'); soft(false); if (!fromShelf) { if (G3) { c3('showcase', null); view3 = 'attract'; } } done(); };
  openModal(`<div class="sheet chars"><h2>${who === 'You' ? 'Pick your character' : 'Pick for ' + esc(who)}</h2><div class="chA" aria-live="polite">${about()}</div><div class="faces">${Art.TOKENS.map((t, i) => { const o = taken(i); return `<button data-c="${i}" class="${i === on ? 'on' : ''}" aria-label="${esc(t.name)}${o >= 0 ? ', taken' : ''}"${o >= 0 ? ' disabled' : ''}>${Art.token(i)}${o >= 0 ? '<i>Taken</i>' : ''}</button>`; }).join('')}</div><div class="row"><button class="big" id="cx">Done</button></div></div>`, (m) => {
    m.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { on = seats[k].token = +b.dataset.c; Snd.good(); m.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('on', x === b)); $('.chA', m).innerHTML = about(); show(); });
    modalCancel = end; $('#cx', m).onclick = () => { closeModal(); end(); };
  });
  show();
}
const leaveHome = () => { $('#setup').style.display = 'none'; bodyC.remove('home'); };
// Where the only person in a saved game stands, for the Continue button.
function placeOf(s) {
  try {
    const me = s.players.filter((p) => p.kind === 'human'); if (me.length !== 1) return ' · ' + s.players.length + ' players';
    const order = s.players.filter((p) => !p.out).map((p) => p.id).sort((a, b) => H.netWorth(s, b) - H.netWorth(s, a));
    return ' · ' + (me[0].name === 'You' ? 'You are ' : me[0].name + ' is ') + ['1st', '2nd', '3rd', '4th'][order.indexOf(me[0].id)];
  } catch (e) { return ''; }
}
// Without 3D the home screen gets a drawn skyline instead.
const HERO = [[1, 5, 'hdb', 0], [2, 4, 'hdb', 0], [3, 5, 'hdb', 1], [5, 2, 'condo', 2], [6, 0, 'hdb', 3], [15, 3, 'condo', 3], [16, 4, 'condo', 3], [17, 2, 'gcb', 1], [19, 4, 'hdb', 2], [20, 5, 'gcb', 2]];
function heroFlat() {
  const h = $('.hero'); if (!h || G3 || state3 === 'loading' || h.firstChild) return;
  h.innerHTML = Art.city(400, 170, HERO.map(([slot, lvl, tier, k]) => ({ i: slot, slot, lvl, tier, own: COLORS[k], col: '#ffc21a', from: null })), 'night').replace(/ width="400" height="170"/, ' preserveAspectRatio="xMidYMax meet"');
}
function setup() {
  const el = $('#setup');
  early = false; queued = null; runId++; busy = false; rushing = false; [...naps].forEach((x) => x.end()); recapClose();
  bodyC.add('home'); bodyC.remove('photo', 'ended'); photo = null; hideBanner(); $('#vig').className = '';
  if (G3) { c3('danger', null); c3('reach', null); c3('spotlight', null); home3(); }
  el.style.display = 'flex';
  const seats = (prefs.seats || DEF).map((x) => Object.assign({}, x));
  let saved = store.get(SAVE); if (saved && !okSave(saved)) saved = null;
  let view = 'home';
  function startNow(trial) {
    const me = seats.find((x) => x.kind === 'human') || seats[0];
    const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((t) => t !== me.token);
    const used = seats.filter((x) => x.kind === 'bot' && x.token !== me.token).map((x) => x.token);
    // First game: no COE, sabotage or rumours, so there is less to read. They unlock after one finished game.
    const simple = firstGame() && !SAB_TOKENS.includes(me.token);
    const toks = used.concat(pool.filter((t) => !used.includes(t))).filter((t) => !simple || !SAB_TOKENS.includes(t)).slice(0, 3);
    prefs.seats = seats; store.set(PREFS, prefs);
    startGame({
      players: [{ name: (me.name || '').trim() || 'You', kind: 'human', token: me.token, color: COLORS[0] }, { name: 'Ah Beng', kind: 'bot', token: toks[0], color: COLORS[1] }, { name: 'Auntie Mei', kind: 'bot', token: toks[1], color: COLORS[2] }, { name: 'Uncle Lim', kind: 'bot', token: toks[2], color: COLORS[3] }],
      maxRounds: 15, botStyle: 'kiasu', ballot: true, auctions: true, powers: true, chaos: false, luck: prefs.luck !== false, minis: prefs.mini !== false, now: true, simple, trial: trial || null,
    });
  }
  function drawHome() {
    const room = lastRoom(), sk = streak(dailyDays()), tile = (id, icon, label, dot) => `<button class="hb" id="${id}"><span class="hi">${Art.ui(icon)}</span>${label}${dot ? '<i class="dot"></i>' : ''}</button>`;
    const sub = saved ? 'Round ' + Math.min(saved.round, saved.maxRounds || saved.round) + (saved.maxRounds ? ' of ' + saved.maxRounds : '') + placeOf(saved) : '';
    el.innerHTML = `<div class="wrap home"><div class="logo"><h1>Huat<br> Ah!</h1><div class="sub">The Singapore property game. BTO to GCB, one dice roll at a time.</div><div class="build3">Building Singapore...</div></div><div class="hero" aria-hidden="true"></div>
    <div class="homeb">
      ${room ? `<button class="hb main" id="rejoin">Back to your game<small>Room ${esc(room.code)}. Your seat is waiting.</small></button><button class="hb second now" id="now">New game<small>You vs 3 bots, 15 rounds</small></button>` : saved ? `<button class="hb main" id="resume">Continue<small>${esc(sub)}</small></button><button class="hb second now" id="now">New game<small>You vs 3 bots, 15 rounds</small></button>` : '<button class="hb main now" id="now">Play now<small>You vs 3 bots, 15 rounds</small></button>'}
      <div class="famR"><button class="fam" id="fam" role="switch" aria-checked="${prefs.luck === false}"><span class="ic">${Art.ui('family')}</span><span><b>Family mode</b> ${mini() && can3() ? 'No jackpot' : 'No jackpot, no 4D'}</span><i></i></button>${mini() && can3() ? `<button class="fam" id="famG" role="switch" aria-checked="${prefs.mini !== false}"><span class="ic">${Art.ui('pad')}</span><span><b>Mini games</b> 3 per game</span><i></i></button>` : ''}</div>
      <button class="hb strip" id="daily"><span><b>Daily challenge</b><small>${streakLine(sk)}</small></span>${stampsHTML(sk.n, sk.done)}</button>
      <div class="tiles">${mini() && can3() ? tile('minis', 'pad', 'Mini games') : ''}${tile('friends', 'friends', 'Friends')}${tile('looks', 'shirt', 'Collection', looks().fresh.length)}${tile('custom', 'sliders', 'Custom')}${mini() && can3() ? '' : tile('rules', 'help', 'How to')}</div>
    </div>${mini() && can3() ? `<button class="ruleB" id="rules" aria-label="How to play">${Art.ui('help')}</button>` : ''}</div>`;
    if (load3P || !can3()) heroFlat();
    insets3();
    $('#now', el).onclick = () => { Snd.click(); track('play-now', 'Play now'); startNow(); };
    $('#fam', el).onclick = () => { prefs.luck = prefs.luck === false; store.set(PREFS, prefs); Snd.click(); $('#fam', el).setAttribute('aria-checked', String(prefs.luck === false)); };
    if ($('#famG', el)) $('#famG', el).onclick = () => { prefs.mini = prefs.mini === false; store.set(PREFS, prefs); Snd.click(); $('#famG', el).setAttribute('aria-checked', String(prefs.mini !== false)); };
    if ($('#rejoin', el)) $('#rejoin', el).onclick = () => { Snd.click(); backToRoom(room); };
    $('#looks', el).onclick = () => { Snd.click(); collection(); };
    redrawHome = () => { if (view === 'home' && bodyC.contains('home')) drawHome(); }; playNow = (pack) => startNow(pack);
    $('#friends', el).onclick = () => { Snd.click(); friendsSheet(); };
    $('#daily', el).onclick = () => { Snd.click(); dailySheet(() => { prefs.seats = seats; store.set(PREFS, prefs); startDaily(seats); }); };
    if ($('#minis', el)) $('#minis', el).onclick = () => { Snd.click(); miniPage(); };
    $('#custom', el).onclick = () => { Snd.click(); view = 'custom'; draw(); };
    $('#rules', el).onclick = () => { Snd.click(); showHowTo(); };
    const r = $('#resume', el);
    if (r) r.onclick = () => { Snd.huat(); lastCfg = null; S = saved; leaveHome(); try { begin(); } catch (e) { console.warn('Save not opened: ' + (e && e.message)); store.del(SAVE); S = null; busy = false; setup(); toast('That saved game could not be opened. Start a new one.'); } };
  }
  function friendsSheet() {
    soft(true);
    openModal(`<div class="sheet"><h2>Play with friends</h2>
      <button class="way a" id="fOn">${Art.ui('phones')}<b>Everyone on their own phone</b><small>Host a room and share a 4-letter code.</small></button>
      <button class="way" id="fPass">${Art.ui('pass')}<b>Pass one phone around</b><small>Set up the players, then take turns on this phone.</small></button>
      <div class="row"><button class="alt" id="fX">Back</button></div></div>`, (m) => {
      $('#fOn', m).onclick = () => { closeModal(); prefs.seats = seats; store.set(PREFS, prefs); onlineSheet(); };
      $('#fPass', m).onclick = () => {
        closeModal();
        if (seats.filter((x) => x.kind === 'human').length < 2) { const k = seats.findIndex((x, i) => i > 0 && x.kind !== 'human'); if (k > 0) { seats[k].kind = 'human'; if (/^(Ah Beng|Auntie Mei|Uncle Lim)$/.test(seats[k].name || '')) seats[k].name = 'Player ' + (k + 1); } }
        view = 'custom'; draw();
      };
      $('#fX', m).onclick = () => closeModal();
    });
  }
  function draw() {
    if (view === 'home') return drawHome();
    const sw = (id, on, label, text, cls = '') => `<label class="steady ${cls}"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span><b>${label}</b><small>${text}</small></span></label>`;
    const was = $('.cust', el), scroll = was ? was.scrollTop : 0;
    el.innerHTML = `<div class="wrap cust"${was ? ' style="animation:none"' : ''}><div class="hd"><button class="back" id="back" aria-label="Back">${Art.ui('back', true)}</button><h1>Custom game</h1></div>
    <h3>Players <small>Tap a character to change it</small></h3>${seats.map((s, k) => `<div class="seat ${s.kind}" style="--pc:${COLORS[k]}"><button class="chr" data-k="${k}" aria-label="Change character for ${esc(s.name || 'Player ' + (k + 1))}"><span class="tk">${Art.token(s.token)}</span><i class="ed">${Art.ui('swap')}</i></button><input data-n="${k}" maxlength="12" value="${esc(s.name)}" aria-label="Name"><select data-s="${k}" aria-label="Who plays"><option value="human"${s.kind === 'human' ? ' selected' : ''}>Person</option><option value="bot"${s.kind === 'bot' ? ' selected' : ''}>Bot</option>${k > 1 ? `<option value="off"${s.kind === 'off' ? ' selected' : ''}>Off</option>` : ''}</select></div>`).join('')}
    <h3>How long?</h3>
    <div class="lens" role="radiogroup" aria-label="Game length">${[[10, 'Quick', '10 rounds. A short sit-down.'], [15, 'Standard', '15 rounds. Time to build and collect.'], [25, 'Long', '25 rounds. Towers everywhere.']].map(([n, t, d]) => `<button class="lenb${prefs.len == n ? ' on' : ''}" data-len="${n}" role="radio" aria-checked="${prefs.len == n}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
    <button class="endless${prefs.len == 0 ? ' on' : ''}" data-len="0">${prefs.len == 0 ? 'No round limit: play till one player is left' : 'Or play with no round limit'}</button>
    <details class="more"${prefs.moreOpen ? ' open' : ''}><summary>More options</summary>
    ${sw('watchS', prefs.watch !== false, "Watch opponents' moves", "See each step of the bots' pieces. Turn off to skip straight to where they land.")}
    ${prefs.len ? sw('steady', prefs.steady, 'Steady rent', 'Earn cash from homes every round. Collect 35% less when rivals land on buildings of 3 storeys or more.') : ''}
    ${sw('ballot', prefs.ballot, 'BTO Ballot start', 'Everyone starts with 2 HDB homes, so deals start from round 1.')}
    ${sw('auctions', prefs.auctions, 'Auctions', 'When someone passes on a place, everyone bids for it.')}
    ${sw('powers', prefs.powers, 'Character powers', 'Each character has a small special power.')}
    ${sw('luck', prefs.luck !== false, 'Jackpot and 4D', `A slot machine with a pot that must drop by ${fmt(H.POT_CAP)}, and a 4D pool every ${H.FOUR_EVERY} rounds. Off in Family mode.`)}
    ${mini() && can3() ? sw('minis', mgWanted(seats), 'Mini games', seats.filter((s) => s.kind === 'human').length > 1 ? 'Everyone takes a turn on this phone. Winners get a little game money.' : 'Three quick games along the way. Winners get a little game money.') : ''}
    ${sw('chaos', prefs.chaos, 'Chaos Mode', 'News every 2 rounds, more wild events, sabotage cards for everyone.', 'chaos')}
    <div class="opt">Bots <select id="sty" aria-label="How bots play"><option value="kiasu"${prefs.style === 'kiasu' ? ' selected' : ''}>Kiasu (buy everything)</option><option value="chill"${prefs.style === 'chill' ? ' selected' : ''}>Chill (keep more cash)</option></select></div></details>
    <div class="row foot"><button class="alt" id="rules">How to play</button><button class="big" id="go" style="flex-grow:2">${prefs.len == 10 ? 'Start quick game' : prefs.len == 0 ? 'Start, no limit' : prefs.len == 25 ? 'Start long game' : prefs.len == 15 ? 'Start standard game' : 'Start'}</button></div></div>`;
    if (was) $('.cust', el).scrollTop = scroll; insets3();
    $('#back', el).onclick = () => { Snd.click(); prefs.seats = seats; store.set(PREFS, prefs); view = 'home'; draw(); };
    el.querySelectorAll('[data-k]').forEach((t) => t.onclick = () => { Snd.click(); charSheet(seats, +t.dataset.k, draw); });
    el.querySelectorAll('[data-n]').forEach((t) => t.oninput = () => { seats[+t.dataset.n].name = t.value; });
    el.querySelectorAll('[data-s]').forEach((t) => t.onchange = () => { seats[+t.dataset.s].kind = t.value; draw(); });
    el.querySelectorAll('[data-len]').forEach((t) => t.onclick = () => { prefs.len = +t.dataset.len; Snd.click(); draw(); });
    const steady = $('#steady', el);
    if (steady) steady.onchange = () => { prefs.steady = steady.checked; };
    const bal = $('#ballot', el);
    if (bal) bal.onchange = () => { prefs.ballot = bal.checked; };
    $('#auctions', el).onchange = (e) => { prefs.auctions = e.target.checked; };
    $('#luck', el).onchange = (e) => { prefs.luck = e.target.checked; store.set(PREFS, prefs); };
    if ($('#minis', el)) $('#minis', el).onchange = (e) => { if (seats.filter((s) => s.kind === 'human').length > 1) prefs.miniPass = e.target.checked; else prefs.mini = e.target.checked; store.set(PREFS, prefs); };
    $('#watchS', el).onchange = (e) => { prefs.watch = e.target.checked; store.set(PREFS, prefs); };
    const mo = $('details.more', el); if (mo) mo.ontoggle = () => { prefs.moreOpen = mo.open; };
    $('#powers', el).onchange = (e) => { prefs.powers = e.target.checked; draw(); };
    $('#chaos', el).onchange = (e) => { prefs.chaos = e.target.checked; };
    $('#sty', el).onchange = (e) => { prefs.style = e.target.value; };
    $('#rules', el).onclick = () => showHowTo();
    $('#go', el).onclick = () => {
      const play = seats.filter((s) => s.kind !== 'off');
      if (play.length < 2) return;
      prefs.seats = seats; store.set(PREFS, prefs);
      startGame({
        players: seats.map((s, k) => ({ ...s, color: COLORS[k] })).filter((s) => s.kind !== 'off').map((s, k) => ({ name: (s.name || '').trim() || 'Player ' + (k + 1), kind: s.kind, token: s.token, color: s.color })),
        maxRounds: prefs.len, steady: prefs.steady, botStyle: prefs.style, ballot: prefs.ballot,
        auctions: prefs.auctions, powers: prefs.powers, chaos: prefs.chaos, luck: prefs.luck !== false, minis: mgWanted(play),
      });
    };
  }
  draw();
}
// ---------------- Mini games ----------------
// mini.js is an extra: if it is missing or broken, there are simply no mini games.
let MGX;
function mini() {
  if (MGX === undefined) { MGX = null; try { const m = window.Mini || window.__miniCode(); if (m && m.list().length) { MGX = window.Mini = m; } } catch (e) { console.warn('No mini games: ' + (e && e.message)); } }
  return MGX;
}
const MG_BEST = 'huat.mini.v1', MG_UNIT = { dash: ['coin', 'coins'], chope: ['table', 'tables'], lohei: ['cm', 'cm'] };
const mgSay = (id, n) => { const u = MG_UNIT[id] || ['point', 'points']; return Math.max(0, n) + ' ' + u[n === 1 ? 0 : 1]; };
const mgMine = () => { const b = store.get(MG_BEST); return b && b.v === 1 && b.best ? Object.assign({ won: {} }, b) : { v: 1, best: {}, won: {} }; };
const mgBest = () => mgMine().best;
const mgLevels = (id) => ['easy', 'normal', mgMine().won[id] ? 'hard' : 'normal']; // one bot gets good once you have beaten them all
// Who is good at this one? Dealt from a seed, so the same bot does not win every time and every phone agrees.
function mgDeal(id, seed) {
  const l = mgLevels(id); let s = (seed >>> 0) || 1; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; }
  return l;
}
// Keeps the best score of this phone. Returns true for a new best (the first score counts as one).
function mgKeep(id, n, won) { const b = mgMine(), rec = n > (b.best[id] || 0); if (rec) b.best[id] = n; if (won) b.won[id] = 1; if (rec || won) store.set(MG_BEST, b); return rec; }
const mgInfo = (id) => mini().list().find((g) => g.id === id) || { id, name: 'Mini game', how: '' };
let mgOn = false;
// One mini game on the whole screen. Resolves to {scores, order, skipped}; the score of someone who skips is -1.
const MG_WINS = { dash: 'Most coins wins', chope: 'Most tables wins', lohei: 'Highest toss wins' };
const mgSub = (id, name) => esc(name) + (/[!?.]$/.test(name) ? ' ' : '. ') + (MG_WINS[id] || 'Highest score wins') + '.';
async function mgPlay(id, o) {
  const M = mini(), box = $('#mini'); if (!M || !box) return null;
  let skip = false, got = null; const tell = o.onScore; o = Object.assign({}, o, { onScore: (n) => { if (got != null) return; got = Math.round(Number(n) || 0); if (tell) tell(got); } }); mgOn = true; bodyC.add('mgon'); $('#fx').style.display = 'none';
  box.innerHTML = '<button id="mgX">Skip</button>'; $('#mgX').onclick = () => { if (skip) return; skip = true; Snd.click(); M.stop(); };
  let r = null; try { r = await M.play(id, o); } catch (e) { r = null; }
  mgOn = false; bodyC.remove('mgon'); $('#fx').style.display = ''; box.innerHTML = ''; insWas = null; insets3();
  if (!r || !Array.isArray(r.scores)) return null;
  const scores = r.scores.map((n) => Math.round(Number(n) || 0)); if (got != null) { scores[o.me] = got; skip = false; } else if (skip) scores[o.me] = -1; // skipping the photo at the end costs nothing
  return { scores, order: r.order, skipped: skip, drawn: r.drawn !== false };
}
const mgRank = (scores, order) => scores.map((n, k) => k).sort((a, b) => scores[b] - scores[a] || order.indexOf(a) - order.indexOf(b));
const mgPod = (id, list, ranks, prize) => { const l = [ranks[1], ranks[0], ranks[2], ranks[3]].filter((k) => k != null); return `<div class="pod mgP">${l.map((k) => { const n = ranks.findIndex((q) => q === k || (list[q].score === list[k].score && list[k].score >= 0)), p = list[k], q = ranks.indexOf(k); return `<div class="p${n} in" style="--pc:${p.color};--pi:${inkOn(p.color)};animation-delay:${(0.12 * (ranks.length - 1 - q)).toFixed(2)}s"><span class="tk">${n ? '' : `<span class="cr">${Art.ui('crown')}</span>`}${Art.token(p.token)}</span><b>${esc(nick(p.name))}</b><small>${p.score < 0 ? 'Skipped' : mgSay(id, p.score)}</small>${prize ? `<span class="cnt">+${fmt(prize[q])}</span>` : ''}<u>${n + 1}</u></div>`; }).join('')}</div>`; };
// ---- mini games inside the board game ----
// Three times in 15 rounds, before the first player's turn: everybody plays at once for a little game money.
// The rounds before a COE auction, so two big interruptions never meet. Whoever runs the rules pays out the prizes.
const MG_PRIZE = [600, 300, 150, 50], MG_LAST = 50, MG_CARD = 6, MG_SECS = 22; // money in thousands; seconds
const mgPrizes = (n) => Array.from({ length: n }, (_, k) => (k === n - 1 ? MG_LAST : MG_PRIZE[k]));
function mgSetup(s, on) {
  delete s.minis; if (!on || !mini() || !can3()) return;
  const list = mini().list().map((g) => g.id); if (!firstGame()) for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
  const max = s.maxRounds; s.minis = { list, seed: (s.seed >>> 0) || 1, n: 0, done: 0, at: max ? [3, 7, 11].map((r) => Math.max(2, Math.round(r * max / 15))).map((r) => (r > 3 && r % 4 === 0 ? r - 1 : r)) : null };
}
const mgWanted = (seats) => (seats.filter((x) => x.kind === 'human').length > 1 ? prefs.miniPass === true : prefs.mini !== false);
const mgAlive = (s) => s.players.map((p, k) => k).filter((k) => !s.players[k].out);
function miniDue(s) {
  const M = s && s.minis; if (!M || s.phase !== 'roll' || s.again || M.done === s.round || !G3 || !mini() || H.finalRound(s)) return false;
  const l = mgAlive(s); return s.turn === l[0] && l.length > 1 && l.some((k) => person(s, k)) && (M.at ? M.at.includes(s.round) : s.round % 4 === 3);
}
let mgLive = null; // the mini game being played here: {round, seats, got, stop}
// The game from one seat. Everybody else is played by a bot of the same strength on every phone.
const mgOpts = (g, k) => ({ players: g.seats.map((j, n) => { const p = S.players[j]; return { name: nick(p.name), token: p.token, color: p.color, outfit: p.outfit || 'none', human: j === k, level: g.lv[n] }; }), me: g.seats.indexOf(k), seed: g.seed, seconds: MG_SECS });
// The card before: what it is, how to play, what there is to win. Resolves to true for Play, false for Skip.
function mgCard(g, k, pass) {
  const M = mini(), info = mgInfo(g.id), pr = mgPrizes(g.seats.length), p = S.players[k];
  return new Promise((res) => {
    let off = null, t = 0, left = MG_CARD; const go = (v) => { clearInterval(t); if (off) try { off(); } catch (e) { /* gone */ } if (mgLive) mgLive.stop = null; closeModal(); res(v); };
    soft(false);
    openModal(`<div class="sheet mgI"><h2>${esc(info.name)}<small>Mini game: everybody plays at once</small></h2>${pass ? `<div class="mgWho" style="--pc:${p.color};--pi:${inkOn(p.color)}"><span class="tk">${Art.token(p.token)}</span>Pass the phone to ${esc(p.name)}</div>` : ''}<div class="mgD" id="mgDemo"></div><p class="mgH">${esc(info.how)}</p>
      <div class="mgW">${pr.map((n, j) => `<div class="w${j}"><i>${j + 1}</i>${fmt(n)}</div>`).join('')}</div><div class="row foot"><button class="alt" id="mgNo">Skip</button><button class="big" id="mgGo" style="flex-grow:2">${NET ? 'Starts in ' + left : 'Play'}</button></div></div>`, (m) => {
      try { off = withDrawings(() => M.demo(g.id, $('#mgDemo', m), { token: p.token, color: p.color })); } catch (e) { off = null; }
      $('#mgGo', m).onclick = () => { if (NET) return; Snd.click(); go(true); }; $('#mgNo', m).onclick = () => { Snd.click(); go(false); };
    });
    if (NET) t = setInterval(() => { left--; const b = $('#mgGo', modal); if (b) b.textContent = left > 0 ? 'Starts in ' + left : 'Go!'; if (left <= 0) go(true); }, 1000);
    if (mgLive) mgLive.stop = () => go(false);
    Snd.good();
  });
}
// One seat's turn at it: card, play, score. Always gives scores for everyone.
async function mgTurn(g, k, pass, onScore) {
  const o = Object.assign(mgOpts(g, k), { onScore }), yes = await mgCard(g, k, pass), M = mini(); if (!S) return null;
  let r = null; if (yes) { track('mini-' + g.id, 'Mini game played'); r = await mgPlay(g.id, o); if (r && !r.drawn) toast('This phone can’t show mini games right now, so a bot played for you.'); }
  if (!r) { try { const x = M.sim(g.id, Object.assign({ idle: true }, o)); r = { scores: x.scores.map((n) => Math.round(Number(n) || 0)), order: x.order }; } catch (e) { r = { scores: g.seats.map(() => 0), order: g.seats.map((_, n) => n) }; } r.scores[o.me] = -1; r.skipped = true; }
  if (!r.skipped && r.drawn !== false) { const w = r.scores[o.me] > 0 && r.scores[o.me] === Math.max(...r.scores); r.rec = mgKeep(g.id, r.scores[o.me], w && !pass); }
  return r;
}
function mgWaitCard(text) { soft(false); openModal(`<div class="cardbox passbox"><div class="med">${Art.ui('pad')}</div><h3>Mini game</h3><p>${text}</p></div>`); }
// Only on the phone that runs the rules.
async function miniRound() {
  const id = runId, M = S.minis, list = M.list.length ? M.list : ['dash'], gid = list[M.n % list.length];
  M.tries = M.round === S.round ? (M.tries || 0) + 1 : 1; M.round = S.round;
  if (M.tries > 2) { M.done = S.round; M.n++; save(); next(); return; } // closed twice in the middle of it: move on
  save(); if (NET) keepRoom(true); clearInterval(idleT); idleT = 0; clearTags(); recapClose(); if (boardOn) seeBoard(false); spotEnd(true);
  const seats = mgAlive(S), bots = mgDeal(gid, (M.seed || 1) + M.n * 7919 + S.round * 104729); let b = 0;
  const g = { id: gid, round: S.round, seed: 1 + Math.floor(Math.random() * 1e9), seats, lv: seats.map((k) => (person(S, k) ? 'normal' : bots[b++ % 3])) };
  busy = true; theirs = false; rushing = false; S.mini = g; renderActs();
  const live = mgLive = { round: g.round, got: {}, away: {}, t0: Date.now() }, gone = () => id !== runId || !S || mgLive !== live;
  if (NET && NET.host) netBcast({ t: 'mini', S });
  let base = null; const mineK = seats.filter((k) => isHuman(k)), score = {};
  for (const k of mineK) { const r = await mgTurn(g, k, mineK.length > 1); if (gone()) return; if (!r) return; if (!base) base = r; score[k] = r.scores[seats.indexOf(k)]; }
  if (NET && NET.host) {
    const missing = () => seats.filter((k) => !isHuman(k) && person(S, k) && !live.away[k] && live.got[k] == null), end = live.t0 + (MG_CARD + MG_SECS + 14) * 1000; // card, ready-set-go, time, and at most 6 seconds for slow lines
    if (missing().length) mgWaitCard('Waiting for the others to finish...');
    while (missing().length && Date.now() < end) { await sleep(250); if (gone()) return; }
    Object.assign(score, live.got);
  }
  if (!base) { try { base = mini().sim(gid, mgOpts(g, seats[0])); } catch (e) { base = { scores: seats.map(() => 0), order: seats.map((_, n) => n) }; } }
  const scores = seats.map((k, n) => (score[k] != null ? score[k] : Math.round(Number(base.scores[n]) || 0))), order = base.order || seats.map((_, n) => n), rank = mgRank(scores, order), pr = mgPrizes(seats.length), win = seats.map(() => MG_LAST);
  rank.forEach((n) => { if (scores[n] >= 0) { const tie = rank.map((m, j) => [m, j]).filter(([m]) => scores[m] === scores[n]); win[n] = Math.round(tie.reduce((a, [, j]) => a + pr[j], 0) / tie.length / 10) * 10; } }); // a tie shares its places' prizes
  seats.forEach((k, n) => { S.players[k].cash += win[n]; }); // game money, small next to a rent
  M.done = S.round; M.n++; M.tries = 0; delete S.mini; mgLive = null;
  const ev = [{ t: 'mini', id: gid, seats, scores, rank, win }];
  if (modal.classList.contains('show')) closeModal();
  try { if (NET && NET.host) netBcast({ t: 'ev', ev, S }); await play(ev); } finally {
    if (id === runId && S) { busy = false; sync(); renderAll(); placeAll(); save(); next(); if (NET && NET.host) setTimeout(netDrain, 0); }
  }
}
// The podium, then the prize money flies in. e: {id, seats, scores, rank, win}
async function miniShow(e) {
  const me = e.seats.findIndex((k) => isHuman(k)), one = e.seats.filter((k) => isHuman(k)).length === 1, first = S.players[e.seats[e.rank[0]]], info = mini() ? mgInfo(e.id) : { name: 'Mini game' };
  const list = e.seats.map((k, n) => ({ name: S.players[k].name, token: S.players[k].token, color: S.players[k].color, score: e.scores[n] })), pr = e.rank.map((n) => e.win[n]), top = e.scores[e.rank[0]], tied = e.scores.filter((n) => n === top && n >= 0).length, won = one && me >= 0 && e.scores[me] === top && top >= 0;
  e.seats.forEach((k, n) => { if (e.scores[n] === top && top >= 0) feed((tied > 1 ? 'Shared first place in ' : 'Won ') + info.name + ', +' + fmt(e.win[n]), k); }); track('mini-podium', 'Mini game finished'); soft(false);
  await new Promise((res) => {
    let done = false; const fin = () => { if (done) return; done = true; if ($('.mgR', modal)) closeModal(); res(); };
    openModal(`<div class="sheet mgR done"><h2>${tied > 1 ? 'It’s a tie!' : esc(H.say(first.name, 'win')) + '!'}<small>${mgSub(e.id, info.name)}${tied > 1 ? ' A tie shares the prizes.' : ''}</small></h2>${mgPod(e.id, list, e.rank, pr)}<div class="row foot"><button class="big" id="ok">Back to the board</button></div></div>`, (m) => { $('#ok', m).onclick = () => { Snd.click(); fin(); }; });
    if (G3) look3('city');
    if (won || (!one && isHuman(e.seats[e.rank[0]]))) { Snd.huat(); FX.burst(innerWidth / 2, innerHeight * 0.35, 46, 'confetti'); } else Snd.good();
    if (NET) setTimeout(fin, 7000);
  });
  if (!S) return;
  e.seats.forEach((k, n) => { disp.cash[k] = S.players[k].cash; floatText(k, '+' + fmt(e.win[n]), '#1f7a45'); if (G3) c3('pay', null, k, Math.max(4, Math.round(e.win[n] / 40))); if (G3) face(k, e.rank[0] === n ? 'win' : 'happy'); });
  renderPlayers(); Snd.coins(); await W(900);
}
// A friend's phone: same card, same course, and only the score goes back to the host.
async function miniGuest() {
  const g = S.mini, k = NET.me, id = runId; clearTimeout(botTimer); busy = true; theirs = false; clearTags(); recapClose(); if (modal.classList.contains('show')) closeModal(); renderActs();
  const live = mgLive = { round: g.round, guest: true }, gone = () => id !== runId || !S || mgLive !== live;
  if (!g.seats.includes(k) || !mini()) { mgWaitCard('The others are playing. Back in a moment.'); if (g.seats.includes(k)) netSend({ t: 'score', round: g.round, n: -1 }); return; }
  let sent = false; const send = (n) => { if (sent || gone()) return; sent = true; netSend({ t: 'score', round: g.round, n }); };
  const r = await mgTurn(g, k, false, send); if (gone() || !r) return;
  send(r.scores[g.seats.indexOf(k)]); mgWaitCard('Waiting for the others to finish...');
}
// The host has moved on (or left): put everything away.
function miniAbort() { const l = mgLive; if (!l) return; mgLive = null; if (l.stop) l.stop(); if (mgOn && mini()) mini().stop(); if (modal.classList.contains('show')) closeModal(); }
function miniScore(k, m) { const l = mgLive; if (!l || l.guest || m.round !== l.round || l.got[k] != null) return; const n = Number(m.n); l.got[k] = Number.isFinite(n) ? Math.max(-1, Math.min(9999, Math.round(n))) : -1; }
// The page on the home screen: quick play for two minutes, and your best scores.
function miniPage() {
  const M = mini(); if (!M) return;
  const me = { token: myToken(), color: COLORS[0] }, best = mgBest(); let offs = [];
  const end = () => { offs.forEach((f) => { try { f(); } catch (e) { /* gone already */ } }); offs = []; };
  soft(true);
  openModal(`<div class="sheet mgS"><h2>Mini games</h2><div class="mgL">${M.list().map((g) => `<div class="mgC"><div class="mgD" data-d="${g.id}">${lookPic('mini', g.id)}</div><div class="mgT"><b>${esc(g.name)}</b><small>${esc(g.how)}</small><span class="mgB">${best[g.id] ? Art.ui('star') + 'Best: ' + mgSay(g.id, best[g.id]) : 'Not played yet'}</span></div><button class="big" data-g="${g.id}" aria-label="Play ${esc(g.name)}">Play</button></div>`).join('')}</div></div>`, (m) => {
    modalCancel = () => { end(); if (redrawHome) redrawHome(); };
    m.querySelectorAll('[data-d]').forEach((d) => { if (d.firstElementChild) return; try { offs.push(withDrawings(() => M.demo(d.dataset.d, d, me))); } catch (e) { /* a card without a picture still works */ } });
    m.querySelectorAll('[data-g]').forEach((b) => b.onclick = () => { Snd.click(); end(); closeModal(); miniQuick(b.dataset.g); });
  });
}
const seatTokens = () => { const my = myToken(), used = (prefs.seats || DEF).filter((x) => x.kind === 'bot').map((x) => x.token); return [...new Set([my, ...used, 0, 1, 2, 3, 4, 5, 6, 7])].slice(0, 4); };
async function miniQuick(id) {
  if (!G3) { toast('Getting the city ready...'); if (!(await load3())) { toast('Mini games need the 3D city, and this phone can’t show it right now.'); miniPage(); return; } }
  if (!bodyC.contains('home')) return; // started a board game in the meantime
  const e = looks().eq, toks = seatTokens(), names = ['You', 'Ah Beng', 'Auntie Mei', 'Uncle Lim'], lv = ['normal', ...mgDeal(id, Math.random() * 1e9)];
  const list = names.map((name, k) => ({ name, token: toks[k], color: COLORS[k], outfit: k ? 'none' : e.outfit, human: !k, level: lv[k] }));
  track('mini-' + id, 'Mini game played');
  const r = await mgPlay(id, { players: list, me: 0, seed: 1 + Math.floor(Math.random() * 1e9) }); if (!bodyC.contains('home')) return;
  if (!r || r.skipped) { miniPage(); return; }
  if (!r.drawn) { toast('Mini games need the 3D city, and this phone can’t show it right now.'); miniPage(); return; }
  const ranks = mgRank(r.scores, r.order), mine = r.scores[0], had = mgBest()[id] || 0, won = mine > 0 && mine === Math.max(...r.scores), rec = mgKeep(id, mine, won);
  list.forEach((p, k) => { p.score = r.scores[k]; }); soft(true);
  openModal(`<div class="sheet mgR done"><h2>${won ? esc(H.say('You', 'win')) + '!' : ranks[0] > 0 ? esc(list[ranks[0]].name) + ' wins' : ''}<small>${mgSub(id, mgInfo(id).name)}</small></h2><div class="mgN"><b>${mgSay(id, mine)}</b><span class="${rec ? 'new' : ''}">${rec ? (had ? 'New best! Before: ' + mgSay(id, had) : 'Your first score. Beat it!') : had ? 'Your best: ' + mgSay(id, had) : 'Not this time. Go again?'}</span></div>${mgPod(id, list, ranks)}<div class="row foot"><button class="alt" id="mgOk">Done</button><button class="big" id="mgAgain" style="flex-grow:2">Again</button></div></div>`, (m) => {
    modalCancel = miniPage; $('#mgOk', m).onclick = () => { Snd.click(); closeModal(); miniPage(); }; $('#mgAgain', m).onclick = () => { Snd.click(); closeModal(); miniQuick(id); };
    if (rec || won) { Snd.huat(); FX.burst(innerWidth / 2, innerHeight * 0.35, 46, 'confetti'); } else Snd.good();
  });
}
// ---------------- Daily challenge ----------------
const DAILY = 'huat.daily.v1';
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dailyBest() { const b = store.get(DAILY) || {}; return b[todayKey()] || 0; }
function dailySheet(go) {
  const b = dailyBest(), z = streak(dailyDays()); soft(true);
  openModal(`<div class="cardbox daily"><div class="med">${Art.ui('daily')}</div><h3>Daily challenge</h3><p>Same board for everyone today. Quick game vs 3 bots.</p><div class="bigSt">${stampsHTML(z.n, z.done)}</div><p class="stl">${z.done ? 'Stamped for today.' : 'Finish a game today to get your stamp.'} Miss a day? No problem, one a week is on us.</p>${b ? `<p class="odds">Your best today: ${fmt(b)}</p>` : ''}<div class="row"><button class="big" id="dGo">${b ? 'Beat it' : 'Play'}</button></div></div>`, (m) => { $('#dGo', m).onclick = () => { closeModal(); go(); }; });
}
function startDaily(seats) {
  const key = todayKey(), seed = +key.replace(/-/g, '');
  const me = seats.find((x) => x.kind === 'human') || seats[0];
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((t) => t !== me.token);
  const bots = [], names = ['Ah Beng', 'Auntie Mei', 'Uncle Lim'];
  for (let n = 0, x = seed; bots.length < 3; n++) { x = (x * 48271) % 2147483647; const t = pool[x % pool.length]; if (!bots.includes(t)) bots.push(t); }
  const cfg = {
    players: [{ name: (me.name || '').trim() || 'You', kind: 'human', token: me.token, color: COLORS[0] }].concat(bots.map((t, k) => ({ name: names[k], kind: 'bot', token: t, color: COLORS[k + 1] }))),
    maxRounds: 10, botStyle: 'kiasu', ballot: true, auctions: true, powers: true, chaos: (seed % 7) === 0, daily: key, luck: prefs.luck !== false,
  };
  lastCfg = cfg; FEED = []; TIPS_SEEN = new Set();
  S = H.newGame(cfg, seed);
  track('start-daily', 'Daily challenge');
  leaveHome();
  begin();
}
function dailyResult() {
  if (!S || !S.daily) return '';
  const me = S.players.findIndex((p) => p.kind === 'human'); if (me < 0) return '';
  const score = S.players[me].out ? 0 : H.netWorth(S, me);
  const all = store.get(DAILY) || {}, prev = all[S.daily] || 0;
  if (!S.dailySaved) { S.dailySaved = true; if (score > prev) { all[S.daily] = score; store.set(DAILY, all); } stampToday(); const L = looks(); L.stats.best = Math.max(L.stats.best, score); saveLooks(); }
  const best = Math.max(prev, score);
  return `<div class="dailyRes"><b>Daily challenge score: ${fmt(score)}</b><small>${score > prev && prev ? 'New best today! Old best ' + fmt(prev) + '.' : score >= best ? 'Your best today.' : 'Your best today: ' + fmt(best) + '.'} A new board comes tomorrow.</small>${(() => { const z = streak(dailyDays()); return stampsHTML(z.n, z.done); })()}</div>`;
}

// Anonymous play counts (GoatCounter, no cookies, no names). Only on the GitHub site.
const STATS_ON = /(^|\.)github\.io$/.test(location.hostname) && !/[?&]nostats=1/.test(location.search);
const APP_VER = '3.1.0';
if (STATS_ON) {
  const g = document.createElement('script');
  g.async = true; g.src = 'https://gc.zgo.at/count.js';
  g.setAttribute('data-goatcounter', 'https://huatah.goatcounter.com/count');
  document.head.appendChild(g);
}
function track(name, title) {
  try { if (STATS_ON && window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: title || name, event: true }); } catch (e) { /* stats never break the game */ }
}
// Anonymous crash reports: a short, cleaned error message and the game phase. No names, no typed text.
const crashSeen = new Set();
function reportCrash(msg, line, stack) {
  try {
    if (!STATS_ON || crashSeen.size >= 3) return;
    // Where it broke: the first function name in the stack, so the log points at the code.
    const fn = (String(stack || '').split('\n').map((l) => (l.match(/^\s*(?:at\s+)?([A-Za-z_$][\w$.]*)\s*[@(]/) || [])[1]).find((x) => x && !/^(Error|Object|Array|eval)$/.test(x))) || '';
    if (fn) msg = String(msg || 'unknown') + ' in ' + fn;
    const clean = String(msg || 'unknown').replace(/(["'`]).*?\1/g, '…').replace(/[^A-Za-z0-9 .:()_-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70);
    const key = clean + '@' + (line || 0);
    if (crashSeen.has(key)) return;
    crashSeen.add(key);
    const phase = (typeof S !== 'undefined' && S && S.phase) || 'menu';
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    track('err-' + slug, 'Error v' + APP_VER + ' (' + phase + ', line ' + (line || '?') + '): ' + clean);
  } catch (e) { /* never break the game */ }
}
// If something breaks mid-turn, unfreeze the game so nobody is left stuck.
function recoverAfterCrash() {
  setTimeout(() => { try { if (S && busy && S.phase !== 'over') { busy = false; next(); } } catch (e) { /* ignore */ } }, 600);
}
window.addEventListener('error', (e) => { reportCrash(e.message, e.lineno, e.error && e.error.stack); recoverAfterCrash(); });
window.addEventListener('unhandledrejection', (e) => { reportCrash(e.reason && (e.reason.message || e.reason), 0, e.reason && e.reason.stack); recoverAfterCrash(); });
function gameKind(cfg) {
  const humans = cfg.players.filter((p) => p.kind === 'human').length;
  if (cfg.daily) return 'daily';
  const len = cfg.maxRounds ? (cfg.maxRounds <= 10 ? 'quick' : cfg.maxRounds <= 15 ? 'standard' : 'full') : 'nolimit';
  return len + '-' + (cfg.online ? 'online' : humans > 1 ? 'friends' : 'vsbots');
}
function startGame(cfg) {
  lastCfg = cfg; FEED = []; TIPS_SEEN = new Set();
  S = H.newGame(cfg); if (cfg.trial) S.trial = cfg.trial; mgSetup(S, cfg.minis);
  track('start-' + gameKind(cfg), 'Game started');
  leaveHome();
  if (!prefs.tut && cfg.players.some((p) => p.kind === 'human')) { sync(); if (G3) enter3(); buildBoard(); if (G3) look3('follow', { k: S.turn }); else { renderAll(); placeAll(); } showHowTo(begin); }
  else begin();
}
function begin() {
  runId++; busy = false; rushing = false; [...naps].forEach((x) => x.end()); CARRY = { p: S ? S.turn : -1, ev: [] }; miniAbort(); if (S && S.mini && (!NET || NET.host)) delete S.mini;
  bodyC.remove('ended');
  // Tapped Play before the city was ready: give it a moment, then start with whatever there is.
  if (state3 === 'loading' && !begin.waited) {
    begin.waited = true; bodyC.add('home'); const v = $('#veil'); v.innerHTML = Art.ui('die') + 'Building Singapore...'; v.classList.add('on');
    Promise.race([load3(), sleep(9000)]).then(() => { v.classList.remove('on'); bodyC.remove('home'); if (S) begin(); }); return;
  }
  Object.assign(CITY, { sig: '', lvl: {}, hold: false, towers: {} }); BUILT.clear();
  S.players.forEach((p) => { if (OLD_COLORS[p.color]) p.color = OLD_COLORS[p.color]; });
  sync(); fastNow = false; recapClose();
  if (G3) enter3();
  buildBoard();
  if (G3) rest3(); else { renderAll(); placeAll(); }
  koelMorning(); koelWatch();
  if (S.ballot && !S.turns && !S.ballotShown) { S.ballotShown = true; save(); ballotSheet(begin); return; }
  if (S.powers && !S.turns && !S.metShown) { S.metShown = true; save(); meetSheet(begin); return; }
  if (!S.turns && S.phase === 'roll' && !S.dice[0]) msg(isHuman(S.turn) ? 'Tap Roll to start!' : S.players[S.turn].name + ' starts.');
  if (!lastCfg) lastCfg = { players: S.players.map((p) => ({ name: p.name, kind: p.kind, token: p.token, color: p.color })), maxRounds: S.maxRounds, steady: S.steady, botStyle: S.botStyle, ballot: !!S.ballot, auctions: !!S.auctions, powers: !!S.powers, chaos: !!S.chaos, luck: !!S.luck, minis: !!S.minis, daily: S.daily || null };
  next();
}

// 2.3.1: who is playing which character, and what each power does, shown once at the start.
function meetSheet(done) {
  soft(false);
  const me = S.players.findIndex((p) => isHuman(p.id)); if (G3 && me >= 0) { look3('close', { k: me }); c3('faceCam', me); c3('mood', me, 'happy'); }
  const rows = S.players.map((p, k) => { const t = Art.TOKENS[p.token], w = H.POWERS[p.token]; return `<div class="li" style="border-left-color:${p.color}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)} <span class="hintc">· ${esc(t.name)}</span></b><small><b>${esc(w.name)}:</b> ${esc(w.text)}</small></div></div>`; }).join('');
  const mine = me >= 0 && humans() === 1 ? `<p class="sub">You are <b>${esc(Art.TOKENS[S.players[me].token].name)}</b>. Every character has a power. Tap any player card during the game to see theirs again.</p>` : '<p class="sub">Every character has a power. Tap any player card during the game to see theirs again.</p>';
  openModal(`<div class="sheet ballot meet half"><h2>Who's playing</h2>${mine}<div class="list">${rows}</div><div class="row foot"><button class="big" id="ok">Let's go</button></div></div>`, (m) => {
    Snd.click();
    $('#ok', m).onclick = () => { closeModal(); done(); };
  });
}
// BTO Ballot results, shown once at the start.
function ballotSheet(done) {
  soft(false);
  const rows = S.players.map((p, k) => `<div class="li" style="border-left-color:${p.color}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)}</b><small>${(S.ballot[k] || []).map((i) => esc(H.SQ[i].name)).join(' + ')}</small></div></div>`).join('');
  openModal(`<div class="sheet ballot half"><h2>BTO Ballot results!</h2><p class="sub">Everyone's ballot kena. You each got 2 homes, paid from your starting money. Trade to complete a set!</p><div class="list">${rows}</div><div class="row foot"><button class="big" id="ok">Huat, let's go</button></div></div>`, (m) => {
    // First light: the pieces are still asleep while the bird calls. Then the camera goes up to show the ballot.
    if (G3 && Date.now() - dawnAt < 1500) { look3('follow', { k: S.turn }); setTimeout(() => { if (S && $('.ballot', modal)) look3('over'); }, 2500); } else { Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 3, 50, 'confetti'); if (G3) look3('over'); }
    S.ballot.flat().forEach((i, n) => setTimeout(() => pulse(i), n * 90));
    $('#ok', m).onclick = () => { closeModal(); done(); };
  });
}
// Lobang: Kopi Talk offers a gamble.
function gambleSheet() {
  if (!S || S.phase !== 'gamble' || !S.gamble || modal.classList.contains('show')) return;
  const g = S.gamble, c = H.KOPI[g.idx], pl = S.players[g.p];
  soft(true); modalOpt({ need: 'Tap See the lobang' });
  openModal(`<div class="cardbox kopi lobang">${Art.svg(Art.ICON.kopi())}<h3>${esc(c.title)}</h3><p>${humans() > 1 ? '<b>' + esc(pl.name) + ':</b> ' : ''}${esc(c.text)}</p><div class="odd3"><span>Cost<b>${fmt(g.cost)}</b></span><span>Win<b>${fmt(g.prize)}</b></span><span>You have<b>${fmt(pl.cash)}</b></span></div>${g.half ? '<p class="odds">Half price: Kopitiam Insider</p>' : ''}<div class="row"><button class="alt" id="no">${esc(c.no)}</button><button class="big" id="yes">${esc(c.yes)}</button></div></div>`, (m) => {
    $('#yes', m).onclick = () => { closeModal(); act(H.gamble, true); };
    $('#no', m).onclick = () => { closeModal(); act(H.gamble, false); };
  });
}
async function botGambleShow(e) {
  soft(true);
  const c = H.KOPI[e.idx];
  openModal(`<div class="cardbox kopi lobang">${Art.svg(Art.ICON.kopi())}<h3>${esc(c.title)}</h3><p><b>${esc(S.players[e.p].name)}:</b> ${esc(c.text)}</p><p class="odds">${esc(S.players[e.p].name)} is thinking...</p></div>`);
  await W(2600);
  if (modal.classList.contains('show') && $('.lobang', modal)) closeModal();
}

// ---------------- Auctions ----------------
const aucHead = (who) => `<h2>Auction: ${esc(H.SQ[S.auc.i].name)}<small>${who ? esc(who) + "'s turn" : 'List price ' + fmt(H.SQ[S.auc.i].price) + '. Highest bid wins the place.'}</small></h2>`;
function aucBody(note) {
  const a = S.auc; if (!a) return '';
  const q = H.SQ[a.i];
  const lead = a.lead >= 0 ? S.players[a.lead] : null;
  return `<div class="aucBid"><small>${a.bid ? 'Top bid' : 'List price ' + fmt(q.price)}</small><b${a.bid ? '' : ' class="none"'}>${a.bid ? fmt(a.bid) : 'No bids yet'}</b>${lead ? `<span class="lead" style="--pc:${lead.color}">${Art.token(lead.token)}${esc(nick(lead.name))}</span>` : ''}</div>
    <div class="aucWho">${a.in.map((p) => `<span class="${p === a.in[a.at] ? 'now' : ''}" style="--pc:${S.players[p].color}">${Art.token(S.players[p].token)}</span>`).join('')}</div>${note || ''}`;
}
let aucHidden = -1;
function aucShow() {
  if (!S || !S.auc) return;
  const box = $('.aucSheet', modal);
  if (box && box.dataset.live === '1') { const x = $('.mX', box); box.innerHTML = aucHead() + '<div class="aucLive">' + aucBody() + '</div>'; if (x) box.prepend(x); return; }
  if (modal.classList.contains('show') || aucHidden === S.auc.i) return;
  soft(true);
  openModal(`<div class="sheet aucSheet" data-live="1">${aucHead()}<div class="aucLive">${aucBody()}</div></div>`);
  modalCancel = () => { aucHidden = S && S.auc ? S.auc.i : -1; };
}
function aucClose() { aucHidden = -1; const box = $('.aucSheet', modal); if (box) closeModal(); }
function auctionSheet() {
  if (!S || S.phase !== 'auction') return;
  const k = H.aucBidder(S), pl = S.players[k], a = S.auc;
  if (!isHuman(k)) return;
  const live = $('.aucSheet', modal); if (live) closeModal();
  if (modal.classList.contains('show')) return;
  const can = (x) => pl.cash >= a.bid + x; if (G3) look3('tile', { i: a.i });
  soft(true); modalOpt({ need: 'Tap Open auction' });
  openModal(`<div class="sheet aucSheet">${aucHead(humans() > 1 ? pl.name : '')}${aucBody(`<p class="aucCash">You have ${fmt(pl.cash)}</p>`)}
    <div class="row aucBtns"><button class="alt" id="aout">Drop out</button><button class="go" id="a1"${can(H.AUC_STEP) ? '' : ' disabled'}>Bid ${fmt(a.bid + H.AUC_STEP)}</button><button class="go" id="a5"${can(500) ? '' : ' disabled'}>Bid ${fmt(a.bid + 500)}</button></div></div>`, (m) => {
    $('#a1', m).onclick = () => { Snd.click(); closeModal(); act(H.aucBid, H.AUC_STEP); };
    $('#a5', m).onclick = () => { Snd.click(); closeModal(); act(H.aucBid, 500); };
    $('#aout', m).onclick = () => { Snd.click(); closeModal(); act(H.aucBid, 0); };
  });
}

// ---------------- MRT breakdown: Grab or wait ----------------
function stallSheet() {
  if (!S || S.phase !== 'stall' || !isHuman(S.turn) || modal.classList.contains('show')) return;
  const pl = S.players[S.turn], can = pl.cash >= H.GRAB;
  soft(true); modalOpt({ need: 'Tap Grab or Wait below' });
  openModal(`<div class="cardbox stallbox"><div class="med">${Art.ui('train')}</div><h3>MRT breakdown again?!</h3><p>${humans() > 1 ? '<b>' + esc(pl.name) + ':</b> ' : ''}The train is stuck. What do you do?</p>
    <div class="row"><button class="go" id="sg"${can ? '' : ' disabled'}>${Art.ui('taxi')}Take a Grab<small>Pay ${fmt(H.GRAB)} and roll as usual</small></button><button class="alt" id="sw">${Art.ui('timer')}Wait for the train<small>No move, get ${fmt(H.WAIT_PAY)}</small></button></div>${can ? '' : '<p class="hintc">Not enough cash for a Grab.</p>'}</div>`, (m) => {
    $('#sg', m).onclick = () => { closeModal(); act(H.stallChoice, true); };
    $('#sw', m).onclick = () => { closeModal(); act(H.stallChoice, false); };
  });
}

// ---------------- COE bidding war ----------------
let coeShown = -1;
function coeSheet() {
  if (!S || S.phase !== 'coe') return;
  const k = H.coeBidder(S), pl = S.players[k];
  if (!isHuman(k) || modal.classList.contains('show')) return;
  const cap = Math.max(0, Math.min(H.COE_MAX, Math.floor(pl.cash / H.COE_STEP) * H.COE_STEP));
  if (G3) look3('over');
  const ask = () => {
    let v = Math.min(cap, Math.round(cap * 0.2 / H.COE_STEP) * H.COE_STEP);
    soft(true); modalOpt({ need: 'Tap Place secret bid' });
    openModal(`<div class="sheet coeSheet"><h2>COE bidding war${humans() > 1 ? '<small>' + esc(pl.name) + '</small>' : ''}</h2><p>Bid in secret. The top bid pays and wins a COE bonus: <b>${fmt(H.COE_BONUS)} extra at each of their next ${H.COE_PRIZE} Paydays</b>. Everyone else pays nothing.</p>
      <div class="coeAmt" id="cv">${fmt(v)}</div><input type="range" id="cr" min="0" max="${cap}" step="${H.COE_STEP}" value="${v}" aria-label="Your bid"${cap ? '' : ' disabled'}>
      <p class="hintc">You have ${fmt(pl.cash)}. Most you can bid: ${fmt(cap)}.</p>
      <div class="row"><button class="alt" id="coePass">Pass (bid $0)</button><button class="big" id="cb" style="flex-grow:2">Seal bid</button></div></div>`, (m) => {
      const r = $('#cr', m), cv = $('#cv', m);
      r.oninput = () => { v = +r.value; cv.textContent = fmt(v); };
      $('#cb', m).onclick = () => { Snd.stamp(); closeModal(); act(H.coeBid, v); };
      $('#coePass', m).onclick = () => { Snd.click(); closeModal(); act(H.coeBid, 0); };
    });
  };
  if (humans() > 1 && !NET && coeShown !== k) {
    coeShown = k; soft(false);
    openModal(`<div class="cardbox passbox"><div class="med">${Art.ui('eyeoff')}</div><h3>Pass the phone to ${esc(pl.name)}</h3><p>COE bids are secret. Everyone else, look away!</p><div class="row"><button class="go" id="pr">I'm ${esc(pl.name)}, show me</button></div></div>`, (m) => { $('#pr', m).onclick = () => { closeModal(); ask(); }; });
    return;
  }
  ask();
}
async function coeReveal(e) {
  coeShown = -1;
  const rows = e.bids.slice().sort((x, y) => y.amt - x.amt);
  soft(true);
  openModal(`<div class="cardbox coeReveal"><h3>COE results</h3><div class="coeCount" id="cc">3</div><div class="coeRows">${rows.map((b) => `<div class="coeRow${b.p === e.winner ? ' win' : ''}" style="--c:${S.players[b.p].color}"><span class="tk">${Art.token(S.players[b.p].token)}</span><b>${esc(S.players[b.p].name)}</b><span class="amt">${fmt(b.amt)}</span></div>`).join('')}</div><p class="coeWin"></p><div class="row"><button class="go" id="ok">Ok</button></div></div>`);
  const m = modal, cc = $('#cc', m);
  for (const n of ['3', '2', '1']) { if (cc) cc.textContent = n; Snd.click(); await W(G3 ? 400 : 520); }
  if (cc) cc.remove();
  const rs = m.querySelectorAll('.coeRow');
  for (let j = rs.length - 1; j >= 0; j--) { rs[j].classList.add('show'); Snd.coin(); await W(380); }
  const wn = $('.coeWin', m);
  if (e.winner >= 0) {
    if (wn) wn.textContent = (e.tie ? 'Tie! Lucky draw goes to ' : '') + H.say(S.players[e.winner].name, 'pay') + ' ' + fmt(e.amt) + ' and gets ' + fmt(H.COE_BONUS) + ' extra at the next ' + e.prize + ' Paydays!';
    Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 24, 'coin'); face(e.winner, 'money');
    S.players.forEach((o, j) => { if (j !== e.winner && !o.out && e.bids.some((b) => b.p === j && b.amt > 0)) face(j, 'cry'); });
    feed('Won the COE war for ' + fmt(e.amt), e.winner);
    if (!isHuman(e.winner)) botSay(e.winner, 'huat', true);
    if (isHuman(e.winner)) tip('coe', 'Your COE pays you ' + fmt(H.COE_BONUS) + ' extra at each of your next ' + H.COE_PRIZE + ' Paydays.');
  } else { if (wn) wn.textContent = 'Nobody bid. Car-lite Singapore!'; feed('Nobody bid in the COE war'); }
  await new Promise((res) => { let done = false; const fin = () => { if (done) return; done = true; if ($('.coeReveal', modal)) closeModal(); res(); }; const ok = $('#ok', m); if (ok) ok.onclick = fin; setTimeout(fin, 4500); });
}

// ---------------- Faces ----------------
const FACE3 = { win: 'happy', money: 'happy', laugh: 'happy', happy: 'happy', phew: 'happy', smug: 'smug', think: 'neutral', cry: 'cry', sad: 'cry', dead: 'cry', shock: 'shock', angry: 'shock' };
const MOOD3 = { win: 'win', money: 'happy', laugh: 'happy', happy: 'happy', phew: 'happy', smug: 'smug', think: 'smug', cry: 'sad', sad: 'sad', dead: 'sad', shock: 'shock', angry: 'shock' };
function face(k, mood) {
  if (k == null || k < 0 || !S || !S.players[k] || S.players[k].out) return;
  if (G3) { c3('mood', k, MOOD3[mood] || 'happy'); c3('face', k, FACE3[mood] || 'happy', 2200); }
  [$('#t' + k), $('#pl' + k + ' .tk')].forEach((host) => {
    if (!host) return;
    const old = host.querySelector('.face'); if (old) old.remove();
    const pic = portrait(S.players[k].token, FACE3[mood] || 'happy'), f = document.createElement('span'); f.className = pic ? 'face own' : 'face'; f.innerHTML = pic || Art.face(mood); f.setAttribute('aria-hidden', 'true');
    host.appendChild(f); setTimeout(() => f.remove(), 1700);
  });
}

// ---------------- Pick 1 of 2 rolls ----------------
function rollOutcome(pk, d) {
  const sum = d[0] + d[1], i = H.destOf(S, pk, sum), q = H.SQ[i], o = S.own[i];
  let note = '';
  if ((q.type === 'prop' || q.type === 'mrt' || q.type === 'util') && q.price) {
    if (o < 0) note = 'Unowned, ' + fmt(q.price);
    else if (o === pk) note = 'Yours';
    else note = 'Rent about ' + fmt(H.destCost(S, pk, sum)) + ' to ' + S.players[o].name;
  } else if (q.type === 'tax') note = 'Pay ' + fmt(q.amount);
  else if (q.type === 'gotekong') note = 'Kena ICT!';
  return { sum, name: q.name, note, cost: H.destCost(S, pk, sum) };
}
function choiceHTML(pk, opts, picked) {
  return `<div class="twoRolls">${opts.map((d, j) => { const r = rollOutcome(pk, d); return `<button class="rollOpt${picked == null ? '' : j === picked ? ' mine' : ' other'}" data-r="${j}"${picked == null ? '' : ' disabled'}><span class="dd">${Art.die(d[0])}${Art.die(d[1])}</span><b>${r.sum} to ${esc(r.name)}</b><small>${esc(r.note || 'Safe square')}</small></button>`; }).join('')}</div>`;
}
function twoInfo() {
  const p = S.players[S.turn], left = p.coe > 0 ? p.coe : 0;
  soft(true);
  openModal(`<div class="sheet choiceSheet twoInfo"><h2>Pick 1 of 2 rolls</h2><p>Roll the dice twice, see where each roll would land you, then choose the one you want. Handy for dodging big rent or landing on a place you want.</p>
    <p class="hintc">${left ? 'You have ' + left + ' left from the COE bidding war.' : 'You get a fresh one every second lap around the board.'} Using it now uses one up.</p>
    <div class="row"><button class="go" id="twoGo">Roll twice now</button><button class="alt" id="twoNo">Not now</button></div></div>`, (m) => {
    $('#twoGo', m).onclick = () => { Snd.click(); closeModal(); act(H.rollTwo); };
    $('#twoNo', m).onclick = () => { Snd.click(); closeModal(); };
  });
}
function chooseSheet() {
  if (!S || S.phase !== 'choose' || !S.choice || modal.classList.contains('show')) return;
  soft(true); modalOpt({ need: 'Tap See both rolls' });
  openModal(`<div class="sheet choiceSheet"><h2>Pick 1 of 2 rolls</h2><p>Tap the roll you want to use.</p>${choiceHTML(S.turn, S.choice)}</div>`, (m) => {
    m.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { Snd.click(); closeModal(); act(H.chooseRoll, +b.dataset.r); });
  });
}
async function botChoiceShow(e) {
  soft(true);
  openModal(`<div class="sheet choiceSheet"><h2>${esc(S.players[e.p].name)} rolls twice</h2><p>Picking the better roll...</p>${choiceHTML(e.p, e.opts)}</div>`);
  await W(1900);
  if (modal.classList.contains('show') && $('.choiceSheet', modal)) closeModal();
}

// ---------------- Sabotage ----------------
const SAB_IC = { complain: 'letter', mrt: 'train', iras: 'receipt', father: 'coin', slipper: 'shield', reverse: 'swap' };
function sabSheet() {
  const k = S.turn, pl = S.players[k];
  if (!H.canSab(S) || !(pl.sabs || []).length) return;
  const others = S.players.map((p, j) => j).filter((j) => j !== k && !S.players[j].out);
  soft(true);
  openModal(`<div class="sheet sabSheet"><h2>Sabotage</h2><p><small>You can hold 2. Mother's Slipper works by itself when someone hits you.</small></p>${pl.sabs.map((key, n) => { const c = H.SABS[key]; return `<div class="sabCard">${Art.ui(SAB_IC[key] || 'bomb')}<b>${esc(c.name)}</b><p>${esc(c.text)}</p>${c.passive ? `<small class="ok1">${Art.ui('check')}Ready to block</small>` : c.target ? `<div class="row">${others.map((j) => `<button data-n="${n}" data-to="${j}"><span class="tk">${Art.token(S.players[j].token)}</span>${esc(nick(S.players[j].name))}</button>`).join('')}</div>` : `<button class="go" data-n="${n}">Play it</button>`}</div>`; }).join('')}<div class="row"><button class="alt" id="x">Close</button></div></div>`, (m) => {
    $('#x', m).onclick = closeModal;
    m.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { closeModal(); act(H.useSab, +b.dataset.n, b.dataset.to != null ? +b.dataset.to : undefined); });
  });
}

// ---------------- Try your luck: jackpot machine and 4D ----------------
const LUCK = { after: null, bet: 0, open: false };
const potSay = () => fmt(disp.pot != null ? disp.pot : S.luck.pot);
const spinsOf = (p) => S.players[p].spins || 0;
const cellsHTML = (list) => list.map((k) => `<i>${Art.luck(H.REELS[k])}</i>`).join('');
const reelsHTML = (r) => `<div class="reels">${r.map((k) => `<div class="reel"><div class="strip">${cellsHTML([k])}</div></div>`).join('')}</div>`;
const PAYS_HTML = () => `<div class="pays"><span class="pot8">${Art.luck(H.REELS[0])}<b>Pot</b></span>${H.SPIN_PAYS.map((o) => `<span>${Art.luck(H.REELS[o.sym])}<b>${o.x}x</b></span>`).join('')}</div>`;
const pct = (x) => (x * 100).toFixed(x * 100 % 1 ? 1 : 0) + '%';
function renderPot() {
  const el = $('#potSign'); if (!el) return;
  const on = !!(S && S.luck && S.phase !== 'over');
  el.style.display = on ? '' : 'none';
  if (!on) return;
  $('b', el).textContent = potSay();
  el.classList.toggle('hot', disp.pot >= H.POT_CAP * 0.8);
}
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('#potSign') || !S || !S.luck) return;
  Snd.click();
  if (!H.luckOpen(S, S.turn) && isHuman(S.turn)) msg('The jackpot machine and 4D open at your first Payday.'); else if (!busy && isHuman(S.turn) && (S.phase === 'roll' || S.phase === 'end')) luckSheet(); else msg('You can try your luck on your own turn.');
});
function fourWhen() { const n = H.fourLeft(S); return n > 0 ? 'Next draw in ' + n + (n === 1 ? ' round' : ' rounds') : 'Last draw: when the game ends'; }
// The sheet with the machine and the 4D slip. `LUCK.after` carries the result of the last spin.
function luckSheet() {
  if (!S || !S.luck || busy || !isHuman(S.turn) || (S.phase !== 'roll' && S.phase !== 'end') || !H.luckOpen(S, S.turn)) return;
  const p = S.turn, pl = S.players[p], a = LUCK.after || {}, n = spinsOf(p), tix = S.luck.tix[p];
  LUCK.after = null; $('#tip').classList.remove('show');
  const can = H.SPIN_BETS.filter((b) => b <= pl.cash);
  if (!prefs.spun && LUCK.bet !== H.SPIN_BETS[0]) LUCK.bet = 0; // the tip says to start small
  if (!can.includes(LUCK.bet)) LUCK.bet = prefs.spun && can.includes(H.SPIN_BETS[1]) ? H.SPIN_BETS[1] : can[0] || H.SPIN_BETS[0];
  const kind = H.kindness(S, p), winPct = Math.round(100 * Math.min(1, H.SPIN_PAYS.reduce((a, o) => a + o.odds, 0) * kind)), kindTxt = 'Your chance of a cash win: ' + winPct + '%' + (kind > 1 ? ', better because you are last.' : kind < 1 ? ', lower because you are leading.' : '.');
  const why = pl.jail ? 'No jackpot machine in Tekong.' : n <= 0 ? 'No spins left. Pass Payday to get one.' : pl.cash < H.SPIN_BETS[0] ? 'Not enough cash to spin.' : '';
  soft(true);
  openModal(`<div class="sheet luck" data-tab="${LUCK.tab || 'jack'}"><div class="tabs lt"><button data-lt="jack">Jackpot</button><button data-lt="four">4D pool</button></div><div class="cab"><div class="cabT"><span>Jackpot</span><b class="led">${potSay()}</b></div>
    ${reelsHTML(a.reels || [1, 4, 2])}
    <p class="cabM${a.bad ? ' bad' : a.msg ? ' good' : ''}" aria-live="polite">${esc(a.msg || 'Someone always wins the pot before it reaches ' + fmt(H.POT_CAP) + '.')}</p>
    ${PAYS_HTML()}
    ${prefs.spun ? '' : `<p class="new1">New here? Start with ${fmt(H.SPIN_BETS[0])} and see how. Game money only.</p>`}
    <div class="bets" role="radiogroup" aria-label="Your bet">${H.SPIN_BETS.map((b) => `<button role="radio" data-bet="${b}" aria-checked="${b === LUCK.bet}"${b > pl.cash ? ' disabled' : ''}><b>${fmt(b)}</b><small>8 8 8 pays<br>${fmt(Math.round((disp.pot != null ? disp.pot : S.luck.pot) * H.potShare(b) / 10) * 10)}</small></button>`).join('')}</div><small class="cabN">${kindTxt}</small>
    <button class="big spinB" id="spin"${why ? ' disabled' : ''}>${why ? 'Spin' : 'Spin' + (n > 1 ? ' (' + n + ' left)' : '')}</button>${why ? `<small class="whyNot">${why}</small>` : ''}</div>
    <div class="four"><div class="fourH"><b>4D pool ${fmt(H.fourPool(S))}</b><span>${fourWhen()}</span></div>${tix != null
    ? `<div class="slip"><span>Your number</span><b>${esc(tix)}</b></div><small>Good luck. The closest number to the draw takes the pool.</small>`
    : `<div class="fourIn"><input id="fnum" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" aria-label="Your 4D number" value="${esc(prefs.four || '')}"><button class="alt" id="qp">Quick pick</button><button class="go" id="b4"${pl.cash < H.FOUR_PRICE ? ' disabled' : ''}>Buy ${fmt(H.FOUR_PRICE)}</button></div>
      <small id="f4m">The pool grows with every ticket until the draw, and the bank adds ${fmt(H.FOUR_SEED)} to start each one. The closest number takes it all. If the bank's number is closer, it rolls over.</small>`}</div>
    <div class="row luckEnd"><button class="alt" id="x">Back to the board</button></div></div>`, (m) => {
    m.querySelectorAll('[data-lt]').forEach((b) => b.onclick = () => { Snd.click(); LUCK.tab = b.dataset.lt; $('.luck', m).dataset.tab = LUCK.tab; insets3(); });
    m.querySelectorAll('[data-bet]').forEach((b) => b.onclick = () => { LUCK.bet = +b.dataset.bet; Snd.click(); m.querySelectorAll('[data-bet]').forEach((o) => o.setAttribute('aria-checked', String(o === b))); });
    $('#spin', m).onclick = () => { if (busy || !H.canSpin(S)) return; prefs.spun = 1; LUCK.tab = 'jack'; const box = $('.luck', m); box.classList.add('spinning'); box.querySelectorAll('button,input').forEach((q) => { q.disabled = true; }); act(H.spin, LUCK.bet); };
    $('#x', m).onclick = () => { closeModal(); };
    const f = $('#fnum', m); if (!f) return;
    f.oninput = () => { f.value = f.value.replace(/\D/g, '').slice(0, 4); };
    $('#qp', m).onclick = () => { Snd.click(); f.value = String(Math.floor(Math.random() * 10000)).padStart(4, '0'); };
    $('#b4', m).onclick = () => {
      const v = f.value.trim();
      if (!/^\d{4}$/.test(v)) { $('#f4m', m).textContent = 'Type 4 digits, or tap Quick pick.'; f.focus(); return; }
      prefs.four = v; store.set(PREFS, prefs); LUCK.after = {}; Snd.stamp(); act(H.buyFour, v);
    };
  });
}
// Runs the three reels to their stops. The last one takes its time when the first two match.
async function runReels(box, reels, stops) {
  const st = [...box.querySelectorAll('.strip')], sp = Math.max(1, prefs.speed);
  const tense = reels[0] === reels[1];
  if (!calm()) st.forEach((el, j) => {
    const n = 12 + j * 8 + (tense && j === 2 ? 14 : 0), fill = Array.from({ length: n }, () => Math.floor(Math.random() * H.REELS.length));
    el.innerHTML = cellsHTML([reels[j], ...fill]);
    el.style.transition = 'none'; el.style.transform = `translateY(-${(n / (n + 1) * 100).toFixed(3)}%)`; void el.offsetHeight;
    el.style.transition = `transform ${stops[j] / sp}ms cubic-bezier(.16,.55,.3,1)`; el.style.transform = 'translateY(0)';
  });
  let t = 0;
  for (let j = 0; j < 3; j++) {
    if (j === 2 && tense) { box.classList.add('tense'); const beats = Math.max(1, Math.round((stops[2] - t) / 420)); for (let b = 0; b < beats; b++) { Snd.heart(0.3 + b * 0.05); await sleep((stops[2] - t) / beats / sp); } }
    else { const ticks = Math.max(1, Math.round((stops[j] - t) / 130)); for (let b = 0; b < ticks; b++) { Snd.reel(); await sleep((stops[j] - t) / ticks / sp); } }
    t = stops[j];
    if (calm() && st[j]) st[j].innerHTML = cellsHTML([reels[j]]);
    if (st[j]) st[j].parentNode.classList.add('stop');
    Snd.reelStop(j);
  }
  box.classList.remove('tense');
}
const SWAY = ['Sway! Try again next Payday.', 'Aiyo. The machine say thank you.', 'Money fly away already.', 'Never mind, act cool.'];
async function spinShow(e) {
  const who = S.players[e.p];
  if (!isHuman(e.p)) return spinMini(e);
  if (!$('.luck .cab', modal)) { soft(false); openModal(`<div class="sheet luck spinning"><div class="cab"><div class="cabT"><span>Jackpot</span><b class="led">${fmt(e.pot)}</b></div>${reelsHTML([0, 0, 0])}<p class="cabM" aria-live="polite"></p></div></div>`); }
  const cab = $('.luck .cab', modal), say = (t, c) => { const q = $('.cabM', cab); if (q) { q.textContent = t; q.className = 'cabM ' + c; } };
  say('Bet ' + fmt(e.bet) + '. Huat ah!', '');
  Snd.lever();
  await runReels(cab, e.reels, [900, 1450, e.reels[0] === e.reels[1] ? 3100 : 1950]);
  disp.pot = e.potNow; renderPot();
  const led = $('.led', cab);
  if (e.jackpot) {
    cab.classList.add('jack'); say('JACKPOT! The pot dropped: ' + fmt(e.win), 'good');
    Snd.jackpot(); buzz([80, 60, 80, 60, 300]); FX.fireworks(9); FX.burst(innerWidth / 2, innerHeight / 2, 90, 'coin'); shake();
    feed('JACKPOT! The pot dropped: ' + fmt(e.win) + (e.share < 1 ? ' (' + (e.share >= 0.5 ? 'half' : 'a quarter') + ' of ' + fmt(e.pot) + ')' : ''), e.p);
    await Wread(2600, 1500);
  } else if (e.item) {
    cab.classList.add('hit'); say('Three kopi! A free Pick 1 of 2 roll.', 'good');
    LUCK.after = { reels: e.reels, msg: 'Kopi break: you have a free Pick 1 of 2 roll.' };
    Snd.good(); feed('Three kopi: a free Pick 1 of 2 roll', e.p);
    await Wread(1100, 700);
  } else if (e.win) {
    cab.classList.add('hit'); say(H.SPIN_PAYS.find((o) => o.sym === e.reels[0]).x + 'x! You win ' + fmt(e.win), 'good');
    if (e.win > H.BIG_LIMIT) LUCK.after = { reels: e.reels, msg: 'You won ' + fmt(e.win) + '.' };
    Snd.huat(); FX.burst(innerWidth / 2, innerHeight * 0.4, 40, 'coin'); feed('Jackpot machine pays ' + fmt(e.win), e.p);
    await Wread(1200, 700);
  } else {
    if (led) led.textContent = fmt(e.potNow);
    const near = e.reels[0] === e.reels[1];
    LUCK.after = { reels: e.reels, bad: true, msg: near ? 'So close! ' + fmt(e.bet) + ' gone.' : SWAY[(S.turns + Math.round(e.bet / 200)) % SWAY.length] };
    say(LUCK.after.msg, 'bad'); Snd.pay(); face(e.p, 'cry'); feed('Lost ' + fmt(e.bet) + ' at the jackpot machine', e.p);
    await Wread(700, 450);
  }
  renderPlayers();
}
// Someone else at the machine: a small strip over the board, quick enough not to hold up the game.
async function spinMini(e) {
  const nm = S.players[e.p].name, quick = prefs.watch === false && !e.jackpot;
  if (!quick) {
    const m = miniBox(`<span class="tk">${Art.token(S.players[e.p].token)}</span>${reelsHTML([4, 1, 3])}<b class="mt">${fmt(e.bet)}</b>`);
    await runReels(m, e.reels, e.jackpot ? [500, 900, 2400] : [260, 480, 760]);
    const t = $('.mt', m); if (t) { t.textContent = e.win ? '+' + fmt(e.win) : e.item ? 'Free pick!' : 'Sway!'; t.className = 'mt ' + (e.win || e.item ? 'good' : 'bad'); }
  }
  disp.pot = e.potNow; renderPot();
  feed(e.jackpot ? 'JACKPOT! The pot dropped: ' + fmt(e.win) : e.win ? 'Jackpot machine pays ' + fmt(e.win) : e.item ? 'Three kopi: a free Pick 1 of 2 roll' : 'Lost ' + fmt(e.bet) + ' at the jackpot machine', e.p);
  if (e.jackpot) { miniOff(); face(e.p, 'win'); const sc = act3('jackpot', { k: e.p, amt: e.win }); if (sc) await W(800); banner('JACKPOT!', 'The pot dropped for ' + nm, 'huat', e.win); Snd.jackpot(); FX.fireworks(8); shake(); face(e.p, 'money'); S.players.forEach((o, k) => { if (k !== e.p) face(k, 'shock'); }); await Wread(2600, 1800); }
  else { face(e.p, e.win || e.item ? 'money' : 'cry'); if (e.win) Snd.coins(); if (!quick) await W(620); }
  miniOff();
}
function miniBox(html) {
  miniOff();
  const d = document.createElement('div'); d.id = 'spinS'; d.innerHTML = html; d.setAttribute('aria-hidden', 'true');
  const b = G3 ? { left: 0, top: innerHeight * 0.16, width: innerWidth, height: innerHeight * 0.36 } : $('#mid').getBoundingClientRect(); d.style.left = b.left + b.width / 2 + 'px'; d.style.top = b.top + b.height * 0.5 + 'px';
  document.body.appendChild(d); return d;
}
function miniOff() { const d = $('#spinS'); if (d) d.remove(); }
// Go big or go home
const coinHTML = () => '<div class="flip" aria-hidden="true"><div class="flipIn"><span class="fH">HUAT</span><span class="fS">SWAY</span></div></div>';
function bigSheet() {
  if (!S || S.phase !== 'big' || !S.big || !isHuman(S.big.p) || busy) return;
  const g = S.big;
  soft(false); modalOpt({ need: 'Tap Go big or go home' });
  openModal(`<div class="sheet luck bigS"><div class="cab hit"><div class="cabT"><span>${g.pot && !g.n ? 'Jackpot!' : g.n ? 'Doubled ' + (g.n === 1 ? 'once' : 'twice') + '!' : 'You win'}</span></div>
    <div class="winAmt">${fmt(g.win)}</div>${coinHTML()}<h3>Go big or go home?</h3>
    <div class="bigRow"><button id="home"><b>Go home</b><small>Keep ${fmt(g.win)}</small></button><button id="goBig"><b>Go big</b><small>50% chance of ${fmt(g.win * 2)}</small></button></div>
    <small class="cabN">One flip. Lose it and you get nothing.</small></div></div>`, (m) => {
    const go = (yes) => { if (busy || S.phase !== 'big') return; m.querySelectorAll('button').forEach((b) => { b.disabled = true; }); Snd.click(); act(H.goBig, yes); };
    $('#home', m).onclick = () => go(false); $('#goBig', m).onclick = () => go(true);
  });
}
async function flipShow(e) {
  const nm = S.players[e.p].name, mine = isHuman(e.p);
  if (!mine) {
    if (prefs.watch !== false) { const m = miniBox(`<span class="tk">${Art.token(S.players[e.p].token)}</span><b class="mt">Goes big...</b>`); await W(800); const t = $('.mt', m); if (t) { t.textContent = e.won ? 'HUAT! ' + fmt(e.win) : 'SWAY! Lost ' + fmt(e.win); t.className = 'mt ' + (e.won ? 'good' : 'bad'); } }
    feed(e.won ? 'Went big and doubled to ' + fmt(e.win) : 'Went big and lost ' + fmt(e.win), e.p); face(e.p, e.won ? 'money' : 'cry');
    if (e.won) Snd.good(); else Snd.pay();
    if (!e.won && e.potNow != null) { disp.pot = e.potNow; renderPot(); }
    await W(700); miniOff(); return;
  }
  const box = $('.bigS .cab', modal), fl = box && $('.flip', box);
  if (fl) {
    fl.classList.add('go', e.won ? 'won' : 'lost'); box.classList.add('tense');
    const T = 2200 / Math.max(1, prefs.speed);
    fl.style.setProperty('--t', T + 'ms');
    for (let b = 0; b < 5; b++) { Snd.heart(0.3 + b * 0.06); await sleep(calm() ? T / 10 : T / 5); }
    box.classList.remove('tense');
  }
  const amt = box && $('.winAmt', box);
  if (e.won) {
    if (amt) { amt.textContent = fmt(e.win); amt.classList.add('pop'); }
    Snd.huat(); buzz([60, 40, 120]); FX.burst(innerWidth / 2, innerHeight * 0.4, 60, 'coin'); if (e.win >= 2000) { FX.fireworks(5); shake(); }
    feed(H.say(nm, 'go', 'goes') + ' big: ' + fmt(e.win) + '!', e.p); await Wread(1300, 800);
  } else {
    if (amt) { amt.textContent = 'Sway!'; amt.classList.add('gone'); }
    Snd.slam(); buzz(200); face(e.p, 'cry'); if (e.potNow != null) { disp.pot = e.potNow; renderPot(); }
    feed('Went big and lost ' + fmt(e.win), e.p); LUCK.after = { bad: true, msg: 'Should have gone home. ' + fmt(e.win) + ' gone.' };
    await Wread(1700, 1000);
  }
}
async function homeShow(e) {
  if (!isHuman(e.p)) { feed('Took home ' + fmt(e.win) + ' from the jackpot machine', e.p); if (e.win >= 2000 && !e.pot) { banner('HUAT AH!', S.players[e.p].name + ' takes home the winnings', 'huat', e.win); await Wread(1500, 1100); } return; }
  feed('Took home ' + fmt(e.win) + ' from the jackpot machine', e.p);
  closeModal();
  banner('HUAT AH!', H.say(S.players[e.p].name, 'take') + ' home', 'huat', e.win); face(e.p, 'money');
  await Wread(1500, 1100);
}
// 9999 sits next to 0000, so the shorter way can lead past it. Say so wherever that way was used.
const past9 = (a, b) => H.fourOff(a, b) !== Math.abs(+a - +b);
// The 4D pool draw: one number rolls out digit by digit, then the bank's number, then who was closest.
async function fourShow(e) {
  const mine = e.res.filter((r) => isHuman(r.p)), won = e.res.filter((r) => r.win);
  e.res.forEach((r) => feed(r.win ? '4D ' + r.num + ' takes ' + fmt(r.win) + ' from the pool!' : '4D ' + r.num + ': ' + r.off + ' away' + (past9(r.num, e.num) ? ', going past 9999' : ''), r.p));
  const round9 = e.res.map((r) => r.num).concat(e.last ? [] : [e.house]).filter((n) => past9(n, e.num));
  if (e.rolled) feed('4D: the bank\'s number ' + e.house + ' was closest. The pool rolls over: ' + fmt(e.poolNow));
  if (!mine.length) { won.forEach((r) => { floatText(r.p, '4D huat!', '#1f7a45'); face(r.p, 'money'); }); await W(500); return; }
  const box = (d) => [...d].map((c) => `<i>${c}</i>`).join('');
  soft(false);
  openModal(`<div class="sheet fourDraw"><h2>${e.last ? 'Last 4D draw' : '4D draw'}</h2><p class="cabN">Pool ${fmt(e.pool)}. Closest number takes it.</p>
    <div class="prizes"><div class="prize"><small>Number</small><span class="dg" data-k="0">${box('????')}</span></div></div>
    <div class="tix">${e.res.map((r) => `<div class="tk4${isHuman(r.p) ? ' me' : ''}" data-p="${r.p}"><span class="tk">${Art.token(S.players[r.p].token)}</span><span class="dg">${box(r.num)}</span><b class="res"></b></div>`).join('')}
    ${e.last ? '' : `<div class="tk4 bank"><span class="tk">${Art.ui('bank')}</span><span class="dg">${box(e.house)}</span><b class="res"></b></div>`}</div>${round9.length ? `<p class="past9" style="visibility:hidden">After 9999 comes 0000 again, so ${round9[0]} is only ${H.fourOff(round9[0], e.num)} away from ${e.num}.</p>` : ''}<div class="row"><button class="big" id="ok" style="visibility:hidden">OK</button></div></div>`);
  const m = modal, sp = Math.max(1, prefs.speed);
  const cells = [...m.querySelectorAll('.prize .dg i')];
  for (let d = 0; d < 4; d++) {
    const hit = mine.some((r) => r.num[d] === e.num[d]);
    if (cells[d]) { if (!calm()) { cells[d].classList.add('roll'); for (let q = 0; q < 5; q++) { cells[d].textContent = Math.floor(Math.random() * 10); await sleep(55 / sp); } cells[d].classList.remove('roll'); } cells[d].textContent = e.num[d]; cells[d].classList.add('in'); if (hit) cells[d].classList.add('hit'); }
    if (hit) Snd.good(); else Snd.reel();
    await sleep((hit ? 300 : 140) / sp);
  }
  await sleep(300 / sp);
  e.res.forEach((r) => {
    const row = $(`.tk4[data-p="${r.p}"]`, m); if (!row) return;
    $('.res', row).textContent = r.win ? '+' + fmt(r.win) : r.off + ' away'; row.classList.toggle('won', !!r.win);
  });
  if ($('.past9', m)) $('.past9', m).style.visibility = '';
  const bank = $('.tk4.bank', m); if (bank) { $('.res', bank).textContent = e.houseOff + ' away'; bank.classList.toggle('won', !!e.rolled); }
  const best = mine.slice().sort((a, b) => b.win - a.win)[0];
  if (best.win) { Snd[best.win >= 1000 ? 'jackpot' : 'huat'](); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); face(best.p, 'money'); if (best.win >= 1000) { FX.fireworks(6); buzz([80, 60, 300]); } $('h2', m).textContent = 'HUAT! You take the pool'; }
  else if (e.rolled) { Snd.pay(); $('h2', m).textContent = 'Bank wins. Pool rolls over'; }
  else Snd.pay();
  const ok = $('#ok', m); if (ok) ok.style.visibility = '';
  await new Promise((res) => { let done = false; const fin = () => { if (done) return; done = true; if ($('.fourDraw', modal)) closeModal(); res(); }; if (ok) ok.onclick = fin; setTimeout(fin, best.win ? 6000 : 3500); });
}

// ---------------- Coming back to an online game ----------------
// Each phone has a random id, so a player who drops gets the same seat back. The host's phone also keeps
// the game itself, so even the host can close the app and carry on.
const ROOM = 'huat.room.v1' + (window.__huatPid || ''), PID = 'huat.pid.v1';
const rndId = () => Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
let pidNow = '';
function myPid() { if (window.__huatPid) return window.__huatPid; if (pidNow) return pidNow; const x = store.get(PID); if (x && x.v === 1 && x.id) return (pidNow = x.id); pidNow = rndId(); store.set(PID, { v: 1, id: pidNow }); return pidNow; }
const lastRoom = () => { const x = store.get(ROOM); return x && x.v === 1 && /^[A-Z]{4}$/.test(x.code || '') && Date.now() - x.ts < 3 * 3600e3 ? x : null; };
let roomAt = 0;
function keepRoom(force) {
  if (!NET || !S || S.phase === 'over' || (!force && Date.now() - roomAt < 4000 && !NET.host)) return; roomAt = Date.now();
  store.set(ROOM, NET.host ? { v: 1, ts: roomAt, host: true, code: NET.code, name: NET.name, token: NET.token, seats: NET.seats, bots: NET.bots, cfg: lastCfg, S } : { v: 1, ts: roomAt, host: false, code: NET.code, name: NET.name, token: NET.token });
}
const dropRoom = () => store.del(ROOM);
// Whoever is connected plays their own seat; a bot keeps the others warm.
function seatKinds() { if (!NET || !NET.host || !S || !NET.seats) return; NET.seats.forEach((q) => { const p = S.players[q.seat], on = NET.guests.some((g) => g.seat === q.seat); if (p) { p.kind = on ? 'human' : 'bot'; p.away = !on; } }); }
async function backToRoom(r) {
  soft(false); let quit = false;
  openModal(`<div class="cardbox passbox"><div class="med">${Art.ui('phones')}</div><h3>Getting you back in...</h3><p>Room ${esc(r.code)}</p><div class="row"><button class="alt" id="bx">Cancel</button></div></div>`, (m) => { $('#bx', m).onclick = () => { quit = true; closeModal(); }; });
  try {
    if (r.host) await hostAgain(r, () => quit); else await joinRoom(r.code, r.name, r.token, () => quit);
  } catch (e) {
    if (quit) return; NET = null;
    const gone = (e && e.type) === 'peer-unavailable'; if (gone) dropRoom();
    openModal(`<div class="sheet"><h2>${gone ? 'That room is closed' : 'Could not get back in'}</h2><p>${gone ? 'The host has ended the game.' : esc(netErrText(e))}</p><div class="row"><button class="alt" id="bx">Main menu</button>${gone ? '' : '<button class="big" id="by">Try again</button>'}</div></div>`, (m) => { $('#bx', m).onclick = () => { closeModal(); if (redrawHome) redrawHome(); }; if ($('#by', m)) $('#by', m).onclick = () => backToRoom(r); });
  }
}
async function hostAgain(r, quit) {
  const room = await netLib().host(r.code, hostOnConn, { again: true, id: 'h' + myPid() });
  if (quit()) { room.close(); return; }
  NET = { host: true, code: r.code, room, relayOk: !!room.relay, relays: room.relays || 0, name: r.name, token: r.token, me: 0, guests: [], pend: [], bots: r.bots || 0, seats: r.seats || [], started: true };
  room.onChange = () => { if (NET && NET.room === room) NET.relays = room.relays; };
  lastCfg = r.cfg || null; FEED = []; TIPS_SEEN = new Set(); busy = false; S = r.S; seatKinds();
  if (modal.classList.contains('show')) closeModal(); leaveHome(); begin(); toast('You are back. Friends rejoin by themselves.');
}
// ---------------- The uwu bird ----------------
// The Asian koel wakes the whole island before dawn. Here it opens the game, nags whoever keeps the table waiting, and hides a secret.
const koelOn = () => prefs.koel !== false;
let dawnAt = 0;
function koelMorning() {
  if (!G3 || !S || S.turns || S.dawn) return; S.dawn = 1; dawnAt = Date.now(); c3('koel', 'dawn');
  if (!koelOn()) { setTimeout(() => c3('koel', 6), 1700); return; } toast('5.30am. uwu… uwu… uWU!'); clearTimeout(toastT); toastT = setTimeout(() => $('#toast').classList.remove('on'), 2700);
  [[2, 1], [4, 3], [6, 6]].forEach(([l, city], k) => setTimeout(() => { if (S && !document.hidden) { Snd.koel(l); c3('koel', city); } }, 150 + k * 1000)); // the third call wakes everybody
}
// Your turn and nothing happens: after 12 seconds it sings its whole series, 7 calls, each higher and louder, the gaps shorter. Any touch stops it.
const KOEL_SAY = ['uwu', 'uwu', 'uwu?', 'uWU?', 'uWU! Your turn.', 'uWU! Your turn.', 'UWU!! Your turn lah!'];
let koelAt = Date.now(), koelN = 0;
const koelRest = () => { koelAt = Date.now(); if (koelN) { koelN = 0; const el = $('#toast'); if (el && el.dataset.k) { el.classList.remove('on'); delete el.dataset.k; } } };
['pointerdown', 'keydown', 'wheel'].forEach((t) => addEventListener(t, koelRest, { capture: true, passive: true }));
let koelI = 0; // runs only while a 3D game is on
const koelWatch = () => { perfWas = null; clearInterval(koelI); koelI = 0; koelRest(); if (G3) koelI = setInterval(koelLook, 1000); };
function koelLook() {
  if (!S || bodyC.contains('home')) { clearInterval(koelI); koelI = 0; return; }
  perfLook();
  const mine = G3 && S && !busy && S.phase !== 'over' && !document.hidden && !photo && !mgOn && !bodyC.contains('home') && isHuman(actorNow()) && !$('.howto,.rules,.togs,.stand,.tradeSheet,.mgI,.mgR', modal);
  if (!mine) { koelAt = Date.now(); koelN = 0; return; }
  if (koelOn() && !koelN && Date.now() - koelAt >= 12000) koelSing(1);
}
function koelSing(n) {
  koelN = n; Snd.koel(n); c3('koel', n); toast(KOEL_SAY[n - 1]); $('#toast').dataset.k = 1;
  if (n < 7) setTimeout(() => { if (koelN === n) koelSing(n + 1); }, KoelCall.GAPS[n - 1] * 1000);
}
// Tap the bird: one step louder each time. The seventh time everybody has had enough.
let tapN = 0, tapT = 0;
function koelTap() {
  clearTimeout(tapT); tapT = setTimeout(() => { tapN = 0; }, 9000); tapN++; Snd.koel(tapN); c3('koel', tapN); buzz(15 * tapN);
  if (tapN < 7) return; tapN = 0; const n = S && !bodyC.contains('home') ? S.players.length : 4;
  setTimeout(() => {
    c3('koel', 'oi'); for (let k = 0; k < n; k++) { const at = c3('screen', k); if (at && at.on) floatXY(at.x, at.y - 26, 'OI!', '#c4162a'); }
    Snd.slam(); toast('OI! Some people are sleeping!');
    const L = looks(); if (L.got.includes('outfit:koel')) return; L.got.push('outfit:koel'); L.fresh.push('outfit:koel'); saveLooks();
    setTimeout(() => toast('The uwu bird likes you. It is in your Collection.'), 2600); if (redrawHome && bodyC.contains('home')) setTimeout(redrawHome, 2600);
  }, 700);
}
// ---- someone is taking very long ----
const IDLE = 45, IDLE_WARN = 15;
let idleT = 0;
function idleArm() {
  clearInterval(idleT); idleT = 0; if (!NET || !NET.host || !NET.started || !S || S.phase === 'over' || busy) return;
  const k = actorNow(); if (!person(S, k) || NET.auto === k) return;
  NET.idleK = k; NET.idleAt = Date.now(); const all = (NET.slow && NET.slow[k] ? 25 : IDLE);
  idleT = setInterval(() => {
    if (!NET || !NET.host || !S || busy || actorNow() !== k) { clearInterval(idleT); idleT = 0; return; }
    const left = Math.ceil(all - (Date.now() - NET.idleAt) / 1000);
    if (left > IDLE_WARN) return;
    netBcast({ t: 'idle', k, left }); showIdle(k, left);
    if (left > 0) return;
    clearInterval(idleT); idleT = 0; NET.slow = NET.slow || {}; NET.slow[k] = 1; NET.auto = k;
    feed('Taking a break. A bot plays this turn.', k); netBcast({ t: 'idle', k, left: 0 });
    if (isHuman(k) && modal.classList.contains('show')) closeModal();
    next();
  }, 1000);
}
function idlePoke(k) { if (NET && NET.host && NET.idleK === k) { NET.idleAt = Date.now(); if (NET.slow) NET.slow[k] = 0; hideIdle(); } }
function showIdle(k, left) { const el = $('#toast'); if (!el || !S) return; clearTimeout(toastT); el.textContent = left > 0 ? (isHuman(k) ? 'Still there? A bot plays this turn in ' + left : S.players[k].name + ' has ' + left + (left === 1 ? ' second' : ' seconds')) : S.players[k].name + ' is taking a break. A bot plays this turn.'; el.classList.add('on'); toastT = setTimeout(() => el.classList.remove('on'), left > 0 ? 1800 : 3000); }
function hideIdle() { const el = $('#toast'); if (el) el.classList.remove('on'); }
let pokeAt = 0;
addEventListener('pointerdown', () => { if (!NET) return; if (NET.host) { idlePoke(0); return; } if (Date.now() - pokeAt > 3000) { pokeAt = Date.now(); netSend({ t: 'hi' }); hideIdle(); } }, true);
// ---------------- Online play (room codes) ----------------
// One phone hosts and runs the game. Friends join with a 4-letter code and send their taps
// to the host; the host plays every move and sends the result to everyone.
// Phones connect directly (WebRTC) using the free public PeerJS service to find each other.
const ROOM_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const MAX_SEATS = 4;
const CMD_OK = new Set(['stallChoice', 'coeBid', 'roll', 'jailPay', 'jailCard', 'useItem', 'rollTwo', 'rollAgain', 'itemAgain', 'endTurn', 'buy', 'decline', 'pickAng', 'payDebt', 'giveUp', 'answerProposal', 'counterProposal', 'applyTrade', 'propose', 'gamble', 'aucBid', 'chooseRoll', 'useSab', 'spin', 'goBig', 'buyFour']);
function cmdName(fn) {
  for (const k in CMD_X) if (CMD_X[k] === fn) return k;
  for (const k in H) if (H[k] === fn) return k;
  return '';
}
const roomId = (code) => 'huatah-room-' + code.toLowerCase();
const peerNet = {
  load() {
    if (window.Peer) return Promise.resolve();
    return new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'peerjs.min.js'; s.onload = ok; s.onerror = () => no(new Error('load'));
      document.head.appendChild(s);
    });
  },
  wrap(c) { return { send: (m) => { try { c.send(m); } catch (e) { /* closed */ } }, on: (ev, f) => c.on(ev, f), close: () => { try { c.close(); } catch (e) { /* ignore */ } } }; },
  async host(code, onConn) {
    await this.load();
    return new Promise((ok, no) => {
      let open = false;
      const peer = new window.Peer(roomId(code), { debug: 0 });
      peer.on('open', () => { open = true; ok({ close: () => peer.destroy() }); });
      peer.on('connection', (c) => c.on('open', () => onConn(this.wrap(c))));
      peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* ignore */ } });
      peer.on('error', (e) => { if (!open) { peer.destroy(); no(e); } });
    });
  },
  async join(code) {
    await this.load();
    return new Promise((ok, no) => {
      let done = false;
      const peer = new window.Peer({ debug: 0 });
      const fail = (e) => { if (done) return; done = true; clearTimeout(t); peer.destroy(); no(e); };
      let tried = false;
      const t = setTimeout(() => fail(new Error(tried ? 'connect' : 'timeout')), 20000);
      peer.on('open', () => {
        tried = true;
        const c = peer.connect(roomId(code), { reliable: true, serialization: 'json' });
        c.on('open', () => {
          if (done) return; done = true; clearTimeout(t);
          const w = this.wrap(c), cl = w.close;
          w.close = () => { cl(); peer.destroy(); };
          ok(w);
        });
        c.on('error', fail);
      });
      peer.on('error', fail);
    });
  },
};
// Relay: when phones can't link directly (common on 4G), moves go through a free public
// MQTT relay instead. Anyone who knows the room code could read the moves and names.
const RELAY_URL = 'wss://public.cloud.shiftr.io';
const RELAY_URL2 = 'wss://broker.emqx.io:8084/mqtt';
const RELAY_STALE = 120000;
function makeRelayNet(getLib, url) {
  const rid = () => Math.random().toString(36).slice(2, 10);
  const base = (code) => 'huatah/v1/' + code.toLowerCase();
  const parse = (b) => { try { const t = String(b); return t ? JSON.parse(t) : null; } catch (e) { return null; } };
  function conn(sendRaw, onClose) {
    const hs = { data: [], close: [] }; let out = 0, inN = 0, closed = false;
    const c = {
      last: Date.now(),
      send: (m) => { if (!closed) sendRaw({ t: 'd', n: ++out, d: m }); },
      on: (ev, f) => { (hs[ev] = hs[ev] || []).push(f); },
      got(p) { c.last = Date.now(); if (p.t === 'd') { if (p.n <= inN) return; inN = p.n; hs.data.forEach((f) => f(p.d)); } },
      end(quiet) { if (closed) return; closed = true; if (!quiet) onClose(); hs.close.forEach((f) => f()); },
      close: () => c.end(false),
    };
    return c;
  }
  async function client(will) {
    const lib = await getLib();
    return new Promise((ok, no) => {
      const cl = lib.connect(url, { username: 'public', password: 'public', clientId: 'huatah-' + rid(), keepalive: 20, reconnectPeriod: 2000, connectTimeout: 8000, clean: true, will });
      let first = true;
      cl.on('connect', () => { if (first) { first = false; ok(cl); } });
      cl.on('error', (e) => { if (first) { first = false; try { cl.end(true); } catch (x) { /* ignore */ } no(Object.assign(new Error('network'), { type: 'network' })); } });
      setTimeout(() => { if (first) { first = false; try { cl.end(true); } catch (x) { /* ignore */ } no(Object.assign(new Error('network'), { type: 'network' })); } }, 9000);
    });
  }
  const pub = (cl, topic, obj, retain) => { try { cl.publish(topic, obj == null ? '' : JSON.stringify(obj), { qos: 1, retain: !!retain }); } catch (e) { /* offline for a moment */ } };
  return {
    async host(code, onConn, opt) {
      const b = base(code), me = (opt && opt.id) || rid();
      const cl = await client({ topic: b + '/host', payload: '', qos: 1, retain: true });
      // Is someone else already using this code?
      const taken = await new Promise((ok) => {
        let done = false;
        const h = (topic, msg) => { if (topic !== b + '/host' || done) return; const p = parse(msg); if (p && p.id !== me && Date.now() - p.ts < RELAY_STALE) { done = true; ok(true); } };
        cl.on('message', h);
        cl.subscribe(b + '/host', { qos: 1 }, () => setTimeout(() => { if (!done) { done = true; ok(false); } }, 1200));
      });
      if (taken) { cl.end(true); throw Object.assign(new Error('taken'), { type: 'unavailable-id' }); }
      const guests = new Map();
      const announce = () => pub(cl, b + '/host', { id: me, ts: Date.now(), v: APP_VER }, true);
      announce();
      cl.subscribe(b + '/up', { qos: 1 });
      cl.on('message', (topic, msg) => {
        if (topic !== b + '/up') return;
        const p = parse(msg); if (!p || typeof p.g !== 'string') return;
        let g = guests.get(p.g);
        if (p.t === 'h') {
          if (!g) {
            g = conn((m) => pub(cl, b + '/to/' + p.g, m), () => pub(cl, b + '/to/' + p.g, { t: 'x' }));
            guests.set(p.g, g);
            g.on('close', () => guests.delete(p.g));
            onConn(g);
          }
          pub(cl, b + '/to/' + p.g, { t: 'ok' });
          return;
        }
        if (!g) return;
        if (p.t === 'x') { g.end(true); return; }
        g.got(p);
      });
      const tick = setInterval(() => {
        announce();
        guests.forEach((g, id) => { pub(cl, b + '/to/' + id, { t: 'p' }); if (Date.now() - g.last > 30000) g.end(true); });
      }, 5000);
      return { via: 'relay', close: () => { clearInterval(tick); guests.forEach((g) => g.close()); pub(cl, b + '/host', null, true); setTimeout(() => { try { cl.end(); } catch (e) { /* ignore */ } }, 300); } };
    },
    // Step 1: connect and look for the room. Resolves { seen, v, link(), quit() }.
    async probe(code) {
      const b = base(code), me = rid();
      const cl = await client();
      const quit = () => { try { cl.end(true); } catch (e) { /* ignore */ } };
      let c = null, ready = null, hostV = null;
      const okSeen = new Promise((r) => { ready = r; });
      const seen = await new Promise((ok) => {
        cl.on('message', (topic, msg) => {
          const p = parse(msg);
          if (topic === b + '/host') { if (p && Date.now() - p.ts < RELAY_STALE) { hostV = p.v || 'old'; ok(true); } return; }
          if (topic !== b + '/to/' + me || !p) return;
          if (p.t === 'ok') { ready(); if (c) c.last = Date.now(); return; }
          if (!c) return;
          if (p.t === 'x') { c.end(true); quit(); return; }
          c.got(p);
        });
        cl.subscribe([b + '/host', b + '/to/' + me], { qos: 1 });
        setTimeout(() => ok(false), 6000);
      });
      if (!seen) quit();
      return {
        seen, v: hostV, quit,
        // Step 2: say hello and wait for the host to answer.
        async link() {
          c = conn((m) => pub(cl, b + '/up', Object.assign({ g: me }, m)), () => pub(cl, b + '/up', { g: me, t: 'x' }));
          const hello = () => pub(cl, b + '/up', { g: me, t: 'h' });
          hello();
          const again = setInterval(hello, 2000);
          const linked = await Promise.race([okSeen.then(() => true), new Promise((r) => setTimeout(() => r(false), 10000))]);
          clearInterval(again);
          if (!linked) { quit(); throw Object.assign(new Error('connect'), { type: 'connect' }); }
          const tick = setInterval(() => { pub(cl, b + '/up', { g: me, t: 'p' }); if (Date.now() - c.last > 30000) { c.end(true); quit(); } }, 5000);
          c.on('close', () => { clearInterval(tick); setTimeout(quit, 300); });
          c.via = 'relay';
          return c;
        },
      };
    },
    async join(code) {
      const pr = await this.probe(code);
      if (!pr.seen) throw Object.assign(new Error('none'), { type: 'peer-unavailable' });
      return pr.link();
    },
  };
}
let mqttP = null;
const mqttLib = () => window.mqtt ? Promise.resolve(window.mqtt) : (mqttP = mqttP || new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'mqtt.min.js'; s.onload = () => ok(window.mqtt); s.onerror = () => { mqttP = null; no(Object.assign(new Error('load'), { type: 'load' })); };
  document.head.appendChild(s);
}));
// Two independent public relays, so one being down doesn't stop a game.
const relayNet = makeRelayNet(mqttLib, RELAY_URL);
const relayNet2 = makeRelayNet(mqttLib, RELAY_URL2);
const errTag = (e) => (e && (e.type || e.message)) || 'unknown';
const verErr = (v) => Object.assign(new Error('version'), { type: 'version', hostV: v });
// Relay first: it works on any network, like a normal game server. The direct link is the backup.
const bothNet = {
  async host(code, onConn, opt) {
    const again = !!(opt && opt.again), tag = (via) => (c) => { c.via = via; onConn(c); };
    // The second relay joins in the background, so a slow or blocked one never holds up the room.
    let closed = false, late = null;
    const r2p = relayNet2.host(code, tag('relay'), opt);
    const r2q = Promise.race([r2p.then((v) => ({ v }), (e) => ({ e })), new Promise((r) => setTimeout(() => r({ wait: true }), 3000))]);
    const [r1, d, r2] = await Promise.all([
      relayNet.host(code, tag('relay'), opt).then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e })),
      peerNet.host(code, tag('direct')).then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e })),
      r2q,
    ]);
    const all = [r1, d];
    if (r2.v) all.push({ status: 'fulfilled', value: r2.v });
    else if (r2.e) all.push({ status: 'rejected', reason: r2.e });
    const taken = !again && all.some((x) => x.status === 'rejected' && x.reason && x.reason.type === 'unavailable-id');
    const shut = () => { closed = true; all.forEach((x) => { if (x.status === 'fulfilled') x.value.close(); }); if (late) late.close(); };
    if (taken) { shut(); r2p.then((x) => x.close(), () => {}); throw Object.assign(new Error('taken'), { type: 'unavailable-id' }); }
    if (r1.status === 'rejected' && d.status === 'rejected' && !r2.v) {
      r2p.then((x) => x.close(), () => {});
      const e = d.reason || new Error('network'); e.detail = 'host relay ' + errTag(r1.reason) + '/' + (r2.e ? errTag(r2.e) : 'slow') + ', direct ' + errTag(d.reason); throw e;
    }
    const room = { relay: r1.status === 'fulfilled' || !!r2.v, relays: (r1.status === 'fulfilled' ? 1 : 0) + (r2.v ? 1 : 0), direct: d.status === 'fulfilled', close: shut };
    if (r2.wait) r2p.then((x) => { if (closed) x.close(); else { late = x; room.relays++; room.relay = true; if (room.onChange) room.onChange(); } }, () => {});
    return room;
  },
  async join(code) {
    const q = location.search;
    if (/[?&]relay=1/.test(q)) return relayNet.join(code); // test switches
    if (/[?&]relay=2/.test(q)) return relayNet2.join(code);
    if (/[?&]direct=1/.test(q)) return peerNet.join(code);
    // 1. Look for the room on both relays at once and link through the first that has it.
    const probes = [relayNet, relayNet2].map((n) => n.probe(code).catch((e) => ({ seen: false, err: e })));
    const tags = ['-', '-'];
    let rErr = null;
    const winner = await new Promise((done) => {
      let left = probes.length;
      probes.forEach((p, i) => p.then((r) => {
        tags[i] = r.seen ? 'found' : errTag(r.err || { type: 'none' });
        if (r.seen) done({ r, i }); else if (--left === 0) done(null);
      }));
    });
    if (winner) {
      probes.forEach((p, i) => { if (i !== winner.i) p.then((r) => r.quit && r.quit()); });
      if (winner.r.v !== APP_VER) { winner.r.quit(); throw Object.assign(verErr(winner.r.v), { detail: 'host v' + winner.r.v + ', you v' + APP_VER }); }
      try { return await winner.r.link(); } catch (e) { rErr = e; tags[winner.i] = 'found, ' + errTag(e); }
    }
    // 2. Neither relay worked: try the direct link.
    try {
      const c = await peerNet.join(code);
      c.via = 'direct';
      return c;
    } catch (e) {
      const noneAnywhere = !winner && e && e.type === 'peer-unavailable';
      const out = Object.assign(new Error(errTag(e)), { type: noneAnywhere ? 'peer-unavailable' : (rErr || (winner ? null : tags.every((t) => t === 'none') ? null : { type: 'network' }) || e || {}).type || 'connect' });
      out.detail = 'relay ' + tags.join('/') + ', direct ' + errTag(e);
      throw out;
    }
  },
};
const netLib = () => window.__huatNet || bothNet;
const clone = (m) => JSON.parse(JSON.stringify(m));
function netSend(m) { if (NET && !NET.host && NET.c) NET.c.send(clone(m)); }
function netBcast(m) { if (!NET || !NET.host) return; const raw = clone(m); NET.guests.forEach((g) => g.c.send(raw)); }
function actorOf(s) {
  if (!s) return -1;
  if (s.phase === 'auction') return H.aucBidder(s);
  if (s.phase === 'coe') return H.coeBidder(s);
  if (s.phase === 'deal' && s.proposal) return s.proposal.to;
  if (s.phase === 'debt' && s.debt) return s.debt.p;
  return s.turn;
}
const actorNow = () => actorOf(S);
function netLeave() {
  if (!NET) return;
  const n = NET; NET = null; clearInterval(idleT); dropRoom();
  try {
    if (n.host) { n.guests.forEach((g) => { g.c.send({ t: 'bye' }); setTimeout(() => g.c.close(), 300); }); if (n.room) setTimeout(() => n.room.close(), 400); }
    else if (n.c) n.c.close();
  } catch (e) { /* ignore */ }
}
const netErrText = (e) => {
  const t = (e && (e.type || e.message)) || '';
  if (t === 'peer-unavailable') return 'No room with that code. Check the code with your friend.';
  if (t === 'load' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return 'Could not reach the online service. Check your internet and try again.';
  if (t === 'browser-incompatible') return 'This browser cannot play online. Try Safari or Chrome.';
  if (t === 'connect') return 'Found the room but could not link the phones, even through the relay. Check both phones have internet, then join again.';
  if (t === 'version') return 'Your phones have different versions of the game. Please refresh: close it on both phones, open it again from the link, then try again.';
  if (t === 'timeout') return 'The room did not answer. Check the code, or ask the host to keep the game open.';
  return 'Could not connect. Try again.';
};
const netErrCode = (e) => { const d = e && e.detail; const t = (e && (e.type || e.message)) || 'unknown'; return 'v' + APP_VER + ' · ' + (d || t); };
function freeToken(used, want) {
  if (want != null && !used.has(want)) return want;
  for (let i = 0; i < Art.TOKENS.length; i++) if (!used.has(i)) return i;
  return 0;
}
function myDefaults() {
  const seats = prefs.seats || DEF, me = seats.find((x) => x.kind === 'human') || seats[0];
  const nm = prefs.netName || ((me.name || '').trim() === 'You' ? '' : (me.name || '').trim());
  return { name: nm, token: prefs.netToken != null ? prefs.netToken : me.token };
}

// Start screen: host or join
function onlineSheet(code, err) {
  checkUpdate();
  const d = myDefaults();
  const st = { name: d.name, token: d.token };
  function draw(note, why) {
    soft(true);
    openModal(`<div class="sheet online"><h2>Play online</h2><p>Each person plays on their own phone. One person hosts and shares the room code.</p>
      <div class="me"><button class="chr" id="chr" aria-label="Change your character">${Art.token(st.token)}<i class="ed">${Art.ui('swap')}</i></button><input id="onm" maxlength="14" placeholder="Your name" value="${esc(st.name)}" aria-label="Your name"></div>
      <button class="big" id="hostB">Host a room</button>
      <div class="or">or join a friend's room</div>
      <div class="joinRow"><input id="code" maxlength="4" placeholder="CODE" autocapitalize="characters" autocomplete="off" value="${esc(code || '')}" aria-label="Room code"><button class="big go" id="joinB">Join</button></div>
      <p class="err" id="err" aria-live="polite">${esc(note || '')}</p>${why ? `<p class="errcode"><small>${esc(why)}</small></p>` : ''}
      <div class="row"><button class="alt" id="x">Back</button></div></div>`, (m) => {
      const nameNow = () => ($('#onm', m).value || '').trim().slice(0, 14);
      $('#onm', m).oninput = () => { st.name = $('#onm', m).value; };
      $('#chr', m).onclick = () => { const seats = [{ name: nameNow() || 'You', kind: 'human', token: st.token }]; st.name = nameNow(); charSheet(seats, 0, () => { st.token = seats[0].token; draw(); }); };
      $('#x', m).onclick = () => { closeModal(); };
      const save = () => { prefs.netName = nameNow(); prefs.netToken = st.token; store.set(PREFS, prefs); };
      $('#hostB', m).onclick = async () => {
        const name = nameNow(); if (!name) { $('#err', m).textContent = 'Type your name first.'; $('#onm', m).focus(); return; }
        save(); Snd.click(); $('#err', m).textContent = 'Opening a room...'; $('#hostB', m).disabled = true;
        try { await hostRoom(name, st.token); } catch (e) { NET = null; draw(netErrText(e), netErrCode(e)); }
      };
      const join = async () => {
        const name = nameNow(), c = ($('#code', m).value || '').trim().toUpperCase();
        if (!name) { $('#err', m).textContent = 'Type your name first.'; $('#onm', m).focus(); return; }
        if (!/^[A-Z]{4}$/.test(c)) { $('#err', m).textContent = 'Room codes have 4 letters.'; $('#code', m).focus(); return; }
        save(); Snd.click(); $('#err', m).textContent = 'Joining room ' + c + '...'; $('#joinB', m).disabled = true;
        try { await joinRoom(c, name, st.token); } catch (e) { NET = null; st.name = name; code = c; draw(netErrText(e), netErrCode(e)); }
      };
      $('#joinB', m).onclick = join;
      $('#code', m).onkeydown = (e) => { if (e.key === 'Enter') join(); };
    });
  }
  draw(err);
}

// ---- Host side ----
async function hostRoom(name, token) {
  let room = null, code = '';
  for (let n = 0; n < 4 && !room; n++) {
    code = Array.from({ length: 4 }, () => ROOM_ABC[Math.floor(Math.random() * ROOM_ABC.length)]).join('');
    try { room = await netLib().host(code, hostOnConn); } catch (e) { if (!e || e.type !== 'unavailable-id') throw e; }
  }
  if (!room) throw new Error('busy');
  NET = { host: true, code, room, relayOk: !!(room && room.relay), relays: (room && room.relays) || 0, name, token, me: 0, guests: [], pend: [], bots: 0, started: false };
  if (room) room.onChange = () => { if (NET && NET.room === room) { NET.relays = room.relays; NET.relayOk = true; if (!NET.started) drawLobby(); } };
  track('online-host', 'Hosted a room');
  drawLobby();
}
function hostOnConn(c) {
  c.on('data', (m) => hostMsg(c, m));
  c.on('close', () => hostLost(c));
}
function lobbyPeople() { return [{ name: NET.name, token: NET.token, outfit: looks().eq.outfit, host: true }].concat(NET.guests.map((g) => ({ name: g.name, token: g.token, outfit: g.outfit, via: g.c && g.c.via }))); }
const viaText = (v) => v === 'relay' ? 'linked through relay' : v === 'direct' ? 'linked directly' : '';
function lobbyBcast() { if (!NET) return; const people = lobbyPeople(); NET.guests.forEach((g) => g.c.send({ t: 'lobby', v: APP_VER, code: NET.code, people, bots: NET.bots })); }
const OUTFIT_OK = (o) => (SHELF.outfit.some((x) => x.id === o) ? o : 'none');
function hostMsg(c, m) {
  if (!NET || !NET.host || !m || typeof m !== 'object') return;
  if (m.t === 'hello') {
    if (NET.guests.some((g) => g.c === c)) return;
    if (m.v !== APP_VER) { c.send({ t: 'full', why: 'Please refresh first: your friend has ' + (cmpVer(m.v || '0', APP_VER) < 0 ? 'a newer' : 'an older') + ' version of Huat Ah! Close the game, open it again from the link, then join again.' }); setTimeout(() => c.close(), 500); return; }
    const pid = String(m.pid || '').slice(0, 24), same = pid && NET.guests.find((g) => g.pid === pid);
    if (NET.started && pid && (NET.seats || []).some((q) => q.pid === pid)) { NET.pend.push({ back: pid, c }); netDrain(); return; }
    if (same && !NET.started) { same.c = c; lobbyBcast(); drawLobby(); return; } // the same phone, reloaded
    if (NET.started) { c.send({ t: 'full', why: 'That game has already started. Ask the host to start a new room.' }); setTimeout(() => c.close(), 500); return; }
    if (NET.guests.length + 1 >= MAX_SEATS) { c.send({ t: 'full', why: 'That room is full. 4 players is the most.' }); setTimeout(() => c.close(), 500); return; }
    const name = String(m.name || '').trim().slice(0, 14) || 'Player ' + (NET.guests.length + 2);
    const used = new Set(lobbyPeople().map((p) => p.token));
    NET.guests.push({ c, pid, name, outfit: OUTFIT_OK(m.outfit), token: freeToken(used, Number.isInteger(m.token) ? m.token : null), seat: null });
    NET.bots = Math.min(NET.bots, MAX_SEATS - 1 - NET.guests.length);
    Snd.coin(); lobbyBcast(); drawLobby();
    return;
  }
  const g = NET.guests.find((x) => x.c === c);
  if (!g || g.seat == null || !S) return;
  idlePoke(g.seat); if (m.t === 'hi') return; if (m.t === 'score') { miniScore(g.seat, m); return; }
  NET.pend.push({ g, m });
  netDrain();
}
function netDrain() {
  if (!NET || !NET.host || busy || !NET.pend.length) return;
  const { g, m, back, c } = NET.pend.shift();
  if (back) seatBack(back, c); else hostRun(g, m);
  if (!busy && NET && NET.pend.length) setTimeout(netDrain, 0);
}
// The same phone is back: same seat, and the game exactly as it stands.
function seatBack(pid, c) {
  const q = NET.seats.find((x) => x.pid === pid), k = q.seat, p = S && S.players[k]; if (!p) return;
  const old = NET.guests.find((g) => g.seat === k); NET.guests = NET.guests.filter((g) => g !== old); if (old && old.c !== c) { try { old.c.close(); } catch (e) { /* already gone */ } }
  NET.guests.push({ c, pid, name: q.name, token: q.token, outfit: q.outfit, seat: k }); if (NET.auto === k) NET.auto = null; if (NET.slow) NET.slow[k] = 0;
  if (mgLive && mgLive.away) mgLive.away[k] = 1; // back in the middle of a mini game: a bot finishes that one
  seatKinds(); c.send(clone({ t: 'start', S, me: k, back: true }));
  NET.guests.forEach((g) => { if (g.c !== c) g.c.send(clone({ t: 'st', S })); });
  feed('is back in the game', k); toast(p.name + ' is back.'); keepRoom(true); renderAll(); if (!busy) next();
}
function hostRun(g, m) {
  const k = g.seat;
  if (!S || S.phase === 'over' || actorNow() !== k || S.players[k].out || S.players[k].kind === 'bot') { g.c.send(clone({ t: 'st', S })); return; }
  if (m.t === 'cmd') {
    const fn = CMD_OK.has(m.c) ? (CMD_X[m.c] || H[m.c]) : null;
    if (!fn) { g.c.send(clone({ t: 'st', S })); return; }
    clearTimeout(botTimer);
    act(fn, ...(Array.isArray(m.a) ? m.a.slice(0, 3) : []));
  } else if (m.t === 'mg') {
    const a = String(m.a || ''), i = +a.slice(1);
    const fn = { b: H.build, s: H.sell, m: H.mortgage, u: H.unmortgage }[a[0]];
    if (a[0] === 'g') { if (S.turn === k) H.buildSet(S, a.slice(1)); } else if (fn && i >= 0 && i < H.N) fn(S, i, k);
    netBcast({ t: 'st', S }); sync(); renderCells(); renderPlayers();
  } else if (m.t === 'auto') {
    if (S.phase === 'debt' && S.debt && S.debt.p === k) H.autoRaise(S, k, S.debt.amt, []);
    netBcast({ t: 'st', S }); sync(); renderAll();
  } else g.c.send(clone({ t: 'st', S }));
}
function hostLost(c) {
  if (!NET || !NET.host) return;
  const g = NET.guests.find((x) => x.c === c); if (!g) return;
  NET.guests = NET.guests.filter((x) => x !== g);
  NET.pend = NET.pend.filter((x) => x.g !== g);
  if (!NET.started || !S) { lobbyBcast(); drawLobby(); return; }
  const k = g.seat;
  if (k != null && S.players[k] && !S.players[k].out && S.phase !== 'over') {
    seatKinds();
    feed('dropped out. A bot plays until they are back.', k); toast(S.players[k].name + ' dropped out. A bot plays until they are back.');
    if (!busy) { netBcast({ t: 'st', S }); renderAll(); next(); }
  }
}
function drawLobby() {
  if (!NET || !NET.host || NET.started) return;
  const people = lobbyPeople(), maxBots = MAX_SEATS - people.length;
  const link = STATS_ON ? location.origin + location.pathname + '?join=' + NET.code : '';
  soft(false);
  openModal(`<div class="sheet online lobby"><h2>Your room is open</h2><p>Friends open Huat Ah!, tap <b>Friends</b>, then <b>Everyone on their own phone</b>, and type this code:</p><p class="errcode"><small>v${APP_VER} · ${NET.relays ? 'online relays ready: ' + NET.relays + ' of 2' : 'relays not reachable, direct link only'}</small></p>
    <div class="roomcode" aria-label="Room code ${NET.code.split('').join(' ')}">${NET.code}</div>
    ${link ? `<div class="row"><button class="alt ib" id="share">${Art.ui('share')}<span>Share invite link</span></button></div>` : ''}
    <div class="list">${people.map((p, k) => `<div class="li" style="border-left-color:${COLORS[k]}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)}</b><small>${p.host ? 'Host (you)' : 'Joined' + (viaText(p.via) ? ', ' + viaText(p.via) : '')}</small></div></div>`).join('')}
    ${people.length < 2 ? '<p class="wait">Waiting for friends to join...</p>' : ''}</div>
    ${maxBots > 0 ? `<div class="botsRow"><span>Add bots</span>${Array.from({ length: maxBots + 1 }, (_, n) => `<button class="${NET.bots === n ? 'on' : ''}" data-b="${n}">${n}</button>`).join('')}</div>` : ''}
    <p><small>Uses the game length and options from the start screen.</small></p>
    <div class="row"><button class="alt" id="leave">Close room</button><button class="big" id="startB" style="flex-grow:2"${people.length < 2 ? ' disabled' : ''}>Start game</button></div></div>`, (m) => {
    m.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { NET.bots = +b.dataset.b; Snd.click(); lobbyBcast(); drawLobby(); });
    const sh = $('#share', m);
    if (sh) sh.onclick = async () => {
      const text = 'Come play Huat Ah! with me. Room code ' + NET.code;
      try { if (navigator.share) await navigator.share({ title: 'Huat Ah!', text, url: link }); else { await navigator.clipboard.writeText(text + ' ' + link); sh.querySelector('span').textContent = 'Link copied'; } } catch (e) { /* cancelled */ }
    };
    $('#startB', m).onclick = () => { if (NET && NET.guests.length) hostStart(); };
    $('#leave', m).onclick = () => { netLeave(); closeModal(); };
  });
}
function hostStart() {
  const people = lobbyPeople();
  const used = new Set(people.map((p) => p.token));
  const botNames = ['Ah Beng', 'Auntie Mei', 'Uncle Lim'];
  const players = people.map((p, k) => ({ name: p.name, kind: 'human', token: p.token, color: COLORS[k] }));
  for (let n = 0; n < NET.bots && players.length < MAX_SEATS; n++) {
    const t = freeToken(used, [3, 1, 2][n]); used.add(t);
    players.push({ name: botNames[n], kind: 'bot', token: t, color: COLORS[players.length] });
  }
  NET.guests.forEach((g, n) => { g.seat = n + 1; });
  NET.seats = NET.guests.map((g) => ({ pid: g.pid, seat: g.seat, name: g.name, token: g.token, outfit: g.outfit })); NET.auto = null; NET.slow = {};
  NET.started = true; NET.me = 0; NET.pend = [];
  const cfg = { players, maxRounds: prefs.len, steady: prefs.steady, botStyle: prefs.style, ballot: prefs.ballot, auctions: prefs.auctions, powers: prefs.powers, chaos: prefs.chaos, luck: prefs.luck !== false, minis: prefs.mini !== false };
  closeModal(); clearTimeout(botTimer);
  lastCfg = cfg; FEED = []; TIPS_SEEN = new Set(); busy = false;
  S = H.newGame(cfg); people.forEach((p, k) => { S.players[k].outfit = OUTFIT_OK(p.outfit); }); S.gid = rndId(); mgSetup(S, cfg.minis);
  track('start-online', 'Online game started');
  NET.guests.forEach((g) => g.c.send(clone({ t: 'start', S, me: g.seat })));
  leaveHome();
  begin();
}

// ---- Guest side ----
async function joinRoom(code, name, token, quit) {
  const c = await netLib().join(code); if (quit && quit()) { c.close(); return; }
  NET = { host: false, code, c, me: -1, name, token, inbox: Promise.resolve(), onState: null, lobby: null };
  c.on('data', (m) => { const n = NET; if (n && n.c === c) n.inbox = n.inbox.then(() => guestMsg(m)).catch(() => { /* keep going */ }); });
  c.on('close', () => { if (NET && NET.c === c) guestLost(); });
  c.send({ t: 'hello', v: APP_VER, name, token, outfit: looks().eq.outfit, pid: myPid() });
  track('online-join', 'Joined a room');
  if (!S) drawGuestLobby();
}
function drawGuestLobby() {
  if (!NET || NET.host || S) return;
  const l = NET.lobby;
  soft(false);
  openModal(`<div class="sheet online lobby"><h2>Joined room ${esc(NET.code)}</h2><p>Waiting for the host to start the game...${viaText(NET.c && NET.c.via) ? ' <small>(' + viaText(NET.c.via) + ')</small>' : ''}</p>
    <div class="list">${l ? l.people.map((p, k) => `<div class="li" style="border-left-color:${COLORS[k]}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)}</b><small>${p.host ? 'Host' : 'Joined'}</small></div></div>`).join('') : '<p class="wait">Connecting...</p>'}</div>
    ${l && l.bots ? `<p><small>Plus ${l.bots} bot${l.bots > 1 ? 's' : ''}.</small></p>` : ''}
    <div class="row"><button class="alt" id="leave">Leave room</button></div></div>`, (m) => {
    $('#leave', m).onclick = () => { netLeave(); closeModal(); };
  });
}
async function guestMsg(m) {
  if (!NET || NET.host || !m || typeof m !== 'object') return;
  if (mgLive && (m.t === 'ev' || m.t === 'mon' || m.t === 'start' || (m.t === 'st' && m.S && !m.S.mini))) { miniAbort(); busy = false; }
  if (m.t === 'mini' && m.S) { S = m.S; sync(); renderAll(); miniGuest(); return; }
  if (m.t === 'st' && mgLive) { S = m.S; renderAll(); return; }
  if (m.t === 'lobby' && m.v !== APP_VER) { dropRoom(); NET.leaving = true; netLeave(); closeModal(); onlineSheet('', netErrText({ type: 'version' })); return; }
  if (m.t === 'lobby') { NET.lobby = m; if (!S) drawGuestLobby(); }
  else if (m.t === 'idle') { if (S) showIdle(m.k, m.left); }
  else if (m.t === 'full') { dropRoom(); const why = m.why; NET.leaving = true; netLeave(); closeModal(); onlineSheet('', why); }
  else if (m.t === 'bye') { dropRoom(); guestLost(true); }
  else if (m.t === 'start' && m.S) {
    clearTimeout(botTimer); NET.me = m.me; NET.onState = null;
    if (modal.classList.contains('show')) closeModal();
    lastCfg = null; FEED = []; TIPS_SEEN = new Set(); busy = false;
    S = m.S; keepRoom(true); 
    leaveHome();
    begin(); if (m.back) toast('Welcome back. Same seat, same money.');
  } else if ((m.t === 'ev' || m.t === 'mon') && S) {
    clearTimeout(botTimer);
    const id = runId; theirs = !isHuman(actorNow()); rushing = false; busy = true; clearTags(); renderActs();
    S = m.S;
    try { if (m.t === 'mon') await montage(m.ev || [], m.was || { turn: 0 }); else await play(m.ev || []); } finally { if (id !== runId || !S) return; stageOff(); busy = false; rushing = false; sync(); renderAll(); placeAll(); next(); }
  } else if (m.t === 'st' && S) {
    if ($('.luck.spinning', modal)) closeModal(); // the host turned the spin down
    const was = busy; S = m.S; busy = false;
    sync(); renderAll(); placeAll();
    const f = NET.onState; NET.onState = null;
    if (f) f(); else if (was) next();
  }
}
function guestLost(closed) {
  if (!NET || NET.host) return;
  const me = NET.me, was = NET; NET = null; if (was.leaving) return;
  miniAbort(); if (S) { delete S.mini; if (S.minis) S.minis.done = S.round; }
  if (!S) { if (modal.classList.contains('show')) closeModal(); dropRoom(); onlineSheet('', 'The host closed the room.'); return; }
  if (S.phase === 'over') return;
  clearTimeout(botTimer); soft(false); let stop = false; const mine = S;
  const alone = () => { stop = true; dropRoom(); S.players.forEach((p, k) => { if (k !== me && p.kind !== 'bot') p.kind = 'bot'; }); busy = false; closeModal(); renderAll(); next(); };
  const leave = () => { stop = true; closeModal(); if (closed) dropRoom(); S = null; busy = false; setup(); };
  openModal(closed
    ? `<div class="sheet"><h2>The host left</h2><p>You can finish this game here, with bots playing for everyone else.</p><div class="row"><button class="alt" id="end">Leave game</button><button class="big" id="keep">Keep playing</button></div></div>`
    : `<div class="cardbox passbox"><div class="med">${Art.ui('phones')}</div><h3>Connection dropped</h3><p id="lostT">Your seat is safe. Getting you back in...</p><div class="row"><button class="alt" id="end">Leave game</button><button class="alt" id="keep">Play on with bots</button></div></div>`, (m) => { $('#keep', m).onclick = alone; $('#end', m).onclick = leave; });
  if (closed) return;
  (async () => {
    for (let n = 0; n < 40 && !stop && S === mine; n++) {
      try { await joinRoom(was.code, was.name, was.token, () => stop || S !== mine); return; } catch (e) { NET = null; }
      if (stop || S !== mine) return; const t = $('#lostT'); if (t && n > 2) t.textContent = 'Still trying. Your seat is safe while the host keeps the game open.';
      await sleep(3000);
    }
  })();
}
// New-version check: GitHub Pages can serve an old copy for a while, and two phones on
// different versions can't play online together. Offer a one-tap update when no game is running.
const cmpVer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
let newVer = null;
function showUpdate() {
  if (!newVer || document.getElementById('upd') || (S && S.phase !== 'over') || NET) return;
  const d = document.createElement('div');
  d.id = 'upd';
  d.setAttribute('role', 'status');
  d.innerHTML = '<span>New version ' + esc(newVer) + ' is ready</span><button class="go">Update</button><button aria-label="Not now">' + Art.ui('close', true) + '</button>';
  const [up, no] = d.querySelectorAll('button');
  up.onclick = () => { track('update-' + newVer); location.replace(location.pathname + '?v=' + encodeURIComponent(newVer)); };
  no.onclick = () => d.remove();
  document.body.appendChild(d);
}
function checkUpdate() {
  if (!/(^|\.)github\.io$/.test(location.hostname) || /[?&]nostats=1/.test(location.search)) return Promise.resolve(null);
  return fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => { if (j && j.v && cmpVer(j.v, APP_VER) > 0) { newVer = j.v; showUpdate(); } return newVer; })
    .catch(() => null);
}
const joinParam = (() => { try { return (new URLSearchParams(location.search).get('join') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); } catch (e) { return ''; } })();

// test hooks
window.__huat = { get S() { return S; }, set S(v) { S = v; }, act, H, next, get G3() { return G3; }, get state3() { return state3; }, load3, flat3, enter3, begin: () => { leaveHome(); begin(); }, banner, tip, menu, standSheet, showSquare, play, prefs, closeModal, onlineSheet, koelTap, sharePicture: (mom) => sharePicture(S.players.map((p, k) => ({ p, k, v: H.netWorth(S, k) })).sort((a, b) => b.v - a.v), [], mom).then((b) => ({ size: b && b.size, fit: sharePicture.fit, url: b && URL.createObjectURL(b) })), SHARE_LINES, sync, renderAll, placeAll, buildBoard, get busy() { return busy; }, get NET() { return NET; }, COLORS };
setup();
if (joinParam) onlineSheet(joinParam);
checkUpdate();
// The home screen is up. Now fetch the city.
(window.requestAnimationFrame || setTimeout)(() => setTimeout(load3, 30));
}
