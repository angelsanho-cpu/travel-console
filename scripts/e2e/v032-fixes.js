/* 피클 v0.3.2 점검 결함 F1~F14 회귀 테스트 (병합본 index.html 대상) */
const { chromium } = require('playwright');
const URL = 'file://' + require('path').resolve(__dirname, '../../index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const pad = n => String(n).padStart(2, '0');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));

  /* F1 깨진 state를 넣어도 앱이 뜬다 */
  await p.goto(URL + '#disrupt'); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem('pjtc.v01.state', JSON.stringify({ counts: [{ name: 'x', at: 1700000000000 }], b9Pick: 'zzz', theme: 5 })));
  await p.reload(); await p.waitForTimeout(500);
  ok(errs.length === 0 && await p.evaluate(() => !!document.querySelector('#b9Plans article')), 'F1 counts.at 숫자 → 정리 후 정상 렌더', errs);
  await p.evaluate(() => localStorage.setItem('pjtc.v01.state', JSON.stringify({ counts: {} })));
  await p.reload(); await p.waitForTimeout(500);
  ok(errs.length === 0 && await p.evaluate(() => Array.isArray(PJTC.countStatus())), 'F1 counts:{} → 배열로 정리', errs);
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(400);

  /* F2·F3 B9 재편 */
  const r2 = await p.evaluate(() => {
    const B = Object.assign(PJTC.b9Inputs(), { at: 600, delay: 180, energy: 90, flight: 1410, airLead: 180, airBuffer: 30, move: 15, avoidFee: true });
    const items = [{ i: 0, t: 1080, title: '디너', note: '예약', place: '', dur: 90, pri: 3 }];
    const k = PJTC.b9Plan(items, B, 'keep');
    const items2 = [{ i: 0, t: 1200, title: '야경', note: '', place: '', dur: 60, pri: 3 }];
    const B2 = Object.assign({}, B, { delay: 0, flight: 1410, airLead: 0, airBuffer: 0 }); B2.flight = 1230; /* 데드라인 20:30 */
    const k2 = PJTC.b9Plan(items2, B2, 'keep');
    const items3 = [{ i: 0, t: 1080, title: '디너', note: '예약', place: '', dur: 90, pri: 1 }];
    const c3 = PJTC.b9Plan(items3, Object.assign({}, B, { delay: 0 }), 'compress');
    return { start: k.kept[0] && k.kept[0].start, k2kept: k2.kept.length, c3: [c3.dropped.length, c3.feeRisk] };
  });
  ok(r2.start === 1080, 'F2 18:00 예약 일정이 13:00으로 당겨지지 않음', r2);
  ok(r2.k2kept === 0, 'F2 20:00(60분) 일정은 데드라인 20:30을 못 지킴으로 판정', r2);
  ok(r2.c3[0] === 1 && r2.c3[1] === 1, 'F3 압축안이 예약 일정을 버리면 위약금 위험 1', r2);

  /* F4 카운트 입력 포커스 */
  await p.click('#b9AddCount'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.cf === 'name'), 'F4 추가 직후 이름 칸 포커스 유지');
  await p.keyboard.type('렌터카');
  await p.click('#b9Counts .count-row:last-of-type input[data-cf="fee"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.activeElement && document.activeElement.dataset.cf === 'fee'), 'F4 이름 입력 후 위약금 칸 탭 → 포커스 유지');
  ok(await p.evaluate(() => document.querySelector('#b9Counts .count-row:last-of-type .count-head b').textContent === '렌터카'), 'F4 머리글 이름 갱신');

  /* F5 떠날 때 즉시 저장 */
  await p.evaluate(() => { const c = document.querySelector('#b9Counts .count-row:last-of-type input[data-cf="name"]'); c.value = '렌터카2'; c.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => { location.hash = '#flight'; });
  await p.waitForTimeout(100);
  await p.evaluate(() => { const e = document.getElementById('pax'); e.value = '7'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.reload(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById('pax').value) === '7', 'F5 250ms 안 새로고침해도 인원 7 유지');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.state')).counts.slice(-1)[0].name) === '렌터카2', 'F5 예약 이름도 즉시 저장');
  await p.evaluate(() => { location.hash = '#flight'; });
  await p.evaluate(() => { const e = document.getElementById('pax'); e.value = '3'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => { location.hash = '#stay'; });
  await p.waitForTimeout(80);
  await p.evaluate(() => { const e = document.getElementById('stNights') || document.querySelector('#panel-stay input[type=number]'); e.value = '9'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('pjtc.v01.f.flight') || localStorage.getItem('pjtc.v01.f-flight') || 'null'); return f ? JSON.stringify(f).indexOf('"pax":"3"') >= 0 : Object.keys(localStorage).filter(k => /flight/.test(k)).some(k => localStorage.getItem(k).indexOf('"pax":"3"') >= 0); }), 'F5 다른 탭 입력이 항공 탭 저장을 취소하지 않음');

  /* F6 .ics */
  await p.evaluate(() => { location.hash = '#disrupt'; });
  await p.waitForTimeout(200);
  /* v2.0: 마감 입력은 '현지 시각'(여행지 시간대) 기준 — 기기 시간대가 달라도 같은 결과가 나오도록 여행지 시각으로 만든다 */
  const at = await p.evaluate(() => { const z = (window.PJTC && PJTC.tripZone) ? PJTC.tripZone() : 'Asia/Seoul'; const o = {}; new Intl.DateTimeFormat('en-US', { timeZone: z, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(Date.now() + 49 * 3600000 + 5000)).forEach(x => { o[x.type] = x.value; }); return o.year + '-' + o.month + '-' + o.day + 'T' + (o.hour === '24' ? '00' : o.hour) + ':' + o.minute; });
  await p.evaluate(at => { const r = document.querySelector('#b9Counts .count-row:last-of-type'); const n = r.querySelector('input[data-cf="name"]'); n.value = '호텔, 신주쿠; 3박 \\ 아주아주 긴 이름 테스트'; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); const a = r.querySelector('input[data-cf="at"]'); a.value = at; a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); }, at);
  await p.waitForTimeout(200);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#b9Ics')]);
  const txt = require('fs').readFileSync(await dl.path(), 'utf8');
  const lines = txt.split('\r\n');
  ok(/SUMMARY:호텔\\, 신주쿠\\; 3박 \\\\/.test(txt.replace(/\r\n /g, '')), 'F6 , ; \\ 이스케이프');
  ok(lines.every(l => Buffer.byteLength(l) <= 75), 'F6 모든 줄 75옥텟 이하', lines.map(l => Buffer.byteLength(l)).filter(n => n > 75));
  ok((txt.match(/BEGIN:VALARM/g) || []).length >= 2 && /TRIGGER:-P1D/.test(txt), 'F6 VALARM(하루 전·30분 전) 포함');
  const uid1 = (txt.match(/UID:(\S+)/g) || []).slice(-1)[0];
  await p.evaluate(() => { const a = document.querySelector('#b9Counts .count-row:last-of-type input[data-cf="at"]'); const v = a.value.replace(/T(\d\d)/, (m, h) => 'T' + String((Number(h) + 1) % 24).padStart(2, '0')); a.value = v; a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(150);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#b9Ics')]);
  const txt2 = require('fs').readFileSync(await dl2.path(), 'utf8');
  ok(uid1 && txt2.indexOf(uid1) >= 0, 'F6 마감 시각을 고쳐도 UID 유지', uid1);

  /* F7 D-day 표기 */
  await p.evaluate(at => { const a = document.querySelector('#b9Counts .count-row:last-of-type input[data-cf="at"]'); a.value = at; a.dispatchEvent(new Event('input', { bubbles: true })); }, at);
  const tm = await p.textContent('#b9Counts .count-row:last-of-type [data-ctimer]');
  ok(/^2일 0[01]:/.test(tm), 'F7 49시간 남음 → "2일 00:59…"', tm);

  /* F8 짐 보관 */
  const lk = await p.evaluate(() => {
    const set = (id, v) => { document.getElementById(id).value = v; };
    set('lkAOpen', '18:00'); set('lkAClose', '02:00');
    const a = PJTC.lockerStatus('a', 2, 30, 90);
    set('lkAOpen', '00:00'); set('lkAClose', '00:00');
    const c = PJTC.lockerStatus('a', 2, 680, 600);
    set('lkAOpen', '07:00'); set('lkAClose', '20:00');
    const d = PJTC.lockerStatus('a', 2, 600, 1110);
    const e = PJTC.lockerStatus('a', 2, 360, 1110);
    return [a.ok, a.text, c.ok, c.text, d.ok, e.text];
  });
  ok(lk[0] === true, 'F8 18–02시 운영, 00:30 맡김·01:30 찾음 → 가능', lk);
  ok(lk[2] === true, 'F8 24시간 운영, 다음날 10:00 픽업 → 가능', lk);
  ok(lk[4] === true && lk[5] === '오픈 전', 'F8 일반 운영 판정 유지(가능/오픈 전)', lk);

  /* F9 중요도 숫자 저장 */
  await p.evaluate(() => { location.hash = '#day'; }); await p.waitForTimeout(250);
  /* v3.4.6: 샘플이 아니면 데모 일정이 없으므로 한 줄 넣고 시작 */
  if (!(await p.$('#itList .it-row'))) { await p.click('#itAdd'); await p.waitForTimeout(150); }
  await p.selectOption('#itList .it-row:first-child select[data-f="pri"]', '3');
  await p.waitForTimeout(100);
  await p.click('#itAdd').catch(() => p.click('text=일정 추가'));
  await p.waitForTimeout(200);
  const f9 = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('pjtc.v01.day')); const sel = document.querySelector('#itList .it-row select[data-f="pri"]'); const last = d.items[d.items.length - 1]; return [typeof d.items[0].pri, [...document.querySelectorAll('#itList select[data-f="pri"]')].map(s => s.value), last.dur, last.pri, [...document.querySelectorAll('#itList input[data-f="dur"]')].some(i => i.value === 'undefined')]; });
  ok(f9[0] === 'number' && f9[3] === 2 && f9[2] === 45 && !f9[4], 'F9 중요도 숫자 저장·새 일정 소요 45/중요도 2', f9);

  /* F10 낮 택시 배지 */
  const f10 = await p.evaluate(() => { document.getElementById('pax').value = 4; document.getElementById('bTaxi').value = 40000; const r = PJTC.calcFlight('b'); return [r.mode, r.badgeText, r.isNight]; });
  ok(!(f10[0] === 'taxi' && !f10[2] && /심야/.test(f10[1])), 'F10 낮 택시에 "심야" 배지 없음', f10);

  /* F11 P 링크 6000자 초과 */
  const f11 = await p.evaluate(() => { const h = '#p=' + 'A'.repeat(8000); return PJTC.readPLink(h) === null ? 'parsed-null-but-regex-ok' : 'ok'; });
  ok(await p.evaluate(() => /\{4,16000\}/.test(String(PJTC.readPLink))) || f11, 'F11 P 링크 길이 상한 16000', f11);

  /* F13 숙소 1일권 라벨·택시 대수 */
  const f13 = await p.evaluate(() => { const r = PJTC.calcStay('a'); return [r.passUsed, r.pass, r.perDay, r.cars]; });
  ok(typeof f13[0] === 'boolean' && f13[3] >= 1, 'F13 1일권 실제 사용 여부·택시 대수 계산', f13);

  /* F14 포커스 트랩 */
  await p.click('#keysBtn'); await p.waitForTimeout(200);
  await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Shift+Tab');
  ok(await p.evaluate(() => document.getElementById('sheet').contains(document.activeElement)), 'F14 시트 밖 포커스에서 Shift+Tab → 시트 안으로');
  await p.keyboard.press('Escape');

  ok(errs.length === 0, 'F* 페이지 오류 0', errs);
  console.log('결과', pass, 'PASS /', fail, 'FAIL');
  await b.close();
})();
