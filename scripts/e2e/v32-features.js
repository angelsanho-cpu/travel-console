/* v3.2 테스트: 알림 줄이기 · 결정 카드(딥링크)·결정 도장 · 약 여분 · 기내 휴대 약 · 귀국 후 시각 복귀 · 집 상비약
   실행: node scripts/e2e/v32-features.js  (TZ=America/Los_Angeles 로도 통과해야 함) */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const PAGE_URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const ym = n => iso(n).slice(0, 7);

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const st = { errs: [], ext: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) st.ext.push(u); });
  await p.goto(PAGE_URL + (opts.init ? '' : (opts.hash || '')));
  await p.waitForTimeout(300);
  if (opts.init) {
    await p.evaluate(opts.init, opts.arg || null);
    /* 해시 딥링크는 새 문서로 열어야 처음 열 때와 같다(같은 문서에서 해시만 바꾸면 hashchange 경로) */
    if (opts.hash) { await p.goto('about:blank'); await p.goto(PAGE_URL + opts.hash); }
    else await p.reload();
    await p.waitForTimeout(500);
  }
  /* v3.3: 홈 알림 설정은 한 줄 요약으로 접혀 있다 — 검사 전에 연다 */
  await p.evaluate(() => { const d = document.getElementById('calOpts'); if (d) d.open = true; });
  return { p, st, ctx };
}
/* 파리 여행: 시차 있음 · 항공 왕복 · 숙소 마감 cdDays 뒤 · 약 2개(인슐린 포함) */
const seed = ([s, e, cd, extra]) => {
  localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
  localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
    { id: 'fl00001', type: 'flight', title: 'KE901 ICN→CDG', sd: s, st: '13:05', ed: s, et: '18:25', price: 900000, cur: 'KRW', sz: 'KR', ez: 'L', att: [] },
    { id: 'fl00002', type: 'flight', title: 'KE902 CDG→ICN', sd: e, st: '21:00', ed: '', et: '', price: 0, cur: 'KRW', sz: 'L', ez: 'KR', att: [] },
    { id: 'st00001', type: 'stay', title: '파리 호텔', sd: s, st: '15:00', ed: e, et: '11:00', price: 612000, cur: 'KRW', cd: cd, ct: '23:59', fee: 120000, att: [] },
    { id: 'tr00001', type: 'tour', title: '루브르 입장', sd: s, st: '10:00', ed: s, et: '12:00', price: 30000, cur: 'KRW', att: [] }
  ]));
  localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'med001', name: '혈압약', kind: 'bp', times: '08:00' }, { id: 'med002', name: '인슐린', kind: 'ins', times: '08:00 20:00' }] }));
  if (extra) Object.keys(extra).forEach(k => localStorage.setItem('pjtc.v01.' + k, JSON.stringify(extra[k])));
};

(async () => {
  const b = await chromium.launch();

  /* ---------- A. 버전 ---------- */
  {
    const { p, st } = await newPage(b);
    ok(/파워J 여행 콘솔/.test(await p.title()) && /^3\.[2-9]$/.test(await p.evaluate(() => PJTC.version)), 'A1 제목·훅 v3.2 이상' /* v3.3: 3.3 허용 */);
    ok(await p.locator('#decCard').isHidden(), 'A2 결정할 것이 없으면 결정 카드 숨김');
    ok(st.errs.length === 0 && st.ext.length === 0, 'A3 콘솔 오류 0·외부 요청 0', [st.errs, st.ext]);
    await p.context().close();
  }

  /* ---------- B. 알림 줄이기(작심 제안 5) ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    const I = await p.evaluate(() => PJTC.calIcs());
    const ev = uid => I.split('BEGIN:VEVENT').find(x => x.indexOf('UID:' + uid + '@pjtc') >= 0) || '';
    const cancel = ev('st00001-cancel');
    ok(/TRIGGER:-P1D/.test(cancel) && /TRIGGER:-PT3H/.test(cancel) && !/TRIGGER:-P3D/.test(cancel), 'B1 마감 알림 기본 2개(하루 전·3시간 전)', cancel.slice(0, 400));
    ok(!/BEGIN:VALARM/.test(ev('tr00001')) && !/BEGIN:VALARM/.test(ev('st00001')), 'B2 투어·숙소 일정에는 알림 없음');
    ok((ev('fl00001').match(/BEGIN:VALARM/g) || []).length === 1, 'B3 항공편은 3시간 전 알림 하나');
    ok(!/UID:med-/.test(I), 'B4 복용 알람 기본 꺼짐');
    ok(!(await p.isChecked('#calMed')) && !(await p.isChecked('#calC3')) && await p.isChecked('#calCare'), 'B5 체크 기본값: 복용·3일 전 꺼짐, 약사 챙김 켜짐');
    const badge = await p.textContent('#calBadge');
    const n = (I.match(/BEGIN:VALARM/g) || []).length;
    ok(badge === '알림 ' + n + '개', 'B6 배지 = 실제 파일의 알림 수', [badge, n]);
    await p.check('#calC3'); await p.waitForTimeout(100);
    ok(/TRIGGER:-P3D/.test(await p.evaluate(() => PJTC.calIcs())), 'B7 “3일 전도” 켜면 추가');
    await p.check('#calMed'); await p.waitForTimeout(100);
    ok(/UID:med-/.test(await p.evaluate(() => PJTC.calIcs())), 'B8 복용 알람 켜면 추가');
    ok(/하루 평균 알림/.test(await p.textContent('#calPreview')), 'B9 알림이 많으면(하루 3개 초과) 경고', await p.textContent('#calPreview'));
    ok(st.errs.length === 0, 'B10 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- C. 결정 카드 · 딥링크 · 결정 도장(작심 제안 1·2) ---------- */
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    const I = await p.evaluate(() => PJTC.calIcs());
    const cancel = I.split('BEGIN:VEVENT').find(x => /UID:st00001-cancel/.test(x)) || '';
    ok(/#b=st00001/.test(cancel.replace(/\r\n /g, '')), 'C1 마감 일정 설명에 결정 화면 주소(#b=예약ID)', cancel.slice(0, 500));
    ok(await p.locator('#decCard').isVisible() && /파리 호텔/.test(await p.textContent('#decCard')), 'C2 3일 안 마감은 홈 맨 위 결정 카드');
    const order = await p.evaluate(() => { const a = document.getElementById('decCard'), t = document.getElementById('todayCard'); return !!(a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); });
    ok(order, 'C3 결정 카드가 오늘 한 장보다 위');
    ok(/120,000/.test(await p.textContent('#decCard')), 'C4 잃을 수 있는 금액(위약금) 표시');
    const h = await p.evaluate(() => [...document.querySelectorAll('#decCard [data-dec]')].map(e => e.getBoundingClientRect().height));
    ok(h.length === 3 && h.every(x => x >= 44), 'C5 버튼 3개·44px 이상', h);
    await p.click('[data-dec="keep"]'); await p.waitForTimeout(200);
    ok(/마감 전에 결정함/.test(await p.textContent('#decCard')) && /결정 도장 1개/.test(await p.textContent('#decCard')), 'C6 유지 → 도장', await p.textContent('#decCard'));
    ok(await p.evaluate(() => PJTC.stamps() === 1 && JSON.parse(localStorage.getItem('pjtc.v01.v32')).dec.st00001.d === 'keep'), 'C7 결정 저장');
    await p.click('[data-dec="close"]'); await p.waitForTimeout(150);
    ok(await p.locator('#decCard').isHidden(), 'C8 결정한 마감은 다시 묻지 않음');
    await p.context().close();
  }
  {
    /* 마감이 멀어도(10일) 알림 주소로 들어오면 그 예약 결정 카드 */
    const { p, st } = await newPage(b, { arg: [iso(20), iso(24), iso(10)], init: seed, hash: '#b=st00001' });
    ok(await p.locator('#decCard').isVisible() && /파리 호텔/.test(await p.textContent('#decCard')), 'C9 #b=ID 딥링크 → 그 예약 결정 카드');
    ok(await p.evaluate(() => location.hash) === '#home', 'C10 주소는 #home으로 정리(새로고침 시 반복 안 함)');
    /* 취소했어요 → 무료 취소 기록 시트 → 지킨 돈 도장 */
    await p.click('[data-dec="cancel"]'); await p.waitForTimeout(200);
    ok(/무료로 취소/.test(await p.textContent('#sheetTitle')), 'C11 취소했어요 → 무료 취소 기록 확인');
    await p.click('#sheetOk'); await p.waitForTimeout(300);
    const t = await p.textContent('#decCard');
    ok(/지킨 돈 \+₩120,000/.test(t) && /결정 도장 1개/.test(t), 'C12 취소 → 지킨 돈 도장', t);
    ok(await p.evaluate(() => !JSON.parse(localStorage.getItem('pjtc.v01.wallet')).some(v => v.id === 'st00001')), 'C13 예약 지갑에서 빠짐(기존 무료 취소 기록과 같은 흐름)');
    ok(st.errs.length === 0, 'C14 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  {
    const { p } = await newPage(b, { arg: [iso(20), iso(24), iso(-2)], init: seed, hash: '#b=st00001' });
    ok(await p.locator('#decCard').isHidden(), 'C15 마감이 지난 예약 딥링크는 카드 없음(안내 토스트)');
    await p.context().close();
  }
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    await p.evaluate(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {} });
    await p.click('[data-dec="ask"]'); await p.waitForTimeout(250);
    const toast = await p.evaluate(() => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; });
    ok(/복사/.test(toast), 'C16 동행에게 물어보기 → 공유/복사', toast);
    await p.context().close();
  }

  /* ---------- D. 약 여분(안심핑 제안 1) ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    ok(await p.locator('#spareCard').isVisible(), 'D1 약이 있으면 약 여분 카드');
    const S = await p.evaluate(() => PJTC.spare());
    ok(S.days === 5 && S.rows[0].need === 8 && S.rows[1].need === 16, 'D2 하루 횟수 × (5일 + 3일) = 8·16회분', S);
    await p.fill('[data-spare="med002"]', '10'); await p.press('[data-spare="med002"]', 'Tab'); await p.waitForTimeout(150);
    ok(/6회분 모자람/.test(await p.textContent('#spareList')), 'D3 가진 양 10 → 6회분 모자람', await p.textContent('#spareList'));
    const care = await p.evaluate(() => PJTC.care());
    const sp = care.find(c => c.uid === 'care-spare');
    const due = await p.evaluate(s => PJTC.zonedEpoch(s, '10:00', 'Asia/Seoul'), iso(3));
    ok(sp && sp.ms === due && /인슐린 6회분/.test(sp.sum), 'D4 출발 7일 전 10시(한국) 약 여분 알림', sp);
    await p.fill('[data-spare="med002"]', '20'); await p.press('[data-spare="med002"]', 'Tab'); await p.waitForTimeout(150);
    ok(!(await p.evaluate(() => PJTC.care())).some(c => c.uid === 'care-spare') && /충분합니다/.test(await p.textContent('#spareList')), 'D5 충분하면 알림 없음');
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v32')).have.med002) === 20, 'D6 가진 양 저장');
    ok(st.errs.length === 0, 'D7 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- E. 기내 휴대 약(안심핑 제안 3) ---------- */
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    const c = await p.evaluate(() => PJTC.carry());
    ok(/기내 가방/.test(c) && /인슐린/.test(c), 'E1 인슐린은 위탁 금지 문구', c);
    const I = await p.evaluate(() => PJTC.calIcs()).then(x => x.replace(/\r\n /g, ''));
    const fl = I.split('BEGIN:VEVENT').find(x => /UID:fl00001@pjtc/.test(x)) || '';
    ok(/약은 기내 가방에/.test(fl) && /위탁 수하물에 넣지/.test(fl), 'E2 항공 3시간 전 알림·설명에 기내 휴대 약', fl.slice(0, 500));
    await p.context().close();
  }
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: ([s, e]) => { localStorage.setItem('pjtc.v01.trip', JSON.stringify({ start: s, end: e, country: 'JP' })); localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'fl00001', type: 'flight', title: 'KE703', sd: s, st: '09:00', price: 1, cur: 'KRW', att: [] }])); } });
    ok(await p.evaluate(() => PJTC.carry()) === '', 'E3 약이 없으면 문구 없음');
    await p.context().close();
  }

  /* ---------- F. 귀국 후 원래 시각(안심핑 제안 4) ---------- */
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    const r = (await p.evaluate(() => PJTC.care())).find(c => c.uid === 'care-return');
    const due = await p.evaluate(s => PJTC.zonedEpoch(s, '08:00', 'Asia/Seoul'), iso(15));
    ok(r && r.ms === due, 'F1 귀국 다음 날 첫 복용 시각(한국)에 원래 시각 알림', [r, due]);
    const I = await p.evaluate(() => PJTC.calIcs()).then(x => x.replace(/\r\n /g, ''));
    ok(/혈압약 08:00/.test(I) && /인슐린 08:00·20:00/.test(I), 'F2 약별 원래 시각을 적음');
    await p.context().close();
  }
  {
    /* 일본(시차 0)은 만들지 않음 */
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: ([s, e, cd]) => { localStorage.setItem('pjtc.v01.trip', JSON.stringify({ start: s, end: e, country: 'JP' })); localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'med001', name: '혈압약', kind: 'bp', times: '08:00' }] })); } });
    ok(!(await p.evaluate(() => PJTC.care())).some(c => c.uid === 'care-return'), 'F3 한국과 시차 없는 나라는 복귀 알림 없음');
    await p.context().close();
  }

  /* ---------- G. 집 상비약 · 여행 후 정리(작심 제안 4) ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    const k = (await p.evaluate(() => PJTC.care())).find(c => c.uid === 'care-kit');
    const due = await p.evaluate(s => PJTC.zonedEpoch(s, '20:00', 'Asia/Seoul'), iso(15));
    ok(k && k.ms === due && /#k=1$/.test(k.url), 'G1 여행 다음 날 20시 “남은 상비약 정리” + #k=1 주소', k);
    await p.fill('#hkitName', '타이레놀'); await p.fill('#hkitExp', ym(120)); await p.click('#hkitAdd'); await p.waitForTimeout(150);
    await p.fill('#hkitName', '오래된 연고'); await p.fill('#hkitExp', ym(-40)); await p.click('#hkitAdd'); await p.waitForTimeout(150);
    await p.fill('#hkitName', '멀미약'); await p.fill('#hkitExp', ym(31)); await p.click('#hkitAdd'); await p.waitForTimeout(150);
    const txt = await p.textContent('#hkitList');
    ok(/기한 지남/.test(txt) && /곧 만료/.test(txt) && /사용 가능/.test(txt), 'G2 상태 3단계(지남·곧 만료·사용 가능)', txt);
    ok(/3개 · 지남 1/.test(await p.textContent('#hkitBadge')), 'G3 배지', await p.textContent('#hkitBadge'));
    const care = await p.evaluate(() => PJTC.care());
    ok(care.filter(c => /^kit-/.test(c.uid)).length === 2, 'G4 기한이 남은 약만 그 달 1일 알림', care.map(c => c.uid));
    await p.click('#hkitList [data-kitdel]'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v32')).kit.length) === 2, 'G5 지우기');
    await p.fill('#hkitName', ''); await p.click('#hkitAdd'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v32')).kit.length) === 2, 'G6 이름 없으면 추가 안 함');
    ok(st.errs.length === 0, 'G7 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  {
    const { p } = await newPage(b, { arg: [iso(-6), iso(-1), ''], init: seed, hash: '#k=1' });
    await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.activeElement && document.activeElement.id) === 'hkitName', 'G8 #k=1 딥링크 → 상비약 입력칸');
    ok(/\+ 혈압약/.test(await p.textContent('#hkitList')), 'G9 여행 후에는 챙긴 약을 한 번에 넣는 칩');
    ok(await p.locator('#spareCard').isHidden(), 'G10 여행 후에는 약 여분 카드 숨김');
    await p.click('[data-kitname="혈압약"]'); await p.waitForTimeout(100);
    ok(await p.inputValue('#hkitName') === '혈압약', 'G11 칩 → 이름 채움');
    await p.context().close();
  }
  {
    /* 약사 챙김 끄면 관련 일정 0 */
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(5)], init: seed });
    await p.uncheck('#calCare'); await p.waitForTimeout(100);
    const I = await p.evaluate(() => PJTC.calIcs());
    ok(!/UID:care-|UID:kit-/.test(I), 'G12 약사 챙김 끄면 관련 일정 없음');
    await p.context().close();
  }

  /* ---------- H. 화면 ---------- */
  {
    const { p } = await newPage(b, { w: 360, arg: [iso(10), iso(14), iso(1)], init: seed });
    ok(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'H1 360px 가로 넘침 0');
    const small = await p.evaluate(() => [...document.querySelectorAll('#decCard *, #spareCard *, #hkitCard *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => [e.tagName, parseFloat(getComputedStyle(e).fontSize)]).filter(x => x[1] < 14));
    ok(small.length === 0, 'H2 새 카드 글씨 14px 이상', small);
    const tgt = await p.evaluate(() => [...document.querySelectorAll('#decCard button, #spareCard input, #hkitCard button, #hkitCard input')].filter(e => e.offsetParent).map(e => [e.id || e.textContent.trim().slice(0, 8), Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44));
    ok(tgt.length === 0, 'H3 터치 대상 44px 이상', tgt);
    await p.context().close();
  }

  await b.close();
  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
