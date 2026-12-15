/* v1.0 정식 버전 전수 테스트 — 예산·통합·도착·택스프리·타임라인·공유·시간대·백업 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const URL = 'file://' + path.resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const tap = async (p, sel) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const b = await l.boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seed = async (p, opt) => {
  await p.evaluate(([s, e, d1, d2, budget]) => {
    localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄 겨울', start: s, end: e, country: 'JP' }));
    localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
      { id: 'hotelaaa01', type: 'stay', title: '신주쿠 호텔', provider: '아고다', code: '1658432907', sd: s, st: '15:00', ed: d2, et: '11:00', price: 389000, cur: 'KRW', cd: d1, ct: '23:59', fee: 194500, place: '신주쿠', att: [] },
      { id: 'flightaa01', type: 'flight', title: '인천→나리타 KE703', provider: '대한항공', code: 'KXQZPL', sd: s, st: '09:10', ed: s, et: '11:30', price: 412000, cur: 'KRW', cd: '', ct: '', fee: 0, place: '나리타공항', att: [] },
      { id: 'busaaaa001', type: 'bus', title: '신주쿠→하코네', provider: '오다큐', code: '4829.193.551', sd: d2, st: '08:00', ed: d2, et: '10:00', price: 2400, cur: 'JPY', cd: '', ct: '', fee: 0, att: [] }
    ]));
    localStorage.setItem('pjtc.v01.spend', JSON.stringify({ items: [{ id: 'sp12345ab', d: e, t: '12:30', amt: 2400, cur: 'JPY', krw: 22320, cat: 'food', pay: 'cash', memo: '라멘' }], budget: budget, cat: 'food', pay: 'card' }));
    localStorage.setItem('pjtc.v01.fx', JSON.stringify({ rates: { JPY: 930, USD: 1400, EUR: 1560 }, date: e }));
    localStorage.setItem('pjtc.v01.v10', JSON.stringify({ welcomeSeen: true }));
  }, [iso(-1), iso(4), iso(1), iso(2), opt.budget || 1500000]);
  await p.reload(); await p.waitForTimeout(500);
};
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = []; let ext = 0;
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) ext++; });
  await p.goto(URL); await p.waitForTimeout(400);
  await seed(p, {});

  /* 예산 대시보드 */
  const hb = await p.textContent('#homeBudget');
  ok(/사전 예약/.test(hb) && /현지 지출/.test(hb) && /여행 총지출/.test(hb), '예산: 사전 예약+현지 지출+총지출', hb.slice(0, 120));
  ok(/823,320/.test(hb) && /845,640/.test(hb) && /654,360/.test(hb), '예산 금액: 예약 823,320 + 지출 22,320 = 845,640 · 잔액 654,360', hb.slice(0, 160));
  ok(/예산의 56% 사용/.test(hb), '예산 사용률 56%');
  ok(/사전 예약 포함/.test(await p.textContent('#spSum')), '지출 카드 남은 예산에 사전 예약 포함');
  ok(/여행 총지출/.test(await p.textContent('#fxBudgetBody')), '환율 탭 예산 카드');
  await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(150);
  await p.click('#tripSet summary'); await p.waitForTimeout(100);
  await p.fill('#tripBudget', '800000'); await p.waitForTimeout(300);
  ok(/예산 초과/.test(await p.textContent('#homeAlerts')), '예산 초과 홈 알림');
  ok(/초과/.test(await p.textContent('#homeBudget')), '예산 카드 초과 표시');

  /* 지갑 ↔ B9 */
  await p.evaluate(() => { location.hash = 'disrupt'; }); await p.waitForTimeout(250);
  const cs = await p.textContent('#b9Counts');
  ok(/지갑 연동/.test(cs) && /위약금 ₩194,500/.test(cs), 'B9: 지갑 연동 + 위약금', cs.slice(0, 140));
  ok(/한국 \d{1,2}\/\d{1,2}/.test(cs), 'B9: 한국 시각 병기');  /* 월을 12로 박지 않음 — 날짜가 지나도 깨지지 않게 */
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.state')).counts.some(c => c.wid === 'hotelaaa01')), 'B9: state.counts에 wid 저장');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.state')).counts.filter(c => c.wid).length === 1), 'B9: 지갑 연동 1건(중복 없음)');
  ok(/지갑 연동 1건/.test(await p.textContent('#countsLinked')), 'B9: 연동 현황 패널');
  await p.click('#b9PullWallet'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.state')).counts.length === 1), 'B9: 지갑에서 가져오기 중복 없음');

  /* 지갑 위약금 폼 */
  await p.evaluate(() => { location.hash = 'wallet'; }); await p.waitForTimeout(200);
  await p.click('#wAddBtn'); await p.waitForTimeout(200);
  await p.fill('#wTitle', '오사카 료칸');
  await p.fill('#wStartD', iso(2));
  await p.fill('#wCancelD', iso(1)); await p.fill('#wCancelT', '18:00');
  await p.fill('#wFee', '55000');
  await p.click('#wSaveBtn'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const w = JSON.parse(localStorage.getItem('pjtc.v01.wallet')); return w.find(x => x.title === '오사카 료칸').fee === 55000; }), '지갑: 위약금 저장');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.state')).counts.some(c => c.name === '오사카 료칸' && c.fee === 55000)), '지갑 저장 즉시 B9 연동');

  /* 타임라인 */
  await p.click('#wViewToggle [data-wview="timeline"]'); await p.waitForTimeout(350);
  const tl = await p.textContent('#wTimeline');
  ok(/숙소 없는 밤/.test(tl), '타임라인: 빈 밤 표시');
  ok(/신주쿠 호텔/.test(tl) && /인천→나리타/.test(tl), '타임라인: 숙소·항공 막대');
  ok(await p.evaluate(() => document.querySelectorAll('#wTimeline .tl-bar').length >= 3), '타임라인: 막대 3개 이상');
  ok(await p.evaluate(() => document.getElementById('wList').hidden), '타임라인: 목록 숨김');
  await p.click('#wTimeline .tl-bar.stay'); await p.waitForTimeout(250);
  ok(await p.isVisible('#showcase'), '타임라인: 막대 클릭 → 예약 제시');
  await p.evaluate(() => document.getElementById('scClose').click()); await p.waitForTimeout(150);

  /* 도착 첫 1시간 */
  await p.evaluate(() => { location.hash = 'arrival'; }); await p.waitForTimeout(300);
  await p.click('#arrPull'); await p.waitForTimeout(300);
  ok(await p.inputValue('#arrLodge') === '신주쿠 호텔', 'K7: 지갑 숙소 자동 채움');
  ok(await p.inputValue('#arrTime') === '11:30', 'K7: 지갑 항공 도착 시각 자동 채움(v3.5.0: 출발 09:10이 아니라 도착 11:30)');
  /* 아래 짐 공백·막차 판정 시나리오는 이른 착륙(09:10)을 가정해 직접 입력 */
  await p.fill('#arrTime', '09:10'); await p.dispatchEvent('#arrTime', 'change'); await p.waitForTimeout(250);
  const av = await p.textContent('#arrVerdict');
  ok(/짐 공백/.test(av) && /체크인까지/.test(av), 'K7: 체크인 전 짐 공백 판정', av.slice(0, 120));
  await p.fill('#arrLast', '10:00'); await p.dispatchEvent('#arrLast', 'change'); await p.waitForTimeout(250);
  ok(/택시 확정|막차/.test(await p.textContent('#arrVerdict')), 'K7: 막차 놓침 → 택시 판정');
  await p.selectOption('#arrMode', 'taxi'); await p.waitForTimeout(100); await p.waitForTimeout(250);
  ok(!/택시 확정/.test(await p.textContent('#arrVerdict')), 'K7: 택시 모드는 막차 판정 제외');
  ok(/60분 연착|120분 연착/.test(await p.textContent('#arrPlanB')), 'K7: 연착 플랜 B');

  /* 택스프리 */
  await p.evaluate(() => { location.hash = 'taxfree'; }); await p.waitForTimeout(300);
  let tf = await p.textContent('#tfOut');
  ok(/¥50,000/.test(tf) && /¥3,864/.test(tf), 'K10: 일본 ¥50,000 → 환급 ¥3,864', tf.slice(0, 120));
  await tap(p, '[data-tfc="TH"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => document.getElementById('tfCur').value === 'THB'), 'K10: 태국 선택 시 THB');
  await p.fill('#tfAmt', '1000'); await p.dispatchEvent('#tfAmt', 'input'); await p.waitForTimeout(250);
  ok(/금액 부족/.test(await p.textContent('#tfOut')), 'K10: 태국 최소 2,000밧 미달 판정');
  await tap(p, '[data-tfc="JP"]'); await p.waitForTimeout(250);
  ok(await p.evaluate(() => document.getElementById('tfCur').value === 'JPY'), 'K10: 일본 재선택 시 JPY');
  await tap(p, '#tfCheck [data-tfck="0"]'); await p.waitForTimeout(250);
  ok(/1\/6/.test(await p.textContent('#tfCheckBadge')), 'K10: 체크리스트 진행');

  /* 공유 마스킹 */
  await p.evaluate(() => { location.hash = 'day'; }); await p.waitForTimeout(250);
  await p.evaluate(() => { const m = document.getElementById('pMask'); m.checked = true; m.dispatchEvent(new Event('change')); });
  const masked = await p.evaluate(() => window.PJTC.makePLink());
  const mp = await p.evaluate(u => { const h = '#' + u.split('#')[1]; return window.PJTC.readPLink(h); }, masked);
  ok(mp.w.every(x => !x.code && !x.price), 'K13: 가림 링크에 예약번호·금액 없음', mp.w);
  await p.evaluate(() => { const m = document.getElementById('pMask'); m.checked = false; m.dispatchEvent(new Event('change')); });
  const open = await p.evaluate(() => window.PJTC.makePLink());
  const op = await p.evaluate(u => { const h = '#' + u.split('#')[1]; return window.PJTC.readPLink(h); }, open);
  ok(op.w.some(x => x.code === '1658432907' && x.price === 389000), 'K13: 해제 링크에 예약번호·금액 포함', op.w);
  const pp = await ctx.newPage(); pp.on('pageerror', e => errs.push('P ' + e.message));
  await pp.goto(masked); await pp.waitForTimeout(400);
  const pw = await pp.textContent('#pWallet');
  ok(/번호·금액 가림/.test(pw) && /예약번호 ••••/.test(pw) && !/1658432907/.test(pw), 'K13: P 화면 가림 표시', pw.slice(0, 120));
  ok(/신주쿠 호텔/.test(pw) && /P VIEW|읽기 전용/.test(await pp.textContent('body')), 'K13: P 화면 예약 요약');
  ok(await pp.evaluate(() => getComputedStyle(document.getElementById('dayShareCard')).display === 'none'), 'K13: P 화면에서 공유 설정 숨김');
  await pp.close();

  /* F12 시간대 — 날짜 고정 실패를 없애려고 ‘아직 지나지 않은 겨울 12/6’을 쓴다 */
  const FY = (function () { const y = new Date().getFullYear(); return Date.parse(y + '-12-06T22:59:00Z') > Date.now() ? y : y + 1; })();
  await p.evaluate(([fy, wd]) => {
    const d6 = fy + '-12-06', d8 = fy + '-12-08', d10 = fy + '-12-10';
    localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: d6, end: d10, country: 'EU' }));
    localStorage.setItem('pjtc.v01.state', JSON.stringify({ counts: [{ id: 'abcd1234', name: '파리 호텔', at: d6 + 'T23:59', fee: 100000 }], theme: 'auto' }));
    /* 지갑 카운트다운은 72시간 안 마감만 잡으므로, 기준 확인용 예약은 이틀 뒤(파리 23:59)로 둔다 */
    localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'paris00001', type: 'stay', title: '파리 호텔', sd: wd, st: '15:00', ed: wd, et: '11:00', price: 300000, cur: 'KRW', cd: wd, ct: '23:59', fee: 0, att: [] }]));
  }, [FY, iso(1)]);
  await p.reload(); await p.waitForTimeout(500);
  const st = await p.evaluate(() => window.PJTC.countStatus().find(x => /-12-06T23:59/.test(x.atText)) || null);
  ok(st && st.at === Date.parse(FY + '-12-06T22:59:00Z'), 'F12: 파리 23:59 = 22:59Z', st && st.at);
  ok(/한국 12\/07 07:59/.test(await p.textContent('#b9Counts')), 'F12: 한국 시각 12/07 07:59');
  const W = await p.evaluate(d => { const A = window.PJTC.analyzeWallet(); const r = A.cancels[0]; return r ? { n: A.cancels.length, left: r.left, exp: window.PJTC.zonedEpoch(d, '23:59', 'Europe/Paris') - Date.now() } : { n: 0 }; }, iso(1));
  ok(W.n === 1 && Math.abs(W.left - W.exp) < 2000, 'F12: 지갑 카운트다운도 파리 시각 기준(한국 시각 아님)', W);
  const summer = await p.evaluate(() => window.PJTC.zonedEpoch('2026-07-10', '23:59', 'Europe/Paris'));
  ok(summer === Date.parse('2026-07-10T21:59:00Z'), 'F12: 서머타임(+2) 7월 파리 23:59 = 21:59Z', summer);
  const winter = await p.evaluate(() => window.PJTC.zonedEpoch('2026-12-06', '23:59', 'Europe/Paris'));
  ok(winter === Date.parse('2026-12-06T22:59:00Z'), 'F12: 겨울(+1) 12월 파리 23:59 = 22:59Z', winter);

  /* 통합 백업 */
  await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(200);
  await p.evaluate(() => { document.getElementById('tripSet').open = true; }); await p.waitForTimeout(150);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#backupBtn')]);
  const bj = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(bj.app === 'pjtc' && /^3\.[0-9]$/.test(bj.v) && bj.mk === 'full', '백업: 전체 백업 포맷 (v3.0부터 v: "3.x", v2.0·v1.0 백업도 복원 호환)'); /* v3.0·v3.1 */
  ok(bj.ls.wallet && bj.ls.state && bj.ls.v10 && bj.ls.preSample === undefined, '백업: 설정·지갑 포함, 샘플 스냅샷 제외');
  const legacy = { 'pjtc.v01.trip': JSON.stringify({ name: '레거시 여행', start: iso(0), end: iso(2), country: 'JP' }), 'pjtc.v01.wallet': JSON.stringify([{ id: 'legacy0001', type: 'stay', title: '레거시 호텔', sd: iso(0), price: 100000, cur: 'KRW', att: [] }]) };
  const lp = path.join(require('os').tmpdir(), 'pjtc-legacy-' + Date.now() + '.json');
  fs.writeFileSync(lp, JSON.stringify(legacy));
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  await p.setInputFiles('#restoreFile', lp); await p.waitForTimeout(300);
  ok(/이전 버전 백업/.test(await p.textContent('#sheetBody')) && /레거시 여행/.test(await p.textContent('#sheetBody')), '복원: 구버전 백업 요약');
  await p.click('#sheetOk'); await p.waitForTimeout(900);
  ok(await p.inputValue('#tripName') === '레거시 여행', '복원: 구버전 키 정상 적용');
  fs.unlinkSync(lp);

  /* 샘플 · 빈 상태 */
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(500);
  ok(!(await p.evaluate(() => document.getElementById('v10Welcome').hidden)), '첫 실행 안내 표시');
  ok(/약 걱정은 약사에게/.test(await p.textContent('#v10Welcome')) && (await p.$$('#v10Welcome .v10-steps > div')).length === 3, '첫 실행 3단계 안내 (v2.0 문구)');
  await p.click('#v352Wel > summary'); await p.waitForTimeout(150); /* v3.5.2: 웰컴은 접힌 한 줄 */
  await p.click('#welcomeSample'); await p.waitForTimeout(800);
  ok(!(await p.evaluate(() => document.getElementById('v10SampleBar').hidden)), '샘플 배너 표시');
  ok(/도쿄 겨울 샘플/.test(await p.inputValue('#tripName')), '샘플 여행 로드');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.wallet')).length === 5), '샘플 예약 5건');
  await p.evaluate(() => document.getElementById('v10SampleExit').click()); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !localStorage.getItem('pjtc.v01.wallet')), '샘플 종료 후 원래(빈) 기록 복귀');

  /* 뷰포트·다크·넘침·오류 */
  for (const [w, h] of [[390, 844], [360, 800], [1024, 768]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const tab of ['home', 'wallet', 'fx', 'talk', 'tools', 'arrival', 'taxfree']) {
      await p.evaluate(t => { location.hash = t; }, tab); await p.waitForTimeout(150);
      const sw = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(sw === 0, `${w}px ${tab} 가로 넘침 0`, sw);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => document.documentElement.dataset.theme = 'dark'); await p.waitForTimeout(200);
  /* v2.1 디자인 리프레시: 색 코드 대신 실제 대비(WCAG AA 4.5:1)로 확인 */
  const crs = async () => p.evaluate(() => {
    const cs = getComputedStyle(document.documentElement), v = k => cs.getPropertyValue(k).trim();
    const L = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    let min = 99, who = '';
    ['--bad', '--good', '--warn', '--accent', '--muted', '--text-2'].forEach(f => ['--bg', '--surface', '--surface-3'].forEach(bg => { const r = cr(v(f), v(bg)); if (r < min) { min = r; who = f + '/' + bg; } }));
    return { min: Math.round(min * 100) / 100, who };
  });
  const crD = await crs();
  ok(crD.min >= 4.5, '다크모드 빨강 등 상태 색 대비 4.5:1 이상', crD);
  await p.evaluate(() => document.documentElement.dataset.theme = 'light'); await p.waitForTimeout(150);
  const crL = await crs();
  ok(crL.min >= 4.5, '라이트모드 상태 색 대비 4.5:1 이상', crL);
  await p.evaluate(() => document.documentElement.dataset.theme = 'dark'); await p.waitForTimeout(150);
  ok(errs.length === 0, 'JS 오류 0', errs.slice(0, 3));
  ok(ext === 0, '외부 요청 0', ext);

  console.log(`\n결과 ${pass} PASS / ${fail} FAIL`);
  await b.close();
  if (fail) process.exit(1);
})();
