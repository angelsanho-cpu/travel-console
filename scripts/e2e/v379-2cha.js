/* v3.7.9 2차 수정 5건 회귀 검사 (2027-01-02)
   [1] 새 버전 배너 — 입력 중·대화상자 열림 중엔 미루고, 세션에 한 번만 · 닫기(×) 기억 · 자동 새로고침 강요 없음
   [2] #safe 약 이름 입력 — 한글 조합(IME) 중 Enter 1번에도 추가 · 직접 입력·제안 선택·추가 버튼 모두 동작
   [3] 용어 풀이 — 택스프리 · 바우처 · DEET · ORS 한 줄 설명
   [4] 아이콘만 있는 단추 — 접근성 이름(aria-label/title) 없는 단추·링크 0건
   [5] 영문 확인서 — 빈칸 밑줄(____) 대신 대괄호 안내, 입력값과 연동해 실제 값으로 바뀜
   [6] 320·390·1280px 가로 넘침 0 · JS 오류 0 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700)); } };
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const fresh = async (hash, w) => {
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(URL + (hash || '#home')); await W(650);
    return { ctx, p };
  };

  /* [1] 새 버전 배너 — 입력 중엔 미루고, 닫기 기억, 세션 1회 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#v352QuickName');
    const r1 = await p.evaluate(() => ({ blocked: PJTC.updBlocked(), shown: PJTC.updShow(), bar: !!document.getElementById('updBar'), st: PJTC.updState() }));
    ok(r1.blocked && !r1.shown && !r1.bar && r1.st === '', '[1] 약 이름 입력칸 포커스 중 → 배너를 띄우지 않고 미룸', r1);
    await p.evaluate(() => { document.activeElement.blur(); window.__stay = 1; });
    await W(850);
    const r2 = await p.evaluate(() => {
      const bar = document.getElementById('updBar'), x = document.getElementById('updClose'), go = document.getElementById('updGo');
      return { bar: !!bar, st: PJTC.updState(), txt: bar ? bar.textContent.replace(/\s+/g, ' ').trim() : '', x: x ? x.getAttribute('aria-label') : '', xh: x ? Math.round(x.getBoundingClientRect().height) : 0, go: go ? go.textContent : '', ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(r2.bar && r2.st === 'shown' && /새 버전이 준비되었습니다/.test(r2.txt) && /새로 고침/.test(r2.go), '[1] 입력칸을 벗어나면 그때 배너 표시(새로 고침 버튼 유지)', r2);
    ok(/닫기/.test(r2.x) && r2.xh >= 40 && r2.ov <= 0, '[1] 닫기(×) 버튼에 이름(aria-label) · 40px 이상 · 넘침 0', r2);
    await W(1200);
    ok(await p.evaluate(() => window.__stay === 1), '[1] 배너가 떠도 자동으로 새로고침하지 않음');
    await p.click('#updClose'); await W(100);
    const r3 = await p.evaluate(() => ({ bar: !!document.getElementById('updBar'), st: PJTC.updState(), again: PJTC.updShow(), bar2: !!document.getElementById('updBar') }));
    ok(!r3.bar && r3.st === 'dismissed' && r3.again === false && !r3.bar2, '[1] 닫기(×) → 배너 제거 · 닫힘 기억(다시 안 띄움)', r3);
    await p.reload(); await W(500);
    const r4 = await p.evaluate(() => ({ st: PJTC.updState(), show: PJTC.updShow(), bar: !!document.getElementById('updBar') }));
    ok(r4.st === 'dismissed' && r4.show === false && !r4.bar, '[1] 같은 세션에서 새로 열어도 닫힘 유지', r4);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh('#home');
    const r = await p.evaluate(() => ({ show: PJTC.updShow(), st: PJTC.updState(), bar: !!document.getElementById('updBar') }));
    ok(r.show && r.st === 'shown' && r.bar, '[1] 새 버전이 있을 때만 뜨는 동작 유지(호출 시 표시)', r);
    await p.reload(); await W(500);
    const r2 = await p.evaluate(() => ({ st: PJTC.updState(), show: PJTC.updShow(), bar: !!document.getElementById('updBar') }));
    ok(r2.st === 'shown' && r2.show === false && !r2.bar, '[1] 세션에 한 번만 — 다시 열어도 배너를 반복해 띄우지 않음', r2);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#big3 [data-b3="sos"]'); await W(350);
    const r1 = await p.evaluate(() => ({ blocked: PJTC.updBlocked(), shown: PJTC.updShow(), bar: !!document.getElementById('updBar') }));
    ok(r1.blocked && !r1.shown && !r1.bar, '[1] 대화상자(SOS) 열림 중 → 배너를 띄우지 않고 미룸', r1);
    await p.keyboard.press('Escape'); await W(900);
    const r2 = await p.evaluate(() => ({ bar: !!document.getElementById('updBar'), st: PJTC.updState() }));
    ok(r2.bar && r2.st === 'shown', '[1] 대화상자를 닫으면 그때 배너 표시', r2);
    await ctx.close();
  }

  /* [2] #safe 약 이름 입력 — 직접 입력 · Enter · 한글 조합(IME) Enter · 추가 버튼 */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + '#safe'); await W(700);
    const list = () => p.evaluate(() => [...document.querySelectorAll('#mkList .mk-item > .mk-top > b')].map(x => x.textContent));
    const dl = await p.evaluate(() => document.getElementById('mkSuggest').options.length);
    ok(dl >= 40, '[2] 약 이름 제안 목록(datalist) 유지', dl);
    // 일반 타이핑 + Enter
    await p.tap('#mkName'); await p.keyboard.type('타이레놀', { delay: 25 }); await p.keyboard.press('Enter'); await W(350);
    ok(JSON.stringify(await list()) === JSON.stringify(['타이레놀']), '[2] 직접 입력 → Enter → 타이레놀 추가', await list());
    // 한글 조합(IME) 중 Enter 1번
    await p.tap('#mkName');
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Input.imeSetComposition', { text: '슈도에페드린', selectionStart: 6, selectionEnd: 6 });
    await W(150);
    await p.keyboard.press('Enter'); await W(400);
    const afterIme = await p.evaluate(() => ({ v: document.getElementById('mkName').value, list: [...document.querySelectorAll('#mkList .mk-item > .mk-top > b')].map(x => x.textContent) }));
    ok(afterIme.v === '' && afterIme.list.indexOf('슈도에페드린') >= 0, '[2] 한글 조합 중 Enter 1번 → 조합 확정과 함께 추가', afterIme);
    // 이어지는 Enter 빈 입력 토스트 없음
    await p.keyboard.press('Enter'); await W(250);
    ok(!/넣어 주세요/.test(await p.evaluate(() => document.getElementById('toastHost').textContent)), '[2] 바로 뒤따르는 Enter에 빈 입력 토스트 없음');
    // datalist 제안 선택(키보드 ArrowDown + Enter)
    await p.tap('#mkName'); await p.keyboard.type('부루펜', { delay: 25 }); await W(150);
    await p.keyboard.press('ArrowDown'); await W(100); await p.keyboard.press('Enter'); await W(400);
    ok((await list()).indexOf('부루펜') >= 0, '[2] 제안 선택 후 값이 들어가고 추가됨', await list());
    // 추가 버튼
    await p.tap('#mkName'); await p.keyboard.type('판콜', { delay: 25 }); await p.tap('#mkAdd'); await W(350);
    ok((await list()).indexOf('판콜') >= 0 && (await p.evaluate(() => document.getElementById('mkName').value)) === '', '[2] ＋ 추가 버튼으로도 추가 · 입력칸 비워짐', await list());
    await ctx.close();
  }

  /* [3] 용어 풀이 — 택스프리 · 바우처 · DEET · ORS */
  {
    const { ctx, p } = await fresh('#taxfree');
    const tf = await p.evaluate(() => { const e = document.getElementById('tfTerm'); const cs = e && getComputedStyle(e); const r = e && e.getBoundingClientRect(); return { t: e ? e.textContent.replace(/\s+/g, ' ').trim() : '', vis: !!(e && r.width > 0 && r.height > 0), fs: cs ? parseFloat(cs.fontSize) : 0 }; });
    ok(/택스프리/.test(tf.t) && /부가세/.test(tf.t) && /환급/.test(tf.t) && tf.vis && tf.fs >= 13, '[3] 택스프리 한 줄 풀이(부가세 환급) · 화면에 보임', tf);
    await p.evaluate(() => { location.hash = '#tools'; }); await W(350);
    const tc = await p.evaluate(() => document.querySelector('.tool-card[data-go="taxfree"] .tc-when').textContent);
    ok(/택스프리\(출국 때 부가세/.test(tc), '[3] 도구 모음 택스프리 카드에도 한 줄 풀이', tc);
    await p.evaluate(() => { location.hash = '#wallet'; }); await W(350);
    const wal = await p.evaluate(() => { const e = document.getElementById('walTerm'); const r = e && e.getBoundingClientRect(); return { t: e ? e.textContent.replace(/\s+/g, ' ').trim() : '', vis: !!(e && r.width > 0 && r.height > 0), ov: document.documentElement.scrollWidth - innerWidth }; });
    ok(/바우처/.test(wal.t) && /예약 확인서/.test(wal.t) && /QR/.test(wal.t) && wal.vis && wal.ov <= 0, '[3] 바우처 한 줄 풀이(예약 확인서·QR·이용권) · 넘침 0', wal);
    await p.evaluate(() => { location.hash = '#safe'; }); await W(350);
    const kit = await p.evaluate(() => document.getElementById('kitList').textContent.replace(/\s+/g, ' '));
    ok(/DEET·이카리딘 = 모기를 쫓는 성분/.test(kit), '[3] 상비약 키트 DEET·이카리딘 풀이', kit.slice(0, 120));
    ok(/ORS = 탈수 때 마시는 소금·포도당/.test(kit), '[3] 상비약 키트 ORS 풀이', kit.slice(0, 120));
    await ctx.close();
  }

  /* [4] 아이콘만 있는 단추 — 접근성 이름 없는 단추·링크 0건 */
  {
    const { ctx, p } = await fresh('#home');
    await p.evaluate(() => { const e = document.getElementById('sampleTripBtn'); if (e) e.click(); }); await W(800);
    await p.evaluate(() => { const k = document.getElementById('sheetOk'); if (k) k.click(); }); await W(500);
    const scan = async () => p.evaluate(() => {
      const out = { icon: 0, bad: [] };
      const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      for (const el of document.querySelectorAll('button, a[href], [role="button"]')) {
        if (!vis(el)) continue;
        const tc = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (/[0-9A-Za-z가-힣]/.test(tc)) continue;
        out.icon++;
        const name = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
        if (!name || !/[0-9A-Za-z가-힣]/.test(name)) out.bad.push(el.outerHTML.slice(0, 120));
      }
      return out;
    });
    let total = 0, bad = [];
    for (const h of ['home', 'safe', 'wallet', 'fx', 'tools', 'talk', 'taxfree', 'arrival', 'day', 'flight']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await W(300);
      const r = await scan(); total += r.icon; bad = bad.concat(r.bad);
    }
    await p.evaluate(() => { const q = document.querySelector('[data-quick="talk"]'); if (q) q.click(); }); await W(350);
    { const r = await scan(); total += r.icon; bad = bad.concat(r.bad); await p.keyboard.press('Escape'); await W(200); }
    ok(total >= 10 && bad.length === 0, '[4] 아이콘만 있는 단추·링크 전수 점검 — 이름 없는 것 0건', { total, bad: bad.slice(0, 4) });
    await ctx.close();
  }

  /* [5] 영문 확인서 — 빈칸 밑줄 대신 대괄호 안내 · 입력값 연동 */
  {
    const { ctx, p } = await fresh('#safe');
    const empty = await p.evaluate(() => ({ l: PJTC.letterText(), legend: document.getElementById('ltLegend') ? document.getElementById('ltLegend').textContent.replace(/\s+/g, ' ').trim() : '', warn: document.getElementById('ltWarn').textContent }));
    ok(!/_{3,}/.test(empty.l), '[5] 빈 확인서에 밑줄 빈칸(____) 없음', empty.l.slice(0, 200));
    ok(/\[your full name as in passport\]/.test(empty.l) && /\[YYYY-MM-DD\]/.test(empty.l) && /\[N\] days/.test(empty.l) && /dose: \[dose\]  quantity: \[quantity\]/.test(empty.l) && /\[physician name\]/.test(empty.l), '[5] 빈 자리는 무엇을 채울지 알려 주는 대괄호 안내', empty.l.slice(0, 360));
    ok(!/[가-힣]/.test(empty.l), '[5] 영문 확인서 본문에 한글 없음');
    ok(/\[대괄호\]/.test(empty.legend) && /\[ \]/.test(empty.warn), '[5] 확인서 아래 대괄호 안내 + 빈 칸 안내 문구', { legend: empty.legend.slice(0, 50), warn: empty.warn.slice(0, 60) });
    await p.fill('#ltName', 'Hong Gildong'); await p.fill('#ltBirth', '1985-03-02'); await p.fill('#ltDays', '5'); await W(250);
    const filled = await p.evaluate(() => PJTC.letterText());
    ok(/This is to certify that HONG GILDONG \(date of birth: 1985-03-02\)/.test(filled) && /during a 5-day trip/.test(filled) && !/\[your full name/.test(filled) && !/\[YYYY-MM-DD\]/.test(filled) && !/\[N\] days/.test(filled), '[5] 이름·생년월일·일수 입력 → 실제 값으로 바뀜', filled.slice(0, 220));
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(300);
    await p.fill('#mkName', '내가먹는약'); await p.click('#mkAdd'); await W(300);
    const meds = await p.evaluate(() => ({ l: PJTC.letterText(), dw: document.getElementById('ltDoseWarn').hidden }));
    ok(/Acetaminophen \(Paracetamol\) \(brand name: \[brand name on the package\]\)/.test(meds.l) && /\[generic name in English\] \[INCOMPLETE\]/.test(meds.l), '[5] 약 이름 → 영문 성분·제품명 연동, 모르는 약은 영문 안내 + INCOMPLETE', meds.l.slice(meds.l.indexOf('1. '), meds.l.indexOf('1. ') + 260));
    ok(meds.dw === false && /\[dose\]·\[quantity\]/.test(await p.evaluate(() => document.getElementById('ltDoseWarn').textContent)), '[5] 용량·수량 비면 경고 표시(안내 문구)', meds.dw);
    for (const id of await p.$$eval('#ltDoseRows [data-ltdose]', els => els.map(e => e.dataset.ltdose))) {
      await p.fill('#ltDoseRows [data-ltdose="' + id + '"]', '1정'); await p.fill('#ltDoseRows [data-ltqty="' + id + '"]', '14정');
    }
    await W(250);
    const done = await p.evaluate(() => ({ l: PJTC.letterText(), dw: document.getElementById('ltDoseWarn').hidden }));
    ok(/dose: 1 tablet\(s\)  quantity: 14 tablet\(s\)/.test(done.l) && !/dose: \[dose\]/.test(done.l) && done.dw === true, '[5] 용량·수량 입력 → 확인서에 영문 단위로 반영 · 경고 사라짐', done.l.slice(done.l.indexOf('1. '), done.l.indexOf('1. ') + 120));
    await ctx.close();
  }

  /* [6] 여러 너비에서 넘침 0 */
  for (const w of [320, 390, 1280]) {
    const { ctx, p } = await fresh('#home', w);
    let worst = 0;
    for (const h of ['home', 'safe', 'wallet', 'taxfree', 'tools']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h); await W(250);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (ov > worst) worst = ov;
    }
    ok(worst <= 0, '[6] ' + w + 'px 가로 넘침 0', worst);
    await ctx.close();
  }

  ok(errs.length === 0, '[6] 페이지 오류 0', errs.slice(0, 5));
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
