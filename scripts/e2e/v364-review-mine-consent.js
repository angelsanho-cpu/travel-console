/* v3.6.4 한 줄 후기 비공개 '전달완료' 배지 — 공개 동의에 따라 내 카드 문구 분리 회귀 테스트
   [1] 공개 동의('네, 공개해도 돼요') → consent '1' 저장 → '내가 남긴 후기 · 확인 중' · '확인 후 후기 벽에 올라가요'
   [2] 비공개('아니요, 참고만 해주세요') → consent '0' 저장 → '내가 남긴 후기 · 전달완료' · '후기는 공개되지 않아요'
       · 새로고침 유지 · 공개 목록에 같은 글이 있어도 지우지 않음
   [3] consent 필드 없는 예전 저장값 → 공개 동의로 취급 (publicConsent:false 는 비공개로 읽음)
   [4] 공개 저장값 → 비공개로 다시 보내면 덮어쓰기
   [5] 390px 넘침 0 · 대비 4.5:1 이상 · 글씨 14px 이상 · 버전 3.6.4 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
const MINE_KEY = 'pjtc.v01.review.mine';
const EMPTY = '아직 첫 후기를 기다리고 있어요. 써보신 분의 한 줄이 이 자리의 첫 번째가 됩니다.';
const PUB_BADGE = '내가 남긴 후기 · 확인 중';
const PUB_PENDING = '확인 후 후기 벽에 올라가요';
const PRIV_BADGE = '내가 남긴 후기 · 전달완료';
const PRIV_PENDING = '후기는 공개되지 않아요';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const ROW_PRIV = { id: 'm2', app_id: 'travel-console', stars: 4, content: '비공개로 남긴 후기예요', role: '기타', display_month: '2026년 12월', is_event: false, created_at: '2026-12-20T01:00:00Z' };
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*, apikey, authorization, content-type, prefer',
  'access-control-allow-methods': 'GET, POST, OPTIONS'
};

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
      await route.fulfill({ status: o.failPost ? 400 : 201, headers: { ...CORS, 'content-type': 'application/json' }, body: o.failPost ? '{"message":"mock fail"}' : '' });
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
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL + '#safe'); await W(700);
  return { ctx, p, errs, got };
}

async function sendReview(p, stars, text, role, consent) {
  await p.click('#rvWallWrite'); await W(300);
  await p.click('[data-rvstar="' + stars + '"]'); await W(100);
  await p.fill('#rvText', text); await W(100);
  await p.click('[data-rvrole="' + role + '"]'); await W(100);
  await p.click('[data-rvconsent="' + consent + '"]'); await W(100);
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
    mineBadge: mine ? ((mine.querySelector('.rv-mine-badge') || {}).textContent || '').trim() : '',
    minePending: mine ? ((mine.querySelector('.rv-pending') || {}).textContent || '').trim() : '',
    empty: (document.querySelector('#rvBody .rv-empty') || {}).textContent || '',
    body: (document.getElementById('rvBody') || {}).innerText || '',
    stored: (() => { try { return localStorage.getItem('pjtc.v01.review.mine'); } catch (e) { return 'ERR'; } })()
  };
});

const storedOf = p => p.evaluate(k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, MINE_KEY);

(async () => {
  const b = await chromium.launch();

  /* ── [1] 공개 동의('1') — 기존 그대로 ─────────────────────────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p, errs, got } = await fresh(b, { rowsRef });
    await sendReview(p, 5, '태국 여행 전에 확인했어요', '해외여행 준비 중', '1');
    const stored = await storedOf(p);
    ok(got.posts.length === 1 && got.posts[0].body.consent_public === true, '[1] 공개: 1건 저장 요청 · consent_public true', got.posts[0] && got.posts[0].body);
    ok(stored && stored.consent === '1' && Object.keys(stored).sort().join(',') === 'at,consent,content,role,stars',
      '[1] 공개: 저장값 consent = 1 · 다섯 칸', stored);
    await p.click('#rvDoneClose'); await W(250);
    const st = await wallState(p);
    ok(st.mineN === 1 && st.mineBadge === PUB_BADGE && st.minePending === PUB_PENDING, '[1] 공개: 배지 · 안내는 기존 그대로', st);
    ok(errs.length === 0, '[1] 페이지 오류 0', errs.slice(0, 3));
    await ctx.close();
  }

  /* ── [2] 비공개('0') — 전달완료 · 후기는 공개되지 않아요 ─────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p, errs, got } = await fresh(b, { rowsRef });
    await sendReview(p, 4, '비공개로 남긴 후기예요', '기타', '0');
    const stored = await storedOf(p);
    ok(got.posts.length === 1 && got.posts[0].body.consent_public === false, '[2] 비공개: 1건 저장 요청 · consent_public false', got.posts[0] && got.posts[0].body);
    ok(stored && stored.consent === '0' && Object.keys(stored).sort().join(',') === 'at,consent,content,role,stars',
      '[2] 비공개: 저장값 consent = 0 · 다섯 칸', stored);
    await p.click('#rvDoneClose'); await W(250);
    const st = await wallState(p);
    ok(st.mineN === 1 && st.cardN === 1, '[2] 비공개: 후기 벽에 내 카드 1장', st);
    ok(st.mineBadge === PRIV_BADGE, '[2] 비공개: 배지 = 내가 남긴 후기 · 전달완료', st.mineBadge);
    ok(st.minePending === PRIV_PENDING, '[2] 비공개: 안내 = 후기는 공개되지 않아요', st.minePending);
    ok(st.mineStars === '★★★★☆' && st.mineText.includes('비공개로 남긴 후기예요') && st.mineText.includes('기타'), '[2] 비공개: 별점·한 줄·역할 표시', st);
    ok(st.empty === EMPTY, '[2] 비공개: 0건이어도 빈 상태 문장 유지', st.empty);
    ok(errs.length === 0, '[2] 페이지 오류 0', errs.slice(0, 3));

    /* 새로고침 뒤에도 유지 + 공개 목록에 같은 글이 올라와도 비공개 카드는 지우지 않는다 */
    rowsRef.rows = [ROW_PRIV];
    await p.reload(); await W(800);
    const re = await wallState(p);
    const reStored = await storedOf(p);
    ok(reStored && reStored.consent === '0', '[2] 비공개: 공개 목록에 같은 글이 있어도 저장값을 지우지 않는다', reStored);
    ok(re.mineN === 1 && re.mineBadge === PRIV_BADGE && re.minePending === PRIV_PENDING, '[2] 비공개: 새로고침 뒤에도 전달완료 카드 유지', re);
    ok(re.cardN === 2, '[2] 비공개: 목록 카드와 내 카드가 함께 보인다', re);
    ok(errs.length === 0, '[2] 새로고침 뒤 페이지 오류 0', errs.slice(0, 3));
    await ctx.close();
  }

  /* ── [3] 예전 저장값(consent 없음) → 공개 동의로 취급 ─────────── */
  {
    const { ctx, p } = await fresh(b, { mine: { stars: 5, content: '예전에 저장된 내 후기', role: '기타', at: 1766000000000 } });
    const st = await wallState(p);
    ok(st.mineN === 1 && st.mineBadge === PUB_BADGE && st.minePending === PUB_PENDING, '[3] consent 없는 예전 저장값 → 공개 동의(확인 중 문구)', st);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh(b, { mine: { stars: 4, content: '공개 동의 거짓으로 저장된 후기', role: '기타', at: 1766000000000, publicConsent: false } });
    const st = await wallState(p);
    ok(st.mineN === 1 && st.mineBadge === PRIV_BADGE && st.minePending === PRIV_PENDING, '[3] publicConsent:false 저장값 → 비공개(전달완료 문구)', st);
    await ctx.close();
  }

  /* ── [4] 공개 저장값 → 비공개로 다시 보내면 덮어쓰기 ─────────── */
  {
    const rowsRef = { rows: [] };
    const { ctx, p } = await fresh(b, { rowsRef, mine: { stars: 4, content: '태국 여행 전에 확인했어요', role: '기타', at: 1, consent: '1' } });
    ok((await wallState(p)).mineBadge === PUB_BADGE, '[4] 공개 저장값으로 시작 → 확인 중 문구');
    await sendReview(p, 3, '이번엔 참고만 해주세요', '기타', '0');
    const stored = await storedOf(p);
    ok(stored && stored.consent === '0' && stored.content === '이번엔 참고만 해주세요' && stored.stars === 3,
      '[4] 다시 보낸 비공개 값으로 덮어쓴다', stored);
    const st = await wallState(p);
    ok(st.mineBadge === PRIV_BADGE && st.minePending === PRIV_PENDING, '[4] 카드도 전달완료 문구로 바뀐다', st);
    await ctx.close();
  }

  /* ── [5] 390px·대비·글씨 크기 (라이트·다크) ─────────────────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, { theme, mine: { stars: 4, content: '비공개로 남긴 후기예요', role: '기타', at: 1766000000000, consent: '0' } });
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
        badgeTxt: (document.querySelector('.rv-mine-badge') || {}).textContent || ''
      };
    });
    ok(r.ov <= 0, '[5] ' + theme + ' 390px 가로 넘침 0', r);
    ok(r.badge >= 4.5 && r.pending >= 4.5 && r.text >= 4.5 && r.role >= 4.5, '[5] ' + theme + ' 내 카드 글씨 대비 4.5:1 이상', r);
    ok(r.offBelow === 0, '[5] ' + theme + ' 내 카드 글씨 14px 이상', r);
    ok(r.badgeTxt.trim() === PRIV_BADGE, '[5] ' + theme + ' 전달완료 배지', r.badgeTxt);
    await ctx.close();
  }

  /* ── [6] 버전 3.6.4 · sw.js ─────────────────────────────────── */
  {
    const { ctx, p } = await fresh(b, {});
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent.replace(/\s+/g, ' ').trim(), foot: document.getElementById('footVer').textContent.replace(/\s+/g, ' ').trim() }));
    ok(v.app === '3.6.4' && v.ver === '3.6', '[6] APP_VER 3.6.4', v);
    ok(v.brand === 'v3.6.4' && /파워J 여행 콘솔 v3\.6\.4/.test(v.foot), '[6] 헤더·푸터 표기 v3.6.4', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.6\.4';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[6] sw.js 캐시 키 = v3.6.4', '');
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/manifest_v30.json'), 'utf8'));
    const item32 = (man.items || []).find(x => x.no === 32);
    ok(item32 && item32.check && item32.check.value === "const VERSION = 'v3.6.4';", '[6] manifest v3.0 sw 버전 기대값 v3.6.4', item32 && item32.check);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
