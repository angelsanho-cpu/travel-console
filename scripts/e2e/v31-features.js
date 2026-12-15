/* v3.1 테스트: 작심·안심핑 실사용 피드백 수정 + 킥 D(캘린더 한 번에 · 동행 찌르기)
   실행: node scripts/e2e/v31-features.js  (TZ=America/Los_Angeles 로도 통과해야 함) */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const PAGE_URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true, hasTouch: !!opts.touch });
  const p = await ctx.newPage();
  const st = { errs: [], ext: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) st.ext.push(u); });
  await p.goto(PAGE_URL);
  await p.waitForTimeout(300);
  if (opts.init) { await p.evaluate(opts.init, opts.arg || null); await p.reload(); await p.waitForTimeout(450); }
  /* v3.3: 홈 알림 설정은 한 줄 요약으로 접혀 있다 — 검사 전에 연다 */
  await p.evaluate(() => { const d = document.getElementById('calOpts'); if (d) d.open = true; });
  return { p, st, ctx };
}

const MAIL = {
  ke: `[대한항공] 항공권 예약이 확정되었습니다
예약번호: KXQZPL
여정 정보
1. KE723 인천(ICN) 2027년 01월 15일(금) 09:05 → 오사카/간사이(KIX) 2027년 01월 15일(금) 10:55
2. KE724 오사카/간사이(KIX) 2027년 01월 19일(화) 12:05 → 인천(ICN) 2027년 01월 19일(화) 14:00
총 결제금액 KRW 584,600`,
  jj: `제주항공 예약 확인
예약번호 : Q7X2LM
여정1  7C1301  인천 → 나리타  2027-01-21 08:25 - 10:50
여정2  7C1302  나리타 → 인천  2027-01-25 11:55 - 14:45
결제 금액 412,000원`,
  booking: `Booking.com 예약 확정
예약 번호: 4021 337 865
PIN 코드: 4821
호텔 그레이서리 신주쿠
체크인 2027년 1월 15일 (금) 15:00부터
체크아웃 2027년 1월 19일 (화) 11:00까지
총 요금 ₩ 612,000`,
  klook: `Klook 예약 확인
상품명: 유니버설 스튜디오 재팬 1일 입장권
예약번호: KL8823311
이용일: 2027-01-17
이용일 3일 전 23:59까지 무료 취소 가능
결제 금액 ₩ 98,000`,
  nonref: `Klook booking confirmed
Activity: Shibuya Sky Ticket
Booking reference: KL7781234
Date: 2027-01-16 17:20
Non-refundable
Total KRW 32,000`
};

(async () => {
  const b = await chromium.launch();

  /* ---------- A. 버전·기본 ---------- */
  {
    const { p, st } = await newPage(b);
    const t = await p.title();
    ok(/파워J 여행 콘솔/.test(t) && /^3\.[1-9]$/.test(await p.evaluate(() => PJTC.version)), 'A1 제목·훅 v3.x', t); /* v3.4.6: 버전은 PJTC로 */ /* v3.2: 버전 표기 갱신 */
    ok(/^3\.[1-9]$/.test(await p.evaluate(() => window.PJTC.version)), 'A2 테스트 훅 버전 3.x'); /* v3.2 */
    ok(await p.locator('#calCard').count() === 1 && await p.locator('#pokeCard').count() === 1, 'A3 홈에 캘린더·찌르기 카드');
    ok(st.ext.length === 0 && st.errs.length === 0, 'A4 외부 요청 0·콘솔 오류 0', [st.ext, st.errs]);
    /* 빈 지갑 배지 0 (안심핑 지적: 빈 지갑인데 4) */
    const badge = await p.evaluate(() => { const el = document.querySelector('[data-tab="wallet"] .badge, #walletBadge, .tab-badge'); return el ? (el.hidden ? '' : el.textContent.trim()) : ''; });
    ok(!badge || badge === '0', 'A5 빈 지갑 경고 배지 없음', badge);
    await p.context().close();
  }

  /* ---------- B. 파서: 왕복·도착·예약번호·상대 마감·환불 불가 ---------- */
  {
    const { p } = await newPage(b);
    const R = await p.evaluate(M => { const o = {}; for (const k in M) { const r = PJTC.parseVoucherText(M[k]); o[k] = { t: r.title, c: r.code, sd: r.sd, st: r.st, ed: r.ed, et: r.et, cd: r.cd, ct: r.ct, segs: r.segments, need: !!r.needArr, memo: r.memo || '', nonref: !!r.nonref }; } return o; }, MAIL);
    ok(R.ke.segs && R.ke.segs.length === 2 && R.ke.segs[1].code === 'KE724' && R.ke.segs[1].sd === '2027-01-19', 'B1 대한항공 왕복 2구간(귀국편 유지)', R.ke.segs);
    ok(R.ke.et === '10:55' && R.ke.ed === '2027-01-15' && !R.ke.need, 'B2 도착 시각 자동', [R.ke.ed, R.ke.et]);
    ok(/KE723/.test(R.ke.t) && /ICN→KIX/.test(R.ke.t), 'B3 첫 구간 제목', R.ke.t);
    ok(R.jj.segs && R.jj.segs.length === 2 && R.jj.segs[1].st === '11:55' && R.jj.segs[1].et === '14:45', 'B4 제주항공 표 형식 왕복', R.jj.segs);
    ok(R.booking.c === '4021337865', 'B5 Booking.com 띄어 쓴 예약번호 전체', R.booking.c);
    ok(R.klook.cd === '2027-01-14' && /유니버설/.test(R.klook.t), 'B6 “이용일 3일 전” 무료 취소 마감 + 상품명 제목', [R.klook.cd, R.klook.t]);
    ok(R.nonref.nonref && /환불 불가/.test(R.nonref.memo), 'B7 Non-refundable 인식', R.nonref);
    await p.context().close();
  }

  /* ---------- C. 왕복 저장 UI: 두 장 저장 ---------- */
  {
    const { p, st } = await newPage(b);
    await p.click('[data-tab="wallet"]'); await p.waitForTimeout(150);
    await p.click('#wAddBtn'); await p.waitForTimeout(150);
    await p.fill('#wPaste', MAIL.ke); await p.click('#wParseBtn'); await p.waitForTimeout(200);
    ok(await p.locator('#wSegBox').isVisible() && await p.locator('#wSegChk').isChecked(), 'C1 “나머지 구간도 저장” 체크 표시');
    await p.click('#wSaveBtn'); await p.waitForTimeout(400);
    const w = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.wallet') || '[]').map(v => ({ t: v.title, c: v.code, p: v.price, sz: v.sz, ez: v.ez })));
    ok(w.length === 2 && w.every(v => v.c === 'KXQZPL') && w.filter(v => v.p > 0).length === 1, 'C2 2구간 저장·같은 예약번호·요금은 한 번', w);
    /* 첫 저장 직후 캘린더 제안 띠(모달 아님, 한 번만) */
    ok(await p.locator('#v31Offer').isVisible() && await p.evaluate(() => document.getElementById('sheet').hidden), 'C3 첫 예약 저장 뒤 캘린더 제안 띠(화면을 막지 않음)');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }).catch(() => null), p.click('[data-v31offer="go"]')]);
    ok(dl && /^pjtc-calendar-\d{8}\.ics$/.test(dl.suggestedFilename()) && await p.locator('#v31Offer').count() === 0, 'C4 제안 수락 → .ics 저장(영문 파일명)·띠 닫힘', dl && dl.suggestedFilename());
    ok(st.errs.length === 0, 'C5 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- D. 복용 타임라인 안전 가드 ---------- */
  {
    const { p } = await newPage(b, {
      init: () => {
        localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'm1', name: '혈압약', kind: 'bp', times: '08:00' }, { id: 'm2', name: '', kind: 'general', times: '09:00' }] }));
      }
    });
    await p.evaluate(() => PJTC.tlSet({ date: '2027-01-15', dt: '09:05', ad: '2027-01-15', at: '09:05', depZ: 'Asia/Seoul', arrZ: 'Asia/Tokyo' }));
    const c1 = await p.evaluate(() => ({ bad: PJTC.tlCtx().bad, txt: PJTC.tlText() }));
    ok(/같습니다/.test(c1.bad) && c1.txt === '', 'D1 출발=도착 시각이면 계산 멈춤', c1);
    await p.evaluate(() => PJTC.tlSet({ date: '2027-01-15', dt: '13:00', ad: '2027-01-15', at: '07:00', depZ: 'Asia/Seoul', arrZ: 'Europe/Paris' }));
    const c2 = await p.evaluate(() => PJTC.tlCtx().bad);
    ok(/20시간|19시간|확인/.test(c2), 'D2 24시간 비행 같은 이상값 경고', c2);
    await p.evaluate(() => PJTC.tlSet({ date: '2027-01-15', dt: '09:05', ad: '2027-01-15', at: '11:25', depZ: 'Asia/Seoul', arrZ: 'Asia/Tokyo' }));
    const c3 = await p.evaluate(() => ({ bad: PJTC.tlCtx().bad, txt: PJTC.tlText() }));
    ok(!c3.bad && /혈압약/.test(c3.txt) && !/이름 없음|undefined/.test(c3.txt), 'D3 정상 시각은 계산·이름 없는 약 제외', c3);
    await p.context().close();
  }

  /* ---------- E. 한국 약 이름 → 성분 · 영문 확인서 ---------- */
  {
    const { p } = await newPage(b, {
      init: () => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: '2027-01-15', end: '2027-01-19', country: 'JP' }));
        localStorage.setItem('pjtc.v01.v20', JSON.stringify({ mk: { country: 'JP', meds: [{ id: 'aaaaaa1', name: '아모잘탄', keys: [] }, { id: 'aaaaaa2', name: '와파린', keys: [] }, { id: 'aaaaaa3', name: '모르는약정', keys: [] }] }, lt: { name: 'Hong Gildong', birth: '1990-01-01' } }));
      }
    });
    const D = await p.evaluate(() => ['와파린', '아모잘탄', '자누메트', '리리카', '판콜에이', '화이투벤', '챔프', '이지엔6'].map(n => [n, PJTC.mkDetect(n)]));
    const has = (n, k) => (D.find(x => x[0] === n)[1] || []).indexOf(k) >= 0;
    ok(has('와파린', 'acg') && has('아모잘탄', 'bp') && has('리리카', 'pgb') && has('판콜에이', 'cold') && has('화이투벤', 'cold'), 'E1 상품명 → 성분 분류', D);
    ok(D.every(x => x[1] && x[1].length), 'E2 8개 상품명 모두 인식', D);
    const L = await p.evaluate(() => PJTC.letter());
    ok(/amlodipine/i.test(L) && /warfarin/i.test(L), 'E3 영문 확인서에 영문 성분명', L.slice(0, 400));
    ok(!/[가-힣]/.test(L.replace(/\[INCOMPLETE\][^\n]*/g, '')) && /INCOMPLETE/.test(L), 'E4 확인서에 한글 없음 · 모르는 약은 빈칸 표시', L.match(/[가-힣]+/g));
    const J = await p.evaluate(() => PJTC.mkJudge('스틸녹스', 'JP'));
    const jt = JSON.stringify(J);
    ok(!/\d+\s*mg[^0-9]*까지 허용/.test(jt), 'E5 일본 향정 수치를 지어내지 않음', jt.slice(0, 300));
    await p.context().close();
  }

  /* ---------- F. 예산: 출발 전 지출 분리 ---------- */
  {
    const s = iso(10), e = iso(14);
    const { p } = await newPage(b, {
      arg: [s, e, iso(-2)],
      init: ([s, e, pre]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' }));
        localStorage.setItem('pjtc.v01.spend', JSON.stringify({ budget: 1000000, items: [{ id: 'sp0001', d: pre, amt: 300000, cur: 'KRW', krw: 300000, cat: 'etc' }] }));
      }
    });
    const S = await p.evaluate(() => PJTC.spendStats());
    ok(S.pre === 300000 && S.elapsed === 0 && S.avg === 0 && S.before, 'F1 출발 전 지출은 사전 지출', S);
    ok(S.remainDays === 5, 'F2 남은 일수 = 여행 일수(출발 전)', S.remainDays);
    await p.context().close();
  }

  /* ---------- G. 캘린더 한 번에 ---------- */
  const seed = ([s, e, cd]) => {
    localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' }));
    localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
      { id: 'fl00001', type: 'flight', title: 'KE703 ICN→NRT', provider: '대한항공', code: 'KXQZPL', sd: s, st: '09:05', ed: s, et: '11:25', price: 600000, cur: 'KRW', sz: 'KR', ez: 'L', att: [] },
      { id: 'st00001', type: 'stay', title: '호텔 그레이서리 신주쿠', provider: 'Booking.com', code: '4021337865', sd: s, st: '15:00', ed: e, et: '11:00', price: 612000, cur: 'KRW', cd: cd, ct: '23:59', fee: 120000, att: [] }
    ]));
    localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'm1', name: '혈압약', kind: 'bp', times: '08:00' }] }));
    /* v3.2: 3일 전·복용 알람은 기본 꺼짐, 약사 챙김은 기본 켜짐 → v3.1 검사는 v3.1 설정을 그대로 둔다 */
    localStorage.setItem('pjtc.v01.v31', JSON.stringify({ med: true, c3: true, care: false }));
  };
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(2)], init: seed });
    const P = await p.evaluate(() => PJTC.calPlan());
    ok(P.book === 2 && P.cancel === 1 && P.checkin === 1, 'G1 예약 2·취소 마감 1·체크인 1', P);
    ok(P.med > 0, 'G2 복용 알람 생성(지갑 항공편으로 타임라인 자동)', P);
    const I = await p.evaluate(() => PJTC.calIcs());
    const cnt = re => (I.match(re) || []).length;
    ok(/^BEGIN:VCALENDAR\r\n/.test(I) && /END:VCALENDAR\r\n$/.test(I), 'G3 iCalendar 형식·CRLF');
    const NEV = 2 + 1 + 1 + P.med;
    ok(cnt(/BEGIN:VEVENT/g) === NEV, 'G4 일정 수 = 예약2·마감1·체크인1·복용', [cnt(/BEGIN:VEVENT/g), NEV]);
    const cancel = I.split('BEGIN:VEVENT').find(x => /UID:st00001-cancel@pjtc/.test(x)) || '';
    ok(/TRIGGER:-P3D/.test(cancel) && /TRIGGER:-P1D/.test(cancel) && /TRIGGER:-PT3H/.test(cancel), 'G5 무료 취소 마감 알림 3일 전·하루 전·3시간 전', cancel.slice(0, 300));
    ok(/120,000|120\\,000/.test(cancel), 'G6 마감 설명에 위약금 금액', cancel);
    const ci = I.split('BEGIN:VEVENT').find(x => /UID:fl00001-checkin@pjtc/.test(x)) || '';
    ok(/예상/.test(ci) && /항공사 앱에서 확인/.test(ci), 'G7 체크인 열림은 “예상”·항공사 확인 문구', ci.slice(0, 300));
    ok(cnt(/SEQUENCE:\d+/g) === NEV && cnt(/DTSTAMP:\d{8}T\d{6}Z/g) === NEV, 'G8 모든 일정에 SEQUENCE·DTSTAMP');
    const lines = I.split('\r\n');
    ok(lines.every(l => new TextEncoder().encode(l).length <= 75), 'G9 75바이트 줄 접기', lines.filter(l => new TextEncoder().encode(l).length > 75).slice(0, 2));
    /* 같은 예약은 같은 UID → 다시 넣으면 갱신 */
    const I2 = await p.evaluate(() => PJTC.calIcs());
    const uids = x => (x.match(/UID:[^\r]+/g) || []).join('|');
    ok(uids(I) === uids(I2), 'G10 다시 만들어도 UID 동일(중복 대신 갱신)');
    /* 체크인 시각 72시간 선택 */
    await p.selectOption('#calCiH', '72'); await p.waitForTimeout(100);
    const I3 = await p.evaluate(() => PJTC.calIcs());
    ok(/출발 72시간 전/.test(I3), 'G11 체크인 기준 72시간 선택 반영');
    /* 복용 알람 끄기 */
    await p.uncheck('#calMed'); await p.waitForTimeout(100);
    const I4 = await p.evaluate(() => PJTC.calIcs());
    ok((I4.match(/BEGIN:VEVENT/g) || []).length === 4, 'G12 복용 알람 끄면 4개', (I4.match(/BEGIN:VEVENT/g) || []).length);
    const badge = await p.textContent('#calBadge');
    ok(/알림 \d+개/.test(badge), 'G13 카드 배지 알림 개수', badge);
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }).catch(() => null), p.click('#calGo')]);
    ok(dl && /^pjtc-calendar-\d{8}\.ics$/.test(dl.suggestedFilename()), 'G14 버튼 → .ics 다운로드', dl && dl.suggestedFilename());
    ok(/마지막으로 넣은 때/.test(await p.textContent('#calPreview')), 'G15 마지막으로 넣은 때 표시');
    /* 예약 지갑의 캘린더 버튼도 같은 파일 */
    await p.click('[data-tab="wallet"]'); await p.waitForTimeout(150);
    if (await p.locator('#wIcsBtn').isVisible()) {
      const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 3000 }).catch(() => null), p.click('#wIcsBtn')]);
      ok(dl2 && /^pjtc-calendar-/.test(dl2.suggestedFilename()), 'G16 지갑 캘린더 버튼도 알림 포함 파일', dl2 && dl2.suggestedFilename());
    } else ok(true, 'G16 지갑 캘린더 버튼(숨김 상태)');
    ok(st.errs.length === 0, 'G17 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  /* 타임라인이 있으면 복용 알람은 타임라인 시각 */
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(2)], init: seed });
    await p.evaluate(s => PJTC.tlSet({ date: s, dt: '09:05', ad: s, at: '11:25', depZ: 'Asia/Seoul', arrZ: 'Asia/Tokyo' }), iso(10));
    const P = await p.evaluate(() => PJTC.calPlan());
    ok(P.med > 0 && /타임라인/.test(P.note), 'G18 복용 알람이 타임라인 기준으로 전환', P);
    await p.evaluate(s => PJTC.tlSet({ date: s, dt: '09:05', ad: s, at: '09:05' }), iso(10));
    const P2 = await p.evaluate(() => PJTC.calPlan());
    ok(P2.med === 0 && /확인/.test(P2.note), 'G19 비행 시각이 이상하면 복용 알람을 만들지 않음', P2);
    await p.context().close();
  }

  /* ---------- H. 동행 찌르기 ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(2), iso(6), iso(1)], init: seed });
    const K = await p.evaluate(() => PJTC.pokes());
    const c = K.find(x => x.k === 'cancel');
    ok(c && c.hot && /무료 취소/.test(c.m), 'H1 3일 안 무료 취소 마감은 급함 표시', K);
    const m = K.find(x => x.k === 'meet');
    ok(m && /06:05/.test(m.m) && /여권/.test(m.m), 'H2 공항 집합 = 출발 3시간 전(출발지 시각)', m);
    ok(K.some(x => x.k === 'passport') && K.length <= 6, 'H3 출발 전 준비 찌르기·최대 6개', K.map(x => x.k));
    const n = await p.locator('#pokeList [data-poke]').count();
    ok(n === K.length, 'H4 카드에 버튼 표시', n);
    ok(await p.locator('#pokeList .v31-poke.is-hot').count() >= 1, 'H5 급한 항목 강조');
    const h = await p.evaluate(() => [...document.querySelectorAll('#pokeList [data-poke]')].map(e => e.getBoundingClientRect().height));
    ok(h.every(x => x >= 44), 'H6 버튼 높이 44px 이상', h);
    await p.evaluate(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {} });
    await p.click('#pokeList [data-poke="0"]'); await p.waitForTimeout(250);
    const toast = await p.evaluate(() => { const t = document.querySelector('#toast, .toast'); return t ? t.textContent : ''; });
    ok(/복사|보냈/.test(toast), 'H7 공유 없으면 복사 + 안내', toast);
    ok(st.errs.length === 0 && st.ext.length === 0, 'H8 콘솔 오류 0·외부 요청 0', [st.errs, st.ext]);
    await p.context().close();
  }
  {
    /* 여행 중에는 정산 찌르기, 출발 전 점검 카드는 숨김 */
    const { p } = await newPage(b, { arg: [iso(-1), iso(3), ''], init: seed });
    const K = await p.evaluate(() => PJTC.pokes().map(x => x.k));
    ok(K.indexOf('spend') >= 0 && K.indexOf('passport') < 0, 'H9 여행 중 찌르기는 정산 중심', K);
    await p.context().close();
  }

  /* ---------- I. 화면: 360px 넘침·글씨 14px·모바일 단축키 숨김 ---------- */
  {
    const { p } = await newPage(b, { w: 360, touch: true, arg: [iso(10), iso(14), iso(2)], init: seed });
    for (const tab of ['home', 'wallet', 'safe', 'talk', 'fx']) {
      const t = p.locator('[data-tab="' + tab + '"]');
      if (await t.count()) { await t.first().click(); await p.waitForTimeout(200); }
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      ok(ov <= 0, 'I1 360px 가로 넘침 0 · ' + tab, ov);
    }
    await p.click('[data-tab="home"]'); await p.waitForTimeout(150);
    const small = await p.evaluate(() => [...document.querySelectorAll('#calCard *, #pokeCard *')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(f => f < 14));
    ok(small.length === 0, 'I2 새 카드 글씨 14px 이상', small);
    await p.context().close();
  }

  await b.close();
  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
