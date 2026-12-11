#!/usr/bin/env python3
"""버전 단일 소스 검사: index.html의 APP_VER과 sw.js VERSION, HTML 정적 표기(헤더·푸터)가 모두 같은지 확인."""
import re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
html = (ROOT / 'index.html').read_text(encoding='utf-8')
sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
v = re.search(r"const APP_VER = '(\d+\.\d+\.\d+)';", html)
if not v:
    sys.exit('APP_VER 없음')
v = v.group(1)
checks = {
    'sw.js VERSION': f"const VERSION = 'v{v}';" in sw,
    '헤더 brand-ver': f'<span class="brand-ver">v{v}</span>' in html,
    '푸터 footVer': f'<b id="footVer">파워J 여행 콘솔 v{v}</b>' in html,
    'PJTC.version ← APP_VER_MM': 'version: APP_VER_MM,' in html,
}
bad = [k for k, ok in checks.items() if not ok]
for k, ok in checks.items():
    print(('OK  ' if ok else 'FAIL') + ' ' + k)
print(f'APP_VER = {v}')
sys.exit(1 if bad else 0)
