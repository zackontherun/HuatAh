# bakes src/thumbs.js from the real 3D models. Run again whenever a look changes: python3 bake.py
from rig3 import *
from PIL import Image, ImageDraw
import base64, io
O={'city':{},'dice':{},'outfit':{},'mini':{},'face':{}}; KEEP=[]
def grab(pg):
    d=pg.evaluate("()=>{const c=document.getElementById('gl');City.draw();return c.toDataURL('image/png')}"); return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')
def pack(im,q): b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def three2(im,q=74):
    w,h=im.size; t=1.5
    if w/h>t: x=(w-h*t)/2; im=im.crop((int(x),0,int(w-x),h))
    else: y=(h-w/t)/2; im=im.crop((0,int(y),w,int(h-y)))
    im=im.resize((320,213),Image.LANCZOS); KEEP.append(im); return pack(im,q)
STUDIO="""()=>{const T=THREE,s=new T.Scene(),c=new T.PerspectiveCamera(22,1,.1,60);const tx=(a,b)=>{const q=document.createElement('canvas');q.width=q.height=256;const g=q.getContext('2d'),r=g.createRadialGradient(128,104,10,128,128,190);r.addColorStop(0,a);r.addColorStop(1,b);g.fillStyle=r;g.fillRect(0,0,256,256);const t=new T.CanvasTexture(q);t.colorSpace=T.SRGBColorSpace;return t};
  s.add(new T.HemisphereLight('#eaf5ff','#d9a888',1.0));const d=new T.DirectionalLight('#fff0d8',2.9);d.position.set(-3.5,5.5,6);s.add(d);const k=new T.DirectionalLight('#ffd0a0',.9);k.position.set(5,3,-4);s.add(k);const sq=document.createElement('canvas');sq.width=sq.height=64;{const g=sq.getContext('2d'),r=g.createRadialGradient(32,32,4,32,32,32);r.addColorStop(0,'rgba(60,20,30,.55)');r.addColorStop(1,'rgba(60,20,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64)}const sh=new T.Mesh(new T.PlaneGeometry(1.25,1.25),new T.MeshBasicMaterial({map:new T.CanvasTexture(sq),transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=-.005;s.add(sh);
  window.SG={s,c,tx,sh,p:null,put(tok,col,o){if(this.p){s.remove(this.p);this.p.userData.dispose()}this.p=City.makePiece(tok,col,o);s.add(this.p);return this.p}};City.guest({scene:s,camera:c,tick(){},size:(w,h)=>{c.aspect=w/h;c.updateProjectionMatrix()},exposure:1.12,bloom:.1})}"""
with sync_playwright() as p:
    b,pg=open_stage(p,960,640); pg.evaluate("()=>{window.__still=true;City.dbg().setLevel(0)}")
    for th in ['classic','cny','garden','neon']:
        pg.evaluate("()=>{City.setTheme('%s');City.attract();City.setInsets({top:0,bottom:0,left:0,right:0});City.look('orbit',{near:.8});City.snapCam()}"%th); time.sleep(.35); step(pg,1300); im=grab(pg); O['city'][th]=three2(im,72)
    pg.evaluate("City.setTheme('classic')")
    for d in ['classic','jade','gold','kopi']:
        game3(pg,6); pg.evaluate("()=>{City.setSky('day',true);City.setDice('%s');City.look('follow',{k:0});City.snapCam();City.roll([6,5])}"%d); step(pg,2300); im=grab(pg); O['dice'][d]=im
    im=O['dice']['classic']; im.save('/tmp/artist/r5/dice_raw.png')
    pg.evaluate("()=>{City.hideDice()}"); pg.evaluate(STUDIO)
    OUT={'none':(0,'#2a50fb'),'party':(10,'#fb62cc'),'helmet':(5,'#f88f05'),'crown':(0,'#f88f05'),'orange':(9,'#24924f'),'shades':(3,'#2a50fb'),'army':(2,'#24924f'),'lion':(7,'#f88f05'),'uncle':(1,'#fb62cc'),'koel':(9,'#2a50fb')}
    for o,(t,c) in OUT.items():
        pg.evaluate("([t,c,o])=>{const g=SG.put(t,c,o);SG.s.background=SG.tx('#fff0c0','#ffa21f');SG.s.backgroundIntensity=1.6;g.rotation.y=-.28;g.userData.pose('idle');g.userData.face(o==='shades'?'smug':'happy');const tall=['lion','koel','party','army','helmet'].includes(o);const far={party:3.75,crown:3.4,orange:3.6,koel:3.35,none:3.0,lion:3.2}[o]||(tall?3.1:2.75);SG.c.position.set(0,.8,far);SG.c.lookAt(0,{party:.66,crown:.56,orange:.6,koel:.6,none:.5}[o]||(tall?.58:.47),0)}",[t,c,o]); step(pg,900); O['outfit'][o]=three2(grab(pg),76)
    pg.set_viewport_size({'width':300,'height':300}); pg.evaluate("()=>window.dispatchEvent(new Event('resize'))")
    ext={3:(.47,.4),0:(.4,.4),1:(.4,.36),4:(.4,.4),6:(.42,.44)}; FC=[]
    for t in range(12):
        O['face'][t]={}
        for f in ['neutral','happy','cry']:
            e,y=ext.get(t,(.385,.42)); pg.evaluate("([t,f,e,y])=>{const g=SG.p&&SG.tk===t?SG.p:SG.put(t,'#ffffff','none');SG.tk=t;SG.s.background=SG.tx('#c6ecff','#2f9be6');SG.s.backgroundIntensity=1.55;g.userData.base.visible=false;SG.sh.visible=false;g.rotation.y=.1;g.userData.pose('idle');g.userData.face(f);const d=e*1.0/Math.tan(11*Math.PI/180);SG.c.position.set(0,y*1.14+.12,d);SG.c.lookAt(0,y*1.14,0)}",[t,f,e,y]); step(pg,700)
            if f=='cry': pg.evaluate("([e])=>{const v=new THREE.Vector3();SG.p.updateMatrixWorld(true);SG.p.userData.eyes.getWorldPosition(v);const d=e/Math.tan(11*Math.PI/180);SG.c.position.set(v.x*.9,v.y-.02,d);SG.c.lookAt(v.x*.9,v.y-.09,0)}",[e])
            im=grab(pg).resize((224,224),Image.LANCZOS).convert('RGBA'); m=Image.new('L',(224,224),0); ImageDraw.Draw(m).ellipse([1,1,222,222],fill=255); im.putalpha(m); im=im.resize((112,112),Image.LANCZOS); FC.append(im); O['face'][t][f]=pack(im,62)
    print('ERR',E(pg)); b.close()
    # mini games: played for real by four friends, taken in the middle of the action
    b,pg=open_stage(p,960,640); pg.evaluate("()=>{window.__still=true;City.dbg().setLevel(0)}"); pg.add_script_tag(path='/home/claude/huatah/src/mini.js')
    for m,sec in [('dash',9.0),('chope',7.5),('lohei',13)]:
        pg.evaluate("(m)=>{let d=document.getElementById('mini');if(!d){d=document.createElement('div');d.id='mini';document.body.appendChild(d)}const N=['You','Beng','Mei','Lim'],C=['#2a50fb','#f88f05','#fb62cc','#24924f'];Mini.play(m,{players:[0,3,1,5].map((t,k)=>({token:t,color:C[k],outfit:'none',name:N[k],human:k===0,level:2})),me:0,seed:11,seconds:22})}",m)
        for k in range(int(sec*2)):
            step(pg,500)
            if m=='dash' and k%3==1: pg.evaluate("()=>dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}))"); step(pg,120); pg.evaluate("()=>dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))")
            if m=='lohei' and k>5: pg.evaluate("()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'Space'}));dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}))}")
        im=grab(pg); im=im.crop((40,190,700,630)) if m=='dash' else im.crop((120,60,840,540)) if m=='lohei' else im; O['mini'][m]=three2(im,72); pg.evaluate("Mini.stop()")
    print('ERR2',E(pg)); b.close()
# dice: crop to the dish
D=O['dice']; raw={k:v for k,v in D.items()}
def dish(im):
    w,h=im.size; return im.crop(CROP)
CROP=tuple(json.loads(os.environ.get('CROP','[270,300,690,580]')))
for k,v in raw.items(): D[k]=three2(dish(v),78)
size=lambda d: sum(len(x) if isinstance(x,str) else size(x) for x in d.values())
print('BYTES',{k:size(v) for k,v in O.items()},'total',sum(size(v) for v in O.values()))
js="/* Pictures baked from the real 3D models (by the 3D artist's bake script). Do not edit by hand.\n   Thumbs.city[theme], .dice[id], .outfit[id], .mini[id]: 320 x 213 webp. Thumbs.face[token][neutral|happy|cry]: round, 112 px, see-through outside the circle. */\nvar Thumbs = "+json.dumps(O,separators=(',',':'))+";\nThumbs.theme = Thumbs.city;\n"
open('/tmp/artist/thumbs.js','w').write(js); print('FILE',len(js))
n=len(KEEP); s=Image.new('RGB',(6*324,((n+5)//6)*217+3*116),'#222')
for j,i in enumerate(KEEP): s.paste(i,(j%6*324,j//6*217))
y=((n+5)//6)*217
for j,i in enumerate(FC): s.paste(i,(j//3*150+10,y+j%3*116),i)
s.save('/tmp/artist/r5/thumbs.png')
