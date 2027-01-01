/* v3.7.9 UX 1순위 — 초심자·고령층 3탭 바 · 입구 2갈래 · 지원 16지역 상세/부분/미확인 뱃지 (2027-01-02)
   [1] 첫 화면: 큰 글씨 3탭 바(오늘 한 장·약 확인·SOS) 44px 이상 · 첫 화면 예산 유지(todayCard top ≤ 500 · 약 입력칸 보임 · 넘침 0)
   [2] 입구 두 갈래: 「약 먼저 확인」 → 약 판정 · 「일정 정리」 → 오늘 한 장(여행 전이면 날짜·예약 정리 행) 1탭 이동
   [3] SOS: 긴급 번호 + 현지어 약국 카드 허브(포커스 트랩 · Esc 닫힘 · symCard 이동)
   [4] 지원 16개 지역 뱃지: 상세 2(JP·KR) · 부분 12 · 미확인 2(GU·HK) · 뱃지 클릭으로 나라 변경 · 모두 44px 이상
   [5] 기존 메뉴·첫 화면 구조 유지(하단 탭 5개 · v352Quick 첫 카드 · homeQuick 4칸)
   [6] 320~1280 가로 넘침 0 · 약국 모드(#rx)에서는 3탭 바 숨김 · 페이지 오류 0 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const fresh = async (hash, w) => {
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(URL + (hash || '#home')); await W(800);
    return { ctx, p };
  };

  /* [1] 첫 화면 큰 글씨 3탭 바 */
  {
    const { ctx, p } = await fresh('#home');
    const r = await p.evaluate(() => {
      const bar = document.getElementById('big3');
      const btns = [...bar.querySelectorAll('button')].map(x => { const b = x.getBoundingClientRect(); return { b3: x.dataset.b3, t: x.innerText.replace(/\s+/g, ' ').trim(), w: Math.round(b.width), h: Math.round(b.height), fs: parseFloat(getComputedStyle(x.querySelector('b')).fontSize), sfs: parseFloat(getComputedStyle(x.querySelector('small')).fontSize), vis: x.offsetParent !== null }; });
      const q = document.getElementById('v352Quick'), tc = document.getElementById('todayCard'), inp = document.getElementById('v352QuickName');
      const panel = document.getElementById('panel-home');
      const first = [...panel.children].filter(e => e.offsetParent !== null && e.getBoundingClientRect().height > 0)[0];
      const nav = [...document.querySelectorAll('button.nav-btn')].map(x => x.innerText.trim());
      return {
        barH: Math.round(bar.getBoundingClientRect().height), barVis: bar.offsetParent !== null, btns,
        todayTop: Math.round(tc.getBoundingClientRect().top), inpBottom: Math.round(inp.getBoundingClientRect().bottom), sy: scrollY,
        firstQuick: first === q, title: q.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(),
        hq: document.querySelectorAll('#homeQuick .hq-tile').length, nav, ov: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(r.barVis && r.barH >= 44 && r.barH <= 70, '[1] 첫 화면 상단 큰 글씨 3탭 바(높이 44~70px)', r.barH);
    ok(r.btns.length === 3 && JSON.stringify(r.btns.map(x => x.b3)) === JSON.stringify(['today', 'med', 'sos']) && r.btns.every(x => x.vis && x.h >= 44 && x.w >= 44), '[1] 3탭 = 오늘·약·SOS · 모두 44px 이상', r.btns);
    ok(/오늘 한 장/.test(r.btns[0].t) && /일정 정리/.test(r.btns[0].t) && /약 확인/.test(r.btns[1].t) && /약 먼저 확인/.test(r.btns[1].t) && /SOS/.test(r.btns[2].t) && /현지어 약국 카드/.test(r.btns[2].t), '[1] 탭 이름 · 두 갈래 입구(약 먼저 확인 / 일정 정리) 문구', r.btns.map(x => x.t));
    ok(r.btns.every(x => x.fs >= 14 && x.sfs >= 14), '[1] 3탭 글씨 14px 이상(고령층 가독)', r.btns.map(x => [x.fs, x.sfs]));
    ok(r.firstQuick && /일본 약 판정 · 여행 약 체크/.test(r.title) && r.hq === 4, '[1] 기존 첫 카드(약 판정)·보조 4칸 유지', { f: r.firstQuick, t: r.title, hq: r.hq });
    ok(JSON.stringify(r.nav) === JSON.stringify(['오늘', '약 확인', '예약', '환율', '전체']), '[1] 기존 하단 메뉴 5개 그대로', r.nav);
    ok(r.sy === 0 && r.inpBottom <= 780 && r.todayTop <= 500 && r.ov <= 0, '[1] 첫 화면 예산 유지 — 스크롤 0 · 입력칸 보임 · 오늘 한 장 top ≤ 500 · 넘침 0', { sy: r.sy, inpBottom: r.inpBottom, todayTop: r.todayTop, ov: r.ov });
    await ctx.close();
  }

  /* [2] 입구 두 갈래 1탭 이동 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#big3 [data-b3="med"]'); await W(900);
    const m = await p.evaluate(() => ({ safe: !document.getElementById('panel-safe').hidden, hash: location.hash, top: Math.round(document.getElementById('mkCard').getBoundingClientRect().top) }));
    ok(m.safe && m.top >= 0 && m.top <= 200, '[2] 「약 먼저 확인」 1탭 → 약 판정 카드가 화면 위쪽에', m);
    await p.click('#big3 [data-b3="today"]'); await W(1100);
    const t = await p.evaluate(() => ({ home: !document.getElementById('panel-home').hidden, hash: location.hash, top: Math.round(document.getElementById('todayCard').getBoundingClientRect().top), sy: Math.round(scrollY), txt: document.getElementById('todayCard').innerText.replace(/\s+/g, ' ').slice(0, 120) }));
    ok(t.home && t.sy > 100 && t.top >= 0 && t.top <= 200 && /여행 날짜·나라 넣기/.test(t.txt), '[2] 「일정 정리」 1탭 → 오늘 한 장(여행 전이면 일정 정리 첫 행)으로', t);
    await ctx.close();
  }

  /* [3] SOS 허브 — 긴급 번호 + 현지어 약국 카드 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#big3 [data-b3="sos"]'); await W(350);
    const o = await p.evaluate(() => {
      const d = document.getElementById('b3SosDlg'), bd = document.getElementById('b3SosBackdrop');
      return {
        open: !bd.hidden, inert: document.querySelector('.wrap').hasAttribute('inert'), role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'),
        tels: [...d.querySelectorAll('.b3-tel')].map(a => ({ href: a.getAttribute('href'), t: a.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(a.getBoundingClientRect().height) })),
        big: document.getElementById('b3SosSym').innerText.replace(/\s+/g, ' ').trim(), bigH: Math.round(document.getElementById('b3SosSym').getBoundingClientRect().height),
        focusIn: d.contains(document.activeElement), ov: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(o.open && o.inert && o.role === 'dialog' && o.modal === 'true' && o.focusIn, '[3] SOS 1탭 → 허브 시트 열림 · 배경 inert · 포커스 안으로', { open: o.open, inert: o.inert, f: o.focusIn });
    ok(o.tels.length >= 2 && o.tels.every(x => /^tel:/.test(x.href) && x.h >= 44) && o.tels.some(x => /영사콜센터/.test(x.t)), '[3] 긴급 번호 전화 링크 44px 이상 · 영사콜센터 포함', o.tels);
    ok(/현지어 약국 카드/.test(o.big) && o.bigH >= 44 && o.ov <= 0, '[3] 「현지어 약국 카드」 큰 버튼 · 넘침 0', { b: o.big, h: o.bigH, ov: o.ov });
    /* 포커스 트랩: Tab을 여러 번 눌러도 다이얼로그 안 */
    for (let i = 0; i < 8; i++) await p.keyboard.press('Tab');
    ok(await p.evaluate(() => document.getElementById('b3SosDlg').contains(document.activeElement)), '[3] Tab 여러 번 → 포커스가 다이얼로그 밖으로 나가지 않음');
    await p.keyboard.press('Escape'); await W(200);
    const c = await p.evaluate(() => ({ hidden: document.getElementById('b3SosBackdrop').hidden, inert: document.querySelector('.wrap').hasAttribute('inert'), focusSos: document.getElementById('big3').contains(document.activeElement) }));
    ok(c.hidden && !c.inert, '[3] Esc → 시트 닫힘 · 배경 inert 해제', c);
    await p.click('#big3 [data-b3="sos"]'); await W(300);
    await p.click('#b3SosSym'); await W(1000);
    const s = await p.evaluate(() => ({ hidden: document.getElementById('b3SosBackdrop').hidden, safe: !document.getElementById('panel-safe').hidden, top: Math.round(document.getElementById('symCard').getBoundingClientRect().top), hash: location.hash }));
    ok(s.hidden && s.safe && s.top >= 0 && s.top <= 200, '[3] 「현지어 약국 카드」 → 증상→약국 카드로 이동', s);
    await ctx.close();
  }

  /* [4] 지원 16개 지역 상세·부분·미확인 뱃지 */
  {
    const { ctx, p } = await fresh('#safe');
    const r = await p.evaluate(() => {
      const box = document.getElementById('mkCoverage'); if (!box) return null;
      const chips = [...box.querySelectorAll('.cov-chip')];
      const map = {}; chips.forEach(c => { map[c.dataset.mkcov] = c.innerText.replace(/\s+/g, ' ').trim(); });
      const small = chips.filter(c => { const b = c.getBoundingClientRect(); return b.height < 44 || b.width < 44; }).length;
      const fs = [...box.querySelectorAll('.cov, .cov-chip, .mk-cov-now, .mk-cov-legend')].map(e => parseFloat(getComputedStyle(e).fontSize));
      return { n: chips.length, map, head: box.querySelector('.mk-cov-head').innerText.replace(/\s+/g, ' ').trim(), now: document.getElementById('mkCovNow').innerText.replace(/\s+/g, ' ').trim(), small, minFs: Math.min(...fs), pressed: chips.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.dataset.mkcov), ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(r && r.n === 16, '[4] 지원 16개 지역 뱃지 칩 16개', r && r.n);
    ok(/상세 2/.test(r.head) && /부분 12/.test(r.head) && /미확인 2/.test(r.head), '[4] 상단 요약 = 상세 2 · 부분 12 · 미확인 2', r.head);
    ok(/상세/.test(r.map.JP) && /상세/.test(r.map.KR) && /부분/.test(r.map.US) && /부분/.test(r.map.TH) && /부분/.test(r.map.FR) && /미확인/.test(r.map.GU) && /미확인/.test(r.map.HK), '[4] 나라별 솔직한 뱃지 — JP·KR 상세 · US·TH·FR 부분 · GU·HK 미확인', r.map);
    ok(r.small === 0 && r.minFs >= 14 && r.ov <= 0, '[4] 뱃지·칩 44px 이상 · 글씨 14px 이상 · 390px 넘침 0', { small: r.small, minFs: r.minFs, ov: r.ov });
    ok(r.pressed.length === 1 && r.pressed[0] === 'JP' && /일본/.test(r.now) && /상세/.test(r.now), '[4] 지금 나라 = 일본 상세 · 선택 칩 aria-pressed', { p: r.pressed, now: r.now });
    await p.click('#mkCoverage [data-mkcov="GU"]'); await W(500);
    const g = await p.evaluate(() => ({ sel: document.getElementById('mkCountry').value, now: document.getElementById('mkCovNow').innerText.replace(/\s+/g, ' ').trim(), pressed: [...document.querySelectorAll('#mkCoverage .cov-chip[aria-pressed="true"]')].map(c => c.dataset.mkcov), focus: document.activeElement && document.activeElement.dataset && document.activeElement.dataset.mkcov }));
    ok(g.sel === 'GU' && g.pressed.length === 1 && g.pressed[0] === 'GU' && /미확인/.test(g.now) && g.focus === 'GU', '[4] 뱃지 클릭 → 그 나라(GU) 기준으로 바뀌고 미확인 표시 · 포커스 유지', g);
    await p.selectOption('#mkCountry', 'TH'); await W(400);
    const th = await p.evaluate(() => document.getElementById('mkCovNow').innerText.replace(/\s+/g, ' ').trim());
    ok(/태국/.test(th) && /부분/.test(th) && /일반약 수량은 미확인/.test(th), '[4] 나라를 바꾸면 뱃지 설명도 그 나라 기준으로', th);
    await ctx.close();
  }

  /* [5] 여러 너비 · 약국 모드 */
  for (const w of [320, 360, 390, 1280]) {
    const { ctx, p } = await fresh('#home', w);
    const r = await p.evaluate(() => {
      const btns = [...document.querySelectorAll('#big3 .b3-btn')].map(x => { const b = x.getBoundingClientRect(); return { h: Math.round(b.height), w: Math.round(b.width), sw: x.scrollWidth - x.clientWidth }; });
      return { ov: document.documentElement.scrollWidth - innerWidth, btns, vis: document.getElementById('big3').offsetParent !== null };
    });
    ok(r.vis && r.ov <= 0 && r.btns.every(x => x.sw <= 1 && x.h >= 44 && x.w >= 44), '[5] ' + w + 'px 3탭 바 정상 · 가로 넘침 0 · 44px 이상', r);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh('#rx=JP');
    const r = await p.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), bar: getComputedStyle(document.getElementById('big3')).display, vis: !!document.getElementById('big3').offsetParent, mk: !!document.getElementById('mkCard').offsetParent, cov: !!document.getElementById('mkCoverage').offsetParent }));
    ok(r.rx && r.bar === 'none' && !r.vis && r.mk, '[5] 약국 모드(#rx)에서는 3탭 바 숨김 · 약 판정 카드 유지', r);
    await ctx.close();
  }

  ok(errs.length === 0, '[6] 페이지 오류 0', errs.slice(0, 5));
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
