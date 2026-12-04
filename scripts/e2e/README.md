# E2E 테스트 (Playwright · Chromium)

빌드 없이 `index.html`을 `file://`로 열어 확인합니다. Playwright가 설치된 환경에서:

```bash
node scripts/e2e/v04-scenarios.js   # v0.4 시나리오 46개 (스크린샷은 OS 임시 폴더 pjtc-shots/)
node scripts/e2e/v032-fixes.js      # 피클 v0.3.2 결함 F1~F14 회귀 25개
python3 scripts/verify_manifest.py  # v0.3 212항목 1:1 대조
node scripts/e2e/v041-features.js     # v0.4.1 신규 기능 34개
node scripts/e2e/parser-accuracy.js   # 바우처 파서 필드 정확도 (개발 표본 30)
node scripts/e2e/parser-accuracy.js --holdout   # 처음 보는 표본 12 (과적합 점검)
```

표본(`voucher-corpus.js`, `voucher-holdout.js`)은 각 예약처 확인 메일 서식을 본뜬 **합성 표본**입니다. 실제 메일을 익명화해 같은 형식으로 추가하세요.
