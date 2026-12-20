/* v0.4.1 신규 기능 테스트: 최저가 갈아타기 · 환율 확인일 경고 · 지출 기록 · 복약 시차 카드 */
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
  const p = await ctx.newPage();
  const errs = []; let ext = 0;
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) ext++; });
  await p.goto(URL);
  await p.evaluate(([s, e, c, old]) => {
    localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '테스트', start: s, end: e, country: 'JP' }));
    localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'hotelaaa01', type: 'stay', title: '신주쿠 호텔', provider: '아고다', code: '1658432907', sd: e, st: '15:00', ed: '', et: '', price: 389000, cur: 'KRW', cd: c, ct: '23:59', att: [] }]));
    localStorage.setItem('pjtc.v01.fx', JSON.stringify({ rates: { JPY: 926 }, mine: { JPY: true }, date: old }));
  }, [iso(-1), iso(4), iso(2), iso(-10)]);
  await p.reload(); await p.waitForTimeout(500);

  /* K8 환율 확인일 경고 */
  const al = await p.textContent('#homeAlerts');
  ok(/환율 확인 10일 지남/.test(al) && /여행 중에는 3일/.test(al), 'K8 홈: 확인일 10일 지남 경고(여행 중 3일 기준)', al.slice(0, 200));
  ok(/10일 전/.test(await p.textContent('#qfxHint')), 'K8 빠른 환율에 "10일 전" 표시');
  await p.click('#quickFx'); await p.click('#qsFullFx'); await p.waitForTimeout(250);
  ok(await p.isVisible('#fxStale') && /10일 지남/.test(await p.textContent('#fxStale')), 'K8 환율 탭 경고 배너');
  await p.click('#fxStale [data-openrates]'); await p.waitForTimeout(150);
  await p.fill('#fxr-JPY', '900'); await p.waitForTimeout(200);
  ok(!(await p.isVisible('#fxStale')), 'K8 환율을 고치면 경고 사라짐');

  /* K9 지출 기록 */
  await p.fill('#spAmt', '1200*2');
  await p.click('#spPay [data-pay="cash"]');
  await p.click('#spCat [data-spcat="food"]');
  await p.fill('#spMemo', '라멘');
  await p.click('#spAdd'); await p.waitForTimeout(200);
  const st1 = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.spend')).items[0]);
  ok(st1 && st1.amt === 2400 && st1.cur === 'JPY' && st1.krw === 21600 && st1.pay === 'cash', 'K9 현금 ¥2,400 → ₩21,600 (100엔=900)', st1);
  await p.click('#spPay [data-pay="card"]');
  await p.fill('#spAmt', '10000'); await p.press('#spAmt', 'Enter'); await p.waitForTimeout(200);
  const st2 = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.spend')).items[1]);
  ok(st2 && st2.krw === Math.round(90000 * 1.012), 'K9 카드 ¥10,000 → 해외 수수료 1.2% 포함 ₩91,080', st2);
  await p.fill('#spBudget', '1000000'); await p.waitForTimeout(200);
  const sum = await p.textContent('#spSum');
  ok(/₩112,680/.test(sum) && /남은 예산/.test(sum) && /하루/.test(sum), 'K9 합계·남은 예산·하루 사용 가능액', sum);
  ok(/식비/.test(await p.textContent('#spCats')), 'K9 분류별 막대');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#spCsv')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  ok(/^﻿"날짜"/.test(csv) && /"라멘"/.test(csv) && csv.split('\r\n').length === 3, 'K9 CSV(BOM·헤더·2건)');
  await p.fill('#spBudget', '1000000');
  await p.click('#spList [data-spdel]'); await p.waitForTimeout(200);
  await p.click('#sheetOk'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.spend')).items.length) === 1, 'K9 삭제는 시트 확인 후');
  await p.click('.nav-btn[data-tab="home"]'); await p.waitForTimeout(250);
  ok(/오늘/.test(await p.textContent('#homeSpendBody')) && /하루 사용 가능/.test(await p.textContent('#homeSpendBody')), 'K9 홈 지출 요약');

  /* K6 최저가 갈아타기 */
  await p.click('.nav-btn[data-tab="wallet"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => document.querySelectorAll('#swV option').length) === 1, 'K6 금액 있는 예약이 후보로');
  await p.fill('#swAmt', '310000'); await p.waitForTimeout(150);
  let out = await p.textContent('#swOut');
  ok(/79,000 아낌/.test(out) && /새 예약을 먼저/.test(out), 'K6 ₩389,000 → ₩310,000: 79,000 아낌 + 순서 안내', out.slice(0, 120));
  await p.fill('#swFee', '20000'); await p.fill('#swExtra', '15000'); await p.waitForTimeout(150);
  out = await p.textContent('#swOut');
  ok(/44,000 아낌/.test(out), 'K6 취소 수수료·기타 차이 반영 → 44,000', out.slice(0, 80));
  await p.selectOption('#swNewCancel', 'nonref'); await p.waitForTimeout(150);
  ok(/환불 불가/.test(await p.textContent('#swOut')) && await p.evaluate(() => document.querySelector('#swOut .verdict').classList.contains('is-warn')), 'K6 환불 불가면 주의 판정');
  await p.fill('#swAmt', '400000'); await p.waitForTimeout(150);
  ok(/손해/.test(await p.textContent('#swOut')), 'K6 더 비싸면 손해 판정');
  await p.fill('#swAmt', '300000'); await p.fill('#swFee', '0'); await p.fill('#swExtra', '0'); await p.waitForTimeout(150);
  await p.click('#swAddNew'); await p.waitForTimeout(200);
  ok(await p.isVisible('#wForm') && await p.inputValue('#wPrice') === '300000' && await p.inputValue('#wTitle') === '신주쿠 호텔' && /갈아타기/.test(await p.inputValue('#wMemo')), 'K6 새 예약 폼 미리 채움');
  await p.click('#wCancelBtn').catch(() => {});

  /* K11 복약 시차 카드 */
  await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(250); /* v2.0: 복약 시차는 약사 안전 탭 */
  ok(await p.inputValue('#mtzOff') === '0' && /일본/.test(await p.textContent('#mtzOffHint')), 'K11 나라 기본 시차(일본 0)');
  await p.fill('#mtzOff', '-8'); await p.waitForTimeout(150);
  await p.fill('#mtzList input[data-mf="name"]', '피임약');
  await p.selectOption('#mtzList select[data-mf="kind"]', 'pop3');
  await p.fill('#mtzList input[data-mf="times"]', '08:00'); await p.waitForTimeout(150);
  let mo = await p.textContent('#mtzOut');
  ok(/한국 08:00 = 현지 00:00/.test(mo), 'K11 한국 08:00 = 현지 00:00 (−8)', mo.slice(0, 120));
  ok(/하루 2시간씩/.test(mo) && /4일에 걸쳐/.test(mo) && /4일째 08:00/.test(mo), 'K11 전통형 POP: 하루 2시간씩 4일 단계 전환', mo);
  await p.selectOption('#mtzList select[data-mf="kind"]', 'coc'); await p.waitForTimeout(150);
  mo = await p.textContent('#mtzOut');
  ok(/허용 시간 24시간 안/.test(mo), 'K11 복합 경구피임약: 8시간 늦어짐은 24시간 안', mo.slice(0, 200));
  await p.fill('#mtzOff', '7'); await p.waitForTimeout(150);
  ok(/앞당김/.test(await p.textContent('#mtzOut')) && /17시간/.test(await p.textContent('#mtzOut')), 'K11 +7: 간격 17시간으로 앞당김(늦은 복용 아님)');
  await p.fill('#mtzOff', '-17'); await p.waitForTimeout(150);
  ok(/앞당김/.test(await p.textContent('#mtzOut')), 'K11 −17(미국 서부)은 −24 보정으로 7시간 앞당김');
  await p.selectOption('#mtzList select[data-mf="kind"]', 'strict'); await p.waitForTimeout(150);
  ok(/직접 바꾸지 마세요/.test(await p.textContent('#mtzOut')), 'K11 시간 엄수 약은 의료진 조정표 안내');
  await p.click('#mtzAdd'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.mf === 'name'), 'K11 약 추가 후 이름 칸 포커스');
  /* 입력 직후 버튼 클릭(포커스 이탈 change에서 다시 그려 클릭이 사라지던 문제) */
  await p.fill('#mtzList .mtz-row:last-child input[data-mf="times"]', '09:00');
  await p.click('#mtzList .mtz-row:last-child [data-mdel]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.medtz')).meds.length) === 1, 'K11 시각 입력 직후 삭제 클릭이 먹힘');
  await p.click('#mtzAdd'); await p.waitForTimeout(100);
  await p.reload(); await p.waitForTimeout(500);
  await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(250); /* v2.0: 복약 시차는 약사 안전 탭 */
  ok(await p.inputValue('#mtzOff') === '-17' && await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.medtz')).meds.length) === 2, 'K11 저장·복원');

  /* 공통 */
  for (const t of ['home', 'wallet', 'fx', 'safe']) {
    if (t === 'fx') { await p.click('#quickFx'); await p.click('#qsFullFx'); } else await p.click('.nav-btn[data-tab="' + t + '"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, '390px 가로 넘침 없음: ' + t);
  }
  const small = await p.evaluate(() => [...document.querySelectorAll('#swapCard button, #spendCard button, #medTzCard button, #homeSpend button')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim().slice(0, 12)));
  ok(small.length === 0, '신규 버튼 44px 이상', small);
  await p.screenshot({ path: path.join(require('os').tmpdir(), 'pjtc-v041-tools.png'), fullPage: true });
  ok(errs.length === 0, '콘솔·페이지 오류 0', errs);
  ok(ext === 0, '외부 요청 0', ext);
  console.log('결과', pass, 'PASS /', fail, 'FAIL');
  await b.close();
})();
