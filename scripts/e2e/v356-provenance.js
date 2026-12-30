/* v3.5.6 "판정마다 근거·기준일, 입력 중 매칭 미리보기" 회귀 테스트
   [1] 근거·기준일 표기 · 날짜 위조 0 · [2] 미확인 표시 · [3] 유럽 세부 기준 미확인
   [4] 입력 중 실시간 미리보기 · [5] 새 글자 대비 4.5:1(라이트·다크) · [6] 페이지 오류 0 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
async function fresh(b, theme) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme || 'light' });
  await ctx.addInitScript(t => { try { localStorage.setItem('pjtc.v01.state', JSON.stringify({ theme: t })); } catch (e) { } }, theme || 'light');
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL); await W(500);
  return { ctx, p, errs };
}
const J = (p, n, c) => p.evaluate(a => {
  const j = PJTC.mkJudge(a[0], a[1]);
  return { lv: j.lv, un: j.un || '', tag: j.tag || '', keys: j.keys, t: j.lines.join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}, [n, c]);

(async () => {
  const b = await chromium.launch();
  {
    const { ctx, p, errs } = await fresh(b);
    await p.evaluate(() => { location.hash = '#safe'; }); await W(350);

    /* [1] 근거·기준일 */
    const jpBasis = await p.evaluate(() => PJTC.mkProv('JP'));
    ok(jpBasis.when === '확인 2026-12-31' && jpBasis.src.length === 7, '[1] 일본 기준일 = 데이터의 확인일(2026-12-26), 출처 7곳(마약단속부 CBD 안내·신청 안내 포함)', jpBasis);
    const krBasis = await p.evaluate(() => PJTC.mkProv('KR'));
    ok(krBasis.when === '식약처·관세청 (2026-11-12 시행)', '[1] 한국 기준일 = 데이터에 있는 시행일', krBasis.when);
    let r = await J(p, '콘택콜드', 'JP');
    ok(/근거 · 일본 후생노동성\(영문\) 외 6곳 \(확인 2026-12-31\)/.test(r.t), '[1] 카드마다 근거 출처·기준일', r.t);
    r = await J(p, '코푸정', 'KR');
    ok(/근거 · 식약처·관세청 \(2026-11-12 시행\)/.test(r.t), '[1] 귀국 판정 근거 = 식약처·관세청 (2026-11-12 시행)', r.t);
    r = await J(p, '타이레놀', 'JP');
    ok(/근거 · /.test(r.t) && !/미확인/.test(r.t), '[1] 별도 규정 없는 성분도 근거를 붙이고 미확인은 아님', r.t);

    /* 날짜·출처 위조 0: 모든 나라 × 모든 성분의 근거 줄에 나오는 날짜는 데이터에 있는 값뿐 */
    const scan = await p.evaluate(() => {
      const names = [...document.querySelectorAll('#mkSuggest option')].map(o => o.value);
      const cks = PJTC.medRuleKeys();
      const dates = new Set(), provs = new Set(); let noProv = 0;
      for (const ck of cks) for (const n of names) {
        const t = PJTC.mkJudge(n, ck).lines.join(' ');
        const m = t.match(/근거 · [^<]*/g) || [];
        if (!m.length) noProv++;
        m.forEach(x => { provs.add(x.trim()); (x.match(/\d{4}-\d{2}(-\d{2})?/g) || []).forEach(d => dates.add(d)); });
      }
      return { dates: [...dates].sort(), nProv: provs.size, noProv, n: cks.length * names.length, names: names.length, cks: cks.length };
    });
    ok(scan.dates.every(d => ['2026-12-31', '2026-11-12', '2026-10-23', '2026-10-14', '2025-12-29', '2025-01-13'].indexOf(d) >= 0), '[1] 근거 줄에 새 날짜 위조 0 (기준일 2026-12-31·시행일 2026-11-12·공식 출처 문서 날짜만)', scan.dates);
    ok(scan.noProv === 0, '[1] 모든 판정 카드에 근거 줄이 붙음', scan);

    /* [2] 미확인 */
    r = await J(p, '멜라토닌', 'JP');
    ok(r.un === 'full' && /미확인 · 출국 전 공식 확인 필요/.test(r.t), '[2] 기준 없는 성분 → 미확인 · 출국 전 공식 확인 필요', r);
    r = await J(p, '지사제', 'TH');
    ok(r.un === 'full' && /미확인 · 출국 전 공식 확인 필요/.test(r.t), '[2] 성분 미확정(카테고리어) → 미확인', r);
    r = await J(p, '부스코판', 'JP');
    ok(r.un === 'full', '[2] 못 알아본 약 → 미확인', r);
    r = await J(p, '슈도에페드린', 'AU');
    ok(r.un === 'part' && /일부 미확인 · 출국 전 공식 확인 필요/.test(r.t), '[2] 일부만 확인(호주 수량 상한 미확인) → 일부 미확인', r);
    r = await J(p, '콘택콜드', 'KR');
    ok(r.un === '' && !/미확인/.test(r.t), '[2] 확인된 판정에는 미확인을 붙이지 않음', r);

    /* 화면: 미확인 배지 */
    await p.fill('#mkName', '멜라토닌'); await p.click('#mkAdd'); await W(250);
    const badge = await p.evaluate(() => { const it = document.querySelector('#mkList .mk-item'); return it ? { top: it.querySelector('.mk-top').textContent.replace(/\s+/g, ' ').trim(), un: it.querySelectorAll('.mk-un').length, prov: it.querySelectorAll('.mk-prov').length } : null; });
    ok(badge && /미확인/.test(badge.top) && badge.un === 1 && badge.prov === 1, '[2] 카드 상단·항목에 미확인 배지 + 근거 줄', badge);

    /* [3] 유럽: 실제 가는 나라 세부 기준 미확인 */
    await p.selectOption('#mkCountry', 'FR'); await W(200);
    await p.selectOption('#mkEu', 'IT'); await W(250);
    await p.fill('#mkName', '졸피뎀'); await p.click('#mkAdd'); await W(250);
    const eu = await p.evaluate(() => ({ rule: document.querySelector('#mkRule').textContent.replace(/\s+/g, ' '), un: PJTC.mkJudge('졸피뎀', 'FR').un }));
    ok(eu.un === 'part' && /이탈리아의 세부 기준은 아직 확인하지 못했습니다/.test(eu.rule) && /일부 미확인 · 출국 전 공식 확인 필요/.test(eu.rule), '[3] 프랑스+이탈리아 → 규정 상자에 세부 기준 미확인 + 항목 일부 미확인', eu);
    await p.selectOption('#mkEu', 'FR'); await W(250);
    ok(await p.evaluate(() => PJTC.mkJudge('졸피뎀', 'FR').un) === '', '[3] 프랑스로 돌리면 미확인 해제');

    /* [4] 입력 중 실시간 미리보기 */
    const liveAttr = await p.evaluate(() => { const e = document.querySelector('#mkLive'); return e ? { role: e.getAttribute('role'), aria: e.getAttribute('aria-live') || '' } : null; });
    ok(liveAttr && liveAttr.role === 'status', '[4] 미리보기 영역 role=status(화면 낭독기 알림)', liveAttr);
    await p.fill('#mkName', ''); await p.waitForTimeout(250);
    let live = await p.evaluate(() => document.querySelector('#mkLive').textContent.replace(/\s+/g, ' '));
    ok(/프랑스·유럽\(솅겐\)/.test(live) && /기준 · 성분 규정 \d+개 · /.test(live), '[4] 입력 전에는 지금 고른 나라 요약', live);
    await p.fill('#mkName', '콘택'); await p.waitForTimeout(300);
    live = await p.evaluate(() => document.querySelector('#mkLive').textContent.replace(/\s+/g, ' '));
    /* v3.6.0: 이 화면은 앞 블록에서 프랑스(FR)로 골라 둔 상태 — FR에 슈도에페드린 전용 규정이 없어 '미확인'으로 표시된다(단정 금지) */
    ok(/매칭 1건/.test(live) && /바로 판정 가능/.test(live) && /슈도에페드린/.test(live) && /반입 불가|원칙 불가|사전 허가|조건부|미확인/.test(live), '[4] “콘택” → 매칭 1건 · 바로 판정 가능 + 즉시 판정 요약', live);
    ok(await p.evaluate(() => document.getElementById('mkLive').innerHTML.includes('mk-lv lv-')), '[4] 미리보기에 판정 단계 표시');
    await p.fill('#mkName', '지사제'); await p.waitForTimeout(300);
    live = await p.evaluate(() => document.querySelector('#mkLive').textContent.replace(/\s+/g, ' '));
    ok(/후보 3건/.test(live) && /성분 직접 선택/.test(live), '[4] “지사제” → 후보 3건 · 성분 직접 선택', live);
    await p.fill('#mkName', 'zzzz'); await p.waitForTimeout(300);
    live = await p.evaluate(() => document.querySelector('#mkLive').textContent.replace(/\s+/g, ' '));
    ok(/후보 0건/.test(live), '[4] 모르는 이름 → 후보 0건', live);
    ok(await p.evaluate(() => document.querySelectorAll('#mkList .mk-item').length) === 2, '[4] 타이핑만으로는 약이 추가되지 않음');
    await p.fill('#mkName', ''); await p.selectOption('#mkCountry', 'TH'); await p.waitForTimeout(300);
    live = await p.evaluate(() => document.querySelector('#mkLive').textContent.replace(/\s+/g, ' '));
    ok(/태국/.test(live) && /확인 2026-12-31/.test(live), '[4] 목적지를 바꾸면 미리보기도 그 나라 기준으로', live);

    /* 홈 '내 약 1분 판정'에도 같은 미리보기 */
    await p.evaluate(() => { location.hash = '#home'; }); await W(400);
    await p.click('#v352QuickMore'); await W(250);
    await p.fill('#v352QuickName', '멜라토닌'); await p.waitForTimeout(300);
    const q = await p.evaluate(() => ({ txt: (document.querySelector('#v352QuickLive') || {}).textContent || '', role: (document.querySelector('#v352QuickLive') || {}).getAttribute ? document.querySelector('#v352QuickLive').getAttribute('role') : '' }));
    ok(/매칭 1건/.test(q.txt) && q.role === 'status', '[4] 홈 1분 판정 입력창에도 미리보기', q);
    ok(errs.length === 0, '[1~4] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* [5] 새 글자(근거 줄·미확인 배지) 대비 4.5:1 — 라이트·다크 */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, theme);
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    await p.fill('#mkName', '부스코판'); await p.click('#mkAdd'); await W(150);
    await p.fill('#mkName', '멜라토닌'); await p.click('#mkAdd'); await W(200);
    await p.fill('#mkName', '지사제'); await p.waitForTimeout(250);
    const ratios = await p.evaluate(() => {
      const parse = c => { const m = (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      /* 반투명 배경(다크의 -soft 색)은 실제로 겹쳐 보이므로 아래부터 차례대로 합성한다 */
      const effBg = el => {
        const chain = []; let n = el;
        while (n && n !== document.documentElement) { chain.push(parse(getComputedStyle(n).backgroundColor)); n = n.parentElement; }
        chain.push(parse(getComputedStyle(document.documentElement).backgroundColor));
        chain.push({ r: 255, g: 255, b: 255, a: 1 });
        let acc = chain[chain.length - 1];
        for (let i = chain.length - 2; i >= 0; i--) { const t = chain[i]; acc = { r: t.r * t.a + acc.r * (1 - t.a), g: t.g * t.a + acc.g * (1 - t.a), b: t.b * t.a + acc.b * (1 - t.a), a: 1 }; }
        return acc;
      };
      const one = el => { const a = lum(parse(getComputedStyle(el).color)), bq = lum(effBg(el)); return Math.round(((Math.max(a, bq) + 0.05) / (Math.min(a, bq) + 0.05)) * 100) / 100; };
      const prov = [...document.querySelectorAll('.mk-prov')].filter(e => e.offsetWidth);
      const un = [...document.querySelectorAll('.mk-un')].filter(e => e.offsetWidth);
      return { prov: prov.map(one), un: un.map(one), live: document.querySelector('#mkLive') ? one(document.querySelector('#mkLive')) : 0 };
    });
    ok(ratios.prov.length >= 2 && ratios.prov.every(x => x >= 4.5), '[5] ' + theme + ' 근거 줄 대비 4.5:1 이상', ratios.prov);
    ok(ratios.un.length >= 1 && ratios.un.every(x => x >= 4.5), '[5] ' + theme + ' 미확인 배지 대비 4.5:1 이상', ratios.un);
    ok(ratios.live >= 4.5, '[5] ' + theme + ' 미리보기 글자 대비 4.5:1 이상', ratios.live);
    await ctx.close();
  }

  /* [6] 버전·서비스워커 (v3.5.7부터: 버전 번호는 그 판의 상수가 아니라 '헤더·APP_VER 일치'로 검사) */
  {
    const { ctx, p } = await fresh(b);
    const v = await p.evaluate(() => PJTC.appVersion);
    ok(/^3\.7\.\d+$/.test(v), '[6] APP_VER 3.7.x', v);
    ok(new RegExp('v' + v.replace(/\./g, '\\.')).test(await p.textContent('.brand-ver')), '[6] 헤더 표기가 APP_VER와 같음', v);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
