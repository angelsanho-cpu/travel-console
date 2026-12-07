# 우리 집안일 맞춤도

두 사람이 집안일 25개에 각각 "누가 하나"를 답하고, 서로의 기억이 얼마나 맞는지 보는 한 파일짜리 페이지예요.

- 파일: `chores/index.html` (CDN 없음, 서버 저장 없음, 답은 링크 주소에만 담김)
- 링크 형식: `#t2-<25자리>` 초대, `#r2-<A>-<B>` 결과. 저장 키는 `chores.v2.*`
- 결과: 커플 유형 6종 + 각자 4글자 유형(L/G Lead·Give 앞장·맡김, M/H Mind·Hand 머리·손, T/S Together·Split 같이·나눔, P/F Proud·Fair 뿌듯·공정) + 궁합
- 혼자 답을 마치면 내 유형(앞 3글자)과 찰떡·티격태격 짝을 먼저 보여 줌. 궁합은 캐릭터 4종 × 10쌍 별점(COMPAT)
- 아티팩트 판: https://claude.ai/artifact/9PQxCzB2rgDEzsEi4yzqur (그 안에서는 링크가 아티팩트 주소로, 다른 곳에 올리면 그 주소로 만들어짐)

## 고치는 법
1. 이 브랜치에서 `chores/index.html`을 고친다.
2. 로컬 확인: `python3 -m http.server 8767 --bind 127.0.0.1 -d chores` 후 `node scripts/e2e/mobile-matrix.js` (여행 콘솔은 8766 포트)
3. WebKit 확인: `scripts/e2e/webkit-webdriver.js` 맨 위 주석 참고
4. main에 올리면 GitHub Pages 주소 `/travel-console/chores/`에서도 열림
