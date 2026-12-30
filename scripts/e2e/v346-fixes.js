/* v3.4.6 실사용 200점 점검 P0·SEO·의약품안전나라 사진 배관 회귀 테스트 */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
(async () => {
  const b = await chromium.launch();
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  /* 1) 당일 카드: 데모 날짜(2026-12-06)·데모 일정이 기본값으로 남지 않음 */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(URL); await W(600);
    ok(!/id="dayDate"[^>]*value="2026-12-06"/.test(html), 'P0-1 #dayDate 마크업에 2026-12-06 고정값 없음');
    const d0 = await p.evaluate(() => PJTC.dayInfo());
    const today = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    ok(d0.date === today && d0.n === 0 && d0.city === '', 'P0-1 새 사용자: 오늘 날짜·데모 일정 0개·도시 비움', d0);
    /* 여행 전이면 출발일 */
    const start = iso(new Date(Date.now() + 20 * 864e5));
    await p.evaluate(s => { localStorage.clear(); localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '방콕', start: s, end: s, country: 'TH' })); }, start);
    await p.reload(); await W(600);
    const d1 = await p.evaluate(() => PJTC.dayInfo());
    ok(d1.date === start && d1.n === 0, 'P0-1 여행 전: trip.start로 자동 설정', d1);
    /* 옛 버전이 저장한 2026-12-06 + 데모 일정이 남아 있어도 비샘플이면 비움 */
    await p.evaluate(() => { localStorage.removeItem('pjtc.v01.trip'); });
    await p.reload(); await W(600);
    const link = await p.evaluate(() => PJTC.makePLink ? String(PJTC.makePLink()) : '');
    ok(!/%EB%8F%84%EC%BF%84|도쿄|2026-12-06/.test(decodeURIComponent(link.replace(/%(?![0-9A-F]{2})/gi, ''))) || link === '', 'P0-1 동행 P 링크에 남의 12/6 도쿄 일정 없음', link.slice(0, 120));
    ok(errs.length === 0, 'P0-1 페이지 오류 0', errs);
    await ctx.close();
  }

  /* 2) 영문 복약 확인서 목적지 — v3.5.1부터 정본은 반입 판정 나라이고, 여행지는 판정 나라를 따라 동기화된다 */
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(URL); await W(400);
    await p.evaluate(() => { localStorage.setItem('pjtc.v01.trip', JSON.stringify({ name: '방콕', start: '2027-01-15', end: '2027-01-18', country: 'TH' })); });
    await p.reload(); await W(600);
    /* v3.7.7: 기본 범위는 「이번 약만」 — 여행지까지 함께 바꾸려면 「여행 목적지도 함께 변경」을 고른다 */
    await p.evaluate(() => { const sc = document.querySelector('#mkScope button[data-mkscope="trip"]'); if (sc) sc.click(); const s = document.getElementById('mkCountry'); s.value = 'JP'; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('mkName').value = '타이레놀'; document.getElementById('mkAdd').click(); });
    await W(300);
    const letter = await p.evaluate(() => PJTC.letterText());
    const tc = await p.evaluate(() => JSON.parse(localStorage.getItem('pjtc.v01.trip')).country);
    ok(/to Japan/.test(letter) && !/to Thailand/.test(letter) && tc === 'JP', 'P0-2(v3.5.1·v3.7.7) 함께 변경 범위에서 판정 나라 JP → 확인서 Japan + 여행지도 JP로 동기화(이원화 없음)', { l: letter.slice(0, 200), tc });
    /* 결과 이미지 카드 */
    ok(await p.evaluate(() => !document.getElementById('mkShareRow').hidden), 'SEO-3 판정 결과가 있으면 이미지 저장·공유 버튼 보임');
    const png = await p.evaluate(() => PJTC.medCardPng());
    const dim = await p.evaluate(src => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = src; }), png);
    ok(/^data:image\/png/.test(png) && dim[0] === 1080 && dim[1] === 1350, 'SEO-3 판정 카드 PNG 1080×1350', dim);
    const cd = await p.evaluate(() => PJTC.medCardData());
    ok(cd.rows.length === 1 && /타이레놀/.test(cd.rows[0].name), 'SEO-3 카드 데이터에 넣은 약', cd);
    await ctx.close();
  }

  /* 3) 데스크톱 상단 탭이 본문을 덮지 않음(가로 전체 바 + 스크롤 여백) */
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(URL); await W(600);
    const r = await p.evaluate(() => { const n = document.querySelector('.bnav').getBoundingClientRect(); let minL = 1e9, maxR = -1e9; document.querySelectorAll('.card').forEach(c => { const q = c.getBoundingClientRect(); if (q.width) { minL = Math.min(minL, q.left); maxR = Math.max(maxR, q.right); } }); return { l: n.left, r: n.right, minL, maxR, spt: getComputedStyle(document.documentElement).scrollPaddingTop }; });
    ok(r.l <= r.minL && r.r >= r.maxR, 'P0-3 데스크톱 .bnav가 카드 열 전체 폭을 덮음(옆으로 본문이 비치지 않음)', r);
    ok(parseInt(r.spt, 10) >= 110, 'P0-3 데스크톱 scroll-padding-top이 탭+하위탭 높이 이상', r);
    await ctx.close();
  }

  /* 4) OG 이미지 갱신 */
  {
    const buf = fs.readFileSync(path.join(ROOT, 'og-image.png'));
    ok(buf.readUInt32BE(16) === 1200 && buf.readUInt32BE(20) === 630, 'P0-4 og-image.png 1200×630');
    ok(/og:image:alt" content="[^"]*약 반입 판정/.test(html), 'P0-4 og:image:alt가 새 화면(약 반입 판정) 설명');
  }

  /* 5) 캘린더 '가장 가까운 마감' = 실제 가장 빠른 마감 */
  ok(/P\.cancel\.filter\(x => x\.ms > now\)\.sort\(\(a, b\) => a\.ms - b\.ms\)\[0\]/.test(html), 'P0-5 가장 가까운 마감 = 남은 것 중 ms 오름차순 첫째');

  /* SEO 배관 */
  ok(fs.existsSync(path.join(ROOT, 'robots.txt')) && /Sitemap: https:\/\/angelsanho-cpu\.github\.io\/travel-console\/sitemap\.xml/.test(fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8')), 'SEO-1 robots.txt + sitemap 위치');
  {
    const m = html.match(/<script type="application\/ld\+json" id="faqLd">([\s\S]*?)<\/script>/);
    let faq = null; try { faq = JSON.parse(m[1]); } catch (e) { /* noop */ }
    ok(faq && faq['@type'] === 'FAQPage' && faq.mainEntity.length === 8, 'SEO-1 FAQPage JSON-LD 8문항', faq && faq.mainEntity && faq.mainEntity.length);
    const shown = (html.match(/id="faqBox"[\s\S]*?<\/section>/) || [''])[0];
    ok(faq && faq.mainEntity.every(q => shown.indexOf(q.name) >= 0), 'SEO-1 JSON-LD 질문 = 화면 FAQ 문구');
    const ruleN = await (async () => { const ctx = await b.newContext(); const p = await ctx.newPage(); await p.goto(URL); await W(300); const n = await p.evaluate(() => PJTC.medRuleKeys().filter(k => k !== 'KR').length); await ctx.close(); return n; })();
    ok(ruleN === 15 && /여행 국가별 약 반입 기준을 확인하고/.test(html.match(/<meta name="description" content="([^"]+)"/)[1]) && /공식 근거와 확인일을 제공합니다/.test(html.match(/<meta name="description" content="([^"]+)"/)[1]), 'SEO-2 description = 여행 국가별 약 반입 기준 + 공식 근거·확인일(v3.7.7, 규정 목적지 15곳 · 솅겐 1개로)', ruleN);
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    ok(/해외여행 약 반입 확인/.test(title) && /파워J 여행 콘솔/.test(title) && title.length <= 45, 'SEO-2 title 검색어 앞쪽·45자 이내(v3.7.7)', title);
  }

  /* 의약품안전나라 사진 배관 */
  ok(/\/\* MED_IMG:BEGIN \*\/[\s\S]*const MED_IMG = [\s\S]*\/\* MED_IMG:END \*\//.test(html), '사진 MED_IMG 블록(스크립트가 다시 씀)');
  /* v3.6.0: 화살표(↗)는 장식이라 aria-hidden 안에 들어간다 */
  ok(/nedrug\.mfds\.go\.kr <span aria-hidden="true">↗<\/span>/.test(html) && /식품의약품안전처 의약품안전나라/.test(html), '사진 출처 표기 + nedrug.mfds.go.kr 링크');
  ok(fs.existsSync(path.join(ROOT, 'scripts/nedrug_webp.py')), '사진 WebP 변환 스크립트');

  console.log(`\n결과 ${pass} PASS / ${fail} FAIL`);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
