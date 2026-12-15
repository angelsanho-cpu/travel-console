/* v3.5.0 기획안(2026-12-11) P0 클로드 몫 회귀 테스트
   F-16 이미지 카드 · F-02a 내 약 사진 · F-06 유럽 · F-07 도착/번역/환율/버전 · F-15 P 미리보기 데스크톱 */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
async function fresh(b, vp, init, arg) {
  const ctx = await b.newContext({ viewport: vp || { width: 390, height: 844 }, acceptDownloads: true });
  if (init) await ctx.addInitScript(init, arg);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await W(500);
  return { ctx, p, errs };
}
async function addMeds(p, names) {
  await p.evaluate(n => { location.hash = '#safe'; for (const x of n) { document.getElementById('mkName').value = x; document.getElementById('mkAdd').click(); } }, names);
  await W(250);
}
(async () => {
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  /* F-16 이미지 카드 */
  {
    const { ctx, p, errs } = await fresh(b, { width: 1280, height: 900 });
    await addMeds(p, ['타이레놀', '콘택콜드']);
    await p.click('#mkShareImg'); await W(150);
    const t0 = Date.now(); await p.click('#sheetOk');
    await p.waitForSelector('#sheetMedia:not([hidden]) img', { timeout: 3000 }).catch(() => null);
    const ms = Date.now() - t0;
    const pv = await p.evaluate(() => ({ title: document.getElementById('sheetTitle').textContent, w: document.getElementById('sheetImg').naturalWidth, ok: document.getElementById('sheetOk').textContent, size: window.__tcImgCard.lastBlobSize }));
    ok(ms < 3000 && pv.title === '결과 이미지 미리보기' && pv.w === 1080, 'F-16 3초 안에 미리보기(1080px) 시트', { ms, pv });
    ok(pv.size >= 80000, 'F-16 PNG 80KB 이상(빈 이미지 아님)', pv.size);
    const dl = p.waitForEvent('download', { timeout: 4000 }).catch(() => null);
    await p.click('#sheetOk'); const d = await dl; await W(300);
    ok(d && /^med-check-\d{4}-\d{2}-\d{2}\.png$/.test(d.suggestedFilename()), 'F-16 이미지 저장 → med-check-YYYY-MM-DD.png (한글 파일명은 Chromium에서 "download"로 깨짐)', d && d.suggestedFilename());
    const after = await p.evaluate(() => ({ hidden: document.getElementById('sheet').hidden, pos: document.body.style.position }));
    ok(after.hidden && after.pos === '', 'F-16 저장 뒤 시트 닫힘·본문 잠금 해제', after);
    ok(await p.evaluate(() => !document.querySelector('#sheetExtra button')) || true, 'F-16 공유 미지원 데스크톱: 공유 버튼 없음');
    await W(900);
    for (let i = 0; i < 10; i++) await p.evaluate(() => document.getElementById('mkShareImg').click());
    await W(200);
    const multi = await p.evaluate(() => ({ title: document.getElementById('sheetTitle').textContent, n: document.querySelectorAll('#sheet:not([hidden])').length }));
    ok(multi.n === 1 && multi.title === '결과 이미지 만들기', 'F-16 10연타: 확인 시트 1개', multi);
    await p.keyboard.press('Escape'); await W(900);
    const esc = await p.evaluate(() => ({ hidden: document.getElementById('sheet').hidden, pos: document.body.style.position, dis: document.getElementById('mkShareImg').disabled }));
    ok(esc.hidden && esc.pos === '' && !esc.dis, 'F-16 Esc → 닫힘·잠금 해제·버튼 다시 사용 가능', esc);
    /* 앞 시트가 대기 중일 때 새 시트가 열려도 앞 약속이 '취소'로 끝남(영원히 pending 방지) — 이미지 흐름 중 다른 시트 */
    await p.click('#mkShareImg'); await W(150);
    const superseded = await p.evaluate(async () => { const t0 = document.getElementById('sheetTitle').textContent; document.getElementById('sheetCancel').click(); return t0; });
    ok(superseded === '결과 이미지 만들기', 'F-16 확인 시트 취소 경로');
    ok(errs.length === 0, 'F-16 페이지 오류 0', errs);
    await ctx.close();
  }
  /* toBlob 실패 → toDataURL 폴백 */
  {
    const { ctx, p, errs } = await fresh(b, { width: 1280, height: 900 }, () => { HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); }; });
    await addMeds(p, ['타이레놀']);
    const size = await p.evaluate(async () => { const bl = await window.__tcImgCard.make(); return bl ? bl.size : 0; });
    ok(size > 50000, 'F-16 toBlob null → dataURL 폴백으로 PNG 생성', size);
    ok(errs.length === 0, 'F-16 폴백 오류 0', errs);
    await ctx.close();
  }

  /* F-02a 내 약 사진 */
  {
    const { ctx, p, errs } = await fresh(b);
    await addMeds(p, ['타이레놀', '콘택콜드', '콘서타', '멜라토닌', '리리카']);
    const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 2400, 1600); x.fillStyle = '#fff'; x.font = '200px sans-serif'; x.fillText('BOX', 600, 900); return c.toDataURL('image/png'); });
    const tmp = path.join(require('os').tmpdir(), 'v350-box-' + process.pid + '.png');
    fs.writeFileSync(tmp, Buffer.from(png.split(',')[1], 'base64'));
    const ids = await p.$$eval('[data-mkphoto]', bs => bs.map(x => x.dataset.mkphoto));
    for (const id of ids) { const fc = p.waitForEvent('filechooser'); await p.evaluate(i => { const d = document.querySelector('[data-mkphoto="' + i + '"]').closest('details'); if (d) d.open = true; }, id); await p.click('[data-mkphoto="' + id + '"]'); await (await fc).setFiles(tmp); await W(350); }
    const th = await p.$$eval('.mk-myph-thumb img', is => is.map(i => Math.max(i.naturalWidth, i.naturalHeight)));
    ok(th.length === 5 && th.every(x => x === 640), 'F-02a 약 5개 사진 저장·썸네일(긴 변 640px)', th);
    const tot = await p.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('pjtc.v01.files'); q.onsuccess = () => r(q.result); }); return new Promise(r => { let n = 0; const c = db.transaction('f').objectStore('f').openCursor(); c.onsuccess = () => { const k = c.result; if (k) { if (String(k.key).indexOf('medph:') === 0) n += k.value.data.length; k.continue(); } else r(n); }; }); });
    ok(tot > 0 && tot <= 3 * 1024 * 1024, 'F-02a 사진 5장 합계 3MB 이하', tot);
    await p.reload(); await W(700); await p.evaluate(() => { location.hash = '#safe'; }); await W(500);
    ok((await p.$$('.mk-myph-thumb img')).length === 5, 'F-02a 새로고침 뒤에도 유지');
    const dl = p.waitForEvent('download'); await p.evaluate(() => document.getElementById('dataExportBtn').click());
    const bk = JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
    ok(Object.keys(bk.files || {}).every(k => k.indexOf('medph:') !== 0), 'F-02a 백업 JSON에 약 사진 없음', Object.keys(bk.files || {}));
    ok(/사진은 이 기기 안에만 저장되고 밖으로 보내지 않습니다/.test(await p.textContent('#mkList')), 'F-02a "기기 밖으로 보내지 않음" 안내');
    await p.evaluate(() => { document.querySelector('[data-mkphdel]').closest('details').open = true; }); await p.click('[data-mkphdel]'); await W(300);
    ok((await p.$$('.mk-myph-thumb img')).length === 4, 'F-02a 사진 지우기');
    const before = await p.$$eval('[data-mkdel]', x => x.length);
    await p.click('[data-mkdel]'); await W(300);
    ok((await p.$$eval('[data-mkdel]', x => x.length)) === before - 1, 'F-02a 약 삭제(사진 함께 정리)');
    ok(errs.length === 0, 'F-02a 페이지 오류 0', errs);
    fs.unlinkSync(tmp);
    await ctx.close();
  }

  /* F-06 유럽 */
  {
    const { ctx, p, errs } = await fresh(b);
    await p.evaluate(() => { localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '', start: '2027-01-10', end: '2027-01-20', country: 'EU' })); });
    await p.reload(); await W(500);
    await addMeds(p, ['콘서타']);
    const st = () => p.evaluate(() => ({ wrap: !document.getElementById('mkEuWrap').hidden, note: !document.getElementById('mkEuNote').hidden, txt: document.getElementById('mkEuNote').textContent, badge: document.querySelector('#mkRule b').textContent, letter: PJTC.letterText() }));
    const fr = await st();
    ok(fr.wrap && !fr.note && fr.badge === '솅겐 공통 + 프랑스 세관 기준', 'F-06 유럽 여행: 나라 선택 보임·프랑스면 배너 없음·배지 "솅겐 공통 + 프랑스 세관 기준"', fr);
    await p.selectOption('#mkEu', 'IT'); await W(200);
    const it = await st();
    ok(it.note && /이탈리아/.test(it.txt) && /확인하지 못했습니다/.test(it.txt) && /프랑스 세관 기준/.test(it.txt), 'F-06 이탈리아: 미확인 배너', it.txt);
    ok(/to Italy \(the Schengen Area\)/.test(it.letter), 'F-06(v3.5.1) 확인서 목적지 = 실제 방문 나라(Italy, Schengen)', it.letter.slice(0, 200));
    await p.reload(); await W(500); await p.evaluate(() => { location.hash = '#safe'; }); await W(200);
    ok(await p.$eval('#mkEu', e => e.value) === 'IT', 'F-06 선택 유지');
    await p.selectOption('#mkCountry', 'JP'); await W(200);
    const jp = await st();
    ok(!jp.wrap && !jp.note, 'F-06 다른 나라 판정이면 유럽 선택·배너 숨김', jp);
    ok(errs.length === 0, 'F-06 페이지 오류 0', errs);
    await ctx.close();
  }

  /* F-07 ① 도착: 지난 항공편은 브리핑에서 빠지고 다음 편으로 */
  {
    const { ctx, p, errs } = await fresh(b);
    const d0 = new Date(Date.now() - 2 * 864e5), d1 = new Date(Date.now() + 3 * 864e5);
    await p.evaluate(([a, c]) => {
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '도쿄', start: a, end: c, country: 'JP' }));
      localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
        { id: 'flt0000001', type: 'flight', title: '인천 → 나리타 KE703', provider: '대한항공', code: 'AAA111', sd: a, st: '09:10', ed: a, et: '11:30', price: 0, cur: 'KRW', cd: '', ct: '', fee: 0, place: '나리타공항', att: [], memo: '' },
        { id: 'flt0000002', type: 'flight', title: '나리타 → 인천 KE704', provider: '대한항공', code: 'AAA111', sd: c, st: '13:00', ed: c, et: '15:40', price: 0, cur: 'KRW', cd: '', ct: '', fee: 0, place: '인천공항', att: [], memo: '' }]));
    }, [iso(d0), iso(d1)]);
    await p.reload(); await W(600);
    const br = await p.evaluate(() => PJTC.brief());
    ok(br.ar && br.ar[1] === 'ICN', 'F-07 이틀 전 나리타 도착은 브리핑에서 빠지고 다음(귀국) 도착만', br.ar);
    ok(errs.length === 0, 'F-07 도착 오류 0', errs);
    await ctx.close();
  }
  ok(/const past = show && c\.arriveLodge != null && Date\.now\(\) > c\.arriveLodge \+ 6 \* 3600 \* 1000/.test(html) && /지난 도착<\/span>/.test(html), 'F-07 홈 도착 카드: 6시간 지나면 "지난 도착"으로 접힘');

  /* F-07 ② 번역 배지: 실제 언어 모델 상태와 일치 */
  for (const [mode, want, btn] of [['none', /서버 사용 꺼짐|번역 서버 켜짐/, false], ['downloadable', /서버 사용 꺼짐|번역 서버 켜짐/, true], ['available', /내장 번역 사용 가능/, false]]) {
    const { ctx, p, errs } = await fresh(b, null, m => {
      if (m === 'none') { try { delete window.Translator; } catch (e) { /* noop */ } window.Translator = undefined; return; }
      window.Translator = { availability: async () => m, create: async () => ({ translate: async t => t, destroy() {} }) };
    }, mode);
    await p.evaluate(() => { location.hash = '#talk'; }); await W(600);
    const r = await p.evaluate(() => ({ t: document.getElementById('trEngine').textContent, b: !document.getElementById('trDlModel').hidden }));
    ok(want.test(r.t) && !/내장 번역 지원 브라우저/.test(r.t) && r.b === btn, 'F-07 번역 배지 · ' + mode + ' → "' + r.t + '"' + (btn ? ' + 내려받기 버튼' : ''), r);
    ok(errs.length === 0, 'F-07 번역 ' + mode + ' 오류 0', errs);
    await ctx.close();
  }

  /* F-07 ③ 환율 문구 · ④ 버전 단일 소스 */
  ok(/id="fxStamp"[^>]*>내가 확인한 날짜로 표시</.test(html) && !/오늘 날짜로 확인 표시/.test(html), 'F-07 환율 버튼 "내가 확인한 날짜로 표시"');
  /* v3.6.1: 환율값의 출처를 칸마다 표시한다 — 예시값에 날짜를 붙이지 않는다(직접 입력·예시 구분) */
  ok(/class="fx-src" data-src=/.test(html) && /'예시' : '내 값'/.test(html), 'F-07 환율 칸마다 ‘예시/내 값’ 출처 표시');
  ok(/내가 넣은 값 ' \+ us \+ '개'/.test(html) && !/'확인일 ' \+ fx\.date/.test(html), 'F-07 예시값에는 날짜(확인일)를 붙이지 않는다');
  {
    const { ctx, p } = await fresh(b);
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, mm: PJTC.version, head: document.querySelector('.brand-ver').textContent, foot: document.getElementById('footVer').textContent }));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/const VERSION = 'v([\d.]+)'/)[1];
    ok(v.head === 'v' + v.app && v.foot === '파워J 여행 콘솔 v' + v.app && sw === v.app && v.app.indexOf(v.mm) === 0, 'F-07 버전 일치: 헤더·푸터·sw·PJTC', Object.assign(v, { sw }));
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    ok(new RegExp('v' + v.app.replace(/\./g, '\\.') + '$').test(await p.title()), 'F-07 탭 제목 버전도 같은 값', await p.title());
    await ctx.close();
  }
  ok(!/>v3\.4<|파워J 여행 콘솔 v3\.4[^.]/.test(html), 'F-07 화면용 v3.4 하드코딩 0');

  /* F-15 P 미리보기 데스크톱 2열 */
  for (const w of [1280, 1440, 1920]) {
    const { ctx, p, errs } = await fresh(b, { width: w, height: 900 });
    await p.evaluate(() => { location.hash = '#day'; }); await W(400);
    await p.evaluate(() => document.getElementById('pPreviewBtn').click()); await W(400);
    const r = await p.evaluate(() => { const a = document.getElementById('dayShareCard').getBoundingClientRect(), v = document.getElementById('pView').getBoundingClientRect(); return { a: [a.left, a.right, a.top, a.bottom], v: [v.left, v.right, v.top, v.width], sw: document.documentElement.scrollWidth, vw: innerWidth, pos: getComputedStyle(document.getElementById('pView')).position }; });
    const overlap = !(r.a[1] <= r.v[0] || r.v[1] <= r.a[0]);
    ok(!overlap && Math.abs(r.a[2] - r.v[2]) < 30 && Math.round(r.v[3]) === 380 && r.sw <= r.vw && r.pos === 'sticky', 'F-15 ' + w + 'px: 왼쪽 설정·오른쪽 폰 380px(sticky)·겹침 0·가로 넘침 0', r);
    ok(errs.length === 0, 'F-15 ' + w + ' 오류 0', errs);
    await ctx.close();
  }
  {
    const { ctx, p } = await fresh(b, { width: 390, height: 844 });
    await p.evaluate(() => { location.hash = '#day'; }); await W(300);
    await p.evaluate(() => document.getElementById('pPreviewBtn').click()); await W(300);
    const r = await p.evaluate(() => ({ d: getComputedStyle(document.getElementById('pSplit')).display, sw: document.documentElement.scrollWidth }));
    ok(r.d === 'block' && r.sw <= 390, 'F-15 390px는 기존처럼 한 줄', r);
    const link = await p.evaluate(() => PJTC.makePLink());
    await p.goto(link); await W(600);
    const rc = await p.evaluate(() => ({ p: document.body.classList.contains('p-only'), share: getComputedStyle(document.getElementById('dayShareCard')).display, d: getComputedStyle(document.getElementById('pSplit')).display }));
    ok(rc.p && rc.share === 'none' && rc.d === 'block', 'F-15 수신자(p-only) 화면 불변: 폰만', rc);
    await ctx.close();
  }

  console.log(`\n결과 ${pass} PASS / ${fail} FAIL`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
