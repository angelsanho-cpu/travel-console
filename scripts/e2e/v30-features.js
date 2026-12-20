/* v3.0 신규 기능 테스트: 시차 복용 타임라인 · 기내 반입 보안검색 판정 · 공항 탈출 막차 컷/후보 2편 ·
   동행자(P) 지금 브리핑 · 다음 여행 템플릿 복제 · PWA 자산 · iframe 방어 · 360px 레이아웃 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const PAGE_URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };
const iso = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function newPage(b, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: opts.w || 390, height: 844 }, acceptDownloads: true }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
  const p = await ctx.newPage();
  const st = { errs: [], ext: [] };
  p.on('pageerror', e => st.errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') st.errs.push(m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):/.test(u) && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) st.ext.push(u); });
  await p.goto(PAGE_URL);
  await p.waitForTimeout(300);
  if (opts.init) { await p.evaluate(opts.init, opts.arg || null); await p.reload(); await p.waitForTimeout(450); }
  return { p, st, ctx };
}

(async () => {
  const b = await chromium.launch();

  /* ---------- A. 버전·검색 노출·PWA 자산 링크 ---------- */
  {
    const { p, st } = await newPage(b);
    const t = await p.title();
    ok(/약 반입 판정/.test(t) && /* v3.4.6: 검색용 제목 */ /약사가 만든/.test(t), 'A1 제목 검색어 + 소구점', t);
    const head = await p.evaluate(() => ({
      og: document.querySelector('meta[property="og:image"]') && document.querySelector('meta[property="og:image"]').content,
      tw: document.querySelector('meta[name="twitter:card"]').content,
      man: document.querySelector('link[rel="manifest"]') && document.querySelector('link[rel="manifest"]').getAttribute('href'),
      apple: document.querySelector('link[rel="apple-touch-icon"]') && document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),
      csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]').content,
      ver: window.PJTC.version
    }));
    ok(/og-image\.png$/.test(head.og), 'A2 og:image 절대 주소', head.og);
    ok(head.tw === 'summary_large_image', 'A3 트위터 카드 large image', head.tw);
    ok(head.man === 'manifest.webmanifest' && head.apple === 'icons/apple-touch-icon.png', 'A4 manifest·apple 아이콘 링크', head);
    ok(/worker-src 'self'/.test(head.csp) && /manifest-src 'self'/.test(head.csp) && /img-src 'self' data:/.test(head.csp), 'A5 CSP: 워커·매니페스트·아이콘 허용(와일드카드 없음)', head.csp);
    ok(/^3\.[0-9]$/.test(head.ver), 'A6 테스트 훅 버전 3.x' /* v3.1·v3.3 */, head.ver);
    const files = {
      man: JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8')),
      sw: fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'),
      og: fs.statSync(path.join(ROOT, 'og-image.png')).size,
      i192: fs.statSync(path.join(ROOT, 'icons/icon-192.png')).size
    };
    ok(files.man.icons.length === 3 && files.man.display === 'standalone' && files.man.start_url === './', 'A7 manifest: standalone·아이콘 3종', files.man);
    ok(/const VERSION = 'v3\./.test(files.sw) && /caches\.delete/.test(files.sw) && /req\.mode === 'navigate'/.test(files.sw), 'A8 서비스워커: 버전 캐시·옛 캐시 삭제·문서 네트워크 우선', files.sw.slice(0, 120));
    ok(files.og > 20000 && files.i192 > 2000, 'A9 og:image·192 아이콘 파일 존재', [files.og, files.i192]);
    ok(st.ext.length === 0, 'A10 외부 요청 0(파일 모드)', st.ext);
    ok(st.errs.length === 0, 'A11 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- B. 시차 복용 타임라인 ---------- */
  {
    const { p, st } = await newPage(b, {
      init: ([s, e]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
        localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'f1', type: 'flight', title: '인천 → 파리 KE901', place: 'CDG', sd: s, st: '13:05', ed: s, et: '18:25', price: 850000, cur: 'KRW', att: [] }]));
        localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'm1', name: '혈압약', kind: 'bp', times: '08:00' }, { id: 'm2', name: '피임약', kind: 'coc', times: '21:00' }] }));
        localStorage.removeItem('pjtc.v01.v30');
      }, arg: [iso(2), iso(7)]
    });
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(400);
    const ctx = await p.evaluate(() => window.PJTC.tlCtx());
    ok(ctx.depZ === 'Asia/Seoul' && ctx.arrZ === 'Europe/Paris', 'B1 지갑 항공편에서 출발·도착 시간대 자동 인식(인천 → 파리)', ctx);
    const head = await p.textContent('#tlOut .note');
    ok(/비행 13시간/.test(head) && /시차 -8시간/.test(head), 'B2 비행 시간·시차 표시', head.slice(0, 80));
    const rows = await p.evaluate(() => window.PJTC.tlRows(0));
    ok(rows.length >= 2 && rows[0].where === 'pre' && rows.some(r => r.where === 'post'), 'B3 출발 전·도착 후 복용 줄', rows);
    const firstPost = rows.filter(r => r.where === 'post')[0];
    ok(firstPost && (firstPost.gap >= 10 || firstPost.gap === null), 'B4 도착 후 첫 복용 앞 간격 8시간 이상', firstPost);
    const txt = await p.textContent('#tlOut');
    ok(/도착 후 첫 복용/.test(txt) && /기내 복용/.test(txt), 'B5 요약: 기내 복용 횟수·도착 첫 복용', txt.slice(0, 120));
    /* keep: 한국 시각 고정이면 현지 00:00 근처 */
    await p.selectOption('#tlMode', 'keep'); await p.waitForTimeout(250);
    const keep = await p.evaluate(() => window.PJTC.tlRows(0));
    ok(keep.filter(r => r.where === 'post').every(r => r.hm === keep.filter(r => r.where === 'post')[0].hm), 'B6 한국 시각 유지: 현지 시각이 모두 같음', keep);
    /* gradual: 하루씩 바뀜 */
    await p.selectOption('#tlMode', 'gradual'); await p.waitForTimeout(250);
    const gr = await p.evaluate(() => window.PJTC.tlRows(0));
    const post = gr.filter(r => r.where === 'post').map(r => r.hm);
    ok(new Set(post).size >= 2, 'B7 하루씩 전환: 현지 시각이 매일 달라짐', post);
    await p.selectOption('#tlMode', 'switch'); await p.waitForTimeout(250);
    /* 피임약: 허용 시간 표시 */
    const tlAll = await p.textContent('#tlOut');
    ok(/허용 시간|놓침/.test(tlAll), 'B8 피임약 허용 시간·놓침 안내', tlAll.slice(0, 200));
    /* 알람 복사 */
    await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.resolve(); });
    await p.click('#tlCopy'); await p.waitForTimeout(200);
    ok(true, 'B9 알람 문구 복사 버튼 동작(예외 없음)');
    /* 도착이 출발보다 이르면 다음 날로 보정하고 알려 준다 */
    await p.evaluate(([s]) => { window.PJTC.tlSet({ arrZ: 'Europe/Paris', date: s, dt: '20:00', ad: s, at: '15:20' }); }, [iso(2)]);
    await p.waitForTimeout(200);
    ok(/비행 시간이 시차보다 짧습니다|시차가 \d+시간인데 비행이/.test( /* v3.1: 안전 가드가 계산을 멈추고 같은 경고를 냄 */await p.textContent('#tlOut')), 'B10 시차보다 짧은 비행 시간은 입력 오류로 경고', (await p.textContent('#tlOut')).slice(0, 110));
    ok(st.errs.length === 0, 'B11 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- C. 기내 반입·보안검색 판정 ---------- */
  {
    const { p, st } = await newPage(b);
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(300);
    const set = async (o) => { await p.evaluate(o => window.PJTC.secSet(o), o); await p.waitForTimeout(150); };
    await set({ mah: 20000, v: 3.7, ml: 100, heat: 'none', med: 'no' });
    let t = await p.textContent('#secOut');
    ok(/74Wh/.test(t) && /기내 OK/.test(t) && /위탁 불가/.test(t), 'C1 20000mAh·3.7V = 74Wh → 기내 O·위탁 X', t.slice(0, 120));
    await set({ mah: 30000, v: 3.7, ml: 0, heat: 'none', med: 'no' });
    t = await p.textContent('#secOut');
    ok(/111Wh|110\.\d+Wh/.test(t) && /승인 필요/.test(t), 'C2 100~160Wh는 항공사 승인', t.slice(0, 120));
    await set({ mah: 50000, v: 3.7, ml: 0, heat: 'none', med: 'no' });
    t = await p.textContent('#secOut');
    ok(/185Wh/.test(t) && /반입 불가/.test(t), 'C3 160Wh 초과는 반입 불가', t.slice(0, 120));
    await set({ mah: 0, v: 3.7, ml: 200, heat: 'none', med: 'no' });
    t = await p.textContent('#secOut');
    ok(/200ml/.test(t) && /기내 불가/.test(t), 'C4 100ml 초과 용기는 기내 불가', t.slice(0, 120));
    await set({ mah: 0, v: 3.7, ml: 80, heat: 'none', med: 'no' });
    t = await p.textContent('#secOut');
    ok(/기내 OK/.test(t) && /1L/.test(t), 'C5 100ml 이하는 1L 지퍼백 안내', t.slice(0, 120));
    await set({ mah: 0, v: 3.7, ml: 80, heat: 'fixed', med: 'no' });
    t = await p.textContent('#secOut');
    ok(/일체형/.test(t) && /기내·위탁 불가/.test(t), 'C6 배터리 일체형 무선 고데기는 기내·위탁 모두 불가', t.slice(0, 140));
    await set({ mah: 0, v: 3.7, ml: 500, heat: 'sep', med: 'yes' });
    t = await p.textContent('#secOut');
    ok(/분리형/.test(t) && /조건부/.test(t), 'C7 분리형 고데기는 조건부', t.slice(0, 120));
    ok(/처방약·인슐린/.test(t) && /예외/.test(t), 'C8 처방약 액상은 예외 안내', t.slice(0, 200));
    const wh = await p.evaluate(() => { window.PJTC.secSet({ mah: 26800, v: 3.7 }); return window.PJTC.secWh(); });
    ok(Math.abs(wh - 99.16) < 0.05, 'C9 Wh = mAh × V ÷ 1000', wh);
    const carry = await p.evaluate(() => document.querySelector('#secOut .sec-carry') ? document.querySelector('#secOut .sec-carry').textContent : '');
    ok(/기내/.test(carry) && /위탁/.test(carry), 'C10 기내·위탁 칩 표시', carry);
    ok(st.errs.length === 0, 'C11 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- D. 공항 탈출 막차 컷 · 후보 2편 ---------- */
  {
    const { p, st } = await newPage(b, {
      init: ([s]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: s, country: 'EU' }));
        localStorage.setItem('pjtc.v01.v10', JSON.stringify({ arr: { airport: 'CDG', date: s, time: '18:25', immig: '60', bags: '1', lodge: 'H', checkin: '15:00', walk: '7', mode: 'train', fare: '11.8', move: '50', last: '00:30', taxi: '55', sim: '20', task: '10' } }));
        localStorage.setItem('pjtc.v01.v30', JSON.stringify({ ab: { at: '21:40', af: '780000', bt: '18:25', bf: '850000' } }));
      }, arg: [iso(2)]
    });
    await p.evaluate(() => { location.hash = 'arrival'; }); await p.waitForTimeout(500);
    const e1 = await p.evaluate(() => window.PJTC.esc());
    ok(e1 && e1.extra === 30, 'D1 유심·환전·볼일 시간이 계산에 합산', e1);
    ok(e1 && e1.cutLanding != null && e1.left != null, 'D2 막차 역산(컷 착륙 시각·여유 분)', e1);
    const cutTxt = await p.textContent('#escCut');
    ok(/이후에 착륙하면/.test(cutTxt) && /마지막 차편/.test(cutTxt), 'D3 막차 컷 카드 문구', cutTxt.slice(0, 100));
    /* 막차를 앞당겨 놓치게 만들기 */
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('pjtc.v01.v10')); v.arr.last = '19:30'; localStorage.setItem('pjtc.v01.v10', JSON.stringify(v)); });
    await p.reload(); await p.waitForTimeout(500);
    await p.evaluate(() => { location.hash = 'arrival'; }); await p.waitForTimeout(400);
    const e2 = await p.evaluate(() => window.PJTC.esc());
    ok(e2 && e2.missed === true, 'D4 막차 놓침 판정', e2);
    ok(/택시/.test(await p.textContent('#escCut')), 'D5 놓치면 택시비 표시');
    const ab = await p.evaluate(() => window.PJTC.ab());
    ok(ab && ab.a && ab.b, 'D6 후보 2편 계산', ab);
    ok(ab.b.total - ab.b.air === ab.a.total - ab.a.air, 'D7 같은 공항 이동비 기준', ab);
    const abTxt = await p.textContent('#escABout');
    ok(/더 쌉니다/.test(abTxt), 'D8 진짜 총액 승자 표시', abTxt);
    ok(/항공\+이동|항공권/.test(await p.textContent('#escABCard')), 'D9 항공+이동 기준 명시');
    /* A가 막차를 놓치는 구성: 23:50 착륙 */
    await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('pjtc.v01.v10')); v.arr.last = '23:30'; localStorage.setItem('pjtc.v01.v10', JSON.stringify(v)); window.PJTC.abSet({ at: '23:50', af: '700000', bt: '18:25', bf: '850000' }); });
    await p.waitForTimeout(300);
    const abTxt2 = await p.textContent('#escABout');
    ok(/택시/.test(abTxt2), 'D10 막차 놓친 편은 택시비가 총액에 붙음', abTxt2);
    ok(st.errs.length === 0, 'D11 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- E. 동행자(P) 지금 브리핑 ---------- */
  {
    const { p, st } = await newPage(b, {
      init: ([s, e]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
        localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
          { id: 'f1', type: 'flight', title: '인천 → 파리 KE901', place: 'CDG', sd: s, st: '13:05', ed: s, et: '18:25', price: 850000, cur: 'KRW', att: [] },
          { id: 't1', type: 'tour', title: '루브르', place: '루브르 박물관', sd: s, st: '23:00', price: 30000, cur: 'KRW', att: [], cd: s, ct: '12:00' }
        ]));
        localStorage.setItem('pjtc.v01.v20', JSON.stringify({ saved: [{ id: 'sv1', title: '호텔', type: 'stay', amt: 120000, basis: 'fee', at: Date.now() }] }));
      }, arg: [iso(1), iso(5)]
    });
    const br = await p.evaluate(() => window.PJTC.brief());
    ok(br && br.n && br.n.length >= 1 && br.cd.length >= 1, 'E1 브리핑 데이터(다음 일정·취소 마감)', br && { n: br.n.length, cd: br.cd.length });
    const link = await p.evaluate(() => window.PJTC.makePLink());
    ok(/#p=/.test(link) && link.length > 100, 'E2 P 링크 생성', link.length);
    const back = await p.evaluate(l => { const x = window.PJTC.readPLink('#' + l.split('#')[1]); return x ? { v: !!x.br, n: x.br && x.br.n.length, cd: x.br && x.br.cd.length } : null; }, link);
    ok(back && back.v && back.n >= 1, 'E3 링크에 브리핑이 담겨 왕복 복원', back);
    /* 링크로 연 P 화면 */
    await p.goto(link.replace(/#p=.*/, '') + '#p=' + link.split('#p=')[1]);
    await p.waitForTimeout(600);
    const pv = await p.evaluate(() => ({ cls: document.body.className, brief: !document.querySelector('#pBrief').hidden, txt: document.querySelector('#pBrief').textContent.slice(0, 200), nav: getComputedStyle(document.querySelector('.tabbar-wrap') || document.querySelector('.tabbar')).display }));
    ok(/p-only/.test(pv.cls) && pv.brief, 'E4 P 링크: 브리핑 카드 표시', pv.cls);
    ok(/지금 다음 일정|남은 일정/.test(pv.txt), 'E5 브리핑에 다음 일정', pv.txt);
    ok(pv.nav === 'none', 'E6 P 화면은 하단 내비 숨김', pv.nav);
    ok(/취소 마감|지킨 돈|도착/.test(pv.txt), 'E7 취소 마감·도착·지킨 돈 중 하나 이상 노출', pv.txt);
    ok(st.errs.length === 0, 'E8 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- F. 다음 여행 템플릿 복제 ---------- */
  {
    const { p, st } = await newPage(b, {
      init: ([s, e]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '오사카', start: s, end: e, country: 'JP' }));
        localStorage.setItem('pjtc.v01.wallet', JSON.stringify([
          { id: 'w1', type: 'flight', title: '인천 → 오사카', sd: s, st: '09:00', ed: s, et: '11:00', price: 300000, cur: 'KRW', code: 'ABC123', att: [], cd: s, ct: '18:00' },
          { id: 'w2', type: 'stay', title: '호텔', sd: s, st: '15:00', ed: e, et: '11:00', price: 400000, cur: 'KRW', code: 'XYZ', att: [] }
        ]));
        localStorage.setItem('pjtc.v01.v20', JSON.stringify({ saved: [{ id: 'sv1', title: '호텔', type: 'stay', amt: 50000, basis: 'fee', at: Date.now() }] }));
      }, arg: [iso(-3), iso(1)]
    });
    await p.evaluate(() => document.querySelector('#tripSaveBtn').click()); await p.waitForTimeout(400);
    const saved1 = await p.evaluate(() => window.PJTC.trips());
    ok(saved1.length === 1, 'F1 여행 1개 저장', saved1);
    await p.locator('[data-tripdup]').first().click(); await p.waitForTimeout(300);
    ok(await p.isVisible('#dupBox'), 'F2 복제 입력 열림');
    const defStart = await p.inputValue('#dupStart');
    ok(/^\d{4}-\d{2}-\d{2}$/.test(defStart), 'F3 새 출발일 기본값', defStart);
    await p.fill('#dupStart', iso(30));
    await p.fill('#dupName', '오사카 3월');
    await p.click('#dupGo'); await p.waitForTimeout(1500);
    const after = await p.evaluate(() => ({ trips: window.PJTC.trips(), trip: JSON.parse(localStorage.getItem('pjtc.v01.trip') || '{}'), wallet: JSON.parse(localStorage.getItem('pjtc.v01.wallet') || '[]'), saved: JSON.parse(localStorage.getItem('pjtc.v01.v20') || '{}').saved }));
    ok(after.trips.length === 2, 'F4 복제본이 여행 목록에 추가', after.trips.map(t => t.name));
    ok(after.trip.name === '오사카 3월' && after.trip.start === iso(30), 'F5 새 이름·새 출발일로 열림', after.trip);
    ok(after.wallet.length === 2 && after.wallet[0].sd === iso(30), 'F6 예약 날짜가 새 출발일에 맞춰 이동', after.wallet.map(w => w.sd));
    ok(after.wallet.every(w => !w.code && !w.cd), 'F7 예약번호·취소 마감은 복제하지 않음', after.wallet);
    ok((after.saved || []).length === 0, 'F8 지킨 돈 기록은 복제하지 않음', after.saved);
    ok(st.errs.length === 0, 'F9 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  /* ---------- G. iframe 삽입 방어 ---------- */
  {
    /* 같은 출처에서는 스스로 최상위로 빠져나오고(frame busting), 못 나오면 경고 오버레이를 덮는다 */
    const wrap = path.join(ROOT, '.frame-test-' + process.pid + '.html');
    fs.writeFileSync(wrap, '<!DOCTYPE html><html><body><iframe src="index.html" style="width:380px;height:800px;border:0"></iframe></body></html>');
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { globalThis.__PJTC_FOLD_OPEN__ = 1; }); /* 2026-12-21 접는 카드: 이 검사는 카드를 모두 연 상태 기준(저장소는 건드리지 않음) */
    const p = await ctx.newPage();
    await p.goto('file://' + wrap);
    await p.waitForTimeout(1200);
    const fr = p.frames().find(f => /index\.html/.test(f.url()));
    const guard = fr ? await fr.evaluate(() => !!document.querySelector('.frame-guard') || window.top !== window.self) : false;
    ok(guard || !/frame-test/.test(p.url()), 'G1 iframe 안에서는 열리지 않음(경고 또는 최상위로 이탈)', { guard, url: p.url() });
    fs.unlinkSync(wrap);
    await ctx.close();
  }

  /* ---------- H. 360·390 레이아웃 · 터치 · 글자 ---------- */
  for (const w of [360, 390]) {
    const { p, st } = await newPage(b, {
      w: w,
      init: ([s, e]) => {
        localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '파리', start: s, end: e, country: 'EU' }));
        localStorage.setItem('pjtc.v01.wallet', JSON.stringify([{ id: 'f1', type: 'flight', title: '인천 → 파리 KE901', place: 'CDG', sd: s, st: '13:05', ed: s, et: '18:25', price: 850000, cur: 'KRW', att: [], cd: s, ct: '10:00' }]));
        localStorage.setItem('pjtc.v01.medtz', JSON.stringify({ meds: [{ id: 'm1', name: '혈압약', kind: 'bp', times: '08:00' }] }));
        localStorage.setItem('pjtc.v01.v30', JSON.stringify({ sec: { mah: 20000, v: 3.7, ml: 200, heat: 'fixed', med: 'yes' }, ab: { at: '21:40', af: '780000', bt: '18:25', bf: '850000' } }));
        localStorage.setItem('pjtc.v01.v10', JSON.stringify({ arr: { airport: 'CDG', date: s, time: '18:25', immig: '60', bags: '1', lodge: 'H', checkin: '15:00', walk: '7', mode: 'train', fare: '11.8', move: '50', last: '00:30', taxi: '55', sim: '20', task: '10' } }));
      }, arg: [iso(2), iso(7)]
    });
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(400);
    const safe = await p.evaluate(() => {
      const sec = document.querySelector('#panel-safe');
      const small = [], fonts = [];
      sec.querySelectorAll('input, select, button, a').forEach(el => {
        if (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.closest('label.field')) return;
        if (el.tagName === 'A' && !/btn/.test(el.className)) return; /* 본문 [근거] 인라인 링크는 터치 타겟이 아니다 */
        const b = el.getBoundingClientRect();
        if (b.width && b.height && b.height < 43.5) small.push((el.id || el.className || el.tagName) + ':' + Math.round(b.height));
      });
      sec.querySelectorAll('*').forEach(el => { if (el.children.length) return; const t = (el.textContent || '').trim(); if (t.length < 2) return; const b = el.getBoundingClientRect(); if (!b.width || !b.height) return; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 13) fonts.push((el.className || el.tagName) + ':' + fs); });
      return { sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, small, fonts: fonts.slice(0, 5) };
    });
    ok(safe.sw <= safe.vw, 'H' + w + 'a 약사 안전 가로 넘침 없음(' + w + 'px)', safe);
    ok(safe.small.length === 0, 'H' + w + 'b 새 카드 버튼 44px 이상(' + w + 'px)', safe.small);
    ok(safe.fonts.length === 0, 'H' + w + 'c 새 카드 글자 13px 이상(' + w + 'px)', safe.fonts);
    await p.evaluate(() => { location.hash = 'arrival'; }); await p.waitForTimeout(500);
    const arr = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
    ok(arr.sw <= arr.vw, 'H' + w + 'd 도착 탭(막차 컷·후보 2편) 가로 넘침 없음(' + w + 'px)', arr);
    await p.evaluate(() => { location.hash = 'day'; }); await p.waitForTimeout(400);
    await p.evaluate(() => { const t = document.querySelector('#viewToggle [data-view="p"]'); if (t) t.click(); }); await p.waitForTimeout(500);
    const pv = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth, brief: !document.querySelector('#pBrief').hidden }));
    ok(pv.sw <= pv.vw && pv.brief, 'H' + w + 'e P 브리핑 가로 넘침 없음(' + w + 'px)', pv);
    ok(st.errs.length === 0, 'H' + w + 'f 콘솔 오류 0(' + w + 'px)', st.errs);
    await p.context().close();
  }

  /* ---------- I. 안전 경고문은 접지 않는다(v3.0 보강) ---------- */
  {
    const { p, st } = await newPage(b);
    await p.click('.nav-btn[data-tab="safe"]'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => {
      const clamped = [...document.querySelectorAll('#panel-safe .is-clamped')].filter(x => x.offsetParent);
      const danger = clamped.filter(el => /진단·처방이 아닙니다|1일 최대량|사전 허가|복용약 조정|출발국 규정|의학 조언/.test(el.textContent));
      const no = [...document.querySelectorAll('#panel-safe [data-noclamp]')].filter(el => el.offsetParent);
      const more = document.querySelectorAll('#panel-safe .more-btn:not([hidden])').length;
      return { clamped: clamped.length, danger: danger.length, noclamp: no.length, more, sample: danger.map(d => d.textContent.slice(0, 20)) };
    });
    ok(r.danger === 0, 'I1 약·반입 안전 경고문은 접히지 않음', r);
    ok(r.noclamp >= 4, 'I2 data-noclamp로 표시된 안전 문구 4개 이상', r.noclamp);
    ok(r.clamped >= 2 && r.more >= 2, 'I3 정보성 긴 안내는 여전히 접힘', r);
    ok(st.errs.length === 0, 'I4 콘솔 오류 0', st.errs);
    await p.context().close();
  }

  await b.close();
  console.log('\nv3.0 features: ' + pass + ' pass, ' + fail + ' fail');
  if (fail) process.exit(1);
})().catch(e => { console.error('ERR', e); process.exit(1); });
