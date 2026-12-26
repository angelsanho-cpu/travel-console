# v3.7.2 — 상단 헤더 로그인 버튼 (2026-12-26)

첫 화면을 로그인 벽으로 막지 않고, 재방문자가 바로 로그인할 수 있게 **상단 헤더 오른쪽에 작은 「로그인」 버튼 1개**를 달았습니다. 로그인·동기화 동작(카카오 PKCE·이메일·RLS)은 바꾸지 않았습니다.

## 1. 헤더 로그인 버튼
- `#hdAuth` — `.head-chips` 맨 오른쪽(검색 · 전체 다음), 아웃라인 알약(보조 톤) · 44px · 글씨 14px. 390px에서 폭 58px.
- 누르면 기존 **계정·기기 동기화 카드(`#accountCard`)** 를 그대로 연다 — `data-go="home" data-anchor="accountCard"` 로 기존 이동 함수(`go`)·기존 로그인 UI(`syAcctHtml`: 동의 체크 · 카카오로 로그인 · 이메일로 로그인·가입)를 재사용합니다. 새 로그인 로직 없음.
- 다른 탭에서 눌러도 홈 탭으로 와서 계정 카드가 열리고 화면 안으로 스크롤됩니다(기존 「전체 → 계정·기기 동기화」와 같은 길).
- 로그인한 상태면 버튼이 **「계정」** 으로 바뀌고(`syPaint` → `syPaintHeadAuth`, `is-on` 색), 누르면 계정 카드(계정 · 지금 동기화 · 로그아웃 · 회원탈퇴)가 열립니다.
- **숨김**: `p-only`(동행 P카드)·`rx-mode`(약국 QR 집중)·`print`(인쇄)·`share-only` 에서는 기존처럼 `.app-head`(또는 `.head-chips`)가 숨겨져 버튼도 보이지 않습니다. 새로 넣은 조건문 없음.

## 2. 버전·캐시
- `APP_VER '3.7.2'`, 헤더 `brand-ver` · 푸터 `footVer` v3.7.2, `sw.js VERSION 'v3.7.2'`(캐시 `pjtc-v3.7.2`), `auth/callback.html` 스크립트 `callback.js?v=372`.
- 새 기능 안내에 `— v3.7.2 —` 항목 추가.
- 버전 기대값 갱신: `v357-escape`~`v364-review-mine-consent`, `v370-sync`, `v371-p0`, `scripts/manifest_v30.json`.
- `v366-menu.js` [2] 상단 버튼 기대값: 검색·전체 2개 → 검색·전체·로그인 3개.
- privacy.html · terms.html 은 내용 변경이 없어 그대로(개정 v3.7.1 표시 유지). DB 마이그레이션·Edge Function 변경 없음.

## 3. 검사
- 새 검사 `scripts/e2e/v372-header-login.js` (28개): 헤더 위치·크기·글씨·넘침(390/360/320) · 누르면 계정 카드가 열림(홈·다른 탭) · 로그인 상태에서 「계정」 · p-only/rx/인쇄/share-only 숨김 · 버전 v3.7.2.
- `node scripts/test_all.js` — 정적 8종 + E2E 전체(CI).
