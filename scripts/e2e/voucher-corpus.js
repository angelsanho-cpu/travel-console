/* 예약 확인 메일·문자 표본 30종 — 파서 필드 정확도 측정용
 * 각 예약처의 공개된 확인 메일·문자 서식(항목 이름·날짜 표기·금액 표기)을 본떠 다시 쓴 **합성 표본**입니다.
 * 실제 고객 메일이 아니며, 이름·번호·주소는 모두 가짜입니다. 실제 메일을 익명화해 추가할 때는 같은 형식으로 넣으세요.
 * expect: 맞혀야 하는 값만 적습니다(없는 필드는 채점하지 않음). title은 부분 일치.
 */
module.exports = [
  { id: 'agoda-ko', text: `아고다 예약 확인서
예약 번호: 1658432907
호텔: 신주쿠 그랜드 호텔
주소: 일본 도쿄도 신주쿠구 니시신주쿠 1-2-3
체크인: 2026년 12월 20일 (일) 15:00 이후
체크아웃: 2026년 12월 23일 (수) 11:00 이전
객실: 디럭스 더블룸 1실 · 성인 2명
무료 취소 가능 기한: 2026년 12월 17일 23:59 (현지 시각)
총 결제 금액: ₩ 389,000`,
    expect: { type: 'stay', provider: '아고다', code: '1658432907', sd: '2026-12-20', st: '15:00', ed: '2026-12-23', et: '11:00', cd: '2026-12-17', ct: '23:59', price: 389000, cur: 'KRW', title: '신주쿠 그랜드 호텔' } },

  { id: 'agoda-en', text: `Your booking is confirmed! - Agoda
Booking ID: 1658439911
Hotel Gracery Osaka Namba
Address: 3-2-1 Nanba, Chuo-ku, Osaka
Check-in: December 23, 2026 (from 15:00)
Check-out: December 26, 2026 (until 11:00)
Free cancellation before December 21, 2026 18:00
Total charge: JPY 54,300`,
    expect: { type: 'stay', provider: '아고다', code: '1658439911', sd: '2026-12-23', st: '15:00', ed: '2026-12-26', et: '11:00', cd: '2026-12-21', ct: '18:00', price: 54300, cur: 'JPY', title: 'Gracery Osaka' } },

  { id: 'booking-en', text: `Booking.com
Thanks, Minji! Your booking in Osaka is confirmed.
Confirmation number: 4829.193.551
PIN code: 8812
Hotel Nikko Kansai Airport
Check-in Wednesday, 23 December 2026 (from 15:00)
Check-out Thursday, 24 December 2026 (until 10:00)
You can cancel for FREE until 23:59 on 21 December 2026.
Total price € 132.40`,
    expect: { type: 'stay', provider: '부킹닷컴', code: '4829.193.551', sd: '2026-12-23', st: '15:00', ed: '2026-12-24', et: '10:00', cd: '2026-12-21', ct: '23:59', price: 132.4, cur: 'EUR', title: 'Nikko Kansai' } },

  { id: 'booking-ko', text: `Booking.com 예약 확정
예약 번호: 3917.552.084
숙소명: 난바 오리엔탈 호텔
체크인 2026년 12월 24일 목요일 (15:00부터)
체크아웃 2026년 12월 26일 토요일 (11:00까지)
2026년 12월 22일 23:59까지 무료 취소 가능
총 요금 ¥ 31,200`,
    expect: { type: 'stay', provider: '부킹닷컴', code: '3917.552.084', sd: '2026-12-24', st: '15:00', ed: '2026-12-26', et: '11:00', cd: '2026-12-22', ct: '23:59', price: 31200, cur: 'JPY', title: '난바 오리엔탈 호텔' } },

  { id: 'hotels-en', text: `Hotels.com — Your trip is booked
Itinerary #: 72619043558213
The Peninsula Bangkok
Check-in: Sat, Jan 2, 2027 at 2:00 PM
Check-out: Tue, Jan 5, 2027 at 12:00 PM
Fully refundable until Thu, Dec 31, 2026
Total: THB 18,450.00`,
    expect: { type: 'stay', provider: '호텔스닷컴', code: '72619043558213', sd: '2027-01-02', st: '14:00', ed: '2027-01-05', et: '12:00', cd: '2026-12-31', price: 18450, cur: 'THB', title: 'Peninsula Bangkok' } },

  { id: 'expedia-ko', text: `익스피디아 여행 예약이 완료되었습니다
일정 번호: 73355102847461
호텔 몬토레 삿포로
체크인: 2027년 1월 8일 (금) 15:00
체크아웃: 2027년 1월 11일 (월) 11:00
2027년 1월 6일까지 무료 취소
총액: 412,300원`,
    expect: { type: 'stay', provider: '익스피디아', code: '73355102847461', sd: '2027-01-08', st: '15:00', ed: '2027-01-11', et: '11:00', cd: '2027-01-06', price: 412300, cur: 'KRW', title: '몬토레 삿포로' } },

  { id: 'trip-stay', text: `[Trip.com] 호텔 예약 확정
예약 번호 1128830044129
호텔 이름: 다낭 노보텔 프리미어 한리버
체크인 2026-12-27 14:00 이후
체크아웃 2026-12-30 12:00 이전
무료 취소: 2026-12-25 18:00 이전
결제 금액 KRW 298,400`,
    expect: { type: 'stay', provider: '트립닷컴', code: '1128830044129', sd: '2026-12-27', st: '14:00', ed: '2026-12-30', et: '12:00', cd: '2026-12-25', ct: '18:00', price: 298400, cur: 'KRW', title: '노보텔' } },

  { id: 'trip-flight', text: `Trip.com 항공권 발권 완료
예약 번호: 1408823390012
PNR: XK7Q2M
VJ 881 인천(ICN) → 다낭(DAD)
출발: 2026년 12월 27일 (일) 07:20
도착: 2026년 12월 27일 (일) 10:15
총 금액 KRW 486,200`,
    expect: { type: 'flight', provider: '트립닷컴', code: '1408823390012', sd: '2026-12-27', st: '07:20', ed: '2026-12-27', et: '10:15', price: 486200, cur: 'KRW', title: 'VJ881' } },

  { id: 'airbnb-ko', text: `에어비앤비 예약 확정 — 후쿠오카
확인 코드 HMQ4ZX8KTB
체크인 2027년 1월 15일 (금) 오후 4:00
체크아웃 2027년 1월 18일 (월) 오전 10:00
2027년 1월 10일 오후 4:00 전까지 취소하면 전액 환불됩니다.
총 합계(KRW) ₩512,840`,
    expect: { type: 'stay', provider: '에어비앤비', code: 'HMQ4ZX8KTB', sd: '2027-01-15', st: '16:00', ed: '2027-01-18', et: '10:00', cd: '2027-01-10', ct: '16:00', price: 512840, cur: 'KRW' } },

  { id: 'airbnb-en', text: `Airbnb — Reservation confirmed
Confirmation code: HMT9WQ2RZD
Check-in: Fri, Jan 15, 2027, 3:00 PM
Checkout: Mon, Jan 18, 2027, 11:00 AM
Free cancellation before Jan 10, 2027
Total (USD) $388.20`,
    expect: { type: 'stay', provider: '에어비앤비', code: 'HMT9WQ2RZD', sd: '2027-01-15', st: '15:00', ed: '2027-01-18', et: '11:00', cd: '2027-01-10', price: 388.2, cur: 'USD' } },

  { id: 'yanolja', text: `[야놀자] 예약이 완료되었습니다.
예약번호 : 2612201234567
숙소 : 강릉 세인트존스 호텔
입실 : 2026.12.19 (토) 15:00
퇴실 : 2026.12.20 (일) 11:00
결제금액 : 149,000원
취소 가능 기한 : 2026.12.17 (목) 23:59`,
    expect: { type: 'stay', provider: '야놀자', code: '2612201234567', sd: '2026-12-19', st: '15:00', ed: '2026-12-20', et: '11:00', cd: '2026-12-17', ct: '23:59', price: 149000, cur: 'KRW', title: '세인트존스' } },

  { id: 'yeogi', text: `여기어때 예약 확정 안내
예약번호 2612190098431
숙소명 부산 해운대 그랜드 호텔
체크인 12월 19일(토) 15:00
체크아웃 12월 20일(일) 11:00
결제금액 168,000원`,
    expect: { type: 'stay', provider: '여기어때', code: '2612190098431', sd: '2026-12-19', st: '15:00', ed: '2026-12-20', et: '11:00', price: 168000, cur: 'KRW', title: '해운대 그랜드 호텔' } },

  { id: 'ke-eticket', text: `대한항공 전자항공권 확인증
예약번호 (Booking Reference): KXQZPL
항공권 번호: 180-2398817264
KE 703  인천(ICN) → 도쿄/나리타(NRT)
출발 2026년 12월 20일 09:05
도착 2026년 12월 20일 11:30
운임 합계 KRW 612,400`,
    expect: { type: 'flight', provider: '대한항공', code: 'KXQZPL', sd: '2026-12-20', st: '09:05', ed: '2026-12-20', et: '11:30', price: 612400, cur: 'KRW', title: 'KE703' } },

  { id: 'oz-en', text: `ASIANA AIRLINES e-Ticket Itinerary
Booking Reference: QWERTY
OZ 112 Seoul/Incheon (ICN) - Tokyo/Narita (NRT)
Departure: 20DEC26 09:00
Arrival: 20DEC26 11:25
Total Amount: KRW 548,000`,
    expect: { type: 'flight', provider: '아시아나항공', code: 'QWERTY', sd: '2026-12-20', st: '09:00', et: '11:25', price: 548000, cur: 'KRW', title: 'OZ112' } },

  { id: 'jeju', text: `[제주항공] 예약이 완료되었습니다.
예약번호: J7K2QP
가는 편 7C1102 김포 → 제주
2026.12.19(토) 08:10 출발 / 09:20 도착
총 결제금액 89,800원`,
    expect: { type: 'flight', provider: '제주항공', code: 'J7K2QP', sd: '2026-12-19', st: '08:10', price: 89800, cur: 'KRW', title: '7C1102' } },

  { id: 'jinair', text: `진에어 항공권 구매 완료
예약번호 LJ8R4T
LJ 201 인천 ICN → 오사카/간사이 KIX
출발일시 2026-12-23 08:30
도착일시 2026-12-23 10:10
결제금액 KRW 233,600`,
    expect: { type: 'flight', provider: '진에어', code: 'LJ8R4T', sd: '2026-12-23', st: '08:30', et: '10:10', price: 233600, cur: 'KRW', title: 'LJ201' } },

  { id: 'tway', text: `티웨이항공 예약 확정
예약번호 : TW3M9K
TW 291 인천(ICN) - 후쿠오카(FUK)
출발 2027년 1월 15일(금) 10:25 / 도착 11:45
총 운임 198,500원`,
    expect: { type: 'flight', provider: '티웨이항공', code: 'TW3M9K', sd: '2027-01-15', st: '10:25', price: 198500, cur: 'KRW', title: 'TW291' } },

  { id: 'peach', text: `Peach Aviation — Booking confirmation
Reservation number: PKX8QW
MM 702 Osaka(Kansai) KIX → Seoul(Incheon) ICN
Date: 26 Dec 2026  Departure 18:35  Arrival 20:30
Total ¥ 18,990`,
    expect: { type: 'flight', provider: '피치항공', code: 'PKX8QW', sd: '2026-12-26', st: '18:35', price: 18990, cur: 'JPY', title: 'MM702' } },

  { id: 'korail', text: `[코레일] 승차권 발권 안내
2026년 12월 19일(토) 서울→부산 KTX 101
07:00 출발 → 09:39 도착 / 5호차 12A
승차권번호 82012-1219-10101-23
결제금액 59,800원`,
    expect: { type: 'train', provider: '코레일', code: '82012-1219-10101-23', sd: '2026-12-19', st: '07:00', price: 59800, cur: 'KRW', title: '서울→부산' } },

  { id: 'srt', text: `[SRT] 예매가 완료되었습니다
수서→부산 SRT 305
2026.12.19(토) 06:00 출발 08:31 도착
7호차 9B
예약번호 3301-2612-1900-47
결제금액 52,900원`,
    expect: { type: 'train', provider: 'SRT', code: '3301-2612-1900-47', sd: '2026-12-19', st: '06:00', price: 52900, cur: 'KRW', title: '수서→부산' } },

  { id: 'tmoney-bus', text: `[티머니 고속버스] 예매 완료
동서울 → 강릉
2026.12.19(토) 07:30 출발
우등 21번 좌석
예매번호 2612-1907-3021-88
결제금액 23,100원`,
    expect: { type: 'bus', provider: '고속버스', code: '2612-1907-3021-88', sd: '2026-12-19', st: '07:30', price: 23100, cur: 'KRW', title: '동서울→강릉' } },

  { id: 'bustago', text: `[버스타고] 승차권 예매 안내
출발: 12/19(토) 08:00 대전복합터미널
도착: 서울경부터미널
예매번호 B2612198812
결제금액 13,600원`,
    expect: { type: 'bus', provider: '고속버스', code: 'B2612198812', sd: '2026-12-19', st: '08:00', price: 13600, cur: 'KRW' } },

  { id: 'jr-smartex', text: `【スマートEX】予約が完了しました
JR東海 のぞみ 23号
2026年12月21日 東京 9:30発 → 新大阪 11:57着
7号車 12番E席
予約番号 2041
お支払い金額 14,720円`,
    expect: { type: 'train', provider: 'JR', code: '2041', sd: '2026-12-21', st: '09:30', price: 14720, cur: 'JPY' } },

  { id: 'willer', text: `WILLER EXPRESS — Booking Confirmation
Reservation No.: W26122188341
Tokyo (Shinjuku) → Kyoto Station
Departure: 2026/12/21 22:40
Arrival: 2026/12/22 07:30
Total: JPY 6,800`,
    expect: { type: 'bus', code: 'W26122188341', sd: '2026-12-21', st: '22:40', ed: '2026-12-22', et: '07:30', price: 6800, cur: 'JPY' } },

  { id: '12go', text: `12Go — Booking confirmed
Booking ID: 12G-88213904
Bangkok → Chiang Mai, VIP bus
Departure: 3 Jan 2027, 19:30
Arrival: 4 Jan 2027, 06:45
Total paid: THB 1,250.00`,
    expect: { type: 'bus', provider: '12Go', code: '12G-88213904', sd: '2027-01-03', st: '19:30', ed: '2027-01-04', et: '06:45', price: 1250, cur: 'THB' } },

  { id: 'klook', text: `[클룩] 예약이 확정되었습니다
유니버설 스튜디오 재팬 1일 입장권
예약 번호: KLK8823019
이용일: 2026년 12월 24일
결제 금액: ₩ 112,300
이용일 3일 전까지 무료 취소 가능`,
    expect: { type: 'ticket', provider: '클룩', code: 'KLK8823019', sd: '2026-12-24', price: 112300, cur: 'KRW' } },

  { id: 'kkday', text: `KKday 주문 확인
주문번호: 26KK1204998
교토 아라시야마 반나절 투어
이용일 2026-12-22 08:30 집합
총 결제금액 KRW 64,500
무료 취소: 2026-12-20 23:59까지`,
    expect: { type: 'ticket', provider: 'KKday', code: '26KK1204998', sd: '2026-12-22', st: '08:30', cd: '2026-12-20', ct: '23:59', price: 64500, cur: 'KRW' } },

  { id: 'myrealtrip', text: `마이리얼트립 예약 확정
예약번호 MRT-2612-44819
오사카 주유패스 1일권
이용일 2026년 12월 25일
결제금액 42,000원`,
    expect: { type: 'ticket', provider: '마이리얼트립', code: 'MRT-2612-44819', sd: '2026-12-25', price: 42000, cur: 'KRW' } },

  { id: 'rentalcar', text: `Rentalcars.com — Booking confirmed
Reference: 718823445
Pick-up: Naha Airport, Okinawa — 2027-01-20 10:00
Drop-off: Naha Airport, Okinawa — 2027-01-23 18:00
Free cancellation up to 48 hours before pick-up
Total price: JPY 24,300`,
    expect: { type: 'car', code: '718823445', sd: '2027-01-20', st: '10:00', ed: '2027-01-23', et: '18:00', price: 24300, cur: 'JPY' } },

  { id: 'vn-hotel', text: `Agoda booking confirmation
Booking ID 1658877120
Hanoi La Siesta Hotel & Spa
Check-in: 28 Dec 2026
Check-out: 30 Dec 2026
Total: 3.450.000 ₫`,
    expect: { type: 'stay', provider: '아고다', code: '1658877120', sd: '2026-12-28', ed: '2026-12-30', price: 3450000, cur: 'VND', title: 'La Siesta' } }
];
