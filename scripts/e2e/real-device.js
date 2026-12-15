/* 실기기 점검 — 같은 흐름을 두 방식으로 돌린다.
   1) 로컬(기본): Playwright로 아이폰15·갤럭시 화면을 흉내 내 선택자·흐름을 맞춘다. 전체 검사(test_all.js)에 포함.
        node scripts/e2e/real-device.js                (8766 정적 서버 필요 — test_all.js가 켜 줌)
   2) BrowserStack 실기기: 아이폰15 사파리(iOS 17) → 갤럭시 S23 크롬, 순서대로 1대씩.
        BS=1 TC_BASE=https://angelsanho-cpu.github.io/travel-console/ node scripts/e2e/real-device.js
      - 키는 코드·명령에 넣지 않는다. 환경의 network secret(hub-cloud.browserstack.com, Authorization: Basic)으로 프록시가 붙인다.
        (BROWSERSTACK_USERNAME·BROWSERSTACK_ACCESS_KEY 환경변수가 있으면 그것을 쓴다)
      - 결제·플랜 변경 없음. 세션은 기기마다 1개, 끝나면 바로 닫는다.
   흐름: 여행 전 첫 화면(정리·더 보기) → 약사 안전에서 일본 + 콘택콜드 → 🟡 함량 확인 필요
         → /japan-medicine/ → 앱 열기 버튼 → 약국 모드. 화면마다 가로 넘침·JS 오류 0, 스크린샷 3장.
   데이터: 서버에 아무것도 보내지 않는다(후기·문의 안 누름). 기기 안 localStorage만 쓰고 끝에 지운다.
   결과: 스크린샷은 $TMPDIR/tc-real-device/ , 종료 코드 0 = 통과 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const BS = process.env.BS === '1';
const BASE = (process.env.TC_BASE || 'http://127.0.0.1:8766/').replace(/\/?$/, '/');
const OUT = path.join(os.tmpdir(), 'tc-real-device');
fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const TARGETS = BS ? [
  { lab: '아이폰15 사파리(iOS 17)', caps: { browserName: 'safari', 'bstack:options': { deviceName: 'iPhone 15', osVersion: '17', realMobile: 'true' } } },
  { lab: '갤럭시 S23 크롬', caps: { browserName: 'chrome', 'bstack:options': { deviceName: 'Samsung Galaxy S23', osVersion: '13.0', realMobile: 'true' } } }
] : [
  { lab: '아이폰15 흉내(로컬)', pw: 'iPhone 15' },
  { lab: '갤럭시 흉내(로컬)', pw: 'Galaxy S24' }
];

/* ── 드라이버 두 가지: 같은 5가지 동작 ── */
async function pwDriver(devName) {
  const { chromium, devices } = require('playwright');
  const b = await chromium.launch();
  const d = { ...devices[devName] }; delete d.defaultBrowserType;
  const c = await b.newContext({ ...d, locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block' });
  const p = await c.newPage();
  return {
    goto: async u => { await p.goto(u); },
    js: async (code, ...args) => p.evaluate(new Function('args', code), args),
    click: async css => { await p.locator(css).first().click(); },
    type: async (css, t) => { await p.locator(css).first().fill(''); await p.locator(css).first().type(t); },
    shot: async f => { await p.screenshot({ path: f }); },
    close: async () => { await b.close(); }
  };
}
async function bsDriver(caps) {
  const HUB = 'https://hub-cloud.browserstack.com/wd/hub';
  const H = { 'content-type': 'application/json' };
  if (process.env.BROWSERSTACK_USERNAME && process.env.BROWSERSTACK_ACCESS_KEY) {
    H.authorization = 'Basic ' + Buffer.from(process.env.BROWSERSTACK_USERNAME + ':' + process.env.BROWSERSTACK_ACCESS_KEY).toString('base64');
  }
  const call = async (m, u, body) => {
    const r = await fetch(HUB + u, { method: m, headers: H, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let v; try { v = JSON.parse(t).value; } catch (e) { v = t; }
    if (!r.ok) throw new Error(`WebDriver ${m} ${u} → ${r.status} ${JSON.stringify(v).slice(0, 300)}`);
    return v;
  };
  caps['bstack:options'] = Object.assign({ projectName: 'travel-console', buildName: 'real-device ' + new Date().toISOString().slice(0, 10), sessionName: 'pre-launch check' }, caps['bstack:options']);
  const s = await call('POST', '/session', { capabilities: { alwaysMatch: caps } });
  const S = '/session/' + s.sessionId;
  /* 실기기는 W3C 키 대신 옛 'ELEMENT' 키로 돌려줄 때가 있다 */
  const el = async css => { const v = await call('POST', S + '/element', { using: 'css selector', value: css }); const id = v && (v['element-6066-11e4-a952-4ae47e7cdd2c'] || v.ELEMENT); if (!id) throw new Error('요소 없음: ' + css + ' ' + JSON.stringify(v).slice(0, 120)); return id; };
  return {
    goto: async u => { await call('POST', S + '/url', { url: u }); },
    js: async (code, ...args) => call('POST', S + '/execute/sync', { script: 'return (function(args){' + code + '})(arguments[0]);', args: [args] }),
    /* 사람처럼: 먼저 화면 가운데로 가져온 뒤 누른다(아래쪽 고정 탭 막대에 가려진 자리를 누르지 않게) */
    click: async css => { const e = await el(css); await call('POST', S + '/execute/sync', { script: 'var x=document.querySelector(arguments[0]); if(x) x.scrollIntoView({block:"center"}); return true;', args: [css] }); await sleep(600);
      try { await call('POST', S + '/element/' + e + '/click', {}); }
      catch (err) { if (!/intercepted/.test(err.message)) throw err; const who = await call('POST', S + '/execute/sync', { script: 'var r=document.querySelector(arguments[0]).getBoundingClientRect(); var t=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2); return {y:Math.round(r.top), h:innerHeight, top:t?(t.id||t.className||t.tagName):null};', args: [css] }); throw new Error('가려서 못 누름 ' + css + ' ' + JSON.stringify(who)); } },
    /* 입력 뒤 키보드가 닫히며 화면이 움직이는 순간에 탭하면 빗나간다(작심 실기기 점검에서 확인) → blur + 1.5초 */
    type: async (css, t) => { const e = await el(css); await call('POST', S + '/element/' + e + '/clear', {}); await call('POST', S + '/element/' + e + '/value', { text: t }); await call('POST', S + '/execute/sync', { script: 'document.activeElement && document.activeElement.blur(); return true;', args: [] }); await sleep(1500); },
    shot: async f => { const b64 = await call('GET', S + '/screenshot'); fs.writeFileSync(f, Buffer.from(b64, 'base64')); },
    close: async () => { await call('DELETE', S).catch(() => {}); },
    mark: async (ok, why) => call('POST', S + '/execute/sync', { script: 'browserstack_executor: ' + JSON.stringify({ action: 'setSessionStatus', arguments: { status: ok ? 'passed' : 'failed', reason: String(why).slice(0, 250) } }), args: [] }).catch(() => {})
  };
}

/* ── 흐름 ── */
const HOOK = "if(!window.__e){window.__e=[];addEventListener('error',function(e){__e.push(String(e.message))});addEventListener('unhandledrejection',function(e){__e.push('rej:'+String(e.reason))});} return true;";
const OV = 'return document.documentElement.scrollWidth - innerWidth;';
async function flow(d, lab, ok) {
  const tag = lab.replace(/[^\w가-힣]+/g, '_');
  /* 1) 여행 전 첫 화면 */
  await d.goto(BASE + 'index.html#home'); await sleep(2500); await d.js(HOOK);
  const h = await d.js("var P=document.getElementById('panel-home'),m=document.getElementById('v362More');return {ver:window.PJTC&&PJTC.version,pre:P.classList.contains('v362-pre'),more:!m.hidden,mh:Math.round(m.getBoundingClientRect().height),ov:document.documentElement.scrollWidth-innerWidth,iw:innerWidth};");
  ok(h.ver && h.pre && h.more, lab + ' 첫 화면: 여행 전 정리 + 더 보기 버튼', h);
  ok(h.ov <= 0, lab + ' 첫 화면 가로 넘침 없음', h.ov);
  ok(h.mh >= 44, lab + ' 더 보기 버튼 44px 이상', h.mh);
  await d.shot(path.join(OUT, tag + '-1-home.png'));
  await d.click('#v362More'); await sleep(500);
  const o = await d.js("return {open:getComputedStyle(document.getElementById('hkitCard')).display!=='none',ov:document.documentElement.scrollWidth-innerWidth};");
  ok(o.open && o.ov <= 0, lab + ' 더 보기 → 집 상비약 펼침', o);
  /* 2) 약사 안전: 일본 + 콘택콜드 */
  await d.js("location.hash='safe'; return true;"); await sleep(900);
  await d.js("var s=document.getElementById('mkCountry');s.value='JP';s.dispatchEvent(new Event('change',{bubbles:true}));return s.value;"); await sleep(300);
  await d.type('#mkName', '콘택콜드'); await sleep(200);
  await d.click('#mkAdd'); await sleep(900);
  const m = await d.js("var L=document.getElementById('mkList');L.scrollIntoView({block:'center'});return {txt:L.textContent.replace(/\\s+/g,' ').trim().slice(0,300),ov:document.documentElement.scrollWidth-innerWidth};");
  ok(/콘택콜드/.test(m.txt) && /함량 확인 필요/.test(m.txt), lab + ' 일본 + 콘택콜드 → 🟡 함량 확인 필요', m.txt.slice(0, 160));
  ok(m.ov <= 0, lab + ' 약사 안전 가로 넘침 없음', m.ov);
  await sleep(300); await d.shot(path.join(OUT, tag + '-2-safe-jp.png'));
  const e1 = await d.js('return window.__e||[];');
  /* 3) /japan-medicine/ → 앱 열기 */
  await d.goto(BASE + 'japan-medicine/'); await sleep(2000); await d.js(HOOK);
  const j = await d.js("var a=document.querySelectorAll('a[href=\"../#rx=JP\"]');return {h1:(document.querySelector('h1')||{}).textContent||'',cta:a.length,ctaH:Math.round(a.length?a[0].getBoundingClientRect().height:0),ov:document.documentElement.scrollWidth-innerWidth};");
  ok(/성분 39종/.test(j.h1) && j.cta === 2 && j.ctaH >= 44, lab + ' /japan-medicine/ 제목 · 앱 열기 버튼', j);
  ok(j.ov <= 0, lab + ' /japan-medicine/ 가로 넘침 없음', j.ov);
  await d.shot(path.join(OUT, tag + '-3-japan-medicine.png'));
  const e2 = await d.js('return window.__e||[];');
  await d.click('a[href="../#rx=JP"]'); await sleep(2500); await d.js(HOOK);
  const r = await d.js("return {url:location.href,ver:window.PJTC&&PJTC.version,ov:document.documentElement.scrollWidth-innerWidth};");
  ok(/#rx=JP/.test(r.url) && r.ver, lab + ' 앱 열기 → 약국 모드(#rx=JP)', r);
  ok(r.ov <= 0, lab + ' 약국 모드 가로 넘침 없음', r.ov);
  await sleep(500);
  const e3 = await d.js('return window.__e||[];');
  const errs = [].concat(e1, e2, e3);
  ok(errs.length === 0, lab + ' JS 오류 0', errs.slice(0, 3));
  /* 4) 기기 안 기록 지우기(이 점검이 만든 것만 — 새 세션이라 전부 점검 데이터) */
  await d.js("Object.keys(localStorage).filter(function(k){return k.indexOf('pjtc.')===0}).forEach(function(k){localStorage.removeItem(k)});return true;");
}

(async () => {
  let pass = 0, fail = 0;
  console.log(`실기기 점검 · ${BS ? 'BrowserStack 실기기' : '로컬 흉내'} · 대상 ${BASE} · 스크린샷 ${OUT}`);
  for (const t of TARGETS) {
    let d, f0 = fail, last = '';
    const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; last = m; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
    try {
      d = BS ? await bsDriver(JSON.parse(JSON.stringify(t.caps))) : await pwDriver(t.pw);
      await flow(d, t.lab, ok);
    } catch (e) { fail++; last = e.message; console.log('FAIL', t.lab, '실행 오류', e.message.slice(0, 300)); }
    finally { if (d) { if (d.mark) await d.mark(fail === f0, last || 'ok'); await d.close(); } }
  }
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
