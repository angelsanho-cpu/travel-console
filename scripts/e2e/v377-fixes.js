/* v3.7.7 품질 보강 패치 회귀 테스트 (2026-12-31)
   [1] 버전·캐시 v3.7.7(현재 v3.7.9) · 새 기능 안내 · callback ?v=377(현재 378)
   [2] OG 이미지(og-image.png·rx-og.png) 1200×630 · 150KB 이하 · 메타 연결
   [3] Referrer no-referrer — 모든 HTML(방침·약관·rx·offline·약국 랜딩·콜백)
   [4] privacy/terms 개정 v3.7.7 · 2026-12-31 바뀐 내용 · 예전 v3.7.1 이력 유지
   [5] 390/1280 항공 입력 스테퍼 44px 이상 · 가로 넘침 0
   [6] 밝은 테마 btn-soft 대비 4.5:1 이상(돌발 패널 포함) · 다크 테마도 4.5:1
   [7] 키보드 focus-visible 링(범위 버튼·나라 선택) · axe heading-order 0(disrupt)
   [8] 외부 번역 경고·건강정보 금지 문구 · 번역 서버 기본 OFF
   [9] 페이지 오류 0 */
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

function pngInfo(buf) {
  if (buf.length < 24) return null;
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((v, i) => buf[i] === v)) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), size: buf.length };
}
let AXE = '';
try { AXE = fs.readFileSync(process.env.AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8'); } catch (e) { AXE = ''; }

(async () => {
  const { s, base } = await startServer();
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errs = [];
  async function fresh(hash, opts) {
    opts = opts || {};
    const w = opts.w || 390;
    const ctx = await b.newContext({ viewport: { width: w, height: opts.h || 844 }, isMobile: w < 600, hasTouch: w < 600, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: opts.theme || 'light' });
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
    if (opts.theme) { await p.evaluate(t => document.documentElement.setAttribute('data-theme', t), opts.theme); await W(200); }
    return { ctx, p };
  }
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const head = index.slice(0, index.indexOf('</head>'));

  /* ── [1] 버전·캐시 ─────────────────────────────────────── */
  {
    const { ctx, p } = await fresh('#safe');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(v.app === '3.7.9' && v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[1] APP_VER·헤더·푸터 v3.7.7', v);
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[1] sw.js VERSION v3.7.7 → 캐시 pjtc-v3.7.9', '');
    ok(/callback\.js\?v=379/.test(cb), '[1] 로그인 콜백 스크립트 ?v=377', '');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    const b377 = sheet.slice(sheet.indexOf('— v3.7.7 —'), sheet.indexOf('— v3.7.6 —'));
    ok(b377.length > 0 && /이번 약만 다른 나라 기준으로 확인/.test(b377) && /og-image/.test(b377) && /no-referrer/.test(b377) && /44px/.test(b377) && /스테퍼|한 줄로 정리/.test(b377), '[1] 새 기능 안내 — v3.7.7 항목', b377.slice(0, 240));
    await ctx.close();
  }

  /* ── [2] OG 이미지 ─────────────────────────────────────── */
  {
    const og = pngInfo(fs.readFileSync(path.join(ROOT, 'og-image.png')));
    const rx = pngInfo(fs.readFileSync(path.join(ROOT, 'rx-og.png')));
    ok(og && og.w === 1200 && og.h === 630, '[2] og-image.png 1200×630 PNG', og);
    ok(og && og.size <= 150 * 1024, '[2] og-image.png 150KB 이하', og && og.size);
    ok(rx && rx.w === 1200 && rx.h === 630 && rx.size <= 150 * 1024, '[2] rx-og.png 1200×630 · 150KB 이하', rx);
    ok(og && og.size < 224389, '[2] 새 og-image.png가 이전(224KB)보다 가볍다', og && og.size);
    const headRx = fs.readFileSync(path.join(ROOT, 'rx/index.html'), 'utf8');
    ok(/property="og:image" content="https:\/\/angelsanho-cpu\.github\.io\/travel-console\/og-image\.png"/.test(head)
      && /property="og:image:width" content="1200"/.test(head) && /property="og:image:height" content="630"/.test(head)
      && /name="twitter:image" content="https:\/\/angelsanho-cpu\.github\.io\/travel-console\/og-image\.png"/.test(head), '[2] head og:image·twitter:image → og-image.png · 1200×630');
    ok(/property="og:image" content="https:\/\/angelsanho-cpu\.github\.io\/travel-console\/rx-og\.png"/.test(headRx), '[2] rx/index.html og:image → rx-og.png');
    const alt = (head.match(/property="og:image:alt" content="([^"]+)"/) || [])[1] || '';
    ok(/약 반입 판정/.test(alt) && /일본/.test(alt) && /콘택콜드/.test(alt) && !/15개국|타이레놀|개인 사용량 가능/.test(alt), '[2] og:image:alt — 일본 기준·콘택콜드, 옛 표현 없음', alt);
  }

  /* ── [3] Referrer no-referrer ──────────────────────────── */
  {
    const pages = ['index.html', 'privacy.html', 'terms.html', 'rx/index.html', 'offline.html', 'japan-medicine/index.html', 'auth/callback.html'];
    const bad = [];
    for (const f of pages) {
      const s = fs.readFileSync(path.join(ROOT, f), 'utf8');
      if (!/<meta name="referrer" content="no-referrer">/.test(s) || /strict-origin-when-cross-origin/.test(s)) bad.push(f);
    }
    ok(bad.length === 0, '[3] 모든 페이지에 <meta name="referrer" content="no-referrer"> · strict-origin 없음', bad);
    const gen = fs.readFileSync(path.join(ROOT, 'scripts/gen_country_page.js'), 'utf8');
    ok(/<meta name="referrer" content="no-referrer">/.test(gen), '[3] 약국 랜딩 생성기(gen_country_page.js)도 no-referrer');
    ok(/connect-src https:\/\/api\.mymemory\.translated\.net https:\/\/dvguhjohruxjlynysams\.supabase\.co/.test(head) && !/referrer/i.test(index.slice(0, 4000).replace(/<meta name="referrer"[^>]+>/, '')), '[3] CSP connect-src는 번역·계정 서버 두 곳 그대로');
  }

  /* ── [4] privacy / terms v3.7.7(현재 개정 v3.7.9) ───── */
  {
    const pv = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    const tm = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
    ok(/시행일 2026년 12월 26일/.test(pv) && /개정 v3\.7\.9 \(2026-12-31\)/.test(pv), '[4] privacy.html — 시행일 2026-12-26 유지 · 개정 v3.7.9 (2026-12-31)');
    ok(/시행일 2026년 12월 26일/.test(tm) && /개정 v3\.7\.9 \(2026-12-31\)/.test(tm), '[4] terms.html — 시행일 2026-12-26 유지 · 개정 v3.7.9 (2026-12-31)');
    ok(/2026-12-31 \(v3\.7\.7\)/.test(pv) && /no-referrer/.test(pv) && /새로 수집·저장하는 정보는 없습니다/.test(pv), '[4] privacy.html 바뀐 내용 — 2026-12-31 (v3.7.7) no-referrer · 새 수집 없음');
    ok(/2026-12-26 \(v3\.7\.1\)/.test(pv) && /v3\.7\.1/.test(tm), '[4] 이전 개정 이력(v3.7.1) 유지');
    ok(/v3\.7\.7/.test(plain(pv.match(/<li><b>바뀐 내용<\/b> — 2026-12-31[^<]*(?:<(?!\/li>)[^<]*)*/)?.[0] || '')) || /v3\.7\.7/.test(pv), '[4] v3.7.7 개정 줄 존재');
  }

  /* ── [5] 항공 스테퍼 44px (390·1280) ─────────────────── */
  for (const w of [390, 1280]) {
    const { ctx, p } = await fresh('#flight', { w, h: w < 600 ? 844 : 800 });
    const r = await p.evaluate(() => {
      const ids = ['pax', 'bags', 'fullDays'];
      return {
        steppers: ids.map(id => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return { id, w: Math.round(b.width), h: Math.round(b.height) }; }),
        btns: [...document.querySelectorAll('.stepper button')].slice(0, 6).map(e => Math.round(e.getBoundingClientRect().height)),
        ov: document.documentElement.scrollWidth - innerWidth
      };
    });
    ok(r.steppers.every(x => x.w >= 44 && x.h >= 44), '[5] ' + w + 'px 항공 스테퍼 입력칸 44px 이상(찌그러짐 0)', r.steppers);
    ok(r.btns.every(h => h >= 44), '[5] ' + w + 'px 스테퍼 −/+ 버튼 44px 이상', r.btns);
    ok(r.ov <= 0, '[5] ' + w + 'px 항공 화면 가로 넘침 0', r.ov);
    await ctx.close();
  }

  /* ── [6] 대비 4.5:1 (btn-soft · 범위 버튼 라벨) ──────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh('#disrupt', { theme });
    const r = await p.evaluate(() => {
      const parse = c => { if (/^color\(srgb/.test(c)) { const m = (c.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0] * 255, g: m[1] * 255, b: m[2] * 255, a: m.length > 3 ? m[3] : 1 }; } const m = (c.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
      const effBg = el => { const chain = []; let n = el; while (n && n.nodeType === 1) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a > 0) chain.push(c); if (c.a >= 0.999) break; n = n.parentElement; } let acc = { r: 255, g: 255, b: 255, a: 1 }; for (let i = chain.length - 1; i >= 0; i--) acc = over(chain[i], acc); return acc; };
      const one = el => { const fg = parse(getComputedStyle(el).color); const bg = effBg(el); const e = fg.a < 1 ? over(fg, bg) : fg; const L1 = lum(e), L2 = lum(bg); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; };
      const pick = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth && e.offsetHeight).map(one);
      return { btnSoft: pick('#panel-disrupt .btn-soft'), dis: pick('#panel-disrupt .btn-primary') };
    });
    ok(r.btnSoft.length >= 1 && r.btnSoft.every(x => x >= 4.5), '[6] ' + theme + ' 돌발 패널 btn-soft 대비 4.5:1 이상', r.btnSoft);
    ok(r.dis.length >= 1 && r.dis.every(x => x >= 4.5), '[6] ' + theme + ' 돌발 패널 btn-primary 대비 4.5:1 이상', r.dis);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh('#safe', { theme: 'light' });
    const r = await p.evaluate(() => {
      const parse = c => { if (/^color\(srgb/.test(c)) { const m = (c.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0] * 255, g: m[1] * 255, b: m[2] * 255, a: m.length > 3 ? m[3] : 1 }; } const m = (c.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      const over = (t, b) => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
      const effBg = el => { const chain = []; let n = el; while (n && n.nodeType === 1) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a > 0) chain.push(c); if (c.a >= 0.999) break; n = n.parentElement; } let acc = { r: 255, g: 255, b: 255, a: 1 }; for (let i = chain.length - 1; i >= 0; i--) acc = over(chain[i], acc); return acc; };
      const one = el => { const fg = parse(getComputedStyle(el).color); const bg = effBg(el); const e = fg.a < 1 ? over(fg, bg) : fg; const L1 = lum(e), L2 = lum(bg); return Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100; };
      return { warn: one(document.getElementById('mkCountryWarn')), scopeBtns: [...document.querySelectorAll('#mkScope button')].map(one), lbl: one(document.getElementById('mkScopeLbl')), lblTxt: document.getElementById('mkScopeLbl').textContent, scopeH: [...document.querySelectorAll('#mkScope button')].map(e => Math.round(e.getBoundingClientRect().height)) };
    });
    ok(r.warn >= 4.5 && r.scopeBtns.every(x => x >= 4.5) && r.lbl >= 4.5, '[6] light 범위 안내 라벨·경고·버튼 글자 대비 4.5:1 이상', r);
    ok(r.scopeH.length === 2 && r.scopeH.every(h => h >= 44), '[6] light 범위 버튼 44px 이상', r.scopeH);
    await ctx.close();
  }

  /* ── [7] focus-visible · heading-order ─────────────── */
  {
    const { ctx, p } = await fresh('#safe', { theme: 'light' });
    /* 키보드 포커스로 범위 버튼에 도달 → outline/box-shadow 링이 보인다 */
    await p.evaluate(() => { const b = document.querySelector('#mkScope button[data-mkscope="only"]'); b.focus(); });
    await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await W(150);
    const f = await p.evaluate(() => {
      const e = document.activeElement; const cs = getComputedStyle(e);
      const ow = parseFloat(cs.outlineWidth) || 0;
      const sibling = e.matches('input') && e.nextElementSibling ? getComputedStyle(e.nextElementSibling) : null;
      return { tag: e.tagName, key: e.dataset ? e.dataset.mkscope : '', fv: e.matches(':focus-visible'), outline: cs.outlineStyle !== 'none' && ow >= 2, shadow: cs.boxShadow && cs.boxShadow !== 'none' && !/rgba?\([^)]*,\s*0\)/.test(cs.boxShadow), sib: sibling ? (sibling.outlineStyle !== 'none' || sibling.boxShadow !== 'none') : false };
    });
    ok(f.fv && (f.outline || f.shadow || f.sib), '[7] 키보드 focus-visible 링이 범위 버튼에 보인다', f);
    await p.evaluate(() => document.getElementById('mkCountry').focus());
    const f2 = await p.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { fv: e.matches(':focus-visible'), ow: parseFloat(cs.outlineWidth) || 0, os: cs.outlineStyle, bs: cs.boxShadow, bc: cs.borderColor }; });
    ok(f2.fv && ((f2.os !== 'none' && f2.ow >= 2) || (f2.bs && f2.bs !== 'none')), '[7] 나라 선택 select에 포커스 표시(테두리·링) 보인다', f2);
    await ctx.close();
  }
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh('#disrupt', { theme });
    if (AXE) {
      await p.addScriptTag({ content: AXE });
      const v = await p.evaluate(async () => {
        const res = await axe.run(document.getElementById('panel-disrupt'), { runOnly: { type: 'rule', values: ['heading-order'] }, resultTypes: ['violations'] });
        return res.violations.map(x => x.id + ':' + x.nodes.length);
      });
      ok(v.length === 0, '[7] ' + theme + ' 돌발 패널 heading-order 위반 0', v);
    } else ok(true, '[7] ' + theme + ' axe 없음 — heading-order 검사 SKIP');
    const h = await p.evaluate(() => [...document.querySelectorAll('#b9Plans h3.rp-h')].length);
    ok(h >= 1, '[7] ' + theme + ' 재편 3안 제목은 h3(.rp-h)', h);
    await ctx.close();
  }

  /* ── [8] 번역 경고·기본 OFF ─────────────────────────── */
  {
    const { ctx, p } = await fresh('#talk');
    const r = await p.evaluate(() => ({ warn: (document.getElementById('trPrivWarn') || {}).textContent || '', consent: !!(document.getElementById('trConsent') || {}).checked, consentTxt: (document.getElementById('trConsent') || {}).parentElement ? document.getElementById('trConsent').parentElement.textContent.replace(/\s+/g, ' ').trim() : '' }));
    ok(/약 이름·진단명·처방/.test(r.warn) && /MyMemory/.test(r.warn) && /전송/.test(r.warn), '[8] 번역 입력 전 경고 — 개인정보·건강정보 금지 + MyMemory 전송', r.warn.slice(0, 120));
    ok(r.consent === false, '[8] 번역 서버 사용 체크박스 기본 OFF', r.consent);
    ok(/약 이름·진단명·처방|건강정보/.test(r.consentTxt), '[8] 번역 서버 체크 문구에도 건강정보 금지', r.consentTxt.slice(0, 120));
    await ctx.close();
  }

  ok(errs.length === 0, '[1~9] 페이지 오류 0', errs.slice(0, 5));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
