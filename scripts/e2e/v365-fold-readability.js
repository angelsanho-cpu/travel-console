/* 2026-12-21 출시 전 가독성(사용자 지시) 회귀 테스트
   [1] 자주 안 쓰는 도구 카드 6개는 처음에 접혀 있고 제목·한 줄 설명·「펼쳐서 쓰기」(44px)만 보인다
   [2] 펼치면 안 내용이 보이고, 연 카드는 새로 고친 뒤에도 열려 있다 · 다시 접을 수 있다
   [3] 핵심 카드(내 약 판정·증상·영문 확인서·긴급 번호·지출 기록)는 접지 않는다
   [4] 약국 모드(#rx)에서는 접지 않는다
   [5] 390px 14개 화면에서 보이는 글씨는 모두 14px 이상, 가로 넘침 0
   [6] 폰 뒤로가기: 화면 안 이동 → 뒤로가기는 이전 화면, 홈에서는 "한 번 더" 안내 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const FOLD = ['kitCard', 'medTzCard', 'medTlCard', 'secCard', 'settleCard', 'fxTableCard'];
const KEEP = ['mkCard', 'symCard', 'letterCard', 'sosCard', 'spendCard'];
const TABS = ['home', 'safe', 'wallet', 'fx', 'talk', 'tools', 'flight', 'layover', 'sun', 'stay', 'day', 'disrupt', 'arrival', 'taxfree'];

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function fresh(hash) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + (hash || '#safe')); await W(800);
    return { ctx, p };
  }
  const cardState = (p, id) => p.evaluate(id => {
    const c = document.getElementById(id); if (!c) return null;
    const vis = [...c.children].filter(e => e.offsetHeight > 0).map(e => e.classList.contains('fc-tg') ? 'tg' : e.classList.contains('card-sub') ? 'sub' : e.classList.contains('fc-head') ? 'head' : 'body');
    const tg = c.querySelector('.fc-tg');
    return { folded: c.classList.contains('is-folded'), vis, tgH: tg ? tg.getBoundingClientRect().height : 0, exp: tg && tg.getAttribute('aria-expanded'), txt: tg && tg.textContent.trim() };
  }, id);

  /* [1] 처음에는 접힘 */
  {
    const { ctx, p } = await fresh('#safe');
    for (const id of FOLD) {
      if (id === 'settleCard' || id === 'fxTableCard') { await p.evaluate(() => { location.hash = '#fx'; }); await W(300); }
      const s = await cardState(p, id);
      ok(s && s.folded && s.vis.indexOf('body') < 0 && s.vis.indexOf('head') >= 0 && s.vis.indexOf('tg') >= 0, '[1] ' + id + ' 처음에 접힘(제목·설명·버튼만)', s);
      ok(s && s.tgH >= 44 && s.exp === 'false' && /펼쳐서 쓰기/.test(s.txt), '[1] ' + id + ' 「펼쳐서 쓰기」 44px · aria-expanded=false', s);
    }
    /* [3] 핵심 카드는 접지 않음 */
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    for (const id of KEEP) {
      if (id === 'spendCard') { await p.evaluate(() => { location.hash = '#fx'; }); await W(300); }
      const s = await p.evaluate(id => { const c = document.getElementById(id); return c && { fc: c.classList.contains('fc'), h: c.offsetHeight }; }, id);
      ok(s && !s.fc && s.h > 150, '[3] ' + id + ' 접지 않음', s);
    }
    /* 길이: 약 탭이 이전(8,350px)보다 짧다 */
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    const h = await p.evaluate(() => document.documentElement.scrollHeight);
    ok(h < 6500, '[1] 390px 약 탭 길이 6,500px 미만(이전 8,350px)', h);

    /* [2] 펼치기 → 기억 → 접기 */
    await p.click('#medTzCard .fc-tg'); await W(200);
    let s = await cardState(p, 'medTzCard');
    ok(!s.folded && s.vis.indexOf('body') >= 0 && s.exp === 'true' && /접기/.test(s.txt), '[2] 펼치면 안 내용이 보이고 버튼은 「접기」', s);
    await p.fill('#mtzOff', '2'); await W(150);
    ok(await p.evaluate(() => document.getElementById('mtzOff').value) === '2', '[2] 펼친 카드 입력 가능');
    await p.reload(); await W(800);
    s = await cardState(p, 'medTzCard');
    ok(!s.folded, '[2] 연 카드는 새로 고친 뒤에도 열림', s);
    ok((await cardState(p, 'secCard')).folded, '[2] 안 연 카드는 그대로 접힘');
    await p.click('#medTzCard .fc-tg'); await W(200);
    await p.reload(); await W(800);
    ok((await cardState(p, 'medTzCard')).folded, '[2] 다시 접으면 새로 고친 뒤에도 접힘');
    await ctx.close();
  }

  /* [4] 약국 모드에서는 접지 않음 */
  {
    const { ctx, p } = await fresh('#rx');
    const r = await p.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), tg: [...document.querySelectorAll('.fc-tg')].some(t => t.offsetHeight > 0) }));
    ok(r.rx && !r.tg, '[4] 약국 모드: 펼치기 버튼 숨김', r);
    await ctx.close();
  }

  /* [5] 14px 이상 · 가로 넘침 0 */
  {
    const { ctx, p } = await fresh('#home');
    const small = {}; let over = [];
    for (const t of TABS) {
      await p.evaluate(t => { location.hash = '#' + t; }, t); await W(300);
      await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); document.querySelectorAll('.fc.is-folded .fc-tg').forEach(b => b.click()); }); await W(150);
      const r = await p.evaluate(() => {
        const res = [];
        document.querySelectorAll('body *').forEach(el => {
          if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return;
          if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 14) res.push(el.tagName.toLowerCase() + '.' + [...el.classList].join('.') + ' ' + fs + ' ' + el.textContent.trim().slice(0, 20));
        });
        return { res, sw: document.documentElement.scrollWidth };
      });
      if (r.res.length) small[t] = r.res.slice(0, 5);
      if (r.sw > 390) over.push(t + ':' + r.sw);
    }
    ok(Object.keys(small).length === 0, '[5] 390px 14개 화면, 보이는 글씨 모두 14px 이상', small);
    ok(over.length === 0, '[5] 390px 가로 넘침 0', over);
    await ctx.close();
  }

  /* [6] 폰 뒤로가기 */
  {
    const { ctx, p } = await fresh('#home');
    await p.mouse.click(5, 300);
    await p.evaluate(() => document.querySelector('[data-go="safe"]:not(.nav-btn)').click()); await W(300);
    ok(await p.evaluate(() => location.hash) === '#safe', '[6] 화면 안 링크로 약 탭');
    await p.goBack(); await W(400);
    ok(await p.evaluate(() => location.hash) === '#home' && p.url().indexOf('index.html') >= 0, '[6] 뒤로가기 → 이전 화면(홈), 앱 안에 머묾', p.url());
    await p.mouse.click(5, 300);
    await p.goBack(); await W(400);
    ok(await p.evaluate(() => /한 번 더 누르면/.test(document.body.innerText)) && p.url().indexOf('index.html') >= 0, '[6] 홈에서 뒤로가기 → "한 번 더 누르면 앱을 나갑니다"', p.url());
    await ctx.close();
  }

  ok(errs.length === 0, '페이지 오류 0', errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
