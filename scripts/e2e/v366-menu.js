/* v3.6.5 메뉴 개편(사용자 결정: 출시 전 적용) 회귀 테스트
   [1] 하단 5탭(오늘·약 확인·예약·환율·전체): 360px에서 글자 안 잘림 · 44px 이상 · safe-area 여백 · 선택 표시
   [2] 상단은 검색·전체만(기능 없는 알림·상담 아이콘 없음)
   [3] 전체 메뉴: 대화상자 · 30개 이상 · 모든 항목이 실제 화면/카드로 이어짐 · 44px 이상
   [4] 찾기: 이름·검색어(졸피뎀·택스프리) · 없으면 안내 · Esc/닫기/바깥/뒤로가기로 닫힘 · 포커스 복귀
   [5] 빠른 환율·번역 시트, 테마는 전체 메뉴에서 연다
   [6] 홈 빠른 메뉴 4칸: 최근 약·다음 예약·오늘 환율(예시값 표시)·긴급 번호 · 누르면 그 화면 · 글자 이스케이프
   [7] 탭을 옮겨도 입력 값 유지 · 도구/번역 화면에서는 「전체」 탭이 선택
   [8] 약국 모드·P카드에선 빠른 메뉴 없음 · 1280px에선 위쪽 5탭 · 390/360 넘침 0 · 페이지 오류 0
   [9] 「크롬·사파리로 열기」가 # 뒤(동행 P카드 #p=, 약국 모드 #rx)를 버리지 않는다(폴드7 실기기 점검 2026-12-23) */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function fresh(hash, w, seed) {
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 } });
    if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); sessionStorage.setItem('seeded', '1'); } }, seed);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL + (hash || '#home')); await W(700);
    return { ctx, p };
  }
  const menuOpen = p => p.evaluate(() => !document.getElementById('amBackdrop').hidden);

  /* [1] 하단 5탭 */
  for (const w of [360, 390]) {
    const { ctx, p } = await fresh('#home', w);
    const n = await p.evaluate(() => [...document.querySelectorAll('.nav-btn')].map(x => { const r = x.getBoundingClientRect(), l = x.querySelector('.nl'); return { tab: x.dataset.tab, t: x.innerText.trim(), w: r.width, h: r.height, clip: l.scrollWidth > l.clientWidth + 1, cur: x.getAttribute('aria-current') }; }));
    ok(JSON.stringify(n.map(x => x.t)) === JSON.stringify(['오늘', '약 확인', '예약', '환율', '전체']), '[1] ' + w + 'px 하단 탭 이름 5개', n.map(x => x.t));
    ok(n.every(x => x.h >= 44 && x.w >= 60 && !x.clip), '[1] ' + w + 'px 탭 크기 44px 이상 · 글자 안 잘림', n);
    ok(n[0].cur === 'page' && n.filter(x => x.cur === 'page').length === 1, '[1] ' + w + 'px 오늘 탭 하나만 선택 표시', n.map(x => x.cur));
    const bn = await p.evaluate(() => { const s = getComputedStyle(document.getElementById('bnav')); return { pos: s.position, bottom: document.getElementById('bnav').getBoundingClientRect().bottom, vh: innerHeight }; });
    ok(bn.pos === 'fixed' && Math.abs(bn.bottom - bn.vh) <= 1, '[1] ' + w + 'px 하단 고정', bn);
    if (w === 390) {
      const css = await p.evaluate(() => [...document.querySelectorAll('style')].map(s => s.textContent).join('\n'));
      ok(/\.bnav[^{]*\{[^}]*safe-area-inset-bottom/.test(css), '[1] 하단 탭 safe-area 여백');
    }
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, '[8] ' + w + 'px 가로 넘침 0');
    await ctx.close();
  }

  /* [2] 상단 */
  {
    const { ctx, p } = await fresh('#home');
    const hd = await p.evaluate(() => [...document.querySelectorAll('.head-chips button, .head-chips a')].filter(e => e.offsetParent).map(e => ({ id: e.id, t: e.innerText.trim(), h: e.getBoundingClientRect().height })));
    ok(hd.length === 3 && hd[0].id === 'hdSearch' && hd[1].id === 'hdMenu' && hd[2].id === 'hdAuth' && hd[2].t === '로그인' && hd.every(x => x.h >= 44), '[2] 상단 보이는 버튼은 검색·전체·로그인 3개(44px 이상 · v3.7.2)', hd);
    ok(!/알림|상담/.test(hd.map(x => x.t).join(' ')), '[2] 알림·상담 아이콘 없음');
    await ctx.close();
  }

  /* [3] 전체 메뉴 항목 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('.nav-more'); await W(250);
    ok(await menuOpen(p), '[3] 「전체」 탭으로 열림');
    const m = await p.evaluate(() => {
      const d = document.getElementById('allMenu');
      const items = [...document.querySelectorAll('#amBody .am-item')].map(x => ({ go: x.dataset.amGo, a: x.dataset.amA, t: x.innerText.trim(), h: x.getBoundingClientRect().height }));
      return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), items, groups: document.querySelectorAll('#amBody .am-grp').length, focus: document.activeElement.id, scroll: document.body.classList.contains('am-open') };
    });
    ok(m.role === 'dialog' && m.modal === 'true', '[3] 대화상자(role=dialog, aria-modal)', m);
    ok(m.items.length >= 30 && m.groups === 5, '[3] 5묶음 30개 이상', { n: m.items.length, g: m.groups });
    ok(m.items.every(x => x.h >= 44), '[3] 항목 모두 44px 이상', m.items.filter(x => x.h < 44));
    ok(m.focus === 'amClose' && m.scroll, '[3] 열리면 닫기 버튼에 포커스 · 뒤 화면 스크롤 잠금', m.focus);
    const special = ['theme', 'privacy', 'qfx', 'qtalk'];
    const miss = await p.evaluate(sp => [...document.querySelectorAll('#amBody .am-item')].filter(x => {
      const g = x.dataset.amGo, a = x.dataset.amA;
      if (sp.indexOf(a) >= 0) return false;
      return !document.getElementById('panel-' + g) || (a && !document.getElementById(a));
    }).map(x => x.innerText.trim()), special);
    ok(miss.length === 0, '[3] 모든 항목의 화면·카드가 실제로 있음', miss);
    await ctx.close();
    /* 항목마다 눌러서 그 화면·카드가 보이는지 */
    const { ctx: c2, p: p2 } = await fresh('#home');
    const list = m.items.filter(x => special.indexOf(x.a) < 0);
    const bad = [];
    for (const it of list) {
      await p2.click('.nav-more'); await W(150);
      await p2.click('#amBody .am-item[data-am-go="' + it.go + '"][data-am-a="' + it.a + '"]'); await W(250);
      const r = await p2.evaluate(it => {
        const panel = document.getElementById('panel-' + it.go);
        const el = it.a ? document.getElementById(it.a) : panel;
        return { open: !document.getElementById('amBackdrop').hidden, panel: panel && !panel.hidden, vis: !!(el && el.offsetParent !== null && el.getBoundingClientRect().height > 0) };
      }, it);
      if (r.open || !r.panel || !r.vis) bad.push(it.t + JSON.stringify(r));
    }
    ok(bad.length === 0, '[3] ' + list.length + '개 항목을 누르면 메뉴가 닫히고 그 화면·카드가 보임', bad);
    await c2.close();
  }

  /* [4] 찾기 · 닫기 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#hdSearch'); await W(200);
    ok(await p.evaluate(() => document.activeElement.id) === 'amQ', '[4] 상단 「검색」은 찾기 칸에 바로 포커스');
    await p.fill('#amQ', '졸피뎀'); await W(100);
    let r = await p.evaluate(() => ({ t: [...document.querySelectorAll('#amBody .am-item')].map(x => x.innerText.trim()), c: document.getElementById('amCount').textContent }));
    ok(r.t.length === 1 && /내 약 반입 판정/.test(r.t[0]) && r.c === '1개 찾음', '[4] 「졸피뎀」 → 내 약 반입 판정', r);
    await p.fill('#amQ', '택스 프리'); await W(100);
    r = await p.evaluate(() => [...document.querySelectorAll('#amBody .am-item')].map(x => x.innerText.trim()));
    ok(r.some(t => /택스프리/.test(t)), '[4] 띄어 써도 찾음(택스 프리)', r);
    await p.fill('#amQ', '없는기능zz'); await W(100);
    ok(/찾는 기능이 없어요/.test(await p.textContent('#amBody')), '[4] 없으면 안내 문구');
    await p.keyboard.press('Escape'); await W(150);
    ok(!(await menuOpen(p)) && await p.evaluate(() => document.activeElement.id) === 'hdSearch', '[4] Esc로 닫히고 포커스는 연 버튼으로');
    await p.click('#hdMenu'); await W(150); await p.click('#amClose'); await W(150);
    ok(!(await menuOpen(p)), '[4] 닫기 버튼');
    await p.click('#hdMenu'); await W(150); await p.mouse.click(195, 30); await W(150);
    ok(!(await menuOpen(p)), '[4] 바깥(위쪽 어두운 곳) 누르면 닫힘');
    await p.click('.nav-btn[data-tab="wallet"]'); await W(200);
    await p.click('.nav-more'); await W(200);
    await p.goBack(); await W(300);
    const st = await p.evaluate(() => ({ open: !document.getElementById('amBackdrop').hidden, hash: location.hash }));
    ok(!st.open && st.hash === '#wallet', '[4] 폰 뒤로가기는 메뉴만 닫고 화면은 그대로', st);
    await ctx.close();
  }

  /* [5] 빠른 시트 · 테마 */
  {
    const { ctx, p } = await fresh('#safe');
    await p.click('.nav-more'); await W(150); await p.click('[data-am-a="qfx"]'); await W(250);
    let r = await p.evaluate(() => ({ qs: !document.getElementById('qsBackdrop').hidden, am: !document.getElementById('amBackdrop').hidden, amt: !!document.getElementById('qsFxAmt'), hash: location.hash }));
    ok(r.qs && !r.am && r.amt && r.hash === '#safe', '[5] 빠른 환율 시트: 화면 그대로 열림', r);
    await p.click('#qsClose'); await W(200);
    await p.click('.nav-more'); await W(150); await p.click('[data-am-a="qtalk"]'); await W(250);
    r = await p.evaluate(() => ({ qs: !document.getElementById('qsBackdrop').hidden, talk: !!document.getElementById('qsPhrases') && !!document.getElementById('qsLangs') }));
    ok(r.qs && r.talk, '[5] 빠른 번역 시트', r);
    await p.click('#qsClose'); await W(200);
    const t0 = await p.evaluate(() => document.getElementById('themeLabel').textContent);
    await p.click('.nav-more'); await W(150); await p.click('[data-am-a="theme"]'); await W(200);
    const t1 = await p.evaluate(() => document.getElementById('themeLabel').textContent);
    ok(t1 !== t0 && /테마:/.test(await p.textContent('#toastHost')), '[5] 테마 바꾸기(바뀐 테마를 알림으로 알려 줌)', [t0, t1]);
    await p.click('.nav-more'); await W(150); await p.click('[data-am-a="qfx"]'); await W(250);
    await p.goBack(); await W(300);
    ok(await p.evaluate(() => document.getElementById('qsBackdrop').hidden && location.hash === '#safe'), '[5] 빠른 시트도 폰 뒤로가기로 닫힘');
    await ctx.close();
  }

  /* [6] 홈 빠른 메뉴 */
  {
    const { ctx, p } = await fresh('#home');
    let t = await p.$$eval('#homeQuick .hq-tile', a => a.map(x => ({ t: x.innerText, go: x.dataset.go, an: x.dataset.anchor || '', h: x.getBoundingClientRect().height })));
    ok(t.length === 4 && /최근 확인한 약/.test(t[0].t) && /다음 예약/.test(t[1].t) && /오늘 환율/.test(t[2].t) && /긴급 번호/.test(t[3].t), '[6] 빠른 메뉴 4칸 순서', t.map(x => x.t));
    ok(/아직 없음/.test(t[0].t) && /예약 없음/.test(t[1].t) && /예시값/.test(t[2].t) && /110/.test(t[3].t), '[6] 빈 상태 문구 · 환율 예시값 표시 · 일본 경찰 110', t.map(x => x.t));
    ok(t.every(x => x.h >= 44), '[6] 4칸 모두 44px 이상');
    for (const [i, hash, an] of [[0, '#safe', 'mkCard'], [1, '#wallet', ''], [2, '#fx', ''], [3, '#safe', 'sosCard']]) {
      await p.click('.nav-btn[data-tab="home"]'); await W(200);
      await p.click('#homeQuick .hq-tile >> nth=' + i); await W(900);
      const r = await p.evaluate(an => ({ hash: location.hash, top: an ? Math.round(document.getElementById(an).getBoundingClientRect().top) : 0, vh: innerHeight }), an);
      r.vis = r.top >= -2 && r.top < r.vh - 69;
      ok(r.hash === hash && r.vis, '[6] ' + (i + 1) + '번째 칸 → ' + hash + (an ? '#' + an : ''), r);
    }
    await ctx.close();
    const seed = {
      'pjtc.v01.wallet': JSON.stringify([{ id: 'hqtest0001', type: 'stay', title: '<img src=x onerror=alert(1)>호텔', sd: '2026-12-28', st: '15:00', ed: '2026-12-30', et: '11:00', price: 0, cur: 'KRW', att: [] }]),
      'pjtc.v01.v20': JSON.stringify({ mk: { country: 'JP', meds: [{ id: 'hqmed00001', name: '타이레놀' }] } })
    };
    const { ctx: c2, p: p2 } = await fresh('#home', 390, seed);
    t = await p2.$$eval('#homeQuick .hq-tile', a => a.map(x => x.innerText));
    ok(/1개/.test(t[0]) && /타이레놀/.test(t[0]), '[6] 확인한 약 1개 · 이름', t[0]);
    ok(/onerror/.test(t[1]) && /12\/28/.test(t[1]) && (await p2.$$('#homeQuick img')).length === 0, '[6] 다음 예약 제목·날짜(글자 그대로 이스케이프)', t[1]);
    await c2.close();
  }

  /* [7] 입력 유지 · 전체 탭 선택 표시 */
  {
    const { ctx, p } = await fresh('#safe');
    await p.fill('#mkName', '판콜'); await W(100);
    await p.click('.nav-btn[data-tab="fx"]'); await W(200);
    await p.click('.nav-btn[data-tab="safe"]'); await W(200);
    ok(await p.inputValue('#mkName') === '판콜', '[7] 탭을 옮겨도 쓰던 약 이름 유지');
    for (const g of ['tools', 'talk', 'flight']) {
      await p.evaluate(g => { location.hash = '#' + g; }, g); await W(250);
      const cur = await p.$$eval('.nav-btn[aria-current="page"]', a => a.map(x => x.dataset.tab));
      ok(cur.length === 1 && cur[0] === 'more', '[7] #' + g + ' 화면에서는 「전체」 탭 선택', cur);
    }
    await ctx.close();
  }

  /* [8] 약국 모드 · 1280px */
  {
    const { ctx, p } = await fresh('#rx=JP');
    ok(await p.evaluate(() => { const h = document.getElementById('homeQuick'); return !h || h.offsetParent === null; }), '[8] 약국 모드에선 빠른 메뉴 안 보임');
    await ctx.close();
    const { ctx: c2, p: p2 } = await fresh('#home', 1280);
    const d = await p2.evaluate(() => { const n = document.getElementById('bnav'), r = n.getBoundingClientRect(); return { pos: getComputedStyle(n).position, top: r.top, n: n.querySelectorAll('.nav-btn').length, ov: document.documentElement.scrollWidth - innerWidth }; });
    ok(d.pos === 'sticky' && d.top < 300 && d.n === 5 && d.ov <= 0, '[8] 1280px: 위쪽 5탭 · 넘침 0', d);
    await p2.click('#hdMenu'); await W(200);
    const am = await p2.evaluate(() => { const r = document.getElementById('allMenu').getBoundingClientRect(); return { w: r.width, l: r.left }; });
    ok(am.w <= 720 && am.l > 100, '[8] 1280px: 전체 메뉴는 가운데 좁은 시트', am);
    await c2.close();
  }

  /* [9] 바깥 브라우저로 열기 */
  {
    const { ctx, p } = await fresh('#day');
    const plink = await p.evaluate(() => PJTC.makePLink());
    const r = await p.evaluate(u => {
      const K = 'Mozilla/5.0 (Linux; Android 15; SM-F966N) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK 10.8.0';
      const A = 'Mozilla/5.0 (Linux; Android 15; SM-F966N) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 NAVER(inapp; search; 2000; 12.0.0)';
      const I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOSTORY';
      const base = u.split('#')[0];
      return { k: PJTC.externalTarget(K, u), kRx: PJTC.externalTarget(K, base + '#rx=JP'), a: PJTC.externalTarget(A, u), aTab: PJTC.externalTarget(A, base + '#safe'), i: PJTC.externalTarget(I, u), u };
    }, plink);
    const dec = r.k.url.replace('kakaotalk://web/openExternal?url=', '');
    ok(r.k.kind === 'go' && decodeURIComponent(dec) === r.u, '[9] 카톡: 동행 P카드 주소 전체(# 포함)를 넘김', r.k.url.slice(0, 120));
    ok(decodeURIComponent(r.kRx.url.split('url=')[1]).endsWith('#rx=JP'), '[9] 카톡: 약국 모드 #rx=JP도 그대로', r.kRx.url);
    ok(r.a.kind === 'copy' && r.a.url === r.u && r.a.app === '크롬', '[9] 안드로이드 다른 앱: 담긴 내용이 있으면 주소 전체 복사(intent는 # 뒤를 못 실음)', r.a);
    ok(r.aTab.kind === 'go' && /^intent:\/\//.test(r.aTab.url) && !/#safe/.test(r.aTab.url), '[9] 안드로이드 다른 앱: 일반 탭 주소는 전처럼 크롬으로 바로', r.aTab.url);
    ok(r.i.kind === 'copy' && r.i.url === r.u && r.i.app === '사파리', '[9] 아이폰: 주소 전체 복사', r.i);
    ok(!/[?&](p|go)=/.test(r.k.url.split('url=')[1] ? decodeURIComponent(r.k.url.split('url=')[1]).split('#')[0] : ''), '[9] 내용을 쿼리(?)로 옮기지 않음 — # 뒤는 서버로 가지 않는 자리');
    /* 카톡 안에서 동행 링크를 열면 P카드가 보인다(빈 일정이어도) */
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 15; SM-F966N) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 KAKAOTALK 10.8.0' });
    const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
    await q.goto(plink); await W(700);
    const pv = await q.evaluate(() => ({ p: document.body.classList.contains('p-only') && !document.getElementById('pView').hidden, bar: !document.getElementById('inAppBar').hidden, hq: document.getElementById('homeQuick').offsetParent === null }));
    ok(pv.p && pv.bar && pv.hq, '[9] 카톡 안: 빈 일정 동행 링크도 P카드 · 바깥 열기 안내 · 빠른 메뉴 숨김', pv);
    await c2.close(); await ctx.close();
  }

  ok(errs.length === 0, '[8] 페이지 오류 0', errs);
  console.log('\n결과 ' + pass + ' PASS / ' + fail + ' FAIL');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
