/* v3.5.8 "한 줄 후기 — 후기 벽 · 판정 뒤 1회 요청 · 인앱 후기 모달" 회귀 테스트
   [1] 후기 벽(빈 상태·3장·이벤트 표기·불러오기 실패) · [2] 판정 뒤 1회성 요청(미확인 제외·닫으면 다시 안 물음)
   [3] 인앱 후기 모달(검증·보내는 값·성공 안내) · [4] 버전 일관성 · [5] 대비·터치 · [6] 오류·외부 요청 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const ROWS = [
  { id: 'a1', app_id: 'travel-console', stars: 5, content: '태국에 타이레놀 가져갔는데 반입 판정이 딱 맞았어요', role: '해외여행 준비 중', display_month: '2026년 12월', is_event: false, created_at: '2026-12-15T01:00:00Z' },
  { id: 'a2', app_id: 'travel-console', stars: 4, content: '처방약 서류를 미리 알 수 있어서 출국 전에 준비했습니다', role: '처방약 복용 중', display_month: '2026년 12월', is_event: true, created_at: '2026-12-14T01:00:00Z' },
  { id: 'a3', app_id: 'travel-console', stars: 5, content: '부모님 약 챙기다가 이걸로 한 번에 확인했어요', role: '가족·부모님 약 확인', display_month: '2026년 11월', is_event: false, created_at: '2026-12-13T01:00:00Z' },
  { id: 'a4', app_id: 'travel-console', stars: 3, content: '네 번째 후기는 화면에 나오면 안 됩니다', role: '기타', display_month: '2026년 11월', is_event: false, created_at: '2026-12-12T01:00:00Z' }
];
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*, apikey, authorization, content-type, prefer',
  'access-control-allow-methods': 'GET, POST, OPTIONS'
};

/* 테스트용 Supabase 모의 서버: 후기 조회는 rows, 쓰기는 잡아 둔다 */
async function mockSupa(ctx, opts) {
  const o = opts || {};
  const got = { gets: [], posts: [] };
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
    const rows = o.rows || [];
    await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(rows) });
  });
  return got;
}

async function fresh(b, hash, theme, opts) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme || 'light' });
  /* v3.7.3: 새로 고침 때도 init script가 돌아 상태(review.ask 포함)를 덮어쓰던 검사 쪽 문제 → 처음 한 번만 넣는다 */
  /* v3.7.7: 새 문서의 첫 스크립트(앱 코드 실행 전)에서 pjtc 저장소가 이어졌는지 기록 — file:// localStorage 전달 flake 판별용 */
  await ctx.addInitScript(() => { try { window.__tcBootKeys = Object.keys(localStorage).filter(k => k.indexOf('pjtc.v01.') === 0).length; } catch (e) { window.__tcBootKeys = -1; } });
  await ctx.addInitScript(t => { try { if (!localStorage.getItem('pjtc.v01.state')) localStorage.setItem('pjtc.v01.state', JSON.stringify({ theme: t })); } catch (e) { } }, theme || 'light');
  await ctx.addInitScript(() => { globalThis.plain = s => String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); });
  const got = await mockSupa(ctx, opts);
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u)) reqs.push(u); });
  await p.goto(URL + (hash || '')); await W(700);
  return { ctx, p, errs, reqs, got };
}
async function addMed(p, name, ck) {
  if (ck) { await p.selectOption('#mkCountry', ck); await W(150); }
  await p.fill('#mkName', name); await p.click('#mkAdd'); await W(350);
}
async function clearMeds(p) {
  for (let i = 0; i < 25; i++) {
    const n = await p.evaluate(() => { const b = document.querySelector('#mkList [data-mkdel]'); if (!b) return 0; b.click(); return 1; });
    if (!n) return;
    await W(120);
  }
}

(async () => {
  const b = await chromium.launch();

  /* ── [1] 후기 벽 ─────────────────────────────────────────────── */
  {
    const { ctx, p, errs, got } = await fresh(b, '#safe');
    const where = await p.evaluate(() => {
      const wall = document.getElementById('review-wall');
      const panel = document.getElementById('panel-safe');
      const more = document.getElementById('safeMore');
      return {
        inSafe: !!wall && wall.closest('#panel-safe') === panel,
        atBottom: !!wall && panel.lastElementChild === wall,
        afterMore: !!wall && !!more && !!(more.compareDocumentPosition(wall) & Node.DOCUMENT_POSITION_FOLLOWING),
        head: plain((wall.querySelector('h2') || {}).textContent),
        body: plain(document.getElementById('rvBody').textContent),
        btn: plain((document.getElementById('rvWallWrite') || {}).textContent),
        reloadHidden: document.getElementById('rvWallReload').hidden,
        hover: plain((wall.querySelector('.rv-fine') || {}).textContent)
      };
    });
    ok(where.inSafe, '[1] 후기 벽이 약사 안전(#rx) 화면 안에 있다', where);
    ok(where.atBottom && where.afterMore, '[1] 후기 벽은 화면 맨 아래(더 자세히 다음)', where);
    ok(where.head === '💬 써보신 분의 한 줄', '[1] 제목은 써보신 분의 한 줄', where.head);
    ok(where.body === '아직 첫 후기를 기다리고 있어요. 써보신 분의 한 줄이 이 자리의 첫 번째가 됩니다.', '[1] 0건이면 정직한 빈 상태 문장 그대로', where.body);
    ok(where.btn === '한 줄 후기 남기기 (30초)', '[1] 빈 상태에 후기 남기기(30초) 버튼', where.btn);
    ok(where.reloadHidden === true, '[1] 정상 0건에는 다시 불러오기 버튼을 숨긴다', where.reloadHidden);
    ok(/공개에 동의하고 확인을 마친/.test(where.hover) && /가짜 후기는 올리지 않습니다/.test(where.hover), '[1] 확인·공개 동의한 후기만 보인다는 안내', where.hover);
    ok(got.gets.length === 1 && /public_app_reviews/.test(got.gets[0]) && /app_id=eq\.travel-console/.test(got.gets[0]) && /limit=3/.test(got.gets[0]), '[1] 공개 뷰만, travel-console, limit=3으로 한 번 조회', got.gets);
    ok(errs.length === 0, '[1] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* QR 집중 모드(#rx)에서도 후기 벽이 보인다 */
  {
    const { ctx, p } = await fresh(b, '#rx');
    const r = await p.evaluate(() => {
      const wall = document.getElementById('review-wall');
      return { mode: document.body.classList.contains('rx-mode'), disp: getComputedStyle(wall).display, mk: getComputedStyle(document.getElementById('mkCard')).display, more: getComputedStyle(document.getElementById('safeMore')).display };
    });
    ok(r.mode && r.disp !== 'none', '[1] QR 집중 모드에서도 후기 벽이 보인다(판정 뒤에 이어서)', r);
    ok(r.mk !== 'none' && r.more === 'none', '[1] 모드에서는 판정 카드만 남고 나머지 도구는 숨긴다', r);
    await ctx.close();
  }

  /* 후기가 있으면 최대 3장 · 별점·역할·월·이벤트 표기 */
  {
    const { ctx, p, got } = await fresh(b, '#safe', 'light', { rows: ROWS });
    await W(300);
    const r = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('#rvBody .rv-card')];
      return {
        n: cards.length,
        txt: cards.map(c => plain(c.textContent)),
        stars: [...document.querySelectorAll('#rvBody .rv-stars')].map(e => e.getAttribute('aria-label')),
        event: [...document.querySelectorAll('#rvBody .rv-event')].map(e => plain(e.textContent)),
        role: [...document.querySelectorAll('#rvBody .rv-role')].map(e => plain(e.textContent)),
        month: [...document.querySelectorAll('#rvBody .rv-month')].map(e => plain(e.textContent)),
        who: !document.getElementById('rvWho').hidden,
        empty: !!document.querySelector('#rvBody .rv-empty')
      };
    });
    ok(r.n === 3, '[1] 서버가 4건을 보내도 화면은 3장까지', r.n);
    ok(r.empty === false, '[1] 후기가 있으면 빈 상태 문장을 쓰지 않는다', r.empty);
    ok(r.txt[0] === '★★★★★2026년 12월태국에 타이레놀 가져갔는데 반입 판정이 딱 맞았어요해외여행 준비 중', '[1] 카드 = 별점·월·한 줄·역할', r.txt[0]);
    ok(r.stars[0] === '별점 5점 중 5점' && r.stars[1] === '별점 5점 중 4점', '[1] 별점은 화면 낭독기용 이름을 가진다', r.stars);
    ok(r.event.length === 1 && r.event[0] === '🎁 이벤트 참여 후기', '[1] 보상이 있는 후기에만 이벤트 참여 표기', r.event);
    ok(r.role.join('|') === '해외여행 준비 중|처방약 복용 중|가족·부모님 약 확인', '[1] 역할 표기', r.role);
    ok(r.month.join('|') === '2026년 12월|2026년 12월|2026년 11월', '[1] 월 표기', r.month);
    ok(r.who === true, '[1] 후기가 있으면 ‘확인 후 올라온 후기’ 표기', r.who);
    ok(!r.txt.some(t => /네 번째/.test(t)), '[1] 네 번째 후기는 그리지 않는다', r.txt);
    ok(got.gets.length === 1, '[1] 후기 조회는 한 번만', got.gets);
    await ctx.close();
  }

  /* 불러오기 실패·오프라인: 가짜로 채우지 않고 빈 상태 + 다시 불러오기 */
  {
    const { ctx, p } = await fresh(b, '#safe', 'light', { failGet: true });
    await W(400);
    const r = await p.evaluate(() => ({
      body: plain(document.getElementById('rvBody').textContent),
      cards: document.querySelectorAll('#rvBody .rv-card').length,
      reload: !document.getElementById('rvWallReload').hidden
    }));
    ok(/아직 첫 후기를 기다리고 있어요/.test(r.body), '[1] 실패해도 정직한 빈 상태를 보여 준다', r.body);
    ok(r.cards === 0, '[1] 실패 때 가짜 후기 카드를 만들지 않는다', r.cards);
    ok(r.reload === true, '[1] 실패하면 다시 불러오기 버튼', r.reload);
    await ctx.close();
  }

  /* 실패 뒤 다시 불러오기 → 성공하면 카드가 뜬다 */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    let n = 0;
    await ctx.route(SUPA + '/**', async route => {
      const req = route.request();
      if (req.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
      n++;
      if (n === 1) { await route.abort('failed'); return; }
      await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(ROWS.slice(0, 1)) });
    });
    const p = await ctx.newPage();
    await p.goto(URL + '#safe'); await W(800);
    await p.click('#rvWallReload'); await W(600);
    const r = await p.evaluate(() => ({ cards: document.querySelectorAll('#rvBody .rv-card').length, reload: !document.getElementById('rvWallReload').hidden }));
    ok(r.cards === 1 && r.reload === false, '[1] 다시 불러오기로 회복하면 카드가 뜨고 재시도 버튼이 사라진다', r);
    await ctx.close();
  }

  /* ── [2] 판정 결과 아래 1회성 요청 ───────────────────────────── */
  {
    const { ctx, p } = await fresh(b, '#safe');
    ok(await p.evaluate(() => document.getElementById('rvAsk').hidden), '[2] 약을 넣기 전에는 묻지 않는다');
    await addMed(p, '타이레놀');
    const a = await p.evaluate(() => {
      const el = document.getElementById('rvAsk');
      const share = document.getElementById('mkShareNow');
      return {
        shown: !el.hidden,
        afterShare: !!(share.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
        inCard: el.closest('#mkCard') === document.getElementById('mkCard'),
        title: plain(el.querySelector('.rv-ask-t').textContent),
        body: plain(el.querySelector('.rv-ask-b').textContent),
        btns: [plain(document.getElementById('rvAskGo').textContent), plain(document.getElementById('rvAskNo').textContent)]
      };
    });
    ok(a.shown, '[2] 확정 판정(🟢) 직후 후기를 묻는다', a);
    ok(a.inCard && a.afterShare, '[2] 판정 카드 안, 공유 버튼 바로 아래', a);
    ok(a.title === '판정 결과가 도움이 됐나요?', '[2] 제목 문구', a.title);
    ok(a.body === '어느 나라, 어떤 약으로 확인하셨는지 한 줄이면 다음 여행자에게 큰 도움이 됩니다.', '[2] 본문 문구', a.body);
    ok(a.btns[0] === '한 줄 후기 남기기' && a.btns[1] === '괜찮아요', '[2] 버튼 문구', a.btns);

    /* 미확인 판정에는 묻지 않는다 */
    await addMed(p, '슈도에페드린', 'TH');
    const un = await p.evaluate(() => ({ shown: PJTC.rvAskShown(), lv: PJTC.mkJudge('슈도에페드린', 'TH') }));
    ok(un.lv.un === 'full', '[2] 태국+슈도에페드린은 미확인 판정', un.lv);
    ok(un.shown === false, '[2] 미확인 판정에는 후기를 묻지 않는다', un);

    /* 미확인 약을 지우면 다시 묻는다(아직 닫지 않았으므로) */
    await clearMeds(p);
    await addMed(p, '타이레놀', 'JP');
    ok(await p.evaluate(() => PJTC.rvAskShown()), '[2] 미확인을 지우고 확정 판정만 남으면 다시 묻는다', await p.evaluate(() => ({ e: PJTC.rvEligible(), k: PJTC.rvKeys() })));
    await ctx.close();
  }

  /* 닫으면 다시 안 묻는다(같은 기기) + 새로 고쳐도 안 묻는다 */
  {
    const { ctx, p } = await fresh(b, '#safe');
    await addMed(p, '타이레놀');
    await p.click('#rvAskNo'); await W(250);
    const s1 = await p.evaluate(() => ({ shown: PJTC.rvAskShown(), keys: PJTC.rvKeys(), toast: plain((document.getElementById('toastHost') || {}).textContent) }));
    ok(s1.shown === false && s1.keys.ask === '1', '[2] 괜찮아요를 누르면 이 기기에서 다시 묻지 않는다', s1);
    ok(/나중에 언제든/.test(s1.toast), '[2] 닫을 때 후회 없는 안내(나중에 언제든)', s1.toast);
    await addMed(p, '아스피린');
    ok(await p.evaluate(() => !PJTC.rvAskShown()), '[2] 약을 더 넣어도 다시 묻지 않는다');
    await p.reload(); await W(1200);
    /* v3.7.7: file:// 저장소 전달 flake 진단(재현 3/12, 프로브로 확인) — 새 문서 첫 스크립트(__tcBootKeys, 앱 코드 실행 전)에서
       pjtc 저장소가 통째로 비어 있으면 브라우저가 직전 문서의 쓰기를 넘기지 못한 환경 문제다(앱의 삭제 호출 0건).
       이 경우에만 최대 2번 다시 닫고 새로 고침해 이어서 확인한다. 저장소는 넘어왔는데 review.ask만 없으면 앱 문제이므로 그대로 실패. */
    let envRetry = 0;
    while (envRetry < 2 && await p.evaluate(() => PJTC.rvKeys().ask !== '1' && window.__tcBootKeys === 0)) {
      envRetry++;
      console.log('ENV-RETRY [2] 새 문서 첫 스크립트에서 pjtc 저장소 0개(file:// 전달 flake) — 다시 닫고 새로고침 ' + envRetry);
      await addMed(p, '타이레놀'); await W(250);
      if (await p.evaluate(() => { const b = document.getElementById('rvAskNo'); return !!(b && b.offsetParent); })) { await p.click('#rvAskNo'); await W(250); }
      await p.reload(); await W(1200);
    }
    await addMed(p, '타이레놀');
    await W(300);
    const afterReload = await p.evaluate(() => ({ shown: PJTC.rvAskShown(), keys: PJTC.rvKeys(), n: document.querySelectorAll('#mkList .mk-item').length, elig: PJTC.rvEligible(), boot: window.__tcBootKeys }));
    ok(afterReload.shown === false && afterReload.keys.ask === '1', '[2] 새로 고친 뒤에도 다시 묻지 않는다', afterReload);
    await ctx.close();
  }

  /* 요청에서 모달을 열면 그 자리에서 묻지 않고 후기 모달이 열린다 */
  {
    const { ctx, p } = await fresh(b, '#safe');
    await addMed(p, '타이레놀');
    await p.click('#rvAskGo'); await W(350);
    const r = await p.evaluate(() => ({ open: !document.getElementById('rvSheet').hidden, shown: PJTC.rvAskShown(), keys: PJTC.rvKeys(), locked: document.body.classList.contains('rv-open') }));
    ok(r.open && r.shown === false && r.keys.ask === '1' && r.locked, '[2] 한 줄 후기 남기기 → 모달이 열리고 요청은 사라진다', r);
    await ctx.close();
  }

  /* ── [3] 인앱 후기 모달 ─────────────────────────────────────── */
  {
    const { ctx, p, got } = await fresh(b, '#safe', 'light', { rows: [] });
    await p.click('#rvWallWrite'); await W(350);
    const form = await p.evaluate(() => {
      const box = document.getElementById('rvSheet');
      const stars = [...box.querySelectorAll('.rv-star')];
      return {
        open: !box.hidden,
        title: plain(box.querySelector('h2').textContent),
        stars: stars.length,
        starH: stars.map(s => Math.round(s.getBoundingClientRect().height)),
        starsLbl: stars.map(s => s.getAttribute('aria-label')),
        max: document.getElementById('rvText').getAttribute('maxlength'),
        cnt: plain(document.getElementById('rvCnt').textContent),
        roles: [...box.querySelectorAll('[data-rvrole]')].map(x => plain(x.textContent)),
        cons: [...box.querySelectorAll('[data-rvconsent]')].map(x => plain(x.textContent)),
        note: !!document.getElementById('rvNote'),
        noteLab: plain(box.querySelectorAll('.rv-field > span')[4].textContent),
        dialogLabel: box.querySelector('.rv-sheet').getAttribute('aria-labelledby')
      };
    });
    ok(form.open, '[3] 후기 모달이 열린다', form);
    ok(form.title === '💬 한 줄 후기', '[3] 모달 제목', form.title);
    ok(form.stars === 5 && form.starH.every(h => h >= 44), '[3] 별점 5개 · 44px 이상', form);
    ok(form.starsLbl.join('|') === '별 1개|별 2개|별 3개|별 4개|별 5개', '[3] 별점 버튼 이름', form.starsLbl);
    ok(form.max === '160' && form.cnt === '0/160', '[3] 한 줄 후기 160자 제한 + 글자 수', form);
    ok(form.roles.join('|') === '해외여행 준비 중|처방약 복용 중|가족·부모님 약 확인|기타', '[3] 상황·역할 4지선다', form.roles);
    ok(form.cons.join('|') === '네, 공개해도 돼요|아니요, 참고만 해주세요', '[3] 첫 화면 공개 동의 2지선다', form.cons);
    ok(form.note && /아쉬웠던 점 한 줄 \(선택 · 비공개\)/.test(form.noteLab), '[3] 비공개 아쉬운 점(선택)', form.noteLab);
    ok(form.dialogLabel === 'rvH', '[3] 모달은 제목과 연결된 대화상자', form.dialogLabel);

    /* 검증 순서: 별점 → 글자 수 → 역할 → 공개 여부 */
    await p.click('#rvSend'); await W(200);
    ok(/별점을 먼저/.test(await p.evaluate(() => PJTC.rvForm().err)), '[3] 별점 없이 보내면 안내', await p.evaluate(() => PJTC.rvForm().err));
    await p.click('[data-rvstar="5"]'); await W(120);
    await p.fill('#rvText', '좋'); await p.click('#rvSend'); await W(200);
    ok(/2자 이상/.test(await p.evaluate(() => PJTC.rvForm().err)), '[3] 1자 후기는 거절', await p.evaluate(() => PJTC.rvForm().err));
    await p.fill('#rvText', '태국 여행 전에 확인했어요'); await W(120);
    ok(await p.evaluate(() => plain(document.getElementById('rvCnt').textContent)) === '14/160', '[3] 글자 수 표시가 따라온다', await p.evaluate(() => document.getElementById('rvCnt').textContent));
    await p.click('#rvSend'); await W(200);
    ok(/어떤 상황/.test(await p.evaluate(() => PJTC.rvForm().err)), '[3] 역할 없이 보내면 안내');
    await p.click('[data-rvrole="해외여행 준비 중"]'); await W(120);
    await p.click('#rvSend'); await W(200);
    ok(/공개해도 될지/.test(await p.evaluate(() => PJTC.rvForm().err)), '[3] 공개 여부 없이 보내면 안내');
    ok(got.posts.length === 0, '[3] 검증을 통과하기 전에는 서버로 보내지 않는다', got.posts.length);

    /* 보내기: 값 확인 */
    await p.click('[data-rvconsent="1"]'); await W(120);
    await p.fill('#rvNote', '나라별 기준이 더 늘어나면 좋겠어요');
    await p.click('#rvSend'); await W(600);
    const post = got.posts[0] || {};
    ok(got.posts.length === 1 && /\/rest\/v1\/app_reviews$/.test(post.url || ''), '[3] app_reviews 표로 POST', post.url);
    ok(post.body && post.body.app_id === 'travel-console' && post.body.stars === 5 && post.body.content === '태국 여행 전에 확인했어요', '[3] 보내는 값: app_id·별점·한 줄', post.body);
    ok(post.body && post.body.role === '해외여행 준비 중' && post.body.consent_public === true, '[3] 보내는 값: 역할·공개 동의', post.body);
    ok(post.body && post.body.improvement_note === '나라별 기준이 더 늘어나면 좋겠어요', '[3] 아쉬운 점은 비공개 칸으로', post.body);
    ok(post.body && post.body.approved === false && post.body.is_event === false, '[3] 승인·이벤트는 앱이 스스로 켜지 않는다', post.body);
    ok(post.headers && /sb_publishable_/.test(post.headers.apikey || ''), '[3] anon 공개 키로 보낸다', post.headers && post.headers.apikey);
    const done = await p.evaluate(() => ({ txt: plain(document.getElementById('rvBodyForm').textContent), keys: PJTC.rvKeys() }));
    ok(/소중한 한 줄 고맙습니다/.test(done.txt), '[3] 보낸 뒤 안내 문구', done.txt);
    ok(done.keys.done === '1' && done.keys.ask === '1', '[3] 남긴 기기에서는 다시 묻지 않는다', done.keys);
    await p.click('#rvDoneClose'); await W(250);
    ok(await p.evaluate(() => document.getElementById('rvSheet').hidden), '[3] 닫기로 닫힌다');
    await ctx.close();
  }

  /* 공개 거부(아니요) + 보내기 실패 */
  {
    const { ctx, p, got } = await fresh(b, '#safe', 'light', { failPost: true });
    await p.click('#rvWallWrite'); await W(300);
    await p.click('[data-rvstar="3"]'); await W(100);
    await p.fill('#rvText', '참고만 하세요'); await W(100);
    await p.click('[data-rvrole="기타"]'); await W(100);
    await p.click('[data-rvconsent="0"]'); await W(100);
    await p.click('#rvSend'); await W(600);
    const r = await p.evaluate(() => ({ err: plain(document.getElementById('rvBodyForm').textContent), keys: PJTC.rvKeys(), txt: document.getElementById('rvText') && document.getElementById('rvText').value }));
    ok(got.posts[0] && got.posts[0].body.consent_public === false, '[3] ‘아니요, 참고만’은 consent_public=false로 보낸다', got.posts[0] && got.posts[0].body);
    ok(/보내지 못했어요/.test(r.err), '[3] 실패하면 실패 안내', r.err);
    ok(r.keys.done === null && r.txt === '참고만 하세요', '[3] 실패해도 적은 내용은 그대로 남는다', r);
    /* 닫기: Esc·바깥 누르기 */
    await p.keyboard.press('Escape'); await W(200);
    ok(await p.evaluate(() => document.getElementById('rvSheet').hidden), '[3] Esc로 닫힌다');
    await ctx.close();
  }

  /* 모달에서 별점·역할을 눌러도 적은 글이 유지된다 */
  {
    const { ctx, p } = await fresh(b, '#safe');
    await p.click('#rvWallWrite'); await W(300);
    await p.fill('#rvText', '적은 글이 유지되어야 합니다');
    await p.click('[data-rvstar="4"]'); await W(150);
    await p.click('[data-rvrole="처방약 복용 중"]'); await W(150);
    const r = await p.evaluate(() => ({ txt: document.getElementById('rvText').value, stars: PJTC.rvForm().stars, role: PJTC.rvForm().role }));
    ok(r.txt === '적은 글이 유지되어야 합니다' && r.stars === 4 && r.role === '처방약 복용 중', '[3] 칩·별점을 눌러도 적은 글과 선택이 유지된다', r);
    await ctx.close();
  }

  /* ── [4] 버전 일관성 ───────────────────────────────────────── */
  {
    const { ctx, p } = await fresh(b, '#safe');
    const v = await p.evaluate(() => ({
      app: PJTC.appVersion, ver: PJTC.version,
      brand: plain(document.querySelector('.brand-ver').textContent),
      foot: plain(document.getElementById('footVer').textContent)
    }));
    ok(v.app === '3.7.9' && v.ver === '3.7', '[4] APP_VER 3.7.7', v);
    ok(v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[4] 헤더·푸터 표기', v);
    const sw = require('fs').readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[4] sw.js 캐시 키 v3.7.7');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.5\.8 —/.test(sheet) && /후기 벽/.test(sheet) && /판정 결과가 도움이 됐나요/.test(sheet), '[4] 새 기능 시트에 v3.5.8 후기 안내', sheet.slice(0, 300));
    await ctx.close();
  }

  /* ── [5] 대비·터치 ─────────────────────────────────────────── */
  for (const theme of ['light', 'dark']) {
    const { ctx, p } = await fresh(b, '#safe', theme, { rows: ROWS });
    await W(250);
    const ratios = await p.evaluate(() => {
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
      const pick = sel => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth);
      return {
        text: pick('#rvBody .rv-text').map(one), month: pick('#rvBody .rv-month').map(one),
        role: pick('#rvBody .rv-role').map(one), fine: pick('.rv-fine').map(one),
        btns: pick('#review-wall .btn').map(e => Math.round(e.getBoundingClientRect().height))
      };
    });
    ok(ratios.text.length === 3 && ratios.text.every(x => x >= 4.5), '[5] ' + theme + ' 후기 한 줄 대비 4.5:1', ratios.text);
    ok(ratios.month.length === 3 && ratios.month.every(x => x >= 4.5), '[5] ' + theme + ' 월 표기 대비 4.5:1', ratios.month);
    ok(ratios.role.length === 3 && ratios.role.every(x => x >= 4.5), '[5] ' + theme + ' 역할 표기 대비 4.5:1', ratios.role);
    ok(ratios.fine.length >= 1 && ratios.fine.every(x => x >= 4.5), '[5] ' + theme + ' 안내 문구 대비 4.5:1', ratios.fine);
    ok(ratios.btns.length >= 1 && ratios.btns.every(h => h >= 44), '[5] ' + theme + ' 후기 벽 버튼 44px 이상', ratios.btns);
    await ctx.close();
  }

  /* ── [6] 가짜 후기·숫자 없음 · 외부 요청은 후기 서버뿐 ─────────── */
  {
    const { ctx, p, errs, reqs } = await fresh(b, '#safe', 'light', { rows: ROWS });
    await addMed(p, '타이레놀');
    await p.click('#rvAskGo'); await W(300);
    const txt = plain(await p.textContent('body'));
    ok(!/명이 사용|명이 이용|누적 다운로드|평균 만족도|실사용자 \d/.test(txt), '[6] 가짜 이용자 수·가짜 평균이 없다');
    ok(reqs.every(u => u.indexOf(SUPA) === 0), '[6] 외부 요청은 후기 서버 한 곳뿐', reqs);
    ok(errs.length === 0, '[6] 페이지 오류 0', errs);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
