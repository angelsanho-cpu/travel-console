/* 홀드아웃 표본 12종 — 파서를 고친 뒤에 새로 쓴 표본. 이 표본을 보고 파서를 고치지 않습니다(과적합 점검용).
 * 합성 표본이며 이름·번호는 모두 가짜입니다.
 */
module.exports = [
  { id: 'h-agoda-tw', text: `Agoda 예약 확인
예약 ID: 1702299341
타이베이 시먼딩 앰배서더 호텔
체크인 2027년 2월 6일 (토) 15:00
체크아웃 2027년 2월 9일 (화) 12:00
2027년 2월 3일 23:59 이전 무료 취소
최종 결제 금액 NT$ 9,840`,
    expect: { type: 'stay', provider: '아고다', code: '1702299341', sd: '2027-02-06', st: '15:00', ed: '2027-02-09', et: '12:00', cd: '2027-02-03', ct: '23:59', price: 9840, cur: 'TWD', title: '앰배서더' } },

  { id: 'h-booking-sg', text: `Booking.com
Booking confirmation 5521.884.019
Hotel Boss Singapore
Check-in: Friday 12 March 2027, 15:00 – 23:30
Check-out: Monday 15 March 2027, until 11:00
Free cancellation until 11 March 2027 23:59
Price S$ 412.20`,
    expect: { type: 'stay', provider: '부킹닷컴', code: '5521.884.019', sd: '2027-03-12', st: '15:00', ed: '2027-03-15', et: '11:00', cd: '2027-03-11', ct: '23:59', price: 412.2, cur: 'SGD', title: 'Hotel Boss' } },

  { id: 'h-airbusan', text: `[에어부산] 항공권 예약 완료
예약번호 : BX7Q2A
BX 142 부산(PUS) → 후쿠오카(FUK)
2027.02.20(토) 09:30 출발
2027.02.20(토) 10:25 도착
총 결제금액 128,400원`,
    expect: { type: 'flight', provider: '에어부산', code: 'BX7Q2A', sd: '2027-02-20', st: '09:30', ed: '2027-02-20', et: '10:25', price: 128400, cur: 'KRW', title: 'BX142' } },

  { id: 'h-ke-en', text: `Korean Air Itinerary Receipt
Booking Reference: MZPQRT
KE 621 Incheon (ICN) - Manila (MNL)
Depart 05MAR27 19:10 / Arrive 05MAR27 22:20
Total Fare KRW 455,900`,
    expect: { type: 'flight', provider: '대한항공', code: 'MZPQRT', sd: '2027-03-05', st: '19:10', price: 455900, cur: 'KRW', title: 'KE621' } },

  { id: 'h-ktx-app', text: `[코레일톡] 결제 완료
KTX 033 용산→광주송정
2027년 1월 2일(토) 08:15 출발
승차권번호 11202-0102-03311-07
결제금액 46,800원`,
    expect: { type: 'train', provider: '코레일', code: '11202-0102-03311-07', sd: '2027-01-02', st: '08:15', price: 46800, cur: 'KRW', title: '용산→광주송정' } },

  { id: 'h-intercity', text: `[티머니 시외버스] 예매 내역
속초 → 동서울
1/3(일) 17:20 출발
예매번호 3304-0103-1720-12
결제금액 18,900원`,
    expect: { type: 'bus', provider: '고속버스', code: '3304-0103-1720-12', sd: '2027-01-03', st: '17:20', price: 18900, cur: 'KRW', title: '속초→동서울' } },

  { id: 'h-klook-en', text: `Klook — Booking confirmed
Booking reference no.: KLK-77120394
Hong Kong Disneyland 1-Day Ticket
Participation date: 14 Feb 2027
Total HK$ 639.00`,
    expect: { type: 'ticket', provider: '클룩', code: 'KLK-77120394', sd: '2027-02-14', price: 639, cur: 'HKD' } },

  { id: 'h-tripcom-th', text: `Trip.com Hotel Booking Confirmed
Booking No. 1129904417735
Amari Watergate Bangkok
Check-in: Jan 6, 2027 14:00
Check-out: Jan 8, 2027 12:00
Free cancellation before Jan 4, 2027 18:00
Total ฿ 6,380.00`,
    expect: { type: 'stay', provider: '트립닷컴', code: '1129904417735', sd: '2027-01-06', st: '14:00', ed: '2027-01-08', et: '12:00', cd: '2027-01-04', ct: '18:00', price: 6380, cur: 'THB', title: 'Amari' } },

  { id: 'h-yanolja-pension', text: `[야놀자] 예약 완료 안내
예약번호 : 2701160077381
숙소 : 가평 리버뷰 펜션
입실 : 2027.01.16 (토) 15:00
퇴실 : 2027.01.17 (일) 11:00
결제금액 : 210,000원`,
    expect: { type: 'stay', provider: '야놀자', code: '2701160077381', sd: '2027-01-16', st: '15:00', ed: '2027-01-17', et: '11:00', price: 210000, cur: 'KRW', title: '리버뷰 펜션' } },

  { id: 'h-airbnb-pm', text: `Airbnb
Your reservation is confirmed
Confirmation code: HM8XQ2TZ4P
Check-in Sat, Feb 13, 2027 4:00 PM
Checkout Tue, Feb 16, 2027 11:00 AM
Cancel before 3:00 PM on Feb 6 for a full refund.
Total (EUR) €486.75`,
    expect: { type: 'stay', provider: '에어비앤비', code: 'HM8XQ2TZ4P', sd: '2027-02-13', st: '16:00', ed: '2027-02-16', et: '11:00', price: 486.75, cur: 'EUR' } },

  { id: 'h-jejuair-en', text: `Jeju Air booking itinerary
Reservation number: 7CK9TQ
7C 2601 Seoul/Incheon ICN → Bangkok BKK
Departure 2027-01-30 18:05 / Arrival 2027-01-30 22:05
Total amount KRW 302,100`,
    expect: { type: 'flight', provider: '제주항공', code: '7CK9TQ', sd: '2027-01-30', st: '18:05', ed: '2027-01-30', et: '22:05', price: 302100, cur: 'KRW', title: '7C2601' } },

  { id: 'h-vn-bus', text: `Vexere - Xác nhận đặt vé
Mã đặt chỗ / Booking code: VX2701188
Hà Nội → Sa Pa, limousine bus
Departure: 18/01/2027 22:00
Total: 450.000 ₫`,
    expect: { type: 'bus', code: 'VX2701188', price: 450000, cur: 'VND' } }
];
