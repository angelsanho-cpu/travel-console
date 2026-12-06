#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""docs/V30_CHANGES.md·scripts/manifest_v30.json 항목을 실제 파일과 1:1 대조한다.

항목 종류
- contains / absent / count / regex: index.html 본문
- file: 지정한 파일에 문자열이 있는지(바이너리는 앞부분 서명 확인)
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
manifest = json.loads((ROOT / "scripts" / "manifest_v30.json").read_text(encoding="utf-8"))

_cache = {}


def read_file(rel):
    if rel not in _cache:
        p = ROOT / rel
        if not p.exists():
            _cache[rel] = None
        else:
            try:
                _cache[rel] = p.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                _cache[rel] = p.read_bytes()[:4096].decode("latin-1")
    return _cache[rel]


def ok(it):
    c = it["check"]; t = c["type"]; v = c["value"]
    if t == "contains":
        return v in html
    if t == "absent":
        return v not in html
    if t == "count":
        return html.count(v) >= c["min"]
    if t == "regex":
        return re.search(v, html) is not None
    if t == "file":
        body = read_file(c["path"])
        if body is None:
            return False
        if v == "PNG":
            return body.startswith("PNG") or body[:8].find("PNG") >= 0
        return v in body
    return False


fails = []
bycat = {}
for it in manifest["items"]:
    good = ok(it)
    cat = it["cat"]
    d = bycat.setdefault(cat, [0, 0])
    d[1] += 1
    if good:
        d[0] += 1
    else:
        fails.append(it)

total = len(manifest["items"]); passed = total - len(fails)
print("=" * 70)
print(f"v3.0 변경 항목 1:1 대조 — {passed}/{total} 통과")
print("=" * 70)
for cat, (p, n) in bycat.items():
    print(f"  {cat:40s} {p:3d}/{n:3d}")
if fails:
    print("\n미통과 항목:")
    for it in fails:
        print(f"  #{it['no']:3d} {it['title']}  ⇒ {it['check']}")
print("-" * 70)
print("결과:", "PASS" if not fails else "FAIL")
sys.exit(0 if not fails else 1)
