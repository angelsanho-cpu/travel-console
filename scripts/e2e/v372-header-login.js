/* v3.7.2 상단 헤더 로그인 버튼 회귀 테스트 (2026-12-26)
   [1] 첫 화면 — 상단 헤더 오른쪽에 작은 「로그인」 버튼 1개 · 검색·전체와 같은 줄 · 44px 이상 · 글씨 14px · 헤더 두 줄 이내 · 가로 넘침 0
   [2] 누르면 기존 계정·기기 동기화 카드(#accountCard)가 바로 열리고 로그인 UI(동의·카카오·이메일)가 보인다 — 다른 탭에서 눌러도 홈으로 와서 열린다
   [3] 로그인한 상태 — 버튼이 「계정」으로 바뀌고, 누르면 계정 카드(지금 동기화·로그아웃)가 열린다
   [4] 숨김 — p-only · rx-mode · 인쇄 · share-only 에서는 헤더(로그인 버튼)를 숨긴다
   [5] 390 · 360 · 320 가로 넘침 0 · 버전 v3.7.2 · 페이지 오류 0 */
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
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 600)); } };
const W = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const { s, base } = await startServer();
  const URL = process.env.TC_URL || base;
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errs = [];
  async function fresh(hash, w, seed) {
    const ctx = await b.newContext({ viewport: { width: w || 390, height: 844 } });
    if (seed) await ctx.addInitScript(sd => { if (!sessionStorage.getItem('seeded')) { Object.keys(sd).forEach(k => localStorage.setItem(k, sd[k])); sessionStorage.setItem('seeded', '1'); } }, seed);
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(URL + (hash || '#home')).catch(async () => { await W(400); await p.goto(URL + (hash || '#home')); }); await W(700);
    return { ctx, p };
  }
  const hdInfo = p => p.evaluate(() => {
    const a = document.getElementById('hdAuth'), chips = document.querySelector('.head-chips'), head = document.querySelector('.app-head'), br = document.querySelector('.brand-row');
    const r = a ? a.getBoundingClientRect() : null, rc = chips.getBoundingClientRect(), rh = head.getBoundingClientRect();
    const fs = a ? parseFloat(getComputedStyle(a).fontSize) : 0;
    const vis = a ? !!(a.offsetParent) : false;
    const visBtns = [...chips.querySelectorAll('button')].filter(e => e.offsetParent).map(e => e.id);
    return {
      vis, txt: a ? a.textContent.trim() : '', h: r ? Math.round(r.height) : 0, w: r ? Math.round(r.width) : 0,
      top: r ? Math.round(r.top) : 0, right: r ? Math.round(r.right) : 0, bottom: r ? Math.round(r.bottom) : 0,
      fs, inChips: !!(a && chips.contains(a)), chipsRight: Math.round(rc.right), headH: Math.round(rh.height),
      brandRowH: Math.round(br.getBoundingClientRect().height), vh: innerHeight, iw: innerWidth,
      ov: document.documentElement.scrollWidth - innerWidth, scrollY: Math.round(scrollY),
      isLast: visBtns[visBtns.length - 1] === 'hdAuth', visBtns,
      loginCount: [...document.querySelectorAll('button,a')].filter(e => e.offsetParent && /^(로그인|계정)$/.test(e.textContent.trim())).length, headTop: Math.round(rh.top)
    };
  });

  /* [1] 첫 화면 헤더 로그인 버튼 */
  {
    const { ctx, p } = await fresh('#home');
    const h = await hdInfo(p);
    ok(h.vis && h.txt === '로그인', '[1] 첫 화면 헤더에 「로그인」 버튼 보임', h);
    ok(h.inChips && h.isLast, '[1] 헤더 버튼 줄 오른쪽 끝(검색·전체 다음)', h);
    ok(h.top >= 0 && h.bottom <= h.vh && h.bottom <= 200, '[1] 390×844 스크롤 0에서 첫 화면 안(y≤200)', h);
    ok(h.h >= 44 && h.w >= 44 && h.w <= 90, '[1] 터치 44px 이상 · 작은 버튼(폭 90px 이하)', h);
    ok(h.fs >= 14, '[1] 글씨 14px 이상', h.fs);
    ok(h.brandRowH <= 112, '[1] 헤더 두 줄 이내(높이 ≤112)', h.brandRowH);
    ok(h.ov <= 0, '[1] 390px 가로 넘침 0', h.ov);
    ok(h.loginCount === 1, '[1] 첫 화면에 「로그인」 진입 버튼은 이 1개뿐(중복 없음)', h.loginCount);
    await ctx.close();
  }

  /* [2] 누르면 기존 계정·기기 동기화 카드가 바로 열린다 */
  {
    const { ctx, p } = await fresh('#home');
    await p.click('#hdAuth'); await W(900);
    const r = await p.evaluate(() => {
      const c = document.getElementById('accountCard'), b = document.getElementById('acctBody');
      const rc = c.getBoundingClientRect();
      return { open: c.open, top: Math.round(rc.top), inView: rc.top < innerHeight && rc.bottom > 0, scrollY: Math.round(scrollY), hash: location.hash, home: !document.getElementById('panel-home').hidden,
        body: b.innerText.replace(/\s+/g, ' ').trim(),
        btns: [...b.querySelectorAll('[data-acct]')].map(x => x.dataset.acct),
        consent: !!b.querySelector('#acctConsent') };
    });
    ok(r.open && r.inView && r.home, '[2] 누르면 홈의 계정·기기 동기화 카드가 열리고 화면 안에 온다', r);
    ok(r.btns.indexOf('kakao') >= 0 && r.btns.indexOf('email-toggle') >= 0, '[2] 기존 로그인 UI 그대로 — 카카오·이메일 버튼', r.btns);
    ok(r.consent && /로그인하지 않아도/.test(r.body), '[2] 기존 계정 카드 내용(동의 체크·선택 안내)', r.body.slice(0, 80));
    await ctx.close();
  }

  /* [2-2] 다른 탭에서 눌러도 홈으로 와서 계정 카드가 열린다 */
  {
    const { ctx, p } = await fresh('#safe');
    await p.click('#hdAuth'); await W(1100);
    const r = await p.evaluate(() => {
      const c = document.getElementById('accountCard'), rc = c.getBoundingClientRect();
      return { open: c.open, home: !document.getElementById('panel-home').hidden, safe: !document.getElementById('panel-safe').hidden, hash: location.hash, inView: rc.top < innerHeight && rc.bottom > 0, scrollY: Math.round(scrollY) };
    });
    ok(r.home && !r.safe && r.hash === '#home' && r.open && r.inView, '[2-2] 다른 탭(약 확인)에서 눌러도 홈 탭의 계정 카드가 열린다', r);
    await ctx.close();
  }

  /* [3] 로그인한 상태 — 버튼이 「계정」으로 바뀐다 */
  {
    const now = Math.floor(Date.now() / 1000);
    const sess = JSON.stringify({ access_token: 'at-test', refresh_token: 'rt-test', expires_at: now + 7200, user: { id: '00000000-0000-4000-8000-000000000001', email: 'sanho@example.com', name: '산호', provider: 'kakao' }, at: Date.now() });
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('pjtc:auth', s); sessionStorage.setItem('seeded', '1'); } }, sess);
    const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS' };
    await ctx.route('**/dvguhjohruxjlynysams.supabase.co/**', route => {
      const req = route.request(); const m = req.method();
      if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      if (/\/rest\/v1\/travel_user_state/.test(req.url())) {
        if (m === 'GET') return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
        return route.fulfill({ status: 204, headers: CORS });
      }
      return route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, CORS), body: '[]' });
    });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('sess: ' + e.message));
    await p.goto(URL + '#home').catch(async () => { await W(400); await p.goto(URL + '#home'); }); await W(1200);
    const h = await hdInfo(p);
    ok(h.vis && h.txt === '계정', '[3] 로그인 상태면 버튼이 「계정」으로 바뀐다', h);
    ok(await p.evaluate(() => document.getElementById('hdAuth').classList.contains('is-on')), '[3] 로그인 상태 표시(is-on 클래스)', '');
    ok(h.ov <= 0 && h.w <= 90, '[3] 「계정」 버튼도 작게 · 넘침 0', h);
    await p.click('#hdAuth'); await W(900);
    const r = await p.evaluate(() => {
      const c = document.getElementById('accountCard'), b = document.getElementById('acctBody');
      return { open: c.open, body: b.innerText.replace(/\s+/g, ' ').trim(), btns: [...b.querySelectorAll('[data-acct]')].map(x => x.dataset.acct), sum: document.getElementById('acctSum').textContent };
    });
    ok(r.open && r.btns.indexOf('logout') >= 0 && r.btns.indexOf('now') >= 0 && /sanho@example\.com/.test(r.body) && /카카오 로그인/.test(r.body), '[3] 누르면 계정 카드 — 계정·지금 동기화·로그아웃', r.body.slice(0, 100));
    ok(/계정 저장 켜짐|동기화|대기/.test(r.sum) && !/로그인 안 함/.test(r.sum), '[3] 계정 카드 요약이 로그인 상태로 바뀐다', r.sum);
    await ctx.close();
  }

  /* [4] 숨김 — p-only · rx-mode · 인쇄 · share-only */
  {
    const { ctx, p } = await fresh('#home');
    const r = await p.evaluate(() => {
      const out = {};
      const a = document.getElementById('hdAuth');
      const vis = () => !!(a.offsetParent) && getComputedStyle(a).visibility !== 'hidden' && a.getBoundingClientRect().width > 0;
      const bd = document.body;
      bd.classList.add('p-only'); out.pOnly = vis(); bd.classList.remove('p-only');
      bd.classList.add('rx-mode'); out.rx = vis(); bd.classList.remove('rx-mode');
      bd.classList.add('share-only'); out.share = vis(); bd.classList.remove('share-only');
      return out;
    });
    ok(r.pOnly === false && r.rx === false && r.share === false, '[4] p-only · rx-mode · share-only 에서 로그인 버튼 숨김', r);
    await p.emulateMedia({ media: 'print' });
    const pr = await p.evaluate(() => getComputedStyle(document.querySelector('.head-chips')).display);
    ok(pr === 'none', '[4] 인쇄에서는 헤더 버튼(로그인 포함) 숨김', pr);
    await p.emulateMedia({ media: 'screen' });
    await ctx.close();
  }

  /* [5] 좁은 화면 넘침 0 · 버전 v3.7.2 */
  {
    for (const w of [360, 320]) {
      const { ctx, p } = await fresh('#home', w);
      const h = await hdInfo(p);
      ok(h.ov <= 0, '[5] ' + w + 'px 가로 넘침 0', h.ov);
      ok(h.vis && h.txt === '로그인' && h.h >= 44 && h.top >= 0 && h.bottom <= 220, '[5] ' + w + 'px 헤더 로그인 버튼 보임 · 44px · 첫 화면 안', h);
      await ctx.close();
    }
    const { ctx, p } = await fresh('#home');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    ok(v.app === '3.7.2' && v.ver === '3.7', '[5] APP_VER 3.7.2', v);
    ok(v.brand === 'v3.7.2' && /파워J 여행 콘솔 v3\.7\.2/.test(v.foot), '[5] 헤더·푸터 v3.7.2', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.2';/.test(sw), '[5] sw.js 캐시 키 v3.7.2', '');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = (await p.textContent('#sheetBody')).replace(/\s+/g, ' ');
    ok(/— v3\.7\.2 —/.test(sheet) && /로그인/.test(sheet) && /헤더/.test(sheet), '[5] 새 기능 안내에 v3.7.2 항목', sheet.slice(0, 140));
    await p.keyboard.press('Escape'); await W(200);
    await ctx.close();
  }

  ok(errs.length === 0, '[1~5] 페이지 오류 0', errs.slice(0, 3));
  await b.close();
  s.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
