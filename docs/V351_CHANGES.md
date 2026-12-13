# v3.5.1 — v3.5.0 라이브 킬러 테스트 5건 수정

기준: v3.5.0(1cd686f) 라이브 실측 피드백(2026-12-13). 회귀 테스트: `scripts/e2e/v351-killer.js`

## P0 ① 목적지 단일 소스 (`trip.country` ↔ `#mkCountry`)
- **정본 = 반입 판정 나라(`mkCountryKey()`)**. v3.4.6의 "여행지 우선"을 되돌렸다.
  - `v346LetterDest(ck)`는 판정 나라만 본다.
  - FR일 때는 유럽 방문 나라(`euCountry`)에 따라 `Germany (the Schengen Area)` 같은 식으로 쓴다.
- **판정 나라를 바꾸면** `mkSyncTrip()`이 `trip.country`(FR→EU)·`talk.lang`·`fx.from`을 함께 바꾼다. 그 결과:
  - 긴급 번호·증상→약국 카드 언어·환율 기본 통화가 판정 나라를 따라간다(TH→태국어, US→영어, FR→영어).
  - 예전처럼 `to Japan`·"긴급 번호 일본"·"(일본어)"가 남지 않는다.
- **반대로 홈에서 여행지를 바꾸면** 판정 나라도 따라간다. 정본은 하나다.
- **예전 버전에 저장된 불일치 데이터**에는 `#mkSync` 배너와 "여행지도 ○○(으)로 맞추기" 버튼이 나온다.
- **여행지 표에 없는 나라(인도네시아·UAE)**: 배너로 "긴급 번호·언어는 여행지 기준 그대로"라고 알린다.
- **프랑스어(fr)**: 앱의 번역 문장 데이터에 프랑스어가 아직 없다. 그래서 FR은 유럽 여행지와 같은 **영어**로 전환된다. 프랑스어 문장 세트를 추가하는 일은 별도 작업이다.

## P0 ② 생년월일 1990년 미만 빈칸
- `parseDateStr(value, minY, maxY)`로 연도 가드를 인자로 받게 했다. 기본값은 여행 날짜용 1990~2100이다.
- 생년월일은 새 `parseBirthStr()`(1900~올해, 미래 날짜 거부)로 읽는다.
- `#ltBirth`에 `data-birth`를 붙였다. 칸에서 나갈 때(정규화) 1985년 값이 지워지던 2차 버그도 같이 막았다.
- placeholder는 `예: 1985-03-02`(8자리 19850302도 인식)로 바꿨다.

## P0 ③ 소아 금기 + 미확인 주요 약
- 성분 사전(`MK_ING`)에 `child: {contra, note, src}`를 추가했다.
  - 나라 규정이 아니라 성분 허가사항이라 성분 쪽에 두었다.
  - 판정 카드(👶 한 줄)와 이미지 카드에 **항상** 출력된다.

| 성분 | 소아 | 근거 |
|---|---|---|
| 로페라미드(`lop`, 로프민) | 24개월 미만 금기 · 24개월~7세는 의사·약사 지시로만 · 12시간 이상 무변 시 중지 · 일부 0.25mg 복합제 만 15세 미만 금기 | [의약품안전나라](https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=197800212), [약학정보원](https://www.health.kr/drug/2011112200002) |
| 메클리진(`mec`) | 만 12세 미만 금기(제품에 따라 "12세 이하") | [약학정보원 메클리진](https://common.health.kr/shared/healthkr/pharmreview/메클리진_최종.pdf) |
| 스코폴라민(`sco`, 키미테) | 만 7세 이하 금기 · 어린이용 전문약 전환 예고 | [약학정보원 스코폴라민](https://common.health.kr/shared/healthkr/pharmreview/스코폴라민(scopolamine)(0).pdf) |
| 디멘히드리네이트(`dmh`, 보나링에이) | 금기 연령 미확인 → "소아 주의(신중 투여)"만 | [약학정보원 성분](https://health.kr/drug-info/ingredient/I000975) |

- **슈도에페드린 US·AU 규정 추가.** 확인일은 2026-12이고, 미확인(🟡)이 더는 뜨지 않는다.
  - **US 🟢**: 슈도에페드린만 따로 막는 입국 규정은 공식 출처에서 찾지 못했다. 그래서 일반 의약품 규칙을 적용한다.
    - CBP: 모든 의약품 신고
    - FDA: 원래 포장, 여행 기간 분량
    - 근거: [FDA](https://www.fda.gov/drugs/fda-drug-info-rounds-video/traveling-prescription-medications), [CBP](https://www.cbp.gov/newsroom/national-media-release/travel-tips-ensure-smooth-cbp-processing-experience), [DEA 2026-05](https://www.dea.gov/sites/default/files/2026-05/Traveling%20With%20Medication_5.pdf)
  - **AU 🟡(신고)**: ABF는 슈도에페드린을 "국경 통제 감기약"으로 본다.
    - 원래 포장에 담고, 입국 시 신고하고, 의사 소견서를 챙긴다.
    - **공식 수량 상한은 찾지 못해 숫자를 만들지 않았다.** 제3자 사이트의 "1~2팩"은 쓰지 않았다.
    - 근거: [TGA](https://www.tga.gov.au/products/travelling-medicines-and-medical-devices/entering-australia), [Smartraveller](https://www.smartraveller.gov.au/before-you-go/health/medications), [ABF](https://www.abf.gov.au/newsroom-subsite/Pages/adelaide-arrest-over-alleged-pseudo-import-17-04-2023.aspx)
- 성분 칩에 로페라미드·디멘히드리네이트·메클리진·스코폴라민을 추가했다.
- 상품명 사전 변경:
  - 키미테 → `sco`로 바꿨다.
  - 보나링에이 → `dmh`를 추가했다.
- **메스티놀**: 의약품안전나라·약학정보원 검색에서 같은 이름의 멀미약을 찾지 못했다. 성분을 추측하지 않으려고 상품명 사전에 넣지 않았다. 정확한 제품명을 알려 주면 허가 정보를 확인한 뒤 넣는다.

## P1 ④ 확인서 · 이미지 카드 · 약국 QR
- 확인서 여행 일수:
  - 여행 날짜가 없으면 `__-day` 대신 `during a trip of ____ days`로 쓴다.
  - **여행 일수 칸**(`#ltDays`)을 보여 준다.
  - `#ltWarn`이 비어 있는 칸(여행 일수·생년월일·영문 이름)을 알려 준다.
- 한국어 화면의 영문 노출을 정리했다:
  - `베아제 = digestive enzymes (Bearse)` → `베아제 = 소화효소제 (영문 표기: Bearse · digestive enzymes)`
  - `KO_INN` 사전이 있고, 사전에 없으면 성분군 이름을 쓴다.
- 이미지 카드:
  - 🟢 약마다 반복되던 수량 문장을 빼고 **성분별 1줄 근거**로 바꿨다. 소아 금기 줄도 들어간다.
  - 수량 기준은 카드 아래에 **한 번만** 쓴다.
  - 줄을 '…'로 자르지 않고 접어 쓴다. 칸이 모자라면 남은 약은 "외 N개는 앱에서 확인"으로 넘긴다.
- **약국 QR 바로 진입**: `#rx`, `#rx=TH`(나라 지정), `#safe/import`.
  - 반입 판정과 영문 확인서만 남기고, 약 이름 칸에 커서를 둔다.
  - "전체 기능 보기"를 누르거나 다른 탭으로 가면 해제된다.
- 빈 상태·입력 예시는 `콘서타` 대신 `타이레놀·판콜·지사제`로 바꿨다.

## P2 ⑤ 반복 문구 · 군더더기
- `📷 내 약 사진` 버튼과 안내 문구는 약마다 **접힘 메뉴**(`.mk-myph-more`)에 넣었다. 사진이 있으면 썸네일만 보인다.
- 알레르기(식당) 카드와 약국 성분명 카드는 `#safeFold`로 접었다. 반입 판정 흐름과 분리된다.
- 공항 샤워실 스펙(예시 데이터)은 `#showerFold`로 접었다. 요약에 "예시 데이터 · 확인 필요"를 표시한다.
- 바로가기(`data-anchor`)로 접힌 카드를 가리키면 자동으로 펼친다.
- 환율은 약사 안전 탭에는 없다. 홈의 빠른 환율과 환율 탭에 있어 이번에는 옮기지 않았다.

## 버전
`APP_VER` 3.5.1 · sw.js `v3.5.1` · manifest_v30 VERSION 검사 갱신.
