/* v3.7.0 계정 저장(기기 간 동기화) 회귀 테스트 — 로그인은 선택, 비로그인 회귀 0
   [1] 비로그인 회귀 (요청 0 · 동의 체크 없이 로그인 안 됨)
   [2] 카카오 PKCE 로그인 → 빈 계정에 이 기기 기록 올림 · 동기화 상태 표시
   [3] 디바운스(1.5초) 자동 저장 · 수동 「지금 동기화」
   [4] 새 기기 로그인 — 빈 기기는 묻지 않고 계정 기록을 불러옴
   [5] 충돌 — 양쪽 기록이 다르면 덮지 않고 물어봄 → 「이 기기로 덮기」(prev_state 보관) → 덮기 전 계정 데이터 되돌리기
   [6] 충돌 해소 「계정 데이터 불러오기」 — 이 기기 기록은 보관 → 되돌리기 보관함
   [7] 다른 기기의 새 저장 → 탭 복귀 확인(syncCheck) 때 자동 반영
   [8] 샘플 미리보기 중에는 계정에 올리지 않음
   [9] 이메일 로그인·가입 · 틀린 비밀번호 안내
   [10] 다른 기기에서 열기 → 자동으로 내려받음 · 오류(500) · 오프라인
   [11] 로그아웃 — 세션만 지우고 이 기기·계정 기록은 유지
   [12] 회원탈퇴 2단 확인 → Edge Function 호출 · 함수 미배포(404) 안내
   [13] 카카오톡 인앱 — 「브라우저로 열기」 유도
   [14] 정적 점검 — SQL·Edge Function·콜백·privacy·terms·sw.js
   [15] 페이지 오류 0

   ※ '기기'는 브라우저 창 하나를 localStorage 를 갈아 끼워 여러 번 쓴다(실행 환경의 스레드 한도를 아끼려고). */
'use strict';
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '../..');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700)); } };
const W = ms => new Promise(r => setTimeout(r, ms));

/* ── 작은 정적 서버: 로그인(https/localhost 조건)을 맞추려고 http://127.0.0.1 로 연다 ── */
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

/* ── Supabase 모의 서버: Auth(PKCE·password·refresh·signup·logout) + travel_user_state(RLS·rev) + 탈퇴 함수 ── */
function makeBackend() {
  const be = {
    rows: {}, users: {}, tokens: {}, refresh: {}, codes: {}, log: [], seq: 0,
    kakaoUser: null, authz: null, failNextGet: 0, fnMissing: false, fnCalls: [], unlink: []
  };
  be.uid = () => '00000000-0000-4000-8000-' + String(++be.seq).padStart(12, '0');
  be.addUser = (o) => { const id = be.uid(); be.users[id] = Object.assign({ id, email: '', name: '', provider: 'email' }, o); return be.users[id]; };
  be.issue = (u) => {
    const t = 'at-' + (++be.seq), r = 'rt-' + be.seq;
    be.tokens[t] = u.id; be.refresh[r] = u.id;
    const now = Math.floor(Date.now() / 1000);
    return { access_token: t, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: r, user: { id: u.id, email: u.email, user_metadata: { name: u.name || '' }, app_metadata: { provider: u.provider || 'email' } } };
  };
  be.kakao = () => { if (!be.kakaoUser) be.kakaoUser = be.addUser({ email: 'sanho@example.com', name: '산호', provider: 'kakao', identities: [{ provider: 'kakao', provider_id: 'k-77' }] }); return be.kakaoUser; };
  be.patches = () => be.log.filter(x => x.m === 'PATCH' && x.p === '/rest/v1/travel_user_state');
  be.posts = () => be.log.filter(x => x.m === 'POST' && x.p === '/rest/v1/travel_user_state');
  return be;
}
async function installMock(ctx, be) {
  const CORS = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*, apikey, authorization, content-type, prefer',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS'
  };
  const J = (route, status, obj) => route.fulfill({ status, headers: Object.assign({}, CORS, { 'content-type': 'application/json' }), body: obj === undefined ? '' : JSON.stringify(obj) });
  const rows = () => be.rows;
  await ctx.route(SUPA + '/**', async route => {
    const req = route.request();
    const m = req.method();
    const u = new URL(req.url());
    const p = u.pathname;
    const q = u.searchParams;
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    let body = null;
    try { body = req.postDataJSON(); } catch (e) { body = null; }
    const auth = req.headers()['authorization'] || '';
    const mm = /^Bearer\s+(.+)$/i.exec(auth);
    const tok = mm ? mm[1] : '';
    /* 후기 벽(기존 기능)은 이 테스트의 계정 요청이 아니라 빈 목록으로 응답만 한다 */
    if (p === '/rest/v1/public_app_reviews' && m === 'GET') return J(route, 200, []);
    be.log.push({ m, p, q: u.search, body: body, tok });

    /* ---- Auth ---- */
    if (p === '/auth/v1/authorize') {
      if (q.get('provider') !== 'kakao') return J(route, 400, { error: 'provider' });
      be.authz = { redirect_to: q.get('redirect_to'), challenge: q.get('code_challenge'), method: q.get('code_challenge_method') };
      const code = 'code' + (++be.seq);
      be.codes[code] = { challenge: q.get('code_challenge') };
      const rt = q.get('redirect_to') || '';
      return route.fulfill({ status: 302, headers: Object.assign({}, CORS, { location: rt + (rt.indexOf('?') >= 0 ? '&' : '?') + 'code=' + code }), body: '' });
    }
    if (p === '/auth/v1/token' && m === 'POST') {
      const gt = q.get('grant_type');
      if (gt === 'pkce') {
        const c = be.codes[body && body.auth_code];
        if (!c) return J(route, 400, { error: 'invalid_grant', error_description: 'invalid flow state' });
        const calc = crypto.createHash('sha256').update(String(body.code_verifier || '')).digest('base64url');
        if (calc !== c.challenge) return J(route, 400, { error: 'invalid_grant', error_description: 'code verifier mismatch' });
        delete be.codes[body.auth_code];
        return J(route, 200, be.issue(be.kakao()));
      }
      if (gt === 'password') {
        const u2 = Object.values(be.users).find(x => x.email === String((body && body.email) || '').toLowerCase());
        if (!u2 || !body || u2.password !== body.password) return J(route, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
        return J(route, 200, be.issue(u2));
      }
      if (gt === 'refresh_token') {
        const id = be.refresh[body && body.refresh_token];
        if (!id) return J(route, 400, { error: 'invalid_grant' });
        delete be.refresh[body.refresh_token];
        return J(route, 200, be.issue(be.users[id]));
      }
      return J(route, 400, { error: 'grant' });
    }
    if (p === '/auth/v1/signup' && m === 'POST') {
      const em = String((body && body.email) || '').toLowerCase();
      if (Object.values(be.users).some(x => x.email === em)) return J(route, 400, { error_code: 'user_already_exists', msg: 'User already registered' });
      const u2 = be.addUser({ email: em, password: body ? body.password : '', provider: 'email' });
      return J(route, 200, be.issue(u2));
    }
    if (p === '/auth/v1/logout' && m === 'POST') { delete be.tokens[tok]; return route.fulfill({ status: 204, headers: CORS }); }
    if (p === '/auth/v1/user' && m === 'GET') {
      const id = be.tokens[tok];
      return id ? J(route, 200, { id, email: be.users[id].email }) : J(route, 401, { msg: 'invalid' });
    }

    /* ---- travel_user_state (RLS: 내 행만) ---- */
    if (p === '/rest/v1/travel_user_state') {
      const id = be.tokens[tok];
      if (!id) return J(route, 401, { message: 'JWT expired' });
      const fq = q.get('user_id') || '';
      const eqUid = fq.indexOf('eq.') === 0 ? fq.slice(3) : '';
      if (m === 'GET') {
        if (be.failNextGet > 0) { be.failNextGet--; return J(route, 500, { message: 'boom' }); }
        if (eqUid !== id) return J(route, 200, []);       /* 남의 행은 보이지 않음 */
        const row = rows()[id];
        return J(route, 200, row ? [row] : []);
      }
      if (m === 'POST') {
        if (!body || body.user_id !== id) return J(route, 403, { message: 'rls' });
        if (rows()[id]) return J(route, 409, { code: '23505', message: 'duplicate key value' });
        rows()[id] = { user_id: id, state: body.state || {}, state_at: body.state_at || '', client_id: body.client_id || '', rev: Number(body.rev) || 1, prev_state: null, prev_at: null, updated_at: new Date().toISOString() };
        return J(route, 201, [rows()[id]]);
      }
      if (m === 'PATCH') {
        const fr = q.get('rev') || '';
        const eqRev = fr.indexOf('eq.') === 0 ? Number(fr.slice(3)) : null;
        const row = rows()[id];
        if (eqUid !== id || !row || Number(row.rev) !== eqRev) return J(route, 200, []);   /* 조건 불일치 → 0행(충돌) */
        row.state = body.state; row.state_at = body.state_at || ''; row.client_id = body.client_id || '';
        row.rev = Number(body.rev) || row.rev + 1;
        if (body.prev_state !== undefined) { row.prev_state = body.prev_state; row.prev_at = body.prev_at || null; }
        row.updated_at = new Date().toISOString();
        return J(route, 200, [row]);
      }
      if (m === 'DELETE') {
        if (eqUid !== id) return J(route, 200, []);
        const row = rows()[id]; delete rows()[id];
        return J(route, 200, row ? [row] : []);
      }
      return J(route, 405, { message: 'method' });
    }

    /* ---- 회원탈퇴 Edge Function ---- */
    if (p === '/functions/v1/travel-account-delete' && m === 'POST') {
      if (be.fnMissing) return J(route, 404, { message: 'not found' });
      const id = be.tokens[tok];
      if (!id) return J(route, 401, { ok: false, error: 'invalid_token' });
      if (!body || body.confirm !== 'delete') return J(route, 400, { ok: false, error: 'confirm_required' });
      const had = rows()[id] ? 1 : 0;
      delete rows()[id];
      const u2 = be.users[id] || null;
      if (u2 && u2.provider === 'kakao') be.unlink.push(id);
      delete be.users[id];
      Object.keys(be.tokens).forEach(k => { if (be.tokens[k] === id) delete be.tokens[k]; });
      be.fnCalls.push({ uid: id, had });
      return J(route, 200, { ok: true, state_deleted: had, kakao: u2 && u2.provider === 'kakao' ? 'unlinked' : 'skipped', user_deleted: true });
    }
    return J(route, 404, { message: 'no mock: ' + p });
  });
}

const SEED = {
  'pjtc.v01.trip': JSON.stringify({ name: '도쿄 겨울', start: '2026-12-20', end: '2026-12-27', country: 'JP' }),
  'pjtc.v01.wallet': JSON.stringify([
    { id: 'v0000001', type: 'flight', title: '인천 → 나리타 KE703', provider: '대한항공', code: 'KXQZPL', sd: '2026-12-20', st: '09:10', ed: '2026-12-20', et: '11:30', price: 412000, cur: 'KRW', cd: '', ct: '', fee: 0, place: '나리타공항', att: [], memo: '' },
    { id: 'v0000002', type: 'stay', title: '신주쿠 호텔', provider: '아고다', code: '1658432907', sd: '2026-12-20', st: '15:00', ed: '2026-12-24', et: '11:00', price: 389000, cur: 'KRW', cd: '2026-12-19', ct: '23:59', fee: 194500, place: '신주쿠', att: [], memo: '' }
  ]),
  'pjtc.v01.spend': JSON.stringify({ budget: 1500000, cat: 'food', pay: 'card', items: [{ id: 's0000001', d: '2026-12-20', t: '12:30', amt: 1200, cur: 'JPY', krw: 11160, cat: 'food', pay: 'cash', memo: '라멘' }] }),
  'pjtc.v01.state': JSON.stringify({ theme: 'light', flight: 'NRT', layover: 'DOH', seatPref: 'shade', dayView: 'j', stay: 'TYO', pouch: false, disrupt: 'DELAY60', medFilter: 'all', b9Pick: null, counts: [], tab: 'home' })
};

let BASE = '', URL_ = '';
async function ev(p, fn, arg) { try { return await p.evaluate(fn, arg); } catch (e) { return undefined; } }
async function until(fn, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 7000)) { try { if (await fn()) return true; } catch (e) { /* 새로고침 중 */ } await W(120); }
  return false;
}
const st = p => ev(p, () => (window.PJTC ? PJTC.sync() : null));
const openAcct = p => ev(p, () => { const c = document.getElementById('accountCard'); if (c) c.open = true; return true; });
const editTripName = (p, name) => ev(p, v => { const el = document.getElementById('tripName'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); return true; }, name);
const cloudTrip = (be, uid) => { const r = be.rows[uid]; if (!r) return null; try { return JSON.parse(r.state.ls.trip || '{}').name; } catch (e) { return null; } };
async function snapStorage(p) { return await p.evaluate(() => { const o = {}; Object.keys(localStorage).forEach(k => { o[k] = localStorage.getItem(k); }); return o; }); }
/* 앱 스크립트가 없는 같은 출처 페이지에서 localStorage 를 갈아 끼우고 앱을 다시 연다 = 다른 '기기' */
async function putDevice(p, storage) {
  await p.goto(BASE + 'robots.txt');
  await p.evaluate(o => { try { localStorage.clear(); } catch (e) { /* noop */ } Object.keys(o || {}).forEach(k => localStorage.setItem(k, o[k])); }, storage || {});
  await p.goto(URL_);
  await W(700);
}
async function openDevice(b, be, o) {
  const opt = o || {};
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, userAgent: opt.ua || undefined });
  await installMock(ctx, be);
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|ERR_INTERNET|ERR_FAILED|the server responded/i.test(m.text())) errs.push('console: ' + m.text()); });
  return { ctx, p, errs };
}
async function closeDevice(d) { try { await d.ctx.close(); } catch (e) { /* noop */ } await W(400); }

let srv = null;

(async () => {
  const s0 = await startServer(); srv = s0.s; BASE = s0.base; URL_ = BASE + 'index.html';
  const b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
  const errsAll = [];
  const be = makeBackend();
  const d = await openDevice(b, be);
  const p = d.p;

  /* ══════════ [1] 비로그인 회귀 ══════════ */
  {
    await putDevice(p, SEED);
    const r = await p.evaluate(() => ({
      sum: document.getElementById('acctSum').textContent,
      cardOpen: document.getElementById('accountCard').open,
      trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name,
      wcount: JSON.parse(localStorage.getItem('pjtc.v01.wallet') || '[]').length,
      sync: PJTC.sync()
    }));
    ok(r.sum.indexOf('로그인 안 함') >= 0 && r.cardOpen === false, '[1] 계정 카드: 접힌 채 「로그인 안 함 · 이 기기에만」', r.sum);
    ok(r.trip === '도쿄 겨울' && r.wcount === 2, '[1] 비로그인: 이 기기 기록 그대로 읽힘', r);
    ok(r.sync.status === 'off' && r.sync.loggedIn === false, '[1] 동기화 상태 off · 로그인 안 함', r.sync);
    ok(be.log.length === 0, '[1] 비로그인: 계정 요청 0건(기존 후기 조회는 모의 응답만)', be.log.map(x => x.p).slice(0, 3));
    await openAcct(p);
    const btns = await p.evaluate(() => [...document.querySelectorAll('#acctBody [data-acct]')].map(x => x.dataset.acct));
    ok(btns.indexOf('kakao') >= 0 && btns.indexOf('email-toggle') >= 0, '[1] 로그인 버튼: 카카오(기본) · 이메일(보조)', btns);
    const txt = await p.textContent('#acctBody');
    ok(/로그인하지 않아도/.test(txt) && /약 사진·QR·PDF 첨부는 기기에만/.test(txt), '[1] 「로그인은 선택 · 첨부는 기기에만」 안내', txt.slice(0, 120));
    await p.click('[data-acct="kakao"]'); await W(200);
    const m1 = await p.evaluate(() => ({ msg: (document.querySelector('.acct-msg') || {}).textContent || '', authz: !!PJTC.sync().loggedIn }));
    ok(/동의/.test(m1.msg) && be.authz === null, '[1] 동의 체크 없이는 카카오 로그인을 시작하지 않음', m1);
  }

  /* ══════════ [2] 카카오 PKCE 로그인 → 빈 계정에 올림 ══════════ */
  const uid = be.kakao().id;
  let d1State = null, d2State = null;
  {
    await p.check('#acctConsent');
    await p.click('[data-acct="kakao"]');
    const cameBack = await until(async () => {
      const s = await st(p);
      return !!(s && s.loggedIn && s.status === 'synced');
    }, 12000);
    ok(cameBack, '[2] 카카오 로그인 → 콜백 → 앱 복귀 → 동기화 완료', await st(p));
    ok(be.authz && be.authz.redirect_to === BASE + 'auth/callback.html', '[2] authorize redirect_to = auth/callback.html', be.authz && be.authz.redirect_to);
    ok(be.authz && /^[A-Za-z0-9_-]{43}$/.test(be.authz.challenge || '') && be.authz.method === 's256', '[2] PKCE code_challenge(S256, 43자) · 코드 교환 시 verifier 검증 통과', be.authz);
    ok(!!be.rows[uid] && be.rows[uid].rev === 1 && cloudTrip(be, uid) === '도쿄 겨울', '[2] 빈 계정 → 이 기기 기록을 1행(rev 1)으로 올림', be.rows[uid] && { rev: be.rows[uid].rev, trip: cloudTrip(be, uid) });
    const w = be.rows[uid] && JSON.parse(be.rows[uid].state.ls.wallet || '[]');
    ok(Array.isArray(w) && w.length === 2 && be.rows[uid].state.app === 'pjtc' && be.rows[uid].state.v === 1, '[2] 올린 스냅샷: 예약 2건 · {v:1, app:"pjtc"}', w && w.length);
    ok(Object.keys(be.rows[uid].state.ls).every(k => k.indexOf('pjtc') < 0 && k.indexOf('review.') !== 0 && k !== 'preSample'), '[2] 기기 전용 키(preSample·review.*)는 올리지 않음', Object.keys(be.rows[uid].state.ls));
    const s = await st(p);
    ok(s.loggedIn && s.user && s.user.email === 'sanho@example.com' && s.meta.client && s.meta.baseHash, '[2] 세션·기준 해시 저장', s.meta);
    const ui = await p.evaluate(() => ({ sum: document.getElementById('acctSum').textContent, stat: (document.getElementById('acctStat') || {}).textContent || '', body: document.getElementById('acctBody').textContent }));
    ok(ui.sum === '계정 저장 켜짐' && /마지막 동기화 \d{4}-\d{2}-\d{2} \d{2}:\d{2} · 완료/.test(ui.stat), '[2] 화면: 마지막 동기화 시각·완료 표시', ui);
    ok(/카카오 로그인/.test(ui.body) && /sanho@example\.com/.test(ui.body) && /지금 동기화/.test(ui.body) && /로그아웃/.test(ui.body) && /회원탈퇴/.test(ui.body), '[2] 계정 카드: 로그인 수단·계정·지금 동기화·로그아웃·회원탈퇴', ui.body.slice(0, 160));
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(ov <= 0, '[2] 390px에서 계정 카드 가로 넘침 0', ov);
  }

  /* ══════════ [3] 디바운스 자동 저장 · 수동 지금 동기화 ══════════ */
  {
    const before = be.patches().length;
    await editTripName(p, '도쿄 겨울 2차');
    await W(800);
    ok(be.patches().length === before, '[3] 저장 직후 0.8초에는 아직 안 올림(1.5초 디바운스)', be.patches().length - before);
    await editTripName(p, '도쿄 겨울 2차!');
    await editTripName(p, '도쿄 겨울 3차');
    const synced = await until(async () => { const s = await st(p); return s && s.status === 'synced' && cloudTrip(be, uid) === '도쿄 겨울 3차'; }, 6000);
    ok(synced, '[3] 1.5초 뒤 묶어서 올림(마지막 값 포함)', { calls: be.patches().length - before, cloud: cloudTrip(be, uid) });
    ok(be.patches().length - before === 1, '[3] 빠른 연속 입력을 한 번의 PATCH로 묶음', be.patches().length - before);
    const last = be.patches()[be.patches().length - 1];
    ok(last && last.q.indexOf('rev=eq.1') > 0 && last.body.rev === 2 && last.body.prev_state && last.body.prev_state.ls.trip.indexOf('도쿄 겨울') >= 0, '[3] 조건부 UPDATE(rev=eq.1→2) · 직전 상태는 prev_state에 보관', last && { q: last.q, rev: last.body.rev });
    ok(be.rows[uid].rev === 2, '[3] 계정 행 rev 2', be.rows[uid].rev);
    await openAcct(p);
    await p.click('[data-acct="now"]'); await W(500);
    const toast = await p.evaluate(() => (document.getElementById('toastHost') || {}).textContent || '');
    ok(/계정과 맞췄어요/.test(toast), '[3] 수동 「지금 동기화」 → 완료 안내', toast.slice(0, 80));
    ok(be.patches().length - before === 1, '[3] 이미 맞은 상태의 수동 동기화는 새로 올리지 않음', be.patches().length - before);
    d1State = await snapStorage(p);
  }

  /* ══════════ [4] 새 기기 로그인 — 빈 기기는 묻지 않고 불러옴 ══════════ */
  {
    const authOnly = { 'pjtc:auth': d1State['pjtc:auth'] };
    await putDevice(p, authOnly);
    let seen = '';
    const done = await until(async () => {
      const s = await st(p);
      const trip = await ev(p, () => localStorage.getItem('pjtc.v01.trip') || '');
      seen = JSON.stringify({ st: s && s.status, trip: String(trip).slice(0, 40) });
      return !!(s && s.status === 'synced' && String(trip).indexOf('도쿄 겨울 3차') >= 0);
    }, 12000);
    ok(done, '[4] 새 기기(빈 기기) 로그인 → 묻지 않고 계정 기록을 내려받음', seen);
    const l = await ev(p, () => ({ trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name, w: JSON.parse(localStorage.getItem('pjtc.v01.wallet') || '[]').length, s: PJTC.sync() }));
    ok(l.trip === '도쿄 겨울 3차' && l.w === 2, '[4] 내려받은 기록: 여행 이름·예약 2건', l);
    ok(l.s.conflict === null && l.s.undo.local === false, '[4] 빈 기기는 충돌 질문 없음(불러오기 전 보관도 필요 없음)', l.s.conflict);
    ok(be.posts().length === 1 && be.patches().length === 1, '[4] 새 기기는 계정에 새로 쓰지 않음(부팅 정규화로 헛되이 올리지 않음)', { post: be.posts().length, patch: be.patches().length });
  }

  /* ══════════ [5] 충돌 — 양쪽 기록이 다르면 묻는다 → 이 기기로 덮기 → 되돌리기 ══════════ */
  {
    /* 다른 기기(A)가 먼저 저장한 것처럼 계정을 바꿔 둔다 */
    const r0 = be.rows[uid];
    const lsA = JSON.parse(JSON.stringify(r0.state.ls));
    lsA.trip = JSON.stringify({ name: '도쿄 겨울 (A수정)', start: '2026-12-20', end: '2026-12-27', country: 'JP' });
    r0.state = Object.assign({}, r0.state, { ls: lsA, savedAt: Date.now() });
    r0.rev = 3; r0.state_at = new Date().toISOString();
    /* 이 기기(B)도 따로 고친다 → 양쪽 다 다름 */
    await editTripName(p, '오사카 겨울');
    const conflicted = await until(async () => { const s = await st(p); return !!(s && s.status === 'conflict'); }, 6000);
    ok(conflicted, '[5] 양쪽이 다른데 어느 쪽이 새것인지 모르면 conflict 상태', await st(p));
    ok(be.patches().length === 1 && cloudTrip(be, uid) === '도쿄 겨울 (A수정)', '[5] 조용히 덮지 않음 — 계정은 그대로(A수정)·PATCH 0', { p: be.patches().length, cloud: cloudTrip(be, uid) });
    await openAcct(p);
    const c = await p.evaluate(() => {
      const box = document.getElementById('acctConflict');
      return { show: !!box, txt: box ? box.textContent : '', btns: box ? [...box.querySelectorAll('[data-acct]')].map(x => x.dataset.acct) : [], sum: document.getElementById('acctSum').textContent };
    });
    ok(c.show && /이 기기와 계정의 기록이 달라요/.test(c.txt) && c.txt.indexOf('오사카 겨울') >= 0 && c.txt.indexOf('A수정') >= 0, '[5] 충돌 칸: 양쪽 요약(이 기기 · 계정)을 함께 보여 줌', c.txt.slice(0, 200));
    ok(c.btns.indexOf('resolve-pull') >= 0 && c.btns.indexOf('resolve-push') >= 0 && c.btns.indexOf('conflict-hide') >= 0, '[5] 선택지: 계정 데이터 불러오기 · 이 기기 데이터로 덮기 · 나중에', c.btns);
    ok(c.sum === '충돌 — 결정 대기', '[5] 요약줄에 충돌 표시', c.sum);
    /* 나중에 → 숨기고, 다시 보기 버튼 */
    await p.click('#acctConflict [data-acct="conflict-hide"]'); await W(200);
    const hidden = await p.evaluate(() => ({ box: !!document.getElementById('acctConflict'), show: [...document.querySelectorAll('#acctBody [data-acct]')].map(x => x.dataset.acct) }));
    ok(!hidden.box && hidden.show.indexOf('conflict-show') >= 0, '[5] 「나중에」 → 충돌 칸만 접고 다시 열 버튼', hidden);
    await p.click('#acctBody [data-acct="conflict-show"]'); await W(200);
    /* 이 기기 데이터로 덮기 */
    await p.click('#acctConflict [data-acct="resolve-push"]');
    const pushed = await until(async () => { const s = await st(p); return !!(s && s.status === 'synced' && cloudTrip(be, uid) === '오사카 겨울'); }, 7000);
    ok(pushed, '[5] 「이 기기 데이터로 덮기」 → 계정이 이 기기 기록으로 바뀜', { cloud: cloudTrip(be, uid), s: await st(p) });
    ok(be.rows[uid].rev === 4 && be.rows[uid].prev_state && JSON.parse(be.rows[uid].prev_state.ls.trip || '{}').name === '도쿄 겨울 (A수정)', '[5] 덮기 전 계정 데이터(A수정)는 prev_state에 보관', be.rows[uid].prev_state && JSON.parse(be.rows[uid].prev_state.ls.trip || '{}').name);
    const after = await ev(p, () => ({ undo: PJTC.sync().undo, body: document.getElementById('acctBody').textContent }));
    ok(after.undo.cloud === true && /덮기 전 계정 데이터 되돌리기/.test(after.body), '[5] 되돌리기 보관함에 「덮기 전 계정 데이터」', after.undo);
    /* 되돌리기: 덮기 전 계정 데이터(A수정)로 이 기기·계정을 되돌린다 */
    await p.evaluate(() => { const dd = document.querySelector('#acctBody details.acct-undo'); if (dd) dd.open = true; });
    await p.click('#acctBody [data-acct="undo-cloud"]'); await W(300);
    await p.click('#sheetOk'); /* 확인 시트 */
    const undone = await until(async () => { const s = await st(p); return !!(s && s.status === 'synced' && cloudTrip(be, uid) === '도쿄 겨울 (A수정)'); }, 9000);
    ok(undone, '[5] 되돌리기 → 이 기기·계정 모두 덮기 전 계정 데이터로 복원', { cloud: cloudTrip(be, uid) });
    ok(be.rows[uid].rev === 5 && be.rows[uid].prev_state && JSON.parse(be.rows[uid].prev_state.ls.trip || '{}').name === '오사카 겨울', '[5] 되돌리기도 직전 상태(오사카)를 prev_state에 남김 — 다시 되돌릴 수 있음', be.rows[uid].prev_state && JSON.parse(be.rows[uid].prev_state.ls.trip || '{}').name);
  }

  /* ══════════ [6] 충돌 해소 「계정 데이터 불러오기」 — 이 기기 기록 보관 ══════════ */
  {
    const r0 = be.rows[uid];
    const lsC = JSON.parse(JSON.stringify(r0.state.ls));
    lsC.trip = JSON.stringify({ name: '후쿠오카 (계정)', start: '2026-12-20', end: '2026-12-27', country: 'JP' });
    r0.state = Object.assign({}, r0.state, { ls: lsC, savedAt: Date.now() });
    r0.rev = 6; r0.state_at = new Date().toISOString();
    await editTripName(p, '삿포로 (이 기기)');
    const conflicted = await until(async () => { const s = await st(p); return !!(s && s.status === 'conflict'); }, 6000);
    ok(conflicted, '[6] 다시 충돌 상태', await st(p));
    await openAcct(p);
    await p.click('#acctConflict [data-acct="resolve-pull"]');
    const pulled = await until(async () => {
      const s = await st(p);
      const trip = await ev(p, () => JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name);
      return !!(s && s.status === 'synced' && trip === '후쿠오카 (계정)');
    }, 9000);
    ok(pulled, '[6] 「계정 데이터 불러오기」 → 이 기기가 계정 기록으로 바뀜', await ev(p, () => localStorage.getItem('pjtc.v01.trip')));
    const keep = await ev(p, () => { try { const o = JSON.parse(localStorage.getItem('pjtc:sync:keep-local') || 'null'); return o ? JSON.parse(o.ls.trip || '{}').name : ''; } catch (e) { return ''; } });
    ok(keep === '삿포로 (이 기기)', '[6] 덮이기 전 이 기기 기록은 보관(pjtc:sync:keep-local)', keep);
    ok(be.rows[uid].rev === 6 && cloudTrip(be, uid) === '후쿠오카 (계정)', '[6] 불러오기는 계정을 바꾸지 않음', { rev: be.rows[uid].rev });
    const ui = await ev(p, () => { document.getElementById('accountCard').open = true; return document.getElementById('acctBody').textContent; });
    ok(/불러오기 전 이 기기 데이터 되돌리기/.test(ui) && /덮기 전 계정 데이터 되돌리기/.test(ui), '[6] 보관함에 두 되돌리기 모두 있음', ui.slice(0, 80));
  }

  /* ══════════ [7] 다른 기기의 새 저장 → 탭 복귀 확인(syncCheck) 때 자동 반영 ══════════ */
  {
    const r0 = be.rows[uid];
    const lsD = JSON.parse(JSON.stringify(r0.state.ls));
    lsD.trip = JSON.stringify({ name: '오키나와 (다른 기기)', start: '2026-12-20', end: '2026-12-27', country: 'JP' });
    r0.state = Object.assign({}, r0.state, { ls: lsD, savedAt: Date.now() });
    r0.rev = 7; r0.state_at = new Date().toISOString();
    await ev(p, () => { PJTC.syncCheck(); });
    const got = await until(async () => {
      const trip = await ev(p, () => JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name);
      const s = await st(p);
      return s && s.status === 'synced' && trip === '오키나와 (다른 기기)';
    }, 9000);
    ok(got, '[7] 탭 복귀 확인 → 다른 기기의 새 기록을 조용히 내려받음(이 기기 편집 없음)', await ev(p, () => localStorage.getItem('pjtc.v01.trip')));
  }

  /* ══════════ [8] 샘플 미리보기 중에는 계정에 올리지 않음 ══════════ */
  {
    const patchBefore = be.patches().length;
    await ev(p, () => { document.getElementById('sampleTripBtn').click(); });
    const sampled = await until(async () => !!(await ev(p, () => { try { return JSON.parse(localStorage.getItem('pjtc.v01.v10') || '{}').sample === true; } catch (e) { return false; } })), 5000);
    ok(sampled, '[8] 샘플 미리보기 시작', sampled);
    await W(2400);
    ok(be.patches().length === patchBefore && cloudTrip(be, uid) === '오키나와 (다른 기기)', '[8] 샘플 중 저장은 계정에 올리지 않음', { p: be.patches().length - patchBefore, cloud: cloudTrip(be, uid) });
    await ev(p, () => { const b2 = document.getElementById('v10SampleExit'); if (b2) b2.click(); });
    const back = await until(async () => {
      const s = await st(p); const trip = await ev(p, () => JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name);
      return s && s.status === 'synced' && trip === '오키나와 (다른 기기)';
    }, 9000);
    ok(back, '[8] 샘플 종료 → 원래 기록 복귀·동기화 유지', await ev(p, () => localStorage.getItem('pjtc.v01.trip')));
    d2State = await snapStorage(p);
  }

  /* ══════════ [9] 이메일 로그인·가입 · 틀린 비밀번호 ══════════ */
  {
    await putDevice(p, {});   /* 새 기기(빈 상태) */
    await openAcct(p);
    await p.check('#acctConsent');
    await p.click('[data-acct="email-toggle"]'); await W(200);
    const form = await p.evaluate(() => ({ e: !!document.getElementById('acctEmail'), p: !!document.getElementById('acctPw') }));
    ok(form.e && form.p, '[9] 이메일 보조 로그인 칸(이메일·비밀번호)', form);
    await p.fill('#acctEmail', 'traveler@example.com');
    await p.fill('#acctPw', 'short');
    await p.click('[data-acct="email-go"]'); await W(250);
    let msg = await p.evaluate(() => (document.querySelector('.acct-msg') || {}).textContent || '');
    ok(/8자 이상/.test(msg), '[9] 8자 미만 비밀번호는 거절', msg);
    await p.fill('#acctPw', 'travel1234');
    await p.click('[data-acct="email-go"]');
    const logged = await until(async () => { const s = await st(p); return !!(s && s.loggedIn && s.status === 'synced'); }, 8000);
    ok(logged, '[9] 처음 이메일은 가입 → 자동 로그인 · 동기화 완료', await st(p));
    const signed = be.log.some(x => x.p === '/auth/v1/signup' && x.body && x.body.email === 'traveler@example.com');
    ok(signed, '[9] signup 호출(Confirm email OFF → 바로 세션)', signed);
    /* 로그아웃 후 틀린 비밀번호 */
    await p.click('[data-acct="logout"]'); await W(200); await p.click('#sheetOk'); await W(400);
    await p.check('#acctConsent');
    await p.click('[data-acct="email-toggle"]'); await W(200);
    await p.fill('#acctEmail', 'traveler@example.com');
    await p.fill('#acctPw', 'wrongpass99');
    await p.click('[data-acct="email-go"]'); await W(600);
    msg = await p.evaluate(() => (document.querySelector('.acct-msg') || {}).textContent || '');
    ok(/이미 가입된 이메일/.test(msg) && !(await st(p)).loggedIn, '[9] 틀린 비밀번호: 이미 가입된 이메일 안내(로그인 안 됨)', msg);
  }

  /* ══════════ [10] 다른 기기에서 열기 → 자동으로 내려받음 · 오류(500) · 오프라인 ══════════ */
  {
    await putDevice(p, d1State);   /* 기기 1을 상태 그대로 다시 연다(기기 1은 그동안 손대지 않음) */
    const pulled = await until(async () => {
      const s = await st(p);
      const trip = await ev(p, () => localStorage.getItem('pjtc.v01.trip') || '');
      return !!(s && s.status === 'synced' && trip.indexOf('오키나와') >= 0);
    }, 12000);
    ok(pulled, '[10] 기기 1 다시 열기: 이 기기는 그대로, 계정이 새로움 → 묻지 않고 자동으로 내려받음', await ev(p, () => localStorage.getItem('pjtc.v01.trip')));
    be.failNextGet = 1;
    await ev(p, () => { PJTC.syncNow(); });
    const errored = await until(async () => { const s = await st(p); return !!(s && s.status === 'error'); }, 5000);
    ok(errored, '[10] 계정 읽기 500 → error 상태', await st(p));
    const ui = await ev(p, () => { document.getElementById('accountCard').open = true; return { stat: (document.getElementById('acctStat') || {}).textContent || '', sum: document.getElementById('acctSum').textContent }; });
    ok(/동기화 오류/.test(ui.stat) && /HTTP 500/.test(ui.stat) && ui.sum === '동기화 오류', '[10] 화면에 오류 상태·이유 표시', ui);
    await ev(p, () => { PJTC.syncNow(); });
    const recovered = await until(async () => { const s = await st(p); return !!(s && s.status === 'synced'); }, 5000);
    ok(recovered, '[10] 다시 지금 동기화 → 정상 복귀', await st(p));
    /* 오프라인 */
    await d.ctx.setOffline(true);
    await editTripName(p, '오프라인 편집');
    const off = await until(async () => { const s = await st(p); return !!(s && s.status === 'offline'); }, 5000);
    ok(off && cloudTrip(be, uid) === '오키나와 (다른 기기)', '[10] 오프라인 저장: 상태 offline · 계정은 그대로(로컬에 먼저 저장됨)', { off, cloud: cloudTrip(be, uid) });
    const localOff = await ev(p, () => JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name);
    ok(localOff === '오프라인 편집', '[10] 오프라인에서도 이 기기 저장은 즉시', localOff);
    await d.ctx.setOffline(false);
    await ev(p, () => { PJTC.syncNow(); });
    const online = await until(async () => { const s = await st(p); return !!(s && s.status === 'synced' && cloudTrip(be, uid) === '오프라인 편집'); }, 7000);
    ok(online, '[10] 연결 후 지금 동기화 → 오프라인 편집이 계정에 올라감', { cloud: cloudTrip(be, uid), s: await st(p) });
  }

  /* ══════════ [11] 로그아웃 — 세션만 지우고 기록 유지 ══════════ */
  {
    await p.click('[data-acct="logout"]'); await W(250);
    const sheet = await ev(p, () => document.getElementById('sheetTitle').textContent);
    await p.click('#sheetOk'); await W(500);
    ok(/로그아웃/.test(sheet || ''), '[11] 로그아웃 확인 시트', sheet);
    const r = await ev(p, () => ({ auth: localStorage.getItem('pjtc:auth'), trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name, s: PJTC.sync(), sum: document.getElementById('acctSum').textContent, body: document.getElementById('acctBody').textContent }));
    ok(r.auth === null && r.s.loggedIn === false && r.s.status === 'off', '[11] 로그아웃: 세션 지움 · 상태 off', { auth: r.auth, st: r.s.status });
    ok(r.trip === '오프라인 편집' && /카카오로 로그인/.test(r.body), '[11] 이 기기 기록은 그대로 · 로그인 화면으로', r.trip);
    ok(!!be.rows[uid] && cloudTrip(be, uid) === '오프라인 편집', '[11] 계정 기록도 그대로', cloudTrip(be, uid));
    ok(be.log.some(x => x.p === '/auth/v1/logout' && x.m === 'POST'), '[11] 서버 세션도 로그아웃 호출', '');
    /* 로그아웃 뒤 저장은 계정을 건드리지 않는다 */
    const n1 = be.log.length;
    await editTripName(p, '로그아웃 뒤 편집');
    await W(2200);
    ok(be.log.length === n1, '[11] 로그아웃 중 저장: 계정 요청 0건', be.log.length - n1);
    ok(cloudTrip(be, uid) === '오프라인 편집', '[11] 계정은 바뀌지 않음', cloudTrip(be, uid));
  }

  /* ══════════ [12] 회원탈퇴 2단 확인 · 함수 미배포(404) ══════════ */
  {
    /* 기기 2 (카카오 로그인 유지) — 상태를 되살려 다시 연다 */
    await putDevice(p, d2State);
    const ready = await until(async () => {
      const s = await st(p);
      const trip = await ev(p, () => JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name);
      return !!(s && s.status === 'synced' && trip === '오프라인 편집');
    }, 12000);
    ok(ready, '[12] (준비) 기기 2 다시 열기 → 계정의 최신 기록(오프라인 편집)을 먼저 받아 둠', await ev(p, () => localStorage.getItem('pjtc.v01.trip')));
    await openAcct(p);
    await p.click('#acctBody [data-acct="delete"]'); await W(250);
    const s1 = await ev(p, () => ({ t: document.getElementById('sheetTitle').textContent, b: document.getElementById('sheetBody').textContent, ok: document.getElementById('sheetOk').textContent }));
    ok(/회원탈퇴 1\/2/.test(s1.t) && /되돌릴 수 없어요/.test(s1.b) && /이 기기의 기록은 그대로 남습니다/.test(s1.b), '[12] 회원탈퇴 1단계: 되돌릴 수 없음·기기 기록 유지 안내', s1.t);
    await p.click('#sheetOk'); await W(250);
    const s2 = await ev(p, () => ({ t: document.getElementById('sheetTitle').textContent, ok: document.getElementById('sheetOk').textContent, danger: document.getElementById('sheetOk').classList.contains('btn-danger') }));
    ok(/2\/2/.test(s2.t) && s2.ok === '탈퇴' && s2.danger, '[12] 회원탈퇴 2단계(빨간 탈퇴 버튼)', s2);
    await p.click('#sheetCancel'); await W(200);
    ok(!!be.rows[uid] && (await st(p)).loggedIn === true, '[12] 2단계에서 취소하면 그대로', await st(p));
    await p.click('#acctBody [data-acct="delete"]'); await W(200); await p.click('#sheetOk'); await W(200); await p.click('#sheetOk');
    const gone = await until(async () => { const s = await st(p); return !!(s && s.loggedIn === false); }, 6000);
    const fc = be.fnCalls[be.fnCalls.length - 1];
    ok(gone && fc && fc.uid === uid && fc.had === 1, '[12] 탈퇴 요청 → Edge Function 호출(confirm=delete · Bearer JWT)', fc);
    ok(be.rows[uid] === undefined && be.users[uid] === undefined && be.unlink.indexOf(uid) >= 0, '[12] 계정 행·auth 사용자·카카오 연결 모두 정리', { row: be.rows[uid], user: be.users[uid], unlink: be.unlink });
    const r = await ev(p, () => ({ auth: localStorage.getItem('pjtc:auth'), trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}').name, s: PJTC.sync(), sum: document.getElementById('acctSum').textContent }));
    ok(r.auth === null && r.s.status === 'off' && r.trip === '오프라인 편집', '[12] 탈퇴 뒤: 세션 지움 · 이 기기 기록은 남음', r);
    ok(r.sum.indexOf('로그인 안 함') >= 0, '[12] 계정 카드가 로그인 전으로 돌아감', r.sum);

    /* 함수 미배포(404) — 이메일 계정으로 다시 로그인해 확인 */
    await putDevice(p, {});
    await openAcct(p);
    await p.check('#acctConsent');
    await p.click('[data-acct="email-toggle"]'); await W(200);
    await p.fill('#acctEmail', 'traveler@example.com');
    await p.fill('#acctPw', 'travel1234');
    await p.click('[data-acct="email-go"]');
    const logged = await until(async () => { const s = await st(p); return !!(s && s.loggedIn && s.status === 'synced'); }, 8000);
    ok(logged, '[12] 이메일 계정으로 다시 로그인', await st(p));
    be.fnMissing = true;
    await p.click('#acctBody [data-acct="delete"]'); await W(200); await p.click('#sheetOk'); await W(200); await p.click('#sheetOk'); await W(600);
    const m = await ev(p, () => ({ msg: (document.querySelector('.acct-msg') || {}).textContent || '', logged: PJTC.sync().loggedIn }));
    ok(/아직 준비 중/.test(m.msg) && m.logged === true, '[12] 함수가 아직 없으면(404) 「준비 중 · 문의 메일」 안내, 로그인 유지', m);
    be.fnMissing = false;
  }
  d.errs.forEach(e => errsAll.push('main: ' + e));
  await closeDevice(d);   /* 스레드 한도를 아끼려 다음 기기 전에 창을 닫는다 */

  /* ══════════ [13] 카카오톡 인앱 — 브라우저로 열기 유도 ══════════ */
  {
    const be2 = makeBackend();
    const d5 = await openDevice(b, be2, { ua: 'Mozilla/5.0 (Linux; Android 13; SM-S911N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 KAKAOTALK/10.4.0' });
    await putDevice(d5.p, {});
    await openAcct(d5.p);
    const r = await ev(d5.p, () => ({ btns: [...document.querySelectorAll('#acctBody [data-acct]')].map(x => x.dataset.acct), txt: document.getElementById('acctBody').textContent, ext: PJTC.externalTarget(navigator.userAgent, location.href) }));
    ok(r.btns.indexOf('inappgo') >= 0 && r.btns.indexOf('inapptry') >= 0 && r.btns.indexOf('kakao') < 0, '[13] 카톡 인앱: 카카오 로그인 버튼 대신 「브라우저로 열기」 유도', r.btns);
    ok(/크롬·사파리로 열어/.test(r.txt) && /브라우저로 열기/.test(r.txt), '[13] 인앱 안내 문구', r.txt.slice(0, 80));
    ok(r.ext && r.ext.kind === 'go' && r.ext.url.indexOf('kakaotalk://web/openExternal?url=') === 0, '[13] 크롬·사파리로 열기 = kakaotalk://web/openExternal 스킴', r.ext);
    await d5.p.click('[data-acct="inapptry"]'); await W(200);
    const after = await ev(d5.p, () => [...document.querySelectorAll('#acctBody [data-acct]')].map(x => x.dataset.acct));
    ok(after.indexOf('kakao') >= 0 && after.indexOf('email-toggle') >= 0, '[13] 「여기서 그래도 시도」 → 로그인 버튼 표시', after);
    d5.errs.forEach(e => errsAll.push('d5: ' + e));
    await closeDevice(d5);
  }

  /* ══════════ [14] 정적 점검 ══════════ */
  {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    const cbj = fs.readFileSync(path.join(ROOT, 'auth/callback.js'), 'utf8');
    const sql = fs.readFileSync(path.join(ROOT, 'supabase/travel_console_v37_sync.sql'), 'utf8');
    const fn = fs.readFileSync(path.join(ROOT, 'supabase/functions/travel-account-delete/index.ts'), 'utf8');
    const pv = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    const tm = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');

    ok(/connect-src[^;]*https:\/\/dvguhjohruxjlynysams\.supabase\.co/.test(html), '[14] index CSP connect-src 에 Supabase 도메인', '');
    ok(!/<script[^>]+\bsrc=/.test(html), '[14] 외부 스크립트 0 (supabase-js 없이 Auth REST 직접 호출)', '');
    ok(/SYNC_TABLE = 'travel_user_state'/.test(html) && /\/auth\/v1\/authorize\?provider=kakao/.test(html) && /code_challenge_method=s256/.test(html), '[14] 앱: travel_user_state · 카카오 PKCE(S256)', '');
    ok(/const SYNC_SKIP = \{ preSample: 1, inAppHide: 1, fold: 1, bkAt: 1, 'review\.ask': 1, 'review\.done': 1, 'review\.mine': 1 \}/.test(html), '[14] 기기 전용 키(샘플·후기 1회 질문 등)는 동기화 제외', '');
    ok(/\/auth\//.test(sw) && /const VERSION = 'v3\.7\.3';/.test(sw), '[14] sw.js: v3.7.3 · /auth/ 캐시 우회', '');
    const cbInline = /<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(cb);
    ok(!cbInline && /script-src 'self'/.test(cb) && /connect-src[^;]*dvguhjohruxjlynysams\.supabase\.co/.test(cb), '[14] 콜백 페이지: 인라인 스크립트 0 · CSP self + Supabase', cbInline);
    ok(/grant_type=pkce/.test(cbj) && /auth_code/.test(cbj) && /code_verifier/.test(cbj) && /kakaotalk:\/\/web\/openExternal/.test(cbj), '[14] 콜백 JS: PKCE 교환 · 인앱이면 브라우저로 열기', '');
    ok(/pjtc:authnext/.test(cbj) && /indexOf\(BASE\) !== 0/.test(cbj), '[14] 콜백: 같은 사이트 안 복귀 주소만 허용', '');
    ok(/enable row level security/i.test(sql) && (sql.match(/auth\.uid\(\) = user_id/g) || []).length >= 4, '[14] SQL: RLS on · select/insert/update/delete 모두 auth.uid() = user_id', (sql.match(/auth\.uid\(\) = user_id/g) || []).length);
    ok(/revoke all on table public\.travel_user_state from public, anon/i.test(sql) && /grant select, insert, update, delete on table public\.travel_user_state to authenticated/i.test(sql), '[14] SQL: anon 차단 · authenticated 만 권한', '');
    ok(/references auth\.users\(id\) on delete cascade/i.test(sql) && /prev_state jsonb/i.test(sql) && /notify pgrst, 'reload schema'/i.test(sql), '[14] SQL: auth.users FK cascade · prev_state · notify pgrst', '');
    ok(/create table if not exists/i.test(sql) && /drop policy if exists/i.test(sql), '[14] SQL: 재실행 안전(if not exists · drop policy if exists)', '');
    ok(/drop table if exists public\.travel_user_state/s.test(sql) && /-- .*drop table if exists public\.travel_user_state/s.test(sql), '[14] SQL: 롤백(drop table)은 주석으로만 — 자동 실행 안 됨', '');
    ok(/body\.confirm/.test(fn) && /kapi\.kakao\.com\/v1\/user\/unlink/.test(fn) && /\/auth\/v1\/admin\/users\//.test(fn) && /travel_user_state/.test(fn) && /KAKAO_ADMIN_KEY/.test(fn), '[14] Edge Function: JWT 확인 · 행 삭제 · 카카오 unlink · auth 사용자 삭제', '');
    ok(/계정 정보/.test(pv) && /Kakao/.test(pv) && /회원탈퇴/.test(pv) && /계정에 저장한 여행 기록/.test(pv) && /Supabase Auth/.test(pv) && /서울 리전/.test(pv) && /삭제를 요청할 때까지/.test(pv) && /밍기적약사/.test(pv), '[14] privacy.html: 계정 정보·Kakao·회원탈퇴·계정 저장 항목', '');
    ok(!/최산호|감성약국/.test(pv) && !/최산호|감성약국/.test(tm), '[14] 방침·약관: 실명·약국명 없이 밍기적약사', '');
    ok(/제4조 \(계정과 로그인\)/.test(tm) && /만 14세 미만/.test(tm) && /회원탈퇴/.test(tm) && /로그인은 선택/.test(tm), '[14] terms.html: 계정·로그인 조항·14세 미만·탈퇴', '');
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json" id="faqLd">\s*([\s\S]*?)<\/script>/)[1]);
    const qa = ld.mainEntity.find(x => /어디에 저장/.test(x.name));
    ok(qa && /로그인은 선택/.test(qa.acceptedAnswer.text) && /다른 기기/.test(qa.acceptedAnswer.text), '[14] FAQ·JSON-LD 답에 선택 로그인·기기 간 동기화 반영', qa && qa.acceptedAnswer.text.slice(0, 60));
    ok(/accountCard/.test(html) && /계정·기기 동기화/.test(html), '[14] 전체 메뉴에 계정·기기 동기화 항목', '');

    /* 방침·약관 · 콜백 오류 화면 (같은 창에서 차례로) */
    const d6 = await openDevice(b, be);
    const q = d6.p;
    for (const f of ['privacy.html', 'terms.html']) {
      await q.goto(BASE + f);
      const r = await q.evaluate(() => ({ scripts: document.scripts.length, ov: document.documentElement.scrollWidth - innerWidth }));
      ok(r.scripts === 0 && r.ov <= 0, '[14] ' + f + ': 스크립트 0 · 390px 넘침 0', r);
    }
    await q.goto(BASE + 'auth/callback.html'); await W(400);
    const cbErr = await q.evaluate(() => ({ err: !document.getElementById('cbError').className.match(/hide/), title: document.getElementById('cbTitle').textContent, retry: document.getElementById('cbRetry').getAttribute('href') }));
    ok(cbErr.err && /로그인/.test(cbErr.title) && /\?login=1/.test(cbErr.retry || ''), '[14] 콜백: 코드 없음 → 쉬운 안내 + 다시 로그인', cbErr);
    d6.errs.forEach(e => errsAll.push('d6: ' + e));
    await closeDevice(d6);
  }

  ok(errsAll.length === 0, '[15] 페이지 오류 0', errsAll.slice(0, 5));
  await b.close();
  srv.close();
  console.log('\n통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); try { if (srv) srv.close(); } catch (x) { /* noop */ } process.exit(2); });
