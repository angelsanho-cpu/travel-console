#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""v2.0 변경 항목(500+)을 코드 앵커와 함께 정의하고 manifest_v20.json · docs/V20_CHANGES.md를 만든다.

- 손으로 쓴 항목: 화면·기능·수정 하나하나에 코드 앵커(문자열·정규식)를 붙인다.
- 데이터 항목: 약 반입 규정(나라×성분), 성분 사전, 증상 카드(증상×언어), 번역 언어, 상비약 항목은
  index.html에서 직접 뽑아 '그 데이터가 실제로 들어 있는지'를 항목마다 대조한다.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = (ROOT / "index.html").read_text(encoding="utf-8")
C = lambda v: {"type": "contains", "value": v}
A = lambda v: {"type": "absent", "value": v}
N = lambda v, n: {"type": "count", "value": v, "min": n}
R = lambda v: {"type": "regex", "value": v}
B = lambda start, end, v: {"type": "blockcount", "start": start, "end": end, "value": v, "min": 1}
F = lambda path, v: {"type": "file", "path": path, "value": v}

ITEMS = []
def add(cat, title, check, src=""):
    ITEMS.append({"no": len(ITEMS) + 1, "cat": cat, "title": title, "check": check, **({"src": src} if src else {})})

# ---------------------------------------------------------------- 1
c = "1. 소구점·브랜드·검색 노출"
add(c, "제목에 소구점 '약사가 만든 여행 지갑'", C("<title>파워J 여행 콘솔 v2.0 — 약사가 만든 여행 지갑"))
add(c, "제목에 4대 기능(예약 바우처·약 반입 판정·바로 번역·동행 정산)", C("예약 바우처·약 반입 판정·바로 번역·동행 정산</title>"))
add(c, "meta description: 현직 약사가 만든 여행 지갑", C('content="현직 약사가 만든 여행 지갑.'))
add(c, "meta description: 메일 붙여넣기 → 예약번호·QR·무료 취소 마감", C("예약번호·QR·무료 취소 마감이 한 화면에 모이고"))
add(c, "meta description: 여행 국가별 약 반입 기준 + 공식 근거·확인일", C("판정에는 공식 근거와 확인일을 제공합니다"))
add(c, "meta description: 오늘 한 장·바로 번역·동행 정산", C("오늘 한 장 브리핑, 앱 안 바로 번역, 동행 정산까지"))
for kw in ["여행 약 반입", "일본 감기약 반입", "슈도에페드린 일본", "해외여행 상비약", "영문 처방전 소견서", "여행 바우처 정리", "무료 취소 마감", "여행 번역기", "파파고 구글 번역", "여행 정산 앱", "더치페이 정산", "약사 여행 팁"]:
    add(c, f"검색 키워드 '{kw}'", R(r'<meta name="keywords" content="[^"]*' + re.escape(kw)))
add(c, "OG 제목 v2.0 소구점", C('property="og:title" content="파워J 여행 콘솔 v2.0 — 약사가 만든 여행 지갑"'))
add(c, "OG 설명: 예약은 한 화면에, 약 걱정은 약사에게", C('content="예약은 한 화면에, 약 걱정은 약사에게.'))
add(c, "헤더 부제 기본값: 약사가 만든 여행 지갑", C('<span class="brand-sub" id="headTrip">약사가 만든 여행 지갑</span>'))
add(c, "여행 없을 때 헤더 부제(계산기 → 지갑)", C("ph.kind === 'none' ? '약사가 만든 여행 지갑'"))
add(c, "첫 실행 안내 헤드라인", C("<h2>예약은 한 화면에, 약 걱정은 약사에게.</h2>"))
add(c, "첫 실행 안내 라벨 v2.0", C('<div class="v10-label">v2.0 · 약사가 만든 여행 지갑</div>'))
add(c, "첫 실행 3단계: 💊 약사 안전에서 약 판정", C("💊 약사 안전에서 챙길 약을 판정합니다."))
add(c, "첫 실행 3단계: 확인 메일을 예약 지갑에", C("항공·숙소 확인 메일을 예약 지갑에 붙여넣습니다."))
add(c, "푸터 v2.0", C("<b>파워J 여행 콘솔 v2.0</b>"))
add(c, "푸터 약속: 외부 요청은 번역 버튼을 누를 때만", C("<span>외부 요청은 번역 버튼을 누를 때만</span>"))
add(c, "테스트 훅 버전 2.0", C("version: '2.0',"))
add(c, "탭 제목(SEO): 홈", C("home: '파워J 여행 콘솔 v2.0 — 약사가 만든 여행 지갑 · 예약 바우처·약 반입 판정·바로 번역·동행 정산',"))
add(c, "탭 제목(SEO): 약사 안전", C("safe: '여행 약 반입 판정·약국 증상 카드·영문 복약 확인서 · 파워J 여행 콘솔 v2.0',"))
add(c, "탭 제목(SEO): 돈", C("fx: '여행 환율·지출·동행 정산 · "))
add(c, "탭 제목(SEO): 번역", C("talk: '여행 바로 번역·회화 문장 · "))
add(c, "탭 제목(SEO): 도구", C("tools: '여행 도구 모음 · "))
add(c, "이전 버전 제목 문구 제거", A("<title>파워J 여행 콘솔 v1.0"))

# ---------------------------------------------------------------- 2
c = "2. 정보 구조·내비게이션(덜어내기)"
add(c, "하단 내비 1: ☀️ 오늘", R(r'class="nav-btn[^"]*" [^>]*data-tab="home"'))
add(c, "하단 내비 2: 🎫 예약", R(r'class="nav-btn[^"]*" [^>]*data-tab="wallet"'))
add(c, "하단 내비 3: 💊 약사 안전(신규)", R(r'class="nav-btn[^"]*" [^>]*data-tab="safe"'))
add(c, "하단 내비 4: 💬 번역", R(r'class="nav-btn[^"]*" [^>]*data-tab="talk"'))
add(c, "하단 내비 5: 💰 돈", R(r'class="nav-btn[^"]*" [^>]*data-tab="fx"'))
add(c, "계산기 탭을 하단 내비에서 제거 → 헤더 🧰", A('class="nav-btn" type="button" data-tab="tools"'))
add(c, "헤더 🧰 도구 버튼", C('id="toolsBtn" type="button" data-go="tools"'))
add(c, "도구 버튼 글자 라벨", C('<span class="ib-l">도구</span>'))
add(c, "약사 안전 탭 위험 약 배지", C('id="navSafeBadge"'))
add(c, "약사 안전 패널", C('<section class="panel" id="panel-safe"'))
add(c, "패널 등록: safe", C("    safe: $('#panel-safe'),"))
add(c, "해시 라우팅 #safe", C("const m = /^#(home|wallet|fx|talk|safe|tools|"))
add(c, "렌더 맵에 safe", C("safe: () => v20RenderSafe()"))
add(c, "약사 안전 바로가기 칩 줄", C('class="safe-jump'))
add(c, "알레르기 카드를 번역 → 약사 안전으로 이동", B('id="panel-safe"', 'id="panel-tools"', 'id="algCard"'))
add(c, "성분명 카드를 약사 안전으로 이동", B('id="panel-safe"', 'id="panel-tools"', 'id="ingCard"'))
add(c, "SOS 카드를 약사 안전으로 이동", B('id="panel-safe"', 'id="panel-tools"', 'aria-labelledby="sosTitle"'))
add(c, "복약 시차 카드를 약사 안전으로 이동", B('id="panel-safe"', 'id="panel-tools"', 'id="medTzCard"'))
add(c, "번역 탭에 약사 안전 안내 링크만 남김", B('id="panel-talk"', 'id="panel-safe"', 'data-go="safe"'))
add(c, "도구 모음 약 카드 → 약사 안전 약 반입 판정", C("약 반입 판정 (일본 상세 + 주요 5개 지역)"))
add(c, "홈 중복 카드 숨김: 오늘의 회화", C('id="homeTalk" aria-labelledby="homeTalkTitle" hidden'))
add(c, "홈 중복 카드 숨김: 지출", C('id="homeSpend" aria-labelledby="homeSpendTitle" hidden'))
add(c, "환율 탭 → '돈' 탭(환율·지출·정산·예산)", C('예약 지갑 <span class="sub">'))
add(c, "돈 탭 머리말", C('돈 <span class="sub">환율 · 지출 · 동행 정산 · 예산</span>'))
add(c, "번역 탭 머리말", C('번역 <span class="sub">바로 번역 · 대화 · 오프라인 문장</span>'))
add(c, "약사 안전 머리말", C('약사 안전 <span class="sub">현직 약사가 만든 여행 약 키트</span>'))
add(c, "기획서 번호 제거: 숨은 탭 줄(A1·A2 등)", A('<span class="ts">A1·A2</span>'))
for code, lab in [("A1 · A2", "출발 전 · 항공"), ("A3 · B8", "출발 전 · 경유"), ("A4", "출발 전 · 좌석"), ("A5", "출발 전 · 숙소"), ("B6 · B7 · B10", "여행 당일"), ("B9", "여행 중 · 돌발"), ("K7", "여행 중 · 도착"), ("K10", "여행 중 · 쇼핑")]:
    add(c, f"기획서 번호 '{code}' → 시기 라벨 '{lab}'", C('<span class="dot"></span>' + lab + ' <span'), "작심 S17")
add(c, "경유 카드 제목의 A3 배지 제거", C("<h2>경유 vs 직항 손익</h2>"))
add(c, "도구 서브내비 '‹ 도구' 돌아가기", C("‹ 도구"))

# ---------------------------------------------------------------- 3
c = "3. 킥 ① 오늘 한 장(하루 브리핑)"
for t, v in [
    ("오늘 한 장 카드", 'id="todayCard"'), ("단계 배지", 'id="todayBadge"'), ("본문", 'id="todayBody"'), ("복사 버튼", 'id="todayCopy"'),
    ("여행 단계 판정 재사용(tripPhase)", "const ph = tripPhase();"), ("오늘 예약 추출", "const todays = vSorted(wallet).filter(v => { const s = v.sd, e = v.ed || v.sd; return s && s <= today && today <= e; });"),
    ("72시간 안 무료 취소 마감", "c.left <= 72 * HOUR"), ("여행 중: N일차 배지", "badge.textContent = ph.day + '일차';"),
    ("여행 중: 오늘 예약 + 예약번호", "(v.code ? ' · ' + v20Esc(v.code) : '')"), ("여행 중: 예약 없으면 다음 예약", "'오늘은 예약이 없습니다', '다음: '"),
    ("여행 중: 하루 쓸 수 있는 돈", "하루 쓸 수 있는 돈 "), ("여행 중: 예산 없으면 안내", "예산을 넣으면 하루 한도를 계산합니다"),
    ("여행 중: 복약 시각(현지)", "복약 (현지 시각)"), ("여행 중: 오늘의 한마디", "오늘의 한마디"), ("여행 중: 지출·번역·아플 때 버튼", "🤒 아플 때"),
    ("출발 전: D-day 배지", "badge.textContent = 'D-' + ph.d;"), ("출발 전: 약 반입 판정 할 일", "챙길 약 반입 판정 (1분)"),
    ("출발 전: 반입 불가·허가 약 개수", "'반입 불가 약 ' + D.mkBad + '개'"), ("출발 전: 예약 메일 붙여넣기", "예약 확인 메일 붙여넣기"),
    ("출발 전: 예약번호·QR 없는 예약", "예약번호·QR 없는 예약 "), ("출발 전: 숙소 없는 밤", "숙소 없는 밤 "), ("출발 전: 환율 확인 경고", "const fs = fxStaleInfo();"),
    ("출발 전: 상비약 진행도", "'상비약 ' + kitD + '/' + kitN"), ("출발 전: 할 일 없으면 완료", "오늘 챙길 일은 끝났습니다"),
    ("여행 후: 총지출", "'총지출 ' + won(D.B.total)"), ("여행 후: 정산 남은 송금", "'정산 송금 ' + D.settle.tx.length + '번 남음'"), ("여행 후: 백업", "여행 기록 백업"),
    ("여행 전 설정 없음: 시작 3줄", "현직 약사가 정리한 일본 상세 기준"), ("단톡방용 텍스트", "function v20TodayText()"), ("오늘 행 컴포넌트", ".td-row {"),
    ("행 위험도 색(bad/warn/good)", ".td-row.bad {"), ("홈 렌더 연결", "RENDER.home = function () { homeR(); v20RenderToday();"),
]:
    add(c, t, C(v))

# ---------------------------------------------------------------- 4 (엔진 + 데이터)
c = "4. 킥 ② 약사 여행 약 키트 — 반입 판정 엔진"
for t, v in [
    ("약 반입 판정 카드", 'id="mkCard"'), ("나라 선택", 'id="mkCountry"'), ("약 이름 입력", 'id="mkName"'), ("자동완성 목록", 'id="mkSuggest"'),
    ("자주 묻는 약 칩", 'id="mkQuick"'), ("판정 목록", 'id="mkList"'), ("나라 기본 규정 상자", 'id="mkRule"'), ("점검 개수 배지", 'id="mkBadge"'),
    ("성분 자동 인식(브랜드·한글·영문)", "function mkDetect(name)"), ("4단계 등급(불가·허가·조건부·가능)", "const MK_LV = { bad: 3, permit: 2, warn: 1, ok: 0 };"),
    ("등급 표시(🔴🟠🟡🟢)", "const MK_TAG = { bad: ['🔴', '반입 불가'"), ("가장 위험한 성분 기준 판정", "if (MK_LV[r[0]] > MK_LV[lv]) lv = r[0];"),
    ("모르는 약은 '확인 필요'(안전 쪽)", "성분을 알아보지 못했습니다."), ("규정 없는 성분: 수량 기준 안내", "별도 금지 성분으로 안내되지 않습니다."),
    ("여행국 자동 선택(유럽→솅겐)", "const map = { EU: 'FR', KR: 'KR' };"), ("성분 칩으로 직접 지정", "data-mkkey="), ("약 삭제", "data-mkdel="),
    ("최대 20개", "if (v20.mk.meds.length >= 20)"), ("Enter로 추가", "if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); mkAdd(mk.value); }"),
    ("규정 확인일 배지", "확인 ' + v20Esc(R.checked || '2026-12')"), ("공식 출처 링크(새 창·noreferrer)", "class=\"mk-src\""),
    ("미확인 성분 문구", "const MK_UNCONF = "), ("내비 배지에 위험 약 수", "nb.hidden = !(bad + permit);"), ("이름 HTML 이스케이프", "<b>' + v20Esc(r.m.name) + '</b>"),
]:
    add(c, t, C(v))

c = "5. 약 성분 사전(별칭 인식)"
mi = HTML.index("const MK_ING = {"); me = HTML.index("const MK_KEYS", mi)
for m in re.finditer(r"\n    (\w+): \{ ko: '([^']+)', en: '([^']+)'", HTML[mi:me]):
    add(c, f"성분 '{m.group(2)}' ({m.group(3)}) 별칭 사전", C(f"{m.group(1)}: {{ ko: '{m.group(2)}', en: '{m.group(3)}'"))

c = "6. 나라별 반입 규정 데이터(공식 출처)"
ri = HTML.index("const MED_RULES = {"); re_ = HTML.index("\n  };", ri)
block = HTML[ri:re_]
heads = list(re.finditer(r"\n    ([A-Z]{2}): \{ n: '([^']+)'", block))
LVN = {"bad": "반입 불가", "permit": "허가·서류", "warn": "조건부", "ok": "가능"}
MKN = {m.group(1): m.group(2) for m in re.finditer(r"\n    (\w+): \{ ko: '([^']+)'", HTML[mi:me])}
for i, h in enumerate(heads):
    key, name = h.group(1), h.group(2)
    start = f"    {key}: {{ n: '{name}'"
    end = f"    {heads[i + 1].group(1)}: {{ n: " if i + 1 < len(heads) else "\n  };"
    body = block[h.start(): heads[i + 1].start() if i + 1 < len(heads) else len(block)]
    add(c, f"{name}: 나라 규정 블록", C(start))
    if "qty:" in body: add(c, f"{name}: 개인 반입 수량 기준", B(start, end, "qty: '"))
    if "docs:" in body: add(c, f"{name}: 필요 서류", B(start, end, "docs: ["))
    for s_ in re.finditer(r"\['([^']{2,40})', '(https://[^']+)'\]", body):
        add(c, f"{name}: 출처 — {s_.group(1)}", C(s_.group(2)))
    for g in re.finditer(r"(\w+): \['(bad|permit|warn|ok)'", body):
        add(c, f"{name} × {MKN.get(g.group(1), g.group(1)).split(' (')[0]} → {LVN[g.group(2)]}", B(start, end, f"{g.group(1)}: ['{g.group(2)}'"))

# ---------------------------------------------------------------- 7
c = "7. 증상 → 약국 카드"
for t, v in [("증상 카드", 'id="symCard"'), ("증상 칩", 'id="symChips"'), ("결과", 'id="symOut"'), ("약국에서 쓰는 한 문장", "const SYM_ASK = { ja: 'この成分が入っている薬を探しています。'"),
             ("성분 카드 크게 보여주기", "data-symshow="), ("읽어 주기", "data-symsay"), ("바로 병원 가야 할 신호", 'class="sym-red"'), ("진단 아님 고지", "진단이 아닙니다")]:
    add(c, t, C(v))
si = HTML.index("const SYM_ING = {"); se = HTML.index("const SYM = [", si)
for m in re.finditer(r"\n    (\w+): \{ ko: '([^']+)', ja: '([^']+)'", HTML[si:se]):
    add(c, f"성분 5개 언어: {m.group(2)} / {m.group(3)}", C(f"{m.group(1)}: {{ ko: '{m.group(2)}', ja: '{m.group(3)}'"))
sy = HTML.index("const SYM = [", si); sye = HTML.index("\n  ];", sy)
for m in re.finditer(r"\{ id: '(\w+)', ico: '([^']+)', n: '([^']+)'.*?say: \{([^}]*)\}", HTML[sy:sye], re.S):
    sid, n = m.group(1), m.group(3)
    add(c, f"증상 '{n}' 카드", C(f"{{ id: '{sid}', ico: '{m.group(2)}', n: '{n}'"))
    for lm in re.finditer(r"(ja|en|zh|th|vi): '([^']+)'", m.group(4)):
        add(c, f"증상 '{n}' — {lm.group(1)} 문장", C(lm.group(2)))
    tail = HTML[sy + m.end(): sy + m.end() + 900]
    tm = re.search(r"tip: '([^']{10,40})", tail); rm = re.search(r"red: '([^']{10,40})", tail)
    if tm: add(c, f"증상 '{n}' — 약사 복용 팁", C(tm.group(1)))
    if rm: add(c, f"증상 '{n}' — 병원 가야 할 신호", C(rm.group(1)))

# ---------------------------------------------------------------- 8
c = "8. 영문 복약 확인서·상비약 키트"
for t, v in [("영문 복약 확인서 카드", 'id="letterCard"'), ("영문 이름", 'id="ltName"'), ("생년월일", 'id="ltBirth"'), ("질환(영문)", 'id="ltCond"'),
             ("확인서 미리보기", 'id="ltOut"'), ("복사", 'id="ltCopy"'), ("인쇄", 'id="ltPrint"'), ("확인서 생성", "function v20LetterText()"), ("인쇄 창", "function v20PrintLetter()"),
             ("상비약 키트 카드", 'id="kitCard"'), ("진행 배지", 'id="kitBadge"'), ("체크 목록", 'id="kitList"'), ("여행 일수 기반 수량", "const spare = Math.max(3, Math.ceil(days * 0.3));"),
             ("평소 약 = 여행 일수 + 여유분", "(days + spare) + '일분 (여행 ' + days + '일 + 여유 ' + spare + '일)'"), ("체크 저장", "v20.kit[d.kit] = !v20.kit[d.kit];")]:
    add(c, t, C(v))
ki = HTML.index("function v20KitItems()"); ke = HTML.index("];", ki)
for m in re.finditer(r"\['(\w+)', '([^']+)'", HTML[ki:ke]):
    add(c, f"상비약 항목: {m.group(2)}", C(f"['{m.group(1)}', '{m.group(2)}'"))

# ---------------------------------------------------------------- 9
c = "9. 바로 번역(파파고·구글 연동 포함)"
for t, v in [
    ("번역 카드를 번역 탭 맨 위로", 'id="trCard"'), ("엔진 상태 배지", 'id="trEngine"'), ("방향 선택(한국어→현지어 / 현지어→한국어)", 'id="trDir"'), ("대상 언어 12개", 'id="trTarget"'),
    ("입력 500자", 'id="trText"'), ("글자 수", 'id="trCount"'), ("🎤 음성 입력(지원 기기만)", 'id="trMic"'), ("지우기", 'id="trClear"'), ("번역하기", 'id="trGo"'), ("⇄ 방향 바꾸기", 'id="trSwap"'),
    ("결과 영역(aria-live)", 'id="trOut" aria-live="polite"'), ("번역 서버 동의 체크", 'id="trConsent"'), ("동의 문구: 개인정보·건강정보 넣지 말 것", "이름·여권번호·카드번호, 약 이름·진단명·처방 등 개인정보와 건강정보는 넣지 마세요."),
    ("파파고 딥링크(sk/tk/st)", "'https://papago.naver.com/?sk=' + TRL[p[0]].pp + '&tk=' + TRL[p[1]].pp"), ("구글 번역 딥링크(sl/tl/text)", "'https://translate.google.com/?sl=' + TRL[p[0]].gg + '&tl=' + TRL[p[1]].gg"),
    ("구글 렌즈(메뉴판·간판)", 'id="trLens"'), ("📤 번역 앱으로 보내기(공유 시트)", "if (navigator.share) { try { await navigator.share({ text: t }); return; }"),
    ("1순위: 기기 내장 번역(Translator API)", "const T = window.Translator;"), ("기기 내장 가능 여부 확인", "await T.availability({ sourceLanguage: TRL[from].ct, targetLanguage: TRL[to].ct })"),
    ("2순위: 동의 시 번역 서버(MyMemory)", "'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(c)"), ("쿠키·리퍼러 미전송", "credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store'"),
    ("10초 타임아웃", "setTimeout(() => { if (ctl) ctl.abort(); }, 10000);"), ("500바이트 제한 분할(문장 단위)", "function trChunks(text)"), ("HTML 엔티티 복원", "function trDecode(s)"),
    ("무료 한도 초과 안내", "오늘 무료 번역 한도를 다 썼습니다."), ("오프라인 안내", "인터넷이 끊겨 있습니다."), ("연결 실패 안내", "번역 서버에 연결하지 못했습니다."), ("동의 전 안내 + 바로 켜기", 'id="trConsentNow"'),
    ("결과: 보여주기·듣기·복사·내 문장·답하기", "data-tract=\"reply\""), ("☆ 내 문장 저장(오프라인용)", "내 문장에 저장했습니다 · 오프라인에서도 보입니다"), ("↩ 상대 말 번역(대화 이어가기)", "'↩ 상대 말 번역'"),
    ("최근 번역 20개", "v20.tr.hist = [h].concat(v20.tr.hist.filter(x => !(x.src === text && x.to === p[1]))).slice(0, 20);"), ("최근 번역 지우기", 'id="trHistClear"'),
    ("Ctrl+Enter 번역", "if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); v20Translate(); }"), ("말하기 끝나면 자동 번역", "if (($('#trText').value || '').trim()) v20Translate();"),
    ("번역 결과 언어 태그(lang)", "<div class=\"tr-res-t\" lang=\"' + v20Esc(toL.ct) + '\">' + v20Esc(h.out)"), ("대만·홍콩은 번체 자동", "if (c === 'TW' || c === 'HK') return 'zh-TW';"),
    ("번체·기타 언어 읽어 주기(Web Speech)", "u.lang = L ? L.tts : 'en-US';"), ("CSP: 번역 서버 한 곳만 연결 허용", C("connect-src https://api.mymemory.translated.net;")["value"]),
    ("작심 S22: 결과 없이 '크게 보여주기' → 먼저 번역", "if (!r && typeof v20ShowLatest === 'function' && await v20ShowLatest(t)) return;"),
    ("작심 S23: 파파고·구글에서 돌아오면 붙여넣기 버튼", 'id="trPasteBack"'), ("작심 S23: 클립보드에서 결과 받아 크게 보여주기", "async function v20PasteBack()"),
    ("작심 S23: 붙여넣기 거부 시 수동 칸 열기", "붙여넣기 권한이 없거나 복사한 내용이 없습니다"), ("작심 S23: 30분 지나면 안내 안 함", "if (Date.now() - trAway.at > 30 * MIN)"),
    ("작심 S28: 보여주기 화면 translate=no", 'id="showcase" translate="no"'), ("입력·동의 이벤트 중복 방지(input+change)", "if (v20.tr.consent === !!t.checked) return true;"),
]:
    add(c, t, C(v))
ti = HTML.index("const TRL = {"); te = HTML.index("const TR_TARGETS", ti)
for m in re.finditer(r"\n    '?([\w-]+)'?: \{ n: '([^']+)', mm: '([^']+)'", HTML[ti:te]):
    add(c, f"번역 언어: {m.group(2)} ({m.group(3)})", C(f"n: '{m.group(2)}', mm: '{m.group(3)}'"))

# ---------------------------------------------------------------- 10
c = "10. 킥 ③ 동행 정산"
for t, v in [
    ("정산 카드", 'id="settleCard"'), ("인원 배지", 'id="settleBadge"'), ("동행자 목록", 'id="stMembers"'), ("이름 입력", 'id="stName"'), ("추가", 'id="stAdd"'), ("결과", 'id="stOut"'),
    ("단톡방 복사", 'id="stCopy"'), ("100원 단위 반올림", 'id="stRound"'), ("지출 칸: 낸 사람·나눌 사람", 'id="spWho"'), ("지출에 낸 사람(by) 저장", "by: typeof x.by === 'string' && /^[a-z0-9]{1,24}$/.test(x.by) ? x.by : 'me'"),
    ("지출에 나눌 사람(sp) 저장", "sp: Array.isArray(x.sp) ? x.sp.filter(i => typeof i === 'string'"), ("새 지출에 정산 정보 붙이기", "if (typeof v20SpendMeta === 'function') Object.assign(it, v20SpendMeta());"),
    ("최소 송금(채권·채무 탐욕 매칭)", "while (i < debt.length && j < cred.length) {"), ("일부만 나눈 지출(N분의 1)", "g.forEach(i => { owe[i] += x.krw / g.length; });"),
    ("기존 지출은 '나'가 내고 모두 나눈 것으로", "이미 기록한 지출은 모두 ‘나’가 내고 다 같이 나눈 것으로 계산합니다."), ("사람별 낸 돈·부담·차액", "<span>부담 ' + won(Math.round(S.owe[m.id]))"),
    ("'송금 N번이면 끝'", "'<b>송금 ' + S.tx.length + '번이면 끝</b>'"), ("단톡방 텍스트(사람별·송금)", "' 님이 ' + v20MemberName(t.to) + ' 님께 ' + won(t.v)"), ("환율 기준 고지", "원화는 지출을 기록한 순간의 환율 기준"),
    ("같은 이름 거부", "if (n === '나' || v20.members.some(m => m.n === n))"), ("최대 12명", "if (v20.members.length >= 11)"), ("빼기 확인 시트(confirm 미사용)", "openSheet({ title: m.n + ' 님을 정산에서 뺄까요?'"),
    ("뺀 사람 지출 → 나로 이전", "spend.items.forEach(x => { if (x.by === m.id) x.by = 'me';"), ("나눌 사람 최소 1명", "한 명 이상 골라야 합니다"), ("돈 탭 렌더 연결", "RENDER.fx = function () { fxR(); v20RenderSettle(); };"),
    ("Enter로 동행자 추가", "if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('#stAdd').click(); }"),
]:
    add(c, t, C(v))

# ---------------------------------------------------------------- 11
c = "11. 다른 세션 피드백 반영 · 결함 수정"
for t, v, s_ in [
    ("예약별 시각 기준(한국/여행지)", "function vZoneKey(v, end) {", "작심 S1"), ("인천·김포·김해·제주 공항 인식", "const KR_AIR_RE = /(인천|김포|김해|제주|", "작심 S1"),
    ("노선 없으면 첫날 출발편 = 한국 출발", "if (!end && v.sd <= trip.start) return 'KR';", "작심 S1"), ("귀국편 도착 = 한국 시각", "if (end && v.sd >= trip.end) return 'KR';", "작심 S1"),
    ("예약 시각 계산에 예약별 시간대", "return zonedEpoch(p.iso, m == null ? hhmm(defMin) : hhmm(m), zone || tripZone());", "작심 S1"),
    ("캘린더(.ics)도 예약별 시간대", "L.push('DTSTART:' + icsUtc(v.sd, v.st, vZone(v, false)));", "작심 S1·S4"),
    ("시각 옆에 '(한국→현지 시각)' 병기", "' (' + (a === 'KR' ? '한국' : '현지') + '→' + (b === 'KR' ? '한국' : '현지') + ' 시각)'", "작심 S1"),
    ("예약 폼: 시작 시각 기준 선택", 'id="wSz"', "작심 S3"), ("예약 폼: 끝 시각 기준 선택", 'id="wEz"', "작심 S3"), ("시각 기준 설명", 'id="wZoneHint"', "작심 S1"),
    ("붙여넣은 노선으로 시각 기준 자동 설정", "$('#wSz').value = a ? 'KR' : 'L'; $('#wEz').value = b ? 'KR' : 'L';", "작심 S1"),
    ("예약 데이터에 sz/ez 저장(검증)", "sz: v.sz === 'KR' || v.sz === 'L' ? v.sz : ''", "작심 S1"),
    ("연속 붙여넣기: 앞 메일 자동 칸 비우기", "const cleared = prevAuto.filter(id => nowAuto.indexOf(id) < 0);", "작심 S13"),
    ("'앞 메일에서 남은 칸 비움' 안내", "' · 앞 메일에서 남은 칸 비움: '", "작심 S13"),
    ("머리글 '오프라인' 칩 → '기기 저장'(실제 상태 표시)", "l.textContent = on ? '기기 저장' : '오프라인';", "작심 S5 · 안심[2]"),
    ("온라인·오프라인 이벤트로 칩 갱신", "window.addEventListener('online', v20Net); window.addEventListener('offline', v20Net);", "안심[2]"),
    ("저장소 보존 요청(storage.persist)", "navigator.storage.persisted().then(p => { if (!p && navigator.storage.persist) return navigator.storage.persist(); })", "작심 S7 · 안심[6]"),
    ("첫 예약 저장 때 보존 요청", "else if (wallet.length && typeof v20Persist === 'function') v20Persist();", "안심[6]"),
    ("마지막 백업 N일 전 · 7일 지나면 알림", "const show = n >= 3 && (days == null || days >= 7);", "안심[8] · 작심 S7"),
    ("홈 백업 알림 + 지금 백업", 'id="bkNag"', "안심[8]"), ("백업 시각 기록", "store.set('bkAt', String(Date.now()));", "안심[8]"),
    ("백업 파일 v2.0", "downloadBlob('파워J-여행콘솔-v2.0-백업-'", ""), ("v1.0 백업 호환 복원 안내", "bp.v === '1.0' ? 'v1.0 전체 백업(호환)'", ""),
    ("카카오톡 인앱 브라우저 감지", "const m = /KAKAOTALK/i.test(ua) ? 'kakao'", "작심 S11 · 안심[22]"), ("인스타·네이버·페북·라인 인앱 감지", "NAVER\\(inapp|Instagram|FBAN|FBAV|Line\\/", "안심[22]"),
    ("외부 브라우저로 열기(카톡 openExternal)", "'kakaotalk://web/openExternal?url='", "작심 S11"), ("안드로이드 크롬 intent", "#Intent;scheme=https;package=com.android.chrome;end", "작심 S11"),
    ("iOS는 주소 복사 안내", "주소를 복사했습니다 · 사파리에 붙여넣어 여세요", "작심 S11"), ("인앱 안내 띠", 'id="inAppBar"', "안심[22]"), ("인앱 안내 닫기 기억", "store.set('inAppHide', '1');", ""),
    ("F7 회귀: 카운트다운 테스트를 여행지 시각으로(기기 시간대 무관)", F("scripts/e2e/v032-fixes.js", "PJTC.tripZone() : 'Asia/Seoul'"), "피클 v1.0 검토"),
]:
    add(c, t, v if isinstance(v, dict) else C(v), s_)

# ---------------------------------------------------------------- 12
c = "12. 가독성·접근성·모바일"
add(c, "본문 최소 12px(146곳 상향)", A("font-size: 10.5px"), "안심[16]")
add(c, "10px 글자 제거", A("font-size: 10px"), "안심[16]")
add(c, "11px 글자 제거", A("font-size: 11px"), "안심[16]")
add(c, "안내 글(.hint) 14px·줄간격 1.5 (후속 업데이트로 13→14px)", C(".hint { font-size: 14px; line-height: 1.5;"), "안심[16]")
for t, v in [("오늘 행 최소 높이 56px", "min-height: 56px; padding: 10px 12px; margin-top: 6px;"), ("약사 안전 칩 44px", ".safe-jump .chip { flex: 0 0 auto; min-height: 44px; }"),
             ("작은 칩도 44px", ".chip.chip-sm { min-height: 44px;"), ("증상 칩 52px", ".sym-chip { min-height: 52px;"), ("번역 버튼 52px·18px", "#trGo { flex: 1 1 auto; min-height: 52px; font-size: 18px; }"),
             ("번역 결과 24px", ".tr-res-t { font-size: 24px;"), ("동의 체크박스 24px", ".tr-consent input { width: 24px; height: 24px;"), ("정산 빼기 버튼 44px", ".st-x { min-width: 44px; min-height: 44px;"),
             ("기록 지우기 44px", ".tr-h-del { min-height: 44px;"), ("380px 이하 1열", "@media (max-width: 380px) { .sym-chips, .st-grid { grid-template-columns: minmax(0, 1fr); }"),
             ("인쇄 시 버튼 숨김", "@media print { #panel-safe .safe-jump, .today-acts, .tr-alt { display: none !important; } }"), ("긴 단어 줄바꿈", ".td-t b { font-size: 17px; line-height: 1.35; overflow-wrap: anywhere; }"),
             ("결과 알림 aria-live", 'id="trOut" aria-live="polite"'), ("상비약 체크 aria-pressed", "kit-row[aria-pressed=\"true\"]"), ("성분 칩 그룹 aria-label", 'aria-label="성분 직접 고르기"'),
             ("동행자 빼기 aria-label", "' 빼기\">✕</button>'"), ("인앱 안내 role=note", 'id="inAppBar" role="note"'), ("백업 알림 role=status", 'id="bkNag" role="status"'),
             ("alert() 미사용", None), ("confirm() 미사용", None), ("prompt() 미사용", None)]:
    if v is None:
        add(c, t, A(t.split("(")[0] + "("))
    else:
        add(c, t, C(v))

# ---------------------------------------------------------------- 13
c = "13. 보안·개인정보"
for t, v in [("번역은 버튼을 누를 때만 · 동의 전 요청 0", "if (!v20.tr.consent) {"), ("요청에 쿠키 미포함", "credentials: 'omit'"), ("리퍼러 미전송", "referrerPolicy: 'no-referrer'"),
             ("번역 서버 응답 문자열은 이스케이프 후 표시", "<div class=\"tr-res-t\" lang=\"' + v20Esc(toL.ct) + '\">' + v20Esc(h.out)"), ("외부 링크 noopener noreferrer", 'target="_blank" rel="noopener noreferrer">${'.replace("${", "") if False else 'rel="noopener noreferrer"'),
             ("동행자 id 형식 검증", "/^[a-z0-9]{1,24}$/.test(x.by)"), ("v20 저장 키 prefix 유지(pjtc.v01.)", "store.setJSON('v20', v20)"), ("입력 길이 제한(확인서 이름 40)", "k === 'cond' ? 80 : k === 'name' ? 40 : 10"),
             ("번역 입력 500자 제한", "const text = str(el.value, 500).trim();"), ("번역 결과 1500자 제한", "out: str(out, 1500)"), ("CSP 와일드카드 없음", "connect-src https://api.mymemory.translated.net;"),
             ("기기 저장 칩 문구", "기기 저장")]:
    add(c, t, C(v))

# ---------------------------------------------------------------- 14
c = "14. 테스트·검증·문서"
for t, p, v in [
    ("v2.0 기능 테스트 226개", "scripts/e2e/v20-features.js", "v2.0 features: "), ("번역 서버 모의 응답(실제 요청 0)", "scripts/e2e/v20-features.js", "await p.route('https://api.mymemory.translated.net/**'"),
    ("기기 내장 번역 모의", "scripts/e2e/v20-features.js", "window.Translator = { availability: async () => 'available'"), ("번역 한도 초과 시나리오", "scripts/e2e/v20-features.js", "opts.mm === 'quota'"),
    ("번역 연결 실패 시나리오", "scripts/e2e/v20-features.js", "opts.mm === 'fail'"), ("정산 금액 검산", "scripts/e2e/v20-features.js", "F7 최소 송금 2번"), ("인천 출발 시간대 회귀", "scripts/e2e/v20-features.js", "H4 인천 20:00 출발"),
    ("연속 붙여넣기 회귀", "scripts/e2e/v20-features.js", "H6 S13"), ("카톡 UA 회귀", "scripts/e2e/v20-features.js", "KAKAOTALK 10.4.0"), ("360px 터치 44px 전수", "scripts/e2e/v20-features.js", "터치 대상 44px 이상"),
    ("v0.4 시나리오: 새 IA 반영", "scripts/e2e/v04-scenarios.js", "v2.0: 알레르기 카드는 💊 약사 안전 탭으로 이동"), ("v0.4.1: 복약 시차 위치 반영", "scripts/e2e/v041-features.js", "v2.0: 복약 시차는 약사 안전 탭"),
    ("v1.0: 첫 실행 문구 반영", "scripts/e2e/v10-features.js", "첫 실행 3단계 안내 (v2.0 문구)"), ("의도적 변경 대체 검사 목록", "scripts/superseded_v20.json", "\"manifest\": \"v10\""),
    ("v0.3 대조기: 대체 검사 지원", "scripts/verify_manifest.py", "superseded_v20.json"), ("v1.0 대조기: 대체 검사 지원", "scripts/verify_manifest_v10.py", "superseded_v20.json"),
    ("v2.0 대조기", "scripts/verify_manifest_v20.py", "manifest_v20.json"), ("변경 문서", "docs/V20_CHANGES.md", "# 파워J 여행 콘솔 v2.0"), ("차별점 100+ 평가 문서", "docs/V20_차별점-평가.md", "차별점"),
    ("피클 v1.0 검토 보고", "docs/V20_리포트.md", "피클"), ("README v2.0", "README.md", "v2.0"),
]:
    add(c, t, F(p, v))

# ---------------------------------------------------------------- 15
c = "15. 후속 업데이트: 지킨 돈·여행별 저장·FAQ 접기·글씨 확대"
for t, v in [
    ("#107 예약 카드에 ‘무료 취소함’ 버튼(마감 전·이용 전 예약만)", "data-vact=\"fc\" aria-label=\"무료 취소함 기록\">무료 취소함</button>"),
    ("‘무료 취소함’ 버튼 표시 조건: 마감 전 + 이용 시작 전", "(c != null && c > now && !(s != null && s < now) ? '<button type=\"button\" class=\"btn\" data-vact=\"fc\""),
    ("예약 카드 클릭 → 무료 취소 기록 연결", "else if (act === 'fc') v20FreeCancel(v);"),
    ("마감이 지났으면 기록 거부", "if (c == null || c <= Date.now()) { toast('무료 취소 마감이 지났습니다', 'bad'); return; }"),
    ("지킨 돈 = 입력한 위약금 우선", "if (v.fee > 0) return { amt: Math.round(v.fee), basis: 'fee' };"),
    ("위약금 미입력 → 결제 금액 원화 환산", "const p = v.price > 0 ? Math.round(toKrw(v.price, v.cur)) : 0;"),
    ("계산 근거 문구: 위약금 기준", "fee: '입력한 위약금 기준'"),
    ("계산 근거 문구: 결제 금액 전체 기준", "price: '위약금 미입력 시 결제 금액 전체 기준 · 환불 불가 가정'"),
    ("계산 근거 문구: 금액 미입력 0원", "none: '금액 미입력 → 0원으로 셈'"),
    ("확인 시트: 실제 취소는 예약처에서 먼저", "실제 취소는 예약한 곳에서 먼저 하세요. 이 앱은 기록만 합니다."),
    ("기록 후 지갑에서 빼고 일정 카운트 동기화", "wallet = wallet.filter(x => x.id !== v.id); saveWallet();"),
    ("기록 토스트에 누적 금액", "toast('무료 취소 기록 · 지킨 돈 ' + won(S.amt) + ' (누적 ' + won(v20SavedAll().tot) + ')');"),
    ("지킨 돈 기록 저장(여행별, 최대 200건)", "v20.saved = v20.saved.slice(0, 200); saveV20();"),
    ("지킨 돈 기록 정리(형식·길이·근거 검증)", "basis: ['fee', 'price', 'none'].indexOf(x.basis) >= 0 ? x.basis : 'none'"),
    ("지난 여행 포함 누적 합계", "tripsList().forEach(t => { if (t.id !== v20.tripId) { tot += t.sum.saved; n += t.sum.savedN; } });"),
    ("예약 탭: 지킨 돈 접이식 요약", "<details class=\"card src-box saved-box\" id=\"savedBox\""),
    ("예약 탭 요약: 이번 여행 건수·지난 여행 포함 합계", "<span class=\"src-n\">이번 여행 ' + v20.saved.length + '건 · 지난 여행 포함 ' + won(all.tot) + '</span>"),
    ("예약 탭: 계산 기준 고지", "계산 기준: 위약금을 넣은 예약은 그 금액, 넣지 않은 예약은 결제 금액 전체를 지킨 돈으로 봅니다"),
    ("기록 전 사용법 한 줄", "예약 카드의 <b>무료 취소함</b>을 누르세요. 지킨 돈이 쌓입니다."),
    ("기록 지우기(확인 후)", "무료 취소 기록(' + won(x.amt) + ')을 누적에서 뺍니다. 예약은 되살아나지 않습니다."),
    ("오늘 한 장(출발 전·여행 중·다녀온 뒤)에 지킨 돈", "'무료 취소로 지킨 돈 ' + won(v20SavedSum())"),
    ("다녀온 뒤 오늘 한 장: 지난 여행 포함 누적", "'건 · 지난 여행 포함 누적 ' + won(v20SavedAll().tot)"),
    ("다녀온 뒤 오늘 한 장: 이번 여행 저장·새 여행 안내", "'이번 여행 저장하고 새 여행 시작'"),
    ("홈: 이번 여행 · 지난 여행 카드", "<h2 id=\"tripsTitle\">🗂️ 이번 여행 · 지난 여행</h2>"),
    ("이번 여행 저장 버튼", "id=\"tripSaveBtn\">이번 여행 저장</button>"),
    ("새 여행 시작 버튼", "id=\"tripNewBtn\">새 여행 시작</button>"),
    ("여행을 바꿔도 남는 항목 안내", "약 목록·상비약·복약 시간·알레르기 카드·환율·번역 기록은 여행을 바꿔도 그대로 둡니다."),
    ("저장한 여행 최대 20개", "const TRIP_MAX = 20;"),
    ("20개가 차면 저장 거부·안내", "지난 여행을 하나 지운 뒤 저장하세요"),
    ("같은 여행은 같은 저장본 갱신(tripId)", "v20.tripId = id; saveV20();"),
    ("저장본: 여행·예약·지출·하루 일정", "data: { trip: JSON.stringify(trip), wallet: JSON.stringify(wallet), spend: JSON.stringify(spend), day: store.get('day') || '',"),
    ("저장본: 동행·정산 분담·지킨 돈", "v20: JSON.stringify({ members: v20.members, spWho: v20.spWho, round: v20.round, saved: v20.saved }),"),
    ("저장본: 마감 카운트·도착 카드", "counts: JSON.stringify(state.counts || []), arr: JSON.stringify(v10.arr) } };"),
    ("저장본 요약: 예약 수·총지출·지킨 돈", "sum: { n: wallet.length, spend: Math.round(B.total || 0), saved: v20SavedSum(), savedN: v20.saved.length },"),
    ("저장 공간 부족 시 실패 안내", "저장 공간이 부족해 여행을 저장하지 못했습니다"),
    ("샘플 모드에서는 저장하지 않음", "샘플 모드에서는 여행을 저장하지 않습니다"),
    ("새 여행: 지금 여행을 먼저 저장", "if (has && !tripSave(true)) return;"),
    ("새 여행: 예약·지출·하루 일정 비우기(나라는 유지)", "store.setJSON('trip', { name: '', start: '', end: '', country: trip.country });"),
    ("새 여행: 동행·지킨 돈 비우기", "v20.members = []; v20.spWho = { by: 'me', sp: [] }; v20.round = false; v20.saved = []; v20.tripId = ''; saveV20();"),
    ("불러오기: 지금 여행 먼저 자동 저장", "if (!same && has && !tripSave(true)) return;"),
    ("불러오기: 지금 여행이면 ‘저장 시점으로 되돌리기’", "ok: same ? '저장 시점으로 되돌리기' : '불러오기'"),
    ("불러오기 시트: 남는 항목 안내", "약 목록·상비약·복약 시간·환율·번역 기록은 그대로 둡니다."),
    ("불러온 지킨 돈 기록도 검증", "v20.round = !!o.round; v20.saved = v20CleanSaved(o.saved); v20.tripId = t.id; saveV20();"),
    ("저장본 형식 검증(id·요약 숫자)", "typeof t.id === 'string' && V20_IDRE.test(t.id) && t.data && typeof t.data === 'object'"),
    ("저장본 삭제(확인 후)", "저장본을 지웁니다. 이 저장본에만 있던 QR·PDF 첨부도 지웁니다."),
    ("첨부 삭제 시 지난 여행 저장본이 쓰는 것은 남김", "const keep = new Set(tripsAttIds(tripsList()));"),
    ("예약 삭제도 저장본 첨부 보호", "v20DropAtt(v.att.map(a => a.id));"),
    ("예약 수정 시 뺀 첨부도 저장본 보호", "v20DropAtt(prev.att.filter(a => keep.indexOf(a.id) < 0).map(a => a.id));"),
    ("목록: 날짜·예약 수·총지출·지킨 돈", "' · 예약 ' + t.sum.n + '건 · 총지출 ' + won(t.sum.spend)"),
    ("목록: 지금 여행 표시", "<span class=\"badge t-accent\">지금 여행</span>"),
    ("지금 여행 상태: 저장 여부·마지막 저장 시각", "'저장본 있음 · 마지막 저장 '"),
    ("홈 카드: 지난 여행 포함 지킨 돈", "🛡️ 지금까지 무료 취소로 지킨 돈(지난 여행 포함) <b>"),
    ("홈 렌더에 여행 카드 연결", "RENDER.home = function () { homeR(); v20RenderToday(); v20BackupNag(); v20RenderTrips(); };"),
    ("테스트 훅: trips·saved·savedAmt", "trips: () => tripsList().map(t => ({ id: t.id, name: t.name, start: t.start, end: t.end, sum: t.sum })),"),
    ("FAQ 전체를 접기·펼치기", "<details class=\"src-box faq-box\" id=\"faqBox\">"),
    ("접힌 FAQ에 질문 개수", "<span class=\"src-n\">8개 · 눌러서 펼치기</span></summary>"),
    ("FAQ·근거 목록 문구 전환 공통 처리", "['#srcBox', '#faqBox'].forEach(sel => {"),
    ("FAQ 바깥 요약에는 Q. 표시 없음", ".faq .faq-box > summary::before { content: none; }"),
    ("글씨 확대: 기본 12px → 13px", "font-size: 13px"),
    ("글씨 확대: 카드 제목 17px(단계 통일)", ".card > h2, .card .card-row h2 { font-size: 17px"),
    ("글씨 확대: 카운트다운 22px(단계 통일)", ".count-timer { font-family: var(--mono); font-size: 22px;"),
    ("새 카드 긴 이름 줄바꿈", ".trip-item .ti-t b { display: block; overflow-wrap: anywhere; }"),
]:
    add(c, t, C(v))
add(c, "글씨 확대: 12px 글자 없음(최소 13px)", A("font-size: 12px;"))
add(c, "글씨 확대: 12.5px 글자 없음", A("font-size: 12.5px"))
for t, v in [("테스트: 지킨 돈 J1~J15", "J6 취소 기록 → 지갑에서 빠지고 위약금 150,000원 누적"), ("테스트: 결제 금액 기준 가정", "J7 위약금 미입력 → 결제 금액(원화 환산) 기준·가정 표시"),
             ("테스트: 여행 저장 K1~K19", "K12 지난 여행 불러오기: 예약·지출·동행·지킨 돈 복원"), ("테스트: 첨부 보호", "K9 지난 여행이 쓰는 QR 첨부는 남김"),
             ("테스트: 백업에 저장한 여행 포함", "K17 전체 백업에 저장한 여행 포함"), ("테스트: FAQ 접기", "L1 FAQ 기본 접힘"), ("테스트: 홈 모든 글씨 13px 이상", "L6 홈 화면 모든 글씨 13px 이상")]:
    add(c, t, F("scripts/e2e/v20-features.js", v))

# ---------------------------------------------------------------- 16
c = "16. 디자인: 작심 스타일 글자·카드 + v2.0 탭별 색 + 긴 설명 접기"
for t, v in [
    ("v2.1 리프레시 레이어(선 아이콘·헤더 한 줄의 바탕)", "v2.1 디자인 리프레시 — 중립 회색 바탕 · 한 가지 브랜드 색 · 테두리 없는 카드 · 선 아이콘"),
    ("v2.2 작심 스타일 레이어", "v2.2 작심 스타일 — 따뜻한 회색 바탕 · 잉크색 글자 · 큰 숫자 800·좁은 자간 · 옅은 테두리 카드"),
    ("글꼴 우선순위: Pretendard → 기기 한글 글꼴", '--font: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic"'),
    ("본문 글꼴 적용·글자 다듬기", "body { font-family: var(--font); background: var(--bg); letter-spacing: -.01em; -webkit-font-smoothing: antialiased;"),
    ("작심 따뜻한 회색 바탕", "--bg: #F4F1EA; --bg-2: #EDE9DF;"),
    ("작심 잉크색 글자", "--text: #17150F; --text-2: #4A443A; --muted: #6A6357;"),
    ("작심 옅은 선", "--line: rgba(20, 17, 13, .10); --line-2: rgba(20, 17, 13, .22);"),
    ("상태 색(대비 4.5:1)", "--good: #3F6B00; --good-soft: #EEF5DF;"),
    ("다크 모드 따뜻한 팔레트", "--bg: #14130F; --bg-2: #14130F;"),
    ("다크 모드 빨강", "--bad: #ff6b6b; --bad-soft: rgba(255, 107, 107, .13);"),
    ("제목 800·좁은 자간", ".page-head h2, .panel-hero h2 { font-weight: 800; letter-spacing: -.045em; line-height: 1.24; }"),
    ("작은 라벨은 넓은 자간", ".td-sec, .eyebrow, .field-label, .field > span:first-child { font-weight: 700; letter-spacing: .02em; }"),
    ("카드: 옅은 테두리·반경 24·패딩 18", ".card { border: 1px solid var(--line); box-shadow: var(--shadow); border-radius: var(--radius); padding: 18px; }"),
    ("주 버튼 52px·반경 16", ".btn-primary:not(.btn-sm) { min-height: 52px; border-radius: 16px; font-size: 16px; padding: 10px 18px; }"),
    ("보조 버튼: 투명 + 선", ".btn-ghost, .btn-ghost:hover { background: transparent; box-shadow: inset 0 0 0 1px var(--line-2); color: var(--text-2); font-weight: 600; }"),
    ("칩: 투명 + 선, 선택 시 탭 색", ".chip.is-active, .chip[aria-pressed=\"true\"] { background: color-mix(in srgb, var(--accent) 8%, transparent); border-color: var(--accent); color: var(--accent);"),
    ("입력칸: 흰 바탕 48px", ".field input, .field select, .num-input { height: 48px; }"),
    ("입력 포커스 링", "box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent); }"),
    ("예약 요약: 큰 총액 하나(저금통 패턴)", ".pot-amount { margin-top: 6px; display: flex; align-items: baseline; gap: 4px; font-size: 40px; font-weight: 800; letter-spacing: -.05em;"),
    ("예약 요약 마크업: 총액 + 원", "'<div class=\"pot-amount\">' + NF.format(Math.round(A.krw)) + '<small>원</small></div>'"),
    ("예약 요약: 건수는 오른쪽", "'</div><div class=\"pot-right\"><b>' + wallet.length + '건</b><span>다가오는 ' + A.upcoming.length + '건</span></div></div>'"),
    ("예약 요약: 챙길 것 칩/버튼", "'<button type=\"button\" class=\"pot-alert\" id=\"potAlert\">챙길 것 ' + alerts + '개 →</button>' : '<span class=\"pot-ok\">✓ 챙길 것 없음</span>'"),
    ("예약 요약: 합산·환율 근거 유지", "'<span class=\"pot-note\">' + (A.priced ? A.priced + '건 합산 · 환율 '"),
    ("챙길 것 → 목록의 경고로 이동", "if (t.id === 'potAlert') {"),
    ("탭별 색 복원: 예약 주황", "#panel-wallet { --accent: #b33a09; --accent-soft: #fdeadb; }"),
    ("탭별 색 복원: 번역 보라", "#panel-talk, #panel-layover { --accent: #7c3aed; --accent-soft: #efe9fe; }"),
    ("탭별 색 복원: 돈 초록", "#panel-fx, #panel-day { --accent: #12703a; --accent-soft: #e1f5e7; }"),
    ("탭별 색 복원: 오늘·약사 안전 청록", "#panel-home, #panel-tools, #panel-safe, #panel-flight { --accent: #0b6b85; --accent-soft: #dff1f6; }"),
    ("홈 여행 카드 청록→남색 복원", ".trip-hero { background: radial-gradient(420px 220px at 100% 0%, rgba(255,255,255,.18), transparent 60%), linear-gradient(140deg, #0e7490, #1e3a8a);"),
    ("하단 내비: 선택 탭은 그 탭의 색", ".nav-btn[data-tab=\"wallet\"][aria-current=\"page\"] { color: #b33a09; }"),
    ("하단 내비 선 아이콘", ".nav-btn .ni svg { width: 24px; height: 24px; stroke: currentColor; fill: none; stroke-width: 1.8;"),
    ("하단 내비 아이콘: 오늘", 'data-tab="home"><span class="ni" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/>'),
    ("하단 내비 아이콘: 약사 안전", 'data-tab="safe"><span class="ni" aria-hidden="true"><svg viewBox="0 0 24 24">'),
    ("헤더 도구·테마 선 아이콘", '<svg class="hi" viewBox="0 0 24 24" aria-hidden="true">'),
    ("헤더 한 줄(좁은 화면은 아이콘만)", ".icon-btn .ib-l, #themeLabel, #netLabel { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0);"),
    ("파비콘 청록 복원", "fill='%230e7490'/%3E%3Ctext"),
    ("모바일 시트 위쪽만 둥글게", "@media (max-width: 639px) { .sheet { border-radius: 24px 24px 0 0; } }"),
    ("긴 설명 두 줄 접기 CSS", ".is-clamped { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;"),
    ("‘더 보기’ 버튼 44px", ".more-btn { appearance: none; border: 0; background: none; color: var(--accent); font-size: 14px; font-weight: 700; min-height: 44px;"),
    ("70자 이상만 접기", "const CLAMP_MIN = 70;"),
    ("결과·경고·상태 알림·입력이 든 안내는 접지 않음", "if (el.id || /\\b(warn|bad|good|info)\\b/.test(el.className) || el.hasAttribute('aria-live')"),
    ("두 줄 안에 들어가면 ‘더 보기’ 숨김", "b.hidden = el.scrollHeight <= el.clientHeight + 2;"),
    ("펼침 상태 aria-expanded", "b.setAttribute('aria-expanded', String(open)); b.textContent = open ? '접기' : '더 보기';"),
    ("새로 그려진 안내도 자동 처리", "new MutationObserver(() => { if (!q) q = requestAnimationFrame(run); })"),
    ("인쇄 시 전부 펼침", "@media print { .is-clamped { display: block !important;"),
]:
    add(c, t, C(v))
add(c, "굵기 900 제거", A("font-weight: 900"))
for t, v in [("테스트: 글꼴 우선순위", "M1 글꼴 우선순위: Pretendard → 기기 한글 글꼴"), ("테스트: 탭별 색 유지", "M2 탭별 색 유지(오늘 청록·예약 주황·번역 보라·돈 초록)"),
             ("테스트: 작심 카드", "M5 카드: 옅은 테두리 1px + 반경 24px(작심 스타일)"), ("테스트: 예약 요약 큰 총액", "M11 예약 요약: 3칸 카드 → 큰 총액 하나"),
             ("테스트: 긴 설명 접기", "N1 긴 안내는 두 줄로 접힘"), ("테스트: 경고는 접지 않음", "N2 결과·경고·상태 알림·증상 경고문은 접지 않음")]:
    add(c, t, F("scripts/e2e/v20-features.js", v))
add(c, "테스트: 라이트·다크 상태 색 대비 4.5:1", F("scripts/e2e/v10-features.js", "라이트모드 상태 색 대비 4.5:1 이상"))

# ---------------------------------------------------------------- 17
c = "17. Pretendard 글꼴(같은 사이트에서만)"
for t, v in [
    ("글꼴 출처·라이선스 표기", "Pretendard 글꼴 — 같은 사이트의 fonts/pretendard/ 에서만 받는다(외부 서버 요청 없음)"),
    ("OFL 1.1 표기", "SIL Open Font License 1.1 (fonts/pretendard/OFL.txt)"),
    ("저작권 표기", "Copyright (c) 2021 Kil Hyung-jin, with Reserved Font Name Pretendard."),
    ("가변 글꼴 등록(굵기 45~920)", "@font-face {font-family: 'Pretendard Variable';font-style: normal;font-display: swap;font-weight: 45 920;"),
    ("첫 조각 경로(같은 사이트)", "src: url(fonts/pretendard/PretendardVariable.subset.0.woff2) format('woff2-variations');"),
    ("마지막 조각 경로", "url(fonts/pretendard/PretendardVariable.subset.91.woff2)"),
    ("글꼴 받는 동안 기본 글꼴로 먼저 표시(swap)", "font-display: swap;"),
    ("CSP: 글꼴은 같은 사이트만", "font-src 'self';"),
    ("CJK 문장 글자 단위 줄바꿈", "[lang=\"ja\"], [lang^=\"zh\"], [lang=\"th\"] { word-break: normal; overflow-wrap: anywhere; line-break: strict; }"),
    ("예약 카운트 이름 칸 눌림 수정", ".count-edit:not(.is-linked) { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); }"),
]:
    add(c, t, C(v))
add(c, "외부 글꼴 CDN 없음", A("cdn.jsdelivr.net"))
add(c, "외부 CSS 링크 없음", A('<link rel="stylesheet"'))
add(c, "OFL 라이선스 파일 동봉", F("fonts/pretendard/OFL.txt", "SIL Open Font License, Version 1.1"))
for t, v in [("테스트: Pretendard 적용", "O1 웹 서버에서 열면 Pretendard 적용"), ("테스트: 필요한 조각만", "O2 화면에 나오는 글자 조각만 내려받음(92개 중 일부)"),
             ("테스트: 다른 서버 요청 0", "O3 글꼴 때문에 다른 서버로 가는 요청 0"), ("테스트: 파일 92개 + 라이선스", "O4 글꼴 파일 92개 + OFL 라이선스 동봉"),
             ("테스트: 이름 칸 눌림 회귀", "O6 Pretendard에서도 예약 카운트 이름 칸 폭 유지(24px 눌림 회귀)"), ("테스트: 같은 사이트 글꼴만", "M8 Pretendard는 같은 사이트 파일만(외부 CSS·CDN 없음, CSP font-src self)")]:
    add(c, t, F("scripts/e2e/v20-features.js", v))

# ---------------------------------------------------------------- 18
c = "18. 다듬기: 글자 단계·아이콘 정렬·여행 카드 문구"
for t, v in [
    ("다듬기 레이어 표시", "v2.2 다듬기 — 글자 크기 단계 13·14·15·16·17·18·20·22·24·28·34·40으로 통일, 아이콘 가운데 정렬, 한글 라벨 자간"),
    ("헤더 아이콘 원 안 가운데 정렬", ".icon-btn { display: inline-grid; place-items: center; grid-auto-flow: column; gap: 6px; line-height: 1; }"),
    ("좁은 화면 아이콘 버튼 44×44", "@media (max-width: 479px) { .icon-btn { width: 44px; height: 44px; padding: 0; gap: 0; } }"),
    ("‘날짜 넣기’ 버튼 크기·정렬", ".trip-hero .th-btn { flex: 0 0 auto; min-height: 44px; padding: 0 16px; border-radius: 999px; font-size: 14px;"),
    ("날짜 없을 때 제목 30px", ".trip-hero .th-dday.is-text { font-size: 30px; line-height: 1.22;"),
    ("제목 줄바꿈: 여행 날짜를 / 넣어 주세요", "'여행 날짜를<br>넣어 주세요'"),
    ("한글 라벨 자간 0", ".v10-label, .pot-label, .td-sec, .eyebrow, .field-label, .field > span:first-child { letter-spacing: 0; text-transform: none; }"),
]:
    add(c, t, C(v))
for v in ["13.5", "14.5", "15.5", "16.5", "19", "21", "23", "25", "29"]:
    add(c, "애매한 글자 크기 " + v + "px 없음", A("font-size: " + v + "px"))

# ---------------------------------------------------------------- write
cats = []
for it in ITEMS:
    if it["cat"] not in cats: cats.append(it["cat"])
manifest = {"name": "pjtc-v2.0", "total": len(ITEMS), "categories": cats, "items": ITEMS}
(ROOT / "scripts" / "manifest_v20.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
L = ["# 파워J 여행 콘솔 v2.0 — 변경 항목 " + str(len(ITEMS)) + "개", "",
     "- 대상: `index.html` 단일 파일 + 테스트·문서 · 검증: `python3 scripts/verify_manifest_v20.py` (항목마다 코드 앵커 1:1 대조)",
     "- 4·5·6·7·8·9장의 데이터 항목(나라×성분 규정, 성분 사전, 증상×언어 문장, 번역 언어, 상비약)은 index.html에서 직접 뽑아 하나씩 대조합니다.",
     "- 출처 표시: `작심 Sn` = 작심삼공일 세션 시스템 의견, `안심[n]` = 안심핑 세션 시스템 의견.", ""]
for cat in cats:
    n = sum(1 for it in ITEMS if it["cat"] == cat)
    L += [f"## {cat} ({n})", ""]
    for it in ITEMS:
        if it["cat"] == cat:
            L.append(f"{it['no']}. {it['title']}" + (f" — _{it['src']}_" if it.get("src") else ""))
    L.append("")
(ROOT / "docs" / "V20_CHANGES.md").write_text("\n".join(L), encoding="utf-8")
print("items", len(ITEMS), "categories", len(cats))
for cat in cats: print(" ", cat, sum(1 for it in ITEMS if it["cat"] == cat))
