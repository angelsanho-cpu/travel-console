/* 파워J 여행 콘솔 v3.7 서비스워커
   목적: 비행기 모드·지하철에서도 열리게. 업데이트는 ‘네트워크 먼저’로 받아 새 버전이 바로 뜬다.
   캐시 이름에 VERSION을 넣어 두고, activate에서 옛 캐시를 지운다(버전 관리). */
const VERSION = 'v3.7.9';
const CACHE = 'pjtc-' + VERSION;
/* v3.5.2: og-image.png(316KB)는 화면에 쓰지 않아 미리 받지 않는다 — 공유 미리보기는 서버에서 바로 읽는다
   v3.7.4: offline.html(오프라인 안내)과 검색 랜딩 ./japan-medicine/도 미리 받아 오프라인에서도 주소에 맞는 화면을 보여 준다
   v3.7.5: 판정 결과 자동 스크롤·수량 기준 1회·문구 정정 — 캐시 이름 pjtc-v3.7.5로 갱신
   v3.7.6: 닷뚜기 교정 카피 반영(메타·OG·국가 분리 선택·확인 필요 표시·환율 오류 안내·번역 경고·항공 예시 안내)
   v3.7.7: 약 확인 범위 선택을 나라 선택 위로 + 기본 「이번 약만」 · 44px 터치 보정 · og-image 교체 · no-referrer · 방침/약관 v3.7.7 — 캐시 이름 pjtc-v3.7.7
   v3.7.8: 가로 칩 줄(약사 안전 바로가기) 오른쪽 페이드+› 힌트 · 범위 안내 한 줄 카피 — 캐시 이름 pjtc-v3.7.8
   v3.7.9: 의약품 반입 법령 오판 교정(성분 2종 추가·향정/마약 수량 기준 정정·공식 출처 링크 교체·확인일 2026-12-31) — 캐시 이름 pjtc-v3.7.9
   v3.7.9 2차: 새 버전 배너 덜 방해되게(입력·대화상자 중 미룸·세션 1회·닫기 기억) · 약 이름 IME Enter 보완 · 용어 풀이 · 아이콘 단추 이름 · 영문 확인서 빈칸 안내 — 버전·캐시 이름은 v3.7.9 유지 */
const CORE = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './offline.html', './japan-medicine/'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.indexOf('pjtc-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; /* 번역 서버 등 외부 요청은 손대지 않는다 */

  /* v3.7.0: 로그인 콜백(/auth/)은 캐시하지 않는다 — 항상 네트워크로(오프라인 대체 화면도 넣지 않음) */
  if (/\/auth\//.test(url.pathname)) return;

  /* 문서: 네트워크 먼저(새 버전 반영) → 실패하면 캐시 */
  if (req.mode === 'navigate') {
    const scope = new URL(self.registration.scope).pathname;
    const isApp = url.pathname === scope || url.pathname === scope + 'index.html';
    /* v3.7.3: 앱 문서가 아닌 주소(미방문 /japan-medicine/, 없는 경로 등)는 오프라인에서 앱 셸로 대체하지 않는다 —
       그 주소의 캐시 → 없으면 offline.html 안내 → 그것도 없을 때만 앱 셸 */
    const offFallback = () => caches.match(req, { ignoreSearch: true })
      .then(hit => hit || (isApp ? null : caches.match('./offline.html')))
      .then(hit => hit || caches.match('./index.html')).then(hit => hit || caches.match('./'));
    e.respondWith(
      fetch(req).then(res => {
        /* v3.5.2: 본 앱 문서만 오프라인 캐시에 넣는다(/rx/ 같은 하위 입구 페이지가 index.html 캐시를 덮어쓰지 않게) */
        if (res && res.ok && isApp) {
          const cp = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', cp)).catch(() => {});
        }
        /* v3.5.4: 5xx·408·429는 '일시적 실패' — 오류 페이지 대신 오프라인 캐시를 보여 준다(캐시가 없을 때만 서버 응답 그대로) */
        if (res && (res.status >= 500 || res.status === 408 || res.status === 429)) {
          return offFallback().then(r => r || res);
        }
        return res;
      }).catch(() => offFallback())
    );
    return;
  }

  /* 글꼴 조각·이미지는 캐시 먼저(오프라인에서도 같은 모양) */
  if (/\/fonts\/pretendard\/[^/]+\.woff2$/.test(url.pathname) || /\.(png|webmanifest)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res && res.status === 200) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)).catch(() => {}); }
        return res;
      }).catch(() => hit))
    );
    return;
  }
});
