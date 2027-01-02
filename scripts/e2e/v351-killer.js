/* v3.5.1 라이브 킬러 테스트 회귀: 목적지 단일 소스 · 생년월일 · 소아 금기 · pse US/AU · 확인서 일수 · 이미지 카드 근거 · #rx · 군더더기 접기 */
const { chromium } = require('playwright');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
async function fresh(b, hash, init, arg) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  if (init) await ctx.addInitScript(init, arg);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL + (hash || '')); await W(500);
  return { ctx, p, errs };
}
const goSafe = p => p.evaluate(() => { location.hash = '#safe'; });
async function addMeds(p, names) {
  await p.evaluate(n => { location.hash = '#safe'; for (const x of n) { document.getElementById('mkName').value = x; document.getElementById('mkAdd').click(); } }, names);
  await W(250);
}
async function setMk(p, k) { await goSafe(p); await W(150); await p.selectOption('#mkCountry', k); await W(250); }
const letter = p => p.evaluate(() => document.getElementById('ltOut').textContent);

(async () => {
  const b = await chromium.launch();

  /* ① 목적지 단일 소스 */
  {
    const { ctx, p, errs } = await fresh(b);
    await addMeds(p, ['타이레놀']);
    /* v3.7.7: 기본 범위는 「이번 약만」 — 긴급 번호·여행지까지 따라오게 하려면 「여행 목적지도 함께 변경」을 고른다 */
    await goSafe(p); await W(200);
    await p.click('#mkScope button[data-mkscope="trip"]'); await W(200);
    for (const [k, dest, sosN, sos, langN] of [['TH', 'to Thailand', '태국', '1669', '태국어'], ['US', 'to the United States', '미국', '911', '영어'], ['FR', 'to France / the Schengen Area', '유럽', '112', '영어']]) {
      await setMk(p, k);
      const r = await p.evaluate(() => ({ lt: document.getElementById('ltOut').textContent, sosC: document.getElementById('sosCountry').textContent, sos: document.getElementById('sosList').textContent, sym: document.getElementById('symOut').textContent, sync: document.getElementById('mkSync').hidden }));
      ok(r.lt.indexOf(dest) >= 0 && r.lt.indexOf('Japan') < 0, '① ' + k + ' 판정 → 확인서 "' + dest + '"(to Japan 아님)', r.lt.slice(0, 220));
      ok(r.sosC.indexOf(sosN) >= 0 && r.sos.indexOf(sos) >= 0 && r.sosC.indexOf('일본') < 0, '① ' + k + ' 판정 → 긴급 번호 ' + sosN + '·' + sos, r);
      ok(r.sym.indexOf(langN) >= 0 && r.sym.indexOf('일본어') < 0, '① ' + k + ' 판정 → 증상 카드 언어 ' + langN, r.sym);
      ok(r.sync, '① ' + k + ' 동기화 뒤 불일치 배너 없음');
    }
    /* 여행지(홈)를 바꾸면 판정 나라도 따라간다 */
    await p.evaluate(() => { location.hash = '#home'; }); await W(200);
    await p.evaluate(() => { const e = document.getElementById('tripCountry'); e.value = 'VN'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }); await W(300);
    await goSafe(p); await W(250);
    ok(await p.evaluate(() => document.getElementById('mkCountry').value) === 'VN', '① 홈 여행지 VN → 반입 판정 나라 VN');
    ok((await letter(p)).indexOf('to Vietnam') >= 0 || (await letter(p)).indexOf('Viet') >= 0, '① 홈 여행지 변경 → 확인서 목적지 따라감', (await letter(p)).slice(0, 200));
    /* 여행지 목록에 없는 나라(ID)는 배너로 알린다 */
    await setMk(p, 'ID');
    const ban = await p.evaluate(() => ({ h: document.getElementById('mkSync').hidden, t: document.getElementById('mkSync').textContent, lt: document.getElementById('ltOut').textContent }));
    ok(!ban.h && /여행지 목록에 없어/.test(ban.t) && ban.lt.indexOf('to Indonesia') >= 0, '① ID: 여행지 표에 없음 배너 + 확인서는 Indonesia', ban);
    ok(errs.length === 0, '① 페이지 오류 0', errs);
    await ctx.close();
  }
  /* ① 저장돼 있던 불일치(예전 버전 데이터) → 배너 + 맞추기 버튼 */
  {
    const { ctx, p, errs } = await fresh(b, '', () => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '', start: '', end: '', country: 'JP' }));
      localStorage.setItem('pjtc.v01.v20', JSON.stringify({ mk: { country: 'TH', meds: [] } }));
    });
    await goSafe(p); await W(250);
    const r = await p.evaluate(() => ({ h: document.getElementById('mkSync').hidden, t: document.getElementById('mkSync').textContent }));
    ok(!r.h && /일본/.test(r.t) && /태국/.test(r.t), '① 예전 불일치 데이터 → 배너 표시', r);
    await p.click('[data-mksync]'); await W(300);
    const a = await p.evaluate(() => ({ h: document.getElementById('mkSync').hidden, sos: document.getElementById('sosCountry').textContent }));
    ok(a.h && a.sos.indexOf('태국') >= 0, '① "여행지도 맞추기" → 배너 사라짐·긴급 번호 태국', a);
    ok(errs.length === 0, '① 배너 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ② 생년월일 1900~올해 */
  {
    const { ctx, p, errs } = await fresh(b);
    await goSafe(p); await W(200);
    await p.fill('#ltBirth', '1985-03-02'); await p.locator('#ltBirth').blur(); await W(200);
    ok((await letter(p)).indexOf('date of birth: 1985-03-02') >= 0, '② 1985-03-02 → 확인서에 그대로', (await letter(p)).slice(0, 160));
    ok(await p.inputValue('#ltBirth') === '1985-03-02', '② 칸에서 나가도 1985년 값 유지(여행 날짜 가드로 지워지지 않음)');
    await p.fill('#ltBirth', '19420115'); await p.locator('#ltBirth').blur(); await W(150);
    ok((await letter(p)).indexOf('1942-01-15') >= 0, '② 8자리 19420115 → 1942-01-15');
    await p.fill('#ltBirth', '1899-12-31'); await p.locator('#ltBirth').blur(); await W(150);
    ok((await letter(p)).indexOf('[YYYY-MM-DD]') >= 0, '② 1899년 → 안내 문구(범위 밖)');
    const fut = (new Date().getFullYear() + 1) + '-01-01';
    await p.fill('#ltBirth', fut); await p.locator('#ltBirth').blur(); await W(150);
    ok((await letter(p)).indexOf('[YYYY-MM-DD]') >= 0, '② 내년 날짜 → 안내 문구');
    /* 여행 날짜 파서는 그대로(1990 미만 거부) */
    ok(await p.evaluate(() => window.PJTC && true), '② 앱 로드');
    ok(errs.length === 0, '② 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ③ 소아 금기 + pse US/AU + 멀미약·지사제 */
  {
    const { ctx, p, errs } = await fresh(b);
    await setMk(p, 'JP');
    await addMeds(p, ['로프민', '키미테', '메클리진', '보나링에이', '콘택콜드', '베아제']);
    const items = await p.evaluate(() => Array.from(document.querySelectorAll('.mk-item')).map(e => ({ n: e.querySelector('.mk-top b').textContent, t: e.querySelector('.mk-body').textContent, child: (e.querySelector('.mk-child') || {}).textContent || '', badge: e.querySelector('.badge').textContent })));
    const by = n => items.find(i => i.n === n) || {};
    ok(/24개월 미만/.test(by('로프민').child) && /허가사항/.test(by('로프민').child), '③ 로프민 → 👶 24개월 미만 금기 상시 표시', by('로프민'));
    ok(/7세 이하/.test(by('키미테').child), '③ 키미테(스코폴라민) → 7세 이하 금기', by('키미테'));
    ok(/12세 미만/.test(by('메클리진').child), '③ 메클리진 → 12세 미만 금기', by('메클리진'));
    ok(/디멘히드리네이트/.test(by('보나링에이').t) && /소아 주의/.test(by('보나링에이').child), '③ 보나링에이 → 디멘히드리네이트·소아 주의', by('보나링에이'));
    ok(/= 소화효소제/.test(by('베아제').t) && !/= digestive enzymes/.test(by('베아제').t), '③/④ 베아제 = 소화효소제 (영문은 작은 글씨)', by('베아제').t);
    const chips = await p.evaluate(() => Array.from(document.querySelectorAll('#mkQuick [data-mkq]')).map(b => b.dataset.mkq));
    ok(['lop', 'dmh', 'mec', 'sco'].every(k => chips.indexOf(k) >= 0), '③ 성분 칩에 로페라미드·디멘히드리네이트·메클리진·스코폴라민', chips);
    for (const [k, re, lvNot] of [['US', /CBP/, '미확인'], ['AU', /ABF/, '미확인']]) {
      await setMk(p, k);
      const c = await p.evaluate(() => { const e = Array.from(document.querySelectorAll('.mk-item')).find(x => x.querySelector('.mk-top b').textContent === '콘택콜드'); return { t: e.querySelector('.mk-body').textContent, badge: e.querySelector('.badge').textContent, cls: e.className }; });
      ok(re.test(c.t) && c.t.indexOf('확인하지 못했습니다(미확인)') < 0 && c.badge.indexOf(lvNot) < 0, '③ ' + k + ' 콘택콜드(슈도에페드린) → 규정 문장, 미확인 아님', c);
    }
    ok(await p.evaluate(() => /lv-ok/.test(Array.from(document.querySelectorAll('.mk-item')).find(x => x.querySelector('.mk-top b').textContent === '콘택콜드').className)) === false, '③ AU 슈도에페드린은 🟢가 아님(신고 필요)');
    ok(errs.length === 0, '③ 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ④ 확인서 일수 · 이미지 카드 근거 · 빈 상태 예시 */
  {
    const { ctx, p, errs } = await fresh(b);
    await goSafe(p); await W(200);
    const empty = await p.evaluate(() => ({ e: document.getElementById('mkList').textContent, ph: document.getElementById('mkName').placeholder }));
    ok(/타이레놀·판콜·지사제/.test(empty.e) && empty.e.indexOf('콘서타') < 0 && empty.ph.indexOf('콘서타') < 0, '④ 빈 상태·입력 예시에서 콘서타 제거', empty);
    let lt = await letter(p);
    ok(lt.indexOf('__-day') < 0 && lt.indexOf('[N] days') >= 0 && !/_{3,}/.test(lt), '④ 일수 없음 → 빈칸 밑줄 대신 안내 문구 "[N] days"', lt.slice(0, 200));
    const warn = await p.evaluate(() => ({ h: document.getElementById('ltWarn').hidden, t: document.getElementById('ltWarn').textContent, dh: document.getElementById('ltDaysWrap').hidden }));
    ok(!warn.h && /여행 일수/.test(warn.t) && !warn.dh, '④ 빈 칸 안내(여행 일수) + 일수 입력칸 표시', warn);
    await p.fill('#ltDays', '5'); await W(150);
    ok((await letter(p)).indexOf('during a 5-day trip') >= 0, '④ 일수 5 입력 → 5-day trip');
    await addMeds(p, ['타이레놀', '로프민', '콘택콜드']);
    const D = await p.evaluate(() => window.__tcImgCard.data());
    const ty = D.rows.find(r => r.name === '타이레놀');
    ok(ty && ty.why.every(w => w.indexOf('수량 기준') < 0) && ty.why[0].indexOf('아세트아미노펜') === 0, '④ 이미지 카드: 🟢 약에 수량 문장 반복 없음, 성분별 1줄', ty);
    ok(D.qty && D.qty.length > 5, '④ 이미지 카드: 수량 기준은 카드 아래 한 번', D.qty);
    ok(D.rows.find(r => r.name === '로프민').why.some(w => /소아 금기: 24개월 미만/.test(w)), '④ 이미지 카드: 로프민 소아 금기 줄');
    const blob = await p.evaluate(async () => { const bl = await window.__tcImgCard.make(); return bl ? bl.size : 0; });
    ok(blob > 50000, '④ 이미지 카드 생성', blob);
    /* ⑤ 사진 안내 접힘 */
    const ph = await p.evaluate(() => ({ n: document.querySelectorAll('.mk-myph-more').length, vis: Array.from(document.querySelectorAll('.mk-myph small')).some(s => s.checkVisibility()) }));
    ok(ph.n === 3 && !ph.vis, '⑤ 📷 내 약 사진 안내는 약마다 접힘 메뉴 안', ph);
    await p.click('.mk-myph-more summary'); await W(100);
    ok(await p.evaluate(() => document.querySelector('.mk-myph-more').open && !!document.querySelector('.mk-myph-more [data-mkphoto]').offsetParent), '⑤ 펼치면 사진 버튼');
    const fold = await p.evaluate(() => ({ open: document.getElementById('safeFold').open, alg: document.getElementById('algCard').checkVisibility(), mk: !!document.getElementById('mkCard').offsetParent }));
    ok(!fold.open && !fold.alg && fold.mk, '⑤ 알레르기·성분명 카드는 접힘(반입 판정 흐름과 분리)', fold);
    ok(errs.length === 0, '④ 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ④ 약국 QR 바로 진입 #rx */
  {
    const { ctx, p, errs } = await fresh(b, '#rx=TH');
    await W(300);
    const r = await p.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), bar: !document.getElementById('rxBar').hidden, mk: !!document.getElementById('mkCard').offsetParent, sym: !!document.getElementById('symCard').offsetParent, kit: !!document.getElementById('kitCard').offsetParent, lt: !!document.getElementById('letterCard').offsetParent, c: document.getElementById('mkCountry').value, f: document.activeElement && document.activeElement.id, safe: !document.getElementById('panel-safe').hidden }));
    ok(r.rx && r.bar && r.mk && r.lt && !r.sym && !r.kit && r.safe, '④ #rx → 반입 판정·확인서만 보이는 바로 진입 모드', r);
    ok(r.c === 'TH', '④ #rx=TH → 판정 나라 태국', r.c);
    ok(r.f === 'mkName', '④ #rx → 약 이름 칸에 바로 커서', r.f);
    await p.click('#rxExit'); await W(250);
    const x = await p.evaluate(() => ({ rx: document.body.classList.contains('rx-mode'), sym: !!document.getElementById('symCard').offsetParent, h: location.hash }));
    ok(!x.rx && x.sym && x.h === '#safe', '④ 전체 기능 보기 → 일반 화면', x);
    await p.evaluate(() => { location.hash = '#safe/import'; }); await W(300);
    ok(await p.evaluate(() => document.body.classList.contains('rx-mode')), '④ #safe/import 도 같은 모드');
    await p.evaluate(() => { location.hash = '#home'; }); await W(200);
    ok(await p.evaluate(() => !document.body.classList.contains('rx-mode')), '④ 다른 탭으로 가면 모드 해제');
    ok(errs.length === 0, '④ #rx 페이지 오류 0', errs);
    await ctx.close();
  }
  /* ⑤ 공항 샤워실(예시 데이터)은 접힘 */
  {
    const { ctx, p, errs } = await fresh(b, '#layover');
    await W(200);
    const s = await p.evaluate(() => ({ open: document.getElementById('showerFold').open, vis: document.getElementById('showerCards').checkVisibility(), sum: document.querySelector('#showerFold summary').textContent }));
    ok(!s.open && !s.vis && /확인 필요/.test(s.sum), '⑤ 공항 샤워실 스펙(예시 데이터)은 접힘', s);
    ok(errs.length === 0, '⑤ 페이지 오류 0', errs);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
