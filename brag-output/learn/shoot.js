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
let g;const cues=[];let recording=false,f=0;await p.exposeFunction('__cue',(n)=>{if(recording&&f<109*B)cues.push([f,n])});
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

const ids=['founder','oldmoney','research','banker','credit','fx','valuation','pe','fund','cfo'];
const won=n=>Object.fromEntries(ids.slice(0,n).map(i=>[i,{time:3e5,stars:3}])),trained=Object.fromEntries(['basics',...ids].map(i=>[i,true]));
const noPow=()=>g.evaluate(()=>document.querySelectorAll('.pow').forEach(x=>x.remove()));
const fillR=async()=>{await noPow();await click('#fillR')};
// Enter answers off camera. skip(r,c) leaves a cell for the camera.
const solve=async(src,skip)=>{const sol=await g.evaluate((src)=>{const s=MC.buildLevel(new Function('return '+src)());return s.order.map(k=>{const c=s.cells.get(k);return[c.r,c.c,c.sol]})},src);
 for(const[r,c,x]of sol){if(skip(r,c))continue;const ok=await g.evaluate((r,c)=>document.querySelector(`td[data-r="${r}"][data-c="${c}"]`).classList.contains('st-ok'),r,c);if(ok)continue;await sel(r,c);await type(x);await key('Enter');await adv(16)}};
const nums=()=>g.evaluate(()=>[...document.querySelector('#hud').innerText.matchAll(/(\d+) of (\d+) built/g)].map(x=>+x[1]));
// Start a fight, build up to a point, then wait off camera for the rival to say something worth filming.
const race=async(i,skip,line,foe)=>{recording=false;rate=1;await open('#story-'+(i+1),story({trained,beaten:won(i),stage:i}));await click('#sceneDlg [data-act=skip]');for(let k=0;k<5;k++){await real(60);await adv(50)}await click('#introDlg [data-act=go]');await real(120);if(!line)return;
 for(let k=0;k<30;k++)await adv(200);await solve(`MC.story.level(${i},MC.todayStr())`,skip);
 let n=0;while((await nums())[1]<foe&&n++<5000)await adv(400);
 const said=()=>g.evaluate((re)=>[...document.querySelectorAll('.notif:not(.out)')].map(x=>x.innerText).find(x=>new RegExp(re).test(x)),line);
 n=0;while(!(await said())&&n++<3000)await adv(200);await g.evaluate(()=>{const n=[...document.querySelectorAll('.notif')];n.slice(1).forEach(x=>x.remove())});await noPow();
 console.log(ids[i],'built',await nums(),(await said()||'NO LINE').replace(/\n/g,' | '))};
// 1 learn
on(18,async()=>{recording=false;await open('#train-basics',story({trained:{}}));await click('#coach [data-act=next]');await adv(400);await sel(6,1);recording=true});
typed(22,'=B3*B4',1.6);on(23.9,()=>sel(6,1,3));on(24.8,()=>click('#fillR'));on(27,()=>click('#coach [data-act=next]'));
on(28.5,()=>sel(7,1));typed(30.5,'640',3);
on(36,async()=>{recording=false;await open('#train-valuation',story({trained,beaten:won(6),stage:6}));for(let k=0;k<2;k++){await click('#coach [data-act=next]');await adv(300)}await solve("MC.training.lesson('valuation')",(r)=>r>=16);for(let k=0;k<8;k++)await adv(200);await sel(16,1);recording=true});
typed(40.5,'=1/(1+$B$11)^B15',1.6);on(41.3,()=>sel(16,1,3));on(42,()=>click('#fillR'));
// 2 practise
on(54,async()=>{await race(2);recording=true;rate=2.05});
on(58,async()=>{await race(2,(r,c)=>r>8||(r===8&&c>=8),'Margo',12);await sel(8,9);recording=true});
typed(61.5,'=MEDIAN(J3:J8)',1.6);
on(64,async()=>{await race(4,(r)=>r>=23,'OPENING',18);await sel(23,1);recording=true});
typed(67,'=MIN(B23*$B$8,B18-B22)',1.2);on(67.6,()=>sel(23,1,5));on(68.5,fillR);
on(70,async()=>{await race(5,(r)=>r>=10,'Rex',0);await sel(10,1);recording=true});
typed(73.5,'=IF(B5=1,1/B3,B3)',1.3);on(74,()=>sel(10,1,4));on(74.8,fillR);
on(76,async()=>{await race(7,(r)=>r===39,'leverage|dividend|jet ski',32);await sel(39,1);recording=true});
typed(82,'=B39^(1/B12)-1',2);
// 3 characters
on(86,async()=>{recording=false;const at=()=>g.evaluate(()=>document.querySelector('#sceneDlg .line')?.textContent||'');let n=0;while(!/^Grand/.test(await at())&&n++<60){if(await g.evaluate(()=>document.querySelector('#sceneDlg').open))await click('#sceneDlg .line');await adv(120)}console.log('scene',n,await at());recording=true;rate=1.1});
on(93,async()=>{recording=false;rate=1;await open('#desk',story({trained,beaten:won(6),stage:6,box:[{id:'kumar1',at:6},{id:'scout2',at:6}]}));for(let k=0;k<20;k++)await adv(1000);await adv(400);recording=true});
on(97,()=>g.evaluate(()=>{const m=document.querySelector('[data-mail^="side:taunt"]');if(!m)throw Error('no taunt');m.click()}));
// 4 improve
on(101,async()=>{recording=false;const d=k=>{const x=new Date(Date.now()-k*864e5);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`};const s=JSON.parse(story({trained}));s.daily=Object.fromEntries([1,2,3,4].map(k=>[d(k),{time:4e5,stars:2}]));
 await open('#daily',JSON.stringify(s));if(await g.evaluate(()=>document.querySelector('#play').hidden))await click('#daily .btn.primary');await adv(200);await click('#introDlg [data-act=go]');await real(80);
 const last=await g.evaluate(()=>{const L=MC.daily(MC.todayStr()),s=MC.buildLevel(L),c=s.cells.get(s.order[s.order.length-1]);return{r:c.r,c:c.c,sol:c.sol,par:L.par}});
 await solve('MC.daily(MC.todayStr())',(r,c)=>r===last.r&&c===last.c);await adv(last.par*820);await sel(last.r,last.c);await type(last.sol);console.log('daily',last);recording=true});
on(102.5,()=>key('Enter'));
const N=124*B;let ff;
if(FULL){ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-framerate','30','-c:v','png','-i','-','-c:v','libx264','-crf','14','-preset','medium','-pix_fmt','yuv420p',W+'/silent.mp4'],{stdio:['pipe','inherit','inherit']})}
fs.mkdirSync(W+'/stills',{recursive:true});
for(f=0;f<N;f++){
 if(at[f])for(const e of at[f]){try{await e()}catch(x){throw Error('frame '+f+' beat '+f/B+': '+x.stack)}}
 if(g)await adv(FR*rate);
 await p.evaluate(f=>render(f),FULL&&f===0?(52*B):f);
 if(FULL&&f===0)await p.screenshot({path:W+'/poster.jpg',type:'jpeg',quality:95});
 if(FULL){const s=await p.screenshot({type:'png',optimizeForSpeed:true});if(!ff.stdin.write(s))await new Promise(r=>ff.stdin.once('drain',r))}
 else if(STILLS.has(f))await p.screenshot({path:`${W}/stills/${String(f).padStart(4,'0')}.png`});
}
if(ff){ff.stdin.end();await new Promise(r=>ff.on('close',r))}
fs.writeFileSync(W+'/cues.json',JSON.stringify(cues));console.log('cues',cues.length,'errors',errs);
}finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
