/* 파워J 여행 콘솔 v3.0 서비스워커
   목적: 비행기 모드·지하철에서도 열리게. 업데이트는 ‘네트워크 먼저’로 받아 새 버전이 바로 뜬다.
   캐시 이름에 VERSION을 넣어 두고, activate에서 옛 캐시를 지운다(버전 관리). */
const VERSION = 'v3.3.0';
const CACHE = 'pjtc-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './og-image.png', './icons/icon-192.png', './icons/icon-512.png'];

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

  /* 문서: 네트워크 먼저(새 버전 반영) → 실패하면 캐시 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put('./index.html', cp)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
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
