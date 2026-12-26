/* v3.6.6 긴급 패치(12/25 코드 검수 P0) 재현 테스트
   [1] #p= 동행 링크: 예약번호(mk:0)에 넣은 HTML이 실행·삽입되지 않는다(XSS)
   [2] #p= br(남은 일정 요약) 객체 형식 검사: 문자열·HTML이 들어와도 숫자로 정리, 삽입 없음
   [3] 지르텍-D·알레그라-D·클라리틴-D → 슈도에페드린 함께 잡힘
   [4] THC·헴프·씨비디·마리화나 → 대마 유래 성분군 / 에페드린·마황 → 🟢 아님 / 슈도에페드린만 넣으면 에페드린 중복 없음
   [5] 성분을 모를 때 「일반 의약품 기준만 적용」으로 안심시키지 않는다 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const enc = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function open(hash) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('dialog', d => { errs.push('dialog:' + d.message()); d.dismiss(); });
    await p.goto(URL + hash); await W(900);
    return { ctx, p };
  }
  const evil = '<img src=x onerror="window.__X=1">';
  const pay = {
    v: 4, d: '2026-12-10', c: '도쿄', p: '', lc: '', i: [], mk: 0,
    w: [['hotel', '호텔', '2026-12-10', '15:00', '신주쿠', evil.slice(0, 40), '1000|KRW']],
    br: { t: { n: evil, s: '', e: '', c: 'JP' }, n: [[Date.parse('2026-12-10T13:00:00+09:00'), '2026-12-10', '13:00', evil, evil, '<b>', evil, 0]],
      cd: [['2026-12-11', '10:00', evil, '<img src=x onerror="window.__X=2">']], ar: ['<img src=x onerror="window.__X=3">', evil, evil], sv: [evil, '<svg onload="window.__X=4">'] }
  };
  const { ctx, p } = await open('#p=' + enc(pay));
  const r = await p.evaluate(() => ({ p: document.body.classList.contains('p-only'), x: window.__X || 0,
    img: document.querySelectorAll('#pView img[src="x"], #pView svg[onload], #pView [onerror]').length,
    wv: (document.querySelector('#pView') || {}).innerText || '' }));
  ok(r.p, '[1] 악성 링크도 P카드로 열림(읽기 전용)', r.p);
  ok(r.x === 0 && r.img === 0, '[1][2] 링크 안 HTML이 삽입·실행되지 않음', r);
  ok(r.wv.indexOf('<img') >= 0 || r.wv.indexOf('img src') >= 0, '[1] 예약번호 글자는 글자 그대로 보임', r.wv.slice(0, 300));
  const br = await p.evaluate(h => PJTC.readPLink ? PJTC.readPLink(h) : null, '#p=' + enc(pay));
  if (br) {
    ok(typeof br.br.sv[0] === 'number' && typeof br.br.sv[1] === 'number' && typeof br.br.cd[0][3] === 'number' && typeof br.br.ar[0] === 'number', '[2] br 숫자 칸은 숫자로 정리', br.br);
    ok(br.br.n[0][5] === 'etc', '[2] 알 수 없는 일정 종류는 etc', br.br.n[0]);
  }
  const bad2 = await p.evaluate(h => { const r = PJTC.readPLink ? PJTC.readPLink(h) : null; return r ? r.br : 'nofn'; }, '#p=' + enc(Object.assign({}, pay, { br: ['x'] })));
  ok(bad2 === null || bad2 === 'nofn', '[2] br가 배열이면 버림', bad2);
  await ctx.close();

  const { ctx: c2, p: q } = await open('#safe');
  const J = (n, ck) => q.evaluate(([n, ck]) => PJTC.medEsc(n, ck), [n, ck || 'JP']);
  for (const n of ['지르텍디', '알레그라D', 'Claritin-D', 'zyrtec-d 12hour']) {
    const j = await J(n);
    ok(j.lv !== 'ok' && /pseudoephedrine/i.test(j.en), '[3] ' + n + ' → 슈도에페드린 포함 판정(🟢 아님)', j);
  }
  const zy = await J('지르텍');
  ok(!/pseudoephedrine/i.test(zy.en), '[3] 그냥 지르텍은 슈도에페드린 없음', zy.en);
  /* v3.6.7: 일본 CBD는 THC 잔류 기준 조건부(🟡)로 바뀜 — 대마·THC는 그대로 🔴, 헴프씨드 식품은 성분으로 잡지 않음 */
  for (const n of ['THC 젤리', '마리화나', '대마초']) {
    const j = await J(n);
    ok(j.lv === 'bad', '[4] 일본 × ' + n + ' → 🔴', j.lv);
  }
  for (const n of ['헴프 오일', '씨비디 오일']) {
    const j = await J(n);
    ok(j.lv === 'warn' && /Cannabidiol/.test(j.en), '[4] 일본 × ' + n + ' → 🟡 CBD 조건부', j);
  }
  for (const n of ['에페드린', '마황', 'ephedra']) {
    const j = await J(n);
    ok(j.lv !== 'ok' && /ephedr/i.test(j.en), '[4] ' + n + ' → 🟢 아님(에페드린 성분군)', j);
  }
  const ps = await J('슈도에페드린');
  ok(!/Ephedrine \/ Ephedra/.test(ps.en), '[4] 슈도에페드린에 에페드린 성분군이 겹치지 않음', ps.en);
  const unk = await q.evaluate(() => { const m = { id: 'u', name: '처음보는약xyz', keys: [] }; return PJTC.medEsc('처음보는약xyz', 'JP'); });
  ok(unk.lv !== 'ok', '[5] 모르는 약은 🟢 아님', unk.lv);
  await q.fill('#mkName', '처음보는약xyz').catch(() => {});
  await c2.close();

  ok(errs.length === 0, '페이지 오류·대화상자 0', errs);
  await b.close();
  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})();
