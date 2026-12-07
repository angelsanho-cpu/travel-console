/* 모바일 기기 매트릭스(Chromium): 8개 기기 × 다크모드, 앱 안 브라우저 UA, CPU×4·느린 3G, 두 번 톡톡, 오프라인, 시계 경계·LA 시간대, 큰 글씨.
   먼저: python3 -m http.server 8766 --bind 127.0.0.1 &  /  python3 -m http.server 8767 --bind 127.0.0.1 -d chores & */
const {chromium,devices}=require('playwright');
const TC='http://127.0.0.1:8766/index.html', CH='http://127.0.0.1:8767/index.html';
const DEV=['Galaxy S24','Galaxy A55','Galaxy Z Fold 6','Galaxy Tab S9','Pixel 7','iPhone SE (3rd gen)','iPhone 15','iPhone 15 Pro Max'];
const UAS=[' KAKAOTALK 10.8.0',' NAVER(inapp; search; 2000; 12.0.0)',' BAND/10.0.0',' SamsungBrowser/27.0',' Whale/4.29'];
const rows=[];let b;
function dev(n){const d={...devices[n]};delete d.defaultBrowserType;return d;}
async function ctx(n,o={}){const d=dev(n);if(o.ua)d.userAgent=d.userAgent+o.ua;
 return b.newContext({...d,serviceWorkers:'block',timezoneId:o.tz||'Asia/Seoul',locale:'ko-KR',colorScheme:o.dark===false?'light':'dark'});}
async function probe(p){return p.evaluate(()=>({ov:document.documentElement.scrollWidth-innerWidth,
 small:[...document.querySelectorAll('button,select,input')].filter(e=>{if(!e.offsetParent)return false;const t=e.closest('label')||e;const r=t.getBoundingClientRect();return r.width>0&&r.height<44}).map(e=>e.id||e.className||e.tagName).slice(0,4)}));}
async function tcFlow(p){ // 보상 판정
 await p.goto(TC+'#disrupt');await p.waitForTimeout(700);
 await p.selectOption('#compFrom','CDG');await p.selectOption('#compTo','ICN');await p.fill('#compHrs','5');await p.dispatchEvent('#compHrs','change');await p.waitForTimeout(200);
 return (await p.textContent('#compOut')).includes('600');}
async function chFlow(p,dbl){await p.goto(CH);await p.waitForTimeout(300);await p.tap('#go');await p.waitForTimeout(200);
 const N=await p.evaluate(()=>CHORES.N);let taps=0;
 for(let i=0;i<N&&taps<60;i++){const s=await p.locator('.opts button').count();if(!s)break;
  const k=i%5;if(dbl&&i===3){await p.locator(`.opts button[data-k="${k}"]`).dblclick();}else await p.tap(`.opts button[data-k="${k}"]`);taps++;await p.waitForTimeout(160);}
 await p.waitForTimeout(300);return {done:await p.locator('#lk').count()>0,cnt:await p.evaluate(()=>{try{return localStorage.getItem('chores.v2.mine')}catch(e){return null}})};}
(async()=>{b=await chromium.launch();
 const run=async(name,fn)=>{const t0=Date.now();try{const r=await fn();rows.push({name,ms:Date.now()-t0,...r});}catch(e){rows.push({name,fail:e.message.split('\n')[0].slice(0,140)});}};
 // A. 8대 × 두 페이지: 흐름·가로넘침·오류·작은버튼 (다크모드)
 for(const n of DEV){
  await run('TC '+n,async()=>{const c=await ctx(n);const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));const ok=await tcFlow(p);const pr=await probe(p);await c.close();return {ok,...pr,err:er.length};});
  await run('CH '+n,async()=>{const c=await ctx(n);const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));const r=await chFlow(p);const pr=await probe(p);await c.close();return {ok:r.done,...pr,err:er.length};});
 }
 // B. 앱 안 브라우저 UA → 안내 띠
 for(const u of UAS){await run('TC UA'+u,async()=>{const c=await ctx('Galaxy S24',{ua:u});const p=await c.newPage();await p.goto(TC);await p.waitForTimeout(700);const bar=await p.evaluate(()=>!document.getElementById('inAppBar').hidden);const pr=await probe(p);await c.close();return {bar,...pr};});
  await run('CH UA'+u,async()=>{const c=await ctx('Galaxy S24',{ua:u});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));const r=await chFlow(p);await c.close();return {ok:r.done,err:er.length};});}
 // C. 느린 CPU×4 + 느린 3G
 for(const [nm,url,f] of [['TC',TC,tcFlow],['CH',CH,chFlow]]){await run(nm+' slow',async()=>{const c=await ctx('iPhone 15');const p=await c.newPage();p.setDefaultTimeout(120000);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:4});await s.send('Network.enable');await s.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:50*1024,uploadThroughput:20*1024});
  const t=Date.now();await p.goto(url,{waitUntil:'load',timeout:120000});const load=Date.now()-t;const r=await f(p);await c.close();return {load,ok:r===true||r.done};});}
 // D. 두 번 톡톡
 await run('CH double-tap',async()=>{const c=await ctx('Pixel 7');const p=await c.newPage();await p.goto(CH);await p.tap('#go');await p.waitForTimeout(200);
  await p.tap('.opts button[data-k="0"]');await p.waitForTimeout(250);await p.tap('.opts button[data-k="1"]');await p.waitForTimeout(250);
  const before=await p.evaluate(()=>document.querySelector('.cnt').textContent);await p.locator('.opts button[data-k="2"]').dblclick();await p.waitForTimeout(400);
  const after=await p.evaluate(()=>document.querySelector('.cnt').textContent);const st=await p.evaluate(()=>localStorage.getItem(Object.keys(localStorage).find(k=>/chores\.v2\.(t|a)/.test(k)&&localStorage.getItem(k))||''));await c.close();return {before,after,saved:st&&st.slice(0,12)};});
 await run('TC double-tap 보냈어요',async()=>{const c=await ctx('Pixel 7');const p=await c.newPage();await tcFlow(p);const n0=await p.evaluate(()=>PJTC.comp().claims?PJTC.comp().claims.length:null).catch(()=>null);
  const btn=p.locator('#compOut [data-a="sent"], #compOut button:has-text("보냈")').first();const has=await btn.count();if(has){await btn.dblclick();await p.waitForTimeout(400);}
  const n=await p.locator('#compClaims li, #compClaims .v34-claim').count();await c.close();return {has,claims:n};});
 // E. 오프라인 → 다시 연결 → 저장 유지
 await run('TC offline',async()=>{const c=await ctx('Galaxy A55');const p=await c.newPage();await p.goto(TC+'#disrupt');await p.waitForTimeout(700);await c.setOffline(true);
  await p.selectOption('#compFrom','CDG');await p.selectOption('#compTo','ICN');await p.fill('#compHrs','5');await p.dispatchEvent('#compHrs','change');await p.waitForTimeout(200);const off=(await p.textContent('#compOut')).includes('600');
  await c.setOffline(false);await p.reload();await p.waitForTimeout(700);await p.evaluate(()=>{location.hash='disrupt'});await p.waitForTimeout(300);const kept=await p.inputValue('#compHrs');await c.close();return {off,kept};});
 await run('CH offline',async()=>{const c=await ctx('Galaxy A55');const p=await c.newPage();await p.goto(CH);await p.tap('#go');await p.waitForTimeout(200);await c.setOffline(true);
  for(let i=0;i<5;i++){await p.tap('.opts button[data-k="1"]');await p.waitForTimeout(180);}await c.setOffline(false);await p.reload();await p.waitForTimeout(400);const txt=await p.textContent('body');await c.close();return {resume:/이어서|계속|6 \/ 25/.test(txt),snip:txt.replace(/\s+/g,' ').slice(0,80)};});
 // F. 시계 경계 + LA 시간대
 for(const [lab,iso,tz] of [['02:00 KST','2026-12-08T02:00:00+09:00','Asia/Seoul'],['23:59 KST','2026-12-07T23:59:00+09:00','Asia/Seoul'],['LA 23:59','2026-12-07T23:59:00-08:00','America/Los_Angeles']]){
  await run('TC clock '+lab,async()=>{const c=await ctx('iPhone 15',{tz});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.clock.install({time:new Date(iso)});const ok=await tcFlow(p);await p.goto(TC+'#home');await p.waitForTimeout(500);const pr=await probe(p);await c.close();return {ok,err:er.length,ov:pr.ov};});
  await run('CH clock '+lab,async()=>{const c=await ctx('iPhone 15',{tz});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.clock.install({time:new Date(iso)});const r=await chFlow(p);await c.close();return {ok:r.done,err:er.length};});}
 // G. 큰 글씨(200%) 넘침
 for(const [nm,url] of [['TC',TC+'#disrupt'],['CH',CH]]){await run(nm+' big text',async()=>{const c=await ctx('iPhone SE (3rd gen)');const p=await c.newPage();await p.goto(url);await p.waitForTimeout(600);await p.addStyleTag({content:'html{font-size:200%!important;-webkit-text-size-adjust:200%!important}'});await p.waitForTimeout(200);if(nm==='CH'){await p.tap('#go');await p.waitForTimeout(250);}const pr=await probe(p);await c.close();return {ov:pr.ov};});}
 console.log(JSON.stringify(rows));await b.close();})();
