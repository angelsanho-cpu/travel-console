/* v3.5.7 "미확인 탈출구 · 복합제 실제 성분 · QR 집중 모드 · 카드 아래 공유" 회귀 테스트
   [1] 판콜 제품별 실제 허가 성분 분해 · [2] 미확인 탈출구 3단계 · [3] QR(#rx·?mode=rx) 집중 모드
   [4] 판정 카드 바로 아래 공유 · [5] 버전 일관성 · [6] 대비·터치 크기 · [7] 오류·외부 요청 0 */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

async function fresh(b, hash, theme) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme || 'light' });
  await ctx.addInitScript(t => { try { localStorage.setItem('pjtc.v01.state', JSON.stringify({ theme: t })); } catch (e) { } }, theme || 'light');
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  /* v3.5.8: 후기 벽이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청) — 그 밖의 외부 요청 0을 본다 */
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) reqs.push(u); });
  await p.goto(URL + (hash || '')); await W(700);
  return { ctx, p, errs, reqs };
}
/* 복사 버튼: 클립보드를 가로채 실제로 넘어간 문자열을 본다. 막히면 폴백 시트/토스트로 확인 */
async function copyVia(p, sel) {
  const stubbed = await p.evaluate(() => {
    try {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__copied = (window.__copied || []).concat([t]); return Promise.resolve(); } } });
      window.__copied = [];
      return true;
    } catch (e) { return false; }
  });
  await p.click(sel); await W(400);
  return await p.evaluate(() => ({
    copied: (window.__copied || []).slice(),
    sheet: document.getElementById('sheet') && !document.getElementById('sheet').hidden ? (document.getElementById('sheetBody') || {}).textContent || '' : '',
    toast: (document.getElementById('toastHost') || {}).textContent || ''
  })).then(r => ({ stubbed, ...r }));
}
const grabbed = r => (r.copied && r.copied.length ? r.copied[r.copied.length - 1] : r.sheet || '');
/* 카드마다 ‘삭제’를 눌러 비운다(누를 때마다 다시 그려지므로 첫 번째만 반복) */
async function clearMeds(p) {
  for (let i = 0; i < 25; i++) {
    const n = await p.evaluate(() => { const b = document.querySelector('#mkList [data-mkdel]'); if (!b) return 0; b.click(); return 1; });
    if (!n) return;
    await W(120);
  }
}

(async () => {
  const b = await chromium.launch();

  /* ── [1] 복합제 실제 성분 분해 ───────────────────────────────── */
  {
    const { ctx, p, errs, reqs } = await fresh(b);
    const mix = await p.evaluate(() => ({
      fam: PJTC.mixOf('판콜'), a: PJTC.mixOf('판콜에이'), s: PJTC.mixOf('판콜에스'),
      h: PJTC.mixOf('판콜에이치'), i: PJTC.mixOf('판콜아이콜드'), none: PJTC.mixOf('아세트아미노펜'),
      hAlias: PJTC.mixOf('판콜에이치 건조시럽'), aAlias: PJTC.mixOf('판콜에이 내복액')
    }));
    ok(mix.fam && mix.fam.amb === '판콜' && mix.fam.list.length === 4, '[1] ‘판콜’ → 제품 4종(성분 추측 없이 선택)', mix.fam);
    ok(mix.a && mix.a.name === '판콜에이내복액' && mix.a.keys.join() === 'acet,gua,pent,pe,cpm,caf', '[1] 판콜에이 = 아세트아미노펜·구아이페네신·펜톡시베린·페닐레프린·클로르페니라민·카페인', mix.a);
    ok(mix.a && /아세트아미노펜 300mg/.test(mix.a.mix.join(' ')) && /페닐레프린염산염 10mg/.test(mix.a.mix.join(' ')) && !/메틸에페드린/.test(mix.a.mix.join(' ')), '[1] 판콜에이에 DL-메틸에페드린 없음(식약처 허가 성분 그대로)', mix.a.mix);
    ok(mix.s && mix.s.name === '판콜에스내복액' && mix.s.keys.indexOf('meph') >= 0 && /DL-메틸에페드린염산염 17\.5mg/.test(mix.s.mix.join(' ')), '[1] 판콜에스 = DL-메틸에페드린 17.5mg(제품마다 성분이 다름)', mix.s);
    ok(mix.s && !/슈도에페드린/.test(mix.s.mix.join(' ')), '[1] 판콜에스에 슈도에페드린 없음', mix.s.mix);
    ok(mix.h && mix.h.keys.indexOf('pse') >= 0 && /슈도에페드린염산염 20mg/.test(mix.h.mix.join(' ')), '[1] 판콜에이치 = 슈도에페드린 20mg', mix.h);
    ok(mix.i && mix.i.name === '판콜아이콜드시럽' && mix.i.keys.join() === 'acet,meph,gua,dph' && /9\.375mg/.test(mix.i.mix.join(' ')), '[1] 판콜아이콜드 = 메틸에페드린·디펜히드라민 9.375mg', mix.i);
    ok(mix.hAlias && mix.hAlias.name === '판콜에이치건조시럽' && mix.aAlias && mix.aAlias.name === '판콜에이내복액', '[1] 긴 제품명이 이긴다(판콜에이치 ≠ 판콜에이)', { hAlias: mix.hAlias && mix.hAlias.name, aAlias: mix.aAlias && mix.aAlias.name });
    ok(mix.none === null, '[1] 성분명 입력은 제품 사전을 타지 않음', mix.none);

    /* 나라별: 성분마다 규제가 다르게 나와야 한다 */
    const lv = await p.evaluate(() => ({
      aJP: PJTC.mkJudge('판콜에이', 'JP'), sJP: PJTC.mkJudge('판콜에스', 'JP'),
      hJP: PJTC.mkJudge('판콜에이치', 'JP'), aKR: PJTC.mkJudge('판콜에이', 'KR'),
      hAU: PJTC.mkJudge('판콜에이치', 'AU'), sJPtxt: PJTC.mkJudge('판콜에스', 'JP').lines.join(' '),
      famJP: PJTC.mkJudge('판콜', 'JP')
    }));
    ok(lv.hJP.lv === 'warn' && /슈도에페드린/.test(lv.hJP.lines.join(' ')), '[1] 일본 + 판콜에이치 → 🟡 슈도에페드린 함량 확인(v3.6.2)', lv.hJP.lv);
    ok(lv.sJP.lv === 'warn' && /각성제 원료/.test(lv.sJPtxt) && /10%/.test(lv.sJPtxt) && /ncd\.mhlw\.go\.jp/.test(lv.sJPtxt), '[1] 일본 + 판콜에스 → 🟡 메틸에페드린 10% 기준 + 공식 안내 링크', lv.sJP.lv);
    ok(lv.aJP.lv === 'ok' && !/슈도에페드린/.test(lv.aJP.lines.join(' ')), '[1] 일본 + 판콜에이 → 🟢(금지 성분 없음)', lv.aJP.lv);
    ok(lv.aKR.lv === 'ok' && /총 6병/.test(lv.aKR.lines.join(' ')), '[1] 귀국 + 판콜에이 → 🟢 6병 규칙', lv.aKR.lv);
    ok(lv.hAU.lv === 'warn', '[1] 호주 + 판콜에이치 → 🟡(슈도에페드린 신고)', lv.hAU.lv);
    ok(lv.famJP.tag === '제품 선택 필요' && lv.famJP.mixPick.length === 4 && /제품마다 성분이 다릅니다/.test(lv.famJP.lines.join(' ')), '[1] 일본 + 판콜 → 제품 선택 필요(범주 하나로 뭉뚱그리지 않음)', lv.famJP.tag);
    const mephUS = await p.evaluate(() => PJTC.mkJudge('DL-메틸에페드린', 'US'));
    ok(mephUS.un === 'full' && /미확인/.test(mephUS.lines.join(' ')), '[1] 확인 안 된 나라(미국)의 메틸에페드린은 미확인으로 남김', mephUS.un);

    /* 화면: 제품 칩 → 그 제품 성분으로 확정 */
    await p.evaluate(() => { location.hash = '#safe'; }); await W(350);
    await p.fill('#mkName', '판콜'); await p.click('#mkAdd'); await W(300);
    const chips = await p.evaluate(() => [...document.querySelectorAll('#mkList [data-mkmix]')].map(x => x.textContent));
    ok(chips.length === 4, '[1] 카드에 제품 고르기 칩 4개', chips);
    const itemTxt = await p.evaluate(() => document.querySelector('#mkList .mk-item').textContent.replace(/\s+/g, ' ').trim());
    ok(/판콜에이내복액 = 아세트아미노펜 300mg/.test(itemTxt) && /\[허가 성분\]/.test(itemTxt), '[1] 카드에 제품별 실제 성분 + [허가 성분] 근거', itemTxt.slice(0, 160));
    const seq = await p.evaluate(() => { const a = document.querySelector('#mkList a[href*="itemSeq="]'); return a ? a.getAttribute('href') : ''; });
    ok(/nedrug\.mfds\.go\.kr/.test(seq || '') && /itemSeq=196800036/.test(seq || ''), '[1] 근거 링크 = 식약처 의약품안전나라 품목 상세', seq);
    await p.click('#mkList [data-mkmix="판콜에스내복액"]'); await W(350);
    const after = await p.evaluate(() => {
      const it = document.querySelector('#mkList .mk-item');
      return { name: it.querySelector('.mk-top b').textContent, txt: it.textContent.replace(/\s+/g, ' '), pressed: [...it.querySelectorAll('[data-mkkey][aria-pressed="true"]')].map(x => x.dataset.mkkey) };
    });
    ok(after.name === '판콜에스내복액' && after.pressed.indexOf('meph') >= 0 && /DL-메틸에페드린염산염 17\.5mg/.test(after.txt), '[1] 제품 칩을 누르면 그 제품 성분으로 다시 판정', after);
    const saved = await p.evaluate(() => { location.hash = '#home'; return new Promise(r => setTimeout(() => { location.hash = '#safe'; setTimeout(() => r(document.querySelector('#mkList .mk-item .mk-top b').textContent), 400); }, 300)); });
    ok(saved === '판콜에스내복액', '[1] 고른 제품이 화면 이동 뒤에도 유지', saved);
    const live = await p.evaluate(() => { const i = document.getElementById('mkName'); i.value = '판콜'; i.dispatchEvent(new Event('input', { bubbles: true })); return new Promise(r => setTimeout(() => r(document.getElementById('mkLive').textContent.replace(/\s+/g, ' ')), 250)); });
    ok(/판콜 제품 4종/.test(live) && !/바로 판정 가능/.test(live), '[1] 미리보기도 제품 선택을 먼저 안내', live);
    ok(errs.length === 0, '[1] 페이지 오류 0', errs);
    ok(reqs.length === 0, '[1] 외부 요청 0', reqs);
    await ctx.close();
  }

  /* ── [2] 미확인·매칭 없음 탈출구 ──────────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    await W(200);
    /* 태국 + 슈도에페드린 = 실제 미확인 사례 */
    await p.selectOption('#mkCountry', 'TH'); await W(200);
    await p.fill('#mkName', '슈도에페드린'); await p.click('#mkAdd'); await W(350);
    const esc = await p.evaluate(() => {
      const it = document.querySelector('#mkList .mk-item');
      const e = it.querySelector('.mk-esc');
      if (!e) return null;
      return {
        txt: e.textContent.replace(/\s+/g, ' '),
        btns: [...e.querySelectorAll('button')].map(x => ({ t: x.textContent.trim(), esc: x.dataset.mkesc || '', go: x.dataset.go || '', anchor: x.dataset.anchor || '', h: x.getBoundingClientRect().height })),
        links: [...e.querySelectorAll('a')].map(a => ({ t: a.textContent.trim(), h: a.getAttribute('href'), rel: a.getAttribute('rel'), tb: a.getAttribute('target'), hh: a.getBoundingClientRect().height })),
        steps: [...e.querySelectorAll('.mk-esc-step > b')].map(x => x.textContent)
      };
    });
    ok(!!esc, '[2] 미확인 카드 안에 탈출구가 붙는다');
    ok(esc && esc.steps.length === 3 && /①/.test(esc.steps[0]) && /②/.test(esc.steps[1]) && /③/.test(esc.steps[2]), '[2] ①복사 ②공식 확인처 ③서류 준비 3단계', esc && esc.steps);
    ok(esc && esc.btns.some(x => x.esc === 'en' && /영문 성분명/.test(x.t)), '[2] ① 영문 성분명 원클릭 복사', esc && esc.btns);
    ok(esc && esc.btns.some(x => x.esc === 'ask' && /문의 문구/.test(x.t)), '[2] ① 세관 문의 문구 복사', esc && esc.btns);
    ok(esc && esc.btns.some(x => x.go === 'safe' && x.anchor === 'letterCard'), '[2] ③ 영문 확인서 초안으로 바로 이동', esc && esc.btns);
    ok(esc && esc.btns.some(x => x.esc === 'doc'), '[2] ③ 약국·병원 요청 문구 복사', esc && esc.btns);
    ok(esc && esc.btns.every(x => x.h >= 44), '[2] 탈출구 버튼 높이 44px 이상', esc && esc.btns.map(x => x.h));
    ok(esc && esc.links.length >= 3 && esc.links.every(x => x.tb === '_blank' && /noopener/.test(x.rel || '')), '[2] 공식 링크 3개 이상 · 새 창 + noopener', esc && esc.links.map(x => x.t));
    ok(esc && esc.links.some(x => /fda\.moph\.go\.th/.test(x.h)), '[2] 목적지(태국) 세관·FDA 공식 링크', esc && esc.links.map(x => x.h));
    ok(esc && esc.links.some(x => /0404\.go\.kr/.test(x.h)) && esc.links.some(x => /nedrug\.mfds\.go\.kr/.test(x.h)), '[2] 외교부 재외공관 · 식약처 확인처', esc && esc.links.map(x => x.h));
    ok(esc && esc.links.every(x => x.hh >= 44), '[2] 공식 링크 터치 높이 44px 이상', esc && esc.links.map(x => x.hh));

    /* 복사 내용: 영문 성분명 / 문의 문구 */
    const data = await p.evaluate(() => PJTC.medEsc('슈도에페드린', 'TH'));
    ok(/Pseudoephedrine/.test(data.en), '[2] 영문 성분명 = Pseudoephedrine', data.en);
    ok(/Thailand/.test(data.ask) && /personal use/i.test(data.ask) && /documents or permission/.test(data.ask), '[2] 세관 문의 문구에 목적지·개인 사용·필요 서류', data.ask);
    const c1 = await copyVia(p, '#mkList .mk-esc [data-mkesc="en"]');
    ok(/Pseudoephedrine/.test(grabbed(c1)), '[2] [영문 성분명 복사]를 누르면 클립보드/폴백에 같은 문구', { stubbed: c1.stubbed, got: grabbed(c1).slice(0, 60), toast: c1.toast });
    if (!(await p.evaluate(() => document.getElementById('sheet').hidden))) { await p.keyboard.press('Escape'); await W(200); }
    const c2 = await copyVia(p, '#mkList .mk-esc [data-mkesc="ask"]');
    ok(/Thailand/.test(grabbed(c2)), '[2] [세관 문의 문구 복사] 동작', grabbed(c2).slice(0, 60));
    if (!(await p.evaluate(() => document.getElementById('sheet').hidden))) { await p.keyboard.press('Escape'); await W(200); }

    /* 매칭 없는 약 */
    await p.fill('#mkName', '부스코판'); await p.click('#mkAdd'); await W(350);
    const nomatch = await p.evaluate(() => {
      const it = [...document.querySelectorAll('#mkList .mk-item')].pop();
      const e = it.querySelector('.mk-esc');
      return e ? { btns: [...e.querySelectorAll('button')].map(x => x.dataset.mkesc || x.dataset.go || ''), txt: e.textContent.replace(/\s+/g, ' ') } : null;
    });
    ok(nomatch && /알아보지 못했습니다/.test(await p.evaluate(() => [...document.querySelectorAll('#mkList .mk-item')].pop().textContent)), '[2] 못 알아본 약도 카드가 미확인으로 표시', nomatch && nomatch.txt.slice(0, 80));
    ok(nomatch && nomatch.btns.indexOf('en') < 0 && nomatch.btns.indexOf('pharm') >= 0, '[2] 영문명을 모르면 ‘약국에 물어볼 문구’로 대신', nomatch && nomatch.btns);
    const ph = await p.evaluate(() => PJTC.medEsc('부스코판', 'JP').pharm);
    ok(/부스코판/.test(ph) && /영문 성분명/.test(ph), '[2] 약국 요청 문구에 약 이름이 들어간다', ph);
    const askJP = await p.evaluate(() => PJTC.medEsc('부스코판', 'JP').ask);
    ok(/Japan/.test(askJP), '[2] 문의 문구는 나라에 따라 바뀐다(일본)', askJP.slice(0, 70));

    /* 후보 칩·제품 선택 카드에는 탈출구를 붙이지 않는다(할 일이 이미 명확) */
    await clearMeds(p);
    await p.fill('#mkName', '지사제'); await p.click('#mkAdd'); await W(300);
    const catEsc = await p.evaluate(() => ({ esc: document.querySelectorAll('#mkList .mk-esc').length, cand: document.querySelectorAll('#mkList [data-mkkey].chip-cand').length }));
    ok(catEsc.esc === 0 && catEsc.cand >= 3, '[2] 후보 성분이 있는 카드에는 탈출구 대신 후보 칩', catEsc);
    await p.fill('#mkName', '판콜'); await p.click('#mkAdd'); await W(300);
    const mixEsc = await p.evaluate(() => ({ esc: document.querySelectorAll('#mkList .mk-esc').length, pick: document.querySelectorAll('#mkList [data-mkmix]').length }));
    ok(mixEsc.esc === 0 && mixEsc.pick === 4, '[2] 제품 선택 카드에는 탈출구 대신 제품 칩', mixEsc);
    ok(errs.length === 0, '[2] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [3] QR 집중 모드 ───────────────────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#rx=TH');
    await W(300);
    const m = await p.evaluate(() => {
      const vis = sel => { const e = document.querySelector(sel); return e ? getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0 : false; };
      const bar = document.getElementById('rxBar');
      const r = bar.getBoundingClientRect();
      return {
        rx: document.body.classList.contains('rx-mode'),
        head: vis('.app-head'), bnav: vis('#bnav'), foot: vis('.app-foot'), tabbar: vis('.tabbar-wrap'),
        bar: !bar.hidden, barTop: r.top, barH: r.height, barTxt: bar.textContent.replace(/\s+/g, ' ').trim(),
        title: document.title, sy: scrollY,
        mk: vis('#mkCard'), letter: vis('#letterCard'), sym: vis('#symCard'), kit: vis('#kitCard'),
        focus: document.activeElement && document.activeElement.id,
        exit: (function () { const e = document.getElementById('rxExit'); const b = e.getBoundingClientRect(); return { t: e.textContent.trim(), h: b.height }; })()
      };
    });
    ok(m.rx && !m.head && !m.bnav && !m.foot && !m.tabbar, '[3] QR 입구에서 앱 머리·탭·꼬리를 숨긴다', m);
    ok(m.bar && m.barTop < 120 && /해외여행 내 약 반입 판정/.test(m.barTxt), '[3] 첫 화면 맨 위에 목적이 바로 보인다', { top: m.barTop, txt: m.barTxt.slice(0, 40) });
    ok(m.title.indexOf('해외여행 내 약 반입 판정') === 0, '[3] 탭 제목도 목적부터', m.title);
    ok(m.mk && m.letter && !m.sym && !m.kit, '[3] 판정·확인서만 남는다', m);
    ok(m.sy === 0 && m.focus === 'mkName', '[3] 스크롤 0에서 약 이름 칸에 커서', { sy: m.sy, focus: m.focus });
    ok(/전체 콘솔/.test(m.exit.t) && m.exit.h >= 44, '[3] 전체 콘솔 전환 버튼(작게, 44px)', m.exit);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(350);
    const first = await p.evaluate(() => { const it = document.querySelector('#mkList .mk-item'); const r = it.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, vh: innerHeight }; });
    ok(first.top >= 0 && first.top < 640, '[3] 판정 결과가 첫 화면 안에 들어온다', first);
    await p.click('#rxExit'); await W(350);
    const x = await p.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), bnav: getComputedStyle(document.getElementById('bnav')).display, h: location.hash, search: location.search, title: document.title }));
    ok(!x.rx && x.bnav !== 'none' && x.h === '#safe' && x.search === '', '[3] 전체 콘솔 → 일반 화면·#safe(모드 쿼리 제거)', x);

    /* ?mode=rx (해시 없는 QR·공유 링크) */
    const { ctx: c2, p: p2, errs: e2 } = await fresh(b, '?mode=rx&c=TH');
    await W(300);
    const q = await p2.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), c: document.getElementById('mkCountry').value, sy: scrollY, bar: !document.getElementById('rxBar').hidden, head: getComputedStyle(document.querySelector('.app-head')).display }));
    ok(q.rx && q.c === 'TH' && q.bar && q.head === 'none' && q.sy === 0, '[3] ?mode=rx&c=TH 도 같은 집중 모드', q);
    ok(e2.length === 0, '[3] ?mode=rx 페이지 오류 0', e2);
    await c2.close();
    ok(errs.length === 0, '[3] #rx 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [4] 판정 카드 바로 아래 공유 ────────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    await p.selectOption('#mkCountry', 'JP'); await W(200);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(200);
    await p.fill('#mkName', '판콜에스'); await p.click('#mkAdd'); await W(350);
    const share = await p.evaluate(() => {
      const list = document.getElementById('mkList'), box = document.getElementById('mkShareNow');
      const prev = list.nextElementSibling;
      const btns = [...box.querySelectorAll('button')].map(b => ({ t: b.textContent.trim(), h: b.getBoundingClientRect().height }));
      return {
        hidden: box.hidden, inCard: !!box.closest('#mkCard'), rightAfter: prev === box,
        listBottom: list.getBoundingClientRect().bottom, boxTop: box.getBoundingClientRect().top,
        btns: btns, trust: document.getElementById('mkTrust').textContent.replace(/\s+/g, ' ').trim()
      };
    });
    ok(!share.hidden && share.inCard && share.rightAfter, '[4] 공유 줄이 결과 카드 바로 아래(#mkList 다음)', share);
    ok(share.boxTop - share.listBottom < 40, '[4] 카드 끝과 공유 줄 사이 간격 40px 미만(스크롤 없이 보임)', { gap: Math.round(share.boxTop - share.listBottom) });
    ok(share.btns.length === 3 && share.btns.every(x => x.h >= 44), '[4] 보내기·요약 복사·링크 복사 3버튼(44px)', share.btns);
    ok(/근거 \d+곳/.test(share.trust) && /확인 2026-12/.test(share.trust), '[4] 신뢰 줄은 사실만(근거 출처 수·확인일)', share.trust);
    const txt = await p.evaluate(() => PJTC.shareText());
    ok(/타이레놀 — 🟢/.test(txt) && /판콜에스 — /.test(txt), '[4] 요약에 약 이름과 판정 단계', txt.slice(0, 120));
    ok(/근거 · /.test(txt) && /확인 2026-12/.test(txt) && /참고용/.test(txt), '[4] 요약에 근거·기준일·참고용 안내', txt.slice(-160));
    const url = await p.evaluate(() => PJTC.shareUrl());
    ok(/#rx=JP$/.test(url) && !/타이레놀|판콜/.test(url), '[4] 링크에는 약 이름을 담지 않는다(개인정보)', url);
    ok(!/후기|리뷰|이용자\s?[0-9,]+|★|리얼/.test(txt), '[4] 가짜 후기·이용자 수 없음(요약)', txt);
    /* v3.5.8: 판정 카드 안에 '한 줄 후기 남기기' 요청이 생겼다. 그 블록을 뺀 판정 내용에 가짜 후기·이용자 수가 없는지 본다 */
    const cardTxt = await p.evaluate(() => { const c = document.getElementById('mkCard').cloneNode(true); const a = c.querySelector('#rvAsk'); if (a) a.remove(); return c.textContent; });
    ok(!/후기|리뷰|이용자\s?[0-9,]+명|★/.test(cardTxt), '[4] 가짜 후기·이용자 수 없음(카드)', plain(cardTxt).slice(0, 200));
    const c1 = await copyVia(p, '#mkShareCopy');
    ok(/타이레놀/.test(grabbed(c1)) && /#rx=JP/.test(grabbed(c1)), '[4] [판정 요약 복사] 동작', grabbed(c1).slice(0, 60));
    if (!(await p.evaluate(() => document.getElementById('sheet').hidden))) { await p.keyboard.press('Escape'); await W(200); }
    const c2 = await copyVia(p, '#mkShareLink');
    ok(/#rx=JP/.test(grabbed(c2)) && !/타이레놀/.test(grabbed(c2)), '[4] [링크 복사] 동작(약 이름 미포함)', grabbed(c2));
    if (!(await p.evaluate(() => document.getElementById('sheet').hidden))) { await p.keyboard.press('Escape'); await W(200); }
    await clearMeds(p);
    ok(await p.evaluate(() => document.getElementById('mkShareNow').hidden), '[4] 약이 없으면 공유 줄을 숨긴다');
    ok(errs.length === 0, '[4] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [5] 버전 일관성 ────────────────────────────────────────── */
  {
    const { ctx, p } = await fresh(b);
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, mm: PJTC.version, brand: document.querySelector('.brand-ver').textContent, foot: document.getElementById('footVer').textContent }));
    ok(v.app === '3.6.8' && v.mm === '3.6', '[5] APP_VER 3.6.8 · 화면 버전 3.6', v);
    ok(v.brand === 'v3.6.8' && /v3\.6\.8/.test(v.foot), '[5] 헤더·푸터 표기 v3.6.8', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.6\.8';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[5] sw.js 캐시 키 = v3.6.8', '');
    await p.evaluate(() => document.getElementById('whatsNewBtn').click()); await W(300);
    const sheetTxt = await p.evaluate(() => document.getElementById('sheetBody').textContent);
    ok(/— v3\.5\.8 —/.test(sheetTxt) && /후기 벽/.test(sheetTxt), '[5] 새 기능 시트에 v3.5.8 항목', sheetTxt.slice(0, 80));
    ok(/— v3\.5\.7 —/.test(sheetTxt) && /탈출구/.test(sheetTxt) && /판콜/.test(sheetTxt), '[5] 새 기능 시트에 v3.5.7 항목(이력 유지)', sheetTxt.slice(0, 300));
    await ctx.close();
  }

  /* ── [6] 새 요소 대비·터치 ──────────────────────────────────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, '#safe', theme);
    await p.selectOption('#mkCountry', 'TH'); await W(150);
    await p.fill('#mkName', '슈도에페드린'); await p.click('#mkAdd'); await W(350);
    const ratios = await p.evaluate(() => {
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
      const one = el => { const a = lum(parse(getComputedStyle(el).color)), bq = lum(effBg(el)); return Math.round(((Math.max(a, bq) + 0.05) / (Math.min(a, bq) + 0.05)) * 100) / 100; };
      const pick = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth);
      return {
        step: pick('.mk-esc-step > b').map(one), body: pick('.mk-esc .mk-esc-s').map(one),
        link: pick('.mk-esc-links a').map(one), trust: pick('.mk-trust').map(one),
        btns: pick('.mk-esc button, .mk-share-now button').map(e => e.getBoundingClientRect().height)
      };
    });
    ok(ratios.step.length >= 3 && ratios.step.every(x => x >= 4.5), '[6] ' + theme + ' 탈출구 단계 제목 대비 4.5:1', ratios.step);
    ok(ratios.body.length >= 1 && ratios.body.every(x => x >= 4.5), '[6] ' + theme + ' 탈출구 설명 대비 4.5:1', ratios.body);
    ok(ratios.link.length >= 3 && ratios.link.every(x => x >= 4.5), '[6] ' + theme + ' 공식 링크 대비 4.5:1', ratios.link);
    ok(ratios.trust.length >= 1 && ratios.trust.every(x => x >= 4.5), '[6] ' + theme + ' 신뢰 줄 대비 4.5:1', ratios.trust);
    ok(ratios.btns.length >= 6 && ratios.btns.every(h => h >= 44), '[6] ' + theme + ' 탈출구·공유 버튼 44px 이상', ratios.btns);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
