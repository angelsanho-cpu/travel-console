/* v2.0 신규 기능 테스트: 새 IA(오늘·예약·약사 안전·번역·돈) · 오늘 한 장 · 약 반입 판정 · 증상 카드 · 복약 확인서 ·
   상비약 키트 · 바로 번역(기기 내장 → 번역 서버(동의) → 파파고·구글) · 동행 정산
   외부 번역 서버(MyMemory)는 테스트에서 Playwright route로 모의 응답을 준다(실제 요청 0). */
const { chromium } = require('playwright');
const path = require('path');
const PAGE_URL = 'file://' + path.resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  const st = { errs: [], ext: [], mm: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) st.ext.push(r.url()); });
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
    ok(JSON.stringify(navs) === JSON.stringify(['home', 'wallet', 'safe', 'talk', 'fx']), 'A1 하단 내비 5개: 오늘·예약·약사 안전·번역·돈', navs);
    ok(/v2\.0/.test(await p.title()) && /약사가 만든 여행 지갑/.test(await p.title()), 'A2 제목 v2.0 + 소구점');
    ok(/T/.test(await p.textContent('#headTrip')), 'A3 여행이 있으면 헤더 부제에 여행 이름');
    const desc = await p.getAttribute('meta[name="description"]', 'content');
    ok(/15개국/.test(desc) && /약사/.test(desc), 'A4 meta description 새 포지셔닝', desc);
    const csp = await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
    ok(/connect-src[^;]*api\.mymemory\.translated\.net/.test(csp), 'A5 CSP connect-src에 번역 서버만 추가', csp);
    ok(!/connect-src[^;]*\*/.test(csp), 'A6 CSP connect-src 와일드카드 없음');
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(200);
    ok(await p.isVisible('#panel-safe') && /#safe$/.test(p.url()), 'A7 약사 안전 탭 · #safe 해시');
    ok(/약 반입/.test(await p.title()), 'A8 약사 안전 탭 문서 제목');
    await p.click('#toolsBtn'); await p.waitForTimeout(200);
    ok(await p.isVisible('#panel-tools'), 'A9 헤더 🧰로 도구 모음 열기');
    await p.goto(PAGE_URL + '#safe'); await p.waitForTimeout(400);
    ok(await p.isVisible('#panel-safe'), 'A10 #safe 딥링크 직접 진입');
    ok(await p.isVisible('#mkCard') && await p.isVisible('#symCard') && await p.isVisible('#algCard') && await p.isVisible('#sosCard'), 'A11 약사 안전: 약 반입·증상·알레르기·SOS 카드');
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
      tylenol: PJTC.mkJudge('타이레놀', 'JP').lv, zolpSG: PJTC.mkJudge('졸피뎀', 'SG').lv, unknown: PJTC.mkJudge('비타민젤리', 'JP').lv,
      det1: PJTC.mkDetect('코대원포르테(코데인)'), det2: PJTC.mkDetect('Tylenol ER'), det3: PJTC.mkDetect('')
    }));
    ok(J.keys.length >= 15, 'C1 나라 규정 15개 이상', J.keys);
    ok(['JP', 'US', 'TH', 'VN', 'SG', 'TW', 'CN', 'GB', 'AU', 'KR'].every(k => J.keys.includes(k)), 'C2 주요 국가 포함');
    ok(J.adderall === 'bad', 'C3 일본 암페타민(애더럴) → 반입 불가', J.adderall);
    ok(J.concerta === 'permit' || J.concerta === 'bad', 'C4 일본 메틸페니데이트(콘서타) → 허가·불가 등급', J.concerta);
    ok(J.sudafed === 'bad' || J.sudafed === 'warn', 'C5 일본 슈도에페드린 → 경고 이상', J.sudafed);
    ok(J.tylenol === 'ok', 'C6 타이레놀 → 개인 사용량 가능', J.tylenol);
    ok(J.zolpSG === 'permit' || J.zolpSG === 'bad', 'C7 싱가포르 졸피뎀 → 허가 필요', J.zolpSG);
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
    await p.fill('#mkName', '비타민'); await p.click('#mkAdd'); await p.waitForTimeout(200);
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
    await p.click('.nav-btn[data-tab="talk"]'); await p.waitForTimeout(200);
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
    await p.click('.nav-btn[data-tab="talk"]'); await p.waitForTimeout(200);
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
    await p.click('.nav-btn[data-tab="talk"]'); await p.fill('#trText', '안녕'); await p.click('#trGo'); await p.waitForTimeout(400);
    ok(/한도/.test(await p.textContent('#trOut')), 'E31 무료 한도 초과 안내 → 파파고·구글로');
    ok(await p.isEnabled('#trGo') && /번역하기/.test(await p.textContent('#trGo')), 'E32 실패 후 버튼 복구');
    ok(st.errs.length === 0, 'E33 콘솔 오류 0', st.errs);
    const q = await newPage(b, { mm: 'fail', trip: { name: 'T', start: iso(3), end: iso(7), country: 'JP' } });
    await q.p.evaluate(() => { localStorage.setItem('pjtc.v01.v20', JSON.stringify({ tr: { consent: true } })); });
    await q.p.reload(); await q.p.waitForTimeout(300);
    await q.p.click('.nav-btn[data-tab="talk"]'); await q.p.fill('#trText', '안녕'); await q.p.click('#trGo'); await q.p.waitForTimeout(500);
    ok(/연결하지 못했습니다/.test(await q.p.textContent('#trOut')), 'E34 연결 실패 안내');
    ok(q.st.errs.filter(e => !/ERR_FAILED|Failed to load resource/.test(e)).length === 0, 'E35 연결 실패 시 앱 오류 0', q.st.errs);
  }

  /* ---------- F. 동행 정산 ---------- */
  {
    const { p, st } = await newPage(b, { trip: { name: '오사카', start: iso(-1), end: iso(3), country: 'JP' } });
    await p.click('.nav-btn[data-tab="fx"]'); await p.waitForTimeout(200);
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
    await p.reload(); await p.waitForTimeout(400); await p.click('.nav-btn[data-tab="fx"]'); await p.waitForTimeout(200);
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
    await p.click('.nav-btn[data-tab="talk"]'); await p.fill('#trText', '물 주세요'); await p.click('#trShow'); await p.waitForTimeout(500);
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
    ok(bk.v === '2.0' && bk.app === 'pjtc' && bk.ls && 'wallet' in bk.ls, 'H20 지금 백업 → v2.0 전체 백업(예약 포함)', { v: bk.v, keys: Object.keys(bk.ls || {}) });
    await p.waitForTimeout(200);
    ok(await p.locator('#bkNag').isHidden(), 'H21 백업 후 알림 사라짐');
    ok(await p.locator('#inAppBar').isHidden(), 'H22 일반 브라우저에서는 인앱 안내 없음');
    ok(st.errs.length === 0, 'H23 콘솔 오류 0', st.errs);
    const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 KAKAOTALK 10.4.0', viewport: { width: 390, height: 844 } });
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
    ok(/19개 · 눌러서 펼치기/.test(await p.textContent('#srcBox summary')), 'I2 접힌 상태에 개수 표시', await p.textContent('#srcBox summary'));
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

  /* ---------- G. 360px · 버튼 크기 · 가로 넘침 ---------- */
  {
    const { p, st } = await newPage(b, { w: 360, trip: { name: 'T', start: iso(-1), end: iso(3), country: 'JP' } });
    for (const t of ['home', 'wallet', 'safe', 'talk', 'fx']) {
      await p.click('.nav-btn[data-tab="' + t + '"]'); await p.waitForTimeout(200);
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
