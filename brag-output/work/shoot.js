const puppeteer=require('/private/tmp/claude-501/s/715540805891/scratchpad/node_modules/puppeteer-core'),{spawn}=require('child_process'),fs=require('fs'),http=require('http'),path=require('path');
const PUB=path.resolve(__dirname,'../../public'),W=__dirname,FULL=process.argv[2]==='full',STILLS=new Set((process.argv[3]||'').split(',').map(Number));
const TY={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const u=q.url.split(/[?#]/)[0],f=u==='/director.html'?path.join(W,'director.html'):path.join(PUB,u==='/'?'index.html':path.normalize(u));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404).end();return}r.writeHead(200,{'Content-Type':TY[path.extname(f)]||'application/octet-stream'}).end(d)})}).listen(5231);
const real=ms=>new Promise(r=>setTimeout(r,ms)),B=12,FR=1000/30;
(async()=>{
const b=await puppeteer.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:'new'});
try{
const p=await b.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));await p.setViewport({width:1920,height:1080});
await p.evaluateOnNewDocument(fs.readFileSync(W+'/clock.js','utf8'));await p.setRequestInterception(true);p.on('request',r=>r.url().endsWith('/audio.js')?r.respond({contentType:'text/javascript',body:"MC.audio={sfx:(n)=>top.__cue(n),music(){},setLevel(){}};"}):r.continue());
const U='http://localhost:5231/';await p.goto(U+'director.html');await real(400);
await p.evaluate(async()=>{await MC.loadCast();await document.fonts.load('20px "Press Start 2P"');await document.fonts.load('20px VT323');setup()});
let g;const cues=[];let recording=false,f=0;await p.exposeFunction('__cue',(n)=>{if(recording&&f<960)cues.push([f,n])});
const open=async(hash,save)=>{await p.evaluate((h,s)=>{localStorage['modelcraft.v1']=s;document.querySelector('#game').src='about:blank'},hash,save);await real(80);await p.evaluate((h)=>{document.querySelector('#game').src='/index.html'+h},hash);await real(700);
 g=p.frames().find(x=>x.url().includes('index.html'));await adv(300);await real(150);await adv(300)};
const adv=ms=>g.evaluate(m=>__adv(m),ms);
const click=s=>g.evaluate(s=>{const e=document.querySelector(s);if(!e)throw Error('no '+s);e.click()},s);
const sel=(r,c,c2)=>g.evaluate((r,c,c2)=>{const ev=(t,r,c,x={})=>document.querySelector(`td[data-r="${r}"][data-c="${c}"]`).dispatchEvent(new MouseEvent(t,{bubbles:true,cancelable:true,button:0,buttons:1,...x}));ev('mousedown',r,c);window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));if(c2){ev('mousedown',r,c2,{shiftKey:true});document.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));window.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}))}window.focus();document.querySelector('#gridWrap').focus({preventScroll:true})},r,c,c2);
const key=k=>p.keyboard.press(k),type=s=>p.keyboard.type(s);
const beaten=JSON.stringify;
const story=(o)=>beaten({sound:'all',story:{v:3,intro:true,trained:{basics:true,founder:true},beaten:{},losses:{},read:{},champion:false,box:[],stage:0,...o}});
// ---- events: at[frame] = async fn
const at={};const on=(beat,fn)=>{const k=Math.round(beat*B);(at[k]=at[k]||[]).push(fn)};
const typed=(end,str,v=1.3)=>{const n=str.length,s=Math.round(end*B)-Math.ceil(n*v)-2;[...str].forEach((c,i)=>{const k=s+Math.floor(i*v);(at[k]=at[k]||[]).push(async()=>{await type(c);if(recording)cues.push([f,'key'])})});on(end,()=>key('Enter'))};
let rate=1;
on(28,async()=>{recording=false;await open('#train-basics',story({trained:{}}));await click('#coach [data-act=next]');await adv(400);await sel(6,1);recording=true});
typed(31,'=B3*B4');on(32.8,()=>sel(6,1,3));on(33,()=>click('#fillR'));on(35.2,()=>click('#coach [data-act=next]'));on(35.5,()=>sel(7,1));typed(37,'=B3*B5');on(38.8,()=>sel(7,1,3));on(39,()=>click('#fillR'));
on(40,async()=>{recording=false;await open('#story-1',story({}));await click('#sceneDlg [data-act=skip]');for(let i=0;i<5;i++){await real(60);await adv(50)}await click('#introDlg [data-act=go]');await real(120);recording=true;rate=1100/800});
on(42,()=>{rate=1.5});on(45,()=>{rate=1.15});on(46,async()=>{rate=1;await sel(11,1)});
typed(48,'=B11*B4');on(48.2,()=>sel(12,1));typed(50,'=B11+B3-B12');on(50.2,()=>sel(10,2));typed(51,'=B13');
on(51.5,()=>sel(10,2,4));on(52,()=>g.evaluate(()=>document.querySelectorAll('.pow').forEach(x=>x.remove())).then(()=>click('#fillR')));on(52.5,()=>sel(11,1,4));on(53,()=>g.evaluate(()=>document.querySelectorAll('.pow').forEach(x=>x.remove())).then(()=>click('#fillR')));on(53.5,()=>sel(12,1,4));on(54,()=>g.evaluate(()=>document.querySelectorAll('.pow').forEach(x=>x.remove())).then(()=>click('#fillR')));
on(54.3,()=>sel(14,1));typed(55.6,'=B13*B5');
on(56,async()=>{recording=false;
 const sol=await g.evaluate(()=>{const s=MC.buildLevel(MC.story.level(0,MC.todayStr()));return s.targets.map(k=>{const c=s.cells.get(k);return[c.r,c.c,c.sol]})});
 for(let pass=0;pass<3;pass++)for(const[r,c,x]of sol.slice(0,-2)){const ok=await g.evaluate((r,c)=>document.querySelector(`td[data-r="${r}"][data-c="${c}"]`).classList.contains('st-ok'),r,c);if(ok)continue;await sel(r,c);await type(x);await key('Enter');await adv(16)}
 const foe=()=>g.evaluate(()=>+(document.querySelector('#hud').innerText.match(/(\d+) of 38 built/g)||[])[1]?.match(/\d+/)[0]);
 let n=0;while((await foe())<30&&n++<4000)await adv(1000);await adv(8000);while((await foe())<32&&n++<6000)await adv(100);console.log('rival at',await foe(),'steps',n);
 await sel(26,1);recording=true});
typed(57.5,'=E23/B26');on(57.6,()=>sel(27,1));typed(60,'=SUM(B9:E9)/SUM(B3:E3)',1);
on(60.2,()=>{rate=.9});
on(64,async()=>{recording=false;rate=1;const box=['landlord1','scout1','landlord2','kumar1','mom1','landlord3','food1'].map((id,i)=>({id,at:i<4?0:1}));await open('#desk',story({beaten:{founder:{time:3e5,stars:3}},box,stage:1}));recording=true});
on(65,async()=>{await g.evaluate(()=>{const m=[...document.querySelectorAll('[data-mail^="side:"]')].find(x=>/War/.test(x.innerText));m.click()})});
on(71,async()=>{await click('[data-mail="side:scout1"]')});
on(75,async()=>{await g.evaluate(()=>document.querySelector('#desk [data-act=train][data-id]').click());});
on(77,()=>click('#coach [data-act=next]'));
const N=92*B;let ff;
if(FULL){ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','png','-i','-','-c:v','libx264','-crf','14','-preset','medium','-pix_fmt','yuv420p',W+'/silent.mp4'],{stdio:['pipe','inherit','inherit']})}
fs.mkdirSync(W+'/stills',{recursive:true});
for(f=0;f<N;f++){
 if(at[f])for(const e of at[f]){try{await e()}catch(x){throw Error('frame '+f+' beat '+f/B+': '+x.stack)}}
 if(g)await adv(FR*rate);
 await p.evaluate(f=>render(f),FULL&&f===0?180:f);
 if(FULL&&f===0)await p.screenshot({path:W+'/../brag.jpg',type:'jpeg',quality:95});
 if(FULL){const s=await p.screenshot({type:'png',optimizeForSpeed:true});if(!ff.stdin.write(s))await new Promise(r=>ff.stdin.once('drain',r))}
 else if(STILLS.has(f))await p.screenshot({path:`${W}/stills/${String(f).padStart(4,'0')}.png`});
}
if(ff){ff.stdin.end();await new Promise(r=>ff.on('close',r))}
fs.writeFileSync(W+'/cues.json',JSON.stringify(cues));console.log('cues',cues.length,'errors',errs);
}finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
