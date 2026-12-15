/* v3.6.2: 여행 전 첫 화면 정리 · 일본 슈도에페드린 🟡 · /japan-medicine/ 판정표
   TC_URL 로 라이브 확인 가능(기본: 로컬 index.html) */
const { chromium } = require('playwright');
const path = require('path');
const { execFileSync } = require('child_process');
const URL0 = process.env.TC_URL || 'file://' + path.resolve(__dirname, '../../index.html');
const PAGE = URL0.replace(/index\.html.*$/, '').replace(/\/?$/, '/') + 'japan-medicine/' + (URL0.startsWith('file:') ? 'index.html' : '');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS ' + m); } else { fail++; console.log('FAIL ' + m + (x !== undefined ? ' ' + JSON.stringify(x).slice(0, 300) : '')); } };
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!(e && e.checkVisibility()); }, sel);

(async () => {
  const b = await chromium.launch();
  /* 1) 첫 방문(여행 없음) */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL0 + (URL0.includes('#') ? '' : '#home')); await p.waitForTimeout(700);
    ok(await vis(p, '#v352Quick') && await vis(p, '#todayCard'), '[첫 화면] 빠른 판정·오늘 한 장 보임');
    const hidden = [];
    for (const s of ['#calCard', '#pokeCard', '#homeAlerts', '#homePrepCard', '#tripsCard', '#hkitCard', '#homeFx', '#homeTools']) if (await vis(p, s)) hidden.push(s);
    ok(hidden.length === 0, '[첫 화면] 여행 없을 때 캘린더·동행·챙길 것·점검·여행 목록·상비약·환율·도구 숨김', hidden);
    ok(await vis(p, '#homeNext') && await vis(p, '#tripSet'), '[첫 화면] 예약 붙여넣기 입구·여행 설정은 남김');
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    ok(h < 2600, '[첫 화면] 높이 2600px 미만(이전 약 4400px)', h);
    ok(await vis(p, '#v362More'), '[첫 화면] "여행 없이 쓰는 도구 더 보기" 한 줄');
    await p.click('#v362More'); await p.waitForTimeout(250);
    ok(await vis(p, '#hkitCard') && await vis(p, '#homeFx') && await vis(p, '#homeTools') && !(await vis(p, '#v362More')), '[첫 화면] 더 보기 → 상비약·환율·도구 펼침');
    ok(!(await vis(p, '#calCard')), '[첫 화면] 펼쳐도 여행 전용 카드(캘린더)는 계속 숨김');
    /* 여행 날짜를 넣으면 전부 보임 */
    await p.evaluate(() => { document.getElementById('tripSet').open = true; });
    await p.fill('#tripStart', '2027-01-10'); await p.press('#tripStart', 'Tab');
    await p.fill('#tripEnd', '2027-01-14'); await p.press('#tripEnd', 'Tab'); await p.waitForTimeout(500);
    ok(await vis(p, '#calCard') && await vis(p, '#pokeCard') && await vis(p, '#hkitCard') && !(await vis(p, '#v362More')), '[첫 화면] 여행 날짜를 넣으면 모든 카드 보임');
    await p.reload(); await p.waitForTimeout(600);
    ok(await vis(p, '#calCard'), '[첫 화면] 새로고침 뒤에도 여행 있으면 전부 보임');
    ok(errs.length === 0, '[첫 화면] 페이지 오류 0', errs);
    await ctx.close();
  }
  /* 2) 샘플 모드는 전부 보임 */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(URL0 + (URL0.includes('#') ? '' : '#home')); await p.waitForTimeout(600);
    await p.click('#v352Wel > summary'); await p.click('#welcomeSample');
    await p.waitForFunction(() => document.getElementById('v10SampleExit'), null, { timeout: 8000 });
    await p.evaluate(() => { location.hash = '#home'; }); await p.waitForTimeout(400);
    ok(await vis(p, '#calCard') && await vis(p, '#hkitCard'), '[샘플] 샘플 모드에서는 모든 카드 보임');
    await ctx.close();
  }
  /* 3) 일본 슈도에페드린 B안 */
  {
    const ctx = await b.newContext(); const p = await ctx.newPage();
    await p.goto(URL0); await p.waitForTimeout(500);
    const J = n => p.evaluate(a => { const j = PJTC.mkJudge(a, 'JP'); return { lv: j.lv, tag: j.tag || '', t: j.lines.join(' ').replace(/<[^>]+>/g, '') }; }, n);
    let r = await J('슈도에페드린');
    ok(r.lv === 'warn' && r.tag === '함량 확인 필요' && /10%를 넘는/.test(r.t) && /반입 불가/.test(r.t) && /2개월분 이내/.test(r.t), '[JP] 슈도에페드린 → 🟡 함량 확인 필요(10% 초과 불가·10% 이하 2개월분)', r);
    r = await J('콘택콜드');
    ok(r.lv === 'warn' && r.tag === '함량 확인 필요', '[JP] 콘택콜드 → 🟡 함량 확인 필요', r);
    ok((await J('암페타민')).lv === 'bad' && (await J('콘서타')).lv === 'permit' && (await J('타이레놀')).lv === 'ok', '[JP] 다른 판정 유지(암페타민 🔴·콘서타 🟠·타이레놀 🟢)');
    await ctx.close();
  }
  /* 4) /japan-medicine/ 판정표 */
  {
    try { execFileSync(process.execPath, [path.resolve(__dirname, '../gen_country_page.js'), '--check'], { stdio: 'pipe', env: process.env }); ok(true, '[페이지] 판정표가 앱 판정과 같음(gen_country_page --check)'); }
    catch (e) { ok(false, '[페이지] 판정표가 앱 판정과 같음(gen_country_page --check)', String(e.stdout || e.message)); }
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForTimeout(300);
    const m = await p.evaluate(() => ({
      t: document.title, canon: (document.querySelector('link[rel=canonical]') || {}).href || '', robots: (document.querySelector('meta[name=robots]') || {}).content || '',
      ld: (() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@type']; } catch (e) { return ''; } })(),
      h1: document.querySelector('h1').textContent, cta: [...document.querySelectorAll('a.cta')].map(a => a.getAttribute('href')),
      bad: document.querySelector('#h-bad') ? document.querySelector('#h-bad').closest('section').textContent : '',
      warn: document.querySelector('#h-warn') ? document.querySelector('#h-warn').closest('section').textContent : '',
      w: document.documentElement.scrollWidth, scripts: document.querySelectorAll('script:not([type="application/ld+json"])').length
    }));
    ok(/일본/.test(m.t) && /감기약/.test(m.t) && /일본/.test(m.h1), '[페이지] 제목·h1에 일본 감기약', m.t);
    ok(/\/japan-medicine\/$/.test(m.canon) && /index/.test(m.robots), '[페이지] canonical 자기 주소 · 검색 허용', [m.canon, m.robots]);
    ok(m.ld === 'FAQPage', '[페이지] FAQ 구조화 데이터');
    ok(m.cta.length >= 1 && m.cta.every(h => h === '../#rx=JP'), '[페이지] [내 약 판정하기] → 앱 #rx=JP', m.cta);
    ok(/암페타민/.test(m.bad) && !/슈도에페드린/.test(m.bad), '[페이지] 반입 불가 칸에 암페타민, 슈도에페드린은 없음');
    ok(/슈도에페드린/.test(m.warn) && /10%/.test(m.warn), '[페이지] 슈도에페드린은 함량·조건 확인 칸(10% 기준)');
    ok(m.w <= 390 && m.scripts === 0 && errs.length === 0, '[페이지] 가로 넘침 없음 · 실행 스크립트 0 · 오류 0', m);
    await ctx.close();
  }
  await b.close();
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
