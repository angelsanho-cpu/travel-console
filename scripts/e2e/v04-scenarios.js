const { chromium } = require('playwright');
const path = require('path');
const OUT = require('path').join(require('os').tmpdir(), 'pjtc-shots/'); require('fs').mkdirSync(OUT, { recursive: true });
require('fs').mkdirSync(OUT, { recursive: true });
const URL = 'file://' + require('path').resolve(__dirname, '../../index.html');
const results = [];
const ok = (name, cond, info) => { results.push((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' :: ' + info : '')); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  const ext = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  /* v3.5.8: 후기 벽(#review-wall)이 Supabase 공개 뷰를 한 번 조회한다(설계된 외부 요청).
     그 밖의 외부 요청 0을 본다 — 가짜 후기·가짜 이용자 수를 만들지 않는지 함께 확인한다 */
  page.on('request', r => { const u = r.url(); if (!u.startsWith('file:') && !u.startsWith('data:') && !u.startsWith('blob:') && u.indexOf('dvguhjohruxjlynysams.supabase.co') < 0) ext.push(u); });
  await page.goto(URL);
  await page.waitForTimeout(400);
  ok('default tab home', await page.isVisible('#panel-home'));
  await page.screenshot({ path: OUT + 'm-home-empty.png', fullPage: true });

  // trip settings
  await page.click('#tripSet summary');
  await page.fill('#tripName', '겨울 도쿄·오사카');
  await page.fill('#tripStart', '2026-12-20'); await page.press('#tripStart', 'Tab');
  await page.fill('#tripEnd', '2026-12-25'); await page.press('#tripEnd', 'Tab');
  await page.selectOption('#tripCountry', 'JP');
  await page.waitForTimeout(150);
  ok('trip hero dday', /D-\d+/.test(await page.textContent('#tripHero')), await page.textContent('#tripHero'));

  // parser unit tests
  const parsed = await page.evaluate(() => {
    const t1 = `[아고다] 예약이 확정되었습니다\n예약 번호: 1234567890\n호텔: 신주쿠 그랜드 호텔\n체크인: 2026년 12월 20일 (일) 15:00\n체크아웃: 2026년 12월 23일 (수) 11:00\n무료 취소: 2026년 12월 18일 23:59까지\n총 결제 금액 ₩389,000\n주소: 東京都新宿区西新宿 1-2-3`;
    const t2 = `Booking.com\nConfirmation number: 4829.193.551\nCheck-in Wed, 23 Dec 2026 from 15:00\nCheck-out Fri, 25 Dec 2026 until 10:00\nTotal price JPY 42,000\nFree cancellation until 21 Dec 2026 23:59`;
    const t3 = `[고속버스 모바일] 승차권 예매 완료\n예매번호 : 20261219-0042\n서울경부 → 부산\n출발 2026.12.19 07:30\n결제금액 34,200원`;
    return [window.PJTC.parseVoucherText(t1), window.PJTC.parseVoucherText(t2), window.PJTC.parseVoucherText(t3)];
  });
  const [p1, p2, p3] = parsed;
  ok('parse agoda type/provider', p1.type === 'stay' && p1.provider === '아고다' && p1.title === '신주쿠 그랜드 호텔', JSON.stringify(p1));
  ok('parse agoda code/dates', p1.code === '1234567890' && p1.sd === '2026-12-20' && p1.ed === '2026-12-23' && p1.st === '15:00' && p1.et === '11:00', JSON.stringify(p1));
  ok('parse agoda cancel/price', p1.cd === '2026-12-18' && p1.price === 389000 && p1.cur === 'KRW', JSON.stringify(p1));
  ok('parse booking', p2.provider === '부킹닷컴' && p2.code === '4829.193.551' && p2.sd === '2026-12-23' && p2.ed === '2026-12-25' && p2.cur === 'JPY' && p2.price === 42000 && p2.cd === '2026-12-21', JSON.stringify(p2));
  ok('parse bus', p3.type === 'bus' && p3.sd === '2026-12-19' && p3.st === '07:30' && p3.price === 34200 && /20261219/.test(p3.code || ''), JSON.stringify(p3));
  ok('evalExpr', (await page.evaluate(() => [window.PJTC.evalExpr('1,200*3+500'), window.PJTC.evalExpr('(980+450)/2'), window.PJTC.evalExpr('2+'), window.PJTC.evalExpr('alert(1)')])).join(',') === '4100,715,2,', '');

  // wallet: add via paste
  await page.click('.nav-btn[data-tab="wallet"]');
  await page.click('#wAddBtn');
  await page.fill('#wPaste', `[아고다] 예약이 확정되었습니다\n예약 번호: 1234567890\n호텔: 신주쿠 그랜드 호텔\n체크인: 2026년 12월 20일 (일) 15:00\n체크아웃: 2026년 12월 23일 (수) 11:00\n무료 취소: 2026년 12월 18일 23:59까지\n총 결제 금액 ₩389,000\n주소: 東京都新宿区西新宿 1-2-3`);
  await page.click('#wParseBtn');
  ok('parse msg', /예약번호/.test(await page.textContent('#wParseMsg')), await page.textContent('#wParseMsg'));
  // attach an image
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.setInputFiles('#wFile', { name: 'qr.png', mimeType: 'image/png', buffer: png });
  await page.waitForTimeout(300);
  ok('attach thumb', (await page.$$('#wAttachList .att')).length === 1);
  await page.screenshot({ path: OUT + 'm-wallet-form.png', fullPage: true });
  await page.click('#wSaveBtn');
  await page.waitForTimeout(200);
  // second: bus with xss title
  await page.click('#wAddBtn');
  await page.click('#wTypeChips button[data-t="bus"]');
  await page.fill('#wTitle', '<img src=x onerror=alert(1)>서울→부산');
  await page.fill('#wCode', 'BUS0042');
  await page.fill('#wStartD', '2026-12-19'); await page.fill('#wStartT', '07:30');
  await page.fill('#wPrice', '34,200'); await page.selectOption('#wCur', 'KRW');
  await page.click('#wSaveBtn');
  // third: overnight-free gap — hotel 23~24 only via booking
  await page.click('#wAddBtn');
  await page.fill('#wPaste', `Booking.com\nConfirmation number: 4829193551\nCheck-in Wed, 23 Dec 2026 from 15:00\nCheck-out Thu, 24 Dec 2026 until 10:00\nTotal price JPY 21,000\nFree cancellation until 21 Dec 2026 23:59`);
  await page.click('#wParseBtn');
  await page.fill('#wTitle', '오사카 난바 호텔');
  await page.click('#wSaveBtn');
  await page.waitForTimeout(200);
  const cards = await page.$$('#wList .vc');
  ok('wallet 3 cards', cards.length === 3, String(cards.length));
  ok('xss escaped', (await page.$$('#wList img[src="x"]')).length === 0 && /onerror/.test(await page.textContent('#wList')));
  const gapTxt = await page.textContent('#wList');
  ok('gap detection', /숙소 없는 밤 1일/.test(gapTxt), gapTxt.slice(0, 160));
  const A = await page.evaluate(() => window.PJTC.analyzeWallet());
  ok('analyze gaps', JSON.stringify(A.gaps) === '["2026-12-24"]', JSON.stringify(A.gaps));
  await page.screenshot({ path: OUT + 'm-wallet.png', fullPage: true });
  // showcase
  await page.click('#wList .vc >> nth=1 >> button[data-vact="show"]');
  await page.waitForTimeout(200);
  ok('showcase visible', await page.isVisible('#showcase'));
  await page.screenshot({ path: OUT + 'm-showcase.png' });
  await page.click('#scClose');
  // ics
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#wIcsBtn')]);
  const icsPath = OUT + 'trip.ics';
  await dl.saveAs(icsPath);
  const ics = require('fs').readFileSync(icsPath, 'utf8');
  /* v1.0 F12: 시간대를 반영해 .ics를 UTC로 내보낸다 (도쿄 15:00 = 06:00Z) */
  /* v3.2: 지갑 캘린더 버튼은 ‘캘린더 한 번에’ 파일을 쓴다 → 예약·마감 일정만 센다(약사 챙김 care-·kit-·med- 제외) */
  ok('ics events', (ics.match(/UID:(?!care-|kit-|med-)[^\r\n]+/g) || []).length === 5 && /DTSTART:20261220T060000Z/.test(ics), (ics.match(/UID:(?!care-|kit-|med-)[^\r\n]+/g) || []).length + '');

  // fx
  await page.click('.nav-btn[data-tab=\"fx\"]');
  await page.fill('#fxAmt', '1000*3');
  await page.waitForTimeout(100);
  const krw = await page.textContent('#fxResults .fxr.krw .vv');
  ok('fx JPY 3000 -> 27,900', krw === '₩27,900', krw);
  await page.click('#fxRatesBox summary');
  await page.fill('#fxr-JPY', '900');
  await page.waitForTimeout(100);
  ok('fx rate edit', (await page.textContent('#fxResults .fxr.krw .vv')) === '₩27,000', await page.textContent('#fxResults .fxr.krw .vv'));
  ok('fx date stamped', /입력일/.test(await page.textContent('#fxRateDate')) && /내가 넣은 값/.test(await page.textContent('#fxRateDate')));
  await page.screenshot({ path: OUT + 'm-fx.png', fullPage: true });

  // talk
  await page.click('.nav-more'); await page.click('[data-am-go=\"talk\"]');
  ok('talk ja default', /ありがとう|こんにちは/.test(await page.textContent('#phraseList')));
  await page.click('#talkCats [data-cat="med"]'); await page.waitForTimeout(100);
  ok('talk med', /薬局/.test(await page.textContent('#phraseList')));
  /* v2.0: 알레르기 카드는 💊 약사 안전 탭으로 이동 */
  await page.click('.nav-btn[data-tab="safe"]'); await page.waitForTimeout(150);
  /* v3.5.1: 식당·약국 카드는 접힘 메뉴 안 */
  await page.click('#safeFold > summary'); await page.waitForTimeout(150);
  await page.check('#algChips input[data-alg="peanut"]');
  await page.check('#algChips input[data-alg="crust"]');
  await page.waitForTimeout(100);
  ok('allergy text', /ピーナッツ（落花生）・えび・かに/.test(await page.textContent('#algOut')), await page.textContent('#algOut'));
  await page.click('.nav-more'); await page.click('[data-am-go=\"talk\"]'); await page.waitForTimeout(150);
  await page.fill('#trText', '이 근처에 맛집 있어요?');
  ok('papago link', /papago\.naver\.com\/\?sk=ko&tk=ja&st=/.test(await page.getAttribute('#trPapago', 'href')));
  await page.click('#talkLang [data-lang="th"]'); await page.waitForTimeout(100);
  await page.click('#talkCats [data-cat="basic"]'); await page.waitForTimeout(100);
  ok('talk th', /ขอบคุณ/.test(await page.textContent('#phraseList')));
  await page.click('#phraseList .ph >> nth=1 >> button[data-pact="fav"]');
  await page.screenshot({ path: OUT + 'm-talk.png', fullPage: true });
  await page.click('#phraseList .ph >> nth=0 >> button[data-pact="show"]');
  await page.screenshot({ path: OUT + 'm-talk-show.png' });
  await page.click('#scClose');

  // tools & subnav
  await page.click('.nav-more'); await page.click('[data-am-go=\"tools\"]'); /* v2.0: 도구 모음은 헤더 🧰 */
  await page.screenshot({ path: OUT + 'm-tools.png', fullPage: true });
  await page.click('.tool-card[data-go="flight"]');
  ok('flight visible + subnav', await page.isVisible('#panel-flight') && await page.isVisible('#subnav'));
  ok('flight verdict computed', !/불러오는 중/.test(await page.textContent('#flightVerdict')));
  await page.screenshot({ path: OUT + 'm-flight.png' });
  await page.click('#subnav [data-go="day"]');
  ok('day visible', await page.isVisible('#panel-day'));

  // overflow check across panels
  for (const tab of ['home', 'wallet', 'fx', 'talk', 'tools', 'flight', 'layover', 'sun', 'stay', 'day', 'disrupt']) {
    await page.evaluate(t => { location.hash = t; }, tab);
    await page.waitForTimeout(150);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    ok('no overflow ' + tab, w <= 390, String(w));
  }
  // home with data
  await page.evaluate(() => { location.hash = 'home'; });
  await page.waitForTimeout(200);
  ok('home next voucher', /서울→부산|신주쿠/.test(await page.textContent('#homeNext')), (await page.textContent('#homeNext')).slice(0, 80));
  ok('home alerts gap', /숙소 없는 밤/.test(await page.textContent('#homeAlerts')));
  await page.screenshot({ path: OUT + 'm-home.png', fullPage: true });

  // persistence
  await page.reload();
  await page.waitForTimeout(400);
  ok('persist wallet', (await page.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.wallet')).length)) === 3);
  await page.evaluate(() => { location.hash = 'wallet'; });
  await page.waitForTimeout(400);
  ok('thumb from idb', (await page.$$('#wList img[data-thumb][src^="data:"]')).length >= 1);

  // backup download
  await page.evaluate(() => { location.hash = 'home'; });
  await page.click('#tripSet summary').catch(() => {});
  const [bk] = await Promise.all([page.waitForEvent('download'), page.click('#backupBtn')]);
  await bk.saveAs(OUT + 'backup.json');
  const bj = JSON.parse(require('fs').readFileSync(OUT + 'backup.json', 'utf8'));
  ok('backup content', bj.app === 'pjtc' && bj.ls.wallet && Object.keys(bj.files).length === 1);

  // dark desktop
  const d = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
  const dp = await d.newPage();
  dp.on('pageerror', e => errors.push('desk pageerror: ' + e.message));
  await dp.goto(URL + '#home');
  await dp.waitForTimeout(400);
  await dp.screenshot({ path: OUT + 'd-home-dark.png', fullPage: true });
  await dp.goto(URL + '#fx');
  await dp.waitForTimeout(300);
  await dp.screenshot({ path: OUT + 'd-fx-dark.png', fullPage: true });

  // p-only link still works
  const plink = await page.evaluate(() => window.PJTC.makePLink());
  const pp = await ctx.newPage();
  await pp.goto(plink);
  await pp.waitForTimeout(300);
  ok('p-only hides nav', !(await pp.isVisible('#bnav')) && await pp.isVisible('#pView'));

  ok('no errors', errors.length === 0, errors.join(' | '));
  ok('no external requests', ext.length === 0, ext.join(','));
  console.log(results.join('\n'));
  await browser.close();
})();
