// 2.0: the 4D pool draw and the jackpot drop show on screen without errors.
const fs=require('fs');const {Window}=require('happy-dom');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const HTML=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
(async()=>{const win=new Window({width:390,height:844,url:'https://example.test/',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
const errs=[];win.addEventListener('error',e=>errs.push(String(e.error&&e.error.stack||e.message||e)));win.console.error=(...a)=>errs.push(a.join(' '));
win.localStorage.setItem('huat.prefs.v1',JSON.stringify({sound:false,speed:4,tut:0,tips:false,ballot:false,done:1}));
win.document.write(HTML);await win.happyDOM.waitUntilComplete();const d=win.document,K=win.__huat,H=K.H;
const res=[];const ok=(n,c,x='')=>{const l=(c?'PASS ':'FAIL ')+n+(x?' | '+x:'');res.push(l);console.log(l);};
d.querySelector('#now').click();
for(let n=0;n<400&&!(K.S&&d.querySelector('#acts [data-k="luck"]'));n++){const b=d.querySelector('#modal.show .mX')||d.querySelector('#modal.show button');if(b)b.click();await sleep(10);}
ok('game started',!!K.S);
const settle=async()=>{let t=0;while(K.busy&&t<800){await sleep(10);t++;}};
const closeAll=async()=>{for(let n=0;n<50;n++){const b=d.querySelector('#modal.show #ok')||d.querySelector('#modal.show .mX');if(!b)break;b.click();await sleep(20);}};
await closeAll();
// 1) a 4D draw that the player wins, and one the bank rolls over
for(const want of ['win','roll']){
  let seed=1,found=null;
  for(;seed<3000;seed++){const c=JSON.parse(JSON.stringify(K.S));c.seed=seed;c.coe=null;c.luck.drawn=0;c.luck.tix={0:'1234',1:'7777'};c.luck.pool=900;c.round=3;c.turn=c.players.length-1;c.phase='end';
    const e=H.endTurn(c).find(x=>x.t==='fourDraw');if(e&&(want==='roll'?e.rolled:e.res[0].win>0)){found=seed;break;}}
  await settle();await closeAll();await settle();K.S.coe=null;K.S.phase='end';const cash0=K.S.players[0].cash;

  K.act((s)=>{s.coe=null;s.luck.drawn=0;s.seed=found;s.luck.tix={0:'1234',1:'7777'};s.luck.pool=900;s.round=3;s.turn=s.players.length-1;s.phase='end';return H.endTurn(s);});
  let saw=false;for(let n=0;n<600;n++){if(d.querySelector('.fourDraw')){saw=true;break;}await sleep(10);}
  ok('4D draw sheet shows ('+want+')',saw);
  for(let n=0;n<600&&!(d.querySelector('.fourDraw #ok')&&d.querySelector('.fourDraw #ok').style.visibility==='');n++)await sleep(10);
  const h=d.querySelector('.fourDraw h2'),rows=[...d.querySelectorAll('.fourDraw .tk4 .res')].map(x=>x.textContent);
  ok('draw result text ('+want+')',want==='win'?/take the pool/.test(h.textContent)&&rows[0].startsWith('+$'):/rolls over/.test(h.textContent),h.textContent+' | '+rows.join(', '));
  ok('bank row shown ('+want+')',!!d.querySelector('.fourDraw .tk4.bank'));
  const okb=d.querySelector('.fourDraw #ok');if(okb)okb.click();await settle();await closeAll();
  if(want==='win')ok('pool paid to the player',K.S.players[0].cash>cash0,(K.S.players[0].cash-cash0)+'');
}
// 2) a jackpot drop for the player
await closeAll();await settle();
K.S.turn=0;K.S.phase='roll';K.S.players[0].luckOn=true;K.renderAll();K.S.players[0].spins=1;K.S.players[0].jail=false;K.S.luck.pot=3600;K.S.luck.mark=3000;K.S.players[0].cash=20000;
const c0=K.S.players[0].cash;
d.querySelector('#acts [data-k="luck"]')?.click();await sleep(30);
d.querySelector('[data-bet="800"]').click();d.querySelector('#spin').click();
let jack=false;for(let n=0;n<800;n++){const m=d.querySelector('.cabM');if(m&&/JACKPOT/.test(m.textContent))jack=true;if(jack&&!K.busy)break;await sleep(10);}
await settle();
ok('jackpot drop shows',jack);
ok('jackpot paid in full for $800k',K.S.players[0].cash===c0-800+3600,(K.S.players[0].cash-c0)+'');
ok('pot starts again',K.S.luck.pot===H.POT_START&&K.S.luck.mark>=H.POT_START&&K.S.luck.mark<=H.POT_CAP,K.S.luck.pot+' / '+K.S.luck.mark);
ok('no errors',!errs.length,errs.slice(0,3).join(' || '));
console.log('FAILS',res.filter(l=>l.startsWith('FAIL')).length);process.exit(0);})().catch(e=>{console.error(e);process.exit(1);});
