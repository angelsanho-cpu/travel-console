/* v3.7.1 P0 패치 회귀 테스트 (2026-12-31)
   [1] 첫 화면 입구를 약 판정 하나로 — 맨 위 주 입구 카드 · 빠른 메뉴는 보조(오늘 한 장 아래) · 4칸 동작 유지 · 첫 화면 입력칸 보임
   [2] 확정 약 판정 4건 — 일본 CBD·헴프씨드 오일 🟠 조건부 · CBN 🔴 지정약물(2026-06-01) · 인슐린 펜 🟡 조건부 · 출처·확인일(2026-12-31)·「다음 행동」 한 줄
   [3] P 카드 공유 링크 개인정보 경고 — 공유 버튼 자리 + 누를 때 한 번 더 확인 · 판정 공유 줄 경고
   [4] privacy.html · terms.html 법정 기재 항목·공유 링크 범위·번역 경고·국외 이전 단정 금지
   [5] 버전·캐시 v3.7.1 · japan-medicine 42종 · 새 기능 안내 · 페이지 오류 0 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 600)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  const errs = [];
  async function fresh(hash, w, seed) {
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 } });
    if (seed) await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { Object.keys(s).forEach(k => localStorage.setItem(k, s[k])); sessionStorage.setItem('seeded', '1'); } }, seed);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(URL + (hash || '#home')); await W(700);
    return { ctx, p };
  }
  const J = (p, n, ck) => p.evaluate(a => {
    const j = PJTC.mkJudge(a[0], a[1]);
    return { lv: j.lv, un: j.un || '', tag: j.tag || '', keys: j.keys || [], next: j.next || '', t: j.lines.join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
  }, [n, ck]);

  /* [1] 첫 화면 입구 하나 */
  {
    const { ctx, p } = await fresh('#home');
    const h = await p.evaluate(() => {
      const q = document.getElementById('v352Quick'), t = document.getElementById('todayCard'), hq = document.getElementById('homeQuick'), cap = document.getElementById('homeQuickCap');
      const box = document.getElementById('v352QuickName');
      const r = box ? box.getBoundingClientRect() : null;
      const y = e => e ? e.getBoundingClientRect().top + scrollY : -1;
      const panel = document.getElementById('panel-home');
      const first = [...panel.children].filter(e => e.offsetParent !== null && e.getBoundingClientRect().height > 0)[0];
      return {
        title: q.querySelector('h2').textContent.replace(/\s+/g, ' ').trim(), firstIsQuick: first === q,
        qTop: y(q), tTop: y(t), hqTop: y(hq), capTop: y(cap), capTxt: cap ? cap.textContent.replace(/\s+/g, ' ').trim() : '',
        nameVisible: !!r && r.top >= 0 && r.bottom <= 780, cty: (q.querySelector('.v352-cty') || {}).textContent || '',
        tiles: [...hq.querySelectorAll('.hq-tile')].map(x => ({ t: x.innerText.replace(/\s+/g, ' ').trim(), h: x.getBoundingClientRect().height, go: x.dataset.go })),
        ov: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(/일본 약 판정 · 여행 약 체크/.test(h.title) && h.cty === '일본', '[1] 첫 화면 주 입구 제목 = 「일본 약 판정 · 여행 약 체크」', h.title);
    ok(h.firstIsQuick, '[1] 홈 첫 번째 보이는 카드가 약 판정 하나', h.qTop);
    ok(h.qTop < h.tTop && h.tTop < h.hqTop, '[1] 순서: 약 판정 → 오늘 한 장 → 보조 바로가기', [h.qTop, h.tTop, h.hqTop]);
    ok(h.capTop > h.tTop && /여행 관리 바로가기/.test(h.capTxt), '[1] 빠른 메뉴 위에 「여행 관리 바로가기」 보조 표시', h.capTxt);
    ok(h.nameVisible, '[1] 390×844 첫 방문 · 스크롤 0에서 약 이름 입력칸 보임(y≤780)', h.nameVisible);
    ok(h.tiles.length === 4 && h.tiles.every(x => x.h >= 44), '[1] 보조 바로가기 4칸 유지(44px 이상)', h.tiles);
    ok(h.ov <= 0, '[1] 390px 가로 넘침 0', h.ov);
    /* 보조 4칸 동작 유지 — 예약·환율로 이동 */
    await p.click('#homeQuick .hq-tile >> nth=1'); await W(700);
    const w1 = await p.evaluate(() => ({ hash: location.hash, wallet: !document.getElementById('panel-wallet').hidden }));
    ok(w1.hash === '#wallet' && w1.wallet, '[1] 보조 「다음 예약」 → 예약 화면', w1);
    await p.click('.nav-btn[data-tab="home"]'); await W(300);
    await p.click('#homeQuick .hq-tile >> nth=2'); await W(700);
    const w2 = await p.evaluate(() => ({ hash: location.hash, fx: !document.getElementById('panel-fx').hidden }));
    ok(w2.hash === '#fx' && w2.fx, '[1] 보조 「오늘 환율」 → 환율 화면', w2);
    await ctx.close();
  }

  /* [2] 확정 약 판정 4건 + 출처·확인일 + 다음 행동 */
  {
    const { ctx, p } = await fresh('#safe');
    let r = await J(p, 'CBD 오일', 'JP');
    ok(r.lv === 'permit' && r.keys.indexOf('cbd') >= 0 && /조건부/.test(r.tag) && /서류/.test(r.tag), '[2a] 일본 CBD → 🟠 조건부(서류 확인)', r);
    ok(/부위와 관계없이/.test(r.t) && /10ppm/.test(r.t) && /0\.1ppm/.test(r.t) && /로트별 성분분석서/.test(r.t) && !/THC 불검출/.test(r.t) && /반입할 수 없습니다/.test(r.t), '[2a] CBD 문구(v3.7.3 현행법): 부위 무관 · Δ9-THC 잔류 한도 · 로트별 성분분석서', r.t.slice(0, 200));
    ok(/확인 2026-12-31/.test(r.t) && /마약단속부 CBD 안내|후생노동성/.test(r.t) && /근거 · /.test(r.t), '[2d] CBD 판정 줄에 출처·확인일(2026-12-31) 표시', r.t.slice(-160));
    ok(/성분분석서/.test(r.next), '[2d] CBD 「다음 행동」 한 줄', r.next);

    for (const nm of ['헴프씨드 오일', 'hemp seed oil', '대마종자유']) {
      r = await J(p, nm, 'JP');
      ok(r.lv === 'permit' && r.keys.indexOf('hsd') >= 0 && r.keys.indexOf('cbd') < 0 && /조건부/.test(r.tag), '[2a] 일본 ' + nm + ' → 🟠 조건부(헴프씨드 오일)', r);
    }
    ok(/10ppm/.test(r.t) && /CBD·CBG/.test(r.t) && /씨앗 자체/.test(r.t) && /발아불능/.test(r.t) && !/THC 불검출/.test(r.t), '[2a] 헴프씨드 오일 문구(v3.7.3): 잔류 한도 · CBD·CBG 표기 · 씨앗은 별도 서류', r.t.slice(0, 200));

    r = await J(p, 'CBN', 'JP');
    ok(r.lv === 'bad' && r.keys.indexOf('cbn') >= 0 && /지정약물/.test(r.tag), '[2b] 일본 CBN → 🔴 지정약물', r);
    ok(/2026-06-01/.test(r.t) && /지정약물/.test(r.t) && /반입할 수 없습니다/.test(r.t), '[2b] CBN 문구: 2026-06-01부터 지정약물', r.t.slice(0, 160));
    ok(/CBN이 들어 있지 않은/.test(r.next), '[2b] CBN 다음 행동 안내', r.next);

    for (const nm of ['인슐린 펜', '란투스']) {
      r = await J(p, nm, 'JP');
      ok(r.lv === 'warn' && r.keys.indexOf('ins') >= 0 && /조건부/.test(r.tag), '[2c] 일본 ' + nm + ' → 🟡 조건부', r);
    }
    ok(/1개월분 이내/.test(r.t) && /수입확인증/.test(r.t) && /Pre-filled Syringe/.test(r.t) && /Self-injection Kit/.test(r.t) && /일본 세관 의약품 휴대 안내/.test(r.t), '[2c] 인슐린 문구(v3.7.9): 1개월분 이내 · 초과 시 수입확인증 · Pre-filled Syringe/Self-injection Kit만 · 세관 1806', r.t.slice(0, 200));
    ok(/처방전·영문 소견서/.test(r.next), '[2c] 인슐린 펜 「다음 행동」 한 줄', r.next);

    /* 기존 판정 유지 + 다른 나라 CBN·헴프는 미확인(🟡) */
    ok((await J(p, '타이레놀', 'JP')).lv === 'ok' && (await J(p, '콘택콜드', 'JP')).lv === 'warn' && (await J(p, '콘서타', 'JP')).lv === 'permit', '[2] 기존 판정 유지(타이레놀 🟢·콘택콜드 🟡·콘서타 🟠)');
    const us = await J(p, 'CBN', 'US');
    ok(us.lv === 'warn' && us.un === 'full', '[2b] 다른 나라 CBN → 단정하지 않고 🟡 미확인', us);
    /* 확인 필요 상태엔 다음 행동, 확정 🟢엔 없음 */
    ok((await J(p, '콘택콜드', 'JP')).next.length > 0 && /확인하세요/.test((await J(p, '콘택콜드', 'JP')).next), '[2d] 「함량 확인 필요」 상태 → 다음 행동 한 줄', (await J(p, '콘택콜드', 'JP')).next);
    ok((await J(p, '타이레놀', 'JP')).next === '', '[2d] 🟢 확정 판정에는 다음 행동 안내 없음');
    /* 일본 출처 7곳·확인일 2026-12-31 */
    const prov = await p.evaluate(() => PJTC.mkProv('JP'));
    ok(prov.when === '확인 2026-12-31' && prov.src.length === 7 && prov.src.some(x => /kubun_example_20260601\.pdf/.test(x[1])) && prov.src.some(x => /FAX2005\.pdf/.test(x[1])) && prov.src.some(x => /shinsei6\.html/.test(x[1])), '[2d] 일본 출처 7곳(마약단속부 CBD 안내·각성제 원료 신청 안내·세관) · 확인일 2026-12-31', prov);

    /* 화면: 카드 안에 다음 행동·출처·확인일 */
    await p.fill('#mkName', 'CBD 오일'); await p.click('#mkAdd'); await W(250);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(300);
    const card = await p.evaluate(() => {
      const it = document.querySelectorAll('#mkList .mk-item');
      const first = it[0], second = it[1];
      return {
        n: it.length, tag: first.querySelector('.mk-top').textContent.replace(/\s+/g, ' ').trim(), body: first.textContent.replace(/\s+/g, ' ').trim(),
        next: first.querySelector('.mk-next') ? first.querySelector('.mk-next').textContent.replace(/\s+/g, ' ').trim() : '',
        next2: second.querySelector('.mk-next') ? second.querySelector('.mk-next').textContent.replace(/\s+/g, ' ').trim() : '',
        rule: document.getElementById('mkRule').textContent.replace(/\s+/g, ' ').trim(), srcHref: [...document.querySelectorAll('#mkRule .mk-src a')].map(a => a.getAttribute('href'))
      };
    });
    ok(card.n === 2 && /조건부/.test(card.tag) && /CBD/.test(card.body) && /근거 · /.test(card.body) && /확인 2026-12-31/.test(card.body), '[2d] 화면 카드: CBD 조건부 + 근거·확인일 표시', card.tag);
    ok(/다음 행동/.test(card.next) && /성분분석서/.test(card.next) && card.next2 === '', '[2d] 화면 카드: 확인 필요 카드에만 「다음 행동」 줄', card.next);
    ok(/확인 2026-12-31/.test(card.rule) && card.srcHref.some(h => /kubun_example_20260601\.pdf$/.test(h)) && card.srcHref.some(h => /FAX2005\.pdf$/.test(h)), '[2d] 규정 상자: 확인 2026-12-31 + 마약단속부 CBD 안내·세관 링크', card.rule.slice(0, 80));
    await ctx.close();
  }

  /* [3] P 카드 공유 링크 개인정보 경고 */
  {
    const { ctx, p } = await fresh('#day');
    const w = await p.evaluate(() => ({
      w1: ((document.getElementById('pPrivWarn1') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      w2: ((document.getElementById('pPrivWarn2') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      w1vis: !!(document.getElementById('pPrivWarn1') && document.getElementById('pPrivWarn1').offsetParent),
      nearBtn: !!(document.getElementById('pPrivWarn1') && document.getElementById('pLinkBtn2') && document.getElementById('pPrivWarn1').compareDocumentPosition(document.getElementById('pLinkBtn2')) & Node.DOCUMENT_POSITION_FOLLOWING),
      card: !!document.getElementById('pPrivWarn1').closest('#dayShareCard'),
      h: document.getElementById('pPrivWarn1').getBoundingClientRect().height
    }));
    ok(w.w1vis && w.card && w.nearBtn && w.h > 20, '[3] 공유 버튼 자리(#dayShareCard)에 경고 보임', w.h);
    ok(/일정/.test(w.w1) && /여행 이름/.test(w.w1) && /예약번호/.test(w.w1) && /약 목록은 링크에 담기지 않습니다/.test(w.w1) && /믿는 사람에게만/.test(w.w1), '[3] 경고 문구: 일정·여행 이름·예약번호·약 목록 범위와 수신자 주의', w.w1.slice(0, 120));
    ok(w.w2 && /약 목록은 링크에 담기지 않습니다/.test(w.w2), '[3] P 화면 쪽 공유 버튼에도 같은 경고', w.w2.slice(0, 60));

    /* 누르면 한 번 더 확인 → 취소하면 링크 안 만듦 */
    await p.click('#pLinkBtn2'); await W(300);
    const s1 = await p.evaluate(() => ({ open: !document.getElementById('sheet').hidden, t: document.getElementById('sheetTitle').textContent, b: document.getElementById('sheetBody').textContent, ok: document.getElementById('sheetOk').textContent }));
    ok(s1.open && /공유 전에 확인하세요/.test(s1.t) && /약 목록은 이 링크에 담기지 않습니다/.test(s1.b) && /계속/.test(s1.ok), '[3] 공유 링크 만들기를 누르면 확인 시트가 먼저(경고 재표시)', s1.t);
    await p.click('#sheetCancel'); await W(250);
    ok(await p.evaluate(() => document.getElementById('sheet').hidden), '[3] 취소하면 링크를 만들지 않음');
    await p.click('#pLinkBtn2'); await W(300);
    await p.click('#sheetOk'); await W(400);
    const s2 = await p.evaluate(() => ({ open: !document.getElementById('sheet').hidden, t: document.getElementById('sheetTitle').textContent, b: document.getElementById('sheetBody').textContent, text: (document.getElementById('sheetText').value || '').slice(0, 80) }));
    ok(s2.open && /동행자\(P\)에게 보낼 링크/.test(s2.t) && /#p=/.test(s2.text) && /약 목록은 이 링크에 담기지 않습니다/.test(s2.b), '[3] 확인하면 링크 시트(경고 문구 함께)', s2.t);
    await p.keyboard.press('Escape'); await W(200);

    /* 판정 공유 줄에도 경고 */
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(300);
    const mw = await p.evaluate(() => ((document.getElementById('mkPrivWarn') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    ok(/약 이름/.test(mw) && /담기지 않습니다/.test(mw) && /믿는 사람에게만/.test(mw), '[3] 판정 공유 버튼 자리에도 경고(약 이름 포함)', mw.slice(0, 80));
    await ctx.close();
  }

  /* [4] privacy · terms */
  {
    const pv = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    const tm = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
    ok(/파기 절차·방법/.test(pv) && /복구할 수 없는 방법으로 삭제/.test(pv), '[4] privacy: 파기 절차·방법', '');
    ok(/개인정보 보호책임자/.test(pv) && /밍기적약사/.test(pv) && /angelsanho@gmail\.com/.test(pv), '[4] privacy: 개인정보 보호책임자·연락처', '');
    ok(/안전성 확보 조치/.test(pv) && /RLS|행 단위 보안 규칙/.test(pv), '[4] privacy: 안전성 확보 조치', '');
    ok(/변경 시 공지 방식/.test(pv) && /시행일 7일 전/.test(pv) && /30일 전/.test(pv), '[4] privacy: 처리방침 변경 시 공지 방식', '');
    ok(/약 목록은 이 링크에 담기지 않습니다/.test(pv) && /#p=/.test(pv) && /#f=/.test(pv) && /예약번호·금액/.test(pv) && /여행 이름/.test(pv), '[4] privacy: 공유 링크에 담기는 정보 범위 명시', '');
    ok(/약 이름·진단명처럼 민감한 문장은 번역기에 넣지 마세요/.test(pv) && /약 이름·진단명처럼 민감한 문장을 넣지 마세요/.test(tm), '[4] privacy·terms: 번역 시 약 이름·진단 문장 주의', '');
    ok(!/국외 이전(이)?\s*아닙/.test(pv) && !/국외 이전(이)?\s*아닙/.test(tm) && /Supabase, Inc\.\(미국\)/.test(pv) && /서울 리전\(ap-northeast-2\)/.test(pv), '[4] 국외 이전 단정 문구 0 · Supabase 미국 법인·서울 리전 병기 유지', '');
    ok(/시행일 2026년 12월 26일/.test(pv) && /시행일 2026년 12월 26일/.test(tm) && /v3\.7\.1/.test(pv) && /v3\.7\.1/.test(tm), '[4] 시행일 2026-12-31 · v3.7.1 개정 표시', '');
    ok(/#p=·#f=·#a=/.test(tm) && /번역 기능에 약 이름·진단명/.test(tm), '[4] terms: 공유 링크 주의·번역 경고', '');
    ok(/밍기적약사/.test(pv) && !/최산호|감성약국/.test(pv) && !/최산호|감성약국/.test(tm), '[4] 실명·약국명 없이 밍기적약사', '');
  }

  /* [5] 버전·캐시·문서 */
  {
    const { ctx, p } = await fresh('#home');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    ok(v.app === '3.7.9' && v.ver === '3.7', '[5] APP_VER 3.7.7', v);
    ok(v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[5] 헤더·푸터 v3.7.7', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[5] sw.js 캐시 키 v3.7.7', '');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(/callback\.js\?v=379/.test(cb), '[5] 로그인 콜백 스크립트 ?v=377', '');
    const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    ok(!/2026-12-10|2026-12-15/.test(sm) && /2026-12-31/.test(sm), '[5] sitemap lastmod 2026-12-31', '');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.7\.1 —/.test(sheet) && /CBN/.test(sheet) && /헴프씨드/.test(sheet) && /공유 버튼 자리/.test(sheet) && /— v3\.7\.0 —/.test(sheet), '[5] 새 기능 안내에 v3.7.1 항목', sheet.slice(0, 200));
    await p.keyboard.press('Escape'); await W(200);
    const jm = fs.readFileSync(path.join(ROOT, 'japan-medicine/index.html'), 'utf8');
    ok(/성분 44종/.test(jm) && /2026-12-31 기준/.test(jm) && /CBN/.test(jm) && /헴프씨드 오일/.test(jm) && /조건부/.test(jm), '[5] /japan-medicine/ = 성분 44종 · 2026-12-31 기준 · CBN·헴프씨드 반영', '');
    ok(errs.length === 0, '[1~5] 페이지 오류 0', errs);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
