/* v3.7.5 사용성 추가 패치 회귀 테스트 (2026-12-26)
   [1] 전체 메뉴 다이얼로그 — 열림 동안 배경 inert · Tab/Shift+Tab 포커스 트랩 · Esc 닫힘 · 닫으면 연 버튼으로 포커스 복귀
   [2] 접근성 잔여 — 낭독기용 h1 1개 · 접힌 근거 목록 링크 터치 높이 24px 이상 · 여행 이름 라벨 연결
   [3] 일본 밖 나라 대마 유래 제품(CBD·헴프씨드 오일) 🟡 미확인 — 다음 행동이 처방전이 아니라 제품 라벨·성분표·시험성적서 / ③ 단계 교체·영문 확인서 버튼 없음 / 일본·일반 약 판정은 그대로
   [4] 오프라인 복구 — 미리 받은 japan-medicine은 오프라인에서 열림 · 미방문·없는 주소는 앱 셸 대신 offline.html 안내 · 홈은 오프라인에서도 열림
   [5] 첫 화면 정리 — 날짜 없을 때 중복 날짜 행 숨김 · 오늘 한 장 첫 타일이 날짜 입구 · 웰컴 접힌 줄 부제 · 날짜를 넣으면 D-day 히어로
   [6] 작은 정합 — 환율 예시값 안내 「환율 고치기」 · manifest 바로가기(기내 반입 판정 → #secCard) · 「은(는)」 없음 · 버전 v3.7.7 · 페이지 오류 0 */
const { chromium } = require('playwright');
const http = require('http');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };
function startServer() {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      let pn = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (pn.endsWith('/')) pn += 'index.html';
      const fp = path.join(ROOT, pn);
      if (fp.indexOf(ROOT) !== 0 || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(fp).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => resolve({ s, base: 'http://127.0.0.1:' + s.address().port + '/' }));
  });
}
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/\s+/g, ' ').trim();
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, apikey, authorization, content-type, prefer', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS' };

(async () => {
  const { s, base } = await startServer();
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errs = [];
  async function fresh(hash, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 } });
    await ctx.route(SUPA + '/**', route => {
      const m = route.request().method();
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(base + (hash || '#home')).catch(async () => { await W(400); await p.goto(base + (hash || '#home')); });
    await W(700);
    return { ctx, p };
  }

  /* [1] 전체 메뉴 포커스 트랩 · 배경 inert */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('.nav-more'); await W(350);
    const a = await p.evaluate(() => {
      const w = document.querySelector('.wrap'), box = document.getElementById('allMenu');
      return {
        open: !document.getElementById('amBackdrop').hidden, focus: document.activeElement.id,
        wrapInert: w.hasAttribute('inert'), boxInert: box.hasAttribute('inert'),
        modal: box.getAttribute('aria-modal'), role: box.getAttribute('role')
      };
    });
    ok(a.open && a.focus === 'amClose', '[1] 전체 메뉴가 열리고 닫기 버튼에 포커스', a);
    ok(a.wrapInert && !a.boxInert, '[1] 열려 있는 동안 배경(.wrap) inert · 다이얼로그는 그대로', a);
    ok(a.modal === 'true' && a.role === 'dialog', '[1] aria-modal 다이얼로그', a);
    /* Shift+Tab — 첫 요소에서 마지막으로 순환(배경으로 안 나감) */
    await p.keyboard.press('Shift+Tab'); await W(120);
    const sh = await p.evaluate(() => ({ inside: document.getElementById('allMenu').contains(document.activeElement), el: document.activeElement.id || document.activeElement.className || document.activeElement.tagName }));
    ok(sh.inside, '[1] Shift+Tab — 포커스가 다이얼로그 안에서 순환', sh);
    /* Tab 40회 — 한 번도 밖으로 안 나감 */
    let out = 0, seenLast = false;
    for (let i = 0; i < 40; i++) {
      await p.keyboard.press('Tab');
      const st = await p.evaluate(() => ({ inside: document.getElementById('allMenu').contains(document.activeElement), id: document.activeElement.id }));
      if (!st.inside) out++;
      if (st.id === 'amClose') seenLast = true;
    }
    ok(out === 0, '[1] Tab 40회 — 포커스가 메뉴 밖으로 빠져나가지 않는다', out);
    ok(seenLast, '[1] Tab이 메뉴 안을 순환(닫기 버튼으로 돌아옴)', seenLast);
    /* 배경 버튼은 포커스조차 못 받는다 */
    const bg = await p.evaluate(() => { const h = document.getElementById('hdAuth'); h.focus(); return document.activeElement === h; });
    ok(bg === false, '[1] 배경 버튼은 inert라 포커스를 받지 않는다', bg);
    await p.keyboard.press('Escape'); await W(250);
    const e = await p.evaluate(() => ({ closed: document.getElementById('amBackdrop').hidden, inert: document.querySelector('.wrap').hasAttribute('inert'), focus: document.activeElement.id, opener: document.activeElement === document.querySelector('.nav-more') }));
    ok(e.closed && !e.inert, '[1] Esc로 닫히고 배경 inert 해제', e);
    ok(e.opener, '[1] 닫으면 연 버튼(하단 「전체」)으로 포커스 복귀', e);
    /* 상단 「검색」으로 열면 찾기 칸에 포커스 → Tab은 안에서 */
    await p.click('#hdSearch'); await W(300);
    await p.keyboard.press('Tab'); await W(100);
    const q = await p.evaluate(() => ({ focus: document.activeElement.id || document.activeElement.className, inside: document.getElementById('allMenu').contains(document.activeElement), inert: document.querySelector('.wrap').hasAttribute('inert') }));
    ok(q.inside && q.inert, '[1] 「검색」으로 열어도 포커스는 메뉴 안 · 배경 inert', q);
    await p.click('#amClose'); await W(250);
    const q2 = await p.evaluate(() => ({ closed: document.getElementById('amBackdrop').hidden, focus: document.activeElement.id, inert: document.querySelector('.wrap').hasAttribute('inert') }));
    ok(q2.closed && q2.focus === 'hdSearch' && !q2.inert, '[1] 닫기 버튼으로 닫으면 「검색」 버튼으로 복귀', q2);
    await ctx.close();
  }

  /* [2] 접근성 잔여 — h1 · 근거 링크 24px · 라벨 */
  {
    const { ctx, p } = await fresh('#home');
    const r = await p.evaluate(() => {
      const h1 = [...document.querySelectorAll('h1')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), cls: e.className, fs: parseFloat(getComputedStyle(e).fontSize) }));
      const sb = document.getElementById('srcBox'); sb.open = true;
      const links = [...document.querySelectorAll('#srcBox .src-list a')].map(a => Math.round(a.getBoundingClientRect().height));
      const name = document.getElementById('tripName');
      const lab = name.closest('label') || document.querySelector('label[for="tripName"]');
      sb.open = false;
      return { h1, links, n: links.length, minLink: Math.min.apply(null, links), label: !!lab && /여행 이름/.test(lab.textContent), ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(r.h1.length === 1 && /파워J 여행 콘솔/.test(r.h1[0].t) && /sr-only/.test(r.h1[0].cls), '[2] 문서 제목 h1 1개(낭독기용) — axe page-has-heading-one 해소', r.h1);
    ok(r.n >= 15 && r.minLink >= 24, '[2] 접힌 근거 목록 링크 터치 높이 24px 이상', { n: r.n, min: r.minLink });
    ok(r.label, '[2] 「여행 이름」 칸에 라벨 연결(label)', r.label);
    ok(r.ov <= 0, '[2] 가로 넘침 0', r.ov);
    /* 다른 탭에서도 h1은 그대로 1개 */
    await p.click('#bnav [data-tab="safe"]'); await W(500);
    ok(await p.evaluate(() => document.querySelectorAll('h1').length === 1), '[2] 약 확인 탭에서도 h1 1개', '');
    await ctx.close();
  }

  /* [3] 일본 밖 대마 유래 제품 미확인 안내 */
  {
    const { ctx, p } = await fresh('#safe');
    const J = (n, ck) => p.evaluate(a => { const j = PJTC.mkJudge(a[0], a[1]); return { lv: j.lv, un: j.un || '', tag: j.tag || '', keys: j.keys || [], next: j.next || '' }; }, [n, ck]);
    let r = await J('CBD 오일', 'TH');
    ok(r.lv === 'warn' && /미확인/.test(r.tag) && r.un === 'full', '[3] 태국 CBD 오일 → 🟡 미확인(그대로)', r);
    ok(/목적지 세관·대사관/.test(r.next) && /라벨·성분표/.test(r.next) && /확인 전에는 가져가지 마세요/.test(r.next), '[3] 태국 CBD 「다음 행동」 = 제품 라벨·성분표(THC 함량)를 세관에 확인', r.next);
    ok(!/영문 처방전·영문 소견서/.test(r.next), '[3] 태국 CBD 「다음 행동」에 처방전·영문 소견서가 없다', r.next);
    r = await J('CBD 오일', 'US');
    ok(/라벨·성분표/.test(r.next) && !/영문 처방전·영문 소견서/.test(r.next), '[3] 미국 CBD 오일도 같은 제품 안내', r.next);
    r = await J('헴프씨드 오일', 'VN');
    ok(r.lv === 'warn' && /라벨·성분표/.test(r.next), '[3] 베트남 헴프씨드 오일(규정 없음 → 미확인)도 같은 제품 안내', r.next);
    r = await J('CBN', 'TH');
    ok(/라벨·성분표/.test(r.next) && !/영문 처방전·영문 소견서/.test(r.next), '[3] 태국 CBN(미확인)도 같은 제품 안내', r.next);
    /* 일본은 확정 기준 그대로 */
    r = await J('CBD 오일', 'JP');
    ok(r.lv === 'permit' && /성분분석서/.test(r.next) && /CBN/.test(r.next), '[3] 일본 CBD 🟠 조건부 · v3.7.3 정정 다음 행동(로트별 성분분석서) 그대로(회귀)', r.next);
    /* 일반 약은 처방전·소견서 안내 그대로 */
    r = await J('슈도에페드린', 'TH');
    ok(/영문 처방전·영문 소견서를 준비하고/.test(r.next), '[3] 일반 약(태국 슈도에페드린) 미확인 → 처방전·소견서 안내 그대로(회귀)', r.next);
    /* 화면 카드 — 태국 CBD: 다음 행동 줄 + ③ 교체 + 영문 확인서 버튼 없음 */
    await p.selectOption('#mkCountry', 'TH'); await W(250);
    await p.fill('#mkName', 'CBD 오일'); await p.click('#mkAdd'); await W(450);
    const card = await p.evaluate(() => {
      const it = document.querySelector('#mkList .mk-item');
      return {
        next: it.querySelector('.mk-next') ? it.querySelector('.mk-next').textContent.replace(/\s+/g, ' ').trim() : '',
        steps: [...it.querySelectorAll('.mk-esc-step > b')].map(x => x.textContent.trim()),
        escTxt: it.querySelector('.mk-esc') ? it.querySelector('.mk-esc').textContent.replace(/\s+/g, ' ').trim() : '',
        letterBtn: !!it.querySelector('.mk-esc [data-anchor="letterCard"]'),
        docBtn: !!it.querySelector('.mk-esc [data-mkesc="doc"]'),
        links: [...it.querySelectorAll('.mk-esc-links a')].length,
        copyBtns: [...it.querySelectorAll('.mk-esc [data-mkesc]')].map(x => x.dataset.mkesc)
      };
    });
    ok(/다음 행동/.test(card.next) && /라벨·성분표/.test(card.next) && !/영문 처방전/.test(card.next), '[3] 화면 카드: 태국 CBD 「다음 행동」이 제품 기준', card.next);
    ok(card.steps.length === 3 && /③ 제품 라벨·성분표 준비/.test(card.steps[2]) && !/영문 처방전/.test(card.steps.join(' ')), '[3] 화면 카드: ③ 단계가 「제품 라벨·성분표 준비」', card.steps);
    ok(!card.letterBtn && !card.docBtn, '[3] CBD 카드에는 영문 확인서 초안·약국 요청 문구 버튼이 없다', { l: card.letterBtn, d: card.docBtn });
    ok(/시험성적서/.test(card.escTxt) && card.links >= 2 && card.copyBtns.indexOf('ask') >= 0, '[3] CBD 카드: 시험성적서 안내 · 공식 링크 · 세관 문의 문구 복사 유지', card.copyBtns);
    /* 일반 약 카드의 ③은 그대로(영문 확인서 버튼 있음) */
    await p.fill('#mkName', '슈도에페드린'); await p.click('#mkAdd'); await W(450);
    const g = await p.evaluate(() => {
      const it = document.querySelectorAll('#mkList .mk-item')[1];
      return { step3: it.querySelectorAll('.mk-esc-step > b')[2].textContent.trim(), letter: !!it.querySelector('.mk-esc [data-anchor="letterCard"]') };
    });
    ok(/③ 영문 처방전·소견서 준비/.test(g.step3) && g.letter, '[3] 일반 약 카드 ③은 영문 처방전·소견서 준비 + 영문 확인서 버튼 그대로(회귀)', g);
    await ctx.close();
  }

  /* [4] 오프라인 복구 (서비스워커) */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.route(SUPA + '/**', route => {
      const m = route.request().method();
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('off: ' + e.message));
    await p.goto(base + '#home'); await W(800);
    await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
    if (!(await p.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)))) { await p.reload(); await W(1500); }
    await p.waitForFunction(() => caches.has('pjtc-v3.7.8'), null, { timeout: 15000 }).catch(() => {});
    await W(1200);
    const c = await p.evaluate(async () => {
      const keys = await caches.keys();
      const cache = await caches.open('pjtc-v3.7.8').catch(() => null);
      const has = async u => !!(cache && await cache.match(u));
      return { keys, jp: await has('./japan-medicine/'), off: await has('./offline.html'), idx: await has('./index.html') };
    });
    ok(c.keys.indexOf('pjtc-v3.7.8') >= 0 && c.idx, '[4] v3.7.7 서비스워커 캐시 활성', c.keys);
    ok(c.jp && c.off, '[4] japan-medicine/ · offline.html을 미리 캐시', c);
    /* 오프라인 — 미리 받은 /japan-medicine/ 은 진짜 페이지 */
    await ctx.setOffline(true);
    let jm = null;
    try { await p.goto(base + 'japan-medicine/', { waitUntil: 'load', timeout: 10000 }); await W(300); jm = await p.evaluate(() => ({ title: document.title, h1: (document.querySelector('h1') || {}).textContent || '', app: !!document.getElementById('mkName') })); } catch (e) { jm = { err: e.message.slice(0, 80) }; }
    ok(jm && /성분 42종/.test(jm.title || '') && /일본/.test(jm.h1 || '') && !jm.app, '[4] 오프라인 /japan-medicine/ — 앱 셸이 아니라 진짜 판정표', jm && { t: (jm.title || '').slice(0, 40) });
    /* 오프라인 — 없는 주소는 offline.html 안내 */
    let nf = null;
    try { await p.goto(base + 'nope-page/', { waitUntil: 'load', timeout: 10000 }); await W(300); nf = await p.evaluate(() => ({ title: document.title, h1: (document.querySelector('h1') || {}).textContent || '', bnav: !!document.getElementById('bnav'), go: (document.querySelector('a.go') || {}).getAttribute('href') || '', goTxt: (document.querySelector('a.go') || {}).textContent || '', txt: document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 400) })); } catch (e) { nf = { err: e.message.slice(0, 80) }; }
    ok(nf && /오프라인/.test(nf.title || '') && /아직 저장되지 않았어요/.test(nf.h1 || '') && !nf.bnav, '[4] 오프라인 없는 주소 → 앱 셸 대신 offline.html 안내', nf && { t: (nf.title || '').slice(0, 40), b: nf.bnav });
    ok(nf && nf.go === './' && /홈으로 돌아가기/.test(nf.goTxt || ''), '[4] offline.html에 「홈으로 돌아가기」(./) 링크', nf && { go: nf.go, t: nf.goTxt });
    /* 그 홈은 오프라인에서도 열린다 */
    let hm = null;
    try { await p.goto(base, { waitUntil: 'load', timeout: 10000 }); await W(500); hm = await p.evaluate(() => ({ app: !!document.getElementById('mkName'), ver: window.PJTC ? PJTC.appVersion : null })); } catch (e) { hm = { err: e.message.slice(0, 80) }; }
    ok(hm && hm.app && hm.ver === '3.7.8', '[4] 오프라인 홈(./)은 그대로 열린다', hm);
    await ctx.setOffline(false);
    await ctx.close();
  }

  /* [5] 첫 화면 정리 */
  {
    const { ctx, p } = await fresh('#home');
    const f = await p.evaluate(() => {
      const th = document.getElementById('tripHero'), tc = document.getElementById('todayCard'), w = document.getElementById('v352Wel');
      const y = e => Math.round(e.getBoundingClientRect().top + scrollY);
      const rows = [...document.querySelectorAll('#todayBody .td-row')].map(x => x.innerText.replace(/\s+/g, ' ').trim());
      return {
        thHidden: th.hidden || th.offsetParent === null, tcTop: y(tc), rows,
        wSum: w && w.querySelector('summary') ? w.querySelector('summary').innerText.replace(/\s+/g, ' ').trim() : '',
        wSub: w && w.querySelector('.v352-fold-sub') ? w.querySelector('.v352-fold-sub').textContent.trim() : '',
        wOpen: w ? w.open : null, ov: document.documentElement.scrollWidth - innerWidth,
        quickBottom: Math.round(document.getElementById('v352Quick').getBoundingClientRect().bottom), vh: innerHeight, sy: Math.round(scrollY),
        inpBottom: Math.round(document.getElementById('v352QuickName').getBoundingClientRect().bottom)
      };
    });
    ok(f.thHidden, '[5] 날짜 없을 때 중복 「여행 날짜 넣기(선택)」 행 숨김', f.thHidden);
    ok(f.tcTop <= 560 && f.tcTop < f.vh, '[5] 오늘 한 장이 더 위로(첫 화면 안, top ≤ 560)', f.tcTop);
    ok(/여행 날짜·나라 넣기/.test(f.rows[0] || ''), '[5] 오늘 한 장 첫 타일이 날짜·나라 입구(하나로)', f.rows[0]);
    ok(f.rows.length === 3, '[5] 시작 상태 타일 3개 유지', f.rows.length);
    ok(/무료 · 가입 없음 · 일본 상세/.test(f.wSub) && /이 앱은 이렇게 씁니다/.test(f.wSum) && f.wOpen === false, '[5] 접힌 웰컴 한 줄에 부제(무료 · 가입 없음 · 일본 상세 약 반입 판정)', f.wSub);
    ok(f.sy === 0 && f.inpBottom <= 780 && f.ov <= 0, '[5] 첫 화면 유지 — 스크롤 0 · 입력칸 보임 · 넘침 0', f);
    /* 날짜를 넣으면 D-day 히어로가 나타난다 */
    await p.click('#todayBody .td-row >> nth=0'); await W(500);
    await p.fill('#tripStart', '2027-06-01'); await W(350);
    const h = await p.evaluate(() => { const th = document.getElementById('tripHero'); const r = th.getBoundingClientRect(); return { hidden: th.hidden, txt: th.innerText.replace(/\s+/g, ' ').trim().slice(0, 80), h: Math.round(r.height), dday: /D-/.test(th.innerText) }; });
    ok(!h.hidden && h.h > 40 && h.dday, '[5] 날짜를 넣으면 파란 D-day 히어로가 다시 보인다', h);
    await ctx.close();
  }

  /* [6] 작은 정합 · 버전 v3.7.7 */
  {
    const { ctx, p } = await fresh('#fx');
    await W(400);
    const fx = await p.evaluate(() => ({ hidden: document.getElementById('fxStale').hidden, txt: document.getElementById('fxStale').textContent.replace(/\s+/g, ' ').trim(), btn: !!document.querySelector('#fxStale [data-openrates]') }));
    ok(!fx.hidden && /예시값/.test(fx.txt) && /「환율 고치기」에서/.test(fx.txt) && !/환율 탭에서/.test(fx.txt), '[6] 환율 화면 예시값 안내 — 「환율 고치기」 기준', fx.txt.slice(0, 80));
    ok(fx.btn, '[6] 환율 고치기 버튼 유지', fx.btn);
    const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    const sc = mf.shortcuts || [];
    ok(sc.length === 3 && sc[2].name === '기내 반입 판정' && sc[2].url === './#secCard' && sc[1].url !== sc[2].url, '[6] manifest 바로가기 「기내 반입 판정」 → ./#secCard (중복 해소)', sc.map(x => x.name + '→' + x.url));
    const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    ok(!/<\/b>은\(는\) 여행지/.test(src) && !/\+ '은\(는\) 위탁/.test(src) && /function v373JosaEun/.test(src), '[6] 「은(는)」 자동 조사 제거 · 받침 조사 함수 사용', '');
    ok(await p.evaluate(() => !!document.getElementById('secCard')), '[6] manifest 바로가기 대상 #secCard 존재', '');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(v.app === '3.7.8' && v.brand === 'v3.7.8' && /파워J 여행 콘솔 v3\.7\.8/.test(v.foot), '[6] APP_VER·헤더·푸터 v3.7.7', v);
    ok(/const VERSION = 'v3\.7\.8';/.test(sw) && /callback\.js\?v=378/.test(cb), '[6] sw.js v3.7.7 · callback ?v=377', '');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.7\.5 —/.test(sheet) && /포커스/.test(sheet) && /오프라인/.test(sheet), '[6] 새 기능 안내에 v3.7.5 항목', sheet.slice(0, 120));
    await p.keyboard.press('Escape'); await W(200);
    await ctx.close();
  }

  ok(errs.length === 0, '[1~6] 페이지 오류 0', errs.slice(0, 3));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
