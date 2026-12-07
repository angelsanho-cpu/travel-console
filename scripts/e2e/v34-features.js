/* v3.4 테스트: 지연·결항 보상 판정(EU 261/2004 · UK261) · 청구 편지 · 청구 기록·14일 알림 · 홈 한 줄
   실행: node scripts/e2e/v34-features.js  (TZ=America/Los_Angeles 로도 통과해야 함) */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const PAGE_URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const hm = n => { const d = new Date(Date.now() + n * 36e5); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 } });
  const p = await ctx.newPage();
  const st = { errs: [], ext: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) st.ext.push(r.url()); });
  await p.goto(PAGE_URL);
  await p.waitForTimeout(300);
  if (opts.init) {
    await p.evaluate(opts.init, opts.arg || null);
    if (opts.hash) { await p.goto('about:blank'); await p.goto(PAGE_URL + opts.hash); } else await p.reload();
    await p.waitForTimeout(500);
  } else if (opts.hash) { await p.goto('about:blank'); await p.goto(PAGE_URL + opts.hash); await p.waitForTimeout(500); }
  return { p, st, ctx };
}
/* 파리 여행이 막 끝남: 귀국편 KE902 CDG→ICN 이 어제 도착 */
const seedBack = ([s, e]) => {
  localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
  localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
    { id: 'fl00001', type: 'flight', title: 'KE901 ICN→CDG', provider: '대한항공', code: 'KXQZPL', sd: s, st: '13:05', ed: s, et: '18:25', price: 900000, cur: 'KRW', sz: 'KR', ez: 'L', att: [] },
    { id: 'fl00002', type: 'flight', title: 'KE902 CDG→ICN', provider: '대한항공', code: 'KXQZPL', sd: e, st: '09:00', ed: e, et: '10:00', price: 0, cur: 'KRW', sz: 'L', ez: 'KR', att: [] }
  ]));
};

(async () => {
  const b = await chromium.launch();

  /* ---------- A. 버전 ---------- */
  {
    const { p, st } = await newPage(b);
    ok(/v3\.4/.test(await p.title()) && await p.evaluate(() => PJTC.version) === '3.4', 'A1 제목·훅 v3.4');
    ok(await p.locator('#compNudge').isHidden(), 'A2 지갑이 비면 홈 보상 한 줄 숨김');
    ok(st.errs.length === 0 && st.ext.length === 0, 'A3 콘솔 오류 0·외부 요청 0', [st.errs, st.ext]);
    await p.context().close();
  }

  /* ---------- B. 적용 범위(한국 여행자 기준) ---------- */
  {
    const { p } = await newPage(b);
    const L = await p.evaluate(() => [
      PJTC.compLaw('CDG', 'ICN', 'kr'), PJTC.compLaw('ICN', 'CDG', 'kr'), PJTC.compLaw('ICN', 'CDG', 'eu'), PJTC.compLaw('ICN', 'LHR', 'kr'),
      PJTC.compLaw('ICN', 'LHR', 'uk'), PJTC.compLaw('ICN', 'LHR', 'eu'), PJTC.compLaw('LHR', 'ICN', 'ot'), PJTC.compLaw('ICN', 'NRT', 'eu'), PJTC.compLaw('ZRH', 'ICN', 'ot')
    ].map(x => x.law));
    ok(L[0] === 'eu', 'B1 유럽 출발 한국 항공사 → EU261', L);
    ok(L[1] === '', 'B2 인천→유럽 한국 항공사 → 대상 아님', L);
    ok(L[2] === 'eu', 'B3 인천→유럽 EU 항공사 → EU261', L);
    ok(L[3] === '' && L[4] === 'uk' && L[5] === 'uk', 'B4 인천→영국: 한국 항공사 아님 · 영국/EU 항공사 UK261', L);
    ok(L[6] === 'uk', 'B5 영국 출발은 항공사 무관 UK261', L);
    ok(L[7] === '', 'B6 아시아 노선은 EU 항공사여도 대상 아님', L);
    ok(L[8] === 'eu', 'B7 스위스 출발도 EU261', L);
    await p.context().close();
  }

  /* ---------- C. 금액·조건 ---------- */
  {
    const { p } = await newPage(b);
    const R = await p.evaluate(() => ({
      long5: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', hrs: 5 }),
      long35: PJTC.comp({ from: 'ICN', to: 'FRA', car: 'eu', hrs: 3.5 }),
      under3: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', hrs: 2.5 }),
      short: PJTC.comp({ from: 'BCN', to: 'FCO', car: 'eu', hrs: 3 }),
      mid: PJTC.comp({ from: 'CDG', to: 'IST', car: 'eu', hrs: 3 }),
      intra: PJTC.comp({ from: 'HEL', to: 'LIS', car: 'eu', hrs: 3 }),
      uk: PJTC.comp({ from: 'LHR', to: 'ICN', car: 'kr', hrs: 4 }),
      ukShort: PJTC.comp({ from: 'LHR', to: 'CDG', car: 'uk', hrs: 3 }),
      c14: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', kind: 'cancel', notice: 'ge14' }),
      c7: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', kind: 'cancel', notice: 'lt7' }),
      deny: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', kind: 'deny' }),
      wx: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', hrs: 6, cause: 'weather' }),
      tech: PJTC.comp({ from: 'CDG', to: 'ICN', car: 'kr', hrs: 6, cause: 'tech' }),
      none: PJTC.comp({ from: 'ICN', to: 'NRT', car: 'kr', hrs: 6 }),
      same: PJTC.comp({ from: 'ICN', to: 'ICN', car: 'kr', hrs: 6 })
    }));
    ok(R.long5.amt === 600 && R.long5.cur === '€' && R.long5.level === 'high' && R.long5.km > 8000, 'C1 파리→인천 5시간: €600 가능성 높음', R.long5);
    ok(R.long35.amt === 600 && R.long35.min === 300, 'C2 3,500km 초과 3~4시간: 절반(€300)까지 줄일 수 있음', R.long35);
    ok(R.under3.amt === 0 && R.under3.level === 'none', 'C3 3시간 미만: 현금 보상 없음', R.under3);
    ok(R.short.amt === 250, 'C4 1,500km 이하 €250', R.short);
    ok(R.mid.amt === 400, 'C5 1,500~3,500km €400', R.mid);
    ok(R.intra.amt === 400 && R.intra.km > 1500, 'C6 EU 안 1,500km 초과 €400', R.intra);
    ok(R.uk.amt === 520 && R.uk.cur === '£' && R.ukShort.amt === 220, 'C7 영국 £520 · £220', [R.uk.amt, R.ukShort.amt]);
    ok(R.c14.amt === 0 && R.c7.level === 'mid' && R.c7.amt === 600, 'C8 결과 14일 전 통보 0 · 7일 이내는 조건부', [R.c14.amt, R.c7.level]);
    ok(R.deny.level === 'high' && R.deny.amt === 600, 'C9 탑승 거부 보상', R.deny);
    ok(R.wx.level === 'low' && /돌봄 의무는 그대로/.test(R.wx.notes.join(' ')), 'C10 악천후: 받기 어려움 + 돌봄은 그대로', R.wx);
    ok(R.tech.level === 'high' && /C-257\/14/.test(R.tech.notes.join(' ')), 'C11 기술 결함: 대개 특별한 사정 아님(판례)', R.tech.notes);
    ok(R.none.law === '' && R.none.amt === 0, 'C12 인천→나리타는 대상 아님', R.none);
    ok(R.same === null, 'C13 출발=도착이면 판정 안 함');
    ok(R.long5.care === 4 && R.under3.care === null && R.short.care === 2, 'C14 돌봄 기준 시간 2·3·4시간', [R.long5.care, R.under3.care, R.short.care]);
    await p.context().close();
  }

  /* ---------- D. 지갑 항공편 읽기 ---------- */
  {
    const { p } = await newPage(b);
    const P = await p.evaluate(() => [
      PJTC.compParse({ type: 'flight', title: 'KE902 CDG→ICN', provider: '대한항공', sd: '2026-12-01', code: 'KXQZPL' }),
      PJTC.compParse({ type: 'flight', title: '파리 CDG → 인천', provider: '에어프랑스', sd: '2026-12-01' }),
      PJTC.compParse({ type: 'flight', title: '인천 → 프랑크푸르트 LH713', provider: 'Lufthansa', sd: '2026-12-01' })
    ]);
    ok(P[0].from === 'CDG' && P[0].to === 'ICN' && P[0].flt === 'KE902' && P[0].car === 'kr' && P[0].pnr === 'KXQZPL', 'D1 코드 제목 읽기', P[0]);
    ok(P[1].from === 'CDG' && P[1].to === 'ICN' && P[1].car === 'eu', 'D2 한글 제목 + 에어프랑스', P[1]);
    ok(P[2].from === 'ICN' && P[2].to === 'FRA' && P[2].flt === 'LH713' && P[2].car === 'eu', 'D3 한글 공항명 + 루프트한자', P[2]);
    await p.context().close();
  }

  /* ---------- E. 화면: 돌발 탭 카드 ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(-6), iso(-1)], init: seedBack, hash: '#disrupt' });
    ok(await p.locator('#compCard').isVisible(), 'E1 돌발 탭에 보상 판정 카드');
    await p.selectOption('#compPick', 'fl00002'); await p.waitForTimeout(150);
    ok(await p.inputValue('#compFrom') === 'CDG' && await p.inputValue('#compTo') === 'ICN' && await p.inputValue('#compFlt') === 'KE902' && await p.inputValue('#compCar') === 'kr', 'E2 지갑 항공편 고르면 공항·편명·항공사 채움');
    await p.fill('#compHrs', '5'); await p.dispatchEvent('#compHrs', 'change'); await p.waitForTimeout(150);
    const out = await p.textContent('#compOut');
    ok(/€600/.test(out) && /받을 가능성 높음/.test(out), 'E3 결과 €600 · 가능성 높음', out.slice(0, 120));
    ok(/35%/.test(out) && /€210/.test(out), 'E4 대행 수수료 35% = €210 비교', out);
    ok(/지금 공항이라면/.test(out), 'E5 4시간 이상: 돌봄 안내');
    await p.fill('#compPax', '3'); await p.dispatchEvent('#compPax', 'change'); await p.waitForTimeout(100);
    ok(/3명이면 최대 €1,800/.test(await p.textContent('#compOut')), 'E6 인원 3명 합계');
    await p.click('#compKind [data-kind="cancel"]'); await p.waitForTimeout(100);
    ok(await p.locator('#compHrsF').isHidden() && await p.locator('#compNoticeF').isVisible() && /조건에 따라/.test(await p.textContent('#compOut')), 'E7 결항으로 바꾸면 통보 시점 입력');
    await p.click('#compKind [data-kind="delay"]');
    /* 편지 */
    await p.click('[data-comp="letter"]'); await p.waitForTimeout(150);
    const letter = await p.inputValue('#sheetText');
    ok(/Regulation \(EC\) No 261\/2004/.test(letter) && /KE902/.test(letter) && /KXQZPL/.test(letter) && /€600 per passenger/.test(letter) && /€1,800/.test(letter), 'E8 영문 편지: 규정·편명·예약번호·금액', letter.slice(0, 300));
    ok(/Sturgeon/.test(letter) && /Article 5\(3\)/.test(letter) && (letter.match(/Passenger \d/g) || []).length === 3 && /\[INCOMPLETE\]/.test(letter), 'E9 판례·특별한 사정 증거 요구·승객 3명 칸·빈칸 표시');
    ok(!/[가-힣]/.test(letter) && /Dear Korean Air Customer Relations/.test(letter), 'E10 편지에 한글 없음(대한항공 → Korean Air)', letter.match(/[가-힣]+/g));
    await p.click('#sheetCancel'); await p.waitForTimeout(100);
    /* 카운터 문장 */
    await p.click('[data-comp="counter"]'); await p.waitForTimeout(100);
    ok(/written confirmation of the delay/.test(await p.inputValue('#sheetText')), 'E11 카운터 영어 문장');
    await p.click('#sheetOk'); await p.waitForTimeout(100);
    /* 보냈어요 → 기록 + 캘린더 14일 뒤 */
    await p.click('[data-comp="sent"]'); await p.waitForTimeout(150);
    ok(/보낸 청구 1건/.test(await p.textContent('#compClaims')), 'E12 청구 기록');
    const ics = await p.evaluate(() => PJTC.calIcs());
    ok(/UID:claim-[a-z0-9]+@pjtc/.test(ics) && /보상 청구 답장 확인 · KE902/.test(ics), 'E13 14일 뒤 답장 확인 캘린더 일정');
    /* 받았어요 */
    await p.click('[data-claimgot]'); await p.waitForTimeout(100);
    await p.fill('#sheetText', '870000'); await p.click('#sheetOk'); await p.waitForTimeout(150);
    ok(/받은 보상 ₩870,000/.test(await p.textContent('#compClaims')), 'E14 받은 보상 기록');
    ok(!/UID:claim-/.test(await p.evaluate(() => PJTC.calIcs())), 'E15 받으면 답장 알림 빠짐');
    /* 새로고침해도 유지 */
    await p.reload(); await p.waitForTimeout(500);
    ok(/받은 보상 ₩870,000/.test(await p.textContent('#compClaims')) && await p.inputValue('#compHrs') === '5', 'E16 새로고침 후 입력·기록 유지');
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'E17 390px 가로 넘침 없음');
    ok(st.errs.length === 0 && st.ext.length === 0, 'E18 콘솔 오류 0·외부 요청 0', [st.errs, st.ext]);
    await p.context().close();
  }

  /* ---------- F. 대상 아닌 노선 안내 ---------- */
  {
    const { p } = await newPage(b, { hash: '#disrupt' });
    await p.selectOption('#compFrom', 'ICN'); await p.selectOption('#compTo', 'NRT'); await p.selectOption('#compCar', 'kr');
    await p.fill('#compHrs', '5'); await p.dispatchEvent('#compHrs', 'change'); await p.waitForTimeout(150);
    const out = await p.textContent('#compOut');
    ok(/현금 보상 대상 아님/.test(out) && /소비자분쟁해결기준/.test(out) && /1372/.test(out) && /몬트리올 협약 제19조/.test(out), 'F1 대상 아님 → 한국 기준·1372·몬트리올 안내', out);
    ok(await p.locator('[data-comp="letter"]').count() === 0, 'F2 대상 아니면 편지 버튼 없음');
    await p.context().close();
  }

  /* ---------- G. 홈 한 줄(유럽 노선 도착 후 3일) ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(-6), iso(-1)], init: seedBack });
    ok(await p.evaluate(() => PJTC.compNudge()) === 'fl00002', 'G1 어제 도착한 CDG→ICN 귀국편');
    ok(await p.locator('#compNudge').isVisible() && /늦게 도착했나요/.test(await p.textContent('#compNudge')), 'G2 홈에 한 줄 노출');
    await p.click('#compNudge [data-nudge="go"]'); await p.waitForTimeout(300);
    ok(await p.locator('#compCard').isVisible() && await p.inputValue('#compFlt') === 'KE902', 'G3 보상 판정하기 → 돌발 탭, 항공편 채움');
    await p.goto('about:blank'); await p.goto(PAGE_URL + '#home'); await p.waitForTimeout(500);
    await p.click('#compNudge [data-nudge="no"]'); await p.waitForTimeout(100);
    ok(await p.locator('#compNudge').isHidden(), 'G4 제때 왔어요 → 숨김');
    await p.goto('about:blank'); await p.goto(PAGE_URL + '#home'); await p.waitForTimeout(400);
    ok(await p.locator('#compNudge').isHidden(), 'G5 숨김 유지');
    ok(st.errs.length === 0, 'G6 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  {
    /* 인천→나리타만 있으면 안 뜸 · 도착 전이면 안 뜸 */
    const { p } = await newPage(b, { arg: [iso(-3), iso(-1)], init: ([s, e]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'fl00009', type: 'flight', title: 'KE704 NRT→ICN', provider: '대한항공', sd: e, st: '09:00', ed: e, et: '11:30', price: 0, cur: 'KRW', att: [] }, { id: 'fl00010', type: 'flight', title: 'AF264 CDG→ICN', provider: '에어프랑스', sd: '2099-01-01', st: '09:00', ed: '2099-01-02', et: '05:00', price: 0, cur: 'KRW', att: [] }]));
    } });
    ok(await p.locator('#compNudge').isHidden(), 'G7 아시아 노선·미래 항공편은 한 줄 없음');
    await p.context().close();
  }

  /* ---------- H. 좁은 화면·다크 ---------- */
  {
    const { p } = await newPage(b, { w: 360, hash: '#disrupt' });
    await p.fill('#compHrs', '5'); await p.dispatchEvent('#compHrs', 'change'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 360, 'H1 360px 가로 넘침 없음');
    const small = await p.evaluate(() => Array.from(document.querySelectorAll('#compCard *')).filter(e => e.offsetParent && e.childNodes.length && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(s => s < 14).length);
    ok(small === 0, 'H2 글씨 14px 이상', small);
    const tiny = await p.evaluate(() => Array.from(document.querySelectorAll('#compCard button, #compCard select, #compCard input')).filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.id || e.textContent));
    ok(tiny.length === 0, 'H3 터치 대상 44px 이상', tiny);
    await p.context().close();
  }

  await b.close();
  console.log('\n' + pass + ' PASS / ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})();
