#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v1.0 변경 항목(manifest_v10.json)을 실제 index.html과 1:1 대조한다."""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")
manifest = json.loads((ROOT / "scripts" / "manifest_v10.json").read_text(encoding="utf-8"))

SUP = {x["no"]: x for x in json.loads((ROOT / "scripts" / "superseded_v20.json").read_text(encoding="utf-8"))["items"] if x["manifest"] == "v10"}
SUP_USED = []

def ok(it):
    if it.get("no") in SUP and not it.get("_sup"):
        SUP_USED.append(it["no"])
        return ok(dict(it, check=SUP[it["no"]]["now"], _sup=True))
    return ok_orig(it)

def ok_orig(it):
    c = it["check"]; t = c["type"]; v = c["value"]
    if t == "contains":
        return v in html
    if t == "absent":
        return v not in html
    if t == "count":
        return html.count(v) >= c["min"]
    if t == "regex":
        return re.search(v, html) is not None
    if t == "blockcount":
        a = html.find(c["start"]); b = html.find(c["end"], a + 1)
        if a < 0 or b < 0:
            return False
        return html[a:b].count(v) >= c["min"]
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
print("=" * 72)
print(f"v1.0 변경 항목 1:1 대조 — {passed}/{total} 통과 · {'PASS' if not fails and total >= 300 else 'FAIL'}")
print("=" * 72)
for cat, (p, n) in bycat.items():
    print(f"  {cat:28s} {p:3d}/{n:3d}")
if fails:
    print("\n미통과 항목:")
    for it in fails:
        print(f"  #{it['no']:3d} {it['title']}  ⇒ {it['check']}")
print(f"  (v2.0 의도적 변경으로 대체 검사한 항목 {len(set(SUP_USED))}개 — scripts/superseded_v20.json)")
print("-" * 72)
print("결과:", "PASS" if not fails and total >= 300 else "FAIL")
sys.exit(0 if not fails and total >= 300 else 1)
