/* v3.5.2 "약사가 손님 앞에서 틀린 답을 하지 않게" 회귀 테스트
   [1] 카테고리어 · [2] 일상어 15 · [3] 귀국 · [4] 첫 화면 빠른 판정 · [5] /rx/ · [6] 버전 표기 · [7] sw CORE·용량/수량·오입력 토스트 */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
async function fresh(b, hash) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + (hash || '')); await W(600);
  return { ctx, p, errs };
}
const J = (p, n, c) => p.evaluate(a => { const j = PJTC.mkJudge(a[0], a[1]); return { lv: j.lv, keys: j.keys, tag: j.tag || '', cand: j.cand || [], t: j.lines.join(' ').replace(/<[^>]+>/g, '') }; }, [n, c]);

(async () => {
  const b = await chromium.launch();
  {
    const { ctx, p, errs } = await fresh(b);
    /* [1] 카테고리어 */
    let r = await J(p, '지사제', 'TH');
    ok(r.lv === 'warn' && !/소아/.test(r.t) && /성분 확인 필요/.test(r.tag) && r.cand.indexOf('lop') >= 0, '[1] 지사제@TH → warn·성분 확인 필요·소아 금기 문구 없음·후보 칩', r);
    r = await J(p, '로페라미드', 'TH');
    ok(r.lv === 'ok' && /24개월 미만/.test(r.t), '[1] 로페라미드@TH → 🟢 + 소아 금기 24개월 유지', r);
    r = await J(p, '코막힘약', 'JP');
    ok(r.lv === 'warn' && !/반입 불가/.test(r.t), '[1] 코막힘약@JP → warn(bad 아님)', r);
    ok((await J(p, '슈도에페드린', 'JP')).lv === 'warn', '[1] 슈도에페드린@JP → 🟡 함량 확인(v3.6.2)');
    r = await J(p, '다이어트약', 'JP');
    ok(r.lv === 'warn' && !/향정신약입니다/.test(r.t), '[1] 다이어트약@JP → warn(permit 아님)', r);
    ok((await J(p, '펜터민', 'JP')).lv === 'permit', '[1] 펜터민@JP → 🟠 그대로');
    ok((await J(p, '지사제 로프민', 'TH')).keys.join() === 'lop', '[1] 카테고리어 + 제품명 → 제품 성분으로 확정');
    ok((await J(p, '멀미약', 'JP')).lv === 'warn', '[1] 멀미약 → 성분 확인 필요');
    /* [2] 일상어 15 */
    const words = ['아스피린', '멀미약', '피임약', '인공눈물', '안약', '연고', '유산균', '비타민', '오메가3', '탈모약', '피나스테리드', '이모디움', 'DayQuil', 'NyQuil'];
    const miss = [];
    for (const w of words) { const x = await J(p, w, 'JP'); if (/알아보지 못했습니다/.test(x.t)) miss.push(w); }
    ok(miss.length === 0, '[2] 일상어 14개 미탐지 0 (부스코판은 지시대로 미등록)', miss);
    ok(/알아보지 못했습니다/.test((await J(p, '부스코판', 'JP')).t), '[2] 부스코판은 추측 등록하지 않음(제품별 구성 상이)');
    r = await J(p, 'NyQuil', 'JP');
    ok(r.keys.join() === 'dq,acet,dxm,dox' && /라벨이 우선/.test(r.t), '[2] 나이퀼 → 아세트아미노펜·덱스트로메토르판·독실아민 후보 + 라벨 우선', r);
    ok((await J(p, 'DayQuil', 'JP')).keys.indexOf('pe') >= 0 && (await J(p, 'DayQuil', 'JP')).keys.indexOf('phe') < 0, '[2] 데이퀼 → 페닐레프린(pe), 펜터민(phe) 아님');
    ok(/24개/.test(await p.evaluate(() => PJTC.mkQty('JP').replace(/<[^>]+>/g, ''))), '[2] 인공눈물@JP → 외용제 품목당 24개 기준(결과 아래 수량 기준 1회)');
    ok((await J(p, '콘택콜드', 'JP')).lv === 'warn' && (await J(p, '타이레놀', 'JP')).lv === 'ok' && (await J(p, '콘서타', 'JP')).lv === 'permit', '[2] 기존 판정 유지(콘택콜드 🟡·타이레놀 🟢·콘서타 🟠)');
    /* [3] 귀국 */
    r = await J(p, '콘택콜드', 'KR');
    ok(r.lv === 'ok' && /총 6병/.test(r.t) && !/미확인/.test(r.t), '[3] 콘택콜드@KR → 🟢 + 6병 규칙', r);
    r = await J(p, '덱스트로메토르판', 'KR');
    ok(r.lv === 'permit' && r.tag === '향정 · 식약처 승인' && /향정신성의약품/.test(r.t) && /별표6 제65호/.test(r.t) && /6병·3개월 규칙 대상이 아닙니다/.test(r.t), '[v3.7.9] 덱스트로메토르판@KR → 🟠 향정(별표6 65호) · 6병 규칙 대상 아님', r);
    r = await J(p, '나이퀼', 'KR');
    ok(r.lv === 'permit', '[v3.5.3] dxm 든 복합제(나이퀼)@KR도 🟠', r);
    r = await J(p, '덱스트로메토르판', 'JP');
    ok(r.lv === 'ok', '[v3.7.9] 일본 dxm → 🟢 통제 성분 아님(일반 처방약 1개월·OTC 2개월)', r);
    r = await J(p, '코푸정', 'KR');
    ok(r.lv === 'warn' && /한외마약/.test(r.t) && /식약처 확인/.test(r.t) && !/미확인/.test(r.t), '[3] 코푸정@KR → 🟡 + 식약처 확인 문구', r);
    ok(errs.length === 0, '[1~3] 페이지 오류 0', errs);
    await ctx.close();
  }
  /* [4] 첫 화면 */
  {
    const { ctx, p, errs } = await fresh(b);
    const y = await p.evaluate(() => { const e = document.getElementById('v352QuickName'); const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, sy: scrollY, vis: e.checkVisibility() }; });
    ok(y.vis && y.sy === 0 && y.bottom <= 780, '[4] 390×844 첫 방문 · 스크롤 0에서 빠른 입력칸 y≤780', y);
    const wel = await p.evaluate(() => ({ d: !!document.querySelector('#v10Welcome details#v352Wel'), open: document.getElementById('v352Wel').open, sum: document.querySelector('#v352Wel summary').textContent }));
    ok(wel.d && !wel.open && /이렇게 씁니다/.test(wel.sum), '[4] 웰컴 카드는 접힌 한 줄', wel);
    ok(await p.evaluate(() => /여행 날짜 넣기\(선택\)/.test(document.getElementById('tripHero').textContent) && document.getElementById('tripHero').classList.contains('is-fold')), '[4] 날짜 비면 파란 블록 대신 접힌 1줄');
    const t0 = Date.now();
    await p.fill('#v352QuickName', '타이레놀'); await p.selectOption('#v352QuickCountry', 'TH'); await p.click('#v352QuickGo');
    await p.waitForSelector('#mkList .mk-item', { state: 'visible', timeout: 3000 });
    const ms = Date.now() - t0; await W(500);
    const st = await p.evaluate(() => { const it = document.querySelector('#mkList .mk-item'); const r = it.getBoundingClientRect(); return { safe: !document.getElementById('panel-safe').hidden, c: document.getElementById('mkCountry').value, inv: r.top >= 0 && r.top < innerHeight, f: document.activeElement === it }; });
    ok(ms < 3000 && st.safe && st.c === 'TH' && st.inv && st.f, '[4] 입력→[판정] 3초 안에 #mkCard 결과·나라 TH·포커스', { ms, st });
    await p.evaluate(() => { location.hash = '#home'; }); await W(300);
    ok(/내 약 1개 · 판정 보기/.test(await p.textContent('#v352Quick')), '[4] 약이 있으면 "내 약 N개 · 판정 보기" 한 줄');
    await p.click('#v352QuickMore'); await W(100);
    ok(await p.evaluate(() => !!document.getElementById('v352QuickName')), '[4] ＋ 약 추가 → 입력칸 다시');
    await p.fill('#v352QuickName', '지사제'); await p.press('#v352QuickName', 'Enter'); await W(400);
    ok(await p.evaluate(() => document.querySelectorAll('#mkList .mk-item').length === 2 && /성분 확인 필요/.test(document.querySelectorAll('#mkList .mk-item')[1].textContent)), '[4] Enter로도 판정 · 지사제는 성분 확인 필요');
    /* 후보 칩을 누르면 그 성분으로 확정 */
    await p.evaluate(() => { const it = document.querySelectorAll('#mkList .mk-item')[1]; it.querySelector('[data-mkkey="lop"]').click(); }); await W(300);
    ok(await p.evaluate(() => /24개월 미만/.test(document.querySelectorAll('#mkList .mk-item')[1].textContent)), '[1] 후보 칩(로페라미드) 선택 → 확정·소아 금기 표시');
    await p.reload(); await W(600);
    ok(await p.evaluate(() => { location.hash = '#safe'; return true; }) && await p.evaluate(() => new Promise(r => setTimeout(() => r(/24개월 미만/.test(document.querySelectorAll('#mkList .mk-item')[1].textContent)), 300))), '[1] 직접 고른 성분은 새로고침 뒤에도 유지(카테고리 되돌림 없음)');
    ok(errs.length === 0, '[4] 페이지 오류 0', errs);
    await ctx.close();
  }
  /* 웰컴 안 버튼 동작 */
  {
    const { ctx, p, errs } = await fresh(b);
    await p.click('#v352Wel > summary'); await W(150);
    await p.click('#welcomeSample');
    await p.waitForFunction(() => /도쿄 겨울 샘플/.test((document.getElementById('tripName') || {}).value || '') && document.getElementById('v10SampleExit'), null, { timeout: 8000 }).catch(() => {});
    ok(/도쿄 겨울 샘플/.test(await p.inputValue('#tripName')), '[4] 접힌 웰컴 안 "샘플로 먼저 보기" 동작');
    await p.evaluate(() => document.getElementById('v10SampleExit').click()); await W(800);
    await p.click('#v352Wel > summary'); await W(150);
    await p.click('#v10Welcome [data-opentrip]'); await W(300);
    ok(await p.evaluate(() => document.getElementById('tripSet').open), '[4] 접힌 웰컴 안 "여행 설정 시작" 동작');
    ok(errs.length === 0, '[4] 웰컴 페이지 오류 0', errs);
    await ctx.close();
  }
  /* [6] 버전 표기 · [7] 용량/수량 · 오입력 토스트 */
  {
    const { ctx, p, errs } = await fresh(b);
    const v = await p.evaluate(() => ({ btn: document.getElementById('whatsNewBtn').textContent, ver: PJTC.appVersion }));
    ok(/^v3\.\d+ 새 기능$/.test(v.btn), '[6] 푸터 버튼 "v3.x 새 기능"', v);
    await p.evaluate(() => document.getElementById('whatsNewBtn').click()); await W(300);
    const sh = await p.evaluate(() => ({ t: document.getElementById('sheetTitle').textContent, b: document.getElementById('sheetBody').textContent }));
    ok(/^v3\.\d+\.\d+ 새 기능$/.test(sh.t) && /— v3\.5\.2 —/.test(sh.b) && /— v3\.5\.1 —/.test(sh.b), '[6] 새 기능 시트 제목·v3.5.x 항목', sh.t);
    await p.keyboard.press('Escape'); await W(400);
    await p.evaluate(() => { location.hash = '#safe'; for (const x of ['타이레놀', '로프민']) { document.getElementById('mkName').value = x; document.getElementById('mkAdd').click(); } }); await W(300);
    ok(!(await p.evaluate(() => document.getElementById('ltDoseWarn').hidden)), '[7b] 용량·수량 비면 인쇄 앞 경고');
    const ids = await p.$$eval('[data-mkdose]', x => x.map(e => e.dataset.mkdose));
    ok(ids.length === 2, '[7b] 약 카드마다 용량·수량 칸');
    for (const id of ids) { await p.fill('[data-mkdose="' + id + '"]', '1정'); await p.fill('[data-mkqty="' + id + '"]', '14정'); }
    await W(200);
    const lt = await p.evaluate(() => document.getElementById('ltOut').textContent);
    ok(/dose: 1 tablet\(s\)  quantity: 14 tablet\(s\)/.test(lt) && lt.indexOf('______  quantity') < 0, '[7b] 확인서에 용량·수량(영문 단위)', lt.slice(lt.indexOf('1. '), lt.indexOf('1. ') + 120));
    ok(await p.evaluate(() => document.getElementById('ltDoseWarn').hidden), '[7b] 다 채우면 경고 사라짐');
    await p.reload(); await W(600);
    ok(/14 tablet/.test(await p.evaluate(() => PJTC.letterText())), '[7b] 새로고침 뒤에도 용량·수량 유지');
    /* [7c] 토스트 5종 */
    const toastOf = async (sel, val) => { await p.evaluate(() => { document.getElementById('toastHost').innerHTML = ''; }); await p.fill(sel, val); await p.locator(sel).blur(); await W(250); return p.evaluate(() => document.getElementById('toastHost').textContent); };
    await p.evaluate(() => { location.hash = '#safe'; }); await W(200);
    const t1 = await toastOf('#ltBirth', '1899-12-31');
    ok(/1900년 이후/.test(t1), '[7c] 1899년 생년월일 → 이유 토스트', t1);
    const t2 = await toastOf('#ltBirth', (new Date().getFullYear() + 1) + '-01-01');
    ok(/미래 날짜/.test(t2), '[7c] 미래 생년월일 → 이유 토스트', t2);
    const t3 = await toastOf('#ltBirth', '1985-13-45');
    ok(/13월은 없는 달/.test(t3), '[7c] 1985-13-45 → 이유 토스트', t3);
    await p.evaluate(() => { location.hash = '#home'; document.getElementById('tripSet').open = true; }); await W(250);
    await p.fill('#tripStart', '2027-01-20'); await p.locator('#tripStart').blur(); await W(150);
    const t4 = await toastOf('#tripEnd', '2027-01-10');
    ok(/종료일이 시작일보다 빠릅니다/.test(t4), '[7c] 종료일<시작일 → 이유 토스트', t4);
    await p.evaluate(() => { location.hash = '#safe'; }); await W(250);
    await p.locator('#tlDepTime').scrollIntoViewIfNeeded();
    const t5 = await toastOf('#tlDepTime', '25:00'); const tin = '#tlDepTime';
    ok(/25:00/.test(t5) && /없는 시각/.test(t5), '[7c] 25:00 → 이유 토스트', { tin, t5 });
    ok(errs.length === 0, '[6·7] 페이지 오류 0', errs);
    await ctx.close();
  }
  /* [5] /rx/ · [7a] sw */
  {
    const rx = fs.readFileSync(path.join(ROOT, 'rx/index.html'), 'utf8');
    ok(/property="og:title" content="내 약, 이 나라에 가져가도 될까\? — 약국에서 2분 판정"/.test(rx) && /og:url" content="https:\/\/angelsanho-cpu\.github\.io\/travel-console\/rx\/"/.test(rx) && /rx-og\.png/.test(rx) && /name="robots" content="noindex"/.test(rx) && /rel="canonical" href="https:\/\/angelsanho-cpu\.github\.io\/travel-console\/"/.test(rx), '[5] /rx/ 자체 OG·noindex·canonical');
    ok(fs.existsSync(path.join(ROOT, 'rx-og.png')), '[5] rx-og.png 존재');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(!/og-image\.png/.test((/const CORE = \[[^\]]*\]/.exec(sw) || [''])[0]) && /v3\.\d+ 서비스워커/.test(sw), '[7a] sw CORE에서 og-image.png 제거 · 주석 v3.5');
    ok(/url\.pathname === scope/.test(sw), '[5] /rx/ 문서가 index.html 캐시를 덮어쓰지 않음');
    if (!/^file:/.test(URL)) {
      const base = URL.replace(/index\.html$/, '');
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */ const p = await ctx.newPage();
      await p.goto(base + 'rx/'); await W(1500);
      const s = await p.evaluate(() => ({ h: location.hash, rx: document.body.classList.contains('rx-mode'), f: document.activeElement && document.activeElement.id }));
      ok(s.h === '#rx' && s.rx && s.f === 'mkName', '[5] 브라우저로 /rx/ → 0.5초 뒤 #rx 모드·입력칸 포커스', s);
      await ctx.close();
    }
  }
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
