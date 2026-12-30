/* v3.6.0 "접근성(장식 기호) · 슈도에페드린 근거 1:1 · 예시 환율 경고 · 중복 성분 방어 · 바우처 파서·저장 전 확인 · 배지↔본문 일관성" 회귀 테스트
   [1] 장식 기호(★ ☆ ▸ ▾ ✓ ● › ‹ ↗ · Q.)는 낭독기에 읽히지 않는다
   [2] 일본 슈도에페드린 10% 초과 판정에 지방후생국 Q&A(qa.pdf) 근거가 1:1로 붙는다
   [3] 예시 환율이면 '빠른 환율' 카드에 계산 전부터 경고가 보인다(내 환율로 고치면 사라짐)
   [4] 같은 약 중복 추가 차단 · 같은 성분이면 카드에 안내
   [5] 바우처 파서: 이용일·사용일 라벨 매핑, 예약일 제외, 라벨 없는 값은 '추정' + 저장 전 확인
   [6] 배지와 본문 상태 일관성(싱가포르 졸피뎀 = 🟡 미확인, 사전 허가로 단정하지 않음)
   [7] 버전 일관성 · [8] 오류·외부 요청 0 */
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(__dirname, '../..');
const URL = process.env.TC_URL || 'file://' + path.join(ROOT, 'index.html');
const SUPA = 'https://dvguhjohruxjlynysams.supabase.co';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { if (c) { pass++; console.log('PASS', m); } else { fail++; console.log('FAIL', m, extra === undefined ? '' : JSON.stringify(extra).slice(0, 900)); } };
const W = ms => new Promise(r => setTimeout(r, ms));
const plain = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, apikey, authorization, content-type, prefer', 'access-control-allow-methods': 'GET, POST, OPTIONS' };
async function mockSupa(ctx) {
  const got = { gets: [] };
  await ctx.route(SUPA + '/**', async route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: CORS }); return; }
    got.gets.push(req.url());
    await route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'application/json' }, body: '[]' });
  });
  return got;
}
async function fresh(b, hash, theme) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme || 'light' });
  const got = await mockSupa(ctx);
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('request', r => { const u = r.url(); if (!/^(file:|data:|blob:)/.test(u)) reqs.push(u); });
  await p.goto(URL + (hash || '')); await W(700);
  return { ctx, p, errs, reqs, got };
}
async function addMed(p, name, ck) {
  if (ck) { await p.selectOption('#mkCountry', ck); await W(150); }
  await p.fill('#mkName', name); await p.click('#mkAdd'); await W(300);
}
const QA = 'https://kouseikyoku.mhlw.go.jp/chugokushikoku/gyomu/bu_ka/iji/documents/qa.pdf';

(async () => {
  const b = await chromium.launch();

  /* ── [1] 장식 기호는 낭독기에 읽히지 않는다 ─────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#home');
    /* 1a. CSS로 그리는 장식(Q. · ★ · ▸▾ · ✓)은 대체 텍스트가 빈 문자열 — 낭독기가 읽지 않는다 */
    const css = await p.evaluate(() => {
      const out = [];
      for (const ss of document.styleSheets) { try { for (const r of ss.cssRules) { const t = r.cssText || ''; if (/content:\s*"[^"]*"\s*\/\s*""/.test(t)) out.push(t); } } catch (e) { } }
      return out;
    });
    ok(css.some(t => /"Q\. "/.test(t)), '[1] FAQ "Q." — 대체 텍스트 없음(aria 대신 content alt)', css.length);
    ok(css.some(t => /"★"/.test(t)), '[1] 추천 좌석 별(★) 장식 — 대체 텍스트 없음', css.length);
    ok(css.some(t => /"▸"/.test(t)) && css.some(t => /"▾"/.test(t)), '[1] 접기 화살표(▸▾) — 대체 텍스트 없음', css.length);
    ok(css.some(t => /"✓"/.test(t)), '[1] 체크 표시(✓) — 대체 텍스트 없음', css.length);
    /* 접힘 화살표를 쓰는 나머지 자리(근거 목록·더보기·옵션·자주 묻는 약 토글)도 같이 */
    const arrows = css.filter(t => /"▴"|"▾"/.test(t));
    ok(arrows.length >= 3, '[1] 근거 목록·더보기·옵션·칩 토글 화살표도 대체 텍스트 없음', arrows.length);
    ok(css.length >= 8, '[1] CSS 장식 전부(8곳 이상)에 대체 텍스트', css.length);

    /* 1b. 글자로 넣은 별·점·화살표는 aria-hidden 안에 있다 */
    const srcHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    ok(/data-pact="fav" aria-pressed="' \+ \(talk\.fav\.indexOf\(p\.id\) >= 0\) \+ '" aria-label="즐겨찾기"><span aria-hidden="true">☆<\/span>/.test(srcHtml), '[1] 문장 즐겨찾기 ☆ — aria-label + aria-hidden', '');
    ok(/aria-label="별 ' \+ n \+ '개"><span aria-hidden="true">★<\/span>/.test(srcHtml), '[1] 후기 별점 버튼 ★ — aria-hidden', '');
    ok(/\(isPick \? '<span aria-hidden="true">★ <\/span>'/.test(srcHtml), '[1] 재편성 추천 ★ — aria-hidden', '');
    ok(/id="offChip" hidden><span aria-hidden="true">●<\/span>/.test(srcHtml), '[1] 오프라인 점(●) — aria-hidden', '');
    /* 1c. 화면에 실제로 그려진 장식 기호 중 aria-hidden 밖에 있는 것 = 0 (가운뎃점 · 은 문장 구분자라 제외) */
    const scan = await p.evaluate(async () => {
      const SYM = /^[\u2605\u2606\u25b8\u25be\u25b2\u25bc\u25b6\u25c0\u2713\u25cf\u203a\u2039\u2197\u2715]+$/;
      const hits = [];
      const walk = () => {
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
          const t = (n.nodeValue || '').trim();
          if (!t || !SYM.test(t)) continue;
          if (n.parentElement && n.parentElement.closest('[hidden]')) continue;
          let el = n.parentElement, hid = false;
          while (el) { if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') { hid = true; break; } if (el.tagName === 'BUTTON' || el.tagName === 'A') break; el = el.parentElement; }
          if (!hid) hits.push((n.parentElement.getAttribute('class') || n.parentElement.tagName) + ' [' + t + ']');
        }
      };
      for (const tab of ['home', 'wallet', 'safe', 'talk', 'fx']) { location.hash = '#' + tab; await new Promise(r => setTimeout(r, 220)); walk(); }
      /* 후기 모달(별점 버튼)도 포함 */
      if (typeof rvOpen === 'function' || true) { const btn = document.getElementById('rvAskOpen'); if (btn) { btn.click(); await new Promise(r => setTimeout(r, 300)); walk(); } }
      return hits;
    });
    ok(scan.length === 0, '[1] 화면 어디에도 aria-hidden 밖 장식 기호 0', scan);

    /* 1d. 즐겨찾기 칩의 ★도 낭독기 이름에서 빠진다 */
    await p.evaluate(() => { location.hash = '#talk'; }); await W(350);
    const chip = await p.evaluate(() => { const b2 = [...document.querySelectorAll('#talkCats button')].find(x => /즐겨찾기/.test(x.textContent)); return b2 ? { html: b2.innerHTML, text: b2.textContent.trim() } : null; });
    ok(chip && /<span aria-hidden="true">★<\/span>/.test(chip.html), '[1] 번역 탭 “★ 즐겨찾기” 칩 — ★는 aria-hidden', chip);
    ok(errs.length === 0, '[1] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [2] 슈도에페드린 10% 판정 ↔ 근거 1:1 ─────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    const r = await p.evaluate(() => {
      const j = PJTC.mkJudge('슈도에페드린', 'JP');
      const line = j.lines.find(x => /10%/.test(x)) || '';
      return { lv: j.lv, tag: j.tag, line: line, hasQa: /qa\.pdf/.test(line), noopener: /rel="noopener noreferrer"/.test(line) && /target="_blank"/.test(line) };
    });
    ok(r.hasQa && r.noopener, '[2] 일본 슈도에페드린 판정 문장에 지방후생국 Q&A(qa.pdf) 직접 링크', r.line);
    ok(r.lv === 'warn' && /10%를 넘는/.test(r.line) && /반입 불가/.test(r.line), '[2] v3.6.2 🟡 함량 확인 — 10% 초과 반입 불가 문구 유지', { lv: r.lv, tag: r.tag });
    /* 근거 목록(#src-pse10)과 판정 링크가 같은 주소 = 1:1 */
    const same = await p.evaluate(Q => {
      const li = document.getElementById('src-pse10');
      const a = li ? li.querySelector('a') : null;
      return { list: !!a, same: !!a && a.getAttribute('href') === Q };
    }, QA);
    ok(same.list && same.same, '[2] 근거 목록 항목(#src-pse10)과 판정 링크 주소 일치', same);
    /* 약 반입 점검(자주 묻는 약) 쪽 설명에도 같은 근거 */
    const card = await p.evaluate(Q => {
      const box = document.getElementById('medCard');
      const a = box ? [...box.querySelectorAll('a')].filter(x => x.getAttribute('href') === Q) : [];
      return { n: a.length, txt: a.length ? a[0].textContent.trim() : '' };
    }, QA);
    ok(card.n >= 1 && /Q&A|지방후생국/.test(card.txt), '[2] 약 반입 점검 설명에도 같은 근거 링크', card);
    ok(errs.length === 0, '[2] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [3] 예시 환율 경고(계산 전에도 보임) ─────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#home');
    const before = await p.evaluate(() => {
      const w = document.getElementById('qfxWarn');
      const inp = document.getElementById('qfxAmt');
      return { exists: !!w, hidden: w ? w.hidden : null, txt: w ? w.textContent.replace(/\s+/g, ' ').trim() : '', described: inp ? (inp.getAttribute('aria-describedby') || '') : '' };
    });
    ok(before.exists && before.hidden === false, '[3] 예시 환율이면 경고 줄이 처음부터 보인다', before);
    ok(/예시 환율/.test(before.txt) && /틀립니다|고치/.test(before.txt), '[3] 경고 문구 — 예시값이라는 사실과 고치는 길', before.txt);
    ok(/qfxWarn/.test(before.described), '[3] 금액 입력칸이 경고를 설명으로 가리킨다(aria-describedby)', before.described);
    /* 계산 전(금액 0)에도 보이고, 실제로 계산해도 그대로 */
    /* v3.6.2: 여행 전 첫 화면은 빠른 환율을 '더 보기'로 접는다 → 펼치고 입력 */
    if (await p.isVisible('#v362More')) { await p.click('#v362More'); await W(150); }
    await p.fill('#qfxAmt', '1000'); await W(250);
    const during = await p.evaluate(() => ({ hidden: document.getElementById('qfxWarn').hidden, out: document.getElementById('qfxOut').textContent.trim() }));
    ok(during.hidden === false && /₩/.test(during.out), '[3] 계산한 뒤에도 경고 유지(결과는 나옴)', during);
    /* 대비 4.5:1 이상 */
    const contrast = await p.evaluate(() => {
      const parse = c => { const m = (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
      const lum = o => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(o.r) + 0.7152 * f(o.g) + 0.0722 * f(o.b); };
      const el = document.getElementById('qfxWarn');
      const fg = parse(getComputedStyle(el).color), bg = parse(getComputedStyle(el).backgroundColor);
      const l1 = lum(fg), l2 = lum(bg);
      return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
    });
    ok(contrast >= 4.5, '[3] 경고 글자 대비 4.5:1 이상', contrast);
    /* v3.6.1: 날짜만 표시(fxStamp)해서는 경고가 사라지지 않는다 — 값이 예시값 그대로면 그대로 알린다 */
    await p.evaluate(() => { location.hash = '#fx'; }); await W(400);
    /* 환율 직접 맞추기는 접힌 <details> 안에 있다 — 펼친 뒤 누른다 */
    await p.evaluate(() => { const d = document.getElementById('fxRateDate'); if (d && d.closest('details')) d.closest('details').open = true; }); await W(300);
    await p.click('#fxStamp'); await W(400);
    await p.evaluate(() => { location.hash = '#home'; }); await W(400);
    const stamped = await p.evaluate(() => ({ hidden: document.getElementById('qfxWarn').hidden, hint: document.getElementById('qfxHint').textContent.replace(/\s+/g, ' ').trim(), sum: document.getElementById('fxRateDate').textContent.replace(/\s+/g, ' ').trim() }));
    ok(stamped.hidden === false && /예시 환율/.test(stamped.hint) && !/20\d\d-\d\d-\d\d/.test(stamped.hint), '[3] 날짜만 표시해도 예시 환율 경고가 남는다(예시값에 날짜 안 붙임)', stamped);
    ok(/예시값/.test(stamped.sum), '[3] 접힌 요약줄도 예시값이라고 말한다', stamped.sum);
    /* 실제 환율을 넣으면 그때 경고가 사라지고 '내가 넣은 환율'로 바뀐다 */
    await p.evaluate(() => { location.hash = '#fx'; }); await W(400);
    await p.evaluate(() => { const d = document.getElementById('fxRateDate'); if (d && d.closest('details')) d.closest('details').open = true; }); await W(300);
    await p.fill('#fxr-JPY', '9.45'); await W(400);
    const flagged = await p.evaluate(() => ({ src: [...document.querySelectorAll('#fxRates .fx-src')].map(e => ({ k: e.dataset.src, t: e.textContent, d: e.classList.contains('is-demo') })), sum: document.getElementById('fxRateDate').textContent.replace(/\s+/g, ' ').trim() }));
    ok(flagged.src.some(x => x.k === 'JPY' && x.t === '내 값' && !x.d), '[3] 내가 넣은 칸은 ‘내 값’', flagged.src.slice(0, 3));
    ok(flagged.src.some(x => x.k !== 'JPY' && x.t === '예시' && x.d), '[3] 손대지 않은 칸은 ‘예시’', flagged.src.slice(0, 3));
    ok(/내가 넣은 값 1개/.test(flagged.sum) && /예시 \d+개/.test(flagged.sum) && /입력일/.test(flagged.sum), '[3] 요약줄: 내가 넣은 값·예시 개수·입력일', flagged.sum);
    await p.evaluate(() => { location.hash = '#home'; }); await W(400);
    const after = await p.evaluate(() => ({ hidden: document.getElementById('qfxWarn').hidden, hint: document.getElementById('qfxHint').textContent.replace(/\s+/g, ' ').trim() }));
    ok(after.hidden === true && /내가 넣은 환율/.test(after.hint), '[3] 실제 환율을 넣으면 경고가 사라진다', after);
    ok(errs.length === 0, '[3] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [4] 중복 성분 방어 ───────────────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    await p.selectOption('#mkCountry', 'JP'); await W(200);
    await addMed(p, '타이레놀');
    const n1 = await p.evaluate(() => document.querySelectorAll('#mkList .mk-item').length);
    /* 같은 이름(공백만 다름)은 넣지 않는다 */
    await addMed(p, ' 타이레놀 ');
    const dup = await p.evaluate(() => ({
      n: document.querySelectorAll('#mkList .mk-item').length,
      toast: (document.getElementById('toastHost') || {}).textContent || '',
      focused: (document.activeElement && document.activeElement.dataset.mkid) || '',
      input: (document.getElementById('mkName') || {}).value || ''
    }));
    ok(n1 === 1 && dup.n === 1, '[4] 같은 약을 다시 넣어도 카드가 늘지 않는다', dup);
    ok(/이미 넣은 약/.test(dup.toast), '[4] “이미 넣은 약” 안내(토스트)', dup.toast);
    ok(dup.focused !== '' && dup.input === '', '[4] 기존 카드로 초점 이동 + 입력칸 비움', dup);
    /* 다른 제품이라도 성분이 겹치면 넣되 카드에 안내 */
    await addMed(p, '아세트아미노펜');
    const ov = await p.evaluate(() => {
      const items = [...document.querySelectorAll('#mkList .mk-item')];
      const notes = items.map(it => { const d = it.querySelector('.mk-dup'); return d ? d.textContent.replace(/\s+/g, ' ').trim() : ''; });
      return { n: items.length, notes: notes, toast: (document.getElementById('toastHost') || {}).textContent || '' };
    });
    ok(ov.n === 2, '[4] 성분만 같은 다른 약은 넣는다(판정은 제품별로)', ov.n);
    ok(ov.notes.some(t => /같은 성분이 겹칩니다/.test(t) && /아세트아미노펜/.test(t) && /타이레놀/.test(t)), '[4] 카드에 “같은 성분이 겹칩니다” 안내 + 상대 약 이름', ov.notes);
    ok(/성분이 겹칩니다/.test(ov.toast), '[4] 넣을 때 토스트로도 알린다', ov.toast);
    /* 겹치는 약을 지우면 안내도 사라진다 */
    await p.evaluate(() => { const it = [...document.querySelectorAll('#mkList .mk-item')][1]; it.querySelector('[data-mkdel]').click(); });
    await W(350);
    const gone = await p.evaluate(() => ({ n: document.querySelectorAll('#mkList .mk-item').length, dup: document.querySelectorAll('.mk-dup').length }));
    ok(gone.n === 1 && gone.dup === 0, '[4] 겹치는 약을 지우면 안내도 사라진다', gone);
    ok(errs.length === 0, '[4] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [5] 바우처 파서 라벨 매핑 · 저장 전 확인 ─────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#wallet');
    const T1 = '클룩 예약 확인\n예약일: 2026-12-01\n이용일: 2026-12-20 10:00\n상품명: 오사카 유니버설 스튜디오 입장권\n예약번호: KL12345678\n결제 금액: 120,000원\n무료 취소: 이용일 2일 전까지\n';
    const r1 = await p.evaluate(t => PJTC.parseVoucherText(t), T1);
    ok(r1.sd === '2026-12-20' && r1.st === '10:00', '[5] “이용일”을 시작 날짜로 읽는다(예약일 아님)', { sd: r1.sd, st: r1.st });
    ok(r1.bookSkip === true && !r1.guess, '[5] 예약일·결제일은 여행 날짜에서 빼고, 추정 없음', { bookSkip: r1.bookSkip, guess: r1.guess });
    /* 사용일·방문일·일시 같은 라벨도 같은 날짜로 */
    const r2 = await p.evaluate(() => {
      const a = PJTC.parseVoucherText('예약번호 A1B2C3D4\n사용일 2026-12-22 09:30\n입장권 2매\n금액 30,000원');
      const c = PJTC.parseVoucherText('예약번호 E5F6G7H8\n방문일: 2026-12-23\n어린이 박물관\n');
      const d = PJTC.parseVoucherText('booking id: ZZ998877\nvalid on 2026-12-25\ntour ticket\n');
      return { use: a.sd, useT: a.st, visit: c.sd, valid: d.sd };
    });
    ok(r2.use === '2026-12-22' && r2.useT === '09:30', '[5] “사용일” 라벨', r2);
    ok(r2.visit === '2026-12-23', '[5] “방문일” 라벨', r2);
    ok(r2.valid === '2026-12-25', '[5] “valid on” 라벨', r2);
    /* 라벨이 없으면 첫 날짜를 쓰되 '추정'으로 표시 */
    const r3 = await p.evaluate(() => PJTC.parseVoucherText('예약번호 GH7788990\n게스트하우스 하루\n2026-12-21\n2박\n'));
    ok(r3.sd === '2026-12-21' && Array.isArray(r3.guess) && r3.guess.indexOf('시작 날짜') >= 0, '[5] 라벨 없는 날짜는 값은 채우되 추정으로 표시', r3);
    /* 화면: 붙여넣기 → 저장 전 확인 블록 → 저장 한 번 더 확인 */
    await p.click('#wAddBtn'); await W(300);
    await p.fill('#wPaste', '예약번호 GH7788990\n게스트하우스 하루\n2026-12-21\n2박\n');
    await p.click('#wParseBtn'); await W(400);
    const chk = await p.evaluate(() => ({ hidden: document.getElementById('wChk').hidden, txt: document.getElementById('wChk').textContent.replace(/\s+/g, ' ').trim(), msg: document.getElementById('wParseMsg').textContent.replace(/\s+/g, ' ').trim() }));
    ok(chk.hidden === false && /저장 전 확인/.test(chk.txt) && /추정/.test(chk.txt), '[5] 저장 전 확인 블록 — 채운 값 + 추정 표시', chk.txt);
    ok(/추정/.test(chk.msg), '[5] 안내 줄에도 추정한 칸을 알린다', chk.msg);
    await p.click('#wSaveBtn'); await W(450);
    const sheet = await p.evaluate(() => ({ open: !document.getElementById('sheet').hidden, title: document.getElementById('sheetTitle').textContent.trim(), body: document.getElementById('sheetBody').textContent.replace(/\s+/g, ' ').trim(), cards: document.querySelectorAll('#wList [data-vid]').length }));
    ok(sheet.open && /저장 전 확인/.test(sheet.title) && /2026-12-21/.test(sheet.body), '[5] 저장을 누르면 추정값 확인 시트', sheet);
    ok(sheet.cards === 0, '[5] 확인 전에는 저장되지 않는다', sheet.cards);
    await p.click('#sheetCancel'); await W(400);
    const back = await p.evaluate(() => ({ form: !document.getElementById('wForm').hidden, cards: document.querySelectorAll('#wList [data-vid]').length }));
    ok(back.form === true && back.cards === 0, '[5] “고치기”면 폼으로 돌아오고 저장 안 됨', back);
    await p.click('#wSaveBtn'); await W(400);
    await p.click('#sheetOk'); await W(600);
    const saved = await p.evaluate(() => ({ form: document.getElementById('wForm').hidden, cards: document.querySelectorAll('#wList [data-vid]').length }));
    ok(saved.form === true && saved.cards === 1, '[5] “맞습니다 · 저장”이면 저장된다', saved);
    /* 추정이 없는(라벨이 있는) 채우기는 확인 시트 없이 바로 저장 */
    await p.click('#wAddBtn'); await W(250);
    await p.fill('#wPaste', T1); await p.click('#wParseBtn'); await W(350);
    await p.click('#wSaveBtn'); await W(500);
    const direct = await p.evaluate(() => ({ sheet: !document.getElementById('sheet').hidden, cards: document.querySelectorAll('#wList [data-vid]').length, form: document.getElementById('wForm').hidden }));
    ok(direct.sheet === false && direct.form === true && direct.cards === 2, '[5] 라벨로 읽은 값은 확인 시트 없이 바로 저장', direct);
    ok(errs.length === 0, '[5] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [6] 배지 ↔ 본문 상태 일관성 ──────────────────────────── */
  {
    const { ctx, p, errs } = await fresh(b, '#safe');
    await addMed(p, '트라마돌', 'SG');
    const sg = await p.evaluate(() => {
      const j = PJTC.mkJudge('트라마돌', 'SG');
      const it = document.querySelector('#mkList .mk-item');
      return {
        lv: j.lv, tag: j.tag, un: j.un,
        top: it ? it.querySelector('.mk-top').textContent.replace(/\s+/g, ' ').trim() : '',
        badges: it ? [...it.querySelectorAll('.badge')].map(x => x.textContent.trim()) : [],
        body: it ? it.querySelector('.mk-body').textContent.replace(/\s+/g, ' ').trim() : '',
        nav: (() => { const n = document.getElementById('navSafeBadge'); return { hidden: n.hidden, text: n.textContent }; })(),
        letter: PJTC.permitOf('트라마돌', 'SG')
      };
    });
    ok(sg.lv === 'warn' && sg.tag === '미확인' && sg.un === 'full', '[6] 싱가포르 트라마돌(Appendix A 미등재) — 사전 허가(🟠)가 아니라 🟡 미확인', { lv: sg.lv, tag: sg.tag, un: sg.un });
    ok(/미확인/.test(sg.top) && !/사전 허가/.test(sg.top), '[6] 카드 배지도 미확인(사전 허가 아님)', sg.top);
    ok(sg.badges.length === 1, '[6] 미확인 배지가 두 번 찍히지 않는다', sg.badges);
    ok(/확인하지 못했습니다|미확인/.test(sg.body), '[6] 본문도 미확인 — 배지와 같은 상태', sg.body.slice(0, 120));
    ok(sg.nav.hidden === true, '[6] 내비 배지(사전 허가 건수)에 잡히지 않는다', sg.nav);
    ok(sg.letter.on === false, '[6] 영문 확인서 “Requires prior permit” 대상에서도 빠진다', sg.letter);
    /* v3.7.9: 싱가포르 졸피뎀은 HSA Appendix A 승인 대상으로 확정(🟠) */
    const sgz = await p.evaluate(() => { const j = PJTC.mkJudge('졸피뎀', 'SG'); return { lv: j.lv, un: j.un, permit: PJTC.permitOf('졸피뎀', 'SG'), t: j.lines.join(' ') }; });
    ok(sgz.lv === 'permit' && sgz.un === '' && /Appendix A/.test(sgz.t), '[6] (v3.7.9) 싱가포르 졸피뎀 — HSA Appendix A 승인 대상(🟠)으로 확정', sgz);
    /* 확인된 사전 허가(태국 졸피뎀)는 그대로 🟠 */
    const th = await p.evaluate(() => { const j = PJTC.mkJudge('졸피뎀', 'TH'); return { lv: j.lv, un: j.un, permit: PJTC.permitOf('졸피뎀', 'TH') }; });
    ok(th.lv === 'permit' && th.un === '' && th.permit.on === true, '[6] 확인된 사전 허가(태국)는 그대로 🟠', th);
    /* 전 나라 × 전 성분: 본문이 “확인하지 못했습니다”인데 배지가 사전 허가인 경우 0 */
    const bad = await p.evaluate(() => {
      const names = [...document.querySelectorAll('#mkSuggest option')].map(o => o.value);
      const out = [];
      for (const ck of PJTC.medRuleKeys()) for (const n of names) {
        const j = PJTC.mkJudge(n, ck);
        if (j.un !== 'full') continue;
        const txt = j.lines.join(' ').replace(/<[^>]+>/g, ' ');
        if (/공식 출처로 이 성분의 기준을 확인하지 못했습니다/.test(txt) && j.lv === 'permit') out.push(n + '@' + ck);
      }
      return out;
    });
    ok(bad.length === 0, '[6] “기준 확인 못 함”인데 🟠 사전 허가로 단정하는 조합 0', bad);
    ok(errs.length === 0, '[6] 페이지 오류 0', errs);
    await ctx.close();
  }

  /* ── [7] 버전 일관성 ─────────────────────────────────────── */
  {
    const { ctx, p } = await fresh(b, '#safe');
    const v = await p.evaluate(() => ({ app: PJTC.appVersion, ver: PJTC.version, brand: document.querySelector('.brand-ver').textContent.trim(), foot: document.getElementById('footVer').textContent.trim() }));
    ok(v.app === '3.7.9' && v.ver === '3.7', '[7] APP_VER 3.7.7', v);
    ok(v.brand === 'v3.7.9' && /파워J 여행 콘솔 v3\.7\.9/.test(v.foot), '[7] 헤더·푸터 표기', v);
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    ok(/const VERSION = 'v3\.7\.9';/.test(sw) && /'pjtc-' \+ VERSION/.test(sw), '[7] sw.js 캐시 키 v3.7.7');
    await p.click('#whatsNewBtn'); await W(300);
    const sheet = plain(await p.textContent('#sheetBody'));
    ok(/— v3\.6\.0 —/.test(sheet) && /미확인/.test(sheet) && /예시값/.test(sheet), '[7] 새 기능 시트에 v3.6.0 안내', sheet.slice(0, 300));
    ok(/— v3\.5\.9 —/.test(sheet), '[7] 이전 버전 안내 유지', sheet.slice(0, 120));
    await ctx.close();
  }

  /* ── [8] 외부 요청·오류 ─────────────────────────────────── */
  {
    const { ctx, p, errs, reqs } = await fresh(b, '#home');
    await p.evaluate(() => { location.hash = '#safe'; }); await W(300);
    await addMed(p, '타이레놀', 'JP');
    await p.evaluate(() => { location.hash = '#wallet'; }); await W(300);
    const other = reqs.filter(u => !u.startsWith(SUPA));
    ok(other.length === 0, '[8] 후기 조회(Supabase) 말고 다른 외부 요청 0', other.slice(0, 5));
    ok(errs.length === 0, '[8] 페이지 오류 0', errs);
    await ctx.close();
  }

  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exitCode = fail ? 1 : 0;
})();
