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
const W = (ms) => sleep(ms / (prefs.speed * (fastNow ? BOT_X : 1)));
// Text people need to read stays up at least `min` real ms, even at 4x.
const Wread = (ms, min) => sleep(Math.max(ms / (prefs.speed * (fastNow ? BOT_X : 1)), min));
const SLOW_EV = new Set(['news', 'rumour', 'wild', 'gamble', 'gambleResult', 'set', 'finalRound', 'card', 'angpick', 'proposal', 'over', 'bankrupt', 'useItem', 'shield', 'auction', 'aucEnd', 'sab', 'sabGet', 'stall', 'choice', 'rentOff', 'fourDraw']);
function routine(e) {
  if (!S || isHuman(S.turn) || SLOW_EV.has(e.t) || e.t === 'move' || (e.t === 'dice' && e.risk)) return false;
  if (e.t === 'rent' || e.t === 'cash' || e.t === 'banner') return !(isHuman(e.to) || isHuman(e.p)) && !(lastRent && (isHuman(lastRent.to) || lastRent.pain > 1));
  return true;
}

// ---------------- Sound ----------------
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
  const coinRing = (at = 0, v = 0.09) => { bell(1975, { at, d: 0.35, v, partials: [[1.5, 0.4], [2.7, 0.15]], rv: 0.6 }); bell(2637, { at: at + 0.07, d: 0.55, v: v * 0.9, partials: [[1.5, 0.3]], rv: 0.7 }); };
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
  addEventListener('resize', size); size();
  function burst(x, y, n = 40, kind = 'coin') {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 7;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 4 + Math.random() * 5, life: 60 + Math.random() * 40, rot: Math.random() * 6, kind, c: kind === 'confetti' ? ['#ffcc33', '#e23b3b', '#4fb3d9', '#9cf07a', '#fff'][i % 5] : null });
    }
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter((p) => p.life-- > 0);
    parts.forEach((p) => {
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.vx *= 0.985; p.rot += 0.2;
      cx.save(); cx.translate(p.x, p.y); cx.globalAlpha = Math.min(1, p.life / 30);
      if (p.kind === 'coin') {
        const w = Math.abs(Math.cos(p.rot)) * p.r + 1;
        cx.fillStyle = '#ffcc33'; cx.strokeStyle = '#a86f00'; cx.lineWidth = 1.5;
        cx.beginPath(); cx.ellipse(0, 0, w, p.r, 0, 0, 7); cx.fill(); cx.stroke();
      } else if (p.kind === 'spark') { cx.fillStyle = p.c; cx.beginPath(); cx.arc(0, 0, Math.max(0.6, p.life / 22), 0, 7); cx.fill(); p.vy -= 0.24; p.vx *= 0.97; }
      else { cx.rotate(p.rot); cx.fillStyle = p.c; cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); }
      cx.restore();
    });
    raf = parts.length ? requestAnimationFrame(tick) : (cx.clearRect(0, 0, innerWidth, innerHeight), 0);
  }
  // fireworks over the city: n rockets, one after another
  function fireworks(n = 5, box = { x: 0, y: 0, w: innerWidth, h: innerHeight }) {
    if (calm()) return;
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
const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
// A short buzz on phones that can. Never needed to follow the game.
const buzz = (p) => { try { if (prefs.sound && navigator.vibrate && !calm()) navigator.vibrate(p); } catch (e) { /* ignore */ } };

// ---------------- Layout ----------------
const board = $('#board');
function coord(i) {
  let r, c;
  if (i <= 13) { r = 0; c = i; } else if (i <= 17) { r = i - 13; c = 13; } else if (i <= 31) { r = 5; c = 13 - (i - 18); } else { r = 5 - (i - 31); c = 0; }
  return L.land ? { r, c } : { r: c, c: 5 - r };
}
const GAP = 2;
const MINI = { 10: 'Senoko', 23: 'Circle', 25: 'Barrage', 7: 'Kopi', 27: 'Kopi', 31: 'Kena ICT', 34: 'Sentosa', 26: 'R. Valley' };
function cellBox(i) { const { r, c } = coord(i); return { x: c * L.cw, y: r * L.ch, w: L.cw, h: L.ch }; }
function fitText(root) {
  root.querySelectorAll('.nm, .pr').forEach((el) => {
    let n = 0;
    while (n < 6 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) { const f = parseFloat(getComputedStyle(el).fontSize) || 10; if (f <= 7) break; el.style.fontSize = (f - 1) + 'px'; n++; }
  });
}
function buildBoard() {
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
    <div id="hudTop"><div id="players"></div><div id="tools"><span id="round"></span><button id="potSign" aria-label="Jackpot and 4D"><i class="pi">${Art.svg(IC_SLOT, '0 0 24 24')}</i><small>Jackpot</small><b></b></button><button id="bSpeed" aria-label="Game speed">${prefs.speed}x</button><button id="bMenu" aria-label="Menu">${Art.svg(MENU_IC, '0 0 24 24')}</button></div></div>
    <div id="ticker"></div><div id="race"></div><div id="spot"></div>
    <div id="hudMain"><div id="dice"></div><div id="center"><div id="msg"><span class="who"></span><span class="tx"></span></div><div id="acts"></div></div></div>
    <div id="feed"></div></div>`;
  h += S ? S.players.map((p, k) => `<div class="tok" id="t${k}" style="--pc:${p.color}">${Art.token(p.token)}</div>`).join('') : '';
  board.innerHTML = h;
  fitText(board);
  board.querySelectorAll('.cell').forEach((el) => el.addEventListener('click', () => { if (!$('#modal').classList.contains('show')) showSquare(+el.dataset.i); }));
  $('#bMenu').onclick = menu;
  $('#bSpeed').onclick = () => { prefs.speed = prefs.speed === 1 ? 2 : prefs.speed === 2 ? 4 : 1; $('#bSpeed').textContent = prefs.speed + 'x'; store.set(PREFS, prefs); Snd.click(); };
  if (S) { renderAll(); S.players.forEach((p, k) => placeTok(k, false)); }
}
const IC_DIE = '<rect x="3" y="3" width="18" height="18" rx="4" fill="#fff" stroke="#5a2a00" stroke-width="1.8"/><circle cx="8" cy="8" r="1.7" fill="#5a2a00"/><circle cx="12" cy="12" r="1.7" fill="#c8102e"/><circle cx="16" cy="16" r="1.7" fill="#5a2a00"/>';
const IC_HOUSE = '<path d="M4 11l8-7 8 7v9H4z" fill="#c8102e"/><rect x="10" y="14" width="4" height="6" fill="#fff"/>';
const IC_SWAP = '<path d="M5 8h12l-3-3M19 16H7l3 3" stroke="#c8102e" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
const IC_SLOT = '<rect x="3" y="5" width="16" height="15" rx="3" fill="#d3122c"/><rect x="5" y="9" width="12" height="7" rx="1" fill="#fff"/><path d="M9 9v7M13 9v7" stroke="#d3122c"/><path d="M21 16V8" stroke="#8a5a00" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="6.5" r="2.2" fill="#ffc21a"/>';
const MENU_IC = '<path d="M4 6h16M4 12h16M4 18h16" stroke="#7a0010" stroke-width="2.6" stroke-linecap="round"/>';
let rsz = 0;
// Turning the phone: iOS sends resize before the new size and safe areas settle, and can leave the page
// scrolled so taps land beside the buttons. Rebuild a few times as it settles, and scroll back to the top.
const relayout = () => { clearTimeout(rsz); rsz = setTimeout(() => { try { scrollTo(0, 0); document.body.scrollTop = 0; } catch (e) { /* ignore */ } if (S) buildBoard(); }, 120); };
addEventListener('resize', relayout);
addEventListener('orientationchange', () => [200, 500, 1000].forEach((t) => setTimeout(relayout, t)));
if (window.visualViewport) visualViewport.addEventListener('resize', relayout);

function placeTok(k, hop = true) {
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
function placeAll() { S.players.forEach((p, k) => placeTok(k, false)); }
function stampAt(i, text, color) {
  const b = cellBox(i), s = document.createElement('div');
  s.className = 'stamp'; s.textContent = text;
  if (color) { s.style.color = color; s.style.borderColor = color; }
  s.style.left = b.x + b.w * 0.05 + 'px'; s.style.top = b.y + b.h * 0.3 + 'px';
  board.appendChild(s); setTimeout(() => s.remove(), 1300);
}
function floatAt(i, text, color) {
  const c = $('#c' + i); if (!c) return;
  const r = c.getBoundingClientRect(), f = document.createElement('div');
  f.className = 'float'; f.textContent = text; f.style.color = color;
  f.style.left = r.left + r.width / 2 - 28 + 'px'; f.style.top = r.top + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1400);
}

// ---------------- Rendering ----------------
function renderCells() {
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
// The sky follows the game: day, golden hour past the halfway mark, night for the double-rent rounds.
const CITY = { sig: '', lvl: {}, hold: false, towers: {} };
const PROPS = H.SQ.filter((q) => q.type === 'prop').map((q) => q.i);
function skyNow(s = S) {
  if (!s.maxRounds) return 'day';
  if (H.finalRound(s) || s.round > s.maxRounds) return 'night';
  return s.round > s.maxRounds * 0.55 ? 'gold' : 'day';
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
function lightsOff() {
  board.classList.remove('danger', 'huge', 'rolling');
  board.querySelectorAll('.cell.deadly').forEach((c) => c.classList.remove('deadly', 'past'));
}
function lightsOn(risk, rolling) {
  lightsOff();
  board.classList.add('danger'); board.classList.toggle('huge', risk.pain > 1); board.classList.toggle('rolling', !!rolling);
  risk.at.forEach((x) => { const c = $('#c' + x.i); if (c) c.classList.add('deadly'); });
}
const chanceText = (risk) => Math.max(1, Math.round(risk.chance / 36 * 100)) + '%';
const dangerNow = () => {
  if (!S || busy || !isHuman(S.turn) || !(S.phase === 'roll' || (S.phase === 'end' && S.again))) return null;
  return H.dangers(S, S.turn);
};
// Camera: lean in on a square. camera(-1) goes back to the whole board.
function camera(i, z = 1.14) {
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
  lightsOn(r, true);
  msg((me ? '' : S.players[e.p].name + ': ') + chanceText(r) + ' chance to pay ' + (n > 1 ? 'up to ' : '') + fmt(r.max) + '!');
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
    face(p, '😮‍💨'); feed('Heng ah! Missed ' + fmt(m.amt) + ' at ' + place + ' by ' + steps, p);
    lightsOff(); await W(1350);
  } else if (isHuman(m.to) && close) {
    banner('SO CLOSE!', S.players[p].name + ' missed your ' + place + ' by ' + steps, 'close');
    face(p, '😮‍💨'); face(m.to, '😩'); botSay(p, 'heng', true); feed('Missed ' + place + ' (' + fmt(m.amt) + ') by ' + steps, p);
    lightsOff(); await W(1250);
  } else {
    lightsOff(); face(p, '😮‍💨');
    if (close) { floatAt(m.i, 'Heng ah!', '#1f7a45'); botSay(p, 'heng'); feed('Heng ah! Missed ' + fmt(m.amt) + ' at ' + place + ' by ' + steps, p); }
    await W(350);
  }
  stageOff();
}
// Before a person rolls: mark the squares 2 to 12 steps ahead, or the full danger lights when a big rent is in reach.
function renderDanger() {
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
  const el = $('#feed'); if (!el || !S) return;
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
const ITEM_ICON = { shortcut: '⚡', shield: '🛡️', taxman: '🧾' };
function ranks() {
  const alive = S.players.filter((p) => !p.out).map((p) => ({ k: p.id, v: H.netWorth(S, p.id) })).sort((a, b) => b.v - a.v);
  const r = {}; alive.forEach((x, n) => { r[x.k] = n; }); return r;
}
function renderPlayers() {
  const el = $('#players'); if (!el) return;
  const final = H.finalRound(S);
  const round = $('#round');
  round.textContent = H.lastRound(S) ? 'Final · ' + H.HUAT_MULT + '× rent' : 'Round ' + (S.maxRounds ? Math.min(S.round, S.maxRounds) + '/' + S.maxRounds : S.round) + (final ? ' · ' + H.HUAT_MULT + '×' : '');
  round.classList.toggle('final', final);
  const rk = ranks(), ORD = ['1st', '2nd', '3rd', '4th'];
  el.innerHTML = S.players.map((p, k) => {
    const cash = disp.cash[k] ?? p.cash, worth = H.netWorth(S, k) - p.cash + cash;
    // Small icons after the name keep the card the same size whatever is going on. Tap a card for the words.
    const tags = p.out ? '' : (p.jail ? '<span class="ic" title="In Tekong">🪖</span>' : '')
      + (p.rentOff >= S.round ? '<span class="ic" title="No rent this round">🚫</span>' : '') + (p.stall ? '<span class="ic" title="MRT breakdown">🚇</span>' : '')
      + (p.item ? `<span class="ic" title="${ITEM_SHORT[p.item]}">${ITEM_ICON[p.item]}</span>` : '')
;
    const sab = p.out || !(p.sabs && p.sabs.length) ? '' : `<span class="ic sab" title="Sabotage cards">✋${p.sabs.length}</span>`;
    const w1 = worth >= 10000 ? '$' + (worth / 1000).toFixed(1) + 'M' : fmt(worth);
    return `<div class="pl${k === S.turn && S.phase !== 'over' ? ' on' : ''}${k === spotK ? ' pick' : ''}${p.out ? ' out' : ''}" id="pl${k}" style="--pc:${p.color}"><div class="tk">${Art.token(p.token)}${p.out ? '' : `<span class="rk r${rk[k]}">${ORD[rk[k]]}</span>`}</div><div class="plb"><div class="nm"><span class="nmT">${esc(p.name)}</span>${tags}</div>`
      + (p.out ? '<div class="cash">Bankrupt</div>' : `<div class="cash${cash < 500 ? ' low' : ''}">${fmt(cash)}<small> cash</small></div><div class="worth"><span class="wv">Worth ${w1}</span>${sab}</div>`)
      + '</div></div>';
  }).join('');
  const who = $('#msg .who');
  if (who && S.players[S.turn]) who.innerHTML = Art.token(S.players[S.turn].token);
  renderRace();
}
let spotK = -1, spotT = 0;
function spotlight(k) {
  clearTimeout(spotT);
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
document.addEventListener('click', (ev) => { const pl = ev.target.closest && ev.target.closest('.pl'); if (pl && S) { spotlight(+pl.id.slice(2)); } });
// The spin class used to stay on, so every later redraw of the dice restarted the spin and the
// dice seemed to roll again. Now a redraw with the same faces leaves them alone, and the class
// comes off once the spin is done.
let diceKey = '', diceT = 0;
function setDice(d, anim) {
  const el = $('#dice'); if (!el) return;
  const key = d && d[0] ? d[0] + '-' + d[1] : '';
  if (!anim && key === diceKey && el.childElementCount === (key ? 2 : 0)) return;
  if (!anim) el.classList.remove('roll');
  el.innerHTML = key ? Art.die(d[0]) + Art.die(d[1]) : '';
  diceKey = key;
  if (anim) { clearTimeout(diceT); el.classList.remove('roll'); void el.offsetWidth; el.classList.add('roll'); diceT = setTimeout(() => el.classList.remove('roll'), 750); }
}
function msg(t) { const m = $('#msg .tx'); if (m) m.textContent = t; }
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
const dangerMsg = (risk) => (humans() > 1 ? S.players[S.turn].name + ', danger' : 'Danger') + ' ahead: ' + chanceText(risk) + ' chance of paying ' + (risk.at.length > 1 ? 'up to ' : '') + fmt(risk.max);
function renderActs() {
  stopAutoEnd();
  const a = $('#acts'); if (!a) return;
  a.innerHTML = '';
  if (!S || busy || S.phase === 'over') return;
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
  if (!isHuman(S.turn)) { msg(isBot(S.turn) ? p.name + ' is thinking...' : 'Waiting for ' + p.name + '...'); return; }
  const b = (label, fn, cls = '', dis = false, key = '', icon = '') => { const x = document.createElement('button'); x.innerHTML = (icon ? Art.svg(icon, '0 0 24 24') : '') + '<span>' + esc(label) + '</span>'; x.className = cls; x.disabled = dis; if (key) x.dataset.k = key; x.onclick = () => { Snd.click(); fn(); }; a.appendChild(x); return x; };
  const extras = () => { b('Property', manage, 'sm', false, 'prop', IC_HOUSE); b('Trade', trade, 'sm', false, 'trade', IC_SWAP); if (S.luck && H.luckOpen(S, S.turn)) { const n = p.jail ? 0 : spinsOf(S.turn); b('Jackpot & 4D', luckSheet, 'sm luckB' + (n ? ' glow' : ''), false, 'luck', IC_SLOT); if (n) $('#acts .luckB').insertAdjacentHTML('beforeend', `<em>${n}</em>`); } };
  const sabBtn = (pl) => { const n = (pl.sabs || []).filter((x) => !H.SABS[x].passive).length; if (n) b('Sabotage (' + n + ')', sabSheet, 'sm sab', false, 'sab'); };
  if (S.phase === 'stall') {
    msg('MRT breakdown! Take a Grab or wait for the train?');
    b('Grab ' + fmt(H.GRAB), () => act(H.stallChoice, true), 'big go', p.cash < H.GRAB, 'grab');
    b('Wait +' + fmt(H.WAIT_PAY), () => act(H.stallChoice, false), 'big', false, 'wait');
    return;
  }
  if (S.phase === 'roll') {
    if (p.jail) {
      msg((humans() > 1 ? p.name + ', you are' : 'You are') + ' in Tekong. Roll doubles to book out.');
      b('Roll doubles', () => act(H.roll), 'big go', false, 'roll', IC_DIE);
      b('Pay ' + fmt(H.bailFor(S, S.turn)), () => act(H.jailPay), 'sm', p.cash < H.bailFor(S, S.turn), 'bail');
      if (p.free) b('Use letter', () => act(H.jailCard), 'sm', false, 'letter');
    } else {
      const risk = dangerNow();
      msg(risk ? dangerMsg(risk) : S.again ? 'Doubles! Roll again.' : (humans() > 1 ? p.name + ', tap Roll' : 'Your turn, tap Roll'));
      b(S.again ? 'Roll again' : 'Roll', () => act(H.roll), 'big go' + (risk ? ' hot' : ''), false, 'roll', IC_DIE);
      if (p.item && p.item !== 'shield') b('Use ' + H.ITEMS[p.item].name, () => act(H.useItem), 'sm item', false, 'item');
    }
    sabBtn(p);
    extras();
  } else if (S.phase === 'end') {
    if (S.again) {
      const risk = dangerNow();
      msg(risk ? 'Doubles! ' + dangerMsg(risk) : 'Doubles! Roll again.');
      b('Roll again', () => act(CMD_X.rollAgain), 'big go' + (risk ? ' hot' : ''), false, 'roll', IC_DIE);
      if (!p.jail && p.item && p.item !== 'shield') b('Use ' + H.ITEMS[p.item].name, () => act(CMD_X.itemAgain), 'sm item', false, 'item');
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
    if (!can) b('Property', () => manage(), 'sm', false, 'prop', IC_HOUSE);
  } else if (S.phase === 'choose') {
    msg('Pick one of your two rolls.');
    b('See both rolls', chooseSheet, 'big go', false, 'choose', IC_DIE);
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
  const { x, y } = chipPos(k);
  const f = document.createElement('div');
  f.className = 'float'; f.textContent = text; f.style.color = color;
  f.style.left = x - 30 + 'px'; f.style.top = y - 4 + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1400);
}
function hideBanner() { const b = $('#banner'); if (b) b.className = ''; }
function banner(text, sub, kind, amt) {
  const b = $('#banner');
  b.className = ''; void b.offsetWidth;
  const am = b.querySelector('i'); am.style.display = amt ? '' : 'none';
  if (amt) { am.textContent = fmt(0); countUp(am, amt, 120, 700 / Math.min(prefs.speed, 4)); }
  b.querySelector('b').textContent = text; b.querySelector('span').textContent = sub || '';
  b.querySelector('span').style.display = sub ? '' : 'none';
  const long = (sub || '').length > 28;
  b.style.animationDuration = amt ? '2.2s' : kind === 'heng' || kind === 'close' ? '1.9s' : long ? '3.2s' : '1.6s';
  b.className = 'show ' + (kind || '');
  if (kind === 'huat') { Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); }
  else if (kind === 'heng') { Snd.heng(); FX.burst(innerWidth / 2, innerHeight / 2, 26, 'confetti'); }
  else if (kind === 'good') { Snd.good(); FX.burst(innerWidth / 2, innerHeight / 2, 50, 'confetti'); }
  else Snd.bad();
}
function shake() { const a = $('#stage'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }
function growAt(i) { const c = $('#c' + i); if (!c) return; c.classList.remove('grow'); void c.offsetWidth; c.classList.add('grow'); const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.bottom - 6, 8, 'confetti'); }
function pulse(i) { const c = $('#c' + i); if (!c) return; c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); }
function hl(i) { board.querySelectorAll('.cell.hl').forEach((c) => c.classList.remove('hl')); if (i >= 0) { const c = $('#c' + i); if (c) c.classList.add('hl'); } }

let lastRent = null;
const BIG_LINES = ['Walao eh, I pay you rent until can buy another house already.', 'There goes my retirement. And my children\'s retirement.', 'Can I pay in NTUC vouchers?', 'Better I go and stay in Johor.', 'Aiyo, my CPF crying now.'];
// Big rent gets a moment: lights on the square, the slam, money flying from payer to landlord, both react.
async function bigRent(e) {
  const from = $('#pl' + e.p), to = $('#pl' + e.to), c = $('#c' + e.i);
  const huge = e.pain > 1, me = isHuman(e.p), mine = isHuman(e.to) && !me, names = S.players;
  e.shown = huge || me || mine;
  if (e.shown) {
    if (!STAGE) { STAGE = { risk: { at: [{ i: e.i }], pain: e.pain || 1, hit: true }, p: e.p }; lightsOn(STAGE.risk, true); }
    if (huge) camera(e.i, 1.24);
    Snd.heart(0.55); msg('Uh oh... ' + H.SQ[e.i].name + ' belongs to ' + (names[e.to].name === 'You' ? 'you' : names[e.to].name) + '!');
    await W(huge ? 600 : 350);
  }
  Snd.slam(); shake(); pulse(e.i); if (me || mine) buzz(huge ? [90, 50, 200] : 90);
  if (from && to) {
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (let n = 0; n < (huge ? 14 : 7); n++) setTimeout(() => flyCoin(a.left + a.width / 2, a.top + a.height / 2, b.left + b.width / 2, b.top + b.height / 2), n * 60);
  } else if (c) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 40, 'coin'); }
  Snd.coins();
  if (e.shown) {
    const place = H.SQ[e.i].name;
    if (mine) banner('HUAT AH!', names[e.p].name + ' pays you for ' + place, 'huat', e.amt);
    else banner('WALAO!', me ? 'You pay ' + (names[e.to].name === 'You' ? 'yourself' : names[e.to].name) + ' for ' + place : names[e.p].name + ' pays ' + names[e.to].name, 'bad', e.amt);
  }
  if (!me) botTalk(e.p, BIG_LINES[Math.floor(Math.random() * BIG_LINES.length)]);
  if (!isHuman(e.to)) setTimeout(() => botSay(e.to, 'gotRent', true), 900 / prefs.speed);
  await W(e.shown ? (huge ? 2100 : 1500) : 700);
  stageOff();
}
function flyCoin(x0, y0, x1, y1) {
  const d = document.createElement('div');
  d.className = 'flycoin'; d.style.left = x0 + 'px'; d.style.top = y0 + 'px';
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = `translate(${x1 - x0}px,${y1 - y0}px) scale(.7)`; d.style.opacity = '.2'; });
  setTimeout(() => d.remove(), 900);
}
async function play(ev) {
  lastRent = null;
  for (const e of ev) {
    fastNow = routine(e);
    switch (e.t) {
      case 'dice': if (e.risk) await stageOn(e); else if (H.lastRound(S) && !fastNow) { msg(S.players[e.p].name + ' rolls in the final round...'); Snd.drumroll(0.8); await W(850); } Snd.dice(); setDice(e.d, true); msg(S.players[e.p].name + ' rolled ' + (e.d[0] + e.d[1]) + (e.d[0] === e.d[1] ? ', doubles!' : '')); feed('Rolled ' + (e.d[0] + e.d[1]) + (e.d[0] === e.d[1] ? ' (doubles)' : ''), e.p); await W(isHuman(e.p) ? 650 : 850); break;
      case 'move': {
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
        if (e.reason === 'Lease income') feed('Lease income +' + fmt(e.d), e.p);
        if (Math.abs(e.d) > 0) { floatText(e.p, (e.d > 0 ? '+' : '-') + fmt(Math.abs(e.d)), e.d > 0 ? '#16a34a' : '#c8102e'); e.d > 0 ? (e.d >= 500 ? Snd.coins() : Snd.coin()) : Snd.pay(); }
        renderPlayers(); await W(220); break;
      }
      case 'banner':
        if (e.shake && lastRent && lastRent.shown) break; // the big-rent show already said it
        if (e.shake && lastRent && !isHuman(lastRent.p) && isHuman(lastRent.to)) banner('Huat Ah!', H.say(S.players[lastRent.to].name, 'collect') + ' ' + fmt(lastRent.amt) + ' rent', 'huat');
        else {
          banner(e.text, e.sub, e.kind); if (e.shake) shake(); if (e.kind === 'huat') botSay(S.turn, 'huat');
          if (e.payday && isHuman(S.turn)) tip('payday', e.jackpot ? 'Landing right on Payday pays double. Huat!' : 'You collect ' + fmt(H.PAYDAY) + ' every time you pass Payday. Land right on it for double!');
          if (e.text === 'Kena ICT!' && isHuman(S.turn)) tip('tekong', 'Stuck in Tekong: roll doubles or pay ' + fmt(H.bailFor(S, S.turn)) + ' to get out.');
        }
        await W(1150); break;
      case 'set': {
        const isM = e.g === 'MRT', gname = isM ? 'all 4 MRT lines' : H.GROUPS[e.g].name;
        renderCells();
        const cells = isM ? H.SQ.filter((x) => x.type === 'mrt').map((x) => x.i) : H.GROUP_SQ[e.g];
        cells.forEach((i, n) => setTimeout(() => { pulse(i); const c = $('#c' + i); if (c) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 14, 'coin'); } }, n * 120));
        banner(isM ? 'MRT Tycoon!' : 'Estate Boss!', H.say(S.players[e.p].name, 'own') + ' ' + gname + '. Rent doubled!', 'huat');
        feed((isM ? 'MRT Tycoon: owns ' : 'Estate Boss: owns ') + gname, e.p);
        botSay(e.p, 'boss', true); face(e.p, '🤩');
        if (isHuman(e.p)) tip('set', 'Owning the whole set doubles its rent. Tap Property to build storeys for even more.');
        await W(1500); break;
      }
      case 'news': Snd.news(); feed('News: ' + e.head); tip('news', 'News hits every 3 rounds. The news bar shows what it changed.'); await showNews(e); renderTicker(); renderCells(); renderSpot(); break;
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
        if (isHuman(e.p)) { await W(500); banner('Power-up!', it.name + ': ' + it.text, 'good'); tip('item', 'Power-ups come from Payday. Use Shortcut or Taxman with the button next to Roll. A Rent Shield works by itself.'); await Wread(1300, 2800); }
        else { floatText(e.p, 'Power-up: ' + it.name, '#7a3cc2'); await Wread(400, 1200); }
        renderPlayers();
        break;
      }
      case 'useItem': {
        const who = S.players[e.p].name;
        if (e.item === 'shortcut') { feed('Used Grab Shortcut: +3 steps next roll', e.p); Snd.good(); floatText(e.p, 'Shortcut +3', '#1f9d55'); msg(who + ' grabs a shortcut: +3 steps'); await Wread(700, 1600); }
        else {
          const to = e.to >= 0 ? S.players[e.to].name : 'nobody';
          feed('Taxman Visit: ' + to + ' pays ' + fmt(e.amt), e.p);
          if (isHuman(e.to) && !isHuman(e.p)) { banner('Taxman Visit!', who + ' sent the taxman. You pay ' + fmt(e.amt) + '.', 'bad'); shake(); }
          else banner('Taxman Visit!', to + ' pays ' + who + ' ' + fmt(e.amt), 'huat');
          if (!isHuman(e.p)) botSay(e.p, 'huat');
          await Wread(1400, 2800);
        }
        renderPlayers();
        break;
      }
      case 'shield': {
        stageOff(); face(e.p, '😎');
        feed('Rent Shield blocked ' + fmt(e.amt) + ' rent at ' + H.SQ[e.i].name, e.p);
        pulse(e.i); floatAt(e.i, 'Shielded!', '#2f7de1');
        banner('Rent Shield!', e.part ? 'Covers ' + fmt(e.amt) + ' of the rent. The rest is still due.' : H.say(S.players[e.p].name, 'skip') + ' ' + fmt(e.amt) + ' rent', isHuman(e.p) ? 'good' : 'bad');
        if (!isHuman(e.to) && isHuman(e.p)) botSay(e.to, 'paidRent');
        await Wread(1200, 2400); renderPlayers();
        break;
      }
      case 'finalRound': { // the last stretch: night falls and rent doubles
        const n = e.rounds || 1, last = n > 1 ? 'Last ' + n + ' rounds' : 'Last round';
        feed('Huat Hour! ' + last + ', landing rent is 1.5x.');
        renderCells(); renderPlayers(); // night falls over the city
        Snd.news(); banner('Huat Hour!', last + ': all landing rent is 1.5x', 'huat'); shake();
        { const b = $('#mid').getBoundingClientRect(); FX.fireworks(6, { x: b.left, y: b.top, w: b.width, h: b.height }); }
        await W(2900);
        break;
      }
      case 'newsEnd': renderTicker(); renderCells(); break;
      case 'rumour': Snd.news(); feed('Kopitiam rumour for next round: ' + e.head); renderTicker(); banner('Kopitiam rumour', 'Next round: ' + e.head, 'good'); tip('rumour', 'A rumour comes one round before the news, so you can plan. The news bar shows it.'); await W(2600); break;
      case 'wild': feed(e.head + ' ' + e.text, e.p); await showNews({ head: e.head, text: e.text, good: e.kind !== 'cb', wild: true }); if (e.i != null) { renderCells(); pulse(e.i); } if (e.kind === 'enbloc' || e.kind === 'inherit') { Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); if (e.p != null && !isHuman(e.p)) botSay(e.p, 'huat', true); } renderPlayers(); break;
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
        face(e.p, e.won ? '🤩' : '🤡');
        if (!isHuman(e.p)) botSay(e.p, e.won ? 'huat' : 'paidRent', true);
        await W(1900); break;
      }
      case 'card': Snd.card(); if (isHuman(e.p)) tip('card', 'Ang Bao cards are mostly good luck. Kopi Talk can go either way.'); feed((e.deck === 'ang' ? 'Ang Bao: ' : 'Kopi Talk: ') + e.text, e.p); await showCard(e); break;
      case 'rent': lastRent = e; if (e.pain || (STAGE && STAGE.risk.hit)) await bigRent(e); if (isHuman(e.p)) tip('rent', 'Someone owns this place, so you pay them rent. Buy your own places to collect rent too.'); else if (isHuman(e.to)) tip('collect', 'Ka-ching! Others pay you whenever they land on your places.'); if (!isHuman(e.to)) botSay(e.to, 'gotRent'); else botSay(e.p, 'paidRent'); feed('Paid ' + fmt(e.amt) + ' rent to ' + S.players[e.to].name + ' at ' + H.SQ[e.i].name, e.p); face(e.p, e.amt >= 1500 ? '😭' : '😬'); face(e.to, '🤑'); msg(H.say(S.players[e.p].name, 'pay') + ' ' + fmt(e.amt) + ' rent to ' + S.players[e.to].name); pulse(e.i); floatAt(e.i, 'Rent ' + fmt(e.amt), '#c8102e'); { const c = $('#c' + e.i); if (c && c.classList.contains('boss')) { const r = c.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 26, 'coin'); Snd.coins(); } } if (isHuman(e.p) || isHuman(e.to)) await W(1100); break;
      case 'bought': {
        const q = H.SQ[e.i];
        feed('Bought ' + q.name + ' for ' + fmt(q.price), e.p); Snd.stamp(); renderCells(); pulse(e.i); stampAt(e.i, 'SOLD', S.players[e.p].color); msg(S.players[e.p].name + ' bought ' + q.name + '!'); botSay(e.p, 'buy'); face(e.p, '😎');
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
        if (e.down) { feed('Sold a storey on ' + H.SQ[e.i].name, o); Snd.pay(); renderCells(); pulse(e.i); await W(200); break; }
        feed('Built on ' + H.SQ[e.i].name, o); botSay(o, 'build'); renderCells(); growAt(e.i);
        if (e.lvl === 5) {
          Snd.tower(); floatAt(e.i, 'Tower!', '#b7791f'); feed('Tower at ' + H.SQ[e.i].name + '! Rent ' + fmt(H.landingRent(S, e.i, 7)), o);
          if (!CITY.towers[e.i]) { CITY.towers[e.i] = 1; banner('Tower up!', (S.players[o].name === 'You' ? 'Your ' : S.players[o].name + "'s ") + H.SQ[e.i].name + ' now charges ' + fmt(H.landingRent(S, e.i, 7)), isHuman(o) ? 'huat' : 'bad'); await W(1300); }
        } else { Snd.build(); floatAt(e.i, '+1 storey', '#1f7a45'); }
        await W(260); break;
      }
      case 'mort': renderCells(); break;
      case 'trade': {
        const side = (sqs, cash) => sqs.map((i) => H.SQ[i].short).concat(cash ? [fmt(cash)] : []).join(' + ') || 'nothing';
        const a = S.players[e.o.from].name, z = S.players[e.o.to].name;
        const line = a + ' gave ' + side(e.o.give, e.o.cashGive) + ' to ' + (z === 'You' ? 'you' : z) + ' for ' + side(e.o.get, e.o.cashGet);
        feed(line, e.o.from); renderCells(); [...e.o.give, ...e.o.get].forEach(pulse); msg(line + '.'); Snd.good(); await Wread(1100, 900); break;
      }
      case 'bankrupt': feed('Went bankrupt', e.p); botSay(e.p, 'broke', true); face(e.p, '💀'); S.players.forEach((o, j) => { if (j !== e.p && !o.out) face(j, '🤣'); }); renderPlayers(); placeAll(); renderCells(); break;
      case 'log': msg(e.text); feed(e.text); if (e.noRent != null) { pulse(e.noRent); floatAt(e.noRent, 'No rent', '#2f7de1'); await W(1100); } else await W(500); break;
      case 'auction': feed('Passed on ' + H.SQ[e.i].name + ', so it goes to auction', e.p); Snd.news(); hl(e.i); pulse(e.i); banner('Auction!', H.SQ[e.i].name + ' goes to the highest bidder', 'good'); tip('auction', 'Auction: everyone takes turns to raise the bid or drop out. Highest bid wins the place.'); await W(1100); break;
      case 'bid': aucShow(e); floatText(e.p, 'Bid ' + fmt(e.amt), '#b7791f'); Snd.coin(); feed('Bid ' + fmt(e.amt) + ' for ' + H.SQ[e.i].name, e.p); if (!isHuman(e.p) && Math.random() < 0.3) botSay(e.p, 'buy'); await W(isHuman(e.p) ? 250 : 520); break;
      case 'aucOut': aucShow(e); if (!e.broke) floatText(e.p, 'Out', '#7a6250'); feed((e.broke ? 'Not enough cash to bid' : 'Dropped out of the auction'), e.p); await W(e.broke ? 120 : 360); break;
      case 'aucEnd': {
        aucClose();
        const q = H.SQ[e.i];
        if (e.p < 0) { feed('Nobody bid. ' + q.name + ' stays for sale.'); msg('Nobody bid. ' + q.name + ' stays for sale.'); await W(700); break; }
        feed('Won the auction for ' + q.name + ' at ' + fmt(e.amt), e.p); Snd.stamp(); renderCells(); pulse(e.i); stampAt(e.i, 'SOLD', S.players[e.p].color);
        banner('Sold!', H.say(S.players[e.p].name, 'win') + ' ' + q.name + ' for ' + fmt(e.amt) + (e.amt < e.bid ? ' (Chope Master: 10% off)' : ''), isHuman(e.p) ? 'huat' : 'good');
        face(e.p, '🤑'); if (!isHuman(e.p)) botSay(e.p, 'buy', true);
        await W(1500); break;
      }
      case 'choice': feed('Rolled two options to pick from', e.p); msg(H.say(S.players[e.p].name, 'roll') + ' twice and picks one'); if (!isHuman(e.p)) await botChoiceShow(e); break;
      case 'chosen': if (!isHuman(e.p)) { feed('Picked a ' + (e.d[0] + e.d[1]), e.p); face(e.p, '🧐'); } break;
      case 'stallAsk': feed('MRT breakdown: Grab or wait?', e.p); msg('MRT breakdown! ' + H.say(S.players[e.p].name, 'pick') + ': Grab or wait'); face(e.p, '😩'); Snd.bad(); break;
      case 'stall':
        if (e.grab) { feed('Took a Grab for ' + fmt(H.GRAB), e.p); Snd.pay(); banner('Grab!', e.text, 'good'); face(e.p, '🚕'); }
        else { feed('Waited for the train', e.p); Snd.bad(); banner('Waiting for the train', e.text, isHuman(e.p) ? 'bad' : 'good'); face(e.p, '😤'); }
        await W(1500); renderPlayers(); break;
      case 'tenants': feed('Tenants paid ' + fmt(e.amt), e.p); floatText(e.p, 'Tenants +' + fmt(e.amt), '#1f7a45'); Snd.coin(); if (isHuman(e.p)) tip('tenants', 'Places with storeys pay you a little rent from tenants every Payday, even if nobody lands there.'); await W(500); break;
      case 'coeStart': Snd.news(); feed('COE bidding war! Everyone bids in secret.'); banner('COE bidding war!', 'Everyone bids in secret. Top bid gets ' + fmt(H.COE_BONUS) + ' extra at each of their next ' + e.prize + ' Paydays.', 'huat'); shake(); await W(1700); break;
      case 'coeBid': floatText(e.p, 'Bid sealed', '#7a3cc2'); feed('Sealed a COE bid', e.p); Snd.stamp(); await W(isHuman(e.p) ? 200 : 450); break;
      case 'coeReveal': await coeReveal(e); renderPlayers(); break;
      case 'sabGet': {
        feed('Got a sabotage card: ' + e.name, e.p);
        if (isHuman(e.p)) { await W(300); banner('Sabotage card!', e.name + ': ' + e.text, 'good'); tip('sab', 'Sabotage cards: tap Sabotage on your turn to play one. Mother\'s Slipper blocks one played on you.'); await Wread(1400, 2800); }
        else { floatText(e.p, '+1 sabotage', '#7a3cc2'); face(e.p, '😏'); }
        renderPlayers(); break;
      }
      case 'sab': {
        const who = S.players[e.p].name;
        feed(e.text, e.p); Snd.news();
        if (e.bounce) { banner('Reverse Uno lah!', e.text, isHuman(e.p) ? 'huat' : isHuman(e.to) ? 'bad' : 'good'); FX.burst(innerWidth / 2, innerHeight / 2, 18, 'coin'); face(e.p, '😎'); face(e.to, '😱'); if (!isHuman(e.p)) botSay(e.p, 'huat', true); }
        else if (e.blocked) { banner('Slipper block!', e.text, isHuman(e.to) ? 'good' : 'bad'); face(e.to, '😎'); face(e.p, '😱'); }
        else if (e.to != null && e.to >= 0) { banner(e.name + '!', e.text, isHuman(e.to) && !isHuman(e.p) ? 'bad' : 'huat'); shake(); face(e.p, '😈'); face(e.to, '😡'); if (!isHuman(e.p)) botSay(e.p, 'huat', true); }
        else { banner(e.name + '!', e.text, 'good'); face(e.p, '🥹'); }
        await Wread(1900, 2800); renderPlayers(); break;
      }
      case 'counter': msg(e.text); feed(e.text, e.p); face(e.p, e.add >= e.ask ? '😩' : e.add ? '🤔' : '😤'); if (e.add) Snd.coins(); else Snd.bad(); await W(700); break;
      case 'rentOff': feed(e.text, e.p); pulse(e.i); floatAt(e.i, 'Complained!', '#2f7de1'); face(e.p, '😅'); face(e.to, '😤'); msg(e.text); await W(1100); break;
      case 'debt': msg(H.say(S.players[e.p].name, 'owe') + ' ' + fmt(e.amt) + ' and must raise cash.'); if (isHuman(e.p)) tip('debt', 'Not enough cash? Tap Raise cash to sell storeys or mortgage places.'); break;
      case 'turn': hl(-1); placeAll(); renderSpot(e.p); msg(possessive(S.players[e.p].name) + ' turn'); await W(300); break;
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
  CITY.hold = false;
  if (NET && !NET.host) { netSend({ t: 'cmd', c: cmdName(fn), a: args }); busy = true; renderActs(); return; }
  busy = true; renderActs();
  try {
    const ev = fn(S, ...args) || [];
    if (NET && NET.host) netBcast({ t: 'ev', ev, S });
    await play(ev);
  } finally {
    stageOff(); busy = false; sync(); renderAll(); placeAll(); save(); next();
    if (NET && NET.host) setTimeout(netDrain, 0);
  }
}
function next() {
  clearTimeout(botTimer);
  if (!S) return;
  if (S.phase === 'over') { store.del(SAVE); gameOver(); return; }
  const runsBots = !NET || NET.host;
  if (S.phase === 'deal' && S.proposal) { if (isHuman(S.proposal.to)) proposalSheet(); return; }
  if (S.phase === 'auction') {
    const b = H.aucBidder(S);
    if (isBot(b)) { if (runsBots) botTimer = setTimeout(() => act(H.botStep), 500 / (prefs.speed * BOT_X)); return; }
    if (isHuman(b)) auctionSheet();
    return;
  }
  if (S.phase === 'coe') {
    const b = H.coeBidder(S);
    if (isBot(b)) { if (runsBots) botTimer = setTimeout(() => act(H.botStep), 700 / (prefs.speed * BOT_X)); return; }
    if (isHuman(b)) coeSheet();
    return;
  }
  const k = S.turn;
  if (isBot(k)) { if (runsBots) { const fresh = S.phase === 'roll' && !S.again; botTimer = setTimeout(() => act(H.botStep), (fresh ? 1100 : 650) / (prefs.speed * BOT_X)); } return; }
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
function save() { if (S && S.phase !== 'over' && !NET) store.set(SAVE, S); }

// ---------------- Modals ----------------
const modal = $('#modal');
let modalCancel = null; // runs only when the player closes a sheet themselves (X, Look at the board, tap outside)
// opt.need: the sheet asks for a choice the game waits on. It still closes, the action bar keeps a button to come back,
// and the status line says how. opt.peek: sheet hides so the board shows, any tap brings it back (game over).
let pendingOpt = null;
function modalOpt(o) { pendingOpt = o; } // options for the very next openModal call
function openModal(html, bind, opt) {
  opt = opt || pendingOpt; pendingOpt = null;
  modalCancel = null; hideBanner(); // a banner must never sit on top of buttons
  modal.classList.remove('peek');
  modal.innerHTML = html; modal.classList.add('show');
  const box = modal.firstElementChild;
  if (box && modal.dataset.soft === '1' && !(opt && opt.need)) {
    const x = document.createElement('button'); x.className = 'mX'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '&times;';
    x.onclick = () => { Snd.click(); dismiss(); }; box.prepend(x);
  }
  if (box && opt && (opt.need || opt.peek)) {
    const lk = document.createElement('button'); lk.className = 'lookB'; lk.textContent = 'Look at the board';
    lk.onclick = (e) => { e.stopPropagation(); Snd.click(); if (opt.peek) peek(); else dismiss(); }; box.appendChild(lk);
  }
  if (bind) bind(modal);
  if (opt && opt.need && !modalCancel) modalCancel = () => msg('Still your choice. ' + opt.need + ' when you are ready.');
}
function closeModal() { modal.classList.remove('show', 'peek'); modal.innerHTML = ''; modalCancel = null; }
function dismiss() { const f = modalCancel; closeModal(); if (f) f(); }
function peek() {
  modal.classList.add('peek');
  let pill = $('.peekPill', modal);
  if (!pill) { pill = document.createElement('button'); pill.className = 'peekPill'; pill.textContent = 'Back to results'; pill.onclick = (e) => { e.stopPropagation(); Snd.click(); modal.classList.remove('peek'); pill.remove(); }; modal.appendChild(pill); }
}
modal.addEventListener('click', (e) => {
  if (modal.classList.contains('peek')) { e.stopPropagation(); modal.classList.remove('peek'); const pl = $('.peekPill', modal); if (pl) pl.remove(); return; }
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
  soft(true); modalOpt({ need: 'Tap Pick ang bao' });
  openModal(`<div class="sheet angsheet"><h2>Makan break!</h2><p class="sub">${humans() > 1 ? esc(pl.name) + ', the' : 'The'} hawker uncle hid money in 3 ang baos. Tap one.</p>${angRow(S.pick.prizes)}<p class="angmsg"></p></div>`, (m) => {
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

function deedHTML(i) {
  const q = H.SQ[i], o = S.own[i];
  let head, rows = '', color;
  if (q.type === 'prop') {
    const g = H.GROUPS[q.group]; color = g.color;
    head = `${esc(q.name)}<small>${esc(g.name)} &middot; storey ${fmt(q.houseCost)}</small>`;
    const labels = ['Rent', 'Full set', '1 storey', '2 storeys', '3 storeys', '4 storeys', 'Tower'];
    const curLvl = o >= 0 ? (S.lvl[i] ? S.lvl[i] + 1 : H.groupOwned(S, q.group, o) ? 1 : 0) : -1;
    rows = q.rents.map((_, k) => `<tr class="${k === curLvl ? 'cur' : ''}"><td>${labels[k]}</td><td>${fmt(r10(H.deedRent(S, i, k) * finalFactor()))}</td></tr>`).join('');
  } else if (q.type === 'mrt') {
    color = H.MRT_COLORS[q.line]; head = `${esc(q.name)}<small>MRT line</small>`;
    const n = o >= 0 ? H.SQ.filter((x) => x.type === 'mrt' && S.own[x.i] === o).length : 0;
    rows = [1, 2, 3, 4].map((k) => `<tr class="${k === n ? 'cur' : ''}"><td>Own ${k} line${k > 1 ? 's' : ''}</td><td>${fmt(r10(H.MRT_RENT[k] * finalFactor()))}</td></tr>`).join('');
  } else {
    color = q.kind === 'power' ? '#e0a800' : '#3aa7e0'; head = `${esc(q.name)}<small>Utility</small>`;
    rows = `<tr><td>Own 1</td><td>dice × ${fmt(40 * finalFactor())}</td></tr><tr><td>Own both</td><td>dice × ${fmt(100 * finalFactor())}</td></tr>`;
  }
  if (H.finalRound(S) || S.news?.g?.includes(q.group)) head += '<small>Current rent modifiers included</small>';
  const mortRow = `<tr><td>Mortgage</td><td>${fmt(H.mortValue(i))}</td></tr>`;
  return `<div class="card"><div class="hd" style="background:${color}">${head}</div><table>${rows}${mortRow}</table></div>`;
}
function setSummary(q, buying) {
  if (q.type !== 'prop') return '';
  const k = S.turn, ids = H.GROUP_SQ[q.group];
  const projected = buying ? { ...S, own: S.own.slice() } : S;
  if (buying) projected.own[q.i] = k;
  const missing = ids.filter(i => projected.own[i] !== k);
  const names = missing.map(i => esc(H.SQ[i].short) + (S.own[i] >= 0 ? ' (' + esc(S.players[S.own[i]].name) + ')' : ''));
  const delta = buying ? H.income(projected, k) - H.income(S, k) : H.lease(S, q.i);
  return `<div class="setNote"><b>${buying ? 'After buying' : 'Your set'} · ${ids.length - missing.length}/${ids.length}</b>
    ${names.length ? 'Need ' + names.join(', ') : 'Full set! Base rent doubles.'}
    ${delta ? '<strong>+' + fmt(delta) + '/round' + (buying ? ' for your portfolio' : ' on this lot') + '</strong>' : ''}</div>`;
}
const myBail = () => { const k = S.players.findIndex((p, j) => isHuman(j)); return isHuman(S.turn) ? S.turn : Math.max(0, k); };
function showSquare(i) {
  if (!S) return;
  const q = H.SQ[i];
  if (H.BUYABLE(q)) {
    const o = S.own[i];
    const who = o >= 0 ? `Owned by <b>${esc(S.players[o].name)}</b>${S.mort[i] ? ' (mortgaged)' : ''}` : 'Nobody owns this yet.';
    soft(true);
    openModal(`<div class="sheet"><div class="deed">${deedHTML(i)}<div class="side"><div><div class="pic">${Art.sqIcon(q, H)}</div><p>Price <b>${fmt(q.price)}</b></p><p>${who}</p>${setSummary(q, false)}</div><button class="big" id="x">Close</button></div></div></div>`, (m) => { $('#x', m).onclick = closeModal; });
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
  openModal(`<div class="sheet" style="max-width:360px;text-align:center"><div style="width:80px;height:80px;margin:0 auto">${Art.sqIcon(q, H)}</div><h2>${esc(q.name)}</h2><p>${esc(info)}</p><button class="big" id="x">Close</button></div>`, (m) => { $('#x', m).onclick = closeModal; });
}
function showBuy() {
  if (S.phase !== 'buy' || !isHuman(S.turn)) return;
  const p = S.players[S.turn], i = p.pos, q = H.SQ[i], price = H.priceFor(S, S.turn, i);
  const can = p.cash >= price;
  soft(true);
  openModal(`<div class="sheet"><div class="deed">${deedHTML(i)}<div class="side"><div><div class="pic">${Art.sqIcon(q, H)}</div><h2>${esc(q.name)}</h2><div class="pricebig">${fmt(price)}${price < q.price ? ` <small class="was">${fmt(q.price)}</small>` : ''}</div><p>${can ? fmt(p.cash - price) + ' cash left after buying' : 'Short by ' + fmt(price - p.cash) + '. Mortgage or sell first.'}</p>${setSummary(q, true)}${S.auctions ? '<p><small>If you pass, everyone bids for it in an auction, you included.</small></p>' : ''}</div><div class="row"><button class="big" id="yes"${can ? '' : ' disabled'}>Buy ${fmt(price)}</button><button class="alt" id="no">${S.auctions ? 'Pass to auction' : 'Pass'}</button>${can ? '' : '<button class="alt" id="mg">My property</button>'}<button class="alt" id="see">See board</button></div></div></div></div>`, (m) => {
    $('#yes', m).onclick = () => { closeModal(); act(H.buy); };
    $('#no', m).onclick = () => { closeModal(); act(H.decline); };
    const mg = $('#mg', m); if (mg) mg.onclick = () => { closeModal(); manage(() => showBuy()); };
    $('#see', m).onclick = () => { closeModal(); hl(i); };
    modalCancel = () => msg('Still your choice. Tap Buy or Pass when you are ready.');
  });
}
function showNews(e) {
  return new Promise((res) => {
    const icon = Art.svg(e.jacket ? Art.ICON.jacket() : Art.ICON.news());
    soft(false);
    openModal(`<div class="cardbox news ${e.wild ? 'wild' : e.good ? 'up' : 'down'}"><div class="brk">${e.wild ? 'Once in a blue moon' : 'Breaking news'}</div>${icon}<h3>${esc(e.head)}</h3><p>${esc(e.text)}</p>${!e.wild && H.NEWS[e.idx] && H.NEWS[e.idx].g ? `<p class="lasts">Lasts ${H.NEWS_ROUNDS} rounds</p>` : ''}<button class="big" id="ok">${e.good ? 'Huat!' : 'Wah lau'}</button></div>`, (m) => {
      let t = 0;
      const done = () => { clearTimeout(t); closeModal(); res(); };
      $('#ok', m).onclick = done;
      if (prefs.speed >= 100) t = setTimeout(done, 4200 / prefs.speed);
    });
  });
}
function renderTicker() {
  const el = $('#ticker'); if (!el || !S) return;
  const n = S.news && H.NEWS[S.news.idx], r = S.rumour != null && H.NEWS[S.rumour];
  el.classList.toggle('on', !!(n || r));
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
  boss: ['Estate Boss reporting for duty.', 'Whole estate mine. Pay rent or sleep at void deck.', 'Call me Landlord-sama.', 'This one generational wealth already.', 'Kneel before your landlord.'],
};
let lastTalk = 0;
function botSay(k, kind, force) {
  if (!S || k == null || !isBot(k) || !TALK[kind]) return;
  const now = Date.now();
  if (!force && (now - lastTalk < 3500 / prefs.speed || Math.random() > 0.65)) return;
  lastTalk = now;
  const pool = TALK[kind], line = pool[Math.floor(Math.random() * pool.length)];
  botTalk(k, line);
}
function botTalk(k, line) {
  if (!S || k == null || !isBot(k)) return;
  lastTalk = Date.now();
  const pl = $('#pl' + k); if (!pl) return;
  pl.querySelectorAll('.bub').forEach((b) => b.remove());
  const b = document.createElement('div');
  b.className = 'bub'; b.textContent = line; pl.appendChild(b); Snd.talk();
  feed('"' + line + '"', k);
  setTimeout(() => b.remove(), 4200 / Math.max(1, prefs.speed / 2));
}
function showCard(e) {
  return new Promise((res) => {
    const human = isHuman(e.p);
    const icon = Art.svg(e.deck === 'ang' ? Art.ICON.ang() : Art.ICON.kopi());
    soft(false);
    openModal(`<div class="cardbox ${e.deck}">${icon}<h3>${e.deck === 'ang' ? 'Ang Bao' : 'Kopi Talk'}</h3><p>${esc(e.text)}</p><button class="big" id="ok">${human ? 'Ok' : 'Ok'}</button></div>`, (m) => {
      let t = 0;
      const done = () => { clearTimeout(t); closeModal(); res(); };
      $('#ok', m).onclick = done;
      t = setTimeout(done, (human ? 6000 : 4200) / prefs.speed);
    });
  });
}

// Property manager. Works for the current human player.
function manage(after) {
  const k = S.turn, p = S.players[k];
  if (!isHuman(k)) return;
  const mine = H.SQ.filter((q) => S.own[q.i] === k);
  const btn = (id, label, ok) => `<button data-a="${id}"${ok ? '' : ' disabled'}>${label}</button>`;
  const rows = mine.map((q) => {
    const i = q.i, col = q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : '#999';
    const lvl = S.lvl[i];
    let heading = '';
    if (q.type === 'prop') {
      const group = H.GROUP_SQ[q.group], owned = group.filter(j => S.own[j] === k);
      if (owned[0] === i) {
        const plan = H.setPlan(S, q.group);
        const missing = group.filter(j => S.own[j] !== k).map(j => esc(H.SQ[j].short) + (S.own[j] >= 0 ? ' (' + esc(S.players[S.own[j]].name) + ')' : ''));
        heading = `<div class="setHead"><div><b>${H.GROUPS[q.group].name} · ${owned.length}/${group.length}</b>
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
    return `${heading}<div class="li lot" style="border-left-color:${col}"><div class="t"><b>${esc(q.name)}${S.mort[i] ? ' (mortgaged)' : ''}</b><small>${sub}${rent ? ' &middot; rent ' + fmt(rent) : ''}${H.lease(S, i) ? ' · +' + fmt(H.lease(S, i)) + '/round' : ''}</small></div>${b}</div>`;
  }).join('');
  const debt = S.phase === 'debt' && S.debt ? `<p><b>You owe ${fmt(S.debt.amt)}.</b> Cash ${fmt(p.cash)}.</p>` : '';
  soft(true);
  openModal(`<div class="sheet"><h2>${esc(possessive(p.name))} property</h2>${debt}<p>Cash <b>${fmt(p.cash)}</b> · Worth <b>${fmt(H.netWorth(S,k))}</b>${S.steady ? ' · Leases <b>+' + fmt(H.income(S,k)) + '/round</b>' : ''}</p><p>Build evenly across a full set. Sell storeys for half price.</p><div class="list">${rows || '<p>No property yet. Go buy something lah!</p>'}</div><div class="row"><button class="big" id="x">${S.phase === 'debt' ? 'Back' : 'Done'}</button></div></div>`, (m) => {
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
      if (a[0] === 'b' || a[0] === 'g') { Snd.build(); CITY.hold = true; ev.filter(e => e.t === 'build').forEach(e => BUILT.set(e.i, e.lvl)); } else Snd.coin();
      sync(); renderCells(); renderPlayers(); save();
      manage(after);
      $('.sheet', m).scrollTop = scroll;
    });
  });
}
function debtSheet() {
  if (S.phase !== 'debt' || !S.debt || !isHuman(S.debt.p)) return;
  const d = S.debt, p = S.players[d.p];
  const to = d.to >= 0 ? S.players[d.to].name : 'the bank';
  soft(true); modalOpt({ need: 'Tap Raise cash' });
  openModal(`<div class="sheet" style="max-width:420px"><h2>Aiyo, not enough cash!</h2><p>You owe <b>${fmt(d.amt)}</b> to ${esc(to)} for ${esc(d.reason)}. You have <b>${fmt(p.cash)}</b>.</p><p>Sell storeys or mortgage property to raise the rest.</p><div class="row"><button class="big" id="pay"${p.cash >= d.amt ? '' : ' disabled'}>Pay ${fmt(d.amt)}</button><button class="alt" id="mg">My property</button><button class="alt" id="auto">Raise it for me</button></div><div class="row"><button class="alt" id="gg" style="color:#555">Declare bankrupt</button></div></div>`, (m) => {
    $('#pay', m).onclick = () => { closeModal(); act(H.payDebt); };
    $('#mg', m).onclick = () => { closeModal(); manage(); };
    $('#auto', m).onclick = () => {
      if (NET && !NET.host) { NET.onState = debtSheet; netSend({ t: 'auto' }); return; }
      H.autoRaise(S, d.p, d.amt, []); if (NET) netBcast({ t: 'st', S }); sync(); renderAll(); save(); debtSheet();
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
  const getsLine = o.give.length ? `<p>You get <b>${names(o.give)}</b>${o.cashGive ? ' and <b>' + fmt(o.cashGive) + '</b>' : ''}.</p>` : `<p>You get <b>${fmt(o.cashGive)}</b> cash.</p>`;
  const lines = ['Bro, I need this one to complete my set. Help lah!', 'Eh, you sell me this, I treat you kopi.', 'Swee deal for you. Confirm plus chop.', 'Sell to me lah, you keep it also no use.'];
  soft(true); modalOpt({ need: 'Tap See the offer' });
  openModal(`<div class="sheet" style="max-width:440px"><div class="row" style="margin:0"><div style="width:44px;height:44px">${Art.token(from.token)}</div><h2 style="margin:0">${esc(from.name)} wants a deal</h2></div><div class="reply">"${esc(o.reply || lines[(S.turns + o.get[0]) % lines.length])}"</div>${humans() > 1 ? '<p>' + esc(me.name) + ', this offer is for you.</p>' : ''}<p>They want <b>${names(o.get)}</b> <small>(list price ${fmt(o.get.reduce((v, i) => v + H.SQ[i].price, 0))})</small>.</p>${getsLine}${dealNotes(o, o.to)}${o.countered ? '' : `<p class="haggleAsk"><b>Want more?</b> Ask ${esc(from.name)} to add cash. You get one try.</p><div class="haggle">${H.COUNTER_ASKS.map((x) => `<button data-x="${x}">Ask ${fmt(x)} more</button>`).join('')}</div>`}<div class="row"><button class="big" id="y">Deal</button><button class="alt" id="n">No thanks</button></div></div>`, (m) => {
    m.querySelectorAll('[data-x]').forEach((b) => b.onclick = () => { closeModal(); act(H.counterProposal, +b.dataset.x); });
    $('#y', m).onclick = () => { closeModal(); act(H.answerProposal, true); };
    $('#n', m).onclick = () => { closeModal(); act(H.answerProposal, false); };
  });
}

// Trade builder (current human proposes)
function trade() {
  const k = S.turn;
  const others = S.players.map((p, j) => j).filter((j) => j !== k && !S.players[j].out);
  if (!others.length) return;
  const st = { to: others[0], give: [], get: [], cashGive: 0, cashGet: 0, reply: '', ask: 0, final: false };
  const tradeable = (p) => H.SQ.filter((q) => S.own[q.i] === p && (q.type !== 'prop' || H.GROUP_SQ[q.group].every((j) => S.lvl[j] === 0)));
  const chip = (q, sel, side) => { const col = q.type === 'prop' ? H.GROUPS[q.group].color : q.type === 'mrt' ? H.MRT_COLORS[q.line] : '#999'; return `<button aria-pressed="${sel}" class="chip${sel ? ' sel' : ''}" data-s="${side}" data-i="${q.i}" style="border-left:6px solid ${col}">${esc(q.short)}${S.mort[q.i] ? ' (m)' : ''}</button>`; };
  function cashControl(side, amount) {
    const label = side === 'g' ? 'give' : 'get';
    return `<div class="cashBox">
      <div class="step"><button data-c="${side}-" data-amount="-100" aria-label="Reduce cash you ${label} by $100k">−</button>
        <b>${fmt(amount)}</b><button data-c="${side}+" data-amount="100" aria-label="Increase cash you ${label} by $100k">+</button></div>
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
  const offerNow = () => ({ from: k, to: st.to, give: st.give.slice(), get: st.get.slice(), cashGive: st.cashGive, cashGet: st.cashGet });
  const halfAsk = () => Math.max(50, Math.round(st.ask / 2 / 50) * 50);
  const deal = (o, why) => { closeModal(); act(H.applyTrade, o); banner('Deal!', S.players[o.to].name + ': "' + why + '"', 'good'); face(o.to, '🤝'); };
  function draw() {
    const P = S.players[st.to], me = S.players[k];
    soft(true);
    openModal(`<div class="sheet tradeSheet"><h2>Trade</h2><div class="tabs">${others.map((j) => `<button data-t="${j}" class="${j === st.to ? 'sel' : ''}">${esc(S.players[j].name)}</button>`).join('')}</div>
      <div class="cols" style="margin-top:10px"><div><b>You give</b><div class="chips">${tradeable(k).map((q) => chip(q, st.give.includes(q.i), 'g')).join('') || '<small>Nothing to trade</small>'}</div>${cashControl('g', st.cashGive)}</div>
      <div><b>You get</b><div class="chips">${tradeable(st.to).map((q) => chip(q, st.get.includes(q.i), 'r')).join('') || '<small>Nothing to trade</small>'}</div>${cashControl('r', st.cashGet)}</div></div>
      ${preview()}
      ${st.reply ? `<div class="reply">${esc(P.name)}: "${esc(st.reply)}"</div>` : ''}
      ${st.ask > 0 ? `<div class="haggle"><button class="go" id="payAsk"${H.tradeValid(S, H.withExtra(offerNow(), st.ask)) ? '' : ' disabled'}>Pay ${fmt(st.ask)} more</button>${st.final ? '' : `<button id="half">Offer ${fmt(halfAsk())} more</button>`}<button class="alt" id="walk">Walk away</button></div>` : ''}
      <p><small>Property with storeys in its set can't be traded. You have ${fmt(me.cash)}, ${esc(P.name)} has ${fmt(P.cash)}.</small></p>
      <div class="row"><button class="big" id="go">Propose</button><button class="alt" id="x">Close</button></div></div>`, (m) => {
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
          if (r.ok) { closeModal(); act(H.applyTrade, o); banner('Deal!', P.name + ': "' + r.why + '"', 'good'); }
          else { st.reply = r.why; st.ask = r.ask > 0 ? r.ask : 0; st.final = false; Snd.bad(); draw(); }
        } else if (NET) {
          closeModal(); act(H.propose, o); banner('Offer sent', 'Waiting for ' + P.name + ' to answer.', 'good');
        } else {
          openModal(`<div class="sheet" style="max-width:420px"><h2>Pass the phone to ${esc(P.name)}</h2><p>${esc(me.name)} offers ${o.give.map((i) => esc(H.SQ[i].name)).concat(o.cashGive ? [fmt(o.cashGive)] : []).join(', ') || 'nothing'} for ${o.get.map((i) => esc(H.SQ[i].name)).concat(o.cashGet ? [fmt(o.cashGet)] : []).join(', ') || 'nothing'}.</p>${dealNotes(o, o.to)}<div class="row"><button class="big" id="y">Accept</button><button class="alt" id="n">Reject</button></div></div>`, (m2) => {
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
  return `<ul class="rules"><li>Everyone starts with ${fmt(H.START_CASH)}, plus ${fmt(H.SEAT_BONUS)} more for each seat after the first, since going first is an edge. With the BTO Ballot on, everyone also gets 2 HDB homes in different estates, paid from that money. Roll two dice and move around the island.</li><li>Land on unowned property to buy it. Others pay you rent when they land on yours. If you pass, it goes to auction: everyone takes turns to raise the bid or drop out, and the top bid wins.</li><li>Every character has a small power, like collecting 10% more rent or buying 5% cheaper. You see it when you pick a character.</li><li>Chaos Mode: news every 2 rounds, wild events three times as often, and everyone starts with a sabotage card and gets one at every Payday.</li><li>Daily challenge: the same starting board for everyone today. Beat your best score.</li><li>Unowned squares show their price. Owned ones show a tag in the owner's colour with the rent you pay there.</li><li>Every 3 rounds a breaking news headline hits, with a kopitiam rumour one round before. It can pay or charge everyone, or double or halve rents for some areas for 3 rounds.</li><li>Kopi Talk sometimes brings a lobang: put money in for a chance at a big payout, or play safe. Your choice.</li><li>Once in a blue moon, something wild happens: an en bloc jackpot, Ah Gong's inheritance, a circuit breaker or a property bubble.</li><li>Jackpot machine: you start with one spin and get another at every Payday. Bet ${H.SPIN_BETS.map(fmt).join(', ')}. Three durians pay ${H.SPIN_PAYS[0].x}x, three ang baos ${H.SPIN_PAYS[1].x}x, three oranges ${H.SPIN_PAYS[2].x}x, and three kopi give your bet back. The sheet shows your chance of a cash win before you spin. The machine is kinder to whoever is last and stingier to whoever leads.</li><li>The jackpot pot starts at ${fmt(H.POT_START)} and must drop before ${fmt(H.POT_CAP)}. Part of every losing bet, plus some GST and ERP, grows it. When it drops, a ${fmt(H.SPIN_BETS[2])} bet takes all of it, ${fmt(H.SPIN_BETS[1])} takes half and ${fmt(H.SPIN_BETS[0])} a quarter. After a win of up to ${fmt(H.BIG_LIMIT)}, go home with it or go big once: an even chance to double it. Huat Hour gives everyone a free spin, and 2 to whoever is last.</li><li>4D pool: buy one ${fmt(H.FOUR_PRICE)} number per draw. One number comes out every ${H.FOUR_EVERY} rounds and once more when the game ends. The closest ticket takes the whole pool. If the bank's own number is closer than everyone's, the pool rolls over to the next draw.</li><li>Danger rolls: when a big rent is within reach of your next roll, the board dims and the deadly squares turn red, with the odds of landing on one.</li><li>Own a whole colour set to double the rent and build storeys (up to 4, then a Tower). Build evenly.</li><li>Pass Payday to collect ${fmt(H.PAYDAY)} and a power-up, if you're not holding one: Grab Shortcut (+3 steps), Rent Shield (skip your next rent) or Taxman Visit (the richest other player pays you up to $1M). The further behind you are, the better your odds of the Taxman.</li><li>Hawker Centre: pick 1 of 3 ang baos.</li><li>Sabotage cards come from Payday, Kopi Talk and Ang Bao. Hold up to 2. Complain to MP stops a player's rent for a round, MRT Breakdown cancels their next roll, Report to IRAS taxes the richest player, Call Your Father pays you $1M, and Mother's Slipper blocks the next sabotage played on you.</li><li>MRT lines pay more the more lines you own. Senoko and Marina Barrage charge by the dice roll.</li><li>Kena ICT sends you to Tekong. Roll doubles, pay ${fmt(H.BAIL)} or use an exemption letter to book out. Three doubles in a row also sends you there.</li><li>Short of cash? Sell storeys or mortgage property. Can't pay at all? Bankrupt, GG.</li><li>Trade anytime on your turn. If a bot names a price, you can pay it, offer less, or walk away. Bots may offer you deals too.</li><li>With a round limit, the last 3 rounds are Huat Hour: night falls and landing rent is 1.5x. The richest player (cash plus property) wins when time is up.</li><li>The GitHub version counts how many games are played, with no names and no cookies.</li></ul>`;
}
const HOWTO = [
  { ic: 'die', h: 'Roll and move', t: 'Tap Roll. Your piece walks around Singapore.' },
  { ic: 'house', h: 'Buy where you land', t: 'Land on an empty place? Buy it if you like. It turns your colour.' },
  { ic: 'coin', h: 'Collect rent', t: 'When others land on your place, they pay you. When you land on theirs, you pay.' },
  { ic: 'crown', h: 'Richest wins', t: 'Your score is cash plus property and buildings. Highest net worth wins.' },
];
const HOWTO_IC = {
  die: IC_DIE,
  house: IC_HOUSE,
  coin: '<circle cx="12" cy="12" r="9" fill="#f6c343" stroke="#a86a00" stroke-width="1.8"/><text x="12" y="16.5" font-size="11" font-weight="800" text-anchor="middle" fill="#7a4a00">$</text>',
  crown: '<path d="M3 18l2-10 5 5 2-8 2 8 5-5 2 10z" fill="#f6c343" stroke="#a86a00" stroke-width="1.6" stroke-linejoin="round"/>',
};
function howToHTML() {
  return `<div class="howto">${HOWTO.map((x, n) => `<div class="hstep"><div class="hn">${n + 1}</div><div class="hic">${Art.svg(HOWTO_IC[x.ic], '0 0 24 24')}</div><div><b>${x.h}</b><p>${x.t}</p></div></div>`).join('')}</div>`;
}
function rulesHTML() {
  const steady = S ? S.steady : prefs.steady && prefs.len;
  return howToHTML() + (steady ? '<p class="setNote"><b>Steady rent is on</b>At the end of each round, including the last, the bank pays 1% of each unmortgaged home’s price, 2% for a full set, 3–6% for 1–4 storeys and 8% for a tower. Payments round to $10k. Landing rent drops 35% from three storeys up. Only landing rent gets news and final bonuses.</p>' : '') + `<details class="more"><summary>All the rules</summary>${fullRulesHTML()}</details>`;
}
function showHowTo(after) {
  soft(true);
  openModal(`<div class="sheet" style="max-width:440px"><h2>How to play</h2>${rulesHTML()}<div class="row"><button class="big" id="x">Let's go!</button></div></div>`, (m) => { const go = () => { prefs.tut = 1; store.set(PREFS, prefs); if (after) after(); }; modalCancel = go; $('#x', m).onclick = () => { closeModal(); go(); }; });
}
// one-line tips the first time something happens in a game
let TIPS_SEEN = new Set();
function tip(key, text) {
  if (!prefs.tips || TIPS_SEEN.has(key) || !S || humans() === 0) return;
  TIPS_SEEN.add(key);
  const el = $('#tip'); if (!el) return;
  el.querySelector('span').textContent = text;
  el.onclick = () => el.classList.remove('show');
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(tip.t); tip.t = setTimeout(() => el.classList.remove('show'), 6500 / Math.min(prefs.speed, 2));
}
function menu() {
  soft(true);
  openModal(`<div class="sheet" style="max-width:420px"><h2>Menu</h2><div class="row"><button class="alt" id="snd">Sound: ${prefs.sound ? 'on' : 'off'}</button><button class="alt" id="spd">Speed: ${prefs.speed}x</button><button class="alt" id="tips">Tips: ${prefs.tips ? 'on' : 'off'}</button></div><div class="row"><button class="alt" id="watch" style="flex:1">Watch opponents' moves: ${prefs.watch === false ? 'off' : 'on'}</button><button class="alt" id="aend" style="flex:1">Auto end turn: ${prefs.autoEnd === false ? 'off' : 'on'}</button></div><p class="hintc" style="margin:2px 0 0">${prefs.watch === false ? "Off: bots' pieces jump straight to where they land." : "On: you see every step a bot's piece takes."}</p><details style="margin-top:10px"><summary><b>How to play</b></summary>${rulesHTML()}</details><div class="row"><button class="alt" id="quit">Main menu</button><button class="big" id="x">Back to game</button></div></div>`, (m) => {
    $('#x', m).onclick = closeModal;
    $('#snd', m).onclick = () => { prefs.sound = !prefs.sound; store.set(PREFS, prefs); menu(); };
    $('#tips', m).onclick = () => { prefs.tips = !prefs.tips; store.set(PREFS, prefs); menu(); };
    $('#watch', m).onclick = () => { prefs.watch = prefs.watch === false; store.set(PREFS, prefs); menu(); };
    $('#aend', m).onclick = () => { prefs.autoEnd = prefs.autoEnd === false; store.set(PREFS, prefs); menu(); };
    $('#spd', m).onclick = () => { prefs.speed = prefs.speed === 1 ? 2 : prefs.speed === 2 ? 4 : 1; store.set(PREFS, prefs); const b = $('#bSpeed'); if (b) b.textContent = prefs.speed + 'x'; menu(); };
    $('#quit', m).onclick = () => {
      openModal(`<div class="sheet" style="max-width:360px"><h2>Leave this game?</h2><p>${NET ? "You will leave the room. A bot takes your seat." : "This game will end and go back to the main menu."}</p><div class="row"><button class="big" id="y">Main menu</button><button class="alt" id="n">Keep playing</button></div></div>`, (m2) => {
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
  return { tag, big, text, who, round: Math.min(m.round || S.round, S.maxRounds || Infinity), kind: m.kind };
}
const GAME_URL = () => (/github\.io$/.test(location.hostname) ? location.origin + location.pathname : 'https://zackontherun.github.io/HuatAh/');
function shareText(rank, roasts, mom) {
  const lines = rank.map((r, n) => (n + 1) + '. ' + r.p.name + ' ' + (r.p.out ? 'bankrupt' : fmt(r.v)) + ' - ' + roasts[r.k][0]);
  return 'Huat Ah! results\n' + lines.join('\n') + (mom ? '\n' + mom.tag + ' ' + mom.big + ': ' + mom.text : '') + '\nPlay: ' + GAME_URL();
}
// Draws the result as a 1080 x 1350 picture: the winner, the moment, the ranking and the city everyone built.
async function sharePicture(rank, roasts, mom) {
  const PW = 1080, PH = 1350, cv = document.createElement('canvas'), c = cv.getContext && cv.getContext('2d');
  if (!c || !cv.toBlob) return null;
  cv.width = PW; cv.height = PH;
  try { await Promise.all(['800 90px "Baloo 2"', '800 34px Nunito', '900 34px Nunito'].map((f) => document.fonts.load(f))); } catch (e) { /* system fonts will do */ }
  const pic = (svg, w, h) => new Promise((ok) => {
    const im = new Image(), fix = svg.replace(/^<svg /, '<svg xmlns="http://www.w3.org/2000/svg" ' + (/ width="/.test(svg.slice(0, 160)) ? '' : `width="${w}" height="${h}" `));
    im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(fix);
  });
  const draw = (im, x, y, w, h) => { if (im) c.drawImage(im, x, y, w, h); };
  const font = (px, fam = "'Baloo 2'", w = 800) => { c.font = `${w} ${px}px ${fam}, system-ui, sans-serif`; };
  const text = (t, x, y, { fill = '#fff', stroke, sw = 0, align = 'left', max } = {}) => { c.textAlign = align; c.lineJoin = 'round'; if (stroke) { c.strokeStyle = stroke; c.lineWidth = sw; c.strokeText(t, x, y, max); } c.fillStyle = fill; c.fillText(t, x, y, max); };
  const box = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const wrap = (t, w) => { const out = []; let line = ''; t.split(' ').forEach((x) => { const n = line ? line + ' ' + x : x; if (c.measureText(n).width > w && line) { out.push(line); line = x; } else line = n; }); out.push(line); return out; };
  const toks = await Promise.all(S.players.map((p) => pic(Art.token(p.token), 200, 200)));
  const cityIm = await pic(Art.city(PW, 330, cityItems(S), 'night'), PW, 330);
  const g = c.createLinearGradient(0, 0, 0, PH);
  g.addColorStop(0, '#171c48'); g.addColorStop(0.5, '#2c2560'); g.addColorStop(0.78, '#5a2f74'); g.addColorStop(0.97, '#e0744f');
  c.fillStyle = g; c.fillRect(0, 0, PW, PH);
  c.fillStyle = '#ffffff'; for (let k = 0; k < 60; k++) { c.globalAlpha = 0.15 + (k % 5) * 0.1; c.fillRect((k * 379) % PW, (k * 211) % 720, 3, 3); } c.globalAlpha = 1;
  draw(cityIm, 0, PH - 386, PW, 330); c.fillStyle = Art.SKIES.night.water; c.fillRect(0, PH - 57, PW, 57);
  font(118); text('Huat Ah!', PW / 2, 130, { fill: '#ffcc33', stroke: '#7a0010', sw: 16, align: 'center' });
  const w = rank[0];
  c.save(); c.beginPath(); c.arc(150, 250, 74, 0, 7); c.fillStyle = '#ffcc33'; c.fill(); c.restore();
  draw(toks[w.k], 82, 182, 136, 136);
  font(68); text(H.say(w.p.name, 'win') + '!', 250, 246, { max: 760 });
  font(38, 'Nunito'); text('Worth ' + fmt(Math.max(0, w.v)) + ' · ' + roasts[w.k][0], 250, 300, { fill: '#ffe7a8', max: 760 });
  let y = 350;
  if (mom) {
    box(54, y, PW - 108, 268, 34); c.fillStyle = '#fffaf0'; c.fill();
    font(28, 'Nunito', 900); text('MOMENT OF THE GAME', 92, y + 48, { fill: '#9a7a45' });
    font(28, 'Nunito', 900); text('ROUND ' + mom.round, PW - 92, y + 48, { fill: '#9a7a45', align: 'right' });
    font(62); text(mom.tag, 92, y + 118, { fill: '#c8102e', max: 520 });
    font(76); text(mom.big, PW - 92, y + 120, { fill: '#2a1a12', align: 'right', max: 420 });
    font(36, 'Nunito'); wrap(mom.text, PW - 184).slice(0, 2).forEach((l, n) => text(l, 92, y + 178 + n * 46, { fill: '#5a4636' }));
    y += 296;
  }
  rank.forEach((x, n) => {
    const rh = 74;
    box(54, y, PW - 108, rh, 22); c.fillStyle = n ? '#ffffff24' : '#ffcc33'; c.fill();
    const ink = n ? '#ffffff' : '#4a2300';
    font(40); text(n + 1 + '', 84, y + 51, { fill: ink }); draw(toks[x.k], 122, y + 9, 56, 56);
    font(38); text(x.p.name, 196, y + 50, { fill: ink, max: 250 });
    font(27, 'Nunito'); text(roasts[x.k][0], 460, y + 47, { fill: n ? '#ffe7a8' : '#7a4300', max: 330 });
    font(40); text(x.p.out ? 'Bankrupt' : fmt(x.v), PW - 86, y + 51, { fill: ink, align: 'right' });
    y += rh + 10;
  });
  font(32, 'Nunito', 900); text('Play free: ' + GAME_URL().replace(/^https?:\/\//, '').replace(/\/$/, ''), PW / 2, PH - 22, { fill: '#ffe7a8', align: 'center' });
  return new Promise((ok) => cv.toBlob((bl) => ok(bl), 'image/png'));
}
// The picture on screen, with Share where the phone can share pictures, and Save everywhere.
async function showPicture(ready, txt, btn) {
  const label = btn.textContent; btn.disabled = true; btn.textContent = 'Drawing...';
  let blob = null; try { blob = await ready(); } catch (e) { blob = null; }
  btn.disabled = false; btn.textContent = label;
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
  return `<div class="tally"><div class="awh">Win tally</div>${rows.map(([n, c]) => `<span class="tl${n === hiName ? ' hi' : ''}">${esc(n)} <b>${c}</b></span>`).join('')}</div>`;
}

function gameOver() {
  if (S && !S.tracked) { S.tracked = true; track('finish-' + (NET && !S.daily ? 'online' : gameKind(S)), 'Game finished'); }
  recordWin();
  $('#tip').classList.remove('show');
  const rank = S.players.map((p, k) => ({ p, k, v: p.out ? -1 : H.netWorth(S, k) })).sort((a, b) => b.v - a.v);
  const w = S.players[S.winner];
  const mom = theMoment(), lead = mom ? 3 : 0; // the Moment of the Game plays first, then the ranking
  const steps = rank.length, gap = 0.9, roll = lead + gap * (steps - 1) + 1.4;
  const roasts = roastAll(rank), unlocked = !!S.simple;
  const revealAt = (n) => (n === 0 ? roll : lead + gap * (steps - 1 - n)).toFixed(2);
  if (!prefs.done) { prefs.done = 1; store.set(PREFS, prefs); }
  soft(false); modalOpt({ peek: true });
  openModal(`<div class="sheet over" style="max-width:440px;text-align:center">${mom ? `<div class="mom m-${mom.kind}"><div class="momH"><span>Moment of the Game</span><span>Round ${mom.round}</span></div><div class="momB"><div class="momW">${mom.who.map((k) => `<i style="--pc:${S.players[k].color}">${Art.token(S.players[k].token)}</i>`).join('')}</div><div><b>${esc(mom.tag)}</b><strong>${esc(mom.big)}</strong></div></div><p>${esc(mom.text)}</p></div>` : ''}<div class="kingtok" style="width:70px;height:70px;margin:0 auto">${Art.token(w.token)}</div><h2 class="ovh"><span class="wait">And the richest one is...</span><span class="won">${esc(H.say(w.name, 'win'))}!</span></h2><div class="list">${rank.map((r, n) => `<div class="li rv" style="border-left-color:${r.p.color};animation-delay:${revealAt(n)}s"><div class="t" style="text-align:left"><b>${n + 1}. ${esc(r.p.name)}</b><small class="roast"><b>${esc(roasts[r.k][0])}.</b> ${esc(roasts[r.k][1])}</small><small>${r.p.out ? 'Bankrupt, GG' : 'Worth <b class="cnt" data-v="' + r.v + '" data-d="' + revealAt(n) + '">$0</b>'}</small>${r.p.out ? '' : `<small class="breakdown">${fmt(r.p.cash)} cash + ${fmt(r.v - r.p.cash)} property${S.steady ? ' · Lease earnings ' + fmt(r.p.leases || 0) : ''}</small>`}</div></div>`).join('')}</div>${dailyResult()}${unlocked ? `<div class="unlock rv" style="animation-delay:${(roll + 1.2).toFixed(2)}s"><b>Unlocked for your next game</b><small>Sabotage cards, the COE bidding war and kopitiam rumours. Now you can play dirty.</small></div>` : ''}<div class="tallywrap rv" style="animation-delay:${(roll + 1.8).toFixed(2)}s">${tallyHTML(S.players.map((p) => p.name), w.name)}</div>${NET && !NET.host ? '<p class="wait">The host can start a rematch.</p><div class="row foot"><button class="big" id="share">Share picture</button><button class="alt" id="set">Leave room</button></div>' : `<div class="row foot"><button class="big" id="again">Rematch</button><button class="alt" id="share">Share picture</button><button class="alt" id="set">${NET ? 'Close room' : 'Main menu'}</button></div>`}</div>`, (m) => {
    m.querySelectorAll('.cnt').forEach((c) => countUp(c, +c.dataset.v, +c.dataset.d * 1000, 900));
    const sh = $('#share', m);
    let made = null; const ready = () => (made = made || sharePicture(rank, roasts, mom));
    if (sh) sh.onclick = () => { Snd.click(); showPicture(ready, shareText(rank, roasts, mom), sh); };
    const ag = $('#again', m);
    if (ag) ag.onclick = () => { closeModal(); track('rematch', 'Rematch'); if (NET && NET.host) { NET.guests.forEach((g) => { g.seat = null; }); hostStart(); } else if (lastCfg && lastCfg.daily) startDaily(lastCfg.players.map((p) => ({ name: p.name, kind: p.kind, token: p.token }))); else startGame(Object.assign({}, lastCfg, { simple: false })); };
    $('#set', m).onclick = () => { closeModal(); if (NET) netLeave(); S = null; setup(); };
    if (mom) { if (mom.kind === 'hit' || mom.kind === 'deal' || mom.kind === 'broke') Snd.slam(); else Snd.heng(); }
    setTimeout(() => { if ($('.sheet.over', m)) Snd.drumroll(roll - lead); }, lead * 1000);
    for (let n = steps - 1; n > 0; n--) setTimeout(() => Snd.reveal(), (lead + gap * (steps - 1 - n)) * 1000);
    setTimeout(() => {
      const box = $('.sheet.over', m); if (!box || !S || S.phase !== 'over') return;
      box.classList.add('done');
      Snd.huat();
      FX.burst(innerWidth * 0.3, innerHeight * 0.4, 50, 'confetti'); FX.burst(innerWidth * 0.7, innerHeight * 0.4, 50, 'confetti');
      if (isHuman(S.winner)) FX.fireworks(7);
      if (!isHuman(S.winner)) botSay(S.winner, 'boss', true);
    }, roll * 1000 + 80);
  });
}

// ---------------- Setup ----------------
// Player colours stay clear of the eight district colours, and of each other for colour-blind players.
const COLORS = ['#1746c7', '#b85cf5', '#23262f', '#066b70'];
const DEF = [
  { name: 'You', kind: 'human', token: 0 },
  { name: 'Ah Beng', kind: 'bot', token: 3 },
  { name: 'Auntie Mei', kind: 'bot', token: 1 },
  { name: 'Uncle Lim', kind: 'bot', token: 5 },
];
let lastCfg = null;
const firstGame = () => !prefs.done && !store.get(WINS);
const SAB_TOKENS = H.POWERS.map((p, i) => (p.key === 'otter' || p.key === 'robo' ? i : -1)).filter((i) => i >= 0); // powers that need sabotage cards
function charSheet(seats, k, done) {
  const who = (seats[k].name || '').trim() || 'Player ' + (k + 1);
  const taken = (i) => seats.findIndex((x, j) => j !== k && x.kind !== 'off' && x.token === i);
  const card = (i) => { const t = Art.TOKENS[i], o = taken(i); return `<button class="cc${i === seats[k].token ? ' on' : ''}" data-c="${i}"${o >= 0 ? ' disabled' : ''}><span class="ct">${Art.token(i)}</span><b>${esc(t.name)}</b><small>${o >= 0 ? 'Taken by ' + esc((seats[o].name || '').trim() || 'Player ' + (o + 1)) : esc(t.line)}</small>${prefs.powers && H.POWERS[i] ? `<em class="pow">${esc(H.POWERS[i].name)}: ${esc(H.POWERS[i].text)}</em>` : ''}</button>`; };
  const grp = (v, label) => `<div class="cg">${label}</div><div class="cgrid">${Art.TOKENS.map((t, i) => t.vibe === v ? card(i) : '').join('')}</div>`;
  soft(true);
  openModal(`<div class="sheet chars"><h2>Pick a character for ${esc(who)}</h2>${grp('cute', 'Cute')}${grp('cool', 'Cool')}<div class="row" style="justify-content:center"><button class="alt" id="cx">Done</button></div></div>`, (m) => {
    m.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
      seats[k].token = +b.dataset.c; Snd.buy ? Snd.buy() : Snd.click();
      m.querySelectorAll('.cc').forEach((x) => x.classList.toggle('on', x === b));
      b.classList.add('pop');
      setTimeout(() => { soft(false); closeModal(); done(); }, 380);
    });
    modalCancel = () => { soft(false); done(); };
    $('#cx', m).onclick = () => { soft(false); closeModal(); done(); };
  });
}
function setup() {
  const el = $('#setup');
  el.style.display = 'flex';
  const seats = (prefs.seats || DEF).map((x) => Object.assign({}, x));
  const saved = store.get(SAVE);
  let view = 'home';
  function startNow() {
    const me = seats.find((x) => x.kind === 'human') || seats[0];
    const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((t) => t !== me.token);
    const used = seats.filter((x) => x.kind === 'bot' && x.token !== me.token).map((x) => x.token);
    // First game: no COE, sabotage or rumours, so there is less to read. They unlock after one finished game.
    const simple = firstGame() && !SAB_TOKENS.includes(me.token);
    const toks = used.concat(pool.filter((t) => !used.includes(t))).filter((t) => !simple || !SAB_TOKENS.includes(t)).slice(0, 3);
    prefs.seats = seats; store.set(PREFS, prefs);
    startGame({
      players: [{ name: (me.name || '').trim() || 'You', kind: 'human', token: me.token, color: COLORS[0] }, { name: 'Ah Beng', kind: 'bot', token: toks[0], color: COLORS[1] }, { name: 'Auntie Mei', kind: 'bot', token: toks[1], color: COLORS[2] }, { name: 'Uncle Lim', kind: 'bot', token: toks[2], color: COLORS[3] }],
      maxRounds: 15, botStyle: 'kiasu', ballot: true, auctions: true, powers: true, chaos: false, luck: true, now: true, simple,
    });
  }
  function drawHome() {
    el.innerHTML = `<div class="wrap home"><div><h1>Huat Ah!</h1><div class="sub">The Singapore property game. BTO to GCB, one dice roll at a time.</div><div class="hero"></div>${saved ? '<button class="big" id="resume" style="width:100%;margin-top:8px">Continue last game</button>' : ''}${tallyHTML() ? `<div class="setally">${tallyHTML()}</div>` : ''}</div>
    <div class="homeb">
      <button class="hb now" id="now"><span class="hi">\u{1F3B2}</span><span><b>Play now</b><small>You vs 3 bots, 15 rounds. Jump straight in.</small></span></button>
      <button class="hb friends" id="friends"><span class="hi">\u{1F465}</span><span><b>Play with friends</b><small>Online with a room code, or pass one phone around.</small></span></button>
      <button class="hb daily" id="daily"><span class="hi">\u{1F3C6}</span><span><b>Daily challenge</b><small>${dailyLine()}</small></span></button>
      <button class="hb custom" id="custom"><span class="hi">\u2699\uFE0F</span><span><b>Custom game</b><small>Pick players, characters, length and house rules.</small></span></button>
      <button class="ghost" id="rules" style="width:100%">How to play</button>
    </div></div>`;
    const hero = $('.hero', el);
    hero.innerHTML = heroSVG();
    $('#now', el).onclick = () => { Snd.click(); track('play-now', 'Play now'); startNow(); };
    $('#friends', el).onclick = () => { Snd.click(); friendsSheet(); };
    $('#daily', el).onclick = () => { prefs.seats = seats; store.set(PREFS, prefs); startDaily(seats); };
    $('#custom', el).onclick = () => { Snd.click(); view = 'custom'; draw(); };
    $('#rules', el).onclick = () => showHowTo();
    const rt = $('#rtally', el);
    if (rt) rt.onclick = () => { if (rt.dataset.sure) { store.del(WINS); Snd.click(); draw(); } else { rt.dataset.sure = '1'; rt.textContent = 'Tap again to reset'; } };
    const r = $('#resume', el);
    if (r) r.onclick = () => { lastCfg = null; S = saved; el.style.display = 'none'; begin(); };
  }
  function friendsSheet() {
    soft(true);
    openModal(`<div class="sheet online"><h2>Play with friends</h2><p>How are you playing?</p>
      <button class="online" id="fOn"><b>Everyone on their own phone</b><small>Host a room and share a 4-letter code.</small></button>
      <button class="online pass" id="fPass"><b>Pass one phone around</b><small>Set up the players, then take turns on this phone.</small></button>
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
  // Home screen picture: tonight's city, with the four players on the riverfront.
  const HERO = [[1, 5, 'hdb', 0], [2, 4, 'hdb', 0], [3, 5, 'hdb', 1], [5, 2, 'condo', 2], [6, 0, 'hdb', 3], [15, 3, 'condo', 3], [16, 4, 'condo', 3], [17, 2, 'gcb', 1], [19, 4, 'hdb', 2], [20, 5, 'gcb', 2]];
  function heroSVG() {
    const items = HERO.map(([slot, lvl, tier, k]) => ({ i: slot, slot, lvl, tier, own: COLORS[k], col: '#ffc21a', from: null }));
    const who = seats.filter((x) => x.kind !== 'off').map((x, k) => `<g transform="translate(${50 + k * 84} 128) scale(1.2)">${Art.TOKENS[x.token].g}</g>`).join('');
    return `<svg viewBox="0 0 400 176" preserveAspectRatio="xMidYMax slice" aria-hidden="true" style="background:linear-gradient(#171a4a,#4b2a6b 60%,#e07a5f)">${Art.city(400, 170, items, 'night').replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}${who}</svg>`;
  }
  function draw() {
    if (view === 'home') return drawHome();
    el.innerHTML = `<div class="wrap"><div><button class="ghost back" id="back">\u2190 Back</button><h1>Custom game</h1></div>
    <div><div style="font:800 18px 'Baloo 2'">Players <small class="hintc">tap a character to change it</small></div>${seats.map((s, k) => `<div class="seat" style="border-left:6px solid ${COLORS[k]}${s.kind === 'off' ? ';opacity:.55' : ''}"><button class="chr" data-k="${k}" aria-label="Change character for ${esc(s.name || 'Player ' + (k + 1))}"><span class="tk">${Art.token(s.token)}</span><small>${esc(Art.TOKENS[s.token].name)}</small><i class="ed">Change</i></button><input data-n="${k}" maxlength="12" value="${esc(s.name)}" aria-label="Name"><select data-s="${k}" aria-label="Who plays"><option value="human"${s.kind === 'human' ? ' selected' : ''}>Person</option><option value="bot"${s.kind === 'bot' ? ' selected' : ''}>Bot</option>${k > 1 ? `<option value="off"${s.kind === 'off' ? ' selected' : ''}>Off</option>` : ''}</select></div>`).join('')}
    <div style="font:800 18px 'Baloo 2';margin-top:6px">How long?</div>
    <div class="lens" role="radiogroup" aria-label="Game length">
      <button class="lenb${prefs.len == 10 ? ' on' : ''}" data-len="10" role="radio" aria-checked="${prefs.len == 10}"><b>Quick</b><small>10 rounds. A short sit-down.</small></button>
      <button class="lenb${prefs.len == 15 ? ' on' : ''}" data-len="15" role="radio" aria-checked="${prefs.len == 15}"><b>Standard</b><small>15 rounds. Time to build and collect.</small></button>
      <button class="lenb${prefs.len == 25 ? ' on' : ''}" data-len="25" role="radio" aria-checked="${prefs.len == 25}"><b>Long</b><small>25 rounds. Towers everywhere.</small></button>
    </div>
    <button class="ghost endless${prefs.len == 0 ? ' on' : ''}" data-len="0">${prefs.len == 0 ? 'No round limit: play till one player is left' : 'Or play with no round limit'}</button>
    <details class="more"${prefs.moreOpen ? ' open' : ''}><summary>More options</summary>
    <label class="steady"><input type="checkbox" id="watchS" ${prefs.watch === false ? '' : 'checked'}><span><b>Watch opponents' moves</b><small>See each step of the bots' pieces. Turn off to skip straight to where they land.</small></span></label>
    ${prefs.len ? `<label class="steady"><input type="checkbox" id="steady" ${prefs.steady ? 'checked' : ''}><span><b>Steady rent</b><small>Earn cash from homes every round. Collect 35% less when rivals land on buildings of 3 storeys or more.</small></span></label>` : ''}
    <label class="steady"><input type="checkbox" id="ballot" ${prefs.ballot ? 'checked' : ''}><span><b>BTO Ballot start</b><small>Everyone starts with 2 HDB homes, so deals start from round 1.</small></span></label>
    <label class="steady"><input type="checkbox" id="auctions" ${prefs.auctions ? 'checked' : ''}><span><b>Auctions</b><small>When someone passes on a place, everyone bids for it.</small></span></label>
    <label class="steady"><input type="checkbox" id="powers" ${prefs.powers ? 'checked' : ''}><span><b>Character powers</b><small>Each character has a small special power.</small></span></label>
    <label class="steady"><input type="checkbox" id="luck" ${prefs.luck !== false ? 'checked' : ''}><span><b>Jackpot and 4D</b><small>A slot machine with a pot that must drop by ${fmt(H.POT_CAP)}, and a 4D pool every ${H.FOUR_EVERY} rounds.</small></span></label>
    <label class="steady chaos"><input type="checkbox" id="chaos" ${prefs.chaos ? 'checked' : ''}><span><b>Chaos Mode</b><small>News every 2 rounds, more wild events, sabotage cards for everyone.</small></span></label>
    <div class="opt">Bots <select id="sty"><option value="kiasu"${prefs.style === 'kiasu' ? ' selected' : ''}>Kiasu (buy everything)</option><option value="chill"${prefs.style === 'chill' ? ' selected' : ''}>Chill (keep more cash)</option></select></div></details>
    <div class="row"><button class="big" id="go">${prefs.len == 10 ? 'Start quick game' : prefs.len == 0 ? 'Start, no limit' : prefs.len == 25 ? 'Start long game' : prefs.len == 15 ? 'Start standard game' : 'Start'}</button><button class="ghost" id="rules">How to play</button></div>
    </div></div>`;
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
    $('#luck', el).onchange = (e) => { prefs.luck = e.target.checked; };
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
        auctions: prefs.auctions, powers: prefs.powers, chaos: prefs.chaos, luck: prefs.luck !== false,
      });
    };
  }
  draw();
}
// ---------------- Daily challenge ----------------
const DAILY = 'huat.daily.v1';
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dailyBest() { const b = store.get(DAILY) || {}; return b[todayKey()] || 0; }
function dailyLine() { const b = dailyBest(); return 'Same board for everyone today. Quick game vs 3 bots.' + (b ? ' Your best today: ' + fmt(b) + '.' : ''); }
function startDaily(seats) {
  const key = todayKey(), seed = +key.replace(/-/g, '');
  const me = seats.find((x) => x.kind === 'human') || seats[0];
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter((t) => t !== me.token);
  const bots = [], names = ['Ah Beng', 'Auntie Mei', 'Uncle Lim'];
  for (let n = 0, x = seed; bots.length < 3; n++) { x = (x * 48271) % 2147483647; const t = pool[x % pool.length]; if (!bots.includes(t)) bots.push(t); }
  const cfg = {
    players: [{ name: (me.name || '').trim() || 'You', kind: 'human', token: me.token, color: COLORS[0] }].concat(bots.map((t, k) => ({ name: names[k], kind: 'bot', token: t, color: COLORS[k + 1] }))),
    maxRounds: 10, botStyle: 'kiasu', ballot: true, auctions: true, powers: true, chaos: (seed % 7) === 0, daily: key,
  };
  lastCfg = cfg; FEED = []; TIPS_SEEN = new Set();
  S = H.newGame(cfg, seed);
  track('start-daily', 'Daily challenge');
  $('#setup').style.display = 'none';
  begin();
}
function dailyResult() {
  if (!S || !S.daily) return '';
  const me = S.players.findIndex((p) => p.kind === 'human'); if (me < 0) return '';
  const score = S.players[me].out ? 0 : H.netWorth(S, me);
  const all = store.get(DAILY) || {}, prev = all[S.daily] || 0;
  if (!S.dailySaved) { S.dailySaved = true; if (score > prev) { all[S.daily] = score; store.set(DAILY, all); } }
  const best = Math.max(prev, score);
  return `<div class="dailyRes"><b>Daily challenge score: ${fmt(score)}</b><small>${score > prev && prev ? 'New best today! Old best ' + fmt(prev) + '.' : score >= best ? 'Your best today.' : 'Your best today: ' + fmt(best) + '.'} A new board comes tomorrow.</small></div>`;
}

// Anonymous play counts (GoatCounter, no cookies, no names). Only on the GitHub site.
const STATS_ON = /(^|\.)github\.io$/.test(location.hostname) && !/[?&]nostats=1/.test(location.search);
const APP_VER = '2.3.1';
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
  S = H.newGame(cfg);
  track('start-' + gameKind(cfg), 'Game started');
  $('#setup').style.display = 'none';
  if (!prefs.tut && cfg.players.some((p) => p.kind === 'human')) { buildBoard(); renderAll(); placeAll(); showHowTo(begin); }
  else begin();
}
function begin() {
  Object.assign(CITY, { sig: '', lvl: {}, hold: false, towers: {} }); BUILT.clear();
  sync();
  buildBoard();
  renderAll(); placeAll();
  if (S.ballot && !S.turns && !S.ballotShown) { S.ballotShown = true; save(); ballotSheet(begin); return; }
  if (S.powers && !S.turns && !S.metShown) { S.metShown = true; save(); meetSheet(begin); return; }
  if (!S.turns && S.phase === 'roll' && !S.dice[0]) msg(isHuman(S.turn) ? 'Tap Roll to start!' : S.players[S.turn].name + ' starts.');
  if (!lastCfg) lastCfg = { players: S.players.map((p) => ({ name: p.name, kind: p.kind, token: p.token, color: p.color })), maxRounds: S.maxRounds, steady: S.steady, botStyle: S.botStyle, ballot: !!S.ballot, auctions: !!S.auctions, powers: !!S.powers, chaos: !!S.chaos, luck: !!S.luck, daily: S.daily || null };
  next();
}

// 2.3.1: who is playing which character, and what each power does, shown once at the start.
function meetSheet(done) {
  soft(false);
  const me = S.players.findIndex((p) => isHuman(p.id));
  const rows = S.players.map((p, k) => { const t = Art.TOKENS[p.token], w = H.POWERS[p.token]; return `<div class="li" style="border-left-color:${p.color}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)} <span class="hintc">· ${esc(t.name)}</span></b><small><b>${esc(w.name)}:</b> ${esc(w.text)}</small></div></div>`; }).join('');
  const mine = me >= 0 && humans() === 1 ? `<p class="sub">You are <b>${esc(Art.TOKENS[S.players[me].token].name)}</b>. Every character has a power. Tap any player card during the game to see theirs again.</p>` : '<p class="sub">Every character has a power. Tap any player card during the game to see theirs again.</p>';
  openModal(`<div class="sheet ballot meet"><h2>Who's playing</h2>${mine}<div class="list">${rows}</div><div class="row"><button class="big" id="ok">Let's go</button></div></div>`, (m) => {
    Snd.click();
    $('#ok', m).onclick = () => { closeModal(); done(); };
  });
}
// BTO Ballot results, shown once at the start.
function ballotSheet(done) {
  soft(false);
  const rows = S.players.map((p, k) => `<div class="li" style="border-left-color:${p.color}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)}</b><small>${(S.ballot[k] || []).map((i) => esc(H.SQ[i].name)).join(' + ')}</small></div></div>`).join('');
  openModal(`<div class="sheet ballot"><h2>BTO Ballot results!</h2><p class="sub">Everyone's ballot kena. You each got 2 homes, paid from your starting money. Trade to complete a set!</p><div class="list">${rows}</div><div class="row"><button class="big" id="ok">Huat, let's go</button></div></div>`, (m) => {
    Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 3, 50, 'confetti');
    S.ballot.flat().forEach((i, n) => setTimeout(() => pulse(i), n * 90));
    $('#ok', m).onclick = () => { closeModal(); done(); };
  });
}
// Lobang: Kopi Talk offers a gamble.
function gambleSheet() {
  if (!S || S.phase !== 'gamble' || !S.gamble || modal.classList.contains('show')) return;
  const g = S.gamble, c = H.KOPI[g.idx], pl = S.players[g.p];
  soft(true); modalOpt({ need: 'Tap See the lobang' });
  openModal(`<div class="cardbox kopi lobang">${Art.svg(Art.ICON.kopi())}<h3>${esc(c.title)}</h3><p>${humans() > 1 ? '<b>' + esc(pl.name) + ':</b> ' : ''}${esc(c.text)}</p><p class="odds">Cost ${fmt(g.cost)}${g.half ? ' (half price, Kopitiam Insider)' : ''} · Win ${fmt(g.prize)} · Cash ${fmt(pl.cash)}</p><div class="row"><button class="big" id="yes">${esc(c.yes)}</button><button class="alt" id="no">${esc(c.no)}</button></div></div>`, (m) => {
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
function aucBody(note) {
  const a = S.auc; if (!a) return '';
  const q = H.SQ[a.i];
  const lead = a.lead >= 0 ? S.players[a.lead] : null;
  return `<div class="aucHead"><div class="pic">${Art.sqIcon(q, H)}</div><div><h2>${esc(q.name)}</h2><small>List price ${fmt(q.price)}</small></div></div>
    <div class="aucBid"><small>Top bid</small><b>${a.bid ? fmt(a.bid) : 'No bids yet'}</b>${lead ? `<span class="lead" style="--pc:${lead.color}">${Art.token(lead.token)}${esc(lead.name)}</span>` : ''}</div>
    <div class="aucWho">${a.in.map((p) => `<span class="${p === a.in[a.at] ? 'now' : ''}" style="--pc:${S.players[p].color}">${Art.token(S.players[p].token)}</span>`).join('')}</div>${note || ''}`;
}
let aucHidden = -1;
function aucShow() {
  if (!S || !S.auc) return;
  const box = $('.aucSheet', modal);
  if (box && box.dataset.live === '1') { box.innerHTML = '<div class="aucLive">' + aucBody() + '</div>'; box.dataset.live = '1'; return; }
  if (modal.classList.contains('show') || aucHidden === S.auc.i) return;
  soft(true);
  openModal(`<div class="sheet aucSheet" data-live="1"><div class="aucLive">${aucBody()}</div></div>`);
  modalCancel = () => { aucHidden = S && S.auc ? S.auc.i : -1; };
}
function aucClose() { aucHidden = -1; const box = $('.aucSheet', modal); if (box) closeModal(); }
function auctionSheet() {
  if (!S || S.phase !== 'auction') return;
  const k = H.aucBidder(S), pl = S.players[k], a = S.auc;
  if (!isHuman(k)) return;
  const live = $('.aucSheet', modal); if (live) closeModal();
  if (modal.classList.contains('show')) return;
  const can = (x) => pl.cash >= a.bid + x;
  soft(true); modalOpt({ need: 'Tap Open auction' });
  openModal(`<div class="sheet aucSheet"><h3 class="aucTitle">Auction${humans() > 1 ? ' · ' + esc(pl.name) + "'s turn" : ''}</h3>${aucBody(`<p class="aucCash">You have ${fmt(pl.cash)}</p>`)}
    <div class="row aucBtns"><button class="go" id="a1"${can(H.AUC_STEP) ? '' : ' disabled'}>Bid ${fmt(a.bid + H.AUC_STEP)}</button><button class="go" id="a5"${can(500) ? '' : ' disabled'}>Bid ${fmt(a.bid + 500)}</button><button class="alt" id="aout">Drop out</button></div></div>`, (m) => {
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
  openModal(`<div class="cardbox stallbox"><div class="bigemo">\u{1F687}</div><h3>MRT breakdown again?!</h3><p>${humans() > 1 ? '<b>' + esc(pl.name) + ':</b> ' : ''}The train is stuck. What do you do?</p>
    <div class="row"><button class="go" id="sg"${can ? '' : ' disabled'}>\u{1F695} Take a Grab<small>Pay ${fmt(H.GRAB)} and roll as usual</small></button><button class="alt" id="sw">\u{1F687} Wait for the train<small>No move, get ${fmt(H.WAIT_PAY)}</small></button></div>${can ? '' : '<p class="hintc">Not enough cash for a Grab.</p>'}</div>`, (m) => {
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
  const ask = () => {
    let v = Math.min(cap, Math.round(cap * 0.2 / H.COE_STEP) * H.COE_STEP);
    soft(true); modalOpt({ need: 'Tap Place secret bid' });
    openModal(`<div class="sheet coeSheet"><h3>COE bidding war${humans() > 1 ? ' \u00b7 ' + esc(pl.name) : ''}</h3><p>Bid in secret. The top bid pays and wins a COE bonus: <b>${fmt(H.COE_BONUS)} extra at each of their next ${H.COE_PRIZE} Paydays</b>. Everyone else pays nothing.</p>
      <div class="coeAmt" id="cv">${fmt(v)}</div><input type="range" id="cr" min="0" max="${cap}" step="${H.COE_STEP}" value="${v}" aria-label="Your bid"${cap ? '' : ' disabled'}>
      <p class="hintc">You have ${fmt(pl.cash)}. Most you can bid: ${fmt(cap)}.</p>
      <div class="row"><button class="big" id="cb">Seal bid</button><button class="alt" id="coePass">Pass (bid $0)</button></div></div>`, (m) => {
      const r = $('#cr', m), cv = $('#cv', m);
      r.oninput = () => { v = +r.value; cv.textContent = fmt(v); };
      $('#cb', m).onclick = () => { Snd.stamp(); closeModal(); act(H.coeBid, v); };
      $('#coePass', m).onclick = () => { Snd.click(); closeModal(); act(H.coeBid, 0); };
    });
  };
  if (humans() > 1 && !NET && coeShown !== k) {
    coeShown = k; soft(false);
    openModal(`<div class="cardbox passbox"><div class="bigemo">\u{1F648}</div><h3>Pass the phone to ${esc(pl.name)}</h3><p>COE bids are secret. Everyone else, look away!</p><div class="row"><button class="go" id="pr">I'm ${esc(pl.name)}, show me</button></div></div>`, (m) => { $('#pr', m).onclick = () => { closeModal(); ask(); }; });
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
  for (const n of ['3', '2', '1']) { if (cc) cc.textContent = n; Snd.click(); await W(520); }
  if (cc) cc.remove();
  const rs = m.querySelectorAll('.coeRow');
  for (let j = rs.length - 1; j >= 0; j--) { rs[j].classList.add('show'); Snd.coin(); await W(380); }
  const wn = $('.coeWin', m);
  if (e.winner >= 0) {
    if (wn) wn.textContent = (e.tie ? 'Tie! Lucky draw goes to ' : '') + H.say(S.players[e.winner].name, 'pay') + ' ' + fmt(e.amt) + ' and gets ' + fmt(H.COE_BONUS) + ' extra at the next ' + e.prize + ' Paydays!';
    Snd.huat(); FX.burst(innerWidth / 2, innerHeight / 2, 24, 'coin'); face(e.winner, '🤑');
    S.players.forEach((o, j) => { if (j !== e.winner && !o.out && e.bids.some((b) => b.p === j && b.amt > 0)) face(j, '😭'); });
    feed('Won the COE war for ' + fmt(e.amt), e.winner);
    if (!isHuman(e.winner)) botSay(e.winner, 'huat', true);
    if (isHuman(e.winner)) tip('coe', 'Your COE pays you ' + fmt(H.COE_BONUS) + ' extra at each of your next ' + H.COE_PRIZE + ' Paydays.');
  } else { if (wn) wn.textContent = 'Nobody bid. Car-lite Singapore!'; feed('Nobody bid in the COE war'); }
  await new Promise((res) => { let done = false; const fin = () => { if (done) return; done = true; if ($('.coeReveal', modal)) closeModal(); res(); }; const ok = $('#ok', m); if (ok) ok.onclick = fin; setTimeout(fin, 4500); });
}

// ---------------- Faces ----------------
function face(k, mood) {
  if (k == null || k < 0 || !S || !S.players[k] || S.players[k].out) return;
  [$('#t' + k), $('#pl' + k + ' .tk')].forEach((host) => {
    if (!host) return;
    const old = host.querySelector('.face'); if (old) old.remove();
    const f = document.createElement('span'); f.className = 'face'; f.textContent = mood; f.setAttribute('aria-hidden', 'true');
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
function sabSheet() {
  const k = S.turn, pl = S.players[k];
  if (!H.canSab(S) || !(pl.sabs || []).length) return;
  const others = S.players.map((p, j) => j).filter((j) => j !== k && !S.players[j].out);
  soft(true);
  openModal(`<div class="sheet sabSheet"><h2>Sabotage</h2><p><small>You can hold 2. Mother's Slipper works by itself when someone hits you.</small></p>${pl.sabs.map((key, n) => { const c = H.SABS[key]; return `<div class="sabCard"><b>${esc(c.name)}</b><p>${esc(c.text)}</p>${c.passive ? '<small>Ready to block</small>' : c.target ? `<div class="row">${others.map((j) => `<button data-n="${n}" data-to="${j}" style="border-color:${S.players[j].color}">${esc(S.players[j].name)}</button>`).join('')}</div>` : `<button class="go" data-n="${n}">Play it</button>`}</div>`; }).join('')}<div class="row"><button class="alt" id="x">Close</button></div></div>`, (m) => {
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
const PAYS_HTML = () => `<div class="pays">${H.SPIN_PAYS.map((o) => `<span>${Art.luck(H.REELS[o.sym])}<b>${o.x}x</b></span>`).join('')}</div>`;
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
  if (!can.includes(LUCK.bet)) LUCK.bet = can.includes(H.SPIN_BETS[1]) ? H.SPIN_BETS[1] : can[0] || H.SPIN_BETS[0];
  const kind = H.kindness(S, p), winPct = Math.round(100 * Math.min(1, H.SPIN_PAYS.reduce((a, o) => a + o.odds, 0) * kind)), kindTxt = 'Your chance of a cash win: ' + winPct + '%' + (kind > 1 ? ', better because you are last.' : kind < 1 ? ', lower because you are leading.' : '.');
  const why = pl.jail ? 'No jackpot machine in Tekong.' : n <= 0 ? 'No spins left. Pass Payday to get one.' : pl.cash < H.SPIN_BETS[0] ? 'Not enough cash to spin.' : '';
  soft(true);
  openModal(`<div class="sheet luck"><div class="cab"><div class="cabT"><span>Jackpot</span><b class="led">${potSay()}</b></div>
    ${reelsHTML(a.reels || [0, 0, 0])}
    <p class="cabM${a.bad ? ' bad' : a.msg ? ' good' : ''}" aria-live="polite">${esc(a.msg || 'Pot must drop by ' + fmt(H.POT_CAP))}</p>
    ${PAYS_HTML()}
    <div class="bets" role="radiogroup" aria-label="Your bet">${H.SPIN_BETS.map((b) => `<button role="radio" data-bet="${b}" aria-checked="${b === LUCK.bet}"${b > pl.cash ? ' disabled' : ''}><b>${fmt(b)}</b><small>${H.potShare(b) >= 1 ? 'all' : H.potShare(b) >= 0.5 ? 'half' : 'a quarter'} of the pot</small></button>`).join('')}</div><small class="cabN">${kindTxt}</small>
    <button class="big spinB" id="spin"${why ? ' disabled' : ''}>${why ? 'Spin' : 'Spin' + (n > 1 ? ' (' + n + ' left)' : '')}</button>${why ? `<small class="whyNot">${why}</small>` : ''}</div>
    <div class="four"><div class="fourH"><b>4D pool ${fmt(H.fourPool(S))}</b><span>${fourWhen()}</span></div>${tix != null
    ? `<div class="slip"><span>Your number</span><b>${esc(tix)}</b></div><small>Good luck. The closest number to the draw takes the pool.</small>`
    : `<div class="fourIn"><input id="fnum" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" aria-label="Your 4D number" value="${esc(prefs.four || '')}"><button class="alt" id="qp">Quick pick</button><button class="big" id="b4"${pl.cash < H.FOUR_PRICE ? ' disabled' : ''}>Buy ${fmt(H.FOUR_PRICE)}</button></div>
      <small id="f4m">The pool grows with every ticket until the draw, and the bank adds ${fmt(H.FOUR_SEED)} to start each one. The closest number takes it all. If the bank's number is closer, it rolls over.</small>`}</div>
    <div class="row luckEnd"><button class="alt" id="x">Back to the board</button></div></div>`, (m) => {
    m.querySelectorAll('[data-bet]').forEach((b) => b.onclick = () => { LUCK.bet = +b.dataset.bet; Snd.click(); m.querySelectorAll('[data-bet]').forEach((o) => o.setAttribute('aria-checked', String(o === b))); });
    $('#spin', m).onclick = () => { if (busy || !H.canSpin(S)) return; const box = $('.luck', m); box.classList.add('spinning'); box.querySelectorAll('button,input').forEach((q) => { q.disabled = true; }); act(H.spin, LUCK.bet); };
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
    say(LUCK.after.msg, 'bad'); Snd.pay(); face(e.p, '😭'); feed('Lost ' + fmt(e.bet) + ' at the jackpot machine', e.p);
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
  if (e.jackpot) { miniOff(); banner('JACKPOT!', 'The pot dropped for ' + nm, 'huat', e.win); Snd.jackpot(); FX.fireworks(8); shake(); face(e.p, '🤑'); S.players.forEach((o, k) => { if (k !== e.p) face(k, '😱'); }); await Wread(2600, 1800); }
  else { face(e.p, e.win || e.item ? '🤑' : '😭'); if (e.win) Snd.coins(); if (!quick) await W(620); }
  miniOff();
}
function miniBox(html) {
  miniOff();
  const d = document.createElement('div'); d.id = 'mini'; d.innerHTML = html; d.setAttribute('aria-hidden', 'true');
  const b = $('#mid').getBoundingClientRect(); d.style.left = b.left + b.width / 2 + 'px'; d.style.top = b.top + b.height * 0.5 + 'px';
  document.body.appendChild(d); return d;
}
function miniOff() { const d = $('#mini'); if (d) d.remove(); }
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
    feed(e.won ? 'Went big and doubled to ' + fmt(e.win) : 'Went big and lost ' + fmt(e.win), e.p); face(e.p, e.won ? '🤑' : '😭');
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
    Snd.slam(); buzz(200); face(e.p, '😭'); if (e.potNow != null) { disp.pot = e.potNow; renderPot(); }
    feed('Went big and lost ' + fmt(e.win), e.p); LUCK.after = { bad: true, msg: 'Should have gone home. ' + fmt(e.win) + ' gone.' };
    await Wread(1700, 1000);
  }
}
async function homeShow(e) {
  if (!isHuman(e.p)) { feed('Took home ' + fmt(e.win) + ' from the jackpot machine', e.p); if (e.win >= 2000 && !e.pot) { banner('Huat Ah!', S.players[e.p].name + ' takes home the winnings', 'huat', e.win); await Wread(1500, 1100); } return; }
  feed('Took home ' + fmt(e.win) + ' from the jackpot machine', e.p);
  closeModal();
  banner('Huat Ah!', H.say(S.players[e.p].name, 'take') + ' home', 'huat', e.win); face(e.p, '🤑');
  await Wread(1500, 1100);
}
// The 4D pool draw: one number rolls out digit by digit, then the bank's number, then who was closest.
async function fourShow(e) {
  const mine = e.res.filter((r) => isHuman(r.p)), won = e.res.filter((r) => r.win);
  e.res.forEach((r) => feed(r.win ? '4D ' + r.num + ' takes ' + fmt(r.win) + ' from the pool!' : '4D ' + r.num + ': ' + r.off + ' away', r.p));
  if (e.rolled) feed('4D: the bank\'s number ' + e.house + ' was closest. The pool rolls over: ' + fmt(e.poolNow));
  if (!mine.length) { won.forEach((r) => { floatText(r.p, '4D huat!', '#1f7a45'); face(r.p, '🤑'); }); await W(500); return; }
  const box = (d) => [...d].map((c) => `<i>${c}</i>`).join('');
  soft(false);
  openModal(`<div class="sheet fourDraw"><h2>${e.last ? 'Last 4D draw' : '4D draw'}</h2><p class="cabN">Pool ${fmt(e.pool)}. Closest number takes it.</p>
    <div class="prizes"><div class="prize"><small>Number</small><span class="dg" data-k="0">${box('????')}</span></div></div>
    <div class="tix">${e.res.map((r) => `<div class="tk4${isHuman(r.p) ? ' me' : ''}" data-p="${r.p}"><span class="tk">${Art.token(S.players[r.p].token)}</span><span class="dg">${box(r.num)}</span><b class="res"></b></div>`).join('')}
    ${e.last ? '' : `<div class="tk4 bank"><span class="tk">🏦</span><span class="dg">${box(e.house)}</span><b class="res"></b></div>`}</div><div class="row"><button class="big" id="ok" style="visibility:hidden">OK</button></div></div>`);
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
  const bank = $('.tk4.bank', m); if (bank) { $('.res', bank).textContent = e.houseOff + ' away'; bank.classList.toggle('won', !!e.rolled); }
  const best = mine.slice().sort((a, b) => b.win - a.win)[0];
  if (best.win) { Snd[best.win >= 1000 ? 'jackpot' : 'huat'](); FX.burst(innerWidth / 2, innerHeight / 2, 60, 'coin'); face(best.p, '🤑'); if (best.win >= 1000) { FX.fireworks(6); buzz([80, 60, 300]); } $('h2', m).textContent = 'HUAT! You take the pool'; }
  else if (e.rolled) { Snd.pay(); $('h2', m).textContent = 'Bank wins. Pool rolls over'; }
  else Snd.pay();
  const ok = $('#ok', m); if (ok) ok.style.visibility = '';
  await new Promise((res) => { let done = false; const fin = () => { if (done) return; done = true; if ($('.fourDraw', modal)) closeModal(); res(); }; if (ok) ok.onclick = fin; setTimeout(fin, best.win ? 6000 : 3500); });
}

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
    async host(code, onConn) {
      const b = base(code), me = rid();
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
  async host(code, onConn) {
    const tag = (via) => (c) => { c.via = via; onConn(c); };
    // The second relay joins in the background, so a slow or blocked one never holds up the room.
    let closed = false, late = null;
    const r2p = relayNet2.host(code, tag('relay'));
    const r2q = Promise.race([r2p.then((v) => ({ v }), (e) => ({ e })), new Promise((r) => setTimeout(() => r({ wait: true }), 3000))]);
    const [r1, d, r2] = await Promise.all([
      relayNet.host(code, tag('relay')).then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e })),
      peerNet.host(code, tag('direct')).then((v) => ({ status: 'fulfilled', value: v }), (e) => ({ status: 'rejected', reason: e })),
      r2q,
    ]);
    const all = [r1, d];
    if (r2.v) all.push({ status: 'fulfilled', value: r2.v });
    else if (r2.e) all.push({ status: 'rejected', reason: r2.e });
    const taken = all.some((x) => x.status === 'rejected' && x.reason && x.reason.type === 'unavailable-id');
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
function actorNow() {
  if (!S) return -1;
  if (S.phase === 'auction') return H.aucBidder(S);
  if (S.phase === 'coe') return H.coeBidder(S);
  if (S.phase === 'deal' && S.proposal) return S.proposal.to;
  if (S.phase === 'debt' && S.debt) return S.debt.p;
  return S.turn;
}
function netLeave() {
  if (!NET) return;
  const n = NET; NET = null;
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
  if (t === 'version') return 'Your phones are on different versions of the game. Both of you close the game, open it again from the link, then try again.';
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
      <div class="me"><button class="chr" id="chr" aria-label="Change your character">${Art.token(st.token)}</button><input id="onm" maxlength="14" placeholder="Your name" value="${esc(st.name)}" aria-label="Your name"></div>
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
function lobbyPeople() { return [{ name: NET.name, token: NET.token, host: true }].concat(NET.guests.map((g) => ({ name: g.name, token: g.token, via: g.c && g.c.via }))); }
const viaText = (v) => v === 'relay' ? 'linked through relay' : v === 'direct' ? 'linked directly' : '';
function lobbyBcast() { if (!NET) return; const people = lobbyPeople(); NET.guests.forEach((g) => g.c.send({ t: 'lobby', code: NET.code, people, bots: NET.bots })); }
function hostMsg(c, m) {
  if (!NET || !NET.host || !m || typeof m !== 'object') return;
  if (m.t === 'hello') {
    if (NET.guests.some((g) => g.c === c)) return;
    if (NET.started) { c.send({ t: 'full', why: 'That game has already started. Ask the host to start a new room.' }); setTimeout(() => c.close(), 500); return; }
    if (NET.guests.length + 1 >= MAX_SEATS) { c.send({ t: 'full', why: 'That room is full. 4 players is the most.' }); setTimeout(() => c.close(), 500); return; }
    const name = String(m.name || '').trim().slice(0, 14) || 'Player ' + (NET.guests.length + 2);
    const used = new Set(lobbyPeople().map((p) => p.token));
    NET.guests.push({ c, name, token: freeToken(used, Number.isInteger(m.token) ? m.token : null), seat: null });
    NET.bots = Math.min(NET.bots, MAX_SEATS - 1 - NET.guests.length);
    Snd.coin(); lobbyBcast(); drawLobby();
    return;
  }
  const g = NET.guests.find((x) => x.c === c);
  if (!g || g.seat == null || !S) return;
  NET.pend.push({ g, m });
  netDrain();
}
function netDrain() {
  if (!NET || !NET.host || busy || !NET.pend.length) return;
  const { g, m } = NET.pend.shift();
  hostRun(g, m);
  if (!busy && NET && NET.pend.length) setTimeout(netDrain, 0);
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
    S.players[k].kind = 'bot';
    feed(S.players[k].name + ' left the game. A bot plays for them now.', k);
    banner(S.players[k].name + ' left', 'A bot plays for them now.', 'bad');
    netBcast({ t: 'st', S });
    renderAll();
    if (!busy) next();
  }
}
function drawLobby() {
  if (!NET || !NET.host || NET.started) return;
  const people = lobbyPeople(), maxBots = MAX_SEATS - people.length;
  const link = STATS_ON ? location.origin + location.pathname + '?join=' + NET.code : '';
  soft(false);
  openModal(`<div class="sheet online lobby"><h2>Your room is open</h2><p>Friends open Huat Ah!, tap <b>Play online</b> and type this code:</p><p class="errcode"><small>v${APP_VER} · ${NET.relays ? 'online relays ready: ' + NET.relays + ' of 2' : 'relays not reachable, direct link only'}</small></p>
    <div class="roomcode" aria-label="Room code ${NET.code.split('').join(' ')}">${NET.code}</div>
    ${link ? '<div class="row" style="justify-content:center"><button class="alt" id="share">Share invite link</button></div>' : ''}
    <div class="list">${people.map((p, k) => `<div class="li" style="border-left-color:${COLORS[k]}"><div class="tk">${Art.token(p.token)}</div><div class="t"><b>${esc(p.name)}</b><small>${p.host ? 'Host (you)' : 'Joined' + (viaText(p.via) ? ', ' + viaText(p.via) : '')}</small></div></div>`).join('')}
    ${people.length < 2 ? '<p class="wait">Waiting for friends to join...</p>' : ''}</div>
    ${maxBots > 0 ? `<div class="botsRow"><span>Add bots</span>${Array.from({ length: maxBots + 1 }, (_, n) => `<button class="${NET.bots === n ? 'on' : ''}" data-b="${n}">${n}</button>`).join('')}</div>` : ''}
    <p><small>Uses the game length and options from the start screen.</small></p>
    <div class="row"><button class="big" id="startB"${people.length < 2 ? ' disabled' : ''}>Start game</button><button class="alt" id="leave">Close room</button></div></div>`, (m) => {
    m.querySelectorAll('[data-b]').forEach((b) => b.onclick = () => { NET.bots = +b.dataset.b; Snd.click(); lobbyBcast(); drawLobby(); });
    const sh = $('#share', m);
    if (sh) sh.onclick = async () => {
      const text = 'Come play Huat Ah! with me. Room code ' + NET.code;
      try { if (navigator.share) await navigator.share({ title: 'Huat Ah!', text, url: link }); else { await navigator.clipboard.writeText(text + ' ' + link); sh.textContent = 'Link copied'; } } catch (e) { /* cancelled */ }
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
  NET.started = true; NET.me = 0; NET.pend = [];
  const cfg = { players, maxRounds: prefs.len, steady: prefs.steady, botStyle: prefs.style, ballot: prefs.ballot, auctions: prefs.auctions, powers: prefs.powers, chaos: prefs.chaos, luck: prefs.luck !== false };
  closeModal(); clearTimeout(botTimer);
  lastCfg = cfg; FEED = []; TIPS_SEEN = new Set(); busy = false;
  S = H.newGame(cfg);
  track('start-online', 'Online game started');
  NET.guests.forEach((g) => g.c.send(clone({ t: 'start', S, me: g.seat })));
  $('#setup').style.display = 'none';
  begin();
}

// ---- Guest side ----
async function joinRoom(code, name, token) {
  const c = await netLib().join(code);
  NET = { host: false, code, c, me: -1, name, token, inbox: Promise.resolve(), onState: null, lobby: null };
  c.on('data', (m) => { const n = NET; if (n && n.c === c) n.inbox = n.inbox.then(() => guestMsg(m)).catch(() => { /* keep going */ }); });
  c.on('close', () => { if (NET && NET.c === c) guestLost(); });
  c.send({ t: 'hello', name, token });
  track('online-join', 'Joined a room');
  drawGuestLobby();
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
  if (m.t === 'lobby') { NET.lobby = m; if (!S) drawGuestLobby(); }
  else if (m.t === 'full') { const why = m.why; NET.leaving = true; netLeave(); closeModal(); onlineSheet('', why); }
  else if (m.t === 'bye') guestLost();
  else if (m.t === 'start' && m.S) {
    clearTimeout(botTimer); NET.me = m.me; NET.onState = null;
    if (modal.classList.contains('show')) closeModal();
    lastCfg = null; FEED = []; TIPS_SEEN = new Set(); busy = false;
    S = m.S;
    $('#setup').style.display = 'none';
    begin();
  } else if (m.t === 'ev' && S) {
    clearTimeout(botTimer);
    busy = true; renderActs();
    S = m.S;
    try { await play(m.ev || []); } finally { stageOff(); busy = false; sync(); renderAll(); placeAll(); next(); }
  } else if (m.t === 'st' && S) {
    if ($('.luck.spinning', modal)) closeModal(); // the host turned the spin down
    const was = busy; S = m.S; busy = false;
    sync(); renderAll(); placeAll();
    const f = NET.onState; NET.onState = null;
    if (f) f(); else if (was) next();
  }
}
function guestLost() {
  if (!NET || NET.host) return;
  const me = NET.me; NET = null;
  if (!S) { if (modal.classList.contains('show')) closeModal(); onlineSheet('', 'The host closed the room.'); return; }
  if (S.phase === 'over') return;
  S.players.forEach((p, k) => { if (k !== me && p.kind !== 'bot') p.kind = 'bot'; });
  busy = false; clearTimeout(botTimer);
  soft(false);
  openModal(`<div class="sheet" style="max-width:400px"><h2>Lost the host</h2><p>The connection to the host's phone dropped. You can finish this game here, with bots playing for everyone else.</p><div class="row"><button class="big" id="keep">Keep playing</button><button class="alt" id="end">Leave game</button></div></div>`, (m) => {
    $('#keep', m).onclick = () => { closeModal(); renderAll(); next(); };
    $('#end', m).onclick = () => { closeModal(); S = null; setup(); };
  });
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
  d.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9999;background:#3a2a1a;color:#fff;border-radius:22px;padding:8px 8px 8px 16px;font:700 14px Nunito,sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 4px 14px rgba(0,0,0,.25);max-width:92vw';
  d.innerHTML = '<span>New version ' + esc(newVer) + ' is ready</span><button style="border:0;border-radius:16px;padding:6px 14px;background:#ffcc33;color:#3a2a1a;font:800 14px Nunito,sans-serif">Update</button><button aria-label="Not now" style="border:0;background:none;color:#fff;font:800 18px Nunito,sans-serif;padding:0 6px">×</button>';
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
window.__huat = { get S() { return S; }, set S(v) { S = v; }, act, H, next, sync, renderAll, placeAll, buildBoard, get busy() { return busy; }, get NET() { return NET; }, onlineSheet, COLORS };
setup();
if (joinParam) onlineSheet(joinParam);
checkUpdate();
}
