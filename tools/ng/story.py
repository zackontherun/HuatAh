"""One real game from the first tap to the results, photographed at the moments a new player would remember.
Usage: python3 tools/ng/story.py URL OUTDIR [w h dpr] [seed]
The pictures go to the critic. Nothing is staged: the bots, dice and events are whatever the game does."""
import sys, os, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from harness import *
url, out = sys.argv[1], sys.argv[2]
w, h, dpr = (int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5])) if len(sys.argv) > 5 else (430, 932, 2)
seed = int(sys.argv[6]) if len(sys.argv) > 6 else 1
os.makedirs(out, exist_ok=True)
DRIVE = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'player.js')).read()
STATE = r'''()=>{const S=__huat.S,b=document.querySelector('#banner'),m=document.querySelector('#modal.show'),q=x=>document.querySelector(x);
 const ban=b&&b.classList.contains('show')?(b.querySelector('b')||b).textContent.trim():'';
 return {ban,modal:m&&m.firstElementChild?(m.firstElementChild.className+' '+((m.querySelector('h2,h3,.h')||{}).textContent||'').trim()).slice(0,70):'',busy:__huat.busy,phase:S&&S.phase,round:S&&S.round,turn:S&&S.turn,human:S&&S.players[S.turn]&&S.players[S.turn].kind==='human',msg:(q('#msg .tx')||{}).textContent||'',mode:window.City&&City.view?City.view.mode:'',big:!!q('#acts .big')}}'''
shots = []
with sync_playwright() as p:
    b, pg = launch(p, url, w, h, dpr)
    pg.add_init_script('')
    pg.evaluate("(s)=>{let x=s;Math.random=()=>{x=(x*16807)%2147483647;return x/2147483647}}", 1234567 + seed * 7919)
    pg.wait_for_function("window.__huat&&(__huat.G3||__huat.state3==='off'||__huat.state3==='flat')", timeout=60000)
    pg.clock.pause_at(pg.evaluate('Date.now()') + 100)
    def snap(name):
        f = f'{out}/{len(shots) + 1:02d}_{re.sub("[^a-z0-9]+", "-", name.lower()).strip("-")[:40]}.png'
        shot(pg, f); shots.append(f); print(f, flush=True)
    run(pg, 3500); snap('home screen')
    pg.click('#now'); run(pg, 1500)
    seen, count, last, stuck = set(), {}, '', 0
    def once(key, name, delay=500, cap=1):
        if count.get(key, 0) >= cap: return False
        count[key] = count.get(key, 0) + 1
        if delay: run(pg, delay)
        snap(name); return True
    t0 = time.time()
    for n in range(6000):
        s = pg.evaluate(STATE)
        if not s['phase']: run(pg, 300); continue
        mini = pg.evaluate("()=>{const m=document.querySelector('#mini');return !!(m&&m.childElementCount&&m.offsetHeight>400&&!document.querySelector('#modal.show'))}")
        if mini:
            k = count.get('mini', 0); count['mini'] = k + 1
            if k in (12, 40, 80): snap(f'mini game {k}')
            pg.mouse.click(w * (.2 + .3 * (k % 3)), h * (.4 + .12 * (k % 4))); run(pg, 450); continue
        if s['ban']: once('b:' + s['ban'], 'moment ' + s['ban'], 700)
        if s['modal']:
            kind = re.sub(r'\d.*', '', s['modal'])
            if s['phase'] == 'over':
                once('over1', 'results 1', 1500); run(pg, 5000); once('over2', 'results 2', 3500); once('over3', 'results 3', 9000)
                break
            once('m:' + kind, 'screen ' + s['modal'], 900)
        elif s['human'] and not s['busy'] and s['phase'] == 'roll':
            r = s['round']
            if r in (1, 5, 9, 13, 15): once(f'turn{r}', f'your turn round {r}', 1600)
            if 'anger' in s['msg']: once('danger', 'danger warning', 1200, 2)
        elif s['busy'] and s['human'] and ' rolled ' in s['msg']: once(f"roll{min(s['round'] // 6, 2)}", 'you rolled', 250)
        elif s['busy'] and not s['human'] and s['round'] in (2, 7, 12): once(f"bots{s['round']}", f"others play round {s['round']}", 900, 2)
        pg.evaluate(DRIVE); run(pg, 330)
        if time.time() - t0 > 1500: print('time up'); break
    ag = pg.query_selector('#share')
    if ag and ag.is_visible():
        ag.click(); run(pg, 3000); time.sleep(1); snap('share picture')
    print('errors', errs(pg)); json.dump(shots, open(f'{out}/shots.json', 'w')); b.close()
