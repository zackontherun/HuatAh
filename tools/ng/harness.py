"""Shared headless harness for the next-gen build. No GPU here: drawing a frame is slow (about 1s), so time is faked and frames are drawn only when you ask.

  from harness import *
  with sync_playwright() as p:
      b, pg = launch(p, 'http://localhost:PORT/OUTDIR/index.html', w=430, h=932)   # fake clock is installed
      run(pg, 2000)            # 2 seconds of game time pass, animations advance, nothing is drawn
      shot(pg, 'a.png')        # draw one 3D frame, then screenshot canvas + HTML
      print(errs(pg)); b.close()

Serve the repo root yourself on your own port: python3 -m http.server PORT (from /home/claude/huatah). Stop only the server you started.
"""
from playwright.sync_api import sync_playwright
import time

def launch(p, url, w=430, h=932, dpr=1, prefs=None, touch=True):
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=touch, is_mobile=touch)
    pg = c.new_page(); pg._errs = []
    pg.on('pageerror', lambda e: pg._errs.append('PAGE ' + str(e)[:500]))
    pg.on('console', lambda m: pg._errs.append(m.type + ' ' + m.text[:300]) if m.type == 'error' else None)
    pg.route('**/*', lambda r: r.continue_() if 'localhost' in r.request.url or r.request.url.startswith(('data:', 'blob:')) else r.abort())
    pg.add_init_script('window.__nodraw=true;')
    if prefs: pg.add_init_script("try{localStorage.getItem('huat.prefs.v1')||localStorage.setItem('huat.prefs.v1',%r)}catch(e){}" % __import__('json').dumps(prefs))
    pg.clock.install()
    pg.goto(url, wait_until='load')
    return b, pg

def run(pg, ms, step=400):
    while ms > 0:
        pg.clock.run_for(min(step, ms)); ms -= step

def shot(pg, path, draw=True):
    if draw: pg.evaluate("window.City&&City.draw&&City.draw()")
    pg.screenshot(path=path, animations='allow')

def errs(pg):
    return [e for e in pg._errs if 'ERR_FAILED' not in e and '404' not in e]

def sheet(paths, out, cols=4, w=320):
    from PIL import Image
    ims = [Image.open(x).convert('RGB') for x in paths]; ims = [i.resize((w, round(i.height * w / i.width))) for i in ims]
    rows = [ims[k:k + cols] for k in range(0, len(ims), cols)]; H = sum(max(i.height for i in r) + 8 for r in rows)
    o = Image.new('RGB', (cols * (w + 8), H), '#111'); y = 0
    for r in rows:
        for k, i in enumerate(r): o.paste(i, (k * (w + 8), y))
        y += max(i.height for i in r) + 8
    o.save(out)
