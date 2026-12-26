/* ============================================================
   파워J 여행 콘솔 v3.7.0 — 회원탈퇴 Edge Function (Supabase / Deno)
   ------------------------------------------------------------
   POST /functions/v1/travel-account-delete
     Header: Authorization: Bearer <로그인한 사용자의 access_token>
     Body:   { "confirm": "delete" }        (필수 — 기본값 없음)

   하는 일
     1) 사용자 JWT 검증  (GET /auth/v1/user → user.id)
     2) 계정 저장 삭제    (service_role 로 travel_user_state 의 내 행 삭제 — 1계정 1행)
     3) 카카오 연결 끊기  (auth.identities 의 provider='kakao' → kapi.kakao.com/v1/user/unlink)
        ※ 이메일 계정이면 건너뜀. 실패는 기록만 하고 탈퇴는 진행(응답의 kakao 값으로 구분)
     4) 계정 삭제        (DELETE /auth/v1/admin/users/{id}, service_role)
        → auth.users 삭제로 travel_user_state 행은 FK(on delete cascade)로도 함께 지워집니다.

   ★ 이 기기의 localStorage 기록은 여기서 지우지 않습니다(앱 쪽에서 세션만 정리).
      다른 앱(안심핑·작심삼공일)의 표는 건드리지 않습니다.

   필요한 시크릿: KAKAO_ADMIN_KEY (카카오 개발자 콘솔 > 앱 설정 > 일반 > 앱 키 > Admin 키)
     ※ 클라이언트·저장소에 넣지 않습니다. 시크릿이 없으면 카카오 연결 끊기만 건너뜁니다(kakao:'no_key').
   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 는 Supabase 가 자동으로 넣어 줍니다.

   ※ 이 파일을 고쳤으면 **재배포**해야 라이브에 반영됩니다:
      supabase functions deploy travel-account-delete --project-ref dvguhjohruxjlynysams
   ============================================================ */

const VERSION = 'v1.0';
const SUPA_URL = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const KAKAO_ADMIN_KEY = Deno.env.get('KAKAO_ADMIN_KEY') || '';
const KAKAO_UNLINK = 'https://kapi.kakao.com/v1/user/unlink';
const STATE_TABLE = 'travel_user_state';

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'X-Travel-Account-Delete': VERSION }
  });
}

/* service_role 요청 (Supabase REST / Admin API) */
async function admin(path: string, init: RequestInit = {}): Promise<Response> {
  return await fetch(SUPA_URL + path, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: 'Bearer ' + SERVICE_KEY,
      'Content-Type': 'application/json',
      ...((init.headers as Record<string, string>) || {})
    }
  });
}

type Identity = { provider?: string; provider_id?: string };

/* 카카오 연결 끊기 — 성공 'unlinked' · 해당 없음 'skipped' · 키 없음 'no_key' · 실패 'failed' */
async function unlinkKakao(uid: string): Promise<string> {
  let ids: Identity[] = [];
  try {
    const r = await admin('/auth/v1/admin/users/' + encodeURIComponent(uid));
    if (r.ok) {
      const u = await r.json().catch(() => ({}));
      ids = Array.isArray(u && u.identities) ? u.identities : [];
    }
  } catch (_) { /* identities 조회 실패 → 해당 없음으로 처리 */ }
  const kakao = ids.find((x) => x && x.provider === 'kakao' && x.provider_id);
  if (!kakao) return 'skipped';
  if (!KAKAO_ADMIN_KEY) return 'no_key';
  try {
    const res = await fetch(KAKAO_UNLINK, {
      method: 'POST',
      headers: {
        Authorization: 'KakaoAK ' + KAKAO_ADMIN_KEY,
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
      },
      body: 'target_id_type=user_id&target_id=' + encodeURIComponent(String(kakao.provider_id))
    });
    return res.ok ? 'unlinked' : 'failed';
  } catch (_) {
    return 'failed';
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  if (!SUPA_URL || !SERVICE_KEY) return json({ ok: false, error: 'not_configured' }, 500);

  /* 1) 사용자 JWT 검증 */
  const authz = req.headers.get('authorization') || '';
  const token = /^Bearer\s+(.+)$/i.exec(authz)?.[1] || '';
  if (!token) return json({ ok: false, error: 'login_required' }, 401);
  let uid = '';
  try {
    const ur = await fetch(SUPA_URL + '/auth/v1/user', {
      headers: { apikey: SERVICE_KEY, Authorization: 'Bearer ' + token }
    });
    if (!ur.ok) return json({ ok: false, error: 'invalid_token' }, 401);
    const u = await ur.json().catch(() => ({}));
    uid = String((u && u.id) || '');
  } catch (_) {
    return json({ ok: false, error: 'auth_unreachable' }, 503);
  }
  if (!uid) return json({ ok: false, error: 'invalid_token' }, 401);

  /* 2) 확인 문구(되돌릴 수 없음 — 앱 2단 확인을 거친 요청만) */
  let body: { confirm?: string } = {};
  try { body = await req.json(); } catch (_) { body = {}; }
  if (String((body && body.confirm) || '') !== 'delete') {
    return json({ ok: false, error: 'confirm_required' }, 400);
  }

  /* 3) 계정에 저장된 여행 기록(내 행 1개) 삭제 */
  let stateDeleted = 0;
  try {
    const dr = await admin('/rest/v1/' + STATE_TABLE + '?user_id=eq.' + encodeURIComponent(uid), {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' }
    });
    if (!dr.ok) return json({ ok: false, error: 'state_delete_failed', status: dr.status }, 502);
    const gone = await dr.json().catch(() => []);
    stateDeleted = Array.isArray(gone) ? gone.length : 0;
  } catch (_) {
    return json({ ok: false, error: 'state_delete_failed' }, 502);
  }

  /* 4) 카카오 연결 끊기 (실패해도 탈퇴는 진행) */
  const kakao = await unlinkKakao(uid);

  /* 5) 계정 삭제 */
  let userDeleted = false;
  try {
    const dr = await admin('/auth/v1/admin/users/' + encodeURIComponent(uid), { method: 'DELETE' });
    userDeleted = dr.ok;
  } catch (_) {
    userDeleted = false;
  }
  if (!userDeleted) {
    return json({ ok: false, error: 'user_delete_failed', state_deleted: stateDeleted, kakao }, 502);
  }

  return json({ ok: true, state_deleted: stateDeleted, kakao, user_deleted: true });
});

/* VERSION 은 배포 확인용 */
export const __version = VERSION;
