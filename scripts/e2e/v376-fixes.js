/* v3.7.7 닷뚜기 교정 카피안 패치 회귀 테스트 (2026-12-30)
   [1] 메타·OG·JSON-LD·rx 메타 — 「주요 5개 지역 안내」 제거, 새 title·description·og:title
   [2] 범위 선택이 나라 선택 위 · 기본값 「이번 약만」 · 「여행 목적지도 함께 변경」 분리 (v3.7.7에서 기본 변경)
   [3] 일부 미확인(일부 미확인 + 수량 기준 미확인) 약은 초록 대신 노란 「확인 필요」 + 공식 확인 안내 첫 줄
   [4] 환율 잘못된 입력(abc) → 「계산할 수 없어요」+ 입력 안내, 0원/0 외화 없음, 지출 연계 잠금 (메인·홈 빠른 환율·빠른 시트)
   [5] 외부 번역 경고에 약 이름·진단명·처방 등 건강정보 추가 (입력창 앞·설정 체크·동의 안내)
   [6] 항공 총액 결과 상단 예시 계산 안내 (+ 공유 문구) · 390 가로 넘침 0 · 약 판정 카드 44px
   [7] 버전 v3.7.7 · 서비스워커 캐시 pjtc-v3.7.7 · 새 기능 안내 · 콘솔 오류 0 */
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
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 800)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, apikey, authorization, content-type, prefer', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS' };
const FX_ERR_MSG = '숫자 또는 올바른 계산식을 입력해 주세요. 예: 1200*3+500';

(async () => {
  const { s, base } = await startServer();
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errs = [];
  async function fresh(hash, opts) {
    opts = opts || {};
    const w = opts.w || 390;
    const ctx = await b.newContext({ viewport: { width: w, height: opts.h || 844 }, isMobile: w < 600, hasTouch: w < 600, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    if (opts.init) await ctx.addInitScript(opts.init);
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
  const head = index.slice(0, index.indexOf('</head>'));
  const meta = (prop, attr) => {
    const re = new RegExp('<meta ' + (attr || 'name') + '="' + prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*content="([^"]*)"');
    return (head.match(re) || [])[1] || '';
  };

  /* ── [1] 메타·OG·JSON-LD ─────────────────────────────── */
  {
    const title = (head.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
    ok(title === '해외여행 약 반입 확인과 여행 일정·비용 관리 | 파워J 여행 콘솔', '[1] <title> — 해외여행 약 반입 확인과 여행 일정·비용 관리(v3.7.7)', title);
    ok(title.length <= 45, '[1] <title> 길이 ≤ 45자', title.length);
    const desc = meta('description');
    ok(desc === '여행 국가별 약 반입 기준을 확인하고, 영문 복약 확인서와 예약 메일·환율·지출을 한곳에서 정리하세요. 판정에는 공식 근거와 확인일을 제공합니다.', '[1] meta description — 닷뚜기 카피안 그대로', desc);
    const ogt = meta('og:title', 'property');
    ok(ogt === '이 약, 가져가도 될까? 여행 전 국가별 기준 확인', '[1] og:title — 이 약, 가져가도 될까? 여행 전 국가별 기준 확인', ogt);
    const ogd = meta('og:description', 'property');
    ok(ogd === desc, '[1] og:description — description과 같은 취지', ogd);
    const ogalt = meta('og:image:alt', 'property');
    ok(ogalt && !/주요 5개 지역|15개국|개인 사용량 가능/.test(ogalt) && /약 반입 판정/.test(ogalt), '[1] og:image:alt — 오래된 표현(주요 5개 지역·15개국·개인 사용량 가능) 없음', ogalt);
    ok(!/주요 5개 지역|15개국/.test(head.match(/<meta (name|property)="(description|og:[^"]+)"/g)?.join(' ') || ''), '[1] 메타·OG에 「주요 5개 지역」「15개국」 0건');
    let ld = null;
    try { ld = JSON.parse((head.match(/<script type="application\/ld\+json">\s*(\{[\s\S]*?"WebApplication"[\s\S]*?\})\s*<\/script>/) || [])[1]); } catch (e) { /* noop */ }
    ok(ld && /여행 국가별 약 반입 기준을 확인하고/.test(ld.description) && /공식 근거와 확인일/.test(ld.description) && !/주요 5개 지역/.test(ld.description), '[1] JSON-LD WebApplication description — 여행 국가별 약 반입 기준 + 공식 근거·확인일', ld && ld.description);
    ok(/약 이름만 넣으면 나라별 약 반입 기준을 확인합니다/.test(rxHtml) && !/주요 5개 지역/.test(rxHtml), '[1] rx/index.html 메타 — 나라별 약 반입 기준(주요 5개 지역 제거)');
    ok(!/주요 5개 지역/.test(fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8')), '[1] privacy.html에 옛 표기 없음');
  }

  /* ── [2] 나라 바꾸기 범위 선택 (v3.7.7: 기본 = 이번 약만, 선택 위에 배치) ── */
  {
    const { ctx, p } = await fresh('#safe');
    const init = await p.evaluate(() => {
      const w = document.getElementById('mkCountryWarn');
      const b = document.getElementById('mkScope');
      const sel = document.getElementById('mkCountry');
      return {
        w: w ? w.textContent.replace(/\s+/g, ' ').trim() : '', wVis: !!(w && w.offsetParent),
        btns: b ? [...b.querySelectorAll('button[data-mkscope]')].map(x => ({ k: x.dataset.mkscope, t: x.textContent.trim(), p: x.getAttribute('aria-pressed'), h: Math.round(x.getBoundingClientRect().height) })) : [],
        desc: sel.getAttribute('aria-describedby'),
        lbl: (document.getElementById('mkCountryLbl') || {}).textContent || '',
        selAria: sel.getAttribute('aria-label'),
        above: !!(b && sel && (b.compareDocumentPosition(sel) & Node.DOCUMENT_POSITION_FOLLOWING)),
        groupLbl: b ? b.getAttribute('aria-labelledby') : ''
      };
    });
    ok(init.above && init.groupLbl === 'mkScopeLbl', '[2] 범위 선택이 나라 선택 바로 위에 있고 라벨과 연결된다', init);
    ok(init.btns.length === 2 && init.btns[0].t === '이번 약만 다른 나라 기준으로 확인' && init.btns[1].t === '여행 목적지도 함께 변경', '[2] 선택지 두 개 — 이번 약만 / 여행 목적지도 함께 변경', init.btns.map(x => x.t));
    ok(init.btns[0].p === 'true' && init.btns[1].p === 'false' && init.btns.every(x => x.h >= 44), '[2] 기본값 = 이번 약만(aria-pressed) · 두 버튼 44px 이상', init.btns);
    ok(init.wVis && /이번 약만 다른 나라 기준으로 확인합니다/.test(init.w) && /여행지·긴급번호·번역 언어는 그대로/.test(init.w), '[2] 기본 경고 = 이번 약만 · 여행지·긴급번호는 그대로', init.w);
    ok(init.desc === 'mkCountryWarn', '[2] 나라 select가 경고를 aria-describedby로 가리킨다', init.desc);
    ok(/어느 나라 기준으로 확인할까요/.test(init.lbl) && /어느 나라 기준으로 확인할까요/.test(init.selAria), '[2] 기본 라벨 = 어느 나라 기준으로 확인할까요?', { lbl: init.lbl, aria: init.selAria });
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(250);

    /* 기본(이번 약만): 나라를 바꿔도 여행지·긴급번호·번역 언어는 그대로 */
    await p.selectOption('#mkCountry', 'TH'); await W(350);
    const sep = await p.evaluate(() => {
      const v20 = JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}'), trip = Object.assign({ country: 'JP' }, JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}'));
      const b = document.getElementById('mkSync');
      return { mk: v20.mk.country, scope: v20.mk.scope, trip: trip.country, tc: document.getElementById('tripCountry').value, sos: document.getElementById('sosCountry').textContent, syncH: b.hidden, syncT: b.textContent.replace(/\s+/g, ' ').trim(), lt: document.getElementById('ltOut').textContent, lang: (JSON.parse(localStorage.getItem('pjtc.v01.talk') || '{}').lang || 'ja') };
    });
    ok(sep.mk === 'TH' && sep.scope === 'only' && sep.trip === 'JP' && sep.tc === 'JP' && sep.sos.indexOf('일본') >= 0 && sep.lang === 'ja', '[2] 기본 「이번 약만」 + 태국 → 판정만 태국, 여행지·긴급번호·번역 언어는 일본 그대로(덮어쓰기 0)', sep);
    ok(/to Thailand/.test(sep.lt), '[2] 확인서는 판정 나라(태국) 기준', sep.lt.slice(0, 80));
    ok(!sep.syncH && /여행지·긴급번호·번역 언어는/.test(sep.syncT) && /일본/.test(sep.syncT) && /태국/.test(sep.syncT) && /그대로/.test(sep.syncT) && !/다른 나라 기준으로 나옵니다/.test(sep.syncT), '[2] 안내 배너 = 여행지·긴급번호는 일본 그대로, 이 약만 태국 기준', sep.syncT);
    await p.selectOption('#mkCountry', 'JP'); await W(300);
    ok(await p.evaluate(() => document.getElementById('mkSync').hidden), '[2] 판정 나라 = 여행지(일본)면 안내 배너 숨김');

    /* 여행 목적지도 함께 변경을 고르면 예전처럼 여행지·긴급번호·번역 언어가 따라온다 */
    await p.click('#mkScope button[data-mkscope="trip"]'); await W(200);
    const tripUi = await p.evaluate(() => ({ p: [...document.querySelectorAll('#mkScope button[data-mkscope]')].map(x => x.getAttribute('aria-pressed')), w: document.getElementById('mkCountryWarn').textContent.replace(/\s+/g, ' ').trim(), lbl: document.getElementById('mkCountryLbl').textContent, scope: JSON.parse(localStorage.getItem('pjtc.v01.v20')).mk.scope }));
    ok(tripUi.scope === 'trip' && tripUi.p[0] === 'false' && tripUi.p[1] === 'true' && /이 나라를 바꾸면 여행지·긴급번호·번역 언어도 함께 바뀝니다/.test(tripUi.w) && /목적지/.test(tripUi.lbl), '[2] 「여행 목적지도 함께 변경」 선택 → 저장·경고·라벨 전환', tripUi);
    await p.selectOption('#mkCountry', 'TH'); await W(350);
    const sync = await p.evaluate(() => ({ mk: JSON.parse(localStorage.getItem('pjtc.v01.v20')).mk.country, trip: JSON.parse(localStorage.getItem('pjtc.v01.trip')).country, sos: document.getElementById('sosCountry').textContent, syncH: document.getElementById('mkSync').hidden, lang: (JSON.parse(localStorage.getItem('pjtc.v01.talk') || '{}').lang || 'ja') }));
    ok(sync.mk === 'TH' && sync.trip === 'TH' && sync.sos.indexOf('태국') >= 0 && sync.syncH && sync.lang === 'th', '[2] 함께 변경: 태국 선택 → 여행지·긴급번호·번역 언어 모두 태국', sync);
    await p.selectOption('#mkCountry', 'JP'); await W(300);

    /* 다시 이번 약만 → 베트남 확인 → 새로고침에도 유지 → 배너의 맞추기 버튼 */
    await p.click('#mkScope button[data-mkscope="only"]'); await W(200);
    await p.selectOption('#mkCountry', 'VN'); await W(400);
    const sep2 = await p.evaluate(() => {
      const v20 = JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}'), trip = Object.assign({ country: 'JP' }, JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}'));
      const b = document.getElementById('mkSync');
      return { mk: v20.mk.country, trip: trip.country, tc: document.getElementById('tripCountry').value, sos: document.getElementById('sosCountry').textContent, syncH: b.hidden, syncT: b.textContent.replace(/\s+/g, ' ').trim(), lt: document.getElementById('ltOut').textContent, lang: (JSON.parse(localStorage.getItem('pjtc.v01.talk') || '{}').lang || 'ja'), item: (document.querySelector('#mkList .mk-item .mk-top') || {}).textContent || '' };
    });
    ok(sep2.mk === 'VN' && sep2.trip === 'JP' && sep2.tc === 'JP' && sep2.sos.indexOf('일본') >= 0 && sep2.lang === 'ja', '[2] 함께 변경 → 이번 약만 전환 후 베트남 → 판정만 베트남, 여행지·긴급번호·번역 언어는 일본 그대로', sep2);
    ok(/베트남/.test(sep2.item) === false && /to Vietnam/.test(sep2.lt) && !sep2.syncH && /그대로/.test(sep2.syncT) && /베트남/.test(sep2.syncT) && /일본/.test(sep2.syncT), '[2] 확인서는 베트남 기준 · 안내 배너에 여행지 맞추기 버튼', { lt: sep2.lt.slice(0, 80), syncT: sep2.syncT });
    await p.reload({ waitUntil: 'load' }); await W(600);
    const afterReload = await p.evaluate(() => ({ mk: document.getElementById('mkCountry').value, p: [...document.querySelectorAll('#mkScope button[data-mkscope]')].map(x => x.getAttribute('aria-pressed')), trip: (JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').country || 'JP'), syncH: document.getElementById('mkSync').hidden, lbl: document.getElementById('mkCountryLbl').textContent }));
    ok(afterReload.mk === 'VN' && afterReload.p[0] === 'true' && afterReload.p[1] === 'false' && afterReload.trip === 'JP' && !afterReload.syncH && /어느 나라 기준/.test(afterReload.lbl), '[2] 새로고침 후에도 「이번 약만」 선택·라벨·분리 상태 유지', afterReload);
    await p.click('[data-mksync]'); await W(350);
    const synced = await p.evaluate(() => ({ trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').country, sos: document.getElementById('sosCountry').textContent, syncH: document.getElementById('mkSync').hidden }));
    ok(synced.trip === 'VN' && synced.sos.indexOf('베트남') >= 0 && synced.syncH, '[2] 배너의 「여행지도 맞추기」 → 여행지·긴급번호 베트남으로 맞춤', synced);
    await ctx.close();
  }

  /* ── [3] 일부 미확인 → 노란 「확인 필요」 ─────────────── */
  {
    const { ctx, p } = await fresh('#safe');
    await p.selectOption('#mkCountry', 'TH'); await W(250);
    await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await W(400);
    const card = await p.evaluate(() => {
      const it = document.querySelector('#mkList .mk-item');
      if (!it) return null;
      const top = it.querySelector('.mk-top');
      const bdg = [...top.querySelectorAll('.badge')].map(b => ({ t: b.textContent.trim(), c: b.className }));
      const firstP = it.querySelector('.mk-body p');
      return { cls: it.className, badges: bdg, first: firstP ? firstP.textContent.replace(/\s+/g, ' ').trim() : '', next: (it.querySelector('.mk-next') || {}).textContent || '', body: it.querySelector('.mk-body').textContent.replace(/\s+/g, ' ').trim() };
    });
    ok(card && /\blv-warn\b/.test(card.cls) && !/\blv-ok\b/.test(card.cls), '[3] 태국 + 타이레놀 카드 = 노란 lv-warn(초록 lv-ok 아님)', card && card.cls);
    ok(card && card.badges[0].t === '🟡 확인 필요' && /t-warn/.test(card.badges[0].c) && !/t-good/.test(card.badges[0].c), '[3] 첫 배지 🟡 확인 필요(t-warn) — 🟢 개인 사용량 가능 아님', card && card.badges);
    ok(card && card.badges.some(b => b.t === '일부 미확인'), '[3] 일부 미확인 배지 유지', card && card.badges);
    ok(card && /^확인 필요/.test(card.first) && /일부 성분·수량의 기준이 확인되지 않았어요/.test(card.first) && /공식 안내에서 제품 성분과 수량을 확인/.test(card.first), '[3] 공식 확인 안내가 카드 본문 첫 줄', card && card.first);
    ok(card && /다음 행동/.test(card.next) && /확인하세요/.test(card.next), '[3] 확인 필요 카드에 다음 행동 한 줄', card && card.next);
    const raw = await p.evaluate(() => { const j = PJTC.mkJudge('타이레놀', 'TH'); return { lv: j.lv, un: j.un, first: (j.lines[0] || '').replace(/<[^>]+>/g, ' ').trim() }; });
    ok(raw.lv === 'ok' && raw.un === 'part' && /^확인 필요/.test(raw.first), '[3] 판정 원본 lv는 ok·un=part 유지(호환), 표시만 확인 필요', raw);
    const img = await p.evaluate(() => { const d = PJTC.medCardData(); return d.rows[0]; });
    ok(img.lv === 'warn' && img.emo === '🟡' && img.tag === '확인 필요', '[3] 결과 이미지 카드 데이터도 🟡 확인 필요(lv warn)', img);
    /* 공유 요약 복사도 🟡 확인 필요 */
    const share = await p.evaluate(async () => {
      try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: t => { window.__copied = (window.__copied || []).concat([t]); return Promise.resolve(); } } }); } catch (e) { /* noop */ }
      window.__copied = [];
      document.getElementById('mkShareCopy').click();
      await new Promise(r => setTimeout(r, 250));
      return { copied: (window.__copied || []).join('\n'), sheet: document.getElementById('sheet') && !document.getElementById('sheet').hidden ? document.getElementById('sheet').textContent : '' };
    });
    const got = share.copied || share.sheet;
    ok(/타이레놀 — 🟡 확인 필요/.test(got) && !/타이레놀 — 🟢/.test(got), '[3] 판정 요약 복사에도 「타이레놀 — 🟡 확인 필요」', got.slice(0, 160));
    /* 확정된 나라(한국 귀국)는 그대로 초록 */
    await p.selectOption('#mkCountry', 'KR'); await W(400);
    const kr = await p.evaluate(() => { const it = document.querySelector('#mkList .mk-item'); return { cls: it.className, badge: it.querySelector('.mk-top .badge').textContent.trim() }; });
    ok(/\blv-ok\b/.test(kr.cls) && kr.badge === '🟢 개인 사용량 가능', '[3] 확인된 나라(한국 귀국)는 그대로 🟢 개인 사용량 가능', kr);
    await ctx.close();
  }

  /* ── [4] 환율 잘못된 입력 ─────────────────────────────── */
  {
    const { ctx, p } = await fresh('#fx');
    await p.fill('#fxAmt', 'abc'); await W(350);
    const bad = await p.evaluate(() => {
      const res = document.getElementById('fxResults');
      const em = document.getElementById('fxAmtErr');
      const inp = document.getElementById('fxAmt');
      const sf = document.getElementById('spFromFx');
      return {
        res: res.textContent.replace(/\s+/g, ' ').trim(), fxr: res.querySelectorAll('.fxr').length,
        hasZero: /₩\s?0\b|0원|0\s?JPY|0\s?USD|0\s?THB/.test(res.textContent),
        emHidden: em.hidden, em: em.textContent.replace(/\s+/g, ' ').trim(), inv: inp.getAttribute('aria-invalid'),
        sfDis: sf.disabled, card: document.getElementById('fxCardOut').textContent.replace(/\s+/g, ' ').trim(), split: document.getElementById('fxSplitOut').textContent.replace(/\s+/g, ' ').trim()
      };
    });
    ok(/계산할 수 없어요/.test(bad.res) && bad.res.includes(FX_ERR_MSG) && bad.fxr === 0, '[4] abc 입력 → 결과에 「계산할 수 없어요」 + 입력 안내(0원·0 외화 목록 없음)', bad.res.slice(0, 120));
    ok(!bad.hasZero, '[4] 잘못된 입력에서 0원·0 외화 무오류 노출 없음', bad.res.slice(0, 120));
    ok(!bad.emHidden && /계산할 수 없어요/.test(bad.em) && bad.em.includes(FX_ERR_MSG) && bad.inv === 'true', '[4] 입력칸 인라인 오류 + aria-invalid', bad.em);
    ok(bad.sfDis === true, '[4] 잘못된 입력이면 「위 계산 금액 가져오기」(지출 연계) 잠금', bad.sfDis);
    ok(/계산할 수 없어요/.test(bad.card) && /계산할 수 없어요/.test(bad.split), '[4] 카드·나눠내기 영역도 「계산할 수 없어요」', { c: bad.card.slice(0, 60), s: bad.split.slice(0, 60) });

    await p.fill('#fxAmt', '1200*3+500'); await W(350);
    const good = await p.evaluate(() => ({ res: document.getElementById('fxResults').textContent.replace(/\s+/g, ' '), fxr: document.querySelectorAll('#fxResults .fxr').length, emH: document.getElementById('fxAmtErr').hidden, inv: document.getElementById('fxAmt').getAttribute('aria-invalid'), sfDis: document.getElementById('spFromFx').disabled }));
    ok(good.fxr > 0 && /₩/.test(good.res) && good.emH && good.inv === 'false' && good.sfDis === false, '[4] 올바른 수식(1200*3+500) → 정상 계산·오류 해제·지출 연계 복구', good);
    await p.fill('#fxAmt', ''); await W(300);
    const empty = await p.evaluate(() => ({ emH: document.getElementById('fxAmtErr').hidden, res: document.getElementById('fxResults').textContent.replace(/\s+/g, ' '), fxr: document.querySelectorAll('#fxResults .fxr').length, card: document.getElementById('fxCardOut').textContent }));
    ok(empty.emH && empty.fxr > 0 && !/계산할 수 없어요/.test(empty.res) && /위에서 금액을 넣으면 계산됩니다/.test(empty.card), '[4] 빈 칸은 오류가 아니라 안내(기존과 같음)', { r: empty.res.slice(0, 80), c: empty.card.slice(0, 60) });
    await ctx.close();
  }
  {
    /* 홈 빠른 환율 */
    const { ctx, p } = await fresh('#home');
    if (await p.isVisible('#v362More')) { await p.click('#v362More'); await W(200); }
    await p.fill('#qfxAmt', 'abc'); await W(300);
    const q = await p.evaluate(() => ({ out: document.getElementById('qfxOut').textContent.trim(), err: document.getElementById('qfxOut').classList.contains('is-err'), title: document.getElementById('qfxOut').getAttribute('title') }));
    ok(q.out === '계산할 수 없어요' && q.err && q.title === FX_ERR_MSG, '[4] 홈 빠른 환율 abc → 「계산할 수 없어요」(₩0 아님)', q);
    await p.fill('#qfxAmt', '1000'); await W(300);
    const q2 = await p.evaluate(() => ({ out: document.getElementById('qfxOut').textContent.trim(), err: document.getElementById('qfxOut').classList.contains('is-err') }));
    ok(/₩/.test(q2.out) && !q2.err, '[4] 홈 빠른 환율 올바른 값 → 정상 원화 금액', q2);
    await ctx.close();
  }
  {
    /* 빠른 환율 시트 */
    const { ctx, p } = await fresh('#safe');
    await p.click('.nav-more'); await W(150); await p.click('[data-am-a="qfx"]'); await W(300);
    await p.fill('#qsFxAmt', 'abc'); await W(300);
    const q = await p.evaluate(() => ({ krw: document.getElementById('qsFxKrw').textContent.trim(), rate: document.getElementById('qsFxRate').textContent.trim() }));
    ok(q.krw === '계산할 수 없어요' && /올바른 계산식/.test(q.rate), '[4] 빠른 환율 시트 abc → 「계산할 수 없어요」 + 입력 안내', q);
    await p.fill('#qsFxAmt', '10000'); await W(300);
    const q2 = await p.evaluate(() => document.getElementById('qsFxKrw').textContent.trim());
    ok(/₩\s?[\d,]{5,}/.test(q2), '[4] 빠른 환율 시트 올바른 값 → 원화 금액', q2);
    await ctx.close();
  }

  /* ── [5] 외부 번역 경고 ───────────────────────────────── */
  {
    /* 이 크롬은 Translator API가 있을 수 있어 기기 내장 번역이 없는 상황을 만든다(동의 전 안내 상자 확인) */
    const { ctx, p } = await fresh('#talk', { init: () => { try { Object.defineProperty(window, 'Translator', { value: undefined, configurable: true }); } catch (e) { /* noop */ } } });
    const w = await p.evaluate(() => {
      const pw = document.getElementById('trPrivWarn');
      const ck = document.getElementById('trConsent');
      return { pwVis: !!(pw && pw.offsetParent), pw: pw ? pw.textContent.replace(/\s+/g, ' ').trim() : '', desc: document.getElementById('trText').getAttribute('aria-describedby'), ck: ck ? ck.closest('label').textContent.replace(/\s+/g, ' ').trim() : '' };
    });
    ok(w.pwVis && /이름·여권번호·카드번호, 약 이름·진단명·처방 등 개인정보와 건강정보는 넣지 마세요/.test(w.pw) && /전송될 수 있어요/.test(w.pw), '[5] 번역 입력창 앞 경고 — 개인정보·건강정보 금지 + 외부 전송', w.pw);
    ok(w.desc === 'trPrivWarn', '[5] 번역 입력칸이 경고를 aria-describedby로 가리킨다', w.desc);
    ok(/이름·여권번호·카드번호, 약 이름·진단명·처방 등 개인정보와 건강정보는 넣지 마세요/.test(w.ck) && /외부 번역을 켜면 입력한 문장이 번역 서비스\(MyMemory\)에 전송될 수 있어요/.test(w.ck), '[5] 번역 서버 사용 체크박스 문구가 privacy.html과 일치', w.ck);
    await p.fill('#trText', '화장실은 어디예요?'); await p.click('#trGo'); await W(700);
    const out = await p.evaluate(() => document.getElementById('trOut').textContent.replace(/\s+/g, ' ').trim());
    ok(/외부 번역을 켜면 입력한 문장이 번역 서비스\(MyMemory\)에 전송될 수 있어요/.test(out) && /약 이름·진단명·처방 등 개인정보와 건강정보는 넣지 마세요/.test(out), '[5] 동의 전 안내 상자에도 같은 전송·건강정보 경고', out.slice(0, 200));
    await ctx.close();
  }

  /* ── [6] 항공 예시 계산 안내 · 레이아웃 ───────────────── */
  {
    const { ctx, p } = await fresh('#flight');
    const f = await p.evaluate(() => {
      const n = document.getElementById('flightDemoNote'), v = document.getElementById('flightVerdict');
      return {
        txt: n ? n.textContent.replace(/\s+/g, ' ').trim() : '', vis: !!(n && n.offsetParent),
        before: !!(n && v && (n.compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING)),
        verdict: v ? v.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '', ov: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(f.txt === '예시 계산입니다. 실제 항공권 가격과 환율·수수료는 직접 확인해 주세요.' && f.vis, '[6] 항공 총액 결과 상단에 예시 계산 안내', f.txt);
    ok(f.before && !/불러오는 중/.test(f.verdict), '[6] 안내가 결과(#flightVerdict)보다 위에 있고 결과가 계산됨', f.verdict);
    ok(f.ov <= 0, '[6] 390px 항공 화면 가로 넘침 0', f.ov);
    await p.click('[data-share="flight"]'); await W(350);
    const sh = await p.evaluate(() => { const sh = document.getElementById('sheet'); const ta = document.getElementById('sheetText'); return { open: sh && !sh.hidden, txt: ta ? ta.value.replace(/\s+/g, ' ') : '' }; });
    ok(sh.open && /예시 계산입니다\. 실제 항공권 가격과 환율·수수료는 직접 확인해 주세요\./.test(sh.txt), '[6] 항공 결과 공유·복사 문구에도 예시 계산 안내', sh.txt.slice(0, 160));
    await p.keyboard.press('Escape'); await W(200);
    await ctx.close();
  }
  {
    /* 390 약 판정 화면 44px 터치(새 범위 버튼 포함) · 가로 넘침 0 */
    const { ctx, p } = await fresh('#safe');
    const r = await p.evaluate(() => {
      const small = [...document.querySelectorAll('#mkCard button, #mkCard a, #mkCard summary, #mkCard input, #mkCard select')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && e.offsetParent !== null && (b.height < 44 || b.width < 44); }).map(e => [e.tagName, (e.dataset.mkscope || e.id || e.innerText || '').slice(0, 20), Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]);
      return { small, ov: document.documentElement.scrollWidth - innerWidth };
    });
    ok(r.small.length === 0, '[6] 390px #mkCard 터치 요소 44px 미만 0(범위 버튼 포함)', r.small.slice(0, 6));
    ok(r.ov <= 0, '[6] 390px 약 판정 화면 가로 넘침 0', r.ov);
    await ctx.close();
  }

  /* ── [7] 버전 v3.7.7 ──────────────────────────────────── */
  {
    const { ctx, p } = await fresh('#fx');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(v.app === '3.7.7' && v.brand === 'v3.7.7' && /파워J 여행 콘솔 v3\.7\.7/.test(v.foot), '[7] APP_VER·헤더·푸터 v3.7.7', v);
    ok(/const VERSION = 'v3\.7\.7';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw) && /callback\.js\?v=377/.test(cb), '[7] sw.js VERSION v3.7.7(캐시 pjtc-v3.7.7) · callback ?v=377');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = (await p.textContent('#sheetBody')).replace(/\s+/g, ' ');
    const b377 = sheet.slice(sheet.indexOf('— v3.7.7 —'), sheet.indexOf('— v3.7.6 —'));
    ok(b377.length > 0 && /이번 약만 다른 나라 기준으로 확인/.test(b377) && /og-image/.test(b377) && /no-referrer/.test(b377) && /44px/.test(b377), '[7] 새 기능 안내에 v3.7.7 항목', b377.slice(0, 200));
    ok(/— v3\.7\.6 —/.test(sheet) && /확인 필요/.test(sheet) && /계산할 수 없어요/.test(sheet) && /진단명·처방/.test(sheet), '[7] 새 기능 안내에 v3.7.6 항목 유지', sheet.slice(0, 120));
    await p.keyboard.press('Escape'); await W(200);
    await ctx.close();
  }

  ok(errs.length === 0, '[1~7] 페이지 오류 0', errs.slice(0, 5));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
