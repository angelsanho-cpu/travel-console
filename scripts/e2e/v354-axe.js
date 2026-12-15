/* v3.5.4 접근성 자동 검사 (axe-core 4.10, WCAG 2.1 A·AA)
   AXE_PATH=.../axe-core/axe.min.js 로 지정(없으면 require.resolve)
   주요 화면 × 라이트·다크, critical·serious만 집계 + 터치 영역(44px 미만 / 24px 미만) 따로 셈 */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const AXE = fs.readFileSync(process.env.AXE_PATH || require.resolve('axe-core/axe.min.js'), 'utf8');
const URL0 = process.env.TC_URL || 'file://' + path.resolve(__dirname, '../../index.html');
const SCREENS = [
  ['홈 첫 방문', async p => { await p.evaluate(() => { location.hash = '#home'; }); }],
  ['홈 웰컴 펼침', async p => { await p.evaluate(() => { location.hash = '#home'; }); await p.click('#v352Wel > summary'); }],
  ['약사 안전(약 2개·확인서)', async p => { await p.evaluate(() => { location.hash = '#safe'; }); for (const n of ['타이레놀', '지사제']) { await p.fill('#mkName', n); await p.click('#mkAdd'); await p.waitForTimeout(120); } }],
  ['약국 모드 #rx', async p => { await p.evaluate(() => { location.hash = '#rx'; }); }],
  ['번역', async p => { await p.evaluate(() => { location.hash = '#talk'; }); }],
  ['지갑', async p => { await p.evaluate(() => { location.hash = '#wallet'; }); }],
  ['환율', async p => { await p.evaluate(() => { location.hash = '#fx'; }); }],
  ['도구', async p => { await p.evaluate(() => { location.hash = '#tools'; }); }],
  ['항공', async p => { await p.evaluate(() => { location.hash = '#flight'; }); }],
  ['돌발 재편', async p => { await p.evaluate(() => { location.hash = '#disrupt'; }); }],
  /* v3.5.8 한 줄 후기 */
  ['후기 벽(빈 상태)', async p => { await p.evaluate(() => { location.hash = '#safe'; }); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById('review-wall').scrollIntoView({ block: 'center' })); }],
  ['후기 모달', async p => { await p.evaluate(() => { location.hash = '#safe'; }); await p.waitForTimeout(200); await p.click('#rvWallWrite'); await p.waitForTimeout(250); }],
  ['판정 뒤 후기 요청', async p => { await p.evaluate(() => { location.hash = '#safe'; }); await p.fill('#mkName', '타이레놀'); await p.click('#mkAdd'); await p.waitForTimeout(300); }]
];
(async () => {
  const b = await chromium.launch();
  const rows = [], agg = {};
  let serious = 0;
  for (const theme of ['light', 'dark']) {
    for (const [name, go] of SCREENS) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, bypassCSP: true, colorScheme: theme, reducedMotion: 'reduce' }); /* 패널 등장 애니메이션(opacity) 중 대비 오탐 방지 */
      await ctx.addInitScript(t => { try { if (!sessionStorage.getItem('axeInit')) { sessionStorage.setItem('axeInit', '1'); localStorage.setItem('pjtc.v01.state', JSON.stringify({ theme: t })); } } catch (e) { } }, theme);
      const p = await ctx.newPage();
      await p.goto(URL0); await p.waitForTimeout(500);
      await go(p); await p.waitForTimeout(400);
      await p.addScriptTag({ content: AXE });
      const r = await p.evaluate(async () => {
        const res = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
        const v = res.violations.filter(x => x.impact === 'critical' || x.impact === 'serious').map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, help: x.help, ex: x.nodes.slice(0, 2).map(nd => nd.target.join(' ') + (nd.any[0] && nd.any[0].data && nd.any[0].data.contrastRatio ? ' ' + nd.any[0].data.contrastRatio + ':1 (' + nd.any[0].data.fontSize + ')' : '')) }));
        const vis = el => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && el.checkVisibility && el.checkVisibility(); };
        const t = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary, [role=button]')].filter(vis).map(el => { const r = el.getBoundingClientRect(); return Math.min(r.width, r.height); });
        return { theme: document.documentElement.dataset.theme, v, t44: t.filter(x => x < 44).length, t24: t.filter(x => x < 24).length, tAll: t.length };
      });
      r.v.forEach(x => { serious++; const k = x.impact + ' ' + x.id; agg[k] = agg[k] || { n: 0, screens: [] }; agg[k].n += x.n; agg[k].screens.push(theme + '·' + name); });
      rows.push({ name, theme: r.theme, v: r.v, t44: r.t44, t24: r.t24, tAll: r.tAll });
      console.log(`${r.v.length ? 'SER ' : 'OK  '} [${r.theme}] ${name} · serious/critical ${r.v.length} · 터치 <44px ${r.t44}/${r.tAll} · <24px ${r.t24}` + (r.v.length ? ' · ' + r.v.map(x => `${x.impact}:${x.id}×${x.n} ${x.ex.join(' | ')}`).join(' ; ') : ''));
      await ctx.close();
    }
  }
  await b.close();
  console.log('\n요약: ' + rows.length + '화면 · serious/critical 규칙 위반 ' + serious + '건');
  Object.entries(agg).forEach(([k, v]) => console.log(' - ' + k + ' 노드 ' + v.n + ' · ' + v.screens.join(', ')));
  if (process.env.AXE_JSON) fs.writeFileSync(process.env.AXE_JSON, JSON.stringify(rows, null, 1));
})();
