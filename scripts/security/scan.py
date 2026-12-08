#!/usr/bin/env python3
"""자체 보안 스캔 (외부 서비스 없이). 실패(FAIL)가 하나라도 있으면 종료 코드 1.

검사 항목
  1. 비밀값 패턴: 개인키, GitHub·AWS·Slack·Google·OpenAI·Anthropic 키, password= 등
  2. 위험한 JS: eval(, new Function(, document.write(, 문자열 setTimeout/setInterval, 옛 사파리가 못 읽는 lookbehind 정규식
  3. 외부 스크립트·스타일 로드 (index.html은 CDN 금지 규칙 → FAIL, 그 밖은 WARN)
  4. target="_blank" 에 rel="noopener" 없음
  5. 평문 http:// 주소 (localhost·XML 네임스페이스 제외)
  6. innerHTML 에 들어가는 템플릿 문자열 안의 ${...} 가 이스케이프 함수 없이 쓰였는지 (WARN, 참고용)
결과는 표준 출력과 (있으면) GITHUB_STEP_SUMMARY 에 마크다운 표로 남긴다.
"""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SKIP_DIRS = {'.git', 'node_modules', 'fonts', 'icons'}
EXT = ('.html', '.js', '.json', '.md', '.py', '.yml', '.yaml', '.webmanifest', '.css', '.txt')

SECRETS = [
    ('개인키', r'-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----'),
    ('GitHub 토큰', r'\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}'),
    ('AWS 액세스 키', r'\b(?:AKIA|ASIA)[0-9A-Z]{16}\b'),
    ('Slack 토큰', r'\bxox[abposr]-[A-Za-z0-9-]{10,}'),
    ('Google API 키', r'\bAIza[0-9A-Za-z_\-]{35}\b'),
    ('OpenAI·Anthropic 키', r'\bsk-(?:ant-)?[A-Za-z0-9_\-]{32,}'),
    ('Stripe 비밀키', r'\b(?:sk|rk)_live_[0-9A-Za-z]{20,}'),
    ('하드코딩 비밀번호', r'''(?i)\b(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*['"][^'"\s]{8,}['"]'''),
]
DANGER = [
    ('eval 사용', r'(?<![\w.])eval\s*\('),
    ('new Function 사용', r'\bnew\s+Function\s*\('),
    ('document.write 사용', r'\bdocument\.write(?:ln)?\s*\('),
    ('문자열 setTimeout/setInterval', r'\bset(?:Timeout|Interval)\s*\(\s*[\'"`]'),
    ('lookbehind 정규식 (iOS 16.3 이하 사파리에서 스크립트 전체가 멈춤)', r'\(\?<[=!]'),
]
EXT_LOAD = re.compile(r'<script\b[^>]*\bsrc\s*=\s*["\'](?:https?:)?//(?!127\.0\.0\.1|localhost)[^"\']+|<link\b(?=[^>]*\brel\s*=\s*["\'][^"\']*(?:stylesheet|preload|modulepreload|import)[^"\']*["\'])[^>]*\bhref\s*=\s*["\'](?:https?:)?//(?!127\.0\.0\.1|localhost)[^"\']+', re.I)
BLANK = re.compile(r'<a\b[^>]*target\s*=\s*["\']_blank["\'][^>]*>', re.I)
HTTP = re.compile(r'http://(?!127\.0\.0\.1|localhost|www\.w3\.org|schemas\.|purl\.org|ns\.adobe)[A-Za-z0-9.-]+\.[a-z]{2,}', re.I)
INNER = re.compile(r'\.innerHTML\s*[+]?=\s*`([^`]*)`', re.S)
SAFE_FN = re.compile(r'^\s*(?:esc|escapeHtml|escAttr|won|NF\.format|Math\.|String\(Number|Number\(|\d)')

def files():
    out = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True).stdout.split()
    for f in out:
        if any(part in SKIP_DIRS for part in f.split('/')): continue
        if f.endswith(EXT) and not f.startswith('scripts/security/'): yield f

rows = []  # (level, file, line, rule, snippet)
def add(level, f, text, pos, rule):
    line = text.count('\n', 0, pos) + 1
    snip = text[pos:pos + 70].split('\n')[0].strip()
    rows.append((level, f, line, rule, snip))

for f in files():
    try: text = open(os.path.join(ROOT, f), encoding='utf-8').read()
    except Exception: continue
    for name, pat in SECRETS:
        for m in re.finditer(pat, text): add('FAIL', f, text, m.start(), '비밀값 의심: ' + name)
    if f.endswith(('.html', '.js')) and not f.startswith('scripts/'):
        for name, pat in DANGER:
            for m in re.finditer(pat, text): add('FAIL', f, text, m.start(), name)
        for m in EXT_LOAD.finditer(text):
            add('FAIL' if f == 'index.html' else 'WARN', f, text, m.start(), '외부 리소스 로드' + (' (CDN 금지 규칙)' if f == 'index.html' else ''))
        for m in BLANK.finditer(text):
            if not re.search(r'rel\s*=\s*["\'][^"\']*noopener', m.group(0), re.I): add('FAIL', f, text, m.start(), 'target=_blank 에 rel=noopener 없음')
        for m in INNER.finditer(text):
            for v in re.finditer(r'\$\{([^}]*)\}', m.group(1)):
                if not SAFE_FN.match(v.group(1)) and not re.match(r'^\s*[\w.]*(?:length|Pct|pct|sum|st|n|N|both|match)\s*$', v.group(1)):
                    add('INFO', f, text, m.start(1) + v.start(), 'innerHTML 보간 (이스케이프 확인 권장)')
    for m in HTTP.finditer(text):
        if f.endswith('.md'): continue
        add('WARN', f, text, m.start(), '평문 http:// 주소')

fails = [r for r in rows if r[0] == 'FAIL']; warns = [r for r in rows if r[0] == 'WARN']; infos = [r for r in rows if r[0] == 'INFO']
lines = ['## 자체 보안 스캔', '', f'- 실패 **{len(fails)}** · 경고 **{len(warns)}** · 참고 {len(infos)}', '']
shown = fails + warns
if shown:
    lines += ['| 수준 | 파일:줄 | 규칙 | 내용 |', '|---|---|---|---|']
    for lv, f, ln, rule, snip in shown[:80]:
        lines.append(f'| {lv} | `{f}:{ln}` | {rule} | `{snip.replace("|", "\\|")[:60]}` |')
if infos:
    lines += ['', f'<details><summary>참고: innerHTML 보간 {len(infos)}곳</summary>', '']
    lines += [f'- `{f}:{ln}` {snip[:50]}' for _, f, ln, _, snip in infos[:200]]
    lines += ['', '</details>']
report = '\n'.join(lines)
print(report)
if os.environ.get('GITHUB_STEP_SUMMARY'):
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as fh: fh.write(report + '\n')
sys.exit(1 if fails else 0)
