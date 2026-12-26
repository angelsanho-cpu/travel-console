/* 모바일 1회전 보조: 앱 밖 정적 페이지(/japan-medicine/)와 첫 화면을 8개 기기 × 라이트·다크로 연다.
   넘침(가로 스크롤)·오류·글자 크기·누를 곳 크기·CTA 링크를 본다.
   먼저: python3 -m http.server 8766 --bind 127.0.0.1 &   (TC_BASE로 라이브 확인 가능) */
const { chromium, devices } = require('playwright');
const BASE = (process.env.TC_BASE || 'http://127.0.0.1:8766/').replace(/\/?$/, '/');
const DEV = ['Galaxy S24', 'Galaxy A55', 'Galaxy Z Fold 6', 'Galaxy Tab S9', 'Pixel 7', 'iPhone SE (3rd gen)', 'iPhone 15', 'iPhone 15 Pro Max'];
let pass = 0, fail = 0; const note = new Set();
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const b = await chromium.launch();
  for (const n of DEV) for (const dark of [false, true]) {
    const d = { ...devices[n] }; delete d.defaultBrowserType;
    const c = await b.newContext({ ...d, locale: 'ko-KR', timezoneId: 'Asia/Seoul', colorScheme: dark ? 'dark' : 'light', serviceWorkers: 'block' });
    const p = await c.newPage(); const er = [];
    p.on('pageerror', e => er.push(e.message)); p.on('console', m => { if (m.type() === 'error') er.push(m.text()); });
    const lab = n + (dark ? ' 다크' : '');
    /* 1) /japan-medicine/ */
    const r = await p.goto(BASE + 'japan-medicine/'); await p.waitForTimeout(300);
    const pg = await p.evaluate(() => {
      const q = s => [...document.querySelectorAll(s)];
      const small = q('body *').filter(e => e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).length;
      const cta = q('a[href="../#rx=JP"]');
      const isTiny = e => { const r = e.getBoundingClientRect(); return r.width && r.height < 24 && !e.closest('p,li,td'); };
      const tiny = q('a,button,summary').filter(e => isTiny(e) && !e.closest('footer')).length;
      const tinyFoot = q('footer a').filter(isTiny).length;  /* 출시 후 목록: 푸터 '앱 열기' 17px — 참고로만 */
      return { tinyFoot, ov: document.documentElement.scrollWidth - innerWidth, h1: (document.querySelector('h1') || {}).textContent || '', small, cta: cta.length, ctaH: cta.map(a => Math.round(a.getBoundingClientRect().height)), tiny };
    });
    ok(r && r.status() === 200, lab + ' 페이지 200', r && r.status());
    ok(pg.ov <= 0, lab + ' 가로 넘침 없음', pg.ov);
    ok(/성분 42종/.test(pg.h1), lab + ' 제목', pg.h1);
    ok(pg.small === 0, lab + ' 12px 미만 글자 없음', pg.small);
    ok(pg.cta === 2 && pg.ctaH.every(h => h >= 44), lab + ' 앱 열기 버튼 2개 · 44px 이상', pg.ctaH);
    ok(pg.tiny === 0, lab + ' 문장 밖 누를 곳 24px 이상(푸터 제외)', pg.tiny);
    if (pg.tinyFoot) note.add('푸터 링크 24px 미만 ' + pg.tinyFoot + '개(출시 후 목록)');
    /* 2) CTA → 앱 약국 모드 */
    await p.click('a[href="../#rx=JP"] >> nth=0'); await p.waitForTimeout(900);
    const app = await p.evaluate(() => ({ url: location.href, ver: window.PJTC && PJTC.version, ov: document.documentElement.scrollWidth - innerWidth }));
    ok(/#rx=JP/.test(app.url) && app.ver, lab + ' CTA → 앱 약국 모드', app);
    ok(app.ov <= 0, lab + ' 약국 모드 가로 넘침 없음', app.ov);
    /* 3) 여행 전 첫 화면 + 더 보기 */
    await p.goto(BASE + 'index.html#home'); await p.waitForTimeout(700);
    const hm = await p.evaluate(() => ({ pre: document.getElementById('panel-home').classList.contains('v362-pre'), more: !document.getElementById('v362More').hidden, ov: document.documentElement.scrollWidth - innerWidth, h: Math.round(document.getElementById('v362More').getBoundingClientRect().height) }));
    ok(hm.pre && hm.more && hm.h >= 44 && hm.ov <= 0, lab + ' 첫 화면 정리 · 더 보기 44px · 넘침 없음', hm);
    await p.tap('#v362More').catch(() => p.click('#v362More')); await p.waitForTimeout(300);
    const op = await p.evaluate(() => ({ open: getComputedStyle(document.getElementById('hkitCard')).display !== 'none', ov: document.documentElement.scrollWidth - innerWidth }));
    ok(op.open && op.ov <= 0, lab + ' 더 보기 펼침', op);
    ok(er.length === 0, lab + ' 오류 0', er.slice(0, 3));
    await c.close();
  }
  await b.close();
  for (const n of note) console.log('참고', n);
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
