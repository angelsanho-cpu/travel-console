/* v3.6.1 "남은 장식 화살표 · 환율 값의 출처 표시" 회귀 테스트
   [1] 재평가에서 남은 ▾ 두 곳(‘이 앱은 이렇게 씁니다 ▾’, ‘여행 날짜 넣기(선택) ▾’)이 낭독기에 읽히지 않는다
   [2] 화면 어디에도 aria-hidden 밖 장식 기호(▾▴▸★☆✓✕●›‹↗)가 없다
   [3] 환율: 기본값은 ‘예시’ — 어떤 경우에도 날짜(확인일)를 붙이지 않는다
   [4] 환율: 직접 넣은 칸만 ‘내 값’ + 입력일, 예시가 남아 있으면 경고도 남는다
   [5] 이전 버전 저장값(예시값 그대로 + 날짜만 있음)도 예시로 본다 · [6] 버전 일관성 · [7] 오류·외부 요청 0 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 800)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, apikey, authorization, content-type, prefer', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
async function fresh(b, hash, seed) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(SUPA + '/**', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
  });
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u) && u.indexOf(SUPA) < 0) reqs.push(u); });
  await p.goto(URL + (hash || ''));
  if (seed) { await p.evaluate(s => { Object.keys(s).forEach(k => localStorage.setItem('pjtc.v01.' + k, s[k])); }, seed); await p.reload(); }
  await W(700);
  return { ctx, p, errs, reqs };
}
async function openRates(p) {
  await p.evaluate(() => { location.hash = '#fx'; }); await W(400);
  await p.evaluate(() => { const d = document.getElementById('fxRateDate'); if (d && d.closest('details')) d.closest('details').open = true; }); await W(250);
}
const fxState = p => p.evaluate(() => ({
  sum: document.getElementById('fxRateDate').textContent.replace(/\s+/g, ' ').trim(),
  hint: document.getElementById('qfxHint').textContent.replace(/\s+/g, ' ').trim(),
  warnHidden: document.getElementById('qfxWarn').hidden,
  src: [...document.querySelectorAll('#fxRates .fx-src')].map(e => ({ k: e.dataset.src, t: e.textContent.trim(), demo: e.classList.contains('is-demo') })),
  stale: !document.getElementById('fxStale').hidden ? document.getElementById('fxStale').textContent.replace(/\s+/g, ' ').trim() : null
}));

(async () => {
  const b = await chromium.launch();

  /* ── [1] 남은 ▾ 두 곳 ─────────────────────────────────────── */
  {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    ok(/여행 날짜 넣기\(선택\) <span aria-hidden="true">▾<\/span>/.test(html), '[1] ‘여행 날짜 넣기(선택) ▾’ — 화살표 aria-hidden', '');
    ok(/이 앱은 이렇게 씁니다 <span aria-hidden="true">▾<\/span>/.test(html), '[1] ‘이 앱은 이렇게 씁니다 ▾’ — 화살표 aria-hidden', '');
    ok(!/<summary>이 앱은 이렇게 씁니다 ▾<\/summary>/.test(html), '[1] 화살표가 글자로 남은 summary 0', '');

    const { ctx, p, errs } = await fresh(b, '#home');
    /* v3.7.3: 날짜가 없을 때는 중복되는 접힌 날짜 행을 숨긴다(두 번째 날짜 입구는 오늘 한 장 첫 타일) — 화살표는 마크업에서 aria-hidden 유지 */
    const hv = await p.evaluate(() => { const e = document.getElementById('tripHero'); return { hidden: e.hidden, h: e.innerHTML.replace(/\s+/g, ' ') }; });
    ok(hv.hidden && /여행 날짜 넣기\(선택\) <span aria-hidden="true">▾<\/span>/.test(hv.h), '[1] 날짜 없을 때 접힌 날짜 행 숨김 · 화살표 aria-hidden 유지', hv.hidden);
    const wel = await p.locator('#v352Wel').ariaSnapshot().catch(() => '');
    ok(/이 앱은 이렇게 씁니다/.test(wel) && !/▾/.test(wel), '[1] ‘이 앱은 이렇게 씁니다’ 낭독기 이름에 화살표 없음', wel);
    /* 날짜를 넣으면 파란 D-day 히어로가 뜬다(그때는 날짜 행이 아니라 여행 요약) */
    await p.evaluate(() => document.getElementById('tripSet').setAttribute('open', '')); await W(150);
    await p.fill('#tripStart', '2026-12-20'); await W(300);
    const hero2 = await p.locator('#tripHero').ariaSnapshot().catch(() => '');
    ok(!/여행 날짜 넣기\(선택\)/.test(hero2) && !/[▾▼▶]/.test(hero2), '[1] 날짜를 넣으면 D-day 히어로로 바뀌고 장식 화살표 없음', hero2.slice(0, 120));
    ok(errs.length === 0, '[1] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [2] 화면 어디에도 aria-hidden 밖 장식 기호가 없다 ───────── */
  {
    const { ctx, p } = await fresh(b, '#home');
    const SYMS = ['▾', '▴', '▸', '▼', '▲', '▶', '◀', '★', '☆', '✓', '✕', '●', '›', '‹', '↗'];
    const scan = async () => p.evaluate(syms => {
      const hits = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const t = n.textContent;
        if (!t || !syms.some(s => t.indexOf(s) >= 0)) continue;
        if (n.parentElement.closest('style,script')) continue;
        let el = n.parentElement, hid = false;
        while (el) {
          if (el.getAttribute && (el.getAttribute('aria-hidden') === 'true' || el.getAttribute('role') === 'img' || el.getAttribute('aria-label'))) { hid = true; break; }
          el = el.parentElement;
        }
        if (!hid) hits.push((n.parentElement.id || n.parentElement.className || n.parentElement.tagName) + ' :: ' + t.trim().slice(0, 30));
      }
      return hits;
    }, SYMS);
    const bad = [];
    for (const h of ['#home', '#fx', '#safe', '#wallet', '#talk', '#tools', '#flight', '#disrupt', '#rx']) {
      await p.evaluate(x => { location.hash = x; }, h); await W(350);
      const hits = await scan();
      if (hits.length) bad.push([h, hits]);
    }
    /* 금액을 넣어 카드 결제 결과(✓·✕)까지 그려진 상태 */
    await p.evaluate(() => { location.hash = '#fx'; }); await W(300);
    await p.fill('#fxAmt', '1000'); await W(300);
    const hits = await scan();
    if (hits.length) bad.push(['#fx+amount', hits]);
    ok(bad.length === 0, '[2] aria-hidden 밖 장식 기호 0', bad);
    await ctx.close();
  }

  /* ── [3] 기본값은 예시 — 날짜를 붙이지 않는다 ─────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#fx');
    await openRates(p);
    const s = await fxState(p);
    ok(s.src.length >= 10 && s.src.every(x => x.t === '예시' && x.demo === true), '[3] 첫 상태: 모든 칸이 ‘예시’', s.src.slice(0, 3));
    ok(/예시값/.test(s.sum) && !/20\d\d-\d\d-\d\d/.test(s.sum), '[3] 요약줄: 예시값 · 날짜 없음', s.sum);
    ok(s.warnHidden === false, '[3] 예시 환율 경고가 보인다', s.warnHidden);
    ok(/예시 환율/.test(s.hint) && !/20\d\d-\d\d-\d\d/.test(s.hint) && !/오늘\)/.test(s.hint), '[3] 빠른 환율 안내: 예시값 · 날짜·(오늘) 없음', s.hint);
    ok(/예시값/.test(s.stale || ''), '[3] 경고 배너도 예시값이라고 말한다', s.stale);
    /* 날짜만 표시해도 예시값은 그대로다 */
    await p.click('#fxStamp'); await W(400);
    const st = await fxState(p);
    const toast = await p.evaluate(() => [...document.querySelectorAll('#toastHost .toast')].map(t => t.textContent).join(' | '));
    ok(st.src.every(x => x.t === '예시') && st.warnHidden === false, '[3] 날짜만 표시(fxStamp)해도 예시 표시·경고 유지', st);
    ok(/예시값/.test(toast), '[3] 날짜만 표시했을 때 “아직 예시값” 안내', toast);
    ok(errs.length === 0, '[3] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [4] 직접 넣은 칸만 ‘내 값’ — 예시가 남으면 경고도 남는다 ───── */
  {
    const { ctx, p, errs } = await fresh(b, '#fx');
    await openRates(p);
    await p.fill('#fxr-JPY', '9.45'); await W(400);
    const s = await fxState(p);
    const jpy = s.src.find(x => x.k === 'JPY'), usd = s.src.find(x => x.k === 'USD');
    ok(jpy.t === '내 값' && jpy.demo === false, '[4] 직접 넣은 JPY만 ‘내 값’', jpy);
    ok(usd.t === '예시' && usd.demo === true, '[4] 손대지 않은 USD는 ‘예시’', usd);
    const labels = await p.evaluate(() => ({ jpy: document.getElementById('fxr-JPY').getAttribute('aria-label'), usd: document.getElementById('fxr-USD').getAttribute('aria-label') }));
    ok(/내가 넣은 값/.test(labels.jpy) && /예시값/.test(labels.usd), '[4] 입력칸 낭독기 이름에도 출처(내가 넣은 값/예시값)', labels);
    ok(/내가 넣은 값 1개/.test(s.sum) && /예시 \d+개/.test(s.sum) && /입력일 \d{4}-\d{2}-\d{2}/.test(s.sum), '[4] 요약줄: 내가 넣은 값·예시 개수·입력일', s.sum);
    ok(s.warnHidden === true, '[4] 쓰는 통화를 직접 넣으면 경고가 사라진다', s.warnHidden);
    ok(/내가 넣은 환율/.test(s.hint), '[4] 빠른 환율 안내도 ‘내가 넣은 환율’', s.hint);
    /* 저장·재방문에도 출처가 유지된다 */
    await p.reload(); await W(600);
    await openRates(p);
    const s2 = await fxState(p);
    ok(s2.src.find(x => x.k === 'JPY').t === '내 값' && s2.src.find(x => x.k === 'USD').t === '예시', '[4] 새로 열어도 출처 표시 유지', s2.src.slice(0, 2));
    /* 390px에서 통화 이름이 두 줄로 접히지 않는다 */
    const wrap = await p.evaluate(() => [...document.querySelectorAll('#fxRates .fx-rate label')].filter(l => l.getBoundingClientRect().height > 26).length);
    ok(wrap === 0, '[4] 390px: 환율 칸 이름 한 줄(접힘 0)', wrap);
    ok(errs.length === 0, '[4] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [5] 이전 저장값(예시값 그대로 + 날짜만)도 예시로 본다 ──────── */
  {
    const seed = { fx: JSON.stringify({ rates: { JPY: 930 }, date: '2026-12-10' }) };
    const { ctx, p } = await fresh(b, '#fx', seed);
    await openRates(p);
    const s = await fxState(p);
    ok(s.src.find(x => x.k === 'JPY').t === '예시', '[5] 예시값과 같은 숫자면 ‘예시’(날짜가 있어도)', s.src.find(x => x.k === 'JPY'));
    ok(/예시값/.test(s.sum) && !/2026-12-10/.test(s.sum), '[5] 요약줄에 예시값 · 지난 날짜를 확인일처럼 쓰지 않음', s.sum);
    ok(s.warnHidden === false, '[5] 예시값이면 경고도 남는다', s.warnHidden);
    await ctx.close();
  }

  /* ── [6] 버전 · [7] 오류·외부 요청 0 ────────────────────────── */
  {
    const { ctx, p, errs, reqs } = await fresh(b, '#home');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent, foot: document.getElementById('footVer').textContent }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(v.app === '3.7.4' && v.ver === '3.7', '[6] APP_VER 3.7.4', v);
    ok(v.brand === 'v3.7.4' && /파워J 여행 콘솔 v3\.7\.4/.test(v.foot), '[6] 헤더·푸터 표기', v);
    ok(/const VERSION = 'v3\.7\.4';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[6] sw.js 캐시 키 v3.7.4');
    ok(errs.length === 0, '[7] 페이지 오류 0', errs);
    ok(reqs.length === 0, '[7] 외부 요청 0(후기 조회 제외)', reqs.slice(0, 3));
    await ctx.close();
  }

  await b.close();
  console.log(`\n결과 ${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
