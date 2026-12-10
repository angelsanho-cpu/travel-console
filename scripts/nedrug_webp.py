#!/usr/bin/env python3
"""의약품안전나라 포장 사진을 웹용 WebP로 줄이고 index.html의 MED_IMG 블록에 연결합니다.

사용법:
  python3 scripts/nedrug_webp.py <사진 폴더> <매핑 CSV> [--max 560] [--dry-run]

매핑 CSV(UTF-8, 헤더 포함):
  file,aliases,name,item_seq
  ketotop.jpg,케토톱|ketotop,케토톱플라스타,2009xxxxxx

- file      : <사진 폴더> 안의 원본 파일 이름 (nedrug_images.py가 받은 것)
- aliases   : 약 이름 칸에서 찾을 별칭들, | 로 구분
- name      : 화면 대체텍스트·캡션에 쓸 제품명
- item_seq  : 의약품안전나라 품목기준코드(있으면 상세 페이지로 링크, 없으면 첫 화면으로 링크)

긴 변을 --max(400~600, 기본 560)px로 줄여 img/med/<원본이름>.webp(quality 80)로 저장합니다.
사진 재사용 전 의약품안전나라 이용약관·저작권 표시 조건을 꼭 확인하세요.
"""
import csv, json, re, sys, argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'img' / 'med'
HTML = ROOT / 'index.html'
BEGIN, END = '  /* MED_IMG:BEGIN */\n', '  /* MED_IMG:END */\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('mapping')
    ap.add_argument('--max', type=int, default=560)
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    if not 400 <= a.max <= 600:
        sys.exit('--max는 400~600 사이여야 합니다')
    from PIL import Image  # pip install pillow
    src = Path(a.src)
    rows = []
    with open(a.mapping, encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            fp = src / r['file'].strip()
            if not fp.is_file():
                print('건너뜀(파일 없음):', fp); continue
            stem = re.sub(r'[^0-9A-Za-z._-]+', '_', fp.stem).strip('_') or 'med'
            dst = OUT / (stem + '.webp')
            if not a.dry_run:
                OUT.mkdir(parents=True, exist_ok=True)
                with Image.open(fp) as im:
                    im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
                    im.thumbnail((a.max, a.max), Image.LANCZOS)
                    im.save(dst, 'WEBP', quality=80, method=6)
                print(f'{fp.name} → {dst.relative_to(ROOT)} ({dst.stat().st_size // 1024}KB)')
            aliases = [x.strip() for x in r['aliases'].split('|') if x.strip()]
            rows.append([aliases, 'img/med/' + dst.name, r['name'].strip(), r.get('item_seq', '').strip()])
    body = '  const MED_IMG = [\n' + ''.join('    ' + json.dumps(x, ensure_ascii=False) + ',\n' for x in rows) + '  ];\n' if rows else '  const MED_IMG = [];\n'
    s = HTML.read_text(encoding='utf-8')
    i, j = s.index(BEGIN) + len(BEGIN), s.index(END)
    s = s[:i] + body + s[j:]
    if a.dry_run:
        print(body); return
    HTML.write_text(s, encoding='utf-8')
    print(f'MED_IMG {len(rows)}건 반영 → index.html')


if __name__ == '__main__':
    main()
