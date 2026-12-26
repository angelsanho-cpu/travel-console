/* v3.6.3 "내가 남긴 후기 · 확인 중" — 후기를 보낸 이 기기에만 보이는 승인 전 미리보기 회귀 테스트
   [1] 보내기 성공 → localStorage 저장·'확인 중' 카드·빈 상태 문장 유지·새로고침 뒤에도 보임
   [2] 공개 목록에 같은 글(별점 포함)이 올라오면 저장값 삭제·카드 중복 없음
   [3] 별점이 다르면 승인으로 보지 않음
   [4] 다시 보내면 새 값으로 덮어쓰기·실패하면 저장하지 않음
   [5] 불러오기 실패 때도 내 카드 유지
   [6] 390px 넘침 0 · 대비 · 버전 3.6.4 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
const MINE_KEY = 'pjtc.v01.review.mine';
const EMPTY = '아직 첫 후기를 기다리고 있어요. 써보신 분의 한 줄이 이 자리의 첫 번째가 됩니다.';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const ROW = { id: 'm1', app_id: 'travel-console', stars: 5, content: '태국 여행 전에 확인했어요', role: '해외여행 준비 중', display_month: '2026년 12월', is_event: false, created_at: '2026-12-20T01:00:00Z' };
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*, apikey, authorization, content-type, prefer',
  'access-control-allow-methods': 'GET, POST, OPTIONS'
};

/* 테스트용 Supabase 모의 서버 — rows 는 테스트가 바꿀 수 있게 배열 참조로 둔다 */
async function mockSupa(ctx, opts) {
  const o = opts || {};
  const got = { gets: [], posts: [] };
  const rowsRef = o.rowsRef || { rows: [] };
  await ctx.route(SUPA + '/**', async route => {
    const req = route.request();
    const m = req.method();
    if (m === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    if (m === 'POST') {
      got.posts.push({ url: req.url(), body: req.postDataJSON(), headers: req.headers() });
      const failPost = o.failPost;
      await route.fulfill({ status: failPost ? 400 : 201, headers: { ...CORS, 'content-type': 'application/json' }, body: failPost ? '{"message":"mock fail"}' : '' });
      return;
    }
    got.gets.push(req.url());
    if (o.failGet) { await route.abort('failed'); return; }
    await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(rowsRef.rows) });
  });
  return got;
}

async function fresh(b, opts) {
  const o = opts || {};
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: o.theme || 'light' });
  if (o.mine) await ctx.addInitScript(([k, v]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, [MINE_KEY, o.mine]);
  const got = await mockSupa(ctx, o);
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u)) reqs.push(u); });
  await p.goto(URL + '#safe'); await W(700);
  return { ctx, p, errs, reqs, got };
}

/* 후기 모달에서 보내기 (검증 통과하는 값) */
async function sendReview(p, stars, text, role) {
  await p.click('#rvWallWrite'); await W(300);
  await p.click('[data-rvstar="' + stars + '"]'); await W(100);
  await p.fill('#rvText', text); await W(100);
  await p.click('[data-rvrole="' + role + '"]'); await W(100);
  await p.click('[data-rvconsent="1"]'); await W(100);
  await p.click('#rvSend'); await W(600);
}

const wallState = p => p.evaluate(() => {
  const mine = document.getElementById('rvMineCard');
  const cards = [...document.querySelectorAll('#rvBody .rv-card')];
  return {
    mineN: cards.filter(c => c.classList.contains('rv-card-mine')).length,
    cardN: cards.length,
    mineText: mine ? mine.innerText.replace(/\s+/g, ' ').trim() : '',
    mineStars: mine ? (mine.querySelector('.rv-stars') || {}).textContent || '' : '',
    mineLabel: mine ? (mine.querySelector('.rv-stars') || {}).getAttribute('aria-label') : '',
    mineBadge: mine ? ((mine.querySelector('.rv-mine-badge') || {}).textContent || '').trim() : '',
    minePending: mine ? ((mine.querySelector('.rv-pending') || {}).textContent || '').trim() : '',
    empty: (document.querySelector('#rvBody .rv-empty') || {}).textContent || '',
    loading: (document.querySelector('#rvBody .rv-loading') || {}).textContent || '',
    body: (document.getElementById('rvBody') || {}).innerText || '',
    stored: (() => { try { return localStorage.getItem('pjtc.v01.review.mine'); } catch (e) { return 'ERR'; } })(),
    reloadHidden: (document.getElementById('rvWallReload') || {}).hidden
  };
});

(async () => {
  const b = await chromium.launch();

  /* ── [1] 보내기 성공 → 저장·카드·새로고침 유지 ─────────────────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p, errs, got } = await fresh(b, { rowsRef });
    const before = await wallState(p);
    ok(before.cardN === 0 && before.empty === EMPTY, '[1] 보내기 전에는 빈 상태 문장만', before);

    await sendReview(p, 5, '태국 여행 전에 확인했어요', '해외여행 준비 중');
    const stored = await p.evaluate(k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, MINE_KEY);
    ok(got.posts.length === 1, '[1] 후기 1건 저장 요청', got.posts.length);
    ok(stored && stored.stars === 5 && stored.content === '태국 여행 전에 확인했어요' && stored.role === '해외여행 준비 중' && stored.consent === '1' && typeof stored.at === 'number' && stored.at > 0,
      '[1] 성공하면 localStorage에 {stars, content, role, consent, at} 저장', stored);
    ok(Object.keys(stored || {}).sort().join(',') === 'at,consent,content,role,stars', '[1] 저장값은 다섯 칸(별점·한 줄·역할·공개 동의·시각)', stored);
    await p.click('#rvDoneClose'); await W(250);

    const after = await wallState(p);
    ok(after.mineN === 1 && after.cardN === 1, '[1] 보낸 뒤 후기 벽에 내 카드 1장', after);
    ok(after.mineBadge === '내가 남긴 후기 · 확인 중', '[1] 라벨: 내가 남긴 후기 · 확인 중', after.mineBadge);
    ok(after.minePending === '확인 후 후기 벽에 올라가요', '[1] 안내: 확인 후 후기 벽에 올라가요', after.minePending);
    ok(after.mineStars === '★★★★★' && after.mineLabel === '별점 5점 중 5점', '[1] 별점 표기·낭독기 이름', after);
    ok(after.mineText.includes('태국 여행 전에 확인했어요') && after.mineText.includes('해외여행 준비 중'), '[1] 한 줄·역할 표시', after.mineText);
    ok(after.empty === EMPTY, '[1] 목록이 0건이어도 빈 상태 문장은 그대로', after.empty);
    ok(after.mineText.indexOf('내가 남긴 후기') >= 0 && after.body.indexOf('내가 남긴 후기') < after.body.indexOf(EMPTY), '[1] 내 카드가 빈 상태 문장 위에 보인다', after.body.slice(0, 120));
    ok(errs.length === 0, '[1] 페이지 오류 0', errs.slice(0, 3));

    /* 새로고침 뒤에도 내 카드가 남아 있다 */
    await p.reload(); await W(800);
    const re = await wallState(p);
    ok(re.mineN === 1 && re.mineText.includes('태국 여행 전에 확인했어요') && re.empty === EMPTY, '[1] 새로고침 뒤에도 내 카드·빈 상태 문장', re);
    ok(errs.length === 0, '[1] 새로고침 뒤 페이지 오류 0', errs.slice(0, 3));
    await ctx.close();
  }

  /* ── [2] 승인되어 공개 목록에 올라오면 저장값 삭제·중복 제거 ───── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p, errs } = await fresh(b, { rowsRef, mine: { stars: 5, content: '태국 여행 전에 확인했어요', role: '해외여행 준비 중', at: 1766000000000 } });
    const before = await wallState(p);
    ok(before.mineN === 1 && before.cardN === 1, '[2] 승인 전에는 저장된 내 카드 1장', before);

    rowsRef.rows = [ROW];   /* 관리자가 승인 → 공개 뷰에 내 글이 올라옴 */
    await p.evaluate(() => { PJTC.rvReload(); });
    await W(700);
    const after = await wallState(p);
    ok(after.stored === null, '[2] 공개 목록에 같은 글(별점 포함)이 오면 저장값을 지운다', after.stored);
    ok(after.mineN === 0 && after.cardN === 1, '[2] 확인 중 카드 없이 목록 카드 1장만', after);
    ok(after.body.includes('태국 여행 전에 확인했어요') && !after.body.includes('내가 남긴 후기'), '[2] 목록 카드로만 보인다', after.body.slice(0, 160));
    ok(!after.body.includes(EMPTY), '[2] 후기가 있으면 빈 상태 문장을 쓰지 않는다', after.body.slice(0, 120));
    ok(errs.length === 0, '[2] 페이지 오류 0', errs.slice(0, 3));
    await ctx.close();
  }

  /* ── [3] 별점이 다르면 승인으로 보지 않는다 ──────────────────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p } = await fresh(b, { rowsRef, mine: { stars: 4, content: '태국 여행 전에 확인했어요', role: '해외여행 준비 중', at: 1766000000000 } });
    rowsRef.rows = [ROW];   /* 같은 글이지만 별점 5 (내 저장값은 4) */
    await p.evaluate(() => { PJTC.rvReload(); });
    await W(700);
    const after = await wallState(p);
    ok(after.stored !== null && after.mineN === 1 && after.cardN === 2, '[3] 별점이 다르면 내 저장값 유지 + 내 카드·목록 카드', after);
    await ctx.close();
  }

  /* ── [4] 다시 보내면 덮어쓰기·실패하면 저장하지 않음 ──────────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p, got } = await fresh(b, { rowsRef, mine: { stars: 3, content: '예전에 남긴 후기', role: '기타', at: 1 } });
    await sendReview(p, 4, '다시 남긴 새 후기예요', '처방약 복용 중');
    const stored = await p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), MINE_KEY);
    ok(got.posts.length === 1 && stored && stored.content === '다시 남긴 새 후기예요' && stored.stars === 4 && stored.role === '처방약 복용 중',
      '[4] 다시 보내면 새 값으로 덮어쓴다', stored);
    const keys = await p.evaluate(() => PJTC.rvKeys());
    ok(keys.mine && keys.done === '1' && keys.ask === '1', '[4] 저장 키·남김 기억 함께', keys);
    await ctx.close();
  }
  {
    const rowsRef = { rows: [] };
    const { ctx, p, got } = await fresh(b, { rowsRef, failPost: true });
    await p.click('#rvWallWrite'); await W(300);
    await p.click('[data-rvstar="4"]'); await W(100);
    await p.fill('#rvText', '실패하면 저장되면 안 돼요'); await W(100);
    await p.click('[data-rvrole="기타"]'); await W(100);
    await p.click('[data-rvconsent="1"]'); await W(100);
    await p.click('#rvSend'); await W(600);
    const st = await wallState(p);
    ok(got.posts.length === 1 && st.stored === null && st.mineN === 0, '[4] 보내기 실패 때는 저장하지 않는다', st);
    const errTxt = await p.evaluate(() => ((document.querySelector('#rvBodyForm .rv-err') || {}).textContent || ''));
    ok(/보내지 못했어요/.test(errTxt), '[4] 실패 안내는 그대로', errTxt);
    await ctx.close();
  }

  /* ── [5] 불러오기 실패·오류일 때도 내 카드 유지 ──────────────── */
  {
    const { ctx, p, errs } = await fresh(b, { failGet: true, mine: { stars: 4, content: '저장된 내 후기', role: '해외여행 준비 중', at: 1766000000000 } });
    await W(500);
    const r = await wallState(p);
    ok(r.mineN === 1 && r.mineText.includes('저장된 내 후기'), '[5] 서버 목록을 못 불러와도 내 카드 1장', r);
    ok(r.empty === EMPTY && r.reloadHidden === false, '[5] 빈 상태 문장·다시 불러오기 버튼 그대로', r);
    ok(errs.length === 0 || errs.length <= 1, '[5] 실패는 네트워크 오류뿐', errs.slice(0, 2));
    await ctx.close();
  }

  /* ── [6] 390px·대비·버전 ───────────────────────────────────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, { theme, mine: { stars: 5, content: '폭·대비 확인용 후기', role: '기타', at: 1766000000000 } });
    const r = await p.evaluate(() => {
      const ov = document.documentElement.scrollWidth - document.documentElement.clientWidth;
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
      return {
        ov,
        badge: one(document.querySelector('.rv-mine-badge')), pending: one(document.querySelector('.rv-pending')),
        text: one(document.querySelector('#rvMineCard .rv-text')), role: one(document.querySelector('#rvMineCard .rv-role')),
        offBelow: [...document.querySelectorAll('#rvMineCard *')].filter(e => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13.9).length,
        cardW: Math.round(document.getElementById('rvMineCard').getBoundingClientRect().width)
      };
    });
    ok(r.ov <= 0, '[6] ' + theme + ' 390px 가로 넘침 0', r);
    ok(r.badge >= 4.5 && r.pending >= 4.5 && r.text >= 4.5 && r.role >= 4.5, '[6] ' + theme + ' 내 카드 글씨 대비 4.5:1 이상', r);
    ok(r.offBelow === 0, '[6] ' + theme + ' 내 카드 글씨 14px 이상', r);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh(b, {});
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent.replace(/\s+/g, ' ').trim(), foot: document.getElementById('footVer').textContent.replace(/\s+/g, ' ').trim() }));
    ok(v.app === '3.7.3' && v.ver === '3.7', '[6] APP_VER 3.7.3', v);
    ok(v.brand === 'v3.7.3' && /파워J 여행 콘솔 v3\.7\.3/.test(v.foot), '[6] 헤더·푸터 표기 v3.7.3', v);
    const sw = require('fs').readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.3';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[6] sw.js 캐시 키 = v3.7.3', '');
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
