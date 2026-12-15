/* v3.4.5 실사용 후기(안심핑·작심·산두) 결함 회귀 테스트 */
const { chromium } = require('playwright');
const URL = 'file://' + require('path').resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await W(600);

  /* 왕복 항공: 귀국편 '+1' 도착일, 2번째 구간 id */
  const w = await p.evaluate(async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    const mail = '[대한항공] 예약 확인\n예약번호: ABC123\nKE651 인천(ICN) → 방콕(BKK) 2027년 1월 15일 (금) 18:20 출발 22:10 도착\nKE652 방콕(BKK) → 인천(ICN) 2027년 1월 18일 (월) 23:40 출발 07:15+1 도착\n무료 취소: 2027년 1월 5일 23:59까지\n총 결제 금액: 1,280,000원';
    const tab = document.querySelector('[data-tab="wallet"],[data-go="wallet"]'); if (tab) tab.click(); await W(300);
    document.querySelector('#wAddBtn').click(); await W(300);
    const ta = document.querySelector('#wPaste'); ta.value = mail; ta.dispatchEvent(new Event('input', { bubbles: true }));
    [...document.querySelectorAll('button')].find(x => /읽어서|채우기/.test(x.textContent) && x.offsetParent).click(); await W(400);
    (document.querySelector('#wSave') || [...document.querySelectorAll('#wForm button')].find(x => /저장/.test(x.textContent))).click(); await W(400);
    return JSON.parse(localStorage.getItem('pjtc.v01.wallet') || '[]');
  });
  const back = w.find(x => /KE652/.test(x.title));
  ok(back && back.sd === '2027-01-18' && back.ed === '2027-01-19' && back.et === '07:15', '귀국편 07:15+1 → 1/19 도착(취소 마감 1/5를 집지 않음)', back);
  ok(w.length === 2 && w.every(x => typeof x.id === 'string' && x.id.length >= 6), '왕복 2구간 모두 id 있음(삭제·수정·ICS UID)', w.map(x => x.id));

  /* 동행 링크: 하루 일정을 안 만들었으면 도쿄 예시가 새지 않음 */
  const pl = await p.evaluate(() => PJTC.makePLink());
  const js = JSON.parse(Buffer.from(pl.split('#p=')[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
  ok(js.i.length === 0 && js.c !== '도쿄' && js.d === '', '동행 링크에 예시 일정(도쿄 8개) 없음', { c: js.c, d: js.d, n: js.i.length });

  /* 약 판정 */
  const J = await p.evaluate(() => {
    const f = (n, ck) => { const j = PJTC.mkJudge(n, ck); return { lv: j.lv, tag: j.tag || '', t: j.lines.join(' ').replace(/<[^>]+>/g, '') }; };
    return { contac: f('콘택600', 'JP'), contacTH: f('콘택600', 'TH'), pseTH: f('슈도에페드린', 'TH'), pseSG: f('슈도에페드린', 'SG'), tyTH: f('타이레놀', 'TH'), pancol: f('판콜에이', 'JP') };
  });
  ok(J.contac.lv === 'warn' && /슈도에페드린/.test(J.contac.t), '콘택600 → 슈도에페드린으로 인식(일본 🟡, v3.6.2)', J.contac);
  ok(J.contac.tag === '함량 확인 필요', '일본 슈도에페드린 배지에 조건 표시', J.contac.tag);
  ok(J.pseTH.lv !== 'ok' && /미확인/.test(J.pseTH.t), '태국 슈도에페드린 🟢 아님(근거 미확인)', J.pseTH);
  ok(J.pseSG.lv !== 'ok', '싱가포르 슈도에페드린 🟢 아님', J.pseSG);
  ok(J.contacTH.lv !== 'ok', '태국 콘택600 🟢 아님', J.contacTH);
  ok(J.tyTH.lv === 'ok' && !/향정신성/.test(J.tyTH.t), '태국 타이레놀 카드에 향정 30일분 문구 없음', J.tyTH);
  /* v3.5.7: 판콜은 '종합감기약' 한 줄이 아니라 제품의 실제 허가 성분으로 분해한다 — 한국어가 먼저, 영문은 괄호 안 */
  ok(/^판콜에이내복액 = 아세트아미노펜/.test(J.pancol.t) && /\(1병 30mL 기준 · 영문 Pancol-A Solution\)/.test(J.pancol.t) && J.pancol.t.indexOf('combination cold medicine') < 0, '판콜에이: 실제 성분 한 줄(한국어 먼저, 영문은 괄호)', J.pancol.t.slice(0, 120));

  /* 환율 시트: 원화 중복·1인당 반올림 */
  const fx = await p.evaluate(async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    document.querySelector('#quickFx').click(); await W(400);
    const set = (id, v) => { const el = document.querySelector(id); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
    const cur = document.querySelector('#qsFxCur');
    cur.value = 'THB'; cur.dispatchEvent(new Event('change', { bubbles: true })); await W(100);
    set('#qsFxAmt', '1250.5'); set('#qsFxPax', '2'); set('#qsFxTip', '0'); await W(200);
    const th = document.querySelector('#qsFxPer').innerText;
    cur.value = 'KRW'; cur.dispatchEvent(new Event('change', { bubbles: true })); await W(100);
    set('#qsFxAmt', '55000'); await W(200);
    const kr = document.querySelector('#qsFxPer').innerText;
    const hint = document.querySelector('#qsFxHint').textContent;
    document.querySelector('#qsClose').click(); await W(300);
    return { th, kr, hint };
  });
  ok(!/₩55,000 · ₩55,000/.test(fx.kr), '원화 선택 시 같은 금액 두 번 안 나옴', fx.kr);
  ok(!/฿625\b/.test(fx.th) || /올림/.test(fx.th), '฿1,250.5÷2: 1인당이 합계보다 모자라지 않음', fx.th);
  ok(!/직접 고칠 수 있습니다/.test(fx.hint), '빠른 환율 안내가 실제 위치(전체 보기)를 가리킴', fx.hint);

  /* 여행 종료일이 시작일보다 앞 */
  const tr = await p.evaluate(async () => {
    const W = ms => new Promise(r => setTimeout(r, ms));
    const s = document.querySelector('#tripStart'), e = document.querySelector('#tripEnd');
    if (!s || !e) return null;
    s.value = '2027-01-20'; s.dispatchEvent(new Event('input', { bubbles: true })); await W(100);
    e.value = '2027-01-15'; e.dispatchEvent(new Event('input', { bubbles: true })); await W(200);
    const t = JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}');
    return { end: t.end, inv: e.getAttribute('aria-invalid'), body: document.body.innerText.indexOf('-4일') >= 0 || document.body.innerText.indexOf('-5박') >= 0 };
  });
  ok(tr && !tr.end && tr.inv === 'true' && !tr.body, '종료일 < 시작일이면 저장하지 않고 칸에 표시', tr);

  /* 샘플 모드 문구·백업 경고 */
  await p.evaluate(() => localStorage.clear()); await p.goto(URL); await W(700);
  const hasBtn = await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find(x => /샘플로 먼저 보기/.test(x.textContent) && x.offsetParent); if (btn) { btn.click(); return true; } return false; });
  await W(1500);
  const sm = hasBtn ? await p.evaluate(() => { const nag = document.querySelector('#bkNag'); return { txt: document.body.innerText, nag: nag ? nag.hidden : true }; }) : null;
  ok(sm && !/실제 기록은 보관되어 있습니다/.test(sm.txt), '샘플 안내 문구가 헷갈리지 않게', sm && sm.txt.slice(0, 0));
  ok(sm && sm.nag === true, '샘플 모드에서 백업 경고 숨김', sm && sm.nag);
  ok(sm && !/을\(를\) 잃을 수 있습니다/.test(sm.txt), "마감 카드에 '을(를) 잃을 수 있습니다' 없음");

  ok(errs.length === 0, '페이지 오류 0', errs);
  console.log('결과 ' + pass + ' PASS / ' + fail + ' FAIL');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
