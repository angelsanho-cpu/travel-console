/* 바우처 파서 필드 정확도 측정: node scripts/e2e/parser-accuracy.js [--verbose] */
const { chromium } = require('playwright');
const path = require('path');
const corpus = require(process.argv.includes('--holdout') ? './voucher-holdout.js' : './voucher-corpus.js');
const FIELDS = ['type', 'provider', 'code', 'sd', 'st', 'ed', 'et', 'cd', 'ct', 'price', 'cur', 'title'];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.resolve(__dirname, '../../index.html'));
  await p.waitForTimeout(300);
  const tot = {}, hit = {};
  FIELDS.forEach(f => { tot[f] = 0; hit[f] = 0; });
  let allOk = 0;
  const verbose = process.argv.includes('--verbose');
  for (const c of corpus) {
    const r = await p.evaluate(t => PJTC.parseVoucherText(t), c.text);
    const miss = [];
    for (const f of FIELDS) {
      if (!(f in c.expect)) continue;
      tot[f]++;
      const e = c.expect[f], g = r[f];
      const good = f === 'title' ? (typeof g === 'string' && g.indexOf(e) >= 0) : f === 'price' ? Math.abs(Number(g) - e) < 0.01 : g === e;
      if (good) hit[f]++; else miss.push(f + ' 기대=' + e + ' 결과=' + (g === undefined ? '∅' : g));
    }
    if (!miss.length) allOk++;
    if (verbose || miss.length) console.log((miss.length ? '✗ ' : '✓ ') + c.id + (miss.length ? '  ' + miss.join(' | ') : ''));
  }
  let T = 0, H = 0;
  console.log('\n필드        정확도');
  for (const f of FIELDS) { if (!tot[f]) continue; T += tot[f]; H += hit[f]; console.log(f.padEnd(10), (hit[f] + '/' + tot[f]).padStart(6), (100 * hit[f] / tot[f]).toFixed(0).padStart(4) + '%'); }
  console.log('전체'.padEnd(9), (H + '/' + T).padStart(7), (100 * H / T).toFixed(1).padStart(5) + '%');
  console.log('모든 필드 정답 표본', allOk + '/' + corpus.length);
  await b.close();
})();
