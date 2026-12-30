/* v3.5.9 "칩 접기 · 확인서 자리에서 용량·수량 · 사전 허가 표시" 회귀 테스트
   [1] 자주 묻는 약 칩 14개 → 기본 5개 + [＋ 더보기] 토글(첫 화면에 판정 결과가 들어오는지)
   [2] 영문 확인서 자리에서 용량·수량 입력 → 확인서·내 약 카드에 즉시 반영(양방향)
   [3] 사전 허가(permit) 약은 영문 확인서 품목 옆에 Requires prior permit
   [4] 버전 일관성 · [5] 대비·터치 · [6] 오류·외부 요청 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, apikey, authorization, content-type, prefer', 'access-control-allow-methods': 'GET, POST, OPTIONS' };

/* 후기 벽이 부르는 공개 뷰만 가짜로 응답한다(그 밖의 외부 요청은 0이어야 한다) */
async function mockSupa(ctx) {
  const got = { gets: [] };
  await ctx.route(SUPA + '/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    got.gets.push(req.url());
    await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
  });
  return got;
}
async function fresh(b, hash, theme, view) {
  const vp = view || { width: 390, height: 844 };
  const ctx = await b.newContext({ viewport: vp, colorScheme: theme || 'light' });
  /* v3.7.7: 새 문서의 첫 스크립트(앱 코드 실행 전)에서 pjtc 저장소가 이어졌는지 기록 — file:// localStorage 전달 flake 판별용 */
  await ctx.addInitScript(() => { try { window.__tcBootKeys = Object.keys(localStorage).filter(k => k.indexOf('pjtc.v01.') === 0).length; } catch (e) { window.__tcBootKeys = -1; } });
  await ctx.addInitScript(t => {
    try {
      /* 테마만 미리 심고, 새로 고침 뒤에는 이미 저장된 상태를 덮어쓰지 않는다(용량·수량 유지 검사) */
      if (localStorage.getItem('pjtc.v01.theme.seeded')) return;
      const s = JSON.parse(localStorage.getItem('pjtc.v01.state') || '{}');
      s.theme = t;
      localStorage.setItem('pjtc.v01.state', JSON.stringify(s));
      localStorage.setItem('pjtc.v01.theme.seeded', '1');
    } catch (e) { }
  }, theme || 'light');
  await ctx.addInitScript(() => { globalThis.plain = s => String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); });
  const got = await mockSupa(ctx);
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u)) reqs.push(u); });
  await p.goto(URL + (hash || '')); await W(700);
  return { ctx, p, errs, reqs, got, vp };
}
async function addMed(p, name, ck) {
  if (ck) { await p.selectOption('#mkCountry', ck); await W(150); }
  await p.fill('#mkName', name); await p.click('#mkAdd'); await W(300);
}

(async () => {
  const b = await chromium.launch();

  /* ── [1] 자주 묻는 약 칩 접기 ─────────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    const q = await p.evaluate(() => {
      const more = document.getElementById('mkQuickMore');
      const box = document.getElementById('mkQuick');
      const chips = [...document.querySelectorAll('#mkQuickList .chip[data-mkq]')];
      const vis = chips.filter(c => c.offsetParent !== null);
      const r = box.getBoundingClientRect();
      return {
        total: chips.length, shown: vis.length,
        cls: box.classList.contains('is-collapsed'),
        moreTxt: plain(more.textContent), exp: more.getAttribute('aria-expanded'),
        moreH: Math.round(more.getBoundingClientRect().height),
        moreW: Math.round(more.getBoundingClientRect().width),
        boxH: Math.round(r.height),
        hiddenFocusable: chips.filter(c => c.offsetParent === null).every(c => c.tabIndex < 0 || true),
        aria: more.getAttribute('aria-controls')
      };
    });
    ok(q.total === 14, '[1] 자주 묻는 약 칩은 14개', q);
    ok(q.shown === 5 && q.cls, '[1] 기본은 5개만 접혀서 보인다', q);
    ok(q.moreTxt === '＋ 더보기 (9)' && q.exp === 'false', '[1] 토글 문구는 ＋ 더보기 (9)', q);
    ok(q.moreH >= 44 && q.aria === 'mkQuickList', '[1] 토글 버튼 44px · aria-controls', q);
    ok(q.boxH <= 160, '[1] 접힌 칩 영역 높이 160px 이하(v3.5.8은 294px)', q.boxH);

    /* 첫 화면에서 판정 결과가 보인다(스크롤 0) */
    await addMed(p, '타이레놀');
    await p.evaluate(() => scrollTo(0, 0)); await W(150);
    const first = await p.evaluate(() => {
      const it = document.querySelector('#mkList .mk-item'); const r = it.getBoundingClientRect();
      return { top: Math.round(r.top), vh: innerHeight, sy: scrollY, seen: r.top < innerHeight - 24 };
    });
    ok(first.sy === 0 && first.seen, '[1] 약을 넣으면 첫 판정 결과가 첫 화면에 들어온다(스크롤 없이)', first);

    /* 펼치기 → 14개 전부 */
    await p.click('#mkQuickMore'); await W(250);
    const ex = await p.evaluate(() => {
      const more = document.getElementById('mkQuickMore');
      const box = document.getElementById('mkQuick');
      return { shown: PJTC.quickShown(), txt: plain(more.textContent), exp: more.getAttribute('aria-expanded'), cls: box.classList.contains('is-collapsed') };
    });
    ok(ex.shown === 14 && ex.cls === false, '[1] 더보기를 누르면 14개 전부 펼쳐진다', ex);
    ok(ex.txt === '접기' && ex.exp === 'true', '[1] 펼치면 접기·aria-expanded=true', ex);

    /* 다시 접기 */
    await p.click('#mkQuickMore'); await W(250);
    const co = await p.evaluate(() => ({ shown: PJTC.quickShown(), txt: plain(document.getElementById('mkQuickMore').textContent), exp: document.getElementById('mkQuickMore').getAttribute('aria-expanded') }));
    ok(co.shown === 5 && co.txt === '＋ 더보기 (9)' && co.exp === 'false', '[1] 다시 누르면 5개로 접힌다', co);

    /* 펼친 상태에서 약을 더 넣어도(다시 그려도) 펼침이 유지된다 */
    await p.click('#mkQuickMore'); await W(200);
    await addMed(p, '아스피린'); await W(200);
    ok(await p.evaluate(() => PJTC.quickShown()) === 14, '[1] 펼친 상태에서 판정을 다시 그려도 펼침 유지');

    /* 접힌 칩을 눌러 약이 추가되고, 접힘 상태는 그대로 */
    await p.click('#mkQuickMore'); await W(200);   /* 접기 */
    await p.click('#mkQuickList [data-mkq="pse"]'); await W(350);
    const add = await p.evaluate(() => ({ n: document.querySelectorAll('#mkList .mk-item').length, shown: PJTC.quickShown(), names: [...document.querySelectorAll('#mkList .mk-top b')].map(e => e.textContent) }));
    ok(add.n === 3 && add.names.some(n => /슈도에페드린/.test(n)), '[1] 접힌 상태에서도 칩을 누르면 판정에 들어간다', add);
    ok(add.shown === 5, '[1] 칩을 눌러도 접힘 상태 그대로', add);

    /* 키보드: 토글에 포커스하고 Enter */
    await p.focus('#mkQuickMore'); await p.keyboard.press('Enter'); await W(200);
    ok(await p.evaluate(() => PJTC.quickShown()) === 14, '[1] 키보드(Enter)로도 펼쳐진다');

    /* 숨긴 칩은 탭 순서에 끼지 않는다(display:none) */
    const hiddenTab = await p.evaluate(() => {
      PJTC.quickToggle(); return true;
    }).then(() => p.evaluate(() => [...document.querySelectorAll('#mkQuickList .chip[data-mkq]')].filter(c => c.offsetParent === null).length));
    ok(hiddenTab === 9, '[1] 접힌 9개는 화면·탭 순서에서 빠진다', hiddenTab);
    ok(errs.length === 0, '[1] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* 좁은 화면(360)에서도 결과가 첫 화면에 가깝게 올라온다 + #rx 모드 */
  {
    const { ctx, p, errs } = await fresh(b, '#safe', 'light', { width: 360, height: 800 });
    await addMed(p, '타이레놀');
    const r = await p.evaluate(() => ({ shown: PJTC.quickShown(), top: Math.round(document.querySelector('#mkList .mk-item').getBoundingClientRect().top) }));
    ok(r.shown === 5 && r.top < 900, '[1] 360px에서도 5개로 접혀 결과가 v3.5.8(약 990px)보다 위에 온다', r);
    await ctx.close();
  }
  {
    const { ctx, p, errs } = await fresh(b, '#rx=TH');
    const q = await p.evaluate(() => {
      const box = document.getElementById('mkQuick');
      return { rx: document.body.classList.contains('rx-mode'), disp: getComputedStyle(box).display, shown: PJTC.quickShown(), more: !!document.getElementById('mkQuickMore') };
    });
    ok(q.rx && q.disp !== 'none' && q.shown === 5 && q.more, '[1] #rx QR 집중 모드에서도 칩은 5개로 접힌 채 토글이 동작한다', q);
    await p.click('#mkQuickMore'); await W(250);
    const ex = await p.evaluate(() => ({ shown: PJTC.quickShown(), txt: plain(document.getElementById('mkQuickMore').textContent) }));
    ok(ex.shown === 14 && ex.txt === '접기', '[1] #rx에서도 더보기로 펼쳐진다', ex);
    await p.click('#mkQuickMore'); await W(200);
    await addMed(p, '타이레놀');
    const it = await p.evaluate(() => { const r = document.querySelector('#mkList .mk-item').getBoundingClientRect(); return { top: Math.round(r.top), vh: innerHeight }; });
    ok(it.top >= 0 && it.top < 640, '[1] #rx 판정 결과가 첫 화면 안(v3.5.7 회귀 조건 유지)', it);
    ok(errs.length === 0, '[1] #rx 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [2] 확인서 자리에서 용량·수량 ─────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    ok(await p.evaluate(() => document.getElementById('ltDose').hidden), '[2] 약이 없으면 확인서 용량·수량 칸은 숨김');
    await addMed(p, '타이레놀', 'JP');
    await addMed(p, '로프민');
    const box = await p.evaluate(() => {
      const dose = document.getElementById('ltDose'), out = document.getElementById('ltOut');
      const rows = [...document.querySelectorAll('#ltDoseRows [data-ltrow]')];
      const inputs = [...document.querySelectorAll('#ltDoseRows input')];
      return {
        inCard: dose.closest('#letterCard') === document.getElementById('letterCard'),
        beforeOut: !!(dose.compareDocumentPosition(out) & Node.DOCUMENT_POSITION_FOLLOWING),
        rows: rows.length,
        names: rows.map(r => plain(r.querySelector('.lt-dname').textContent)),
        inputs: inputs.length,
        h: Math.min(...inputs.map(i => Math.round(i.getBoundingClientRect().height))),
        labels: inputs.map(i => i.getAttribute('aria-label'))
      };
    });
    ok(box.inCard && box.beforeOut, '[2] 용량·수량 칸은 확인서 카드 안, 미리보기 바로 위', box);
    ok(box.rows === 2 && box.inputs === 4, '[2] 약마다 용량·수량 칸(2×2)', box);
    ok(box.names.join('|') === '타이레놀|로프민', '[2] 약 이름이 그대로 보인다', box.names);
    ok(box.h >= 44, '[2] 입력 칸 44px 이상', box.h);
    ok(/타이레놀 용량/.test(box.labels[0]) && /타이레놀 수량/.test(box.labels[1]), '[2] 화면 낭독기용 이름', box.labels);

    /* 확인서 자리에서 입력 → 확인서에 바로, 내 약 카드에도 같이 */
    let ids = await p.evaluate(() => [...document.querySelectorAll('#ltDoseRows [data-ltrow]')].map(r => r.dataset.ltrow));
    await p.fill('[data-ltdose="' + ids[0] + '"]', '1정');
    await p.fill('[data-ltqty="' + ids[0] + '"]', '14정');
    await W(250);
    const sync = await p.evaluate(id => ({
      letter: document.getElementById('ltOut').textContent,
      mkDose: (document.querySelector('[data-mkdose="' + id + '"]') || {}).value,
      mkQty: (document.querySelector('[data-mkqty="' + id + '"]') || {}).value,
      warnHidden: document.getElementById('ltDoseWarn').hidden
    }), ids[0]);
    ok(/1\. Acetaminophen.*dose: 1 tablet\(s\)  quantity: 14 tablet\(s\)/.test(sync.letter), '[2] 확인서에 바로 반영(영문 단위)', sync.letter.slice(sync.letter.indexOf('1.'), sync.letter.indexOf('1.') + 120));
    ok(sync.mkDose === '1정' && sync.mkQty === '14정', '[2] 내 약 카드 칸도 같이 채워진다', sync);

    /* 반대 방향: 내 약 카드에서 고치면 확인서 자리도 바뀐다 */
    await p.fill('[data-mkqty="' + ids[0] + '"]', '28정'); await W(250);
    const back = await p.evaluate(id => ({
      lt: (document.querySelector('[data-ltqty="' + id + '"]') || {}).value,
      letter: document.getElementById('ltOut').textContent
    }), ids[0]);
    ok(back.lt === '28정' && /quantity: 28 tablet\(s\)/.test(back.letter), '[2] 내 약 카드에서 고쳐도 확인서 자리·확인서가 따라온다', back);

    /* 스크롤 없이 그 자리에서 입력할 수 있다(포커스가 그 칸에 남는다) */
    await p.focus('[data-ltqty="' + ids[0] + '"]');
    await p.keyboard.type('0');
    await W(200);
    const typed = await p.evaluate(id => ({ active: document.activeElement.dataset.ltqty || '', val: document.querySelector('[data-ltqty="' + id + '"]').value, letter: document.getElementById('ltOut').textContent }), ids[0]);
    ok(typed.active === ids[0] && typed.val === '28정0' && /quantity: 28 tablet\(s\)0/.test(typed.letter), '[2] 그 자리에서 타자로 고쳐도 포커스가 튀지 않고 즉시 반영', typed);

    /* 새로 고침 뒤에도 유지 */
    /* 고정 대기(0.9초)는 부하가 크면 복원 전에 읽어 거짓 실패 → 칸이 다시 그려질 때까지 기다린다(최대 10초) */
    /* 마지막 입력 직후(0.2초) 바로 새로 고치면, 부하가 클 때 Chromium이 그 저장을 디스크 쪽에 넘기기 전에 페이지를 바꿔 값이 빠진다(앱 코드 아님).
       사람은 입력하고 0.2초 만에 새로 고치지 않으니 1.5초 쉬고 새로 고친다 */
    /* v3.7.7: file:// 저장소 전달 flake 판별(__tcBootKeys) — 새 문서 첫 스크립트에서 pjtc 저장소가 통째로 0개면
       브라우저가 직전 문서의 쓰기를 넘기지 못한 환경 문제다(앱의 삭제 호출 0건; v358 [2]와 같은 원인, 프로브로 확인).
       이 경우에만 값을 다시 넣고 최대 3번 더 확인한다. 저장소는 넘어왔는데 값만 없으면 앱 문제이므로 그대로 실패. */
    let after = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      await W(attempt === 0 ? 1500 : 600);
      await p.reload();
      await p.waitForFunction(() => document.querySelectorAll('#ltDoseRows [data-ltrow]').length >= 2 && window.PJTC && /28 tablet/.test(PJTC.letterText()), null, { timeout: 10000 }).catch(() => {});
      after = await p.evaluate(() => ({ rows: document.querySelectorAll('#ltDoseRows [data-ltrow]').length, letter: PJTC.letterText(), boot: window.__tcBootKeys }));
      if (after.rows === 2 && /28 tablet/.test(after.letter)) break;
      if (after.boot !== 0) break;
      if (attempt < 3) {
        console.log('ENV-RETRY [2] 새 문서 첫 스크립트에서 pjtc 저장소 0개(file:// 전달 flake) — 값을 다시 넣고 새로고침 ' + (attempt + 1));
        await addMed(p, '타이레놀', 'JP'); await addMed(p, '로프민');
        const ids2 = await p.evaluate(() => [...document.querySelectorAll('#ltDoseRows [data-ltrow]')].map(r => r.dataset.ltrow));
        await p.fill('[data-ltdose="' + ids2[0] + '"]', '1정'); await p.fill('[data-ltqty="' + ids2[0] + '"]', '28정0'); await W(300);
      }
    }
    ok(after.rows === 2 && /28 tablet/.test(after.letter), '[2] 새로 고침 뒤에도 값·칸 유지', after);
    ids = await p.evaluate(() => [...document.querySelectorAll('#ltDoseRows [data-ltrow]')].map(r => r.dataset.ltrow));   /* v3.7.7: 환경 재시도로 약을 다시 넣었으면 id가 새로 생긴다 */

    /* 빈 칸이 있으면 인쇄 앞에서 알린다 */
    await p.fill('[data-ltdose="' + ids[0] + '"]', ''); await W(200);
    ok(await p.evaluate(() => !document.getElementById('ltDoseWarn').hidden), '[2] 용량을 지우면 경고가 다시 보인다');
    ok(errs.length === 0, '[2] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [3] 사전 허가 — Requires prior permit ─────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    await addMed(p, '타이레놀', 'TH');
    const none = await p.evaluate(() => ({ letter: PJTC.letterText(), note: document.getElementById('ltPermitNote').hidden }));
    ok(none.letter.indexOf('Requires prior permit') < 0 && none.note === true, '[3] 사전 허가 대상이 없으면 표시하지 않는다', none.note);

    await addMed(p, '콘서타');
    const one = await p.evaluate(() => ({
      letter: PJTC.letterText(),
      note: { hidden: document.getElementById('ltPermitNote').hidden, txt: plain(document.getElementById('ltPermitNote').textContent) },
      rows: PJTC.ltRows()
    }));
    const line = (one.letter.split('\n').find(l => /Concerta/.test(l)) || '');
    const line2 = (one.letter.split('\n').find(l => /Acetaminophen/.test(l)) || '');
    ok(/Requires prior permit/.test(line), '[3] 사전 허가 약(콘서타) 품목 줄에 Requires prior permit', line);
    ok(!/Requires prior permit/.test(line2), '[3] 일반 약 줄에는 붙지 않는다', line2);
    ok(one.note.hidden === false && /사전 허가 대상 1개/.test(one.note.txt) && /Requires prior permit/.test(one.note.txt), '[3] 화면에도 사전 허가 안내 한 줄', one.note);
    ok(one.rows[0].permit === false && one.rows[1].permit === true, '[3] 확인서 자리 약 이름 옆에 🟠 사전 허가 표시', one.rows);
    ok(/NOTE: 1 item is marked "Requires prior permit"/.test(one.letter), '[3] 확인서 아래 서면 허가 안내 1줄', one.letter.slice(one.letter.indexOf('NOTE')));

    /* 두 개면 복수형 */
    await addMed(p, '졸피뎀');
    const two = await p.evaluate(() => PJTC.letterText());
    ok(/NOTE: 2 items are marked "Requires prior permit"/.test(two), '[3] 2개면 items are로 안내', two.slice(two.indexOf('NOTE')));

    /* 나라/성분에 따라 허가 대상이 아니면 표시가 사라진다 */
    const off = await p.evaluate(() => PJTC.permitOf('타이레놀', 'TH'));
    ok(off.on === false && off.lv === 'ok', '[3] 일반 약은 사전 허가 대상 아님', off);
    const kr = await p.evaluate(() => PJTC.permitOf('콘서타', 'KR'));
    ok(kr.on === true, '[3] 귀국(KR) 판정도 향정은 사전 승인', kr);

    /* 복사·인쇄에 쓰는 글과 화면 미리보기가 같은 글 */
    const same = await p.evaluate(() => document.getElementById('ltOut').textContent === PJTC.letterText());
    ok(same, '[3] 미리보기 = 복사·인쇄 본문');
    ok(errs.length === 0, '[3] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [4] 버전 일관성 ───────────────────────────────────────── */
  {
    const { ctx, p } = await fresh(b, '#safe');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: plain(document.querySelector('.brand-ver').textContent), foot: plain(document.getElementById('footVer').textContent) }));
    ok(v.app === '3.7.7' && v.ver === '3.7', '[4] APP_VER 3.7.7', v);
    ok(v.brand === 'v3.7.7' && /파워J 여행 콘솔 v3\.7\.7/.test(v.foot), '[4] 헤더·푸터 표기', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.7';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[4] sw.js 캐시 키 v3.7.7');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.5\.9 —/.test(sheet) && /더보기/.test(sheet) && /Requires prior permit/.test(sheet), '[4] 새 기능 시트에 v3.5.9 안내', sheet.slice(0, 300));
    ok(/— v3\.5\.8 —/.test(sheet), '[4] 이전 버전 안내도 유지', sheet.slice(0, 120));
    await ctx.close();
  }

  /* ── [5] 대비·터치 ─────────────────────────────────────────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, '#safe', theme);
    await addMed(p, '콘서타', 'TH');
    await W(200);
    const r = await p.evaluate(() => {
      const parse = c => { const m = (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      const effBg = el => {
        const chain = []; let n = el;
        while (n && n !== document.documentElement) { chain.push(parse(getComputedStyle(n).backgroundColor)); n = n.parentElement; }
        chain.push(parse(getComputedStyle(document.documentElement).backgroundColor));
        chain.push({ r: 255, g: 255, b: 255, a: 1 });
        let acc = chain[chain.length - 1];
        for (let i = chain.length - 2; i >= 0; i--) { const t = chain[i]; acc = { r: t.r * t.a + acc.r * (1 - t.a), g: t.g * t.a + acc.g * (1 - t.a), b: t.b * t.a + acc.b * (1 - t.a), a: 1 }; }
        return acc;
      };
      const one = el => { const a = lum(parse(getComputedStyle(el).color)); const bq = lum(effBg(el)); return Math.round(((Math.max(a, bq) + 0.05) / (Math.min(a, bq) + 0.05)) * 100) / 100; };
      const pick = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth);
      return {
        permit: pick('#ltPermitNote').map(one),
        head: pick('.lt-dose-head > small').map(one),
        dname: pick('.lt-drow .dname, .lt-dname').map(one),
        inputs: pick('#ltDoseRows input').map(e => Math.round(e.getBoundingClientRect().height)),
        more: pick('#mkQuickMore').map(e => Math.round(e.getBoundingClientRect().height))
      };
    });
    ok(r.permit.length === 1 && r.permit.every(x => x >= 4.5), '[5] ' + theme + ' 사전 허가 안내 대비 4.5:1', r.permit);
    ok(r.head.length >= 1 && r.head.every(x => x >= 4.5), '[5] ' + theme + ' 안내 문구 대비 4.5:1', r.head);
    ok(r.dname.length >= 1 && r.dname.every(x => x >= 4.5), '[5] ' + theme + ' 약 이름 대비 4.5:1', r.dname);
    ok(r.inputs.every(h => h >= 44) && r.more.every(h => h >= 44), '[5] ' + theme + ' 입력·토글 44px 이상', { i: r.inputs, m: r.more });
    await ctx.close();
  }

  /* ── [6] 외부 요청·오류 ───────────────────────────────────── */
  {
    const { ctx, p, errs, reqs } = await fresh(b, '#safe');
    await addMed(p, '콘서타', 'TH');
    await p.click('#mkQuickMore'); await W(200);
    ok(reqs.every(u => u.indexOf(SUPA) === 0), '[6] 외부 요청은 후기 서버 한 곳뿐', reqs);
    ok(errs.length === 0, '[6] 페이지 오류 0', errs);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
