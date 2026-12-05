#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v2.0 변경 항목(manifest_v20.json)을 실제 index.html·테스트·문서와 1:1 대조한다."""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
manifest = json.loads((ROOT / "scripts" / "manifest_v20.json").read_text(encoding="utf-8"))
MIN = 500

def ok(it):
    c = it["check"]; t = c["type"]; v = c["value"]
    if t == "contains": return v in html
    if t == "absent": return v not in html
    if t == "count": return html.count(v) >= c["min"]
    if t == "regex": return re.search(v, html) is not None
    if t == "blockcount":
        a = html.find(c["start"]); b = html.find(c["end"], a + 1)
        return a >= 0 and b >= 0 and html[a:b].count(v) >= c["min"]
    if t == "file":
        p = ROOT / c["path"]
        return p.exists() and v in p.read_text(encoding="utf-8")
    return False

fails, bycat = [], {}
for it in manifest["items"]:
    g = ok(it); d = bycat.setdefault(it["cat"], [0, 0]); d[1] += 1
    if g: d[0] += 1
    else: fails.append(it)
total = len(manifest["items"]); passed = total - len(fails)
good = not fails and total >= MIN
print("=" * 72)
print(f"v2.0 변경 항목 1:1 대조 — {passed}/{total} 통과 · {'PASS' if good else 'FAIL'}")
print("=" * 72)
for cat, (p, n) in bycat.items(): print(f"  {cat:34s} {p:3d}/{n:3d}")
if fails:
    print("\n미통과 항목:")
    for it in fails: print(f"  #{it['no']:3d} {it['title']}  ⇒ {it['check']}")
print("-" * 72)
print("결과:", "PASS" if good else "FAIL")
sys.exit(0 if good else 1)
