/* v3.5.4 불안정한 인터넷 흉내 테스트
   먼저: python3 -m http.server 8766 --bind 127.0.0.1 &
   - 앱 문서·자산·번역 서버 요청을 무작위로 abort 30% / 5xx 15% / 0.5~1.5초 지연 20% / 응답만 끊김 15%
   - 중간에 오프라인 3번, 동작 15~20회 뒤 정상화
   - 확인: 저장 상태 = 화면, id 중복 0, 빠짐 0, JS 오류 0, 앱이 매번 열림
   SEEDS=1,2,3 으로 조합 지정 가능(기본 8개) */
const { chromium } = require('playwright');
const BASE = process.env.TC_BASE || 'http://127.0.0.1:8766/';
const SEEDS = (process.env.SEEDS || '1,2,3,4,5,6,7,8').split(',').map(Number);
const MM = 'https://api.mymemory.translated.net/';

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

async function runSeed(b, seed) {
  const R = rng(seed * 7919);
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
  const p = await ctx.newPage();
  const errs = [], fails = [], stats = { abort: 0, s5: 0, delay: 0, cut: 0, ok: 0 };
  p.on('pageerror', e => errs.push(e.message));
  let chaos = false;
  const decide = () => { const x = R(); return x < 0.30 ? 'abort' : x < 0.45 ? 's5' : x < 0.65 ? 'delay' : x < 0.80 ? 'cut' : 'ok'; };
  /* 가짜 번역 서버 */
  await ctx.route(MM + '**', async route => {
    const q = new URL(route.request().url()).searchParams.get('q') || '';
    const body = JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'T:' + q } });
    const d = chaos ? decide() : 'ok'; stats[d]++;
    if (d === 'abort') return route.abort('failed');
    if (d === 's5') return route.fulfill({ status: [500, 502, 503][Math.floor(R() * 3)], body: 'err' });
    if (d === 'delay') await new Promise(r => setTimeout(r, 500 + R() * 1000));
    if (d === 'cut') return route.abort('connectionreset');
    return route.fulfill({ status: 200, contentType: 'application/json', body });
  });
  /* 앱 서버(문서·자산) */
  await ctx.route(BASE + '**', async route => {
    const d = chaos ? decide() : 'ok'; stats[d]++;
    if (d === 'abort') return route.abort('failed');
    if (d === 's5') return route.fulfill({ status: [500, 502, 503][Math.floor(R() * 3)], contentType: 'text/html', body: '<!doctype html><title>err</title>server error' });
    if (d === 'delay') await new Promise(r => setTimeout(r, 500 + R() * 1000));
    if (d === 'cut') { try { await route.fetch(); } catch (e) { /* noop */ } return route.abort('connectionreset'); }
    return route.continue();
  });

  await p.goto(BASE + 'index.html#home');
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  if (!(await p.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller)))) { await p.reload(); await p.waitForTimeout(1500); }
  await p.evaluate(() => { location.hash = '#talk'; });
  await p.waitForTimeout(200);
  if (!(await p.isChecked('#trConsent'))) await p.check('#trConsent');

  const model = []; /* 기대하는 약 이름 목록 */
  const appUp = async () => p.evaluate(() => !!(window.PJTC && document.getElementById('mkName')));
  const safe = async () => { await p.evaluate(() => { location.hash = '#safe'; }); await p.waitForTimeout(150); };
  chaos = true;
  const N = 15 + Math.floor(R() * 6);
  const offAt = new Set(); while (offAt.size < 3) offAt.add(1 + Math.floor(R() * (N - 2)));
  let offline = false, i = 0;
  for (; i < N; i++) {
    if (offAt.has(i)) { offline = !offline; await ctx.setOffline(offline); }
    const a = R();
    try {
      if (a < 0.35) { /* 약 추가 */
        await safe(); const name = '혼돈약' + seed + '-' + i;
        await p.fill('#mkName', name); await p.click('#mkAdd'); await p.waitForTimeout(120); model.push(name);
      } else if (a < 0.45 && model.length) { /* 약 삭제 */
        await safe(); const k = Math.floor(R() * model.length); const name = model[k];
        const id = await p.evaluate(n => { const m = (PJTC._v20 ? PJTC._v20().mk.meds : JSON.parse(localStorage.getItem('pjtc.v01.v20')).mk.meds).find(x => x.name === n); return m && m.id; }, name);
        if (id) { await p.click('[data-mkdel="' + id + '"]'); await p.waitForTimeout(120); model.splice(k, 1); }
      } else if (a < 0.55 && model.length) { /* 용량 입력 */
        await safe(); const box = p.locator('[data-mkdose]').first();
        if (await box.count()) { await box.fill('1정'); await box.blur(); }
      } else if (a < 0.72) { /* 번역 */
        await p.evaluate(() => { location.hash = '#talk'; }); await p.waitForTimeout(150);
        await p.fill('#trText', '물 주세요 ' + seed + '-' + i); await p.click('#trGo');
        await p.waitForFunction(() => document.getElementById('trGo').textContent === '번역하기', null, { timeout: 15000 });
      } else if (a < 0.88) { /* 새로고침 — 서버가 흔들려도 앱이 열려야 */
        await p.reload({ timeout: 20000 }).catch(e => fails.push('reload ' + i + ': ' + e.message.split('\n')[0]));
        await p.waitForTimeout(400);
        if (!(await appUp())) fails.push('앱 안 열림 #' + i + (offline ? '(오프라인)' : ''));
      } else { /* 탭 이동 */
        const t = ['home', 'safe', 'talk', 'wallet'][Math.floor(R() * 4)];
        await p.evaluate(h => { location.hash = '#' + h; }, t); await p.waitForTimeout(100);
      }
    } catch (e) { fails.push('동작 ' + i + ': ' + e.message.split('\n')[0]); }
  }
  /* 정상화 → 대기 */
  chaos = false; await ctx.setOffline(false);
  await p.reload(); await p.waitForTimeout(800); await safe(); await p.waitForTimeout(300);
  const st = await p.evaluate(() => {
    const v = JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}');
    const meds = (v.mk && v.mk.meds) || [], hist = (v.tr && v.tr.hist) || [];
    const dom = [...document.querySelectorAll('#mkList .mk-item')].map(e => e.textContent);
    return { names: meds.map(m => m.name), ids: meds.map(m => m.id), hid: hist.map(h => h.id), hsrc: hist.map(h => h.src + '|' + h.to),
      domN: dom.length, domHas: meds.every(m => dom.some(t => t.includes(m.name))), histDom: document.querySelectorAll('#trHist [data-trh], #trHist .tr-h, #trHist li').length };
  });
  const uniq = a => new Set(a).size === a.length;
  const missing = model.filter(n => !st.names.includes(n)), extra = st.names.filter(n => !model.includes(n));
  const checks = {
    '저장=화면(약)': st.domN === st.names.length && st.domHas,
    '빠짐 0': missing.length === 0, '중복·유령 0': extra.length === 0 && uniq(st.names),
    'id 중복 0': uniq(st.ids) && uniq(st.hid) && uniq(st.hsrc),
    'JS 오류 0': errs.length === 0, '앱 열림 실패 0': fails.length === 0
  };
  await ctx.close();
  return { seed, N, stats, checks, missing, extra, errs: errs.slice(0, 3), fails: fails.slice(0, 5) };
}

(async () => {
  const b = await chromium.launch();
  let bad = 0;
  for (const s of SEEDS) {
    const r = await runSeed(b, s);
    const failed = Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k);
    if (failed.length) bad++;
    console.log((failed.length ? 'FAIL' : 'PASS') + ` seed ${s} · 동작 ${r.N} · 요청 ${JSON.stringify(r.stats)}` + (failed.length ? ' · ' + failed.join(', ') + ' ' + JSON.stringify({ missing: r.missing, extra: r.extra, errs: r.errs, fails: r.fails }) : ''));
  }
  await b.close();
  console.log(`${SEEDS.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
