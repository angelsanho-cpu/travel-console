# E2E 테스트 (Playwright · Chromium)

빌드 없이 `index.html`을 `file://`로 열어 확인합니다. Playwright가 설치된 환경에서:

```bash
node scripts/e2e/v20-features.js     # v2.0 기능 220개 (번역 서버는 route 모의 응답 · 실제 외부 요청 0)
python3 scripts/verify_manifest_v20.py   # v2.0 변경 787항목 1:1 대조
node scripts/e2e/v04-scenarios.js   # v0.4 시나리오 46개 (스크린샷은 OS 임시 폴더 pjtc-shots/)
node scripts/e2e/v032-fixes.js      # 피클 v0.3.2 결함 F1~F14 회귀 25개
python3 scripts/verify_manifest.py  # v0.3 212항목 1:1 대조
node scripts/e2e/v041-features.js     # v0.4.1 신규 기능 34개
node scripts/e2e/parser-accuracy.js   # 바우처 파서 필드 정확도 (개발 표본 30)
node scripts/e2e/parser-accuracy.js --holdout   # 처음 보는 표본 12 (과적합 점검)
```

표본(`voucher-corpus.js`, `voucher-holdout.js`)은 각 예약처 확인 메일 서식을 본뜬 **합성 표본**입니다. 실제 메일을 익명화해 같은 형식으로 추가하세요.


## v2.0 메모

- 하단 내비가 `오늘·예약·약사 안전·번역·돈`으로 바뀌어, 이전 테스트의 `.nav-btn[data-tab="tools"]`는 헤더 `#toolsBtn`(도구 모음) 또는 `.nav-btn[data-tab="safe"]`(복약 시차·알레르기)로 바꿨습니다.
- 시간대 회귀: `TZ=UTC`, `TZ=America/Los_Angeles`로 같은 묶음을 다시 돌립니다(Chromium이 TZ 환경 변수를 따릅니다).
- 이전 manifest 항목 중 v2.0에서 의도적으로 바뀐 것은 `scripts/superseded_v20.json`의 대체 검사로 확인합니다.
