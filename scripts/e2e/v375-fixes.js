/* v3.7.5 공통 감점 보완 패치 회귀 테스트 (2026-12-27)
   [1] 「15개국」 표기 정정 — 메타·OG·JSON-LD·홈 카드·도구 카드·웰컴·rx/README 0건, 「일본 상세 판정 + 주요 5개 지역 안내」
   [2] PPA 사실 오류 정정 — 「국내 시판 약엔 없지만 해외·직구 제품에는 있을 수 있어요」(2004-08-01 식약청 167종 사용 중지·회수)
   [3] 약 판정 근거 — 에페드린에서 페닐레프린 분리 · 일반의약품 2개월분 공식 확인 · 암페타민(각성제·금지) vs 리스덱삼페타민(각성제 원료·사전 허가) 구분 · 미확인 항목 유지
   [4] 헤더 2중 표시 정리 — 상단 「전체」 제거(하단 탭 하나만) · 390/360/320 한 줄 헤더 · 가로 넘침 0
   [5] 판정 결과 UX — 판정 뒤 결과 카드로 자동 스크롤(첫 화면 판정·카드에서 추가) · 수량 기준은 결과 아래 1번만 · 공유 줄은 결과 카드 바로 아래 유지
   [6] 밍기적약사 블로그 1줄 동선 · 핵심 약 판정 화면 44px 미만 터치 요소 0 · 실명·약국명 없음
   [7] 버전 v3.7.5 · 서비스워커 캐시 pjtc-v3.7.9 · 새 기능 안내 · 콘솔 오류 0 */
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
    const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, isMobile: (opts.w || 390) < 600, hasTouch: (opts.w || 390) < 600, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.route(SUPA + '/**', route => {
      const m = route.request().method();
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(base + (hash || ''), { waitUntil: 'load' }).catch(async () => { await W(300); await p.goto(base + (hash || ''), { waitUntil: 'load' }); });
    await W(600);
    return { ctx, p };
  }
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const rxHtml = fs.readFileSync(path.join(ROOT, 'rx/index.html'), 'utf8');
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const jpHtml = fs.readFileSync(path.join(ROOT, 'japan-medicine/index.html'), 'utf8');
  const manifest = fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8');

  /* [1] 「15개국」 표기 정정 */
  {
    ok(!/15개국/.test(index) && !/15개국/.test(rxHtml) && !/15개국/.test(readme) && !/15개국/.test(jpHtml) && !/15개국/.test(manifest),
      '[1] 출시 파일(index·rx·japan-medicine·README·manifest)에 「15개국」 0건',
      { index: (index.match(/15개국/g) || []).length, rx: (rxHtml.match(/15개국/g) || []).length, readme: (readme.match(/15개국/g) || []).length });
    const md = (index.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
    const ogd = (index.match(/<meta property="og:description" content="([^"]+)"/) || [])[1] || '';
    /* v3.7.7: 닷뚜기 교정 카피안 — description·OG·JSON-LD에서 「주요 5개 지역 안내」 제거 */
    ok(/여행 국가별 약 반입 기준을 확인하고/.test(md) && /공식 근거와 확인일을 제공합니다/.test(md) && !/주요 5개 지역/.test(md), '[1] meta description — 여행 국가별 약 반입 기준 + 공식 근거·확인일(v3.7.7)', md.slice(0, 140));
    ok(/여행 국가별 약 반입 기준을 확인하고/.test(ogd) && !/주요 5개 지역/.test(ogd), '[1] og:description — 여행 국가별 약 반입 기준(v3.7.7)', ogd.slice(0, 140));
    let ld = null; try { ld = JSON.parse((index.match(/<script type="application\/ld\+json">\s*(\{[\s\S]*?"WebApplication"[\s\S]*?\})\s*<\/script>/) || [])[1]); } catch (e) { /* noop */ }
    ok(ld && /여행 국가별 약 반입 기준을 확인하고/.test(ld.description) && !/주요 5개 지역/.test(ld.description), '[1] JSON-LD WebApplication description — 여행 국가별 약 반입 기준(v3.7.7)', ld && ld.description);
    ok(/약 반입 판정 \(일본 상세 \+ 주요 5개 지역\)/.test(index), '[1] 도구 카드 제목 — 약 반입 판정 (일본 상세 + 주요 5개 지역)');
    ok(/무료 · 가입 없음 · 일본 상세 약 반입 판정/.test(index) && /일본은 상세 판정, 주요 5개 지역은 기본 안내로 확인합니다/.test(index), '[1] 웰컴 접힌 줄·안내 문단 정정');
    ok(/약 이름만 넣으면 나라별 약 반입 기준을 확인합니다/.test(rxHtml) && !/주요 5개 지역/.test(rxHtml), '[1] rx/index.html 메타 — 나라별 약 반입 기준(v3.7.7)');
    const { ctx, p } = await fresh('#home');
    const bodyHome = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    ok(!/15개국/.test(bodyHome), '[1] 첫 화면 본문에 「15개국」 0건', bodyHome.slice(0, 120));
    const { ctx: c2, p: p2 } = await fresh('#safe');
    const bodySafe = await p2.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    ok(!/15개국/.test(bodySafe), '[1] 약 확인 화면 본문에 「15개국」 0건', bodySafe.slice(0, 120));
    await ctx.close(); await c2.close();
  }

  /* [2] PPA 사실 오류 정정 · [3] 약 판정 근거 */
  {
    const { ctx, p } = await fresh('#safe');
    const med = await p.evaluate(() => {
      const get = id => { const a = document.querySelector('#medList article[data-med="' + id + '"]'); return a ? { txt: a.innerText.replace(/\s+/g, ' '), badge: (a.querySelector('.med-head .badge') || {}).textContent || '', trust: (a.querySelector('.trust') || {}).className || '' } : null; };
      return { ppa: get('ppa'), eph: get('ephedrine'), otc: get('otc'), stim: get('stim'), lisdex: get('lisdex'), adhd: get('adhd'), codeine: get('codeine') };
    });
    ok(med.ppa && /국내 시판 약엔 없지만 해외·직구 제품에는 있을 수 있어요/.test(med.ppa.txt) && /2004-08-01/.test(med.ppa.txt) && /167종/.test(med.ppa.txt), '[2] PPA — 「국내 시판 약엔 없지만 해외·직구 제품에는 있을 수 있어요」 + 2004-08-01 167종', med.ppa && med.ppa.txt.slice(0, 140));
    ok(!/국내에서도 성분 함량 제한/.test(index) && !/국내에서도 성분 함량 제한/.test(med.ppa.txt), '[2] PPA 옛 오류 문구 사라짐');
    ok(med.eph && !/에페드린·슈도에페드린·페닐레프린/.test(med.eph.txt) && /페닐레프린\(코막힘 성분\)은 각성제 원료 목록에 해당하지 않습니다/.test(med.eph.txt) && /메틸에페드린/.test(med.eph.txt), '[3] 에페드린 항목 — 페닐레프린 분리 안내(각성제 원료 목록 아님)', med.eph && med.eph.txt.slice(0, 160));
    ok(med.otc && /2개월분 이내/.test(med.otc.txt) && /trust confirmed/.test(med.otc.trust) && !/범주 차이/.test(med.otc.txt) && /24개/.test(med.otc.txt), '[3] 일반의약품 2개월분 — 공식 확인(확정) · 범주 차이 문구 삭제', med.otc && { trust: med.otc.trust, t: med.otc.txt.slice(0, 120) });
    ok(med.adhd && /trust confirmed/.test(med.adhd.trust) && /2\.16g/.test(med.adhd.txt), '[3] 메틸페니데이트 2.16g — v3.7.9 공식 확인(마약단속부 향정 표)', med.adhd && med.adhd.trust);
    ok(med.codeine && /trust confirmed/.test(med.codeine.trust) && /1%/.test(med.codeine.txt), '[3] 코데인 — v3.7.9 1% 기준 공식 확인', med.codeine && med.codeine.trust);
    ok(/대만[\s\S]{0,400}처방전 없으면 <b>2개월분<\/b>/.test(index) && /주호주 베트남대사관 안내, 2025-11/.test(index) && !/Decree 54\/2017/.test(index), '[3] 대만 기준 유지 · 베트남 출처 표기 정정(v3.7.9: 대사관 안내 2025-11)');
    const j = await p.evaluate(() => {
      const strip = x => (x.lines || []).join(' ').replace(/<[^>]+>/g, ' ');
      const a = PJTC.mkJudge('애더럴', 'JP'), l = PJTC.mkJudge('바이반스', 'JP');
      return { amp: { lv: a.lv, t: strip(a), raw: (a.lines || []).join(' ') }, ldx: { lv: l.lv, tag: l.tag, t: strip(l), raw: (l.lines || []).join(' ') }, src: PJTC.mkProv('JP').src.map(x => x[1]) };
    });
    ok(j.amp.lv === 'bad' && /각성제/.test(j.amp.t) && /금지/.test(j.amp.t) && /허가 제도 없음/.test(j.amp.t) && /shinsei6\.html/.test(j.amp.raw), '[3] 암페타민(애더럴) = 각성제 · 치료 목적도 반입 금지 · 허가 제도 없음', j.amp);
    ok(j.ldx.lv === 'permit' && /각성제 원료/.test(j.ldx.t) && /지방후생\(지\)국장의 휴대 반입 허가/.test(j.ldx.t) && /2주 전/.test(j.ldx.t) && !/사실상 반입이 어렵습니다/.test(j.ldx.t) && /shinsei6\.html/.test(j.ldx.raw), '[3] 리스덱삼페타민 = 각성제 원료 · 사전 허가(지방후생(지)국장) · 모순 문구 삭제', j.ldx);
    ok(j.src.length === 7 && j.src.some(u => /shinsei6\.html$/.test(u)), '[3] 일본 출처 7곳 — 마약단속부 마약·각성제 원료 휴대 안내 추가', j.src.length);
    ok(med.stim && /confirmed/.test(med.stim.trust) && /각성제\(覚醒剤\)/.test(med.stim.txt) && med.lisdex && /confirmed/.test(med.lisdex.trust) && /🟠 사전 허가/.test(med.lisdex.badge), '[3] 일본 성분 점검 카드 — 암페타민 🔴 확정 · 리스덱삼페타민 🟠 사전 허가', [med.stim && med.stim.badge, med.lisdex && med.lisdex.badge]);
    ok(/약 반입 불가<\/b>|반입 불가 성분.*암페타민, CBN/.test(jpHtml) && !/반입 불가 성분: <b>[^<]*리스덱삼페타민/.test(jpHtml) && /사전 허가·서류가 필요한 성분[^\n]*리스덱삼페타민/.test(jpHtml), '[3] /japan-medicine/ — 리스덱삼페타민이 사전 허가 칸으로 이동(앱 판정과 일치)');
    await ctx.close();
  }

  /* [4] 헤더 2중 표시 정리 */
  for (const w of [390, 360, 320, 1280]) {
    const { ctx, p } = await fresh('#home', { w: w });
    const h = await p.evaluate(() => {
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.offsetParent !== null; };
      const hd = [...document.querySelectorAll('.head-chips button')].filter(vis).map(e => ({ id: e.id, t: e.innerText.trim(), h: Math.round(e.getBoundingClientRect().height) }));
      const all = [...document.querySelectorAll('button.nav-btn')].filter(vis).map(e => e.innerText.trim());
      const more = [...document.querySelectorAll('button, a')].filter(e => vis(e) && /^전체$/.test(e.innerText.trim())).length;
      const br = document.querySelector('.brand-row').getBoundingClientRect();
      return { hd, all, more, rowH: Math.round(br.height), headH: Math.round(document.querySelector('.app-head').getBoundingClientRect().height), hdMenu: !!document.getElementById('hdMenu'), todayTop: Math.round(document.getElementById('todayCard').getBoundingClientRect().top), ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(!h.hdMenu && h.hd.length === 2 && h.hd[0].id === 'hdSearch' && h.hd[1].id === 'hdAuth' && h.hd.every(x => x.h >= 44), '[4] ' + w + 'px 상단 버튼 = 검색·로그인 2개(전체 중복 제거 · 44px)', h.hd);
    ok(h.more === 1 && JSON.stringify(h.all) === JSON.stringify(['오늘', '약 확인', '예약', '환율', '전체']), '[4] ' + w + 'px 화면에 「전체」 버튼은 1개(하단 탭)', { more: h.more, all: h.all });
    ok(h.rowH <= 60 && h.ov <= 0, '[4] ' + w + 'px 헤더 한 줄(rowH≤60) · 가로 넘침 0', h);
    if (w === 390) ok(h.todayTop <= 500, '[4] 390px 첫 화면 「오늘 한 장」이 더 위로(top ≤ 500)', h.todayTop);
    await ctx.close();
  }

  /* [5] 판정 결과 UX — 자동 스크롤 · 수량 기준 1회 · 공유 줄 자리 */
  {
    const { ctx, p } = await fresh('#home');
    await p.fill('#v352QuickName', '판콜에이'); await p.click('#v352QuickGo'); await W(1100);
    const a = await p.evaluate(() => { const it = document.querySelector('#mkList .mk-item'); const r = it.getBoundingClientRect(); return { safe: !document.getElementById('panel-safe').hidden, top: Math.round(r.top), scrollY: Math.round(scrollY), hash: location.hash }; });
    ok(a.safe && a.top >= 0 && a.top <= 200 && a.scrollY > 100, '[5] 첫 화면 「판정」 → 결과 카드가 화면 위쪽에 보이게 자동 스크롤', a);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(1100);
    const c = await p.evaluate(() => {
      const its = [...document.querySelectorAll('#mkList .mk-item')]; const last = its[its.length - 1].getBoundingClientRect();
      const list = document.getElementById('mkList'); const qty = document.getElementById('mkQty'); const rule = document.getElementById('mkRule'); const share = document.getElementById('mkShareNow');
      const card = document.getElementById('mkCard').innerText;
      return { n: its.length, lastTop: Math.round(last.top), listQty: (list.innerText.match(/수량 기준/g) || []).length, cardQty: (card.match(/수량 기준/g) || []).length, qtyVis: !qty.hidden && qty.offsetParent !== null, qtyTxt: qty.innerText.replace(/\s+/g, ' ').slice(0, 70), ruleQty: /수량 기준|수량 ·/.test(rule.innerText), shareRightAfter: list.nextElementSibling === share, qtyAfterShare: share.nextElementSibling === qty };
    });
    ok(c.n === 2 && c.lastTop >= 0 && c.lastTop <= 200, '[5] 카드에서 두 번째 약 추가 → 새 결과 카드로 자동 스크롤(top ≤ 200)', { lastTop: c.lastTop });
    ok(c.listQty === 0 && c.ruleQty === false && c.cardQty === 1 && c.qtyVis, '[5] 카드마다 반복되던 수량 문장 제거 → 결과 아래 #mkQty에 1번만', c);
    ok(/수량 기준 · 처방약 1개월분, 일반약 2개월분/.test(c.qtyTxt.replace(/\s+/g, ' ')), '[5] #mkQty 문구 = 일본 수량 기준 원문', c.qtyTxt);
    ok(c.shareRightAfter && c.qtyAfterShare, '[5] 공유 줄은 결과 카드 바로 아래 유지 · 수량 기준은 그 아래', { s: c.shareRightAfter, q: c.qtyAfterShare });
    /* 나라를 바꾸면 수량 기준도 그 나라 기준으로 한 번만 */
    await p.selectOption('#mkCountry', 'TH'); await W(400);
    const th = await p.evaluate(() => { const q = document.getElementById('mkQty').innerText.replace(/\s+/g, ' '); const rest = document.getElementById('mkCard').innerText.replace(document.getElementById('mkQty').innerText, ''); return { qty: q, listQty: (document.getElementById('mkList').innerText.match(/수량 기준/g) || []).length, otherQty: (rest.match(/수량 기준/g) || []).length }; });
    ok(/태국|미확인/.test(th.qty) && th.listQty === 0 && th.otherQty === 0, '[5] 태국으로 바꾸면 수량 기준 1회도 태국 기준으로 갱신', th);
    await ctx.close();
  }

  /* [6] 밍기적약사 블로그 1줄 동선 · 44px 터치 · 익명 표기 */
  {
    const { ctx, p } = await fresh('#home');
    await p.fill('#v352QuickName', '판콜에이'); await p.click('#v352QuickGo'); await W(1000);
    const r = await p.evaluate(() => {
      const link = document.querySelector('#mkCard a[href="https://m.blog.naver.com/mingmiracleyaksa"]');
      const lr = link ? link.getBoundingClientRect() : null;
      const small = [...document.querySelectorAll('#mkCard button, #mkCard a, #mkCard summary, #mkCard input, #mkCard select')].filter(e => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && e.offsetParent !== null && cs.visibility !== 'hidden' && (b.height < 44 || b.width < 44); }).map(e => [e.tagName, String(e.className).slice(0, 24), e.innerText.trim().slice(0, 18), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]);
      const ext = [...document.querySelectorAll('#mkCard a[href^="http"]')].map(a => a.getAttribute('href'));
      return { link: link ? { t: link.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(lr.height), target: link.target, rel: link.rel } : null, small, ext, ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(r.link && /밍기적약사 블로그 보기/.test(r.link.t) && r.link.h >= 44 && r.link.target === '_blank' && /noopener/.test(r.link.rel) && /noreferrer/.test(r.link.rel), '[6] 약 판정 카드에 「밍기적약사 블로그 보기」 44px 링크(_blank · noopener noreferrer)', r.link);
    ok(!/감성약국|최산호/.test(index), '[6] 앱 원문에 실명·「감성약국」 0건(밍기적약사만)');
    ok(r.small.length === 0, '[6] 핵심 약 판정 화면(#mkCard) 44px 미만 터치 요소 0', r.small.slice(0, 6));
    ok(!r.ext.some(u => /affiliate|coupon|partner|utm_|click|buy|shop/i.test(u)), '[6] 제휴·수익화 링크 없음(공식 출처·블로그만)', r.ext.filter(u => !/mhlw|customs|e-gov|naver|mfds|korea\.kr|fda|dea|hsa|fda\.gov\.tw|moph|douane|ansm|gov\.uk|tga|smartraveller|abf|mohap|beacukai|dfa|info\.gov\.hk|shanghai|vietnamembassy|mohw|incb|ede\.gov|korea\.kr|health\.kr|mymemory/.test(u)));
    ok(r.ov <= 0, '[6] 결과 화면 390px 가로 넘침 0', r.ov);
    await ctx.close();
  }

  /* [7] 버전 v3.7.5 */
  {
    const { ctx, p } = await fresh('#fx');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(v.app === '3.7.9' && v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[7] APP_VER·헤더·푸터 v3.7.7', v);
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw) && /callback\.js\?v=379/.test(cb), '[7] sw.js VERSION v3.7.7(캐시 pjtc-v3.7.9) · callback ?v=377');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.7\.5 —/.test(sheet) && /일본 상세 판정 \+ 주요 5개 지역 안내/.test(sheet) && /PPA/.test(sheet) && /밍기적약사 블로그/.test(sheet), '[7] 새 기능 안내에 v3.7.5 항목', sheet.slice(0, 160));
    await p.keyboard.press('Escape'); await W(200);
    await ctx.close();
  }

  ok(errs.length === 0, '[1~7] 페이지 오류 0', errs.slice(0, 3));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
