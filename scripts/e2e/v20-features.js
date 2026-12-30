/* v2.0 신규 기능 테스트: 새 IA(오늘·예약·약사 안전·번역·돈) · 오늘 한 장 · 약 반입 판정 · 증상 카드 · 복약 확인서 ·
   상비약 키트 · 바로 번역(기기 내장 → 번역 서버(동의) → 파파고·구글) · 동행 정산
   외부 번역 서버(MyMemory)는 테스트에서 Playwright route로 모의 응답을 준다(실제 요청 0). */
const { chromium } = require('playwright');
const path = require('path');
const PAGE_URL = 'file://' + path.resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* 이 테스트는 23개 블록을 각각 새 컨텍스트로 연다. 이 실행 환경은 메모리가 좁아
   컨텍스트가 쌓이면 렌더러가 죽으므로, 앞선 컨텍스트는 자동으로 닫는다(검사 내용은 그대로). */
const OPEN_CTX = [];
async function newPage(b, opts) {
  opts = opts || {};
  while (OPEN_CTX.length >= 1) { const old = OPEN_CTX.shift(); try { await old.close(); } catch (e) { /* noop */ } }
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
  OPEN_CTX.push(ctx);
  const p = await ctx.newPage();
  const st = { errs: [], ext: [], mm: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) st.ext.push(u); });
  await p.addInitScript(dev => {
    if (dev === 'yes') {
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: async t => '[' + o.targetLanguage + '] ' + t, destroy() { } }) };
    } else { try { delete window.Translator; } catch (e) { } window.Translator = undefined; }
  }, opts.device || 'no');
  await p.route('https://api.mymemory.translated.net/**', async route => {
    const u = new URL(route.request().url());
    const q = u.searchParams.get('q'), lp = u.searchParams.get('langpair');
    st.mm.push({ q, lp, cred: route.request().headers().cookie || '' });
    if (opts.mm === 'quota') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY' }, responseStatus: 429, quotaFinished: true }) });
    if (opts.mm === 'fail') return route.abort();
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ responseData: { translatedText: 'MM(' + lp + ')' + q.replace(/&/g, '&amp;') }, responseStatus: 200 }) });
  });
  await p.goto(PAGE_URL);
  if (opts.trip) {
    await p.evaluate(t => localStorage.setItem('pjtc.v01.trip', JSON.stringify(t)), opts.trip);
    await p.reload();
  }
  await p.waitForTimeout(400);
  return { p, st, ctx };
}

(async () => {
  const b = await chromium.launch();

  /* ---------- A. IA · 내비 · 메타 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    const navs = await p.$$eval('.nav-btn', a => a.map(x => x.dataset.tab));
    ok(JSON.stringify(navs) === JSON.stringify(['home', 'safe', 'wallet', 'fx', 'more']), 'A1 하단 내비 5개(v3.6.5 메뉴 개편): 오늘·약 확인·예약·환율·전체', navs);
    ok(/해외여행 약 반입 확인/.test(await p.title()) && /파워J 여행 콘솔/.test(await p.title()), 'A2 제목 검색어(해외여행 약 반입 확인) + 서비스 이름(파워J 여행 콘솔) — v3.7.7 닷뚜기 카피안'); /* v3.4.6: 검색용 제목으로 바꾸며 버전 표기는 화면 하단으로 */ /* v3.0·v3.1·v3.3: 버전 표기 갱신 */
    ok(/T/.test(await p.textContent('#headTrip')), 'A3 여행이 있으면 헤더 부제에 여행 이름');
    const desc = await p.getAttribute('meta[name="description"]', 'content');
    ok(/여행 국가별 약 반입 기준을 확인하고/.test(desc) && /공식 근거와 확인일을 제공합니다/.test(desc) && !/주요 5개 지역/.test(desc), 'A4 meta description — 여행 국가별 약 반입 기준 + 공식 근거·확인일(v3.7.7)', desc);
    const csp = await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
    ok(/connect-src[^;]*api\.mymemory\.translated\.net/.test(csp), 'A5 CSP connect-src에 번역 서버만 추가', csp);
    ok(!/connect-src[^;]*\*/.test(csp), 'A6 CSP connect-src 와일드카드 없음');
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#panel-safe') && /#safe$/.test(p.url()), 'A7 약사 안전 탭 · #safe 해시');
    ok(/약 반입/.test(await p.title()), 'A8 약사 안전 탭 문서 제목');
    await p.click('.nav-more'); await p.click('[data-am-go=\"tools\"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#panel-tools'), 'A9 헤더 🧰로 도구 모음 열기');
    await p.goto(PAGE_URL + '#safe'); await p.waitForTimeout(400);
    ok(await p.isVisible('#panel-safe'), 'A10 #safe 딥링크 직접 진입');
    ok(await p.isVisible('#mkCard') && await p.isVisible('#symCard') && await p.isVisible('#safeFold') && await p.isVisible('#sosCard'), 'A11 약사 안전: 약 반입·증상·알레르기(접힘, v3.5.1)·SOS 카드');
    ok(!(await p.isVisible('#v20Pitch').catch(() => false)), 'A12 임시 pitch 영역 제거');
    ok(st.ext.length === 0, 'A13 첫 화면·탭 이동 외부 요청 0', st.ext);
    ok(st.errs.length === 0, 'A14 콘솔 오류 0', st.errs);
  }

  /* ---------- B. 오늘 한 장 ---------- */
  {
    const { p, st } = await newPage(b);
    await p.click('.nav-btn[data-tab="home"]'); await p.waitForTimeout(200);
    ok(/약사가 만든 여행 지갑/.test(await p.textContent('#headTrip')), 'B0 여행 없음: 헤더 부제에 소구점');
    ok(/시작/.test(await p.textContent('#todayBadge')) && /여행 날짜/.test(await p.textContent('#todayBody')), 'B1 여행 없음: 시작 안내 3줄');
    await p.evaluate(([s, e, c]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'hotelaaa01', type: 'stay', title: '신주쿠 호텔', provider: '아고다', code: '1658432907', sd: s, st: '15:00', ed: e, et: '11:00', price: 389000, cur: 'KRW', cd: c, ct: '23:59', att: [] }]));
    }, [iso(5), iso(9), iso(1)]);
    await p.reload(); await p.waitForTimeout(400);
    ok(/D-5/.test(await p.textContent('#todayBadge')), 'B2 출발 전: D-5 배지');
    const tb = await p.textContent('#todayBody');
    ok(/출발 전 오늘 할 일/.test(tb) && /무료 취소/.test(tb), 'B3 출발 전: 무료 취소 마감 할 일', tb.slice(0, 200));
    ok(/반입 판정/.test(tb), 'B4 출발 전: 약 반입 판정 할 일');
    await p.click('#todayBody .td-row:has-text("반입 판정")'); await p.waitForTimeout(250);
    ok(await p.isVisible('#panel-safe'), 'B5 할 일 누르면 약사 안전 탭으로');
    await p.evaluate(([s, e]) => { localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' })); const w = JSON.parse(localStorage.getItem('pjtc.v01.wallet')); w[0].sd = s; w[0].ed = e; localStorage.setItem('pjtc.v01.wallet', JSON.stringify(w)); }, [iso(-1), iso(3)]);
    await p.reload(); await p.waitForTimeout(400);
    await p.click('.nav-btn[data-tab="home"]'); await p.waitForTimeout(200);
    ok(/2일차/.test(await p.textContent('#todayBadge')), 'B6 여행 중: 2일차 배지', await p.textContent('#todayBadge'));
    const tb2 = await p.textContent('#todayBody');
    ok(/신주쿠 호텔/.test(tb2) && /1658432907/.test(tb2), 'B7 여행 중: 오늘 예약 + 예약번호', tb2.slice(0, 200));
    ok(/오늘의 한마디/.test(tb2), 'B8 여행 중: 오늘의 한마디');
    ok(await p.locator('#homeTalk').isHidden() && await p.locator('#homeSpend').isHidden(), 'B9 홈 중복 카드(회화·지출) 숨김 → 오늘 한 장으로 통합');
    await p.click('#todayCopy'); await p.waitForTimeout(200);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    ok(/\[도쿄\]/.test(clip) && /2일차/.test(clip) && /신주쿠 호텔/.test(clip), 'B10 오늘 한 장 복사 텍스트', clip);
    const txt = await p.evaluate(() => PJTC.todayText());
    ok(/파워J 여행 콘솔/.test(txt), 'B11 PJTC.todayText 훅');
    await p.evaluate(([s, e]) => localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: s, end: e, country: 'JP' })), [iso(-9), iso(-3)]);
    await p.reload(); await p.waitForTimeout(400);
    ok(/여행 끝/.test(await p.textContent('#todayBadge')) && /총지출/.test(await p.textContent('#todayBody')), 'B12 여행 후: 총지출·백업');
    ok(st.errs.length === 0, 'B13 콘솔 오류 0', st.errs);
  }

  /* ---------- C. 약 반입 판정 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    const J = await p.evaluate(() => ({
      keys: PJTC.medRuleKeys(),
      sudafed: PJTC.mkJudge('슈다페드', 'JP').lv, concerta: PJTC.mkJudge('콘서타', 'JP').lv, adderall: PJTC.mkJudge('adderall', 'JP').lv,
      tylenol: PJTC.mkJudge('타이레놀', 'JP').lv, zolpSG: PJTC.mkJudge('졸피뎀', 'SG').lv, unknown: PJTC.mkJudge('도토리젤리', 'JP').lv,
      det1: PJTC.mkDetect('코대원포르테(코데인)'), det2: PJTC.mkDetect('Tylenol ER'), det3: PJTC.mkDetect('')
    }));
    ok(J.keys.length >= 15, 'C1 나라 규정 15개 이상', J.keys);
    ok(['JP', 'US', 'TH', 'VN', 'SG', 'TW', 'CN', 'GB', 'AU', 'KR'].every(k => J.keys.includes(k)), 'C2 주요 국가 포함');
    ok(J.adderall === 'bad', 'C3 일본 암페타민(애더럴) → 반입 불가', J.adderall);
    ok(J.concerta === 'permit' || J.concerta === 'bad', 'C4 일본 메틸페니데이트(콘서타) → 허가·불가 등급', J.concerta);
    ok(J.sudafed === 'bad' || J.sudafed === 'warn', 'C5 일본 슈도에페드린 → 경고 이상', J.sudafed);
    ok(J.tylenol === 'ok', 'C6 타이레놀 → 개인 사용량 가능', J.tylenol);
    /* v3.6.0: HSA 기준을 확인하지 못한 성분은 '사전 허가'로 단정하지 않고 🟡 미확인(warn)으로 */
    ok(J.zolpSG === 'permit' || J.zolpSG === 'bad' || J.zolpSG === 'warn', 'C7 싱가포르 졸피뎀 → 허가 필요 또는 미확인', J.zolpSG);
    ok(J.unknown === 'warn', 'C8 모르는 약 → 확인 필요(warn)로 표시(안전 쪽)', J.unknown);
    ok(J.det1.includes('cod') && J.det2.includes('acet') && J.det3.length === 0, 'C9 브랜드·한글·영문 별칭 인식', J);
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    ok(/일본/.test(await p.textContent('#mkRule')), 'C10 여행국(일본) 기본 선택 + 규정');
    ok(await p.locator('#mkRule .mk-src a').count() >= 1, 'C11 공식 출처 링크 표시');
    const hrefs = await p.$$eval('#mkRule .mk-src a', a => a.map(x => x.getAttribute('href')));
    ok(hrefs.every(h => /^https:\/\//.test(h)), 'C12 출처 링크 모두 https', hrefs);
    ok(/확인 2026/.test(await p.textContent('#mkRule')), 'C13 규정 확인일 표시');
    await p.fill('#mkName', '콘서타'); await p.click('#mkAdd'); await p.waitForTimeout(200);
    await p.fill('#mkName', '타이레놀'); await p.press('#mkName', 'Enter'); await p.waitForTimeout(200);
    ok(await p.locator('#mkList .mk-item').count() === 2, 'C14 약 추가(버튼·Enter) 2개');
    ok(/2개 점검/.test(await p.textContent('#mkBadge')), 'C15 점검 배지');
    ok(await p.locator('#mkList .mk-item.lv-ok').count() === 1, 'C16 타이레놀 초록');
    const nb = await p.evaluate(() => { const n = document.querySelector('#navSafeBadge'); return n && !n.hidden ? n.textContent : ''; });
    ok(nb === '1', 'C17 내비 약사 안전 배지에 위험 약 수', nb);
    await p.click('#mkQuick [data-mkq="pse"]'); await p.waitForTimeout(200);
    ok(await p.locator('#mkList .mk-item').count() === 3, 'C18 자주 묻는 약 칩으로 추가');
    await p.fill('#mkName', '도토리정'); await p.click('#mkAdd'); await p.waitForTimeout(200);
    const last = p.locator('#mkList .mk-item').last();
    ok(/성분을 알아보지 못했습니다/.test(await last.textContent()), 'C19 모르는 약: 성분 입력 안내');
    await last.locator('[data-mkkey="mel"]').click(); await p.waitForTimeout(200);
    ok(await p.locator('#mkList .mk-item').last().locator('[data-mkkey="mel"][aria-pressed="true"]').count() === 1, 'C20 성분 칩 직접 지정');
    await p.selectOption('#mkCountry', 'TH'); await p.waitForTimeout(200);
    ok(/태국/.test(await p.textContent('#mkRule')), 'C21 나라 바꾸면 규정·판정 다시');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v20')).mk);
    ok(saved.country === 'TH' && saved.meds.length === 4, 'C22 v20 저장(pjtc.v01.v20)', saved);
    await p.reload(); await p.waitForTimeout(400); await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    ok(await p.locator('#mkList .mk-item').count() === 4, 'C23 새로고침 후 유지');
    await p.locator('#mkList [data-mkdel]').first().click(); await p.waitForTimeout(200);
    ok(await p.locator('#mkList .mk-item').count() === 3, 'C24 삭제');
    await p.fill('#mkName', '<img src=x onerror=alert(1)>'); await p.click('#mkAdd'); await p.waitForTimeout(200);
    ok(await p.locator('#mkList img').count() === 0, 'C25 약 이름 HTML 이스케이프');
    ok(st.errs.length === 0, 'C26 콘솔 오류 0', st.errs);
  }

  /* ---------- D. 증상 카드 · 복약 확인서 · 상비약 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    const nSym = await p.locator('#symChips [data-sym]').count();
    ok(nSym >= 10, 'D1 증상 칩 10개 이상', nSym);
    await p.locator('#symChips [data-sym]').first().click(); await p.waitForTimeout(200);
    const so = await p.textContent('#symOut');
    ok(so.length > 30 && /[぀-ヿ一-龯]/.test(so), 'D2 증상 → 일본어 약국 문장', so.slice(0, 120));
    ok(await p.locator('#symOut .sym-red').count() === 1, 'D3 바로 병원 가야 할 신호(레드 플래그) 표시');
    const showBtn = p.locator('#symOut [data-symshow]').first();
    if (await showBtn.count()) { await showBtn.click(); await p.waitForTimeout(200); ok(await p.isVisible('.showcase, #showcase, [role="dialog"]'), 'D4 성분 카드 크게 보여주기'); await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    else ok(false, 'D4 성분 보여주기 버튼');
    await p.fill('#ltName', 'HONG GILDONG'); await p.fill('#ltBirth', '1990-01-02'); await p.fill('#ltCond', 'ADHD');
    await p.fill('#mkName', '콘서타'); await p.click('#mkAdd'); await p.waitForTimeout(250);
    const lt = await p.textContent('#ltOut');
    ok(/HONG GILDONG/.test(lt) && /1990-01-02/.test(lt) && /ADHD/.test(lt), 'D5 영문 복약 확인서에 이름·생년월일·질환', lt.slice(0, 200));
    ok(/Methylphenidate/i.test(lt), 'D6 확인서에 영문 성분명', lt);
    ok(/prescri/i.test(lt), 'D7 확인서: 처방 사실 문구');
    const kitN = await p.locator('#kitList [data-kit]').count();
    ok(kitN >= 8, 'D8 상비약 체크 8개 이상', kitN);
    await p.locator('#kitList [data-kit]').first().click(); await p.waitForTimeout(150);
    ok(await p.locator('#kitList [data-kit][aria-pressed="true"]').count() === 1, 'D9 상비약 체크 토글');
    ok(/1\//.test(await p.textContent('#kitBadge')), 'D10 상비약 배지 진행도', await p.textContent('#kitBadge'));
    ok(st.errs.length === 0, 'D11 콘솔 오류 0', st.errs);
  }

  /* ---------- E. 바로 번역 ---------- */
  {
    /* E-1 기기 내장 번역 없음 + 동의 전: 외부 요청 0, 동의 안내 */
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.click('.nav-more'); await p.click('[data-am-go=\"talk\"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#trCard') && await p.isVisible('#trText'), 'E1 번역 탭 첫 카드 = 바로 번역');
    ok(await p.inputValue('#trTarget') === 'ja', 'E2 여행국 일본 → 대상 언어 일본어');
    await p.fill('#trText', '화장실은 어디예요?'); await p.waitForTimeout(100);
    const pp = await p.getAttribute('#trPapago', 'href'), gg = await p.getAttribute('#trGoogle', 'href');
    ok(/papago\.naver\.com\/\?sk=ko&tk=ja&st=/.test(pp) && pp.includes(encodeURIComponent('화장실은 어디예요?')), 'E3 파파고 딥링크(원문 포함)', pp);
    ok(/translate\.google\.com\/\?sl=ko&tl=ja&text=/.test(gg), 'E4 구글 번역 딥링크', gg);
    ok(/10\/500/.test(await p.textContent('#trCount')), 'E5 글자 수', await p.textContent('#trCount'));
    await p.click('#trGo'); await p.waitForTimeout(300);
    ok(/내장 번역이 없습니다/.test(await p.textContent('#trOut')), 'E6 동의 전: 번역 서버 동의 안내');
    ok(st.mm.length === 0 && st.ext.length === 0, 'E7 동의 전 외부 요청 0', st.ext);
    await p.click('#trConsentNow'); await p.waitForTimeout(500);
    ok(st.mm.length === 1 && st.mm[0].lp === 'ko-KR|ja-JP', 'E8 동의 후 번역 서버 1회 호출(ko-KR|ja-JP)', st.mm);
    ok(st.mm[0].cred === '', 'E9 쿠키 미전송(credentials omit)');
    const res = await p.textContent('#trOut .tr-res-t');
    ok(res === 'MM(ko-KR|ja-JP)화장실은 어디예요?', 'E10 결과 표시 + HTML 엔티티 복원', res);
    ok(/번역 서버/.test(await p.textContent('#trEngine')), 'E11 엔진 배지: 번역 서버');
    ok(await p.locator('#trHist .tr-h').count() === 1, 'E12 최근 번역 기록');
    await p.click('#trOut [data-tract="save"]'); await p.waitForTimeout(200);
    const my = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.talk') || '{}').my || []);
    ok(my.length >= 1 && my[0].tr.startsWith('MM('), 'E13 ☆ 내 문장 저장(오프라인용)', my[0]);
    await p.click('#trOut [data-tract="show"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('.showcase, #showcase, [role="dialog"]'), 'E14 보여주기 큰 화면'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.click('#trOut [data-tract="reply"]'); await p.waitForTimeout(200);
    ok(await p.getAttribute('#trDir [data-trdir="in"]', 'aria-pressed') === 'true', 'E15 ↩ 상대 말 번역: 방향 전환');
    await p.fill('#trText', 'あちらです'); await p.click('#trGo'); await p.waitForTimeout(400);
    ok(st.mm[1] && st.mm[1].lp === 'ja-JP|ko-KR', 'E16 반대 방향 번역(ja→ko)', st.mm[1]);
    ok(/sk=ja&tk=ko/.test(await p.getAttribute('#trPapago', 'href')), 'E17 파파고 링크 방향도 전환');
    await p.click('#trSwap'); await p.waitForTimeout(150);
    ok(await p.getAttribute('#trDir [data-trdir="out"]', 'aria-pressed') === 'true', 'E18 ⇄ 방향 바꾸기');
    await p.selectOption('#trTarget', 'th'); await p.waitForTimeout(150);
    ok(/tk=th/.test(await p.getAttribute('#trPapago', 'href')), 'E19 대상 언어 바꾸면 링크 갱신');
    const long = '안녕하세요. 저는 한국에서 온 여행자입니다. '.repeat(30);
    const ch = await p.evaluate(t => PJTC.trChunks(t), long);
    ok(ch.length > 1 && ch.every(c => new Blob([c]).size <= 450), 'E20 긴 문장 450바이트 이하로 분할', ch.map(c => new Blob([c]).size));
    const st0 = st.mm.length;
    await p.fill('#trText', long.slice(0, 500)); await p.click('#trGo'); await p.waitForTimeout(800);
    ok(st.mm.length - st0 >= 2, 'E21 분할 요청 여러 번', st.mm.length - st0);
    await p.locator('#trHist [data-tract="del"]').first().click(); await p.waitForTimeout(150);
    const nh = await p.locator('#trHist .tr-h').count();
    ok(nh === 2, 'E22 기록 1개 지우기', nh);
    await p.click('#trConsent'); await p.waitForTimeout(150);
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v20')).tr.consent)) === false, 'E23 번역 서버 끄기 저장');
    const n0 = st.mm.length;
    await p.fill('#trText', '감사합니다'); await p.click('#trGo'); await p.waitForTimeout(300);
    ok(st.mm.length === n0, 'E24 끈 뒤에는 서버로 안 보냄');
    ok(st.ext.every(u => u.startsWith('https://api.mymemory.translated.net/')), 'E25 외부 요청은 번역 서버뿐', st.ext);
    ok(st.errs.length === 0, 'E26 콘솔 오류 0', st.errs);
  }
  {
    /* E-2 기기 내장 번역(Translator API) 있음 → 서버 요청 없이 번역 */
    const { p, st } = await newPage(b, { device: 'yes', trip: { name: 'T', start: iso(3), end: iso(7), country: 'TH' } });
    await p.click('.nav-more'); await p.click('[data-am-go=\"talk\"]'); await p.waitForTimeout(200);
    ok(await p.inputValue('#trTarget') === 'th', 'E27 태국 여행 → 태국어');
    await p.fill('#trText', '얼마예요?'); await p.click('#trGo'); await p.waitForTimeout(300);
    ok(await p.textContent('#trOut .tr-res-t') === '[th] 얼마예요?', 'E28 기기 내장 번역 결과');
    ok(/기기 내장/.test(await p.textContent('#trEngine')) && st.ext.length === 0, 'E29 기기 내장: 외부 요청 0', st.ext);
    ok(st.errs.length === 0, 'E30 콘솔 오류 0', st.errs);
  }
  {
    /* E-3 한도 초과 · 연결 실패 */
    const { p, st } = await newPage(b, { mm: 'quota', trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}'); v.tr = Object.assign(v.tr || {}, { consent: true }); localStorage.setItem('pjtc.v01.v20', JSON.stringify(v)); });
    await p.reload(); await p.waitForTimeout(300);
    await p.click('.nav-more'); await p.click('[data-am-go=\"talk\"]'); await p.fill('#trText', '안녕'); await p.click('#trGo'); await p.waitForTimeout(400);
    ok(/한도/.test(await p.textContent('#trOut')), 'E31 무료 한도 초과 안내 → 파파고·구글로');
    ok(await p.isEnabled('#trGo') && /번역하기/.test(await p.textContent('#trGo')), 'E32 실패 후 버튼 복구');
    ok(st.errs.length === 0, 'E33 콘솔 오류 0', st.errs);
    const q = await newPage(b, { mm: 'fail', trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await q.p.evaluate(() => { localStorage.setItem('pjtc.v01.v20', JSON.stringify({ tr: { consent: true } })); });
    await q.p.reload(); await q.p.waitForTimeout(300);
    await q.p.click('.nav-more'); await q.p.click('[data-am-go=\"talk\"]'); await q.p.fill('#trText', '안녕'); await q.p.click('#trGo'); await q.p.waitForTimeout(500);
    ok(/연결하지 못했습니다/.test(await q.p.textContent('#trOut')), 'E34 연결 실패 안내');
    ok(q.st.errs.filter(e => !/ERR_FAILED|Failed to load resource/.test(e)).length === 0, 'E35 연결 실패 시 앱 오류 0', q.st.errs);
  }

  /* ---------- F. 동행 정산 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: '오사카', start: iso(-1), end: iso(3), country: 'JP' } });
    await p.click('.nav-btn[data-tab=\"fx\"]'); await p.waitForTimeout(200);
    ok(/돈/.test(await p.textContent('#panel-fx h2, #panel-fx .panel-head, #panel-fx')), 'F1 돈 탭');
    ok(await p.locator('#spWho').isHidden(), 'F2 혼자: 낸 사람 칸 숨김');
    await p.fill('#stName', '민지'); await p.click('#stAdd'); await p.waitForTimeout(150);
    await p.fill('#stName', '준호'); await p.press('#stName', 'Enter'); await p.waitForTimeout(150);
    ok(/3명/.test(await p.textContent('#settleBadge')), 'F3 동행자 2명 추가 → 3명');
    await p.fill('#stName', '민지'); await p.click('#stAdd'); await p.waitForTimeout(150);
    ok(/3명/.test(await p.textContent('#settleBadge')), 'F4 같은 이름 거부');
    ok(await p.locator('#spWho').isVisible(), 'F5 지출 기록에 낸 사람·나눌 사람 표시');
    /* 나 30000(셋이), 민지 9000(셋이), 준호 6000(나·준호) */
    await p.fill('#spAmt', '30000'); await p.click('#spAdd'); await p.waitForTimeout(150);
    const ids = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v20')).members.map(m => m.id));
    await p.click('#spWho [data-spby="' + ids[0] + '"]'); await p.fill('#spAmt', '9000'); await p.click('#spAdd'); await p.waitForTimeout(150);
    await p.click('#spWho [data-spby="' + ids[1] + '"]');
    await p.click('#spWho [data-spsp="' + ids[0] + '"]'); await p.waitForTimeout(100);
    await p.fill('#spAmt', '6000'); await p.click('#spAdd'); await p.waitForTimeout(200);
    const items = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.spend')).items.map(x => ({ krw: x.krw, by: x.by, sp: x.sp })));
    ok(items.length === 3 && items.some(x => x.by === ids[1] && x.sp.length === 2), 'F6 지출에 by/sp 저장', items);
    const S = await p.evaluate(() => PJTC.settle());
    /* 금액은 현지 통화(엔) 입력 → 기록 시점 환율로 원화 환산. 기대값도 저장된 원화로 계산:
       나 k1(셋이) · 민지 k2(셋이) · 준호 k3(나·준호) → 민지 = k2 − (k1+k2)/3, 준호 = k3/2 − (k1+k2)/3 */
    const k = items.map(x => x.krw);
    const eM = Math.round((k[0] + k[1]) / 3 - k[1]), eJ = Math.round((k[0] + k[1]) / 3 - k[2] / 2);
    const fm = S.tx.find(t => t.from === ids[0]), fj = S.tx.find(t => t.from === ids[1]);
    ok(S.tx.length === 2 && fm && fj && fm.to === 'me' && fj.to === 'me' && Math.abs(fm.v - eM) <= 1 && Math.abs(fj.v - eJ) <= 1, 'F7 최소 송금 2번(민지→나, 준호→나 · 금액 검산)', { tx: S.tx, eM, eJ });
    ok(/송금 2번이면 끝/.test(await p.textContent('#stOut')), 'F8 정산 카드 표시');
    await p.click('#stCopy'); await p.waitForTimeout(150);
    const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
    ok(/\[오사카 정산\]/.test(clip) && /준호 님이 나 님께 ₩[\d,]+/.test(clip) && /2번이면 끝/.test(clip), 'F9 단톡방용 정산 텍스트', clip);
    await p.click('#stRound'); await p.waitForTimeout(100);
    ok(await p.getAttribute('#stRound', 'aria-pressed') === 'true', 'F10 100원 단위 반올림 토글');
    await p.reload(); await p.waitForTimeout(400); await p.click('.nav-btn[data-tab=\"fx\"]'); await p.waitForTimeout(200);
    ok(/3명/.test(await p.textContent('#settleBadge')), 'F11 새로고침 후 유지');
    await p.click('#stMembers [data-stdel="' + ids[1] + '"]'); await p.waitForTimeout(200);
    const sheetBtn = p.locator('.sheet button:has-text("빼기"), [role="dialog"] button:has-text("빼기")').first();
    if (await sheetBtn.count()) { await sheetBtn.click(); await p.waitForTimeout(250); }
    ok(/2명/.test(await p.textContent('#settleBadge')), 'F12 동행자 빼기(확인 시트)');
    const items2 = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.spend')).items.map(x => x.by));
    ok(items2.filter(x => x === 'me').length === 2, 'F13 뺀 사람 지출 → 나로 이전', items2);
    ok(st.errs.length === 0, 'F14 콘솔 오류 0', st.errs);
  }


  /* ---------- H. 다른 세션 피드백 반영(작심 S1·S13·S17·S22·S23 · 안심 [6][8][22]) ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: '파리', start: iso(1), end: iso(6), country: 'EU' } });
    const Z = await p.evaluate(([s, e]) => {
      const out = { title: 'KE901', type: 'flight', sd: s, st: '20:00', ed: s, et: '23:59' };
      const out2 = { title: '인천 → 파리 KE901', type: 'flight', sd: s, st: '20:00' };
      const ret = { title: '파리 → 인천 KE902', type: 'flight', sd: e, st: '21:00', ed: iso2(e), et: '16:00' };
      function iso2(x) { const d = new Date(x + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
      const hotel = { title: '파리 호텔', type: 'stay', sd: s, st: '15:00' };
      const kst = PJTC.zonedEpoch(s, '20:00', 'Asia/Seoul');
      return { a: PJTC.vZoneKey(out, false), a2: PJTC.vZoneKey(out2, false), b: PJTC.vZoneKey(out2, true), r1: PJTC.vZoneKey(ret, false), r2: PJTC.vZoneKey(ret, true), h: PJTC.vZoneKey(hotel, false), same: PJTC.vStartMs(out2) === kst, kr: PJTC.vZoneKey(Object.assign({}, out2, { sz: 'L' }), false) };
    }, [iso(1), iso(6)]);
    ok(Z.a === 'KR' && Z.a2 === 'KR', 'H1 S1 인천 출발편 출발 시각 = 한국 시각(노선 없을 때도 첫날 출발로 판단)', Z);
    ok(Z.b === 'L' && Z.r1 === 'L' && Z.r2 === 'KR', 'H2 S1 도착(파리)=현지 · 귀국편 도착(인천)=한국', Z);
    ok(Z.h === 'L', 'H3 숙소는 여행지 시각');
    ok(Z.same, 'H4 인천 20:00 출발 = 한국 20:00 절대 시각(15시간 44분 오류 해소)');
    ok(Z.kr === 'L', 'H5 시각 기준 직접 지정이 자동 판단보다 우선');
    /* S13 연속 붙여넣기 잔존 */
    await p.click('.nav-btn[data-tab="wallet"]'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = document.querySelector('[data-wnew], #wAddBtn, #wNew'); if (b) b.click(); }); await p.waitForTimeout(200);
    if (!(await p.isVisible('#wPaste'))) { const nb = p.locator('button:has-text("예약 추가")').first(); if (await nb.count()) await nb.click(); await p.waitForTimeout(200); }
    await p.fill('#wPaste', '아고다 예약 확인\n예약 번호: 1658432907\n체크인: 2026년 12월 20일 15:00\n체크아웃: 2026년 12월 23일 11:00\n무료 취소 마감: 2026년 12월 18일 23:59\n총 금액 KRW 389,000');
    await p.click('#wParseBtn'); await p.waitForTimeout(150);
    const cd1 = await p.inputValue('#wCancelD');
    await p.fill('#wPaste', '대한항공 전자항공권 확인증\n예약번호 (Booking Reference): KXQZPL\nKE 901  인천(ICN) → 파리(CDG)\n출발 2026년 12월 20일 13:05\n도착 2026년 12월 20일 18:30\n운임 합계 KRW 1,612,400');
    await p.click('#wParseBtn'); await p.waitForTimeout(150);
    const cd2 = await p.inputValue('#wCancelD');
    ok(cd1 && !cd2, 'H6 S13 앞 메일의 무료 취소 마감이 다음 예약에 남지 않음', { cd1, cd2 });
    ok(/남은 칸 비움/.test(await p.textContent('#wParseMsg')), 'H7 S13 "비운 칸" 안내', await p.textContent('#wParseMsg'));
    ok(await p.inputValue('#wSz') === 'KR' && await p.inputValue('#wEz') === 'L', 'H8 S1 붙여넣은 노선(인천→파리)으로 시각 기준 자동 설정');
    /* S17 기획서 번호 화면 노출 없음 */
    const codes = await p.evaluate(() => { const out = []; document.querySelectorAll('.eyebrow, .ts, h2 .badge').forEach(e => { if (/(^|\s)[A-K]\d{1,2}(\s|·|$)/.test(e.textContent)) out.push(e.textContent.trim()); }); return out; });
    ok(codes.length === 0, 'H9 S17 화면에 기획서 번호(A1·B6 등) 없음', codes);
    /* 안심 [16] 글자 크기 */
    const tiny = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.className || e.tagName).slice(0, 5));
    ok(tiny.length === 0, 'H10 안심[16] 보이는 글자 12px 이상', tiny);
    ok(st.errs.length === 0, 'H11 콘솔 오류 0', st.errs);
  }
  {
    /* S22·S23 번역 보여주기·돌아오는 길 */
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.evaluate(() => localStorage.setItem('pjtc.v01.v20', JSON.stringify({ tr: { consent: true } }))); await p.reload(); await p.waitForTimeout(300);
    await p.click('.nav-more'); await p.click('[data-am-go=\"talk\"]'); await p.fill('#trText', '물 주세요'); await p.click('#trShow'); await p.waitForTimeout(500);
    ok(st.mm.length === 1 && await p.isVisible('#showcase'), 'H12 S22 결과 없이 "크게 보여주기" → 먼저 번역 후 보여주기');
    ok(/MM\(ko-KR\|ja-JP\)물 주세요/.test(await p.textContent('#showcase')), 'H13 S22 보여주기 화면에 번역문', await p.textContent('#showcase'));
    ok(await p.getAttribute('#showcase', 'translate') === 'no', 'H14 S28 보여주기 화면 translate="no"');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.fill('#trText', '역까지 얼마나 걸려요?');
    await p.evaluate(() => { document.getElementById('trPapago').addEventListener('click', e => e.preventDefault(), { once: true }); });
    await p.click('#trPapago'); await p.waitForTimeout(100);
    await p.evaluate(() => navigator.clipboard.writeText('駅までどのくらいかかりますか？'));
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(150);
    ok(await p.isVisible('#trPasteBack'), 'H15 S23 파파고에서 돌아오면 "번역 결과 붙여넣기" 버튼');
    await p.click('#trPasteBack'); await p.waitForTimeout(300);
    ok(/駅までどのくらい/.test(await p.textContent('#showcase')), 'H16 S23 붙여넣은 번역을 크게 보여주기', await p.textContent('#showcase'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    ok(/駅までどのくらい/.test(await p.textContent('#trHist')) && /파파고 결과/.test(await p.textContent('#trEngine')), 'H17 S23 최근 번역에 남고 엔진 배지 "파파고 결과"');
    ok(st.errs.length === 0, 'H18 콘솔 오류 0', st.errs);
  }
  {
    /* 안심[8] 백업 알림 · [22] 카톡 인앱 안내 */
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.evaluate(s => localStorage.setItem('pjtc.v01.wallet', JSON.stringify([1, 2, 3].map(i => ({ id: 'vvvvvvvv0' + i, type: 'etc', title: '예약' + i, sd: s, att: [] })))), iso(4));
    await p.reload(); await p.waitForTimeout(400);
    ok(await p.isVisible('#bkNag') && /백업한 적이 없습니다/.test(await p.textContent('#bkNag')), 'H19 안심[8] 예약 3건 이상·백업 없음 → 백업 알림');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#bkNag [data-bknow]')]);
    const bk = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    ok(/^3\.[0-9]$/.test(bk.v) && bk.app === 'pjtc' && bk.ls && 'wallet' in bk.ls, 'H20 지금 백업 → v3.0 전체 백업(예약 포함)', { v: bk.v, keys: Object.keys(bk.ls || {}) }); /* v3.0·v3.1: 백업 포맷 3.x */
    await p.waitForTimeout(200);
    ok(await p.locator('#bkNag').isHidden(), 'H21 백업 후 알림 사라짐');
    ok(await p.locator('#inAppBar').isHidden(), 'H22 일반 브라우저에서는 인앱 안내 없음');
    ok(st.errs.length === 0, 'H23 콘솔 오류 0', st.errs);
    const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 KAKAOTALK 10.4.0', viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
    const q = await ctx.newPage(); await q.goto(PAGE_URL); await q.waitForTimeout(400);
    ok(await q.isVisible('#inAppBar') && /크롬·사파리로 열기/.test(await q.textContent('#inAppBar')), 'H24 안심[22]·작심 S11 카톡 인앱 브라우저 → 외부 브라우저 안내');
    await q.click('#inAppClose'); await q.waitForTimeout(100);
    ok(await q.locator('#inAppBar').isHidden(), 'H25 인앱 안내 닫기');
    await ctx.close();
  }


  /* ---------- I. 근거 목록 접기·펼치기 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    ok(await p.evaluate(() => !document.getElementById('srcBox').open) && !(await p.isVisible('.src-list')), 'I1 근거 목록 기본 접힘');
    ok(/22개 · 눌러서 펼치기/.test(await p.textContent('#srcBox summary')), 'I2 접힌 상태에 개수 표시', await p.textContent('#srcBox summary')); /* v3.0: 항공보안·공항·고데기 근거 3개 추가 */
    await p.click('#srcBox summary'); await p.waitForTimeout(150);
    ok(await p.isVisible('.src-list') && /눌러서 접기/.test(await p.textContent('#srcBox summary')), 'I3 눌러서 펼치기·문구 전환');
    await p.click('#srcBox summary'); await p.waitForTimeout(150);
    ok(!(await p.isVisible('.src-list')), 'I4 다시 누르면 접힘');
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    await p.click('#symNote a[href="#src-redflag"]'); await p.waitForTimeout(300);
    ok(await p.isVisible('#src-redflag') && await p.evaluate(() => document.getElementById('src-redflag').classList.contains('src-hit')), 'I5 본문 [근거] 링크 → 자동 펼침 + 해당 항목 강조');
    ok(await p.isVisible('#panel-safe'), 'I6 [근거] 눌러도 현재 탭 유지');
    ok(st.errs.length === 0, 'I7 콘솔 오류 0', st.errs);
  }

  /* ---------- J. #107 무료 취소로 지킨 돈 ---------- */
  {
    const { p, st } = await newPage(b);
    await p.evaluate(([s, e, c, past]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '오사카', start: s, end: e, country: 'JP' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
        { id: 'fchotel001', type: 'stay', title: '난바 호텔', code: 'H1', sd: s, st: '15:00', ed: e, et: '11:00', price: 389000, cur: 'KRW', cd: c, ct: '23:59', fee: 150000, att: [] },
        { id: 'fctour0001', type: 'ticket', title: 'USJ 입장권', code: 'U1', sd: s, st: '09:00', price: 20000, cur: 'JPY', cd: c, ct: '18:00', fee: 0, att: [] },
        { id: 'fcpast0001', type: 'ticket', title: '마감 지난 투어', code: 'P1', sd: s, st: '10:00', price: 50000, cur: 'KRW', cd: past, ct: '10:00', fee: 0, att: [] },
        { id: 'fcflight01', type: 'flight', title: '인천 → 간사이', code: 'F1', sd: s, st: '09:00', ed: s, et: '11:00', price: 300000, cur: 'KRW', att: [] }
      ]));
    }, [iso(5), iso(9), iso(2), iso(-1)]);
    await p.reload(); await p.waitForTimeout(400);
    await p.click('.nav-btn[data-tab="wallet"]'); await p.waitForTimeout(250);
    const has = async id => (await p.$('[data-vid="' + id + '"] [data-vact="fc"]')) !== null;
    ok(await has('fchotel001') && await has('fctour0001'), 'J1 무료 취소 마감 전 예약에 ‘무료 취소함’ 버튼');
    ok(!(await has('fcpast0001')) && !(await has('fcflight01')), 'J2 마감 지남·마감 없는 예약에는 버튼 없음');
    ok(/무료 취소함/.test(await p.textContent('#walletSaved')), 'J3 기록 전: 사용법 한 줄 안내');
    await p.click('[data-vid="fchotel001"] [data-vact="fc"]'); await p.waitForTimeout(250);
    const body1 = await p.textContent('#sheetBody');
    ok(/150,000/.test(body1) && /입력한 위약금 기준/.test(body1) && /예약한 곳에서 먼저/.test(body1), 'J4 확인 시트: 지킨 돈·근거·실제 취소 안내', body1);
    await p.click('#sheetCancel'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.wallet')).length === 4 && !(JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}').saved || []).length), 'J5 그만두기 → 아무것도 안 바뀜');
    await p.click('[data-vid="fchotel001"] [data-vact="fc"]'); await p.waitForTimeout(250);
    await p.click('#sheetOk'); await p.waitForTimeout(300);
    const s1 = await p.evaluate(() => ({ w: JSON.parse(localStorage.getItem('pjtc.v01.wallet')).map(v => v.id), sv: JSON.parse(localStorage.getItem('pjtc.v01.v20')).saved }));
    ok(s1.w.indexOf('fchotel001') < 0 && s1.sv.length === 1 && s1.sv[0].amt === 150000 && s1.sv[0].basis === 'fee', 'J6 취소 기록 → 지갑에서 빠지고 위약금 150,000원 누적', s1);
    await p.click('[data-vid="fctour0001"] [data-vact="fc"]'); await p.waitForTimeout(250);
    const body2 = await p.textContent('#sheetBody');
    await p.click('#sheetOk'); await p.waitForTimeout(300);
    const exp = await p.evaluate(() => PJTC.savedAmt({ type: 'ticket', title: 'x', price: 20000, cur: 'JPY' }));
    const s2 = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.v20')).saved);
    ok(/결제 금액 전체 기준/.test(body2) && /환불 불가/.test(body2) && s2[0].basis === 'price' && s2[0].amt === exp.amt && exp.amt > 0, 'J7 위약금 미입력 → 결제 금액(원화 환산) 기준·가정 표시', { body2, s2, exp });
    const total = 150000 + exp.amt;
    const sumTxt = await p.textContent('#walletSaved');
    ok(sumTxt.indexOf(total.toLocaleString('ko-KR')) >= 0 && /2건/.test(sumTxt), 'J8 예약 탭 누적 합계·건수', sumTxt);
    ok(await p.evaluate(() => !document.getElementById('savedBox').open), 'J9 누적 상세는 접힌 상태로 시작');
    await p.click('#savedBox summary'); await p.waitForTimeout(150);
    ok(/계산 기준/.test(await p.textContent('#savedBox')) && await p.isVisible('.saved-list'), 'J10 펼치면 목록·계산 기준');
    await p.click('.nav-btn[data-tab="home"]'); await p.waitForTimeout(250);
    ok(/무료 취소로 지킨 돈/.test(await p.textContent('#todayBody')), 'J11 오늘 한 장에 지킨 돈 표시');
    await p.reload(); await p.waitForTimeout(400);
    ok(await p.evaluate(() => PJTC.saved().n === 2), 'J12 새로고침 후에도 유지');
    await p.click('.nav-btn[data-tab="wallet"]'); await p.waitForTimeout(250);
    await p.click('#savedBox summary'); await p.waitForTimeout(150);
    await p.click('[data-svdel]'); await p.waitForTimeout(250);
    await p.click('#sheetOk'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => PJTC.saved().n === 1), 'J13 기록 지우기');
    ok(st.ext.length === 0, 'J14 외부 요청 0', st.ext);
    ok(st.errs.length === 0, 'J15 콘솔 오류 0', st.errs);
  }

  /* ---------- K. 이번 여행 저장 · 지난 여행 불러오기 ---------- */
  {
    const { p, st, ctx } = await newPage(b);
    const idbPut = (id) => p.evaluate(id => new Promise(res => { const rq = indexedDB.open('pjtc.v01.files', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('f'); rq.onsuccess = () => { const tx = rq.result.transaction('f', 'readwrite'); tx.objectStore('f').put({ data: 'data:image/png;base64,iVBORw0KGgo=', kind: 'img', name: 'qr' }, id); tx.oncomplete = () => res(true); }; }), id);
    const idbHas = (id) => p.evaluate(id => new Promise(res => { const rq = indexedDB.open('pjtc.v01.files', 1); rq.onsuccess = () => { const g = rq.result.transaction('f').objectStore('f').get(id); g.onsuccess = () => res(!!g.result); }; }), id);
    await p.evaluate(([s, e]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '여행A 도쿄', start: s, end: e, country: 'JP' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'tripahot01', type: 'stay', title: 'A 호텔', code: 'A1', sd: s, st: '15:00', ed: e, et: '11:00', price: 300000, cur: 'KRW', att: [{ id: 'attaqr0001', kind: 'img', name: 'qr' }] }]));
      localStorage.setItem('pjtc.v01.spend', JSON.stringify({ budget: 2000000, items: [{ id: 'spa0000001', d: s, t: '12:00', amt: 10000, cur: 'KRW', krw: 10000, cat: 'food', pay: 'card', memo: '라멘' }] }));
      localStorage.setItem('pjtc.v01.v20', JSON.stringify({ members: [{ id: 'm1', n: '민지' }], mk: { country: 'JP', meds: [{ id: 'med1', name: '타이레놀', keys: [] }] }, saved: [{ id: 'sv1', title: 'A 투어', type: 'ticket', amt: 50000, basis: 'fee', at: Date.now() }] }));
      localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ name: '혈압약', times: '08:00' }] }));
    }, [iso(-10), iso(-6)]);
    await idbPut('attaqr0001');
    await p.reload(); await p.waitForTimeout(400);
    await p.click('.nav-btn[data-tab="home"]'); await p.waitForTimeout(250);
    ok(await p.isVisible('#tripsCard') && /0\/20/.test(await p.textContent('#tripsBadge')) && /아직 저장 안 됨/.test(await p.textContent('#tripsCur')), 'K1 홈에 여행 저장 카드 · 0/20 · 저장 안 됨');
    ok(/이번 여행 저장하고 새 여행/.test(await p.textContent('#todayBody')), 'K2 다녀온 뒤 오늘 한 장: 저장·새 여행 안내');
    await p.click('#tripSaveBtn'); await p.waitForTimeout(250);
    let T = await p.evaluate(() => PJTC.trips());
    ok(T.length === 1 && T[0].name === '여행A 도쿄' && T[0].sum.n === 1 && T[0].sum.saved === 50000 && T[0].sum.spend > 0, 'K3 이번 여행 저장 → 요약(예약·지출·지킨 돈)', T);
    ok(/여행A 도쿄/.test(await p.textContent('#tripsList')) && /지금 여행/.test(await p.textContent('#tripsList')) && /저장본 있음/.test(await p.textContent('#tripsCur')), 'K4 목록에 표시 · 지금 여행 표시');
    await p.click('#tripSaveBtn'); await p.waitForTimeout(250);
    ok((await p.evaluate(() => PJTC.trips())).length === 1, 'K5 다시 저장하면 같은 저장본 갱신(중복 없음)');
    await p.click('#tripNewBtn'); await p.waitForTimeout(250);
    ok(/약 목록·상비약·복약 시간/.test(await p.textContent('#sheetBody')), 'K6 새 여행 시트: 남는 항목 안내');
    await Promise.all([p.waitForNavigation(), p.click('#sheetOk')]); await p.waitForTimeout(500);
    const N = await p.evaluate(() => ({ trip: JSON.parse(localStorage.getItem('pjtc.v01.trip')), w: JSON.parse(localStorage.getItem('pjtc.v01.wallet')), sp: JSON.parse(localStorage.getItem('pjtc.v01.spend')), v: JSON.parse(localStorage.getItem('pjtc.v01.v20')), medtz: JSON.parse(localStorage.getItem('pjtc.v01.medtz')), trips: PJTC.trips().length }));
    ok(!N.trip.name && !N.trip.start && N.w.length === 0 && N.sp.items.length === 0 && N.v.saved.length === 0 && N.v.members.length === 0 && !N.v.tripId, 'K7 새 여행: 예약·지출·동행·지킨 돈 비움', N);
    ok(N.v.mk.meds.length === 1 && N.medtz.meds.length === 1 && N.trips === 1, 'K8 새 여행: 약 목록·복약 시간은 그대로 · 저장본 1개 유지', N);
    ok(await idbHas('attaqr0001'), 'K9 지난 여행이 쓰는 QR 첨부는 남김');
    ok(/1\/20/.test(await p.textContent('#tripsBadge')) && /지킨 돈\(지난 여행 포함\)/.test(await p.textContent('#tripsSaved')) && /50,000/.test(await p.textContent('#tripsSaved')), 'K10 지난 여행 포함 누적 지킨 돈', await p.textContent('#tripsSaved'));
    await p.evaluate(([s, e]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '여행B 방콕', start: s, end: e, country: 'TH' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'tripbfl001', type: 'flight', title: 'B 항공', code: 'B1', sd: s, st: '09:00', price: 400000, cur: 'KRW', att: [] }]));
    }, [iso(20), iso(25)]);
    await p.reload(); await p.waitForTimeout(400);
    const aId = (await p.evaluate(() => PJTC.trips()))[0].id;
    await p.click('[data-tripload="' + aId + '"]'); await p.waitForTimeout(250);
    ok(/여행B 방콕/.test(await p.textContent('#sheetBody')) && /먼저 저장/.test(await p.textContent('#sheetBody')), 'K11 불러오기 전 지금 여행을 먼저 저장한다고 안내');
    await Promise.all([p.waitForNavigation(), p.click('#sheetOk')]); await p.waitForTimeout(500);
    const L = await p.evaluate(() => ({ trip: JSON.parse(localStorage.getItem('pjtc.v01.trip')), w: JSON.parse(localStorage.getItem('pjtc.v01.wallet')), sp: JSON.parse(localStorage.getItem('pjtc.v01.spend')), v: JSON.parse(localStorage.getItem('pjtc.v01.v20')), trips: PJTC.trips() }));
    ok(L.trip.name === '여행A 도쿄' && L.w.length === 1 && L.w[0].id === 'tripahot01' && L.sp.items.length === 1 && L.v.saved.length === 1 && L.v.members.length === 1 && L.v.tripId === aId, 'K12 지난 여행 불러오기: 예약·지출·동행·지킨 돈 복원', L);
    ok(L.trips.length === 2 && L.trips.some(t => t.name === '여행B 방콕' && t.sum.n === 1), 'K13 바꾸기 전 여행B 자동 저장', L.trips);
    ok(L.v.mk.meds.length === 1, 'K14 불러와도 약 목록 유지');
    const bId = L.trips.find(t => t.name === '여행B 방콕').id;
    await p.click('[data-tripdel="' + bId + '"]'); await p.waitForTimeout(250);
    await p.click('#sheetOk'); await p.waitForTimeout(300);
    ok((await p.evaluate(() => PJTC.trips())).length === 1, 'K15 저장본 삭제');
    /* 지금 여행의 저장본을 지우면, 지갑이 쓰는 첨부는 남는다 */
    await p.click('[data-tripdel="' + aId + '"]'); await p.waitForTimeout(250);
    await p.click('#sheetOk'); await p.waitForTimeout(400);
    ok((await p.evaluate(() => PJTC.trips())).length === 0 && await idbHas('attaqr0001'), 'K16 지금 지갑이 쓰는 첨부는 저장본 삭제 후에도 남김');
    await p.click('#tripSaveBtn'); await p.waitForTimeout(250);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('backupBtn').click())]);
    const fs = require('fs');
    const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    ok(typeof bk.ls.trips === 'string' && JSON.parse(bk.ls.trips).length === 1, 'K17 전체 백업에 저장한 여행 포함');
    ok(st.ext.length === 0, 'K18 외부 요청 0', st.ext);
    ok(st.errs.length === 0, 'K19 콘솔 오류 0', st.errs);
  }

  /* ---------- L. FAQ 접기 · 글씨 크기 · 360px(새 카드 포함) ---------- */
  {
    const { p, st } = await newPage(b, { w: 360, trip: { name: 'T', start: iso(-1), end: iso(3), country: 'JP' } });
    ok(await p.evaluate(() => !document.getElementById('faqBox').open) && !(await p.isVisible('#faqBox details summary')), 'L1 FAQ 기본 접힘');
    ok(/8개 · 눌러서 펼치기/.test(await p.textContent('#faqBox > summary')), 'L2 접힌 FAQ에 질문 개수 표시');
    await p.click('#faqBox > summary'); await p.waitForTimeout(150);
    ok(await p.isVisible('#faqBox details summary') && /눌러서 접기/.test(await p.textContent('#faqBox > summary')), 'L3 눌러서 펼치기·문구 전환');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#faqBox > summary')).getPropertyValue('content') !== '"Q. "' && !/Q\./.test(getComputedStyle(document.querySelector('#faqBox > summary'), '::before').content)), 'L4 바깥 요약에는 Q. 표시 없음');
    const fz = await p.evaluate(() => {
      const px = sel => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize);
      let min = 99, who = '';
      document.querySelectorAll('#panel-home *').forEach(el => { if (!el.offsetParent || !el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(el).fontSize); if (f < min) { min = f; who = el.className || el.tagName; } });
      return { hint: px('.hint'), min, who };
    });
    ok(fz.hint >= 14, 'L5 안내 글씨 14px 이상(이전 13px)', fz);
    ok(fz.min >= 13, 'L6 홈 화면 모든 글씨 13px 이상(이전 최소 12px)', fz);
    await p.evaluate(() => {
      localStorage.setItem('pjtc.v01.trips', JSON.stringify([{ id: 'tripxx0001', name: '아주 긴 이름의 지난 여행 오사카·교토·나라 일주', start: '2026-01-01', end: '2026-01-07', country: 'JP', at: Date.now(), sum: { n: 12, spend: 3456789, saved: 123456, savedN: 3 }, data: { trip: '{}', wallet: '[]', spend: '{}' } }]));
      localStorage.setItem('pjtc.v01.v20', JSON.stringify({ saved: [{ id: 'sv1', title: '아주 긴 이름의 호텔 디럭스 트윈 조식 포함 환불 가능 요금', type: 'stay', amt: 1234567, basis: 'price', at: Date.now() }] }));
    });
    await p.reload(); await p.waitForTimeout(400);
    for (const t of ['home', 'wallet']) {
      await p.click('.nav-btn[data-tab="' + t + '"]'); await p.waitForTimeout(200);
      if (t === 'wallet') { await p.click('#savedBox summary'); await p.waitForTimeout(150); }
      const r = await p.evaluate(() => {
        const sec = document.querySelector('main section[id^="panel-"]:not([hidden])');
        const small = [];
        sec.querySelectorAll('#tripsCard button, #walletSaved button, #walletSaved summary, #faqBox > summary').forEach(el => { const b = el.getBoundingClientRect(); if (b.width && b.height && b.height < 43.5) small.push((el.id || el.className || el.tagName) + ':' + Math.round(b.height)); });
        return { sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, small };
      });
      ok(r.sw <= r.vw && r.small.length === 0, 'L7-' + t + ' 360px 새 카드 가로 넘침 없음 · 44px', r);
    }
    ok(st.errs.length === 0, 'L8 콘솔 오류 0', st.errs);
  }

  /* ---------- M. 디자인: 작심 스타일 글자·카드 + v2.0 탭별 색 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(-1), end: iso(3), country: 'JP' } });
    await p.evaluate(() => localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'potho00001', type: 'stay', title: 'H', sd: '2026-12-20', st: '15:00', ed: '2026-12-22', et: '11:00', price: 389000, cur: 'KRW', att: [] }, { id: 'potfl00001', type: 'flight', title: 'F', sd: '2026-12-20', st: '09:00', price: 300000, cur: 'KRW', att: [] }])));
    await p.reload(); await p.waitForTimeout(400);
    const d = await p.evaluate(() => {
      const ff = getComputedStyle(document.body).fontFamily;
      const acc = ['#panel-home', '#panel-wallet', '#panel-talk', '#panel-fx'].map(sel => getComputedStyle(document.querySelector(sel)).getPropertyValue('--accent').trim());
      const card = getComputedStyle(document.querySelector('#todayCard'));
      return { ff, acc, svg: document.querySelectorAll('.nav-btn .ni svg').length, emoji: [...document.querySelectorAll('.nav-btn .ni')].some(x => /\p{Extended_Pictographic}/u.test(x.textContent)),
        hsvg: document.querySelectorAll('#hdSearch svg').length, cardBorder: card.borderTopWidth, cardRadius: card.borderTopLeftRadius, h2w: getComputedStyle(document.querySelector('#todayTitle')).fontWeight, bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() };
    });
    ok(/Apple SD Gothic Neo/.test(d.ff) && /Noto Sans KR/.test(d.ff) && /Malgun Gothic/.test(d.ff), 'M1 글꼴 우선순위: Pretendard → 기기 한글 글꼴', d.ff);
    ok(new Set(d.acc).size === 4, 'M2 탭별 색 유지(오늘 청록·예약 주황·번역 보라·돈 초록)', d.acc);
    ok(d.svg === 5 && !d.emoji, 'M3 하단 내비 선 아이콘(SVG 5개, 이모지 없음 · v3.6.5)', d);
    ok(d.hsvg === 1, 'M4 헤더 검색 선 아이콘(v3.7.5: 헤더 「전체」 중복 제거)', d.hsvg);
    ok(d.cardBorder === '1px' && d.cardRadius === '24px', 'M5 카드: 옅은 테두리 1px + 반경 24px(작심 스타일)', d);
    ok(Number(d.h2w) >= 800, 'M6 카드 제목 800(작심 스타일)', d.h2w);
    ok(/^#F4F1EA$/i.test(d.bg), 'M7 따뜻한 회색 바탕 #F4F1EA', d.bg);
    const fz = await p.evaluate(() => { const css = [...document.querySelectorAll('style')].map(s => s.textContent).join('\n'); const urls = css.match(/url\([^)]*\.woff2\)/g) || []; return { link: !!document.querySelector('link[rel=stylesheet], link[as=font]'), imp: /@import/.test(css), n: urls.length, foreign: urls.filter(u => !/^url\(fonts\/pretendard\/PretendardVariable\.subset\.\d+\.woff2\)$/.test(u)), csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.match(/font-src [^;]*/)[0] }; });
    ok(!fz.link && !fz.imp && fz.n === 92 && fz.foreign.length === 0 && fz.csp === "font-src 'self'", 'M8 Pretendard는 같은 사이트 파일만(외부 CSS·CDN 없음, CSP font-src self)', fz);
    const hb = await p.evaluate(() => document.querySelector('.brand-row').getBoundingClientRect().height);
    ok(hb <= 112, 'M9 390px 헤더 두 줄 이내(v3.4: 600px 이하에서 번역·환율 알약이 둘째 줄)', hb);
    ok(/검색/.test(await p.textContent('#hdSearch')) && !(await p.$('#hdMenu')), 'M10 좁은 화면에서도 상단 「검색」 이름이 보이고 「전체」는 하단 탭 하나만(v3.7.5)', '');
    await p.click('.nav-btn[data-tab="wallet"]'); await p.waitForTimeout(250);
    const pot = await p.evaluate(() => ({ cards: document.querySelectorAll('#walletSum .ws').length, amt: document.querySelector('#walletSum .pot-amount').textContent, fs: parseFloat(getComputedStyle(document.querySelector('#walletSum .pot-amount')).fontSize), right: document.querySelector('#walletSum .pot-right').textContent, foot: document.querySelector('#walletSum .pot-foot').textContent }));
    ok(pot.cards === 0 && /689,000원/.test(pot.amt) && pot.fs >= 34, 'M11 예약 요약: 3칸 카드 → 큰 총액 하나', pot);
    ok(/2건/.test(pot.right) && /챙길 것 (없음|\d+개 →)/.test(pot.foot) && /합산 · 환율/.test(pot.foot), 'M12 건수는 오른쪽, 챙길 것·환율 근거는 아래 한 줄', pot);
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('.nav-btn[data-tab="wallet"]')).color) !== await p.evaluate(() => getComputedStyle(document.querySelector('.nav-btn[data-tab="home"]')).color), 'M13 선택한 탭은 그 탭의 색');
    ok(st.ext.length === 0 && st.errs.length === 0, 'M14 외부 요청·콘솔 오류 0', [st.ext, st.errs]);
  }

  /* ---------- N. 긴 설명 두 줄 + 더 보기 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const sec = document.querySelector('#panel-safe');
      const c = [...sec.querySelectorAll('.is-clamped')].filter(x => x.offsetParent);
      const el = c.find(x => x.nextElementSibling && !x.nextElementSibling.hidden);
      return { n: c.length, h: el ? el.getBoundingClientRect().height : 0, lh: el ? parseFloat(getComputedStyle(el).lineHeight) : 0, txt: el ? el.textContent.length : 0,
        warnClamped: [...document.querySelectorAll('.note.warn.is-clamped, .note.bad.is-clamped, .note.good.is-clamped, [aria-live].is-clamped, #symNote.is-clamped')].length };
    });
    ok(r.n >= 2 && r.h > 0 && r.h <= r.lh * 2 + 40, 'N1 긴 안내는 두 줄로 접힘', r);
    ok(r.warnClamped === 0, 'N2 결과·경고·상태 알림·증상 경고문은 접지 않음', r);
    const btn = p.locator('#panel-safe .more-btn:not([hidden])').first();
    const before = await btn.evaluate(b => b.previousElementSibling.getBoundingClientRect().height);
    await btn.click(); await p.waitForTimeout(150);
    const after = await btn.evaluate(b => ({ h: b.previousElementSibling.getBoundingClientRect().height, t: b.textContent, ex: b.getAttribute('aria-expanded') }));
    ok(after.h > before && after.t === '접기' && after.ex === 'true', 'N3 더 보기 → 전체 펼침·접기로 바뀜', { before, after });
    await btn.click(); await p.waitForTimeout(150);
    ok(await btn.evaluate(b => b.textContent === '더 보기' && b.getAttribute('aria-expanded') === 'false'), 'N4 다시 누르면 접힘');
    ok(await p.evaluate(() => [...document.querySelectorAll('.is-clamped')].every(el => el.textContent.length >= 70)), 'N5 짧은 안내(70자 미만)는 그대로');
    ok(st.errs.length === 0, 'N6 콘솔 오류 0', st.errs);
  }

  /* ---------- O. Pretendard 글꼴(같은 사이트에서만, 화면 글자 조각만) ---------- */
  {
    const fs = require('fs');
    const ROOT = path.resolve(__dirname, '../..');
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
    await ctx.route('https://app.test/**', route => {
      const f = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!f.startsWith(ROOT) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: f.endsWith('.woff2') ? 'font/woff2' : 'text/html; charset=utf-8' });
    });
    const p = await ctx.newPage();
    const req = [], errs = [];
    p.on('request', r => req.push(r.url())); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('https://app.test/index.html'); await p.waitForTimeout(1200);
    const r = await p.evaluate(async () => { await document.fonts.ready; return { ok: document.fonts.check('16px "Pretendard Variable"', '가'), ff: getComputedStyle(document.body).fontFamily }; });
    const w = req.filter(u => /\.woff2$/.test(u));
    ok(r.ok && /^"Pretendard Variable"/.test(r.ff), 'O1 웹 서버에서 열면 Pretendard 적용', r);
    ok(w.length > 0 && w.length < 40, 'O2 화면에 나오는 글자 조각만 내려받음(92개 중 일부)', w.length);
    ok(req.every(u => /^https:\/\/app\.test\//.test(u) || /^(data|blob):/.test(u) || /dvguhjohruxjlynysams\.supabase\.co\/rest\/v1\/public_app_reviews/.test(u)), 'O3 글꼴 때문에 다른 서버로 가는 요청 0(후기 뷰 조회 1회는 설계된 요청)', req.filter(u => !/^https:\/\/app\.test\//.test(u)));
    ok(fs.readdirSync(path.join(ROOT, 'fonts/pretendard')).filter(f => /\.woff2$/.test(f)).length === 92 && fs.existsSync(path.join(ROOT, 'fonts/pretendard/OFL.txt')), 'O4 글꼴 파일 92개 + OFL 라이선스 동봉');
    await p.goto('https://app.test/index.html#disrupt'); await p.waitForTimeout(500);
    await p.click('#b9AddCount'); await p.waitForTimeout(150); await p.keyboard.type('렌터카');
    const cw = await p.evaluate(() => ({ v: document.activeElement.value, w: document.activeElement.getBoundingClientRect().width }));
    ok(cw.v === '렌터카' && cw.w >= 120, 'O6 Pretendard에서도 예약 카운트 이름 칸 폭 유지(24px 눌림 회귀)', cw);
    ok(errs.length === 0, 'O5 콘솔 오류 0', errs);
    await ctx.close();
  }

  /* ---------- G. 360px · 버튼 크기 · 가로 넘침 ---------- */
  {
    const { p, st } = await newPage(b, { w: 360, trip: { name: 'T', start: iso(-1), end: iso(3), country: 'JP' } });
    for (const t of ['home', 'wallet', 'safe', 'talk', 'fx']) {
      if (t === 'talk') { await p.click('.nav-more'); await p.click('[data-am-go="talk"]'); } else await p.click('.nav-btn[data-tab="' + t + '"]'); await p.waitForTimeout(200);
      const r = await p.evaluate(() => {
        const sec = document.querySelector('main section[id^="panel-"]:not([hidden])');
        const small = [];
        sec.querySelectorAll('button, a.btn, select, input:not([type=checkbox]):not([type=radio]):not([type=file])').forEach(el => { const b = el.getBoundingClientRect(); if (b.width && b.height && b.height < 43.5) small.push((el.id || el.className || el.tagName) + ':' + Math.round(b.height)); });
        return { sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, small: small.slice(0, 6) };
      });
      ok(r.sw <= r.vw, 'G-' + t + ' 360px 가로 넘침 없음', r);
      ok(r.small.length === 0, 'G-' + t + ' 터치 대상 44px 이상', r.small);
    }
    ok(st.errs.length === 0, 'G 콘솔 오류 0', st.errs);
  }

  await b.close();
  console.log('\nv2.0 features: ' + pass + ' pass, ' + fail + ' fail');
  process.exit(fail ? 1 : 0);
})();
