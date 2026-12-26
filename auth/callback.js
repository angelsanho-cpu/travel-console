/* =========================================================
   파워J 여행 콘솔 v3.7.0 — 로그인 콜백 (PKCE ?code= 교환)
   - 카카오 로그인 → Supabase Auth(/auth/v1/callback) → 이 페이지(?code=…)
   - verifier(localStorage 'pjtc:auth:pkce') 로 /auth/v1/token?grant_type=pkce 교환
   - 세션은 앱과 같은 키(localStorage 'pjtc:auth')에 저장 → 앱의 계정 모듈이 읽습니다
   - 복귀 주소는 sessionStorage 'pjtc:authnext' 에 저장해 둔 같은 사이트 안 주소만 허용
   - 인라인 스크립트 금지(CSP script-src 'self') — 이 파일 하나만 씁니다
   ========================================================= */
(function () {
  'use strict';

  var SUPA_URL = 'https://dvguhjohruxjlynysams.supabase.co';
  var SUPA_KEY = 'sb_publishable_-jX_Oqp3PZ1ZOseT0dbODg_6iUHSsol';
  var AUTH_KEY = 'pjtc:auth';
  var PKCE_KEY = 'pjtc:auth:pkce';
  var NEXT_KEY = 'pjtc:authnext';
  var BACK_KEY = 'pjtc:auth:back';

  /* 이 페이지 위치: <base>/auth/callback.html → base = /travel-console/ (로컬은 /) */
  var BASE = location.pathname.replace(/auth\/callback\.html$/, '');
  if (!/\/$/.test(BASE)) BASE = BASE + '/';

  function $(id) { return document.getElementById(id); }
  function fail(title, msg, raw) {
    try { $('cbBusy').className = 'hide'; } catch (e) { /* noop */ }
    $('cbError').className = '';
    $('cbTitle').textContent = title;
    $('cbMsg').textContent = msg;
    try { $('cbRetry').href = BASE + '?login=1'; } catch (e) { /* noop */ }
    var ua = navigator.userAgent || '';
    if (/KAKAOTALK/i.test(ua)) {
      var b = $('cbBrowser');
      if (b) {
        b.className = 'btn ghost';
        b.textContent = '카카오톡 밖 브라우저로 열기';
        b.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.origin + BASE + '?login=1');
      }
    }
    if (raw) { try { $('cbMsg').textContent = msg + ' (' + String(raw).slice(0, 80) + ')'; } catch (e2) { /* noop */ } }
    try { if (window.console && console.warn) console.warn('[여행 콘솔 로그인]', title, msg, raw || ''); } catch (e3) { /* noop */ }
  }

  /* 같은 사이트 안 주소만 — 외부 주소·프로토콜 상대 주소(//…)는 막습니다 */
  function safeNext() {
    var nx = '';
    try { nx = sessionStorage.getItem(NEXT_KEY) || ''; } catch (e) { nx = ''; }
    if (!nx) return BASE;
    if (nx.charAt(0) !== '/') return BASE;
    if (nx.indexOf('//') === 0) return BASE;
    if (nx.indexOf(BASE) !== 0) return BASE;
    if (/^\s*javascript:/i.test(nx)) return BASE;
    return nx;
  }

  function saveSession(d) {
    var now = Math.floor(Date.now() / 1000);
    var u = (d && d.user) || {};
    var meta = u.user_metadata || {};
    var app = u.app_metadata || {};
    var rec = {
      access_token: String(d.access_token || ''),
      refresh_token: String(d.refresh_token || ''),
      expires_at: Number(d.expires_at) || (now + (Number(d.expires_in) || 3600)),
      user: {
        id: String(u.id || ''),
        email: String(u.email || ''),
        name: String(meta.name || meta.full_name || meta.nickname || meta.preferred_username || ''),
        provider: String(app.provider || 'kakao')
      },
      at: Date.now()
    };
    localStorage.setItem(AUTH_KEY, JSON.stringify(rec));
    return rec;
  }

  function exchange(code) {
    var verifier = '';
    try { verifier = localStorage.getItem(PKCE_KEY) || ''; } catch (e) { verifier = ''; }
    if (!code) {
      fail('로그인 응답이 비어 있어요', '로그인이 취소되었거나 주소가 잘못되었어요. 다시 로그인해 주세요.');
      return;
    }
    if (!verifier) {
      fail('같은 브라우저에서 처음부터 다시 로그인해 주세요',
        '카카오톡 안 브라우저이거나 다른 브라우저로 열려서 로그인 확인값을 찾지 못했어요.');
      return;
    }
    fetch(SUPA_URL + '/auth/v1/token?grant_type=pkce', {
      method: 'POST',
      headers: { apikey: SUPA_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ auth_code: code, code_verifier: verifier })
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; });
    }).then(function (res) {
      if (!res.ok || !res.data || !res.data.access_token) {
        var desc = (res.data && (res.data.error_description || res.data.msg || res.data.error)) || ('HTTP ' + res.status);
        fail('로그인을 확인하지 못했어요 — 다시 로그인해 주세요',
          '로그인 유효시간이 지났거나 통신이 끊겼어요. 처음부터 다시 시도해 주세요.', desc);
        return;
      }
      try { saveSession(res.data); } catch (e) {
        fail('이 브라우저에 로그인 정보를 저장하지 못했어요',
          '브라우저 저장 공간이 가득 찼거나 시크릿 모드일 수 있어요. 정상 창에서 다시 시도해 주세요.');
        return;
      }
      try { localStorage.removeItem(PKCE_KEY); } catch (e2) { /* noop */ }
      try { sessionStorage.setItem(BACK_KEY, '1'); } catch (e3) { /* noop */ }
      try { sessionStorage.removeItem(NEXT_KEY); } catch (e4) { /* noop */ }
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          var bc = new BroadcastChannel('pjtc-auth');
          bc.postMessage({ type: 'login' });
          bc.close();
        }
      } catch (e5) { /* noop */ }
      var nx = safeNext();
      try { history.replaceState(null, '', location.pathname); } catch (e6) { /* noop */ }
      location.replace(nx);
    }).catch(function () {
      fail('인터넷 연결을 확인해 주세요', '로그인 확인 중에 통신이 끊겼어요. 연결한 뒤 다시 로그인해 주세요.');
    });
  }

  var q = new URLSearchParams(location.search);
  var err = q.get('error') || q.get('error_code');
  var errDesc = q.get('error_description') || q.get('error_code') || '';
  if (err) {
    if (/access_denied|user_cancelled|consent/i.test(String(err) + ' ' + errDesc)) {
      fail('카카오 로그인을 취소하셨어요', '로그인을 허락하셔야 계정에 여행 기록을 저장할 수 있어요. 로그인하지 않아도 이 기기에 기록은 그대로 남습니다.', errDesc);
    } else {
      fail('카카오 로그인을 마치지 못했어요', '잠시 뒤 다시 시도해 주세요. 계속 안 되면 카카오톡 밖의 브라우저(크롬·사파리)에서 해 주세요.', errDesc);
    }
    return;
  }
  exchange(q.get('code') || '');
})();
