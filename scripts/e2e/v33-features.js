/* v3.3 테스트: 남은 가족 공유(#f=) · 동행 답 왕복(#a= → #r=) · 홈 알림 설정 접기 · iOS 월 입력 폴백
   실행: node scripts/e2e/v33-features.js  (TZ=America/Los_Angeles 로도 통과해야 함) */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const PAGE_URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const st = { errs: [], ext: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) st.ext.push(u); });
  await p.goto(PAGE_URL + (opts.hash || ''));
  await p.waitForTimeout(300);
  if (opts.init) {
    await p.evaluate(opts.init, opts.arg || null);
    await p.reload();
    await p.waitForTimeout(450);
  }
  return { p, st, ctx };
}
/* 파리 여행: 왕복 항공 · 숙소(마감 cd) · 투어 · 주소 있는 숙소 */
const seed = ([s, e, cd]) => {
  localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
  localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
    { id: 'fl00001', type: 'flight', title: 'KE901 ICN→CDG', sd: s, st: '13:05', ed: s, et: '18:25', price: 900000, cur: 'KRW', sz: 'KR', ez: 'L', att: [] },
    { id: 'fl00002', type: 'flight', title: 'KE902 CDG→ICN', sd: e, st: '21:00', ed: e, et: '16:00', price: 0, cur: 'KRW', sz: 'L', ez: 'KR', att: [] },
    { id: 'st00001', type: 'stay', title: '파리 호텔', provider: '부킹', code: '1658432907', sd: s, st: '15:00', ed: e, et: '11:00', place: '12 Rue de Test, Paris', price: 612000, cur: 'KRW', cd: cd, ct: '23:59', fee: 120000, att: [] },
    { id: 'tr00001', type: 'tour', title: '루브르 입장', sd: s, st: '10:00', ed: s, et: '12:00', price: 30000, cur: 'KRW', att: [] }
  ]));
};

(async () => {
  const b = await chromium.launch();

  /* ---------- A. 버전 · 기본 ---------- */
  {
    const { p, st } = await newPage(b);
    ok(/파워J 여행 콘솔/.test(await p.title()) && /^3\.[3-9]$/.test(await p.evaluate(() => PJTC.version)), 'A1 제목·훅 v3.3 이상' /* v3.4: 범위로 */);
    ok(st.errs.length === 0 && st.ext.length === 0, 'A2 콘솔 오류 0·외부 요청 0', [st.errs, st.ext]);
    ok(await p.locator('#shareView').isHidden(), 'A3 처음에는 공유 화면 숨김');
    await p.context().close();
  }

  /* ---------- B. 남은 가족 요약: 담는 것과 담지 않는 것 ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    const F = await p.evaluate(() => PJTC.fam());
    ok(F.tn === '파리' && /유럽/.test(F.cn), 'B1 여행 이름·나라', [F.tn, F.cn]);
    ok(F.st && F.st[0] === '파리 호텔' && /12 Rue/.test(F.st[1]), 'B2 숙소 이름·주소', F.st);
    ok(F.rt && /KE902/.test(F.rt[0]), 'B3 귀국편(한국 도착편)', F.rt);
    ok(F.it.length === 4 && F.it.every(x => x[0] && x[2]), 'B4 일정 요약 항목', F.it);
    ok(F.sos.some(s => /영사콜센터/.test(s[0]) && /3210-0404/.test(s[1])), 'B5 영사콜센터 24시간', F.sos);
    const raw = JSON.stringify(F);
    ok(!/1658432907/.test(raw) && !/612000|612,000/.test(raw) && !/900000|900,000/.test(raw), 'B6 예약번호·금액은 담지 않음', raw.slice(0, 200));
    const link = await p.evaluate(() => PJTC.famLink());
    const back = await p.evaluate(l => PJTC.readFam('#' + l.split('#')[1]), link);
    ok(back && back.st[0] === '파리 호텔' && back.it.length === 4 && back.sos.length >= 2, 'B7 링크 왕복 복원', back && back.tn);
    ok(/^https?:|^file:/.test(link) && link.length < 16000, 'B8 링크 길이 한도 안', link.length);
    await p.click('#famShareBtn'); await p.waitForTimeout(250);
    const t = await p.textContent('#shareView');
    ok(/남은 가족에게 이렇게 보입니다/.test(t) && /파리 호텔/.test(t) && /KE902/.test(t) && /영사콜센터/.test(t), 'B9 내 기기 미리보기 화면', t.slice(0, 160));
    ok(!/1658432907/.test(t) && !/₩/.test(t) && !/612,000/.test(t), 'B10 화면에도 예약번호·금액 없음');
    ok(/링크 복사/.test(t) && /공유/.test(t), 'B11 링크 복사·공유 버튼(내 기기)');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'B12 390px 가로 넘침 0');
    const small = await p.evaluate(() => [...document.querySelectorAll('#shareView *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)).filter(f => f < 14));
    ok(small.length === 0, 'B13 공유 화면 글씨 14px 이상', small);
    const tgt = await p.evaluate(() => [...document.querySelectorAll('#shareView button, #shareView a')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().height)).filter(h => h < 44));
    ok(tgt.length === 0, 'B14 공유 화면 터치 44px 이상', tgt);
    await p.click('[data-v33="close"]'); await p.waitForTimeout(250);
    ok(await p.locator('#shareView').isHidden() && await p.locator('#panel-home').isVisible(), 'B15 닫기 → 홈 복귀');
    ok(st.errs.length === 0, 'B16 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  {
    /* 받는 사람: 지갑이 비어 있어도 그대로 보인다 — 접속 기록 없이 링크만으로 */
    const own = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    const link = await own.p.evaluate(() => PJTC.famLink());
    await own.p.context().close();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p2 = await ctx.newPage();
    const errs = []; p2.on('pageerror', e => errs.push(e.message));
    await p2.goto(link); await p2.waitForTimeout(450);
    const t = await p2.textContent('#shareView');
    ok(/집에 남은 가족에게/.test(t) && !/이렇게 보입니다/.test(t) && /파리 호텔/.test(t), 'C1 받는 사람 화면', t.slice(0, 80));
    ok(await p2.evaluate(() => getComputedStyle(document.getElementById('main')).display) === 'none', 'C2 받는 사람은 콘솔이 아니라 요약만');
    ok(await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'C3 390px 가로 넘침 0');
    await p2.setViewportSize({ width: 360, height: 844 });
    await p2.waitForTimeout(150);
    ok(await p2.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'C4 360px 가로 넘침 0');
    ok(errs.length === 0, 'C5 콘솔 오류 0', errs);
    await p2.click('[data-v33="close"]'); await p2.waitForTimeout(200);
    ok(await p2.evaluate(() => getComputedStyle(document.getElementById('main')).display) !== 'none', 'C6 내 콘솔 열기');
    await ctx.close();
  }

  /* ---------- D. 동행 답 왕복 ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    const ask = await p.evaluate(() => PJTC.askLink('st00001'));
    ok(/#a=/.test(ask), 'D1 질문 링크 #a=', ask.slice(-40));
    const A = await p.evaluate(l => PJTC.readAsk('#' + l.split('#')[1]), ask);
    ok(A && A.q === '파리 호텔' && A.cd === iso(1), 'D2 질문 내용', A);
    ok(!/1658432907/.test(ask) && !/120,000|120000/.test(ask), 'D3 질문 링크에 예약번호·위약금 없음');
    /* 받는 사람 화면 */
    await p.goto('about:blank'); await p.goto(ask); await p.waitForTimeout(400);
    const t = await p.textContent('#shareView');
    ok(/이대로 갈까요/.test(t) && /파리 호텔/.test(t) && /그대로 유지/.test(t) && /취소하고 다시 알아보기/.test(t), 'D4 답하기 화면(버튼 2개)', t.slice(0, 120));
    const h = await p.evaluate(() => [...document.querySelectorAll('[data-ans]')].map(e => Math.round(e.getBoundingClientRect().height)));
    ok(h.length === 2 && h.every(x => x >= 44), 'D5 답 버튼 44px 이상', h);
    await p.click('[data-ans="keep"]'); await p.waitForTimeout(250);
    const out = await p.textContent('.v33-out');
    ok(/내 답: 그대로 유지/.test(out) && /#r=/.test(out), 'D6 답 문장 + 회신 링크', out.slice(0, 120));
    ok(/\d{1,2}\/\d{1,2}/.test(out), 'D7 마감을 문장에 적음');  /* 월을 12로 박지 않음 */
    const replyLink = out.split('전달: ')[1].trim();
    /* J 기기로 돌아와 회신 링크 열기 */
    await p.goto('about:blank'); await p.goto(replyLink); await p.waitForTimeout(450);
    const rt = await p.textContent('#shareView');
    ok(/동행 답이 도착했습니다/.test(rt) && /그대로 유지/.test(rt), 'D8 회신 링크 → 답 도착 화면', rt.slice(0, 100));
    ok(JSON.stringify(await p.evaluate(() => PJTC.replyTo('st00001'))).indexOf('"a":"keep"') > 0, 'D9 답 저장');
    await p.click('[data-v33="dec"]'); await p.waitForTimeout(350);
    ok(await p.locator('#panel-home').isVisible() && await p.locator('#decCard').isVisible(), 'D10 결정 화면 열기');
    ok(/동행 답: 그대로 유지/.test(await p.textContent('#decCard')), 'D11 결정 카드에 동행 답 표시', await p.textContent('#decCard'));
    await p.click('[data-dec="keep"]'); await p.waitForTimeout(200);
    ok(/마감 전에 결정함/.test(await p.textContent('#decCard')) && await p.evaluate(() => PJTC.stamps() === 1), 'D12 J가 최종 결정(도장)');
    ok(st.errs.length === 0, 'D13 콘솔 오류 0', st.errs);
    await p.context().close();
  }
  {
    /* 취소 쪽 답 + 마감 지난 예약 + 이 기기에 없는 예약 */
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    const ask = await p.evaluate(() => PJTC.askLink('st00001'));
    await p.goto('about:blank'); await p.goto(ask); await p.waitForTimeout(300);
    await p.click('[data-ans="cancel"]'); await p.waitForTimeout(250);
    const out = await p.textContent('.v33-out');
    ok(/취소하고 다시 알아보기/.test(out), 'E1 취소 쪽 답 문장', out.slice(0, 80));
    const link = out.split('전달: ')[1].trim();
    await p.goto('about:blank'); await p.goto(link); await p.waitForTimeout(400);
    ok(/취소하고 다시 알아보기/.test(await p.textContent('#shareView')) && await p.evaluate(() => PJTC.replyTo('st00001').a === 'cancel'), 'E2 취소 답 저장');
    await p.context().close();
  }
  {
    const { p } = await newPage(b, { arg: [iso(20), iso(24), iso(-2)], init: seed });
    const ask = await p.evaluate(() => PJTC.askLink('st00001'));
    await p.goto('about:blank'); await p.goto(ask); await p.waitForTimeout(300);
    await p.click('[data-ans="keep"]'); await p.waitForTimeout(200);
    const link = (await p.textContent('.v33-out')).split('전달: ')[1].trim();
    await p.goto('about:blank'); await p.goto(link); await p.waitForTimeout(400);
    const t = await p.textContent('#shareView');
    ok(/마감이 지나/.test(t) && !(await p.locator('[data-v33="dec"]').count()), 'E3 마감 지난 답은 결정 화면 대신 안내');
    await p.context().close();
  }
  {
    /* 지갑이 없는 다른 기기에서 회신 링크를 열면 저장하지 않고 안내만 */
    const ask = await (async () => {
      const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
      const a = await p.evaluate(() => PJTC.askLink('st00001'));
      await p.context().close();
      return a;
    })();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p3 = await ctx.newPage();
    await p3.goto(ask); await p3.waitForTimeout(300);
    await p3.click('[data-ans="keep"]'); await p3.waitForTimeout(200);
    const link = (await p3.textContent('.v33-out')).split('전달: ')[1].trim();
    await ctx.close();
    const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p4 = await ctx2.newPage();
    await p4.goto(link); await p4.waitForTimeout(400);
    ok(/이 기기 지갑에 그 예약이 없습니다/.test(await p4.textContent('#shareView')), 'E4 지갑 없는 기기 안내');
    ok(await p4.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v33') || 'null')) === null, 'E5 없는 기기에는 답을 저장하지 않음');
    await ctx2.close();
  }

  /* ---------- F. 홈 알림 설정 접기 ---------- */
  {
    const { p } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    ok(await p.evaluate(() => !document.getElementById('calOpts').open), 'F1 알림 설정은 기본 접힘');
    ok(!(await p.locator('#calCiH').isVisible()), 'F2 접힌 동안 선택지는 화면에 없음');
    const sum = await p.evaluate(() => PJTC.calSum());
    ok(/마감 하루 전·3시간 전/.test(sum) && /복용 꺼짐/.test(sum) && /약사 챙김 켜짐/.test(sum), 'F3 한 줄 요약 내용', sum);
    ok(await p.locator('#calGo').isVisible() && /알림 \d+개/.test(await p.textContent('#calBadge')), 'F4 배지·넣기 버튼은 그대로');
    await p.click('#calOpts summary'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.getElementById('calOpts').open), 'F5 탭하면 펼침');
    await p.check('#calC3'); await p.waitForTimeout(150);
    ok(/마감 3일 전·하루 전·3시간 전/.test(await p.evaluate(() => PJTC.calSum())), 'F6 바꾸면 요약도 바뀜');
    await p.uncheck('#calCare'); await p.waitForTimeout(150);
    ok(/약사 챙김 꺼짐/.test(await p.evaluate(() => PJTC.calSum())), 'F7 약사 챙김 끔 반영');
    const h = await p.evaluate(() => Math.round(document.getElementById('calCard').getBoundingClientRect().height));
    await p.evaluate(() => { document.getElementById('calOpts').open = false; });
    await p.waitForTimeout(150);
    const h2 = await p.evaluate(() => Math.round(document.getElementById('calCard').getBoundingClientRect().height));
    ok(h2 < h, 'F8 접으면 카드가 확실히 짧아짐', [h2, h]);
    ok(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'F9 390px 가로 넘침 0');
    await p.context().close();
  }

  /* ---------- G. iOS 월 입력 폴백 ---------- */
  {
    const { p, st } = await newPage(b, { arg: [iso(10), iso(14), iso(1)], init: seed });
    ok(await p.evaluate(() => PJTC.monthType()) === 'month', 'G1 지원 브라우저는 달력 입력 그대로');
    ok(await p.evaluate(() => PJTC.monthFallback()) === true, 'G2 폴백 적용');
    ok(await p.evaluate(() => PJTC.monthType()) === 'text', 'G3 폴백은 글자 입력');
    ok(await p.locator('#hkitExpNote').isVisible(), 'G4 직접 입력 안내 문구 표시');
    ok(/YYYY|\d{4}-/.test(await p.getAttribute('#hkitExp', 'placeholder')), 'G5 예시 자리표시', await p.getAttribute('#hkitExp', 'placeholder'));
    const N = await p.evaluate(() => ['2027.5', '202705', '2027-5', '2027/05', '2027-13', 'abc'].map(PJTC.normMonth));
    ok(N[0] === '2027-05' && N[1] === '2027-05' && N[2] === '2027-05' && N[3] === '2027-05' && N[4] === '' && N[5] === '', 'G6 입력 보정', N);
    await p.fill('#hkitName', '타이레놀'); await p.fill('#hkitExp', '2027.5');
    await p.press('#hkitExp', 'Tab'); await p.waitForTimeout(150);
    ok(await p.inputValue('#hkitExp') === '2027-05', 'G7 칸을 벗어나면 연·월로 맞춤', await p.inputValue('#hkitExp'));
    await p.click('#hkitAdd'); await p.waitForTimeout(200);
    const kit = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v32')).kit);
    ok(kit.length === 1 && kit[0].exp === '2027-05', 'G8 저장도 2027-05', kit);
    await p.fill('#hkitName', '이상한 약'); await p.fill('#hkitExp', '2027-13'); await p.click('#hkitAdd'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v32')).kit.length) === 1, 'G9 잘못된 월은 저장하지 않음');
    ok(st.errs.length === 0, 'G10 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- H. 화면(360px) ---------- */
  {
    const { p } = await newPage(b, { w: 360, arg: [iso(10), iso(14), iso(1)], init: seed });
    ok(await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 0, 'H1 360px 가로 넘침 0');
    ok(await p.locator('#famShareBtn').isVisible(), 'H2 오늘 한 장에 남은 가족 버튼');
    const ht = await p.evaluate(() => Math.round(document.getElementById('famShareBtn').getBoundingClientRect().height));
    ok(ht >= 44, 'H3 남은 가족 버튼 44px 이상', ht);
    await p.context().close();
  }

  await b.close();
  console.log(`\n${pass} PASS / ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
