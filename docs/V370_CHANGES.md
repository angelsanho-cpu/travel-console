# v3.7.0 계정 저장(기기 간 동기화) — 카카오·이메일 로그인 (2026-12-26)

로그인을 넣어 여행 기록을 계정에 저장하고 다른 기기에서 이어 쓸 수 있게 했습니다. **로그인은 선택**이고, 비로그인·오프라인에서는 지금처럼 이 기기 `localStorage`만으로 모든 기능이 그대로 동작합니다.

## 화면
- 홈 아래 **🔐 계정·기기 동기화** 카드(`#accountCard`) — 전체 메뉴 「⚙️ 설정」에도 항목 추가
  - 로그인 전: 카카오로 로그인(기본) · 이메일로 로그인·가입(보조) · 필수 동의 체크(로그인 버튼과 분리) · 약 사진·첨부는 기기에만 안내
  - 카카오톡 등 앱 안 브라우저: 「브라우저로 열기」(`kakaotalk://web/openExternal?url=`) 안내 + 「여기서 그래도 시도」
  - 로그인 후: 로그인 수단·계정 · **마지막 동기화 시각·상태(완료/동기화 중/오류/충돌/오프라인/대기)** · 「지금 동기화」 · 「로그아웃」 · 「회원탈퇴」
  - **되돌리기 보관함**: 「불러오기 전 이 기기 데이터」「덮기 전 계정 데이터」 되돌리기
- `auth/callback.html` + `auth/callback.js` — PKCE(`?code=`) 코드 교환 전용 콜백(인라인 스크립트 0, CSP `script-src 'self'`)
- 푸터·FAQ·FAQPage JSON-LD 문구를 선택 로그인·계정 저장에 맞게 정정

## 동기화 설계
- 대상: `pjtc.v01.*` 문자열 키 전체를 한 덩어리 `{v:1, app:'pjtc', savedAt, client, ls:{...}}` 로
  - 계정 저장 표 **`travel_user_state`** (1계정 1행, `user_id` PK → `auth.users(id)` on delete cascade, `state jsonb`, `state_at`, `client_id`, `rev bigint`, `prev_state jsonb`, `prev_at`, `updated_at` 트리거)
  - **RLS**: 본인 행만 — select/insert/update/delete 모두 `auth.uid() = user_id`. anon·public 은 권한 revoke. (SQL: `supabase/travel_console_v37_sync.sql`, 재실행 안전·백업/롤백 주석)
- 제외 키(기기 전용): `preSample`, `inAppHide`, `fold`, `bkAt`, `review.ask`, `review.done`, `review.mine`. **IndexedDB 첨부(약 사진·QR·PDF)는 동기화하지 않음**(화면에 명시)
- **로컬 우선**: 저장 즉시 이 기기에 쓰고(`store.set/del` 훅), 1.5초 디바운스로 계정에 올림. 오프라인이면 올리지 못한 편집을 이 기기에 두고, 다음에 열거나 「지금 동기화」 때 올림
- **판정(3갈래, 기준 해시 = 마지막으로 맞춘 상태의 해시)**
  1. 계정이 비었으면 → 이 기기 기록을 올림(없으면 올릴 것 없음)
  2. 한쪽만 바뀌었으면(계정 = 기준 해시 → 이 기기 편집 올림 / 이 기기 = 기준 해시 → 계정 기록 내림 / 이 기기가 빈 기기 → 묻지 않고 내림) 자동으로 맞춤
  3. **양쪽 다 다르고 어느 쪽이 새것인지 알 수 없으면 → 조용히 덮지 않는다.** 계정 카드에 양쪽 요약(여행 이름·예약·지출·시각)을 보여 주고 「계정 데이터 불러오기 / 이 기기 데이터로 덮기 / 나중에」를 고르게 함
- **데이터 손실 0**: 
  - 덮기(PATCH)는 조건부 UPDATE(`rev=eq.<내가 본 rev>` → `rev+1`) — 다른 기기가 먼저 저장했으면 0행 → 충돌로 되돌아감
  - PATCH 마다 직전 계정 상태를 `prev_state` 에 보관 + 기기에도 `pjtc:sync:keep-cloud`
  - 불러오기(계정 → 기기) 전 이 기기 상태는 `pjtc:sync:keep-local` 에 보관(빈 기기면 보관 불필요)
  - 되돌리기는 이 기기·계정을 함께 되돌림
- 탭 복귀(`visibilitychange`)·온라인 복귀 때 `rev` 만 확인해 다른 기기 변경을 조용히 내려받음
- 샘플 미리보기(`v10.sample`) 중에는 계정과 맞추지 않음
- 「안전 초기화」(로그인 중)는 이 기기와 계정을 함께 비움(확인 문구에 안내, 직전 계정 상태는 보관)
- 세션: `localStorage['pjtc:auth']`(access·refresh·expires_at·user), PKCE verifier `pjtc:auth:pkce`, 복귀 주소(sessionStorage) `pjtc:authnext` — 같은 사이트 안 주소만 허용. 401 이면 refresh 1회 후 재시도. 만료 임박 시 부팅·복귀 때 갱신
- 버그 수정: `sanitizeState` 가 무료 취소 마감(`state.counts`)의 지갑 연동 표시(`wid`)를 지워 **부팅마다 새 랜덤 id로 다시 만들던** 것 보존 → 부팅 정규화 때문에 동기화가 헛돌지 않게 함
- 해시는 JSON 키 순서·공백을 정규화해 비교

## 회원탈퇴
- `supabase/functions/travel-account-delete/index.ts` (Edge Function)
  - `POST` + `Authorization: Bearer <사용자 JWT>` + `{confirm:'delete'}` → 사용자 확인 → `travel_user_state` 내 행 삭제 → 카카오 unlink(`KAKAO_ADMIN_KEY` 있으면) → `auth.users` 삭제
  - 앱: 2단 확인 시트 → 호출 → 세션·계정 메타 정리, **이 기기 기록은 유지**. 함수 미배포(404)면 「아직 준비 중 · 문의 메일」 안내

## 약관·처리방침
- `privacy.html` (시행 2026-12-26): 계정 정보(로그인 수단·이메일/카카오 식별자·닉네임/프로필 사진·가입·로그인 시각) · 계정에 저장한 여행 기록 · 로그인 세션 · Supabase Auth / Kakao 위탁 · 보관·파기(로그아웃/탈퇴/안전 초기화) · 권리(회원탈퇴) · 안전성 확보 조치 · 바뀐 내용 추가
- `terms.html`: 제4조 (계정과 로그인) 신설(로그인은 선택·만 14세 미만 가입 불가·탈퇴·첨부는 기기에만), 제3조 저장·백업에 계정 동기화 반영
- 실명·약국명 없이 `밍기적약사` 유지

## 버전·캐시·테스트
- `APP_VER 3.7.0`, `sw.js VERSION v3.7.0`(캐시 `pjtc-v3.7.0`), `/auth/` 경로 캐시 우회
- 새 검사 `scripts/e2e/v370-sync.js` (103개): 모의 Supabase(Auth PKCE 검증·RLS·조건부 rev·탈퇴 함수)로 로그인/자동 저장/충돌/되돌리기/로그아웃/탈퇴/인앱/정적 점검
- 버전 기대값을 v3.7.0 으로: `v356`~`v364` E2E, `scripts/manifest_v30.json`(sw), `scripts/manifest_v20.json`(푸터 문구)
- 새 파일: `supabase/travel_console_v37_sync.sql`, `supabase/functions/travel-account-delete/index.ts`, `auth/callback.html`, `auth/callback.js`
