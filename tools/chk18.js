// 1.7.2: every popup has a way out. Required choices close to the board and can be reopened from the action bar.
const fs=require('fs');const {Window}=require('happy-dom');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const HTML=fs.readFileSync(__dirname+'/../dist/index.html','utf8');
(async()=>{const win=new Window({width:390,height:844,url:'https://example.test/',settings:{disableJavaScriptFileLoading:true,disableCSSFileLoading:true}});
const errs=[];win.addEventListener('error',e=>errs.push(String(e.error&&e.error.stack||e.message||e)));win.console.error=(...a)=>errs.push(a.join(' '));
win.localStorage.setItem('huat.prefs.v1',JSON.stringify({sound:false,speed:4,tut:0,tips:false,ballot:false}));
win.document.write(HTML);await win.happyDOM.waitUntilComplete();const d=win.document,K=win.__huat,H=K.H;
const M=()=>d.querySelector('#modal'),shown=()=>M().classList.contains('show');
const acts=()=>[...d.querySelectorAll('#acts button')].map(b=>b.textContent.trim()).join(',');
const res=[];const ok=(name,c,extra='')=>{const l=(c?'PASS ':'FAIL ')+name+(extra?' | '+extra:'');res.push(l);console.log(l);};
// How to play on first game: closing with X must still start the game
d.querySelector('#now').click();await sleep(200);
ok('how-to has X',!!d.querySelector('#modal.show .mX'));
d.querySelector('#modal .mX').click();await sleep(300);while(K.busy)await sleep(20);
ok('closing how-to still starts game',!!K.S&&/Roll/.test(acts()),acts()+' modal:'+(shown()?M().textContent.slice(0,80):'none'));
const S=K.S;const settle=async()=>{let t=0;while(K.busy&&t<300){await sleep(20);t++;}};
const reset=()=>{if(shown())d.querySelector('#modal').innerHTML='';M().classList.remove('show');S.turn=0;S.players[0].cash=8000;};
// required choice helper
async function need(name,setup,reopenKey){
  await settle();reset();setup();K.renderAll();K.next();await sleep(60);
  const look=d.querySelector('#modal.show .lookB');
  ok(name+': sheet open with Look at the board',shown()&&!!look);
  if(!look)return;
  look.click();await sleep(40);
  const msg=d.querySelector('#msg .tx').textContent;
  const rb=d.querySelector('#acts [data-k="'+reopenKey+'"]');
  ok(name+': closes to board, comeback button',!shown()&&!!rb&&/Still your choice/.test(msg),msg+' | '+acts()+' | busy '+K.busy+' phase '+S.phase+' turn '+S.turn);
  if(rb&&reopenKey!=='grab'){rb.click();await sleep(60);ok(name+': reopens',shown());}
  M().dispatchEvent(new win.MouseEvent('click',{bubbles:true}));await sleep(30);
  ok(name+': tap outside also closes',!shown());
}
const unowned=H.SQ.find(q=>q.type==='prop'&&S.own[q.i]===-1).i;
reset();S.phase='buy';S.players[0].pos=unowned;K.renderAll();K.next();await sleep(60);
ok('Buy: sheet has X',shown()&&!!d.querySelector('#modal .mX'));d.querySelector('#modal .mX').click();await sleep(40);
ok('Buy: X closes to board with Details',!shown()&&!!d.querySelector('#acts [data-k="offer"]')&&/Still your choice/.test(d.querySelector('#msg .tx').textContent),acts());
d.querySelector('#acts [data-k="offer"]').click();await sleep(60);ok('Buy: reopens',shown());reset();
await need('Ang bao pick',()=>{S.phase='pick';S.pick={p:0,prizes:[100,200,300]};},'pick');
await need('Not enough cash',()=>{S.phase='debt';S.players[0].cash=10;S.debt={p:0,amt:900,to:-1,reason:'a test'};},'debt');
const gi=H.KOPI.findIndex(c=>c.act[0]==='lobang');
await need('Lobang gamble',()=>{S.phase='gamble';S.gamble={p:0,idx:gi,cost:H.KOPI[gi].act[1],prize:H.KOPI[gi].act[2],chance:H.KOPI[gi].act[3],half:false};},'gamble');
await need('MRT breakdown',()=>{S.phase='stall';},'grab');
await need('Auction',()=>{S.phase='auction';S.auc={i:unowned,bid:0,lead:-1,in:[0,1,2],at:0,back:'end'};},'auction');
await need('COE bid',()=>{S.phase='coe';S.coe={order:[0,1,2],at:0,bids:{},back:'roll'};},'coe');
await need('Deal offer',()=>{const mine=H.SQ.find(q=>q.type==='prop'&&S.own[q.i]===-1).i;S.own[mine]=1;S.phase='deal';S.turn=1;S.proposal={from:1,to:0,give:[mine],get:[],cashGive:0,cashGet:500,back:'end'};},'offer');
// optional sheets with X
async function opt(name,open){ reset();S.phase='end';S.again=false;K.renderAll();await sleep(30);await open();await sleep(60);
  const x=d.querySelector('#modal.show .mX');ok(name+': has X',!!x);if(x){x.click();await sleep(30);ok(name+': X closes',!shown());}}
await opt('Menu',()=>d.querySelector('#bMenu').click());
await opt('Property',()=>d.querySelector('#acts [data-k="prop"]').click());
await opt('Trade',()=>d.querySelector('#acts [data-k="trade"]').click());
await opt('Square details',()=>d.querySelector('#c'+unowned).click());
S.players[0].sabs=['father'];
await opt('Sabotage',()=>{const b=d.querySelector('#acts [data-k="sab"]');if(b)b.click();});
// Property opened from Buy: X goes back to the buy sheet
reset();S.phase='buy';S.players[0].pos=unowned;S.players[0].cash=10;K.renderAll();K.next();await sleep(40);
const mg=d.querySelector('#modal #mg');if(mg){mg.click();await sleep(40);d.querySelector('#modal .mX').click();await sleep(40);ok('Property from Buy: X returns to buy sheet',shown()&&!!d.querySelector('#modal #yes'));}else ok('Property from Buy: button',false,'no #mg');
reset();
// Game over: Look at the board then back
S.players.forEach((p,k)=>{if(k)p.out=true;});S.stats=S.stats||[];S.stats[1]=Object.assign(S.stats[1]||{},{bought:1});S.phase='over';S.winner=0;K.next();await sleep(200);
const lk=d.querySelector('#modal.show .sheet.over .lookB');ok('Game over: Look at the board',!!lk);
if(lk){lk.click();await sleep(30);ok('Game over: board shows, pill to come back',M().classList.contains('peek')&&!!d.querySelector('.peekPill'));
  d.querySelector('.peekPill').click();await sleep(30);ok('Game over: results back',!M().classList.contains('peek')&&!!d.querySelector('#modal.show .sheet.over #again'));
  ok('Game over: no leftover Back to results button',!d.querySelector('.peekPill'));
  d.querySelector('#modal .lookB').click();await sleep(30);ok('Game over: Look works a second time',M().classList.contains('peek')&&d.querySelectorAll('.peekPill').length===1);
  d.querySelector('.peekPill').click();await sleep(30);}
const mm=d.querySelector('#modal.show #set');ok('Game over: Main menu button',!!mm&&mm.textContent.trim()==='Main menu',mm&&mm.textContent);
// bankrupt roasts read right
{const lines=[...d.querySelectorAll('#modal .sheet.over .list > *')].map(x=>x.textContent.replace(/\s+/g,' ').trim());console.log(lines.join('\n'));}
mm.click();await sleep(100);ok('Main menu goes home',!shown()&&!!d.querySelector('#now')&&!K.S,'S '+!!K.S);
console.log('FAILS',res.filter(r=>r.startsWith('FAIL')).length);
console.log('errs',errs.filter(x=>!/fonts/.test(x)).slice(0,5));process.exit(0);})();
