/* v3.7.8 폴드7 최종 감사 P2 UX 보강 회귀 테스트 (2026-12-31)
   [1] 버전·캐시 v3.7.8 · 새 기능 안내 · callback ?v=378
   [2] 390·360 가로 칩 줄 스크롤 힌트 — 처음 is-more·페이드·› 표시 → 끝까지 스크롤 시 숨김 → 되돌리면 재표시 · 가로 넘침 0 · 칩 44px
   [3] 1280 넓은 화면 — 칩이 다 들어가 힌트 없음
   [4] 탭 전환(#home → 약 확인) 뒤에도 힌트 상태 갱신
   [5] 약 확인 범위 안내 한 줄 카피(기본·함께 변경) 360/390 · aria-describedby · 대비 4.5:1 · 힌트 › 대비
   [6] 페이지 오류 0 */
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
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* 본문 글자 대비 계산 — v377-fixes와 같은 식 */
const CONTRAST_FN = `(() => {
  const parse = c => { if (/^color\\(srgb/.test(c)) { const m = (c.match(/[\\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0] * 255, g: m[1] * 255, b: m[2] * 255, a: m.length > 3 ? m[3] : 1 }; } const m = (c.match(/[\\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
  const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const effBg = el => { const chain = []; let n = el; while (n && n.nodeType === 1) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a > 0) chain.push(c); if (c.a >= 0.999) break; n = n.parentElement; } let acc = { r: 255, g: 255, b: 255, a: 1 }; for (let i = chain.length - 1; i >= 0; i--) acc = over(chain[i], acc); return acc; };
  const one = el => { const fg = parse(getComputedStyle(el).color); const bg = effBg(el); const e = fg.a < 1 ? over(fg, bg) : fg; const L1 = lum(e), L2 = lum(bg); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; };
  window.__tcContrast = one;
})();`;

(async () => {
  const { s, base } = await startServer();
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errs = [];
  async function fresh(hash, opts) {
    opts = opts || {};
    const w = opts.w || 390;
    const ctx = await b.newContext({ viewport: { width: w, height: opts.h || (w < 600 ? 800 : 900) }, isMobile: w < 600, hasTouch: w < 600, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: opts.theme || 'light' });
    await ctx.route(SUPA + '/**', route => {
      const m = route.request().method();
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(base + (hash || ''), { waitUntil: 'load' }).catch(async () => { await W(300); await p.goto(base + (hash || ''), { waitUntil: 'load' }); });
    await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
    await W(600);
    if (opts.theme) { await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), opts.theme); await W(250); }
    return { ctx, p };
  }
  const hintState = p => p.evaluate(() => {
    const wrap = document.getElementById('safeJumpWrap'), sc = wrap && wrap.querySelector('.safe-jump'), cue = wrap && wrap.querySelector('.hscroll-cue');
    if (!wrap || !sc || !cue) return null;
    const cs = getComputedStyle(cue), scs = getComputedStyle(sc);
    const chips = [...sc.querySelectorAll('.chip')].map(c => Math.round(c.getBoundingClientRect().height));
    const cr = cue.getBoundingClientRect(), sr = sc.getBoundingClientRect();
    return {
      more: wrap.classList.contains('is-more'), scrollable: wrap.classList.contains('is-scrollable'),
      max: sc.scrollWidth - sc.clientWidth, sl: Math.round(sc.scrollLeft),
      cueVis: cs.visibility, cueOp: cs.opacity, cueHidden: cue.getAttribute('aria-hidden'), cuePE: cs.pointerEvents,
      cueInRight: cr.right <= sr.right + 1 && cr.left >= sr.right - 40,
      cueSize: Math.round(cr.width) + 'x' + Math.round(cr.height),
      mask: (scs.maskImage && scs.maskImage !== 'none') ? scs.maskImage : (scs.webkitMaskImage || 'none'),
      fade: /linear-gradient/.test((scs.maskImage && scs.maskImage !== 'none') ? scs.maskImage : (scs.webkitMaskImage || 'none')),
      chips, docOv: document.documentElement.scrollWidth - innerWidth,
      dataOn: wrap.dataset.hscrollOn || ''
    };
  });

  /* ── [1] 버전·캐시 ─────────────────────────────────────── */
  {
    const { ctx, p } = await fresh('#safe');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(v.app === '3.7.9' && v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[1] APP_VER·헤더·푸터 v3.7.9', v);
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw.replace(/\s+/g, ' ')), '[1] sw.js VERSION v3.7.9 → 캐시 pjtc-v3.7.9', '');
    ok(/callback\.js\?v=379/.test(cb), '[1] 로그인 콜백 스크립트 ?v=379', '');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    const b378 = sheet.slice(sheet.indexOf('— v3.7.8 —'), sheet.indexOf('— v3.7.7 —'));
    ok(b378.length > 0 && /한 줄/.test(b378) && /이번 약만 확인/.test(b378) && /(가로|페이드|›)/.test(b378), '[1] 새 기능 안내 — v3.7.8 항목', b378.slice(0, 240));
    const b377 = sheet.slice(sheet.indexOf('— v3.7.7 —'), sheet.indexOf('— v3.7.6 —'));
    ok(b377.length > 0 && /이번 약만 다른 나라 기준으로 확인/.test(b377), '[1] 이전 v3.7.7 항목 유지', b377.slice(0, 120));
    await ctx.close();
  }

  /* ── [2] 390·360 스크롤 힌트 표시 → 끝에서 숨김 → 되돌리면 재표시 ── */
  for (const w of [390, 360]) {
    const { ctx, p } = await fresh('#safe', { w });
    const s0 = await hintState(p);
    ok(s0 && s0.scrollable && s0.max > 100 && s0.more === true, '[2] ' + w + 'px 처음 — 가로 넘침 있음 · is-more 표시', s0);
    ok(s0 && s0.cueVis === 'visible' && s0.cueOp === '1' && s0.cueHidden === 'true' && s0.cuePE === 'none', '[2] ' + w + 'px 처음 — › 힌트 보임 · aria-hidden · 탭 안 가로챔', s0);
    ok(s0 && s0.fade && /46px/.test(s0.mask) && s0.cueInRight, '[2] ' + w + 'px 처음 — 오른쪽 46px 페이드 마스크 · 힌트가 오른쪽 가장자리', s0 && { mask: s0.mask, inR: s0.cueInRight });
    ok(s0 && s0.chips.length === 8 && s0.chips.every(h => h >= 44), '[2] ' + w + 'px 칩 8개 모두 터치 44px 이상', s0 && s0.chips);
    ok(s0 && s0.docOv <= 0, '[2] ' + w + 'px 페이지 가로 넘침 0', s0 && s0.docOv);
    /* 끝까지 스크롤 → 페이드·› 사라짐 */
    await p.evaluate(() => { const sc = document.querySelector('#safeJumpWrap .safe-jump'); sc.scrollLeft = sc.scrollWidth; });
    await W(350);
    const s1 = await hintState(p);
    ok(s1 && s1.sl >= s1.max - 2 && s1.more === false && s1.cueVis === 'hidden' && s1.cueOp === '0' && !s1.fade, '[2] ' + w + 'px 끝까지 스크롤 — is-more·페이드·› 모두 사라짐', s1);
    /* 다시 왼쪽 끝으로 → 힌트 복귀 */
    await p.evaluate(() => { const sc = document.querySelector('#safeJumpWrap .safe-jump'); sc.scrollLeft = 0; });
    await W(350);
    const s2 = await hintState(p);
    ok(s2 && s2.more === true && s2.cueVis === 'visible' && s2.fade, '[2] ' + w + 'px 다시 왼쪽 끝 — 페이드·› 재표시', s2 && { more: s2.more, vis: s2.cueVis, fade: s2.fade });
    await ctx.close();
  }

  /* ── [3] 1280 넓은 화면 — 칩이 다 들어가 힌트 없음 ────── */
  {
    const { ctx, p } = await fresh('#safe', { w: 1280 });
    const s0 = await hintState(p);
    ok(s0 && s0.max <= 2 && !s0.more && s0.cueVis === 'hidden' && !s0.fade, '[3] 1280px — 가로 넘침 없음 · 힌트·페이드 없음', s0 && { max: s0.max, more: s0.more, vis: s0.cueVis, fade: s0.fade });
    ok(s0 && s0.docOv <= 0, '[3] 1280px 가로 넘침 0', s0 && s0.docOv);
    await ctx.close();
  }

  /* ── [4] 탭 전환(#home → 약 확인) 뒤 힌트 갱신 ────────── */
  {
    const { ctx, p } = await fresh('#home', { w: 390 });
    const before = await hintState(p);
    ok(before && before.more === false && before.cueVis === 'hidden', '[4] 약 확인 탭이 숨겨진 동안에는 힌트 없음', before && { more: before.more, vis: before.cueVis });
    await p.click('.nav-btn[data-tab="safe"]'); await W(500);
    const after = await hintState(p);
    ok(after && after.more === true && after.cueVis === 'visible' && after.fade, '[4] 약 확인 탭으로 전환 → 힌트·페이드 표시', after && { more: after.more, vis: after.cueVis, fade: after.fade });
    await ctx.close();
  }

  /* ── [5] 범위 안내 한 줄 카피 · 대비 ─────────────────── */
  const ONLY_TXT = '이번 약만 확인 · 여행지·긴급번호는 그대로';
  const TRIP_TXT = '여행지·긴급번호·번역 언어가 함께 바뀝니다';
  for (const w of [390, 360]) {
    const { ctx, p } = await fresh('#safe', { w });
    const init = await p.evaluate(() => {
      const el = document.getElementById('mkCountryWarn'), cs = getComputedStyle(el), r = el.getBoundingClientRect();
      return { t: el.textContent.trim(), h: Math.round(r.height * 10) / 10, lh: parseFloat(cs.lineHeight), desc: document.getElementById('mkCountry').getAttribute('aria-describedby'), vis: !!(el.offsetWidth && el.offsetHeight), sw: el.scrollWidth - el.clientWidth, fz: parseFloat(cs.fontSize) };
    });
    ok(init.vis && init.t === ONLY_TXT, '[5] ' + w + 'px 기본 안내 문구 = ' + ONLY_TXT, init);
    ok(init.h <= init.lh * 1.35 && init.sw <= 0, '[5] ' + w + 'px 기본 안내 1줄(≤1.35줄) · 넘침 없음', init);
    ok(init.desc === 'mkCountryWarn' && init.fz >= 14, '[5] ' + w + 'px 나라 select가 안내를 aria-describedby로 가리킴 · 글자 14px 이상', init);
    await p.click('#mkScope button[data-mkscope="trip"]'); await W(250);
    const trip = await p.evaluate(() => {
      const el = document.getElementById('mkCountryWarn'), cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const bt = [...document.querySelectorAll('#mkScope button[data-mkscope]')].map(x => ({ t: x.textContent.trim(), p: x.getAttribute('aria-pressed'), h: Math.round(x.getBoundingClientRect().height) }));
      return { t: el.textContent.trim(), h: Math.round(r.height * 10) / 10, lh: parseFloat(cs.lineHeight), sw: el.scrollWidth - el.clientWidth, bt, scope: JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}').mk.scope };
    });
    ok(trip.t === TRIP_TXT && trip.scope === 'trip', '[5] ' + w + 'px 함께 변경 안내 문구 = ' + TRIP_TXT, trip);
    ok(trip.h <= trip.lh * 1.35 && trip.sw <= 0, '[5] ' + w + 'px 함께 변경 안내 1줄(≤1.35줄) · 넘침 없음', trip);
    ok(trip.bt.length === 2 && trip.bt[0].t === '이번 약만 다른 나라 기준으로 확인' && trip.bt[1].t === '여행 목적지도 함께 변경' && trip.bt[1].p === 'true' && trip.bt.every(x => x.h >= 44), '[5] ' + w + 'px 범위 버튼 2개·44px·aria-pressed 전환 유지', trip.bt);
    await ctx.close();
  }
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh('#safe', { w: 390, theme });
    await p.addScriptTag({ content: CONTRAST_FN }).catch(() => {});
    const r = await p.evaluate(() => {
      const one = window.__tcContrast;
      const warn = document.getElementById('mkCountryWarn'), cue = document.querySelector('#safeJumpWrap .hscroll-cue');
      const cueFg = getComputedStyle(cue).color, cueBg = getComputedStyle(cue).backgroundColor;
      const parse = c => { const m = (c.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0], g: m[1], b: m[2] }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      const A = lum(parse(cueFg)), B = lum(parse(cueBg));
      return { warn: one(warn), cue: Math.round(((Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05)) * 100) / 100, cueVis: getComputedStyle(cue).visibility };
    });
    ok(r.warn >= 4.5, '[5] ' + theme + ' 범위 안내 글자 대비 4.5:1 이상', r);
    ok(r.cueVis === 'visible' && r.cue >= 4.5, '[5] ' + theme + ' › 힌트 화살표 대비 4.5:1 이상', r);
    await ctx.close();
  }

  ok(errs.length === 0, '[6] 페이지 오류 0', errs.slice(0, 5));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
