#!/usr/bin/env node
/* 전체 검사 한 번에 — 정적 검사 + E2E 전부
   실행:  NODE_PATH=$(npm root -g) node scripts/test_all.js
   옵션:
     --jobs=N        E2E 동시 실행 수(기본 3)
     --only=정규식    파일 이름이 맞는 E2E만
     --now=ISO       테스트의 "지금"(기본 2026-12-10T12:00:00+09:00 — 실행하는 날과 무관하게 같은 결과)
     --real          "지금"을 고정하지 않고 실제 시계로(오늘 날짜로 깨지는지 보기)
     --shift=N       "지금"을 N일 더 뒤로(시각 흔들기 프로브)
     --tz=Area/City  브라우저·Node 시간대(기본 Asia/Seoul)
     --no-static     정적 검사 건너뛰기
   환경:
     AXE_PATH        axe.min.js 경로(없으면 require.resolve('axe-core'), 그래도 없으면 axe 검사 SKIP)
     WEBKIT=1        WebKitWebDriver(127.0.0.1:4444)가 있을 때만 webkit-webdriver.js 실행
   결과: 종료 코드 0 = 전부 통과. GITHUB_STEP_SUMMARY가 있으면 표를 거기에도 쓴다.
   로그: $TMPDIR/tc-test-logs/<이름>.log */
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const ROOT = path.resolve(__dirname, '..');
const E2E = path.join(__dirname, 'e2e');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const has = k => process.argv.includes('--' + k);
const JOBS = Math.max(1, Number(arg('jobs', 3)));
const ONLY = arg('only', '') ? new RegExp(arg('only')) : null;
const SHIFT = Number(arg('shift', 0));
const TZ = arg('tz', 'Asia/Seoul');
/* 테스트 표본(바우처·여행 날짜)이 2026-12-19~25 같은 고정 날짜라, 실제 시계로 돌리면 날이 지날수록 저절로 깨진다 → 기본은 고정 */
const NOW = has('real') ? '' : arg('now', '2026-12-10T12:00:00+09:00');
const LOGS = path.join(os.tmpdir(), 'tc-test-logs' + (has('real') ? '-real' : '') + (SHIFT ? '-shift' + SHIFT : '') + (TZ !== 'Asia/Seoul' ? '-' + TZ.replace(/\W+/g, '_') : ''));
fs.mkdirSync(LOGS, { recursive: true });

/* 동시 실행에서 빼고 마지막에 혼자 돌리는 테스트.
   v359: '입력 → 바로 새로 고침 → 값 유지'를 본다. CPU 부하가 아주 크면 테스트용 Chromium(임시 창·file://)이
   직전 localStorage 쓰기를 새 페이지에 넘기지 못한다 — 새 문서의 첫 스크립트에서 이미 키가 없고, 앱의 삭제 호출은 0건(2026-12-15 추적). 앱 문제 아님 */
const SOLO = new Set(['v358-reviews.js', 'v359-fold-letter-permit.js']);  /* v358 [2]도 같은 종류(새로 고친 뒤 유지) */
/* 파일별 제한 시간(초). 나머지는 300초 */
const LIMIT = { 'v354-chaos.js': 480, 'v354-axe.js': 480, 'mobile-matrix.js': 420, 'v20-features.js': 420 };

const results = [];
const t0 = Date.now();
function rec(group, name, status, sec, note) { results.push({ group, name, status, sec, note: note || '' }); const icon = { PASS: 'OK  ', FAIL: 'FAIL', SKIP: 'SKIP' }[status]; console.log(`${icon} [${group}] ${name}${sec != null ? ' · ' + sec + 's' : ''}${note ? ' · ' + note : ''}`); }

/* ── 1) 정적 검사 ── */
const STATIC = [
  ['버전 단일 소스', 'python3', ['scripts/check_version.py']],
  ['FAQ JSON-LD = 화면 FAQ', 'python3', ['scripts/gen_faq_jsonld.py', '--check']],
  ['/japan-medicine/ = 앱 판정', 'node', ['scripts/gen_country_page.js', '--check']],
  ['manifest v0', 'python3', ['scripts/verify_manifest.py']],
  ['manifest v1.0', 'python3', ['scripts/verify_manifest_v10.py']],
  ['manifest v2.0', 'python3', ['scripts/verify_manifest_v20.py']],
  ['manifest v3.0', 'python3', ['scripts/verify_manifest_v30.py']],
  ['자체 보안 스캔', 'python3', ['scripts/security/scan.py']],
];
function runStatic() {
  for (const [name, cmd, a] of STATIC) {
    const s = Date.now();
    const r = spawnSync(cmd, a, { cwd: ROOT, encoding: 'utf8', env: process.env, timeout: 180e3 });
    const out = (r.stdout || '') + (r.stderr || '');
    fs.writeFileSync(path.join(LOGS, 'static-' + name.replace(/\W+/g, '_') + '.log'), out);
    const last = out.trim().split('\n').filter(Boolean).pop() || '';
    rec('정적', name, r.status === 0 ? 'PASS' : 'FAIL', ((Date.now() - s) / 1000).toFixed(1), r.status === 0 ? '' : last.slice(0, 140));
  }
}

/* ── 2) 정적 서버(8766) ── */
function ping() { return new Promise(res => { const q = http.get('http://127.0.0.1:8766/index.html', r => { r.resume(); res(r.statusCode === 200); }); q.on('error', () => res(false)); q.setTimeout(1500, () => { q.destroy(); res(false); }); }); }
async function ensureServer() {
  if (await ping()) return null;
  const s = spawn('python3', ['-m', 'http.server', '8766', '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { if (await ping()) return s; await new Promise(r => setTimeout(r, 250)); }
  throw new Error('8766 정적 서버를 켜지 못했습니다');
}

/* ── 3) E2E ── */
function axePath() {
  if (process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH)) return process.env.AXE_PATH;
  try { return require.resolve('axe-core/axe.min.js'); } catch (e) { return ''; }
}
function plan() {
  /* voucher-*.js는 parser-accuracy.js가 불러 쓰는 표본 데이터라 따로 돌리지 않는다 */
  const DATA = new Set(['voucher-corpus.js', 'voucher-holdout.js']);
  const files = fs.readdirSync(E2E).filter(f => f.endsWith('.js') && !f.startsWith('_') && !DATA.has(f)).sort();
  const list = [];
  for (const f of files) {
    if (ONLY && !ONLY.test(f)) continue;
    if (f === 'webkit-webdriver.js' && process.env.WEBKIT !== '1') { rec('E2E', f, 'SKIP', null, 'WebKitWebDriver 없음(WEBKIT=1로 켬)'); continue; }
    if (f === 'v354-axe.js' && !axePath()) { rec('E2E', f, 'SKIP', null, 'axe-core 없음(AXE_PATH로 지정)'); continue; }
    list.push(f);
  }
  return list;
}
function runOne(f) {
  return new Promise(resolve => {
    const s = Date.now();
    const env = Object.assign({}, process.env, { TZ, TC_TZ: TZ });
    if (SHIFT) env.TC_SHIFT_DAYS = String(SHIFT);
    if (NOW) env.TC_NOW = NOW; else delete env.TC_NOW;
    if (f === 'v354-axe.js') env.AXE_PATH = axePath();
    delete env.TC_URL; delete env.TC_BASE;           /* 전체 검사는 항상 로컬 코드 기준 */
    const c = spawn('node', ['-r', path.join(E2E, '_time_shift.js'), path.join(E2E, f)], { cwd: ROOT, env });
    let out = '';
    c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d);
    const lim = (LIMIT[f] || 300) * 1000;
    let timedOut = false;
    const k = setTimeout(() => { timedOut = true; c.kill('SIGKILL'); }, lim);
    c.on('close', code => {
      clearTimeout(k);
      fs.writeFileSync(path.join(LOGS, f.replace(/\.js$/, '.log')), out);
      const sec = ((Date.now() - s) / 1000).toFixed(1);
      if (timedOut) return resolve(rec('E2E', f, 'FAIL', sec, `제한 시간 ${lim / 1000}s 초과`));
      if (code === 0) return resolve(rec('E2E', f, 'PASS', sec));
      const fl = out.split('\n').filter(l => /FAIL|Error|✗/.test(l)).slice(0, 3).map(l => l.trim().slice(0, 160)).join(' | ');
      resolve(rec('E2E', f, 'FAIL', sec, fl || ('종료 코드 ' + code)));
    });
  });
}
async function pool(items, n, fn) { const q = items.slice(); await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()); })); }

(async () => {
  console.log(`전체 검사 · 지금=${NOW || '실제 시계'} · 시간대 ${TZ}${SHIFT ? ' · 날짜 +' + SHIFT + '일' : ''} · 동시 ${JOBS} · 로그 ${LOGS}`);
  if (!has('no-static')) runStatic();
  let srv = null;
  try {
    srv = await ensureServer();
    const all = plan();
    await pool(all.filter(f => !SOLO.has(f)), JOBS, runOne);
    for (const f of all.filter(f => SOLO.has(f))) await runOne(f);
  } finally { if (srv) srv.kill(); }

  const n = s => results.filter(r => r.status === s).length;
  const total = ((Date.now() - t0) / 1000).toFixed(0);
  const head = `전체 검사 결과 — 통과 ${n('PASS')} · 실패 ${n('FAIL')} · 건너뜀 ${n('SKIP')} · ${total}s (${NOW ? NOW.slice(0, 10) : '실제 시계'}, ${TZ}${SHIFT ? ', +' + SHIFT + '일' : ''})`;
  console.log('\n' + head);
  for (const r of results.filter(r => r.status === 'FAIL')) console.log(`  ✗ [${r.group}] ${r.name} — ${r.note}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = [`### ${head}`, '', '| 결과 | 구분 | 항목 | 시간 | 비고 |', '|---|---|---|---|---|',
      ...results.map(r => `| ${r.status === 'PASS' ? '✅' : r.status === 'FAIL' ? '❌' : '⏭️'} | ${r.group} | ${r.name} | ${r.sec != null ? r.sec + 's' : ''} | ${String(r.note).replace(/\|/g, '/')} |`)].join('\n');
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  }
  process.exit(n('FAIL') ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
