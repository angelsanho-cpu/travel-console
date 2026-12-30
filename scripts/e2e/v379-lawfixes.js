/* v3.7.9 의약품 반입 법령 오판 교정 회귀 테스트 (2026-12-31)
   원문 대조: reports/2026-12-31-travel-console-law-audit.md
   [1] P0 성분 추가 — 알릴이소프로필아세틸우레아(EVE 등)·브롬바레릴우레아 (KR 향정 🔴 · AU Schedule 10 🔴 · JP 🟢)
   [2] P0 한국 덱스트로메토르판 = 향정(별표6 65호) — 6병 규칙 대상 아님
   [3] P0 미국 규제약물 최대 50 dosage units · FDA 90일분 공식 허용(경험칙 아님)
   [4] P0 태국 마약 2·3류 최대 90일분 + 출국 15일 전 FDA 허가 · 향정 30일분/31~90일
   [5] P0 UAE 규제약물 최대 3개월분 · EDE 선택·무료·1근무일 · ede.gov.ae
   [6] P1 일본 — 인슐린 형태 조건 · 트라마돌/디히드로코데인/에페드린/DXM · 향정 표 수치
   [7] P1 공식 링크 교체(404/504) · 새로 확인된 나라(ID·PH·SG) · KR 마약·향정 제외 한 줄
   [8] 확인일 2026-12-31 · footer · japan-medicine 44종 재생성
   [9] P2 레거시 약 반입 점검 카드 = MED_RULES.JP 같은 판정
   [10] 미확인 유지(GU·JP 멜라토닌·SG 트라마돌) · 버전·캐시·방침/약관·새 기능
   [11] 페이지 오류 0 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 700)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  const b = await chromium.launch();
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL + '#safe'); await W(800);
  const J = (n, ck) => p.evaluate(a => {
    const j = PJTC.mkJudge(a[0], a[1]);
    return { lv: j.lv, tag: j.tag || '', un: j.un || '', keys: j.keys || [], t: j.lines.join(' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
  }, [n, ck]);
  const D = n => p.evaluate(a => PJTC.mkDetect(a), n);

  /* ── [1] P0: 알릴이소프로필아세틸우레아(EVE 등)·브롬바레릴우레아 ── */
  {
    for (const nm of ['EVE Quick DX', 'EVE A EX', 'イブクイック', 'イブA', 'アリルイソプロピルアセチル尿素', 'BUFFERIN Premium', 'バファリンプレミアム', 'LOXONIN S Premium', 'ロキソニンSプレミアム', '이브퀵']) {
      const k = await D(nm);
      ok(k.indexOf('apr') >= 0, '[1] ' + nm + ' → 알릴이소프로필아세틸우레아(apr) 감지', k);
    }
    for (const nm of ['브롬바레릴우레아', '브롬발레릴우레아', 'ブロモバレリル尿素', 'bromvalerylurea', '나론에이스', 'ナロンエース']) {
      const k = await D(nm);
      ok(k.indexOf('bvl') >= 0, '[1] ' + nm + ' → 브롬바레릴우레아(bvl) 감지', k);
    }
    let r = await J('EVE Quick DX', 'KR');
    ok(r.lv === 'bad' && r.keys.indexOf('apr') >= 0 && r.keys.indexOf('nsaid') >= 0, '[1] EVE@KR → 🔴 반입 불가(apr + nsaid 함께)', r);
    ok(/향정신성의약품/.test(r.t) && /별표5 제54호/.test(r.t) && /6병·3개월 규칙 대상이 아니며/.test(r.t) && /식약처 승인 없이 반입할 수 없습니다/.test(r.t), '[1] EVE@KR 문구: 향정 별표5 54호 · 6병 규칙 대상 아님 · 식약처 승인 없이 반입 불가', r.t.slice(0, 260));
    ok(!/총 6병.*까지/.test(r.t.replace(/6병·3개월 규칙 대상이 아니며[^.]*\./, '')), '[1] EVE@KR — 6병 규칙 안내에 넣지 않음');
    r = await J('나론에이스', 'KR');
    ok(r.lv === 'bad' && r.keys.indexOf('bvl') >= 0 && /별표5 제56호/.test(r.t), '[1] 브롬바레릴우레아@KR → 🔴 향정 별표5 56호', r);
    r = await J('이브퀵', 'AU');
    ok(r.lv === 'bad' && /Schedule 10/.test(r.t) && /수입도 불법/.test(r.t), '[1] EVE@AU → 🔴 TGA Schedule 10 · 수입 불법', r);
    r = await J('EVE Quick DX', 'JP');
    ok(r.lv === 'ok' && r.keys.indexOf('apr') >= 0 && /한국 귀국 시에는 향정신성의약품/.test(r.t), '[1] EVE@JP → 🟢 일본 OTC 성분 · 귀국 시 향정 주의', r);
    r = await J('나론에이스', 'JP');
    ok(r.lv === 'ok' && r.keys.indexOf('bvl') >= 0, '[1] 브롬바레릴우레아@JP → 🟢 일본 OTC 성분', r);
    /* 다른 나라는 성분 미확인을 숨기지 않는다 */
    r = await J('EVE Quick DX', 'US');
    ok(r.lv === 'warn' && r.un === 'full' && /미확인/.test(r.t), '[1] EVE@US → 기준 미확인(🟡)으로 남김', r);
    /* 알레르기 오탐 방지: '이브닝'은 EVE 성분이 아니다 */
    const falsePos = await D('이브닝');
    ok(falsePos.indexOf('apr') < 0, "[1] '이브닝'은 apr로 잡지 않음(오탐 방지)", falsePos);
  }

  /* ── [2] P0: 한국 덱스트로메토르판 ── */
  {
    const r = await J('덱스트로메토르판', 'KR');
    ok(r.lv === 'permit' && r.tag === '향정 · 식약처 승인', '[2] DXM@KR → 🟠 향정 · 식약처 승인', r);
    ok(/향정신성의약품/.test(r.t) && /별표6 제65호/.test(r.t) && /2025-02-06/.test(r.t) && /6병·3개월 규칙 대상이 아닙니다/.test(r.t), '[2] DXM@KR 문구: 별표6 65호(2025-02-06) · 6병 규칙 대상 아님', r.t.slice(0, 260));
    ok(!/6병 규칙 안에서만/.test(index) && !/dxm: \['permit', '<b>주의·제한<\/b>/.test(index), '[2] 옛 덱스트로메토르판 「6병 규칙 안에서만 / 주의·제한」 판정 문구 삭제');
    const nq = await J('나이퀼', 'KR');
    ok(nq.lv === 'permit' && nq.keys.indexOf('dxm') >= 0, '[2] 나이퀼@KR(DXM 복합제)도 🟠 향정 기준', nq);
    const jp = await J('덱스트로메토르판', 'JP');
    ok(jp.lv === 'ok' && !/미확인/.test(jp.t) && /통제 성분 목록\(2024-12-12\)에 없어/.test(jp.t), '[2] DXM@JP → 🟢 통제 성분 아님', jp);
  }

  /* ── [3] P0: 미국 ── */
  {
    const prov = await p.evaluate(() => ({ qty: PJTC.mkQty('US'), src: PJTC.mkProv('US').src.map(x => x[1]) }));
    ok(/90일분/.test(prov.qty) && /FDA는 외국인 방문객에게/.test(prov.qty) && /최대 50 dosage units/.test(prov.qty), '[3] US 수량: FDA 90일분 허용 + DEA 규제약물 최대 50 dosage units', plain(prov.qty).slice(0, 200));
    ok(!/경험칙/.test(index.slice(index.indexOf("US: { n: '🇺🇸 미국'"), index.indexOf("GU: { n: '🇬🇺"))), '[3] US 「경험칙」 문구 삭제');
    for (const nm of ['옥시코돈', '트라마돌', '졸피뎀', '알프라졸람', '메틸페니데이트', '암페타민', '리스덱삼페타민', '펜터민', '코데인']) {
      const r = await J(nm, 'US');
      ok(r.lv === 'permit' && /50 dosage units/.test(r.t) && /원래 용기·성분명·스케줄 라벨/.test(r.t) && /CBP에 신고/.test(r.t), '[3] US 규제약물 ' + nm + ' — 50 dosage units · 원래 용기·성분명·스케줄 라벨 · CBP 신고', r.t.slice(0, 140));
    }
    const pd = await p.evaluate(() => ({ d: PJTC.mkPageData('US'), docs: PJTC.mkPageData('US').docs }));
    ok(pd.docs.some(x => /50 dosage units/.test(x)) && pd.docs.some(x => /스케줄 기호/.test(x)), '[3] US 필요 서류에 50 dosage units·스케줄 기호 반영', pd.docs);
  }

  /* ── [4] P0: 태국 ── */
  {
    const prov = await p.evaluate(() => PJTC.mkPageData('TH').qty);
    ok(/마약 2·3류/.test(prov) && /최대 <b>90일분<\/b>/.test(prov) && /15일 전까지/.test(prov) && /태국 FDA 허가/.test(prov), '[4] TH 수량: 마약 2·3류 최대 90일분 · 출국 15일 전까지 태국 FDA 허가', plain(prov).slice(0, 220));
    ok(/향정신성의약품 2·3·4류/.test(prov) && /30일분/.test(prov) && /31~90일분은 태국 FDA 허가/.test(prov), '[4] TH 향정 2·3·4류: 30일분까지 허가 불요 · 31~90일분 FDA 허가', plain(prov).slice(0, 300));
    ok(!/마약 2류.*30일분.*허가 없이/.test(index), '[4] 옛 「마약 2류 30일분 허가 없이」 오류 문구 삭제');
    let r = await J('옥시코돈', 'TH');
    ok(r.lv === 'permit' && /마약 2류·3류면 처방 기준 최대 90일분/.test(r.t) && /15일 전까지 태국 FDA 허가/.test(r.t), '[4] TH 마약성 진통제 — 90일분 + 출국 15일 전 허가', r.t.slice(0, 220));
    ok(!/마약 1류는 반입 불가/.test(r.t) && /마약 1류는 공식 문구를 확인하지 못했으니/.test(r.t), '[4] TH 마약 1류는 공식 1차 근거 미확인으로 단정하지 않음', r.t.slice(0, 260));
    r = await J('졸피뎀', 'TH');
    ok(r.lv === 'permit' && /30일분.*허가 없이 가능/.test(r.t) && /31~90일분은 출국 15일 전까지 태국 FDA 허가/.test(r.t), '[4] TH 향정(졸피뎀) — 30일분까지 허가 불요 · 31~90일분 FDA 허가', r.t.slice(0, 220));
    const docs = await p.evaluate(() => PJTC.mkPageData('TH').docs);
    ok(docs.some(x => /마약 2·3류: 출국 15일 전까지 태국 FDA 허가/.test(x)), '[4] TH 필요 서류도 마약 2·3류 15일 전 허가로 정정', docs);
  }

  /* ── [5] P0: UAE ── */
  {
    const prov = await p.evaluate(() => ({ qty: PJTC.mkQty('AE'), src: PJTC.mkProv('AE').src }));
    ok(/최대 3개월분/.test(prov.qty) && !/1개월분/.test(index.slice(index.indexOf("AE: { n: '🇦🇪"), index.indexOf("FR: { n: '🇪🇺"))), '[5] AE 규제·준규제 최대 3개월분(1개월분 문구 삭제)', plain(prov.qty));
    ok(prov.src.length === 1 && /ede\.gov\.ae\/en\/w\/issue-of-permit-to-import-medicines-for-personal-use/.test(prov.src[0][1]), '[5] AE 출처 = EDE 개인 의약품 반입 허가', prov.src);
    ok(!/mohap\.gov\.ae/.test(index), '[5] 옛 MOHAP URL(index) 삭제');
    let r = await J('옥시코돈', 'AE');
    ok(r.lv === 'permit' && /최대 3개월분/.test(r.t) && !/1개월분/.test(r.t), '[5] AE 규제약 — 최대 3개월분', r.t.slice(0, 160));
    r = await J('트라마돌', 'AE');
    ok(/최대 3개월분/.test(r.t) && /EDE 승인/.test(r.t), '[5] AE 트라마돌 — 최대 3개월분 · EDE 승인', r.t.slice(0, 160));
    r = await J('슈도에페드린', 'AE');
    ok(r.lv === 'permit' && /최대 3개월분/.test(r.t) && /1988 UN 협약/.test(r.t), '[5] AE 슈도에페드린 — EDE 목록 등재(2차 요약) · 최대 3개월분', r.t.slice(0, 200));
    const docs = await p.evaluate(() => PJTC.mkPageData('AE').docs);
    ok(docs.some(x => /EDE 사전 허가 신청\(선택 · 무료 · 1근무일/.test(x)) && docs.some(x => /처방전\(3개월 내 발급·의료기관 날인\)/.test(x)) && docs.some(x => /진료기록\(1년 내\)/.test(x)), '[5] AE 서류: EDE 선택·무료·1근무일 · 처방전 3개월 내 · 진료기록 1년 내', docs);
    ok(!/3근무일/.test(index.slice(index.indexOf("AE: { n: '🇦🇪"), index.indexOf("FR: { n: '🇪🇺"))), '[5] AE 「약 3근무일」 문구 삭제');
  }

  /* ── [6] P1: 일본 상세 ── */
  {
    let r = await J('인슐린 펜', 'JP');
    ok(r.lv === 'warn' && /Pre-filled Syringe\(프리필드 시린지\)/.test(r.t) && /Self-injection Kit\(자기주사 키트\)/.test(r.t) && /형태만/.test(r.t) && /그 외 주사제는 輸入確認証 필요/.test(r.t), '[6] JP 인슐린 — Pre-filled Syringe 또는 Self-injection Kit 형태만 1개월분 무절차', r.t.slice(0, 260));
    ok(!/형태 조건은 공식 안내에 없음/.test(index), '[6] JP 옛 「형태 조건은 공식 안내에 없음」 삭제');
    r = await J('트라마돌', 'JP');
    ok(r.lv === 'ok' && /트라마돌은 마약이 아닙니다/.test(r.t) && /1개월분 이내/.test(r.t), '[6] JP 트라마돌 — 마약 아님(NCD EN) · 처방약 1개월분', r.t.slice(0, 200));
    r = await J('코데인', 'JP');
    ok(r.lv === 'permit' && /인산코데인·디히드로코데인 모두/.test(r.t) && /1% 초과/.test(r.t) && /1% 이하.*제외/.test(r.t), '[6] JP 코데인·디히드로코데인 — 둘 다 1% 초과 시 마약 · 1% 이하 제외', r.t.slice(0, 220));
    r = await J('에페드린', 'JP');
    ok(r.lv === 'warn' && r.tag === '함량 확인' && /10%를 넘는.*각성제 원료/.test(r.t) && /10% 이하.*제외/.test(r.t), '[6] JP 에페드린 — 10% 초과만 각성제 원료 · 10% 이하 제외(🟡 함량 확인)', r);
    ok(!/공식 출처로 이 성분의 기준을 확인하지 못했습니다/.test(r.t), '[6] JP 에페드린 미확인 문구 제거');
    r = await J('스틸녹스', 'JP');
    ok(r.lv === 'permit' && /Zolpidem 300 mg/.test(r.t) && !/수치를 적지 않습니다/.test(r.t), '[6] JP 졸피뎀 — 향정 표 Zolpidem 300 mg', r.t.slice(0, 220));
    r = await J('콘서타', 'JP');
    ok(r.lv === 'permit' && /Methylphenidate 총 2\.16 g/.test(r.t), '[6] JP 메틸페니데이트 — 향정 표 2.16 g', r.t.slice(0, 220));
    r = await J('알프라졸람', 'JP');
    ok(r.lv === 'permit' && /Alprazolam 72 mg/.test(r.t) && /Lorazepam 90 mg/.test(r.t) && /Diazepam 1\.2 g/.test(r.t) && /Etizolam 90 mg/.test(r.t), '[6] JP 벤조디아제핀계 — 성분별 수치(알프라졸람 72mg·로라제팜 90mg·디아제팜 1.2g·에티졸람 90mg)', r.t.slice(0, 300));
    r = await J('펜터민', 'JP');
    ok(r.lv === 'permit' && /Phentermine 1\.125 g/.test(r.t), '[6] JP 펜터민 — 향정 표 1.125 g', r.t.slice(0, 220));
    ok(!/수치를 적지 않습니다/.test(index), '[6] JP 「수치를 적지 않습니다」 문구 0건');
    r = await J('옥시코돈', 'JP');
    ok(r.lv === 'permit' && /지방후생\(지\)국장의 휴대 반입 허가/.test(r.t) && /마약단속부에 신청/.test(r.t) && /2주 전/.test(r.t) && /의사 진단서/.test(r.t), '[6] JP 마약 — 지방후생(지)국장 허가(마약단속부 신청·2주 전·의사 진단서)', r.t.slice(0, 220));
    r = await J('CBN', 'JP');
    ok(r.lv === 'bad' && /난치성 질환/.test(r.t) && /후생노동성 절차로 예외적 허용/.test(r.t), '[6] JP CBN — 지정약물 + 난치성 질환 예외 한 줄', r.t.slice(0, 220));
    r = await J('헴프씨드 오일', 'JP');
    ok(/씨앗 자체/.test(r.t) && !/볶은 씨/.test(index) && /발아불능 미처리 종자 수입허가서/.test(r.t), '[6] JP 헴프씨드 — 「볶은 씨」 삭제 · 처리/미처리 씨 서류 구분', r.t.slice(0, 220));
    const qty = await p.evaluate(() => PJTC.mkQty('JP'));
    ok(/독약·극약·처방 외용제 제외/.test(qty) && /2025-07-01부터.*온라인 신청/.test(qty), '[6] JP 수량: 외용제 24개 예외 · 2025-07-01부터 수입확인증 온라인 신청 원칙', plain(qty).slice(0, 240));
    const docs = await p.evaluate(() => PJTC.mkPageData('JP').docs);
    ok(docs.some(x => /온라인 원칙/.test(x)) && docs.some(x => /지방후생\(지\)국장의 휴대 반입 허가/.test(x)), '[6] JP 서류: 온라인 신청 원칙 · 마약 지방후생(지)국장 허가', docs);
  }

  /* ── [7] P1: 공식 링크 교체 · 새로 확인된 나라 · KR 한 줄 ── */
  {
    ok(index.indexOf('mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iyakuhin/kojinyunyu/topics/tp010401-1_00001.html') >= 0 && !/mhlw\.go\.jp\/english\/policy\/health-medical\/pharmaceuticals\/01\.html/.test(index), '[7] MHLW 영문 404 → 현행 tp010401-1_00001.html');
    ok(!/hsa\.gov\.sg\/personal-medication\/(overview|check-requirements)/.test(index) && /hsa\.gov\.sg\/travelling-with-medication-and-medical-devices\/personal-medications\//.test(index), '[7] HSA 404 2개 → personal-medications/ 새 주소');
    ok(!/fda\.gov\.tw\/ENG\/newsContent\.aspx\?id=31314/.test(index) && /mohw\.gov\.tw\/cp-2704-82861-1\.html/.test(index) && /web\.customs\.gov\.tw\/etaipei\/singlehtml\/3396/.test(index), '[7] 대만 504 → MOHW·세관 공식 링크');
    ok(!/english\.cq\.gov\.cn/.test(index) && !/londonpe\.dfa\.gov\.ph/.test(index) && !/mohap\.gov\.ae/.test(index) && !/ecd\.beacukai\.go\.id/.test(index), '[7] 504/미확인 링크(충칭·주영 대사관·MOHAP·ECD) 제거');
    ok(/shanghai\.gov\.cn/.test(index) && /incb\.org\/incb\/uploads\/documents\/Travellers\/files\/Revised-Guidelines/.test(index) && /sertifikasicdob\.pom\.go\.id\/wasdisobat\/sas\//.test(index), '[7] 상하이 · INCB/PDEA · BPOM SAS 공식 링크 유지·추가');

    /* ID: BPOM */
    const idq = await p.evaluate(() => PJTC.mkQty('ID'));
    ok(/처방전이 있으면 <b>90일분<\/b>/.test(idq) && /고형제 <b>30정<\/b>/.test(idq) && /<b>3개<\/b>/.test(idq) && /OTC는 3일분/.test(idq) && /향정은 외국인만.*60일분/.test(idq) && /마약은 반입 불가/.test(idq), '[7] ID BPOM 수량: 처방 90일 · 고형 30정 · 기타 3개 · OTC 3일 · 외국인 향정 60일 · 마약 불가', plain(idq).slice(0, 300));
    let r = await J('옥시코돈', 'ID');
    ok(r.lv === 'bad' && /BPOM SAS/.test(r.t) && !/미확인/.test(r.t), '[7] ID 마약 → 🔴 반입 불가(BPOM SAS)', r);
    r = await J('메틸페니데이트', 'ID');
    ok(r.lv === 'permit' && /외국인만/.test(r.t) && /60일분/.test(r.t), '[7] ID 향정 → 🟠 외국인만 처방전 60일분', r.t.slice(0, 180));

    /* PH: PDS 30일 + PDEA */
    const phq = await p.evaluate(() => PJTC.mkQty('PH'));
    ok(/위험약물.*<b>30일분<\/b>까지/.test(phq) && /PDEA에 30영업일 전/.test(phq) && /회신 15영업일/.test(phq) && /면허번호 PRC/.test(phq), '[7] PH 위험약물 30일분 · 초과 시 PDEA 30영업일 전(회신 15영업일) · 일반 처방약 면허번호', plain(phq).slice(0, 240));
    r = await J('암페타민', 'PH');
    ok(r.lv === 'permit' && /30일분/.test(r.t) && /PDEA에 30영업일 전/.test(r.t), '[7] PH 위험약물(암페타민) — 30일분 · PDEA 30영업일 전', r.t.slice(0, 200));
    r = await J('트라마돌', 'PH');
    ok(r.lv === 'warn' && r.un === 'full', '[7] PH 트라마돌은 분류 미확인 유지', r);

    /* SG: up to 3 months + Appendix A */
    const sgq = await p.evaluate(() => PJTC.mkQty('SG'));
    ok(/<b>3개월분 이하<\/b>/.test(sgq) && !/3개월분 미만/.test(index), '[7] SG 「3개월분 미만」 → 「3개월분 이하」', plain(sgq));
    for (const [nm, re] of [['코데인', /코데인·디히드로코데인·포코딘/], ['졸피뎀', /졸피뎀/], ['알프라졸람', /벤조디아제핀계/], ['메틸페니데이트', /메틸페니데이트/], ['암페타민', /암페타민·리스덱삼페타민/], ['리스덱삼페타민', /리스덱삼페타민/], ['펜터민', /펜터민/], ['덱스트로메토르판', /덱스트로메토르판/], ['옥시코돈', /모르핀·옥시코돈/], ['트라마돌', null]]) {
      const x = await J(nm, 'SG');
      if (re) ok(x.lv === 'permit' && re.test(x.t) && /도착 2주 전까지 HSA 온라인 승인/.test(x.t), '[7] SG ' + nm + ' — HSA Appendix A 승인 대상(🟠) · 도착 2주 전 온라인 승인', x.t.slice(0, 160));
      else ok(x.lv === 'warn' && x.un === 'full', '[7] SG 트라마돌(미등재) — 미확인 유지', x);
    }

    /* KR: 마약·향정 제외 한 줄 */
    const krq = await p.evaluate(() => PJTC.mkQty('KR'));
    ok(/단 <b>마약류·향정신성의약품은 이 규칙 대상이 아니며<\/b>/.test(krq) && /식약처 승인 없이 반입할 수 없습니다/.test(krq) && /기존처럼 반입 금지/.test(krq), '[7] KR 수량: 마약류·향정은 6병·3개월 규칙 대상 아님 · 식약처 승인 없이 반입 불가', plain(krq).slice(0, 260));
    r = await J('콘택콜드', 'KR');
    ok(r.lv === 'ok' && /총 6병/.test(r.t) && !/미확인/.test(r.t), '[7] KR 콘택콜드(슈도에페드린) → 🟢 6병 규칙 그대로', r.t.slice(0, 140));
    r = await J('코데인', 'KR');
    ok(r.lv === 'warn' && /디히드로코데인/.test(r.t) && /별표1/.test(r.t) && /한외마약/.test(r.t) && /식약처 확인/.test(r.t), '[7] KR 코데인·디히드로코데인 — 마약(별표1) · 저용량 복합제 한외마약 · 식약처 확인', r.t.slice(0, 220));
  }

  /* ── [8] 확인일 2026-12-31 · footer · japan-medicine ── */
  {
    const prov = await p.evaluate(() => PJTC.medRuleKeys().map(k => PJTC.mkProv(k)));
    ok(prov.length === 16 && prov.every(x => x.when === '확인 2026-12-31' || x.when === '식약처·관세청 (2026-11-12 시행)'), '[8] 16개 지역 확인일 = 2026-12-31 (KR은 시행일 basis 유지)', prov.map(x => x.when));
    const checked = await p.evaluate(() => PJTC.medRuleKeys().map(k => PJTC.mkPageData(k).checked));
    ok(checked.every(c => c === '2026-12-31'), '[8] 16개 지역 checked = 2026-12-31', checked);
    const foot = await p.evaluate(() => document.querySelector('.foot-row').textContent.replace(/\s+/g, ' '));
    ok(/근거 확인일 2026-12-31/.test(foot) && !/근거 확인일 2026-12(?!-)/.test(foot), '[8] 푸터 근거 확인일 2026-12-31', foot.slice(0, 200));
    const jm = fs.readFileSync(path.join(ROOT, 'japan-medicine/index.html'), 'utf8');
    ok(/성분 44종/.test(jm) && /2026-12-31 기준/.test(jm) && !/2026-12-26/.test(jm), '[8] japan-medicine 재생성: 성분 44종 · 2026-12-31 기준 · 2026-12-26 0건');
    ok(/<li>알릴이소프로필아세틸우레아 \(EVE 등\)<\/li>/.test(jm) && /<li>브롬바레릴우레아<\/li>/.test(jm) && /<li>트라마돌<\/li>/.test(jm) && /<li>덱스트로메토르판<\/li>/.test(jm) && !/반입 불가 성분: <b>[^<]*(트라마돌|덱스트로메토르판|알릴이소프로필)/.test(jm), '[8] japan-medicine — 새 성분 2종·트라마돌·DXM이 🟢 별도 금지 성분 아님 칸에 반영');
    ok(/Pre-filled Syringe/.test(jm) && /Self-injection Kit/.test(jm) && /Zolpidem 300 mg/.test(jm), '[8] japan-medicine에 인슐린 형태 조건·향정 수치 반영');
    const page = await p.evaluate(() => ({ n: PJTC.mkPageData('JP').ing.length, qty: PJTC.mkPageData('JP').qty }));
    ok(page.n === 44, '[8] mkPageData(JP).ing = 44종', page.n);
  }

  /* ── [9] P2: 약 반입 점검 카드(MEDS_JP) ↔ MED_RULES.JP 같은 판정 ── */
  {
    await p.evaluate(() => { location.hash = '#safe'; }); await W(400);
    const cards = await p.evaluate(() => {
      const out = {};
      document.querySelectorAll('#medList article[data-med]').forEach(a => { out[a.dataset.med] = { badge: (a.querySelector('.med-head .badge') || {}).textContent || '', cls: (a.querySelector('.med-head .badge') || {}).className || '' }; });
      return out;
    });
    const KEY = { pseudo: '슈도에페드린', stim: '암페타민', lisdex: '리스덱삼페타민', adhd: '메틸페니데이트', codeine: '코데인', benzo: '알프라졸람', inj: '인슐린', cbd: 'CBD', mel: '멜라토닌', ephedrine: '에페드린', tramadol: '트라마돌' };
    const expected = await p.evaluate(K => {
      const out = {};
      Object.keys(K).forEach(id => {
        const j = PJTC.mkJudge(K[id], 'JP');
        const T = j.lv === 'bad' ? '🔴' : j.lv === 'permit' ? '🟠' : j.lv === 'ok' && !j.un ? '🟢' : '🟡';
        out[id] = T;
      });
      return out;
    }, KEY);
    const mism = Object.keys(expected).filter(id => !cards[id] || cards[id].badge.trim().slice(0, 2) !== expected[id]);
    ok(mism.length === 0, '[9] 약 반입 점검 카드 배지 이모지 = MED_RULES.JP 판정 (11개 연결 성분 불일치 0)', mism.map(id => [id, cards[id] && cards[id].badge, expected[id]]));
    ok(/🟡/.test(cards.pseudo.badge) && !/🔴/.test(cards.pseudo.badge), '[9] 슈도에페드린 카드 = 🟡(함량 확인) — 약 확인 판정과 같음(옛 🔴 제거)', cards.pseudo);
    ok(/🟠/.test(cards.adhd.badge) && /🟠/.test(cards.codeine.badge) && /🟠/.test(cards.benzo.badge), '[9] 메틸페니데이트·코데인·수면제 카드 = 🟠 사전 허가·서류', [cards.adhd, cards.codeine, cards.benzo]);
    ok(/🟢/.test(cards.tramadol.badge) && /🟢/.test(cards.tramadol.cls.match(/t-good/) ? cards.tramadol.badge : ''), '[9] 트라마돌 카드 = 🟢 일반 처방약 기준(마약 아님)', cards.tramadol);
    ok(/🟡/.test(cards.ephedrine.badge) && /🟡/.test(cards.inj.badge) && /🟠/.test(cards.cbd.badge), '[9] 에페드린·인슐린 = 🟡, CBD 카드 = 🟠 조건부', [cards.ephedrine, cards.inj, cards.cbd]);
    const jpTxt = await p.evaluate(() => document.getElementById('medList').innerText.replace(/\s+/g, ' '));
    ok(/Pre-filled Syringe/.test(jpTxt) && /2\.16g/.test(jpTxt) && /1%를 넘는/.test(jpTxt) && /10%를 넘는/.test(jpTxt), '[9] 점검 카드 본문도 공식 기준(인슐린 형태·2.16g·1%·10%) 반영');
    ok(/트라마돌은 마약이 아닙니다/.test(jpTxt), '[9] 점검 카드 트라마돌 본문 — 마약 아님');
  }

  /* ── [10] 미확인 유지 · 버전·캐시·방침/약관·새 기능 ── */
  {
    let r = await J('멜라토닌', 'JP');
    ok(r.lv === 'warn' && r.un === 'full' && /미확인/.test(r.t), '[10] JP 멜라토닌 — 공식 1차 문서 미확인 유지', r);
    const gu = await p.evaluate(() => ({ qty: PJTC.mkQty('GU'), when: PJTC.mkProv('GU').when }));
    ok(/괌·사이판 세관의 의약품 전용 안내는 확인하지 못했습니다\(미확인\)/.test(gu.qty) && gu.when === '확인 2026-12-31', '[10] GU 괌·사이판 — 미확인 유지(확인일만 2026-12-31)', plain(gu.qty));
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    ok(v.app === '3.7.9' && v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[10] APP_VER·헤더·푸터 v3.7.9', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const cb = fs.readFileSync(path.join(ROOT, 'auth/callback.html'), 'utf8');
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /const CACHE = 'pjtc-' \+ VERSION;/.test(sw), '[10] sw.js VERSION v3.7.9 → 캐시 pjtc-v3.7.9', '');
    ok(/callback\.js\?v=379/.test(cb), '[10] 로그인 콜백 스크립트 ?v=379');
    const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    ok(/<lastmod>2026-12-31<\/lastmod>/.test(sm) && !/2026-12-26/.test(sm), '[10] sitemap lastmod 2026-12-31');
    const m30 = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/manifest_v30.json'), 'utf8'));
    ok(m30.items.some(it => it.check && it.check.type === 'file' && it.check.path === 'sw.js' && it.check.value === "const VERSION = 'v3.7.9';"), '[10] manifest_v30 sw 버전 v3.7.9');
    const pv = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
    const tm = fs.readFileSync(path.join(ROOT, 'terms.html'), 'utf8');
    ok(/시행일 2026년 12월 26일/.test(pv) && /개정 v3\.7\.9 \(2026-12-31\)/.test(pv) && /2026-12-31 \(v3\.7\.9\)/.test(pv) && /새로 수집·저장하는 정보는 없습니다/.test(pv), '[10] privacy.html 개정 v3.7.9 · 새 수집 없음');
    ok(/시행일 2026년 12월 26일/.test(tm) && /개정 v3\.7\.9 \(2026-12-31\)/.test(tm) && /2026-12-31 \(v3\.7\.9\)/.test(tm), '[10] terms.html 개정 v3.7.9 · 조항 변경 없음');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    const b379 = sheet.slice(sheet.indexOf('— v3.7.9 —'), sheet.indexOf('— v3.7.8 —'));
    ok(b379.length > 0 && /알릴이소프로필아세틸우레아/.test(b379) && /덱스트로메토르판/.test(b379) && /50 dosage units/.test(b379) && /90일분/.test(b379) && /3개월분/.test(b379) && /2026-12-31/.test(b379), '[10] 새 기능 안내 — v3.7.9 항목', b379.slice(0, 300));
    ok(/— v3\.7\.8 —/.test(sheet) && /— v3\.7\.7 —/.test(sheet), '[10] 새 기능 안내 이전 항목 유지');
    await p.keyboard.press('Escape');
  }

  ok(errs.length === 0, '[11] 페이지 오류 0', errs.slice(0, 5));
  await ctx.close();

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
