#!/usr/bin/env python3
"""화면 FAQ(<details class="faq-box">) 8개를 읽어 <head>의 FAQPage JSON-LD를 같은 문구로 다시 쓴다.
사용: python3 scripts/gen_faq_jsonld.py        (index.html 갱신)
      python3 scripts/gen_faq_jsonld.py --check (문구가 다르면 실패)"""
import html, json, re, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
P = ROOT / 'index.html'
s = P.read_text(encoding='utf-8')
box = re.search(r'<details class="src-box faq-box" id="faqBox">(.*?)\n      </details>\n    </section>', s, re.S).group(1)
qa = re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', box)
def plain(x): return html.unescape(re.sub(r'<[^>]+>', '', x)).strip()
items = [{"@type": "Question", "name": plain(q), "acceptedAnswer": {"@type": "Answer", "text": plain(a)}} for q, a in qa]
assert len(items) == 8, len(items)
block = '<script type="application/ld+json" id="faqLd">\n' + json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": items}, ensure_ascii=False) + '\n</script>'
m = re.search(r'<script type="application/ld\+json" id="faqLd">\n.*?\n</script>', s, re.S)
if '--check' in sys.argv:
    ok = bool(m) and m.group(0) == block
    print('FAQ JSON-LD', 'OK' if ok else 'MISMATCH'); sys.exit(0 if ok else 1)
if m: s = s[:m.start()] + block + s[m.end():]
else:
    anchor = '</script>\n<script>\n  /* 테마 깜빡임 방지'
    assert s.count(anchor) == 1
    s = s.replace(anchor, '</script>\n' + block + '\n<script>\n  /* 테마 깜빡임 방지')
P.write_text(s, encoding='utf-8'); print('FAQ JSON-LD written,', len(items), 'items')
