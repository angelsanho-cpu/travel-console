/* v3.6.2 검색 유입용 나라별 약 반입 페이지 생성기
   앱(index.html)을 브라우저로 열어 PJTC.mkPageData(ck)로 '앱과 똑같은 판정'을 받아 정적 HTML을 만든다.
   손으로 쓰지 않는다 — 앱 판정이 바뀌면 이 스크립트를 다시 돌린다.
     node scripts/gen_country_page.js          # 생성(덮어쓰기)
     node scripts/gen_country_page.js --check  # 앱과 페이지가 어긋나면 실패(테스트·배포 전) */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BASE = 'https://angelsanho-cpu.github.io/travel-console/';
const PAGES = [{ ck: 'JP', slug: 'japan-medicine', name: '일본', kw: '일본 감기약 반입' }];
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src https://api.mymemory.translated.net; font-src 'self'; manifest-src 'self'; worker-src 'self'; media-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";

const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = h => String(h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
/* 앱 문구에서 허용하는 태그만 남긴다: b·small·https 출처 링크 */
function clean(h) {
  return String(h).replace(/<(\/?)([a-z]+)([^>]*)>/gi, (m, close, tag, attrs) => {
    tag = tag.toLowerCase();
    if (tag === 'b' || tag === 'small') return '<' + close + tag + '>';
    if (tag === 'a') {
      if (close) return '</a>';
      const href = /href="(https:\/\/[^"]+)"/.exec(attrs);
      return href ? '<a href="' + href[1] + '" target="_blank" rel="noopener noreferrer">' : '<a>';
    }
    return '';
  });
}
/* 판정 줄 → 성분 고유 문구('<b>성분</b> — …'에서 앞머리·근거 꼬리 제거) */
function ruleText(i) {
  const first = String(i.lines[0] || '');
  let t = first.split('<span class="mk-prov">')[0];
  t = t.replace(/^<b>[^<]*<\/b>\s*—\s*/, '');
  return clean(t).trim();
}
const LV = {
  bad: { ico: '🔴', h: '반입 불가', cls: 'bad' },
  permit: { ico: '🟠', h: '사전 허가·서류 필요', cls: 'permit' },
  warn: { ico: '🟡', h: '함량·조건 확인 필요', cls: 'warn' },
  un: { ico: '❔', h: '공식 기준 미확인', cls: 'un' },
  ok: { ico: '🟢', h: '별도 금지 성분 아님 (수량 기준만)', cls: 'ok' }
};
const group = i => (i.lv === 'warn' && /미확인/.test(i.tag)) ? 'un' : i.lv;

function build(P, d, appVer) {
  const ing = d.ing.map(i => Object.assign({}, i, { g: group(i), text: ruleText(i) }));
  const by = k => ing.filter(i => i.g === k);
  const url = BASE + P.slug + '/';
  const pse = ing.find(i => i.k === 'pse');
  const bad = by('bad').map(i => plain(i.ko)), permit = by('permit').map(i => plain(i.ko));
  const qtyP = plain(d.qty);
  const title = P.name + ' 감기약·상비약 반입 가능할까? 성분 ' + ing.length + '종 판정표(' + d.checked + ' 기준) — 약사가 만든 파워J 여행 콘솔';
  const desc = P.name + ' 여행 약 반입 기준을 성분별로 정리했습니다. ' + qtyP + '. ' + (pse ? '슈도에페드린 감기약은 ' + plain(pse.text).split('.')[0] + '. ' : '') + '내 약은 앱에서 바로 판정하세요.';
  const faq = [
    pse && { q: P.name + '에 감기약을 가져가도 되나요?', a: '종합감기약은 성분을 먼저 확인하세요. 슈도에페드린: ' + plain(pse.text) + ' 수량 기준: ' + qtyP + '.' },
    { q: P.name + '에 약은 얼마나 가져갈 수 있나요?', a: qtyP + '.' + (d.qtyGen ? ' ' + plain(d.qtyGen) + '.' : '') },
    bad.length && { q: P.name + '에 반입할 수 없는 약 성분은 무엇인가요?', a: bad.join(', ') + '은(는) 반입 불가로 판정합니다. ' + (permit.length ? permit.join(', ') + '은(는) 사전 허가나 서류가 필요합니다.' : '') },
    d.docs.length && { q: P.name + ' 여행에 약을 가져갈 때 필요한 서류는?', a: d.docs.map(plain).join(' · ') + '.' }
  ].filter(Boolean);
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  const rows = k => by(k).map(i => '<tr><th scope="row">' + esc(i.ko) + '<small>' + esc(i.en) + '</small></th><td>' + i.text + '</td></tr>').join('\n');
  const sec = k => by(k).length ? '<section class="g ' + LV[k].cls + '" aria-labelledby="h-' + k + '"><h3 id="h-' + k + '"><span aria-hidden="true">' + LV[k].ico + '</span> ' + LV[k].h + ' <span class="n">' + by(k).length + '개</span></h3>\n<table><tbody>\n' + rows(k) + '\n</tbody></table></section>' : '';
  const okList = by('ok');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<!-- 자동 생성 파일: scripts/gen_country_page.js 가 앱 판정(PJTC.mkPageData('${P.ck}'))으로 만든다. 직접 고치지 말 것 -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="keywords" content="${esc(P.kw)}, ${esc(P.name)} 약 반입, ${esc(P.name)} 슈도에페드린, ${esc(P.name)} 상비약, ${esc(P.name)} 처방약 반입, 여행 약 반입">
<link rel="canonical" href="${url}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="article">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="파워J 여행 콘솔">
<meta property="og:title" content="${esc(P.name)}에 이 약 가져가도 될까? 성분 ${ing.length}종 판정표">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(P.name)} 약 반입 판정 화면 예시 — 성분별 반입 가능 여부">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../icons/icon-192.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
:root{color-scheme:light dark;--bg:#f6f3ec;--card:#fff;--ink:#1c1917;--mut:#57534e;--line:#e7e2d8;--acc:#0e7490;--bad:#b91c1c;--permit:#c2410c;--warn:#a16207;--ok:#15803d;--un:#57534e}
@media (prefers-color-scheme:dark){:root{--bg:#14120f;--card:#1f1c18;--ink:#f5f2ec;--mut:#b8b0a4;--line:#38332c;--acc:#67e8f9;--bad:#fca5a5;--permit:#fdba74;--warn:#fde047;--ok:#86efac;--un:#d6d3d1}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}
main{max-width:860px;margin:0 auto;padding:20px 16px 56px}
.crumb{font-size:14px;color:var(--mut)}.crumb a{color:inherit}.back{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;margin:0 0 6px -14px;font-weight:700;color:inherit;text-decoration:none}
h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:10px 0 12px}
h2{font-size:22px;margin:36px 0 10px}
h3{font-size:18px;margin:0 0 8px}
.lead{font-size:17px;color:var(--mut);margin:0 0 18px}
.cta{display:flex;align-items:center;justify-content:center;min-height:52px;padding:0 22px;border-radius:14px;background:var(--acc);color:#fff;font-weight:700;text-decoration:none;font-size:17px;max-width:420px}
@media (prefers-color-scheme:dark){.cta{color:#0c1a1f}}
.sum{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:18px 0}
.sum ul{margin:6px 0 0;padding-left:20px}.sum li{margin:4px 0}
.g{background:var(--card);border:1px solid var(--line);border-left:5px solid var(--c);border-radius:14px;padding:14px 16px;margin:12px 0}
.g h3{color:var(--c)}.g .n{font-size:14px;font-weight:500;color:var(--mut)}
.bad{--c:var(--bad)}.permit{--c:var(--permit)}.warn{--c:var(--warn)}.ok{--c:var(--ok)}.un{--c:var(--un)}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;vertical-align:top;padding:10px 0;border-top:1px solid var(--line)}
th{width:32%;padding-right:12px;font-weight:700}th small{display:block;font-weight:400;color:var(--mut);font-size:13px}
td{font-size:15px}
@media (max-width:560px){tr{display:block;border-top:1px solid var(--line);padding:8px 0}th,td{display:block;width:auto;border:0;padding:2px 0}}
.chips{display:flex;flex-wrap:wrap;gap:6px;list-style:none;padding:0;margin:8px 0 0}.chips li{border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:14px}
a{color:var(--acc)}
.src li{margin:4px 0}
.note{font-size:14px;color:var(--mut)}
details{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:8px 0}summary{font-weight:700;cursor:pointer;min-height:28px}
footer{margin-top:40px;font-size:14px;color:var(--mut)}
footer a{display:inline-block;padding:6px 0;min-height:24px}
</style>
</head>
<body>
<main>
<a class="back" href="../">← 앱으로 돌아가기</a>
<p class="crumb"><a href="../">파워J 여행 콘솔</a> › 나라별 약 반입 › ${esc(P.name)}</p>
<h1>${esc(P.name)}에 감기약·상비약 가져가도 될까? <br>성분 ${ing.length}종 판정표</h1>
<p class="lead">현직 약사가 ${esc(P.name)} 정부 공식 안내를 기준으로 정리했습니다. 규정 확인 ${esc(d.checked)} · 앱과 같은 판정을 씁니다.</p>
<a class="cta" href="../#rx=${P.ck}">💊 내 약 이름으로 바로 판정하기</a>

<div class="sum" role="note">
<b>먼저 이것만</b>
<ul>
<li>수량 기준: ${clean(d.qty)}</li>
${pse ? '<li>슈도에페드린(코막힘·종합감기약): ' + pse.text + '</li>' : ''}
${bad.length ? '<li>반입 불가 성분: <b>' + bad.map(esc).join(', ') + '</b></li>' : ''}
${permit.length ? '<li>사전 허가·서류가 필요한 성분: ' + permit.map(esc).join(', ') + '</li>' : ''}
</ul>
</div>

<h2>성분별 판정</h2>
<p class="note">제품 이름(예: 콘택콜드·판콜)은 성분이 여러 개라 앱에서 판정하는 것이 정확합니다. 아래는 성분 하나씩의 기준입니다.</p>
${sec('bad')}
${sec('permit')}
${sec('warn')}
${sec('un')}
${okList.length ? '<section class="g ok" aria-labelledby="h-ok"><h3 id="h-ok"><span aria-hidden="true">🟢</span> ' + LV.ok.h + ' <span class="n">' + okList.length + '개</span></h3><p>' + esc(P.name) + '에서 별도 금지 성분으로 안내되지 않아 <b>수량 기준</b>만 지키면 됩니다 — ' + clean(d.qty) + '.</p><ul class="chips">' + okList.map(i => '<li>' + esc(i.ko) + '</li>').join('') + '</ul></section>' : ''}

<h2>필요 서류</h2>
<ul>${d.docs.map(x => '<li>' + clean(x) + '</li>').join('')}</ul>

<h2>자주 묻는 질문</h2>
${faq.map(f => '<details><summary>' + esc(f.q) + '</summary><p>' + esc(f.a) + '</p></details>').join('\n')}

<h2>근거(공식 출처)</h2>
<ul class="src">${d.src.map(s => '<li><a href="' + esc(s[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(s[0]) + '</a></li>').join('')}</ul>
<p class="note">이 표는 참고용 판정입니다. 규정은 바뀔 수 있으니 출국 전 위 공식 페이지에서 성분명으로 한 번 더 확인하세요. 의약 정보는 일반 정보 제공이며 진단·처방이 아닙니다.</p>

<p><a class="cta" href="../#rx=${P.ck}">💊 내 약 이름으로 바로 판정하기</a></p>
<footer>약사가 만든 파워J 여행 콘솔 · 가입 없음 · 기록은 기기 안에 · <a href="../">앱 열기</a></footer>
</main>
</body>
</html>
`;
}

(async () => {
  const check = process.argv.includes('--check');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForFunction(() => window.PJTC && PJTC.mkPageData, null, { timeout: 15000 });
  let bad = 0;
  for (const P of PAGES) {
    const d = await p.evaluate(ck => PJTC.mkPageData(ck), P.ck);
    const ver = await p.evaluate(() => PJTC.appVersion);
    const html = build(P, d, ver);
    const f = path.join(ROOT, P.slug, 'index.html');
    if (check) {
      const cur = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
      if (cur !== html) { bad++; console.log('FAIL ' + P.slug + '/index.html 가 앱 판정과 다릅니다 — node scripts/gen_country_page.js 로 다시 만드세요'); }
      else console.log('OK   ' + P.slug + '/index.html = 앱 판정');
    } else {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, html);
      console.log('wrote ' + P.slug + '/index.html · 성분 ' + d.ing.length + '개');
    }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
