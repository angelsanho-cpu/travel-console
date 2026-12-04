# E2E 테스트 (Playwright · Chromium)

빌드 없이 `index.html`을 `file://`로 열어 확인합니다. Playwright가 설치된 환경에서:

```bash
node scripts/e2e/v04-scenarios.js   # v0.4 시나리오 46개 (스크린샷은 OS 임시 폴더 pjtc-shots/)
node scripts/e2e/v032-fixes.js      # 피클 v0.3.2 결함 F1~F14 회귀 25개
python3 scripts/verify_manifest.py  # v0.3 212항목 1:1 대조
```
