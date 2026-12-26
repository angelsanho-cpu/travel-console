/* v3.6.6 P1 묶음 회귀 테스트 (12/25 300점 검수)
   [1] 부분 일치 오탐: 대마도·ambient·cbdc·「슈도에페드린 없는」은 그 성분으로 잡지 않는다 / 진짜 성분은 그대로
   [2] 성분 6개까지 · 규제 성분을 앞에(5번째에 넣은 대마가 빠지지 않음)
   [3] 일본 향정신약: 「허가 신청」 대신 처방전 사본·소견서 지참 + 1개월분 초과·주사제 수입확인증 / 영문 확인서 Psychotropic
   [4] FAQ·JSON-LD·푸터가 실제 전송(후기·번역)과 맞음 · 방침·약관 링크
   [5] privacy.html·terms.html: 열림 · 스크립트 0 · 필수 항목(수집·목적·보관·위탁·권리·문의) · 390px 넘침 0 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const BASE = URL.replace(/index\.html.*$/, '').replace(/[?#].*$/, '').replace(/\/?$/, '/');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + '#safe'); await W(900);
  const J = (n, ck) => p.evaluate(([n, ck]) => PJTC.medEsc(n, ck), [n, ck || 'JP']);

  /* [1] */
  for (const [n, bad] of [['대마도 기념품 사탕', /Cannabidiol/], ['ambient sleep mask', /Zolpidem/], ['cbdc 카드', /Cannabidiol/], ['슈도에페드린 없는 감기약', /Pseudoephedrine/], ['pseudoephedrine-free cold tablet', /Pseudoephedrine/]]) {
    const j = await J(n);
    ok(!bad.test(j.en), '[1] 「' + n + '」 오탐 없음', j.en);
  }
  for (const [n, want] of [['ambien 10mg', /Zolpidem/], ['cbd오일', /Cannabidiol/], ['CBD oil', /Cannabidiol/], ['대마초', /Cannabis/], ['슈도에페드린 60mg', /Pseudoephedrine/], ['Tylenol', /Acetaminophen/], ['sudafed', /Pseudoephedrine/]]) {
    const j = await J(n);
    ok(want.test(j.en), '[1] 「' + n + '」 진짜 성분은 그대로 잡힘', j.en);
  }
  /* [2] */
  const five = await J('아세트아미노펜 이부프로펜 세티리진 멜라토닌 대마');
  ok(five.lv === 'bad' && /Cannabis/.test(five.en), '[2] 5번째에 넣은 대마도 잡혀 🔴', five);
  /* [2b] v3.6.7 약사 판단 4건(공식 원문 기준) */
  for (const [n, lv, re, m] of [
    ['CBD 오일', 'warn', /Cannabidiol/, 'CBD = 🟡 THC 잔류 기준 조건부'],
    ['THC 젤리', 'bad', /Cannabis/, '대마·THC = 🔴 그대로'],
    ['CBN 수면 젤리', 'bad', /Cannabinol \(CBN\)/, 'CBN = 🔴 지정약물(2026-06-01)'],
    ['란투스', 'warn', /Insulin/, '인슐린 = 🟡 1개월분 이내'],
    ['위고비', 'warn', /Insulin/, 'GLP-1 = 🟡 1개월분 이내']]) {
    const j = await J(n);
    ok(j.lv === lv && re.test(j.en), '[2b] 일본 ' + n + ' — ' + m, j);
  }
  for (const n of ['hemp seed oil', '헴프씨드 오일', '대마씨 단백질']) {
    const j = await J(n);
    ok(!/Cannab/.test(j.en) && j.lv !== 'bad', '[2b] 식품용 「' + n + '」은 대마 성분으로 안 잡힘', j);
  }
  const hs = await J('헴프씨드 CBD 오일');
  ok(/Cannabidiol/.test(hs.en), '[2b] 헴프씨드라도 CBD가 들어 있으면 CBD로 잡힘', hs);
  const thx = await J('테트라히드로칸나비놀');
  ok(!/\(CBN\)/.test(thx.en) && /Cannabis/.test(thx.en), '[2b] THC 화학명 안의 「칸나비놀」로 CBN 중복 없음', thx);
  const sg = await J('CBD 오일', 'SG');
  ok(sg.lv === 'bad', '[2b] 싱가포르 CBD는 그대로 🔴', sg.lv);
  const html0 = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(/10ppm/.test(html0) && /0\.1ppm/.test(html0) && /로트별 성분분석서/.test(html0) && /FAX1806/.test(html0) && /CBN_shitei/.test(html0), '[2b] 판정 문장에 기준치·출처 링크', '');
  /* [3] */
  const z = await p.evaluate(() => { const m = { id: 'z', name: '졸피뎀', keys: [] }; return PJTC.permitOf('졸피뎀', 'JP'); });
  ok(z.on === false && z.doc === true, '[3] 일본 졸피뎀 = 서류 지참(사전 허가 아님)', z);
  const th = await p.evaluate(() => PJTC.permitOf('콘서타', 'TH'));
  ok(th.on === true, '[3] 태국 콘서타는 그대로 사전 허가', th);
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  ok(html.indexOf('넘으면 출국 전 허가를 신청하세요') < 0 && (html.match(/마약단속부 신청은 필요 없습니다/g) || []).length === 4, '[3] 향정 4성분 문구 교체', '');
  ok(/수입확인증\(輸入確認証\)/.test(html) && html.indexOf('마약단속부 휴대 신청') < 0, '[3] 수입확인증 안내 · 링크 이름 「휴대 안내」', '');
  const lt = await p.evaluate(async () => {
    const sel = document.getElementById('mkCountry'); if (sel) { sel.value = 'JP'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    return null;
  });
  /* [4] */
  ok(html.indexOf('서버 전송·계정이 없습니다') < 0, '[4] FAQ·JSON-LD의 「서버 전송 없음」 삭제', '');
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json" id="faqLd">\s*([\s\S]*?)<\/script>/)[1]);
  const qa = ld.mainEntity.find(x => /어디에 저장/.test(x.name));
  ok(qa && /Supabase/.test(qa.acceptedAnswer.text) && /MyMemory/.test(qa.acceptedAnswer.text), '[4] JSON-LD 답에 후기·번역 전송 명시', qa && qa.acceptedAnswer.text);
  const foot = await p.evaluate(() => { const f = document.getElementById('footLinks'); return f ? [...f.querySelectorAll('a')].map(a => a.getAttribute('href')) : []; });
  ok(foot.indexOf('privacy.html') >= 0 && foot.indexOf('terms.html') >= 0 && foot.some(h => /^mailto:/.test(h)), '[4] 푸터에 방침·약관·문의 링크', foot);
  await ctx.close();

  /* [5] */
  for (const f of ['privacy.html', 'terms.html']) {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    const q = await c2.newPage();
    q.on('pageerror', e => errs.push(f + ': ' + e.message));
    const res = await q.goto(BASE + f);
    const r = await q.evaluate(() => ({ h1: document.querySelector('h1') && document.querySelector('h1').textContent, scripts: document.scripts.length, ov: document.documentElement.scrollWidth - innerWidth, txt: document.body.innerText, back: !!document.querySelector('a[href="./"]') }));
    ok((!res || res.ok() || res.status() === 0) && r.h1 && r.scripts === 0 && r.ov <= 0 && r.back, '[5] ' + f + ' 열림 · 스크립트 0 · 390 넘침 0 · 앱으로 돌아가기', { h1: r.h1, s: r.scripts, ov: r.ov });
    if (f === 'privacy.html') {
      const need = ['처리하는 정보', '이용 목적', '보관 기간', '위탁', '권리', '문의', 'Supabase', '서울 리전', 'MyMemory', '삭제를 요청할 때까지'];
      ok(need.every(w => r.txt.indexOf(w) >= 0), '[5] 방침 필수 항목', need.filter(w => r.txt.indexOf(w) < 0));
    } else {
      ok(/진단·처방/.test(r.txt) && /대한민국 법/.test(r.txt), '[5] 약관 필수 조항', '');
    }
    await c2.close();
  }

  ok(errs.length === 0, '페이지 오류 0', errs);
  await b.close();
  console.log(`\n통과 ${pass} · 실패 ${fail}`);
  process.exit(fail ? 1 : 0);
})();
