/* 모바일 기기 매트릭스(Chromium): 8개 기기 × 다크모드, 앱 안 브라우저 UA, CPU×4·느린 3G, 두 번 톡톡, 오프라인, 시계 경계·LA 시간대, 큰 글씨.
   먼저: python3 -m http.server 8766 --bind 127.0.0.1 &
   (맞춤도는 작심삼공일 레포로 옮겼습니다 — https://angelsanho-cpu.github.io/jaksim301/chores/) */
const {chromium,devices}=require('playwright');
const TC=process.env.TC_URL||'http://127.0.0.1:8766/index.html';  /* TC_URL로 라이브 1회전 가능 */
const DEV=['Galaxy S24','Galaxy A55','Galaxy Z Fold 6','Galaxy Tab S9','Pixel 7','iPhone SE (3rd gen)','iPhone 15','iPhone 15 Pro Max'];
const UAS=[' KAKAOTALK 10.8.0',' NAVER(inapp; search; 2000; 12.0.0)',' BAND/10.0.0',' SamsungBrowser/27.0',' Whale/4.29'];
const rows=[];let b;
function dev(n){const d={...devices[n]};delete d.defaultBrowserType;return d;}
async function ctx(n,o={}){const d=dev(n);if(o.ua)d.userAgent=d.userAgent+o.ua;
 return b.newContext({...d,serviceWorkers:'block',timezoneId:o.tz||'Asia/Seoul',locale:'ko-KR',colorScheme:o.dark===false?'light':'dark'});}
async function probe(p){return p.evaluate(()=>({ov:document.documentElement.scrollWidth-innerWidth,
 small:[...document.querySelectorAll('button,select,input')].filter(e=>{if(!e.offsetParent)return false;const t=e.closest('label')||e;const r=t.getBoundingClientRect();return r.width>0&&r.height<44}).map(e=>e.id||e.className||e.tagName).slice(0,4)}));}
async function tcFlow(p){ // v3.6.5: 전체 메뉴 → 빠른 환율 시트에서 10,000엔 → 원화
 await p.goto(TC+'#home');await p.waitForTimeout(700);await p.tap('.nav-more');await p.waitForTimeout(250);await p.tap('[data-am-a="qfx"]');await p.waitForTimeout(300);
 await p.selectOption('#qsFxCur','JPY');await p.fill('#qsFxAmt','10000');await p.dispatchEvent('#qsFxAmt','input');await p.waitForTimeout(250);
 const ok=/₩\s?[\d,]{5,}/.test(await p.textContent('#qsFxKrw'));await p.tap('#qsClose');await p.waitForTimeout(200);
 return ok&&await p.evaluate(()=>document.getElementById('qsBackdrop').hidden);}
(async()=>{b=await chromium.launch();
 const run=async(name,fn)=>{const t0=Date.now();try{const r=await fn();rows.push({name,ms:Date.now()-t0,...r});}catch(e){rows.push({name,fail:e.message.split('\n')[0].slice(0,140)});}};
 // A. 8대: 흐름·가로넘침·오류·작은버튼 (다크모드)
 for(const n of DEV){
  await run('TC '+n,async()=>{const c=await ctx(n);const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));const ok=await tcFlow(p);const pr=await probe(p);await c.close();return {ok,...pr,err:er.length};});
 }
 // B. 앱 안 브라우저 UA → 안내 띠
 for(const u of UAS){await run('TC UA'+u,async()=>{const c=await ctx('Galaxy S24',{ua:u});const p=await c.newPage();await p.goto(TC);await p.waitForTimeout(700);const bar=await p.evaluate(()=>!document.getElementById('inAppBar').hidden);const pr=await probe(p);await c.close();return {bar,...pr};});}
 // C. 느린 CPU×4 + 느린 3G
 await run('TC slow',async()=>{const c=await ctx('iPhone 15');const p=await c.newPage();p.setDefaultTimeout(120000);const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:4});await s.send('Network.enable');await s.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:50*1024,uploadThroughput:20*1024});
  const t=Date.now();await p.goto(TC,{waitUntil:'load',timeout:120000});const load=Date.now()-t;const ok=await tcFlow(p);await c.close();return {load,ok};});
 // D. 두 번 톡톡
  await run('TC double-tap 전체 탭',async()=>{const c=await ctx('Pixel 7');const p=await c.newPage();await p.goto(TC);await p.waitForTimeout(700);await p.locator('.nav-more').dblclick();await p.waitForTimeout(400);const open=await p.evaluate(()=>!document.getElementById('amBackdrop').hidden);const n=await p.locator('#amQ').count();await c.close();return {open,inputs:n};});
 // E. 오프라인 → 다시 연결 → 저장 유지
  await run('TC offline',async()=>{const c=await ctx('Galaxy A55');const p=await c.newPage();await p.goto(TC);await p.waitForTimeout(700);await c.setOffline(true);
  await p.tap('.nav-more');await p.waitForTimeout(250);await p.tap('[data-am-a="qfx"]');await p.waitForTimeout(300);await p.fill('#qsFxAmt','5000');await p.dispatchEvent('#qsFxAmt','input');await p.waitForTimeout(250);const off=/₩/.test(await p.textContent('#qsFxKrw'));
  await c.setOffline(false);await p.reload();await p.waitForTimeout(700);const ver=await p.evaluate(()=>window.PJTC&&PJTC.version);await c.close();return {off,ver};});
 // F. 시계 경계 + LA 시간대
 for(const [lab,iso,tz] of [['02:00 KST','2026-12-08T02:00:00+09:00','Asia/Seoul'],['23:59 KST','2026-12-07T23:59:00+09:00','Asia/Seoul'],['LA 23:59','2026-12-07T23:59:00-08:00','America/Los_Angeles']]){
  await run('TC clock '+lab,async()=>{const c=await ctx('iPhone 15',{tz});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));await p.clock.install({time:new Date(iso)});const ok=await tcFlow(p);await p.goto(TC+'#home');await p.waitForTimeout(500);const pr=await probe(p);await c.close();return {ok,err:er.length,ov:pr.ov};});
 }
 // G. 큰 글씨(200%) 넘침
 await run('TC big text',async()=>{const c=await ctx('iPhone SE (3rd gen)');const p=await c.newPage();await p.goto(TC+'#disrupt');await p.waitForTimeout(600);await p.addStyleTag({content:'html{font-size:200%!important;-webkit-text-size-adjust:200%!important}'});await p.waitForTimeout(200);const pr=await probe(p);await c.close();return {ov:pr.ov};});
 console.log(JSON.stringify(rows));await b.close();})();
