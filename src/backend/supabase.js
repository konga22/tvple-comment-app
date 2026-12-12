// Supabase 연결(라이브러리 없이 fetch만). 주소·공개 키가 .env.local 에 있을 때만 켜진다.
// 쓰는 키는 공개(publishable) 키 하나뿐이고, 로그인은 익명 로그인이다. 아직 서버에 표가 올라가지 않아 시험 전이다.
import { sk } from '../slot.js';
const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const enabled = !!(URL_ && KEY);

const SESSION = sk('tvple-sb-session');
let session = null;
try {
  session = JSON.parse(localStorage.getItem(SESSION) || 'null');
} catch {
  session = null;
}

export const NET_MSG = '인터넷이 느리거나 끊겼어요. 잠시 뒤 다시 눌러 주세요';
const base = { apikey: KEY, 'Content-Type': 'application/json' };

async function call(path, init = {}, auth = true) {
  const headers = { ...base, ...(auth && session ? { Authorization: `Bearer ${session.access_token}` } : {}), ...(init.headers || {}) };
  // 느린 망·끊긴 망에서 영원히 기다리지 않게 25초에서 끊고, 읽기 쉬운 말로 알린다
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 25000);
  let res;
  let text;
  try {
    res = await fetch(`${URL_}${path}`, { ...init, headers, signal: ac.signal });
    text = await res.text();
  } catch {
    throw new Error(NET_MSG);
  } finally {
    clearTimeout(timer);
  }
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(body?.message || body?.msg || `서버 오류 ${res.status}`);
  return body;
}

// 가입 없이 폰마다 사용자 하나를 받는다(익명 로그인). 받은 토큰은 이 브라우저에만 저장한다.
let signing = null;
// 동시에 여러 곳에서 부르면 로그인(익명 가입)을 한 번만 하고 같은 결과를 나눠 쓴다
export function signIn() {
  return (signing ||= doSignIn().finally(() => (signing = null)));
}
async function doSignIn() {
  if (session && session.expires_at * 1000 > Date.now() + 60000) return session.user.id;
  if (session?.refresh_token) {
    try {
      session = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: session.refresh_token }) }, false);
    } catch {
      session = null;
    }
  }
  if (!session) session = await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {} }) }, false);
  localStorage.setItem(SESSION, JSON.stringify(session));
  return session.user.id;
}

// tvple_ 함수 부르기: rpc('create_room', { p_name, p_my_name })
export const rpc = async (fn, args = {}) => {
  await signIn();
  return call(`/rest/v1/rpc/tvple_${fn}`, { method: 'POST', body: JSON.stringify(args) });
};

// 표 읽기: select('posts', 'round_id=eq.<id>&order=created_at')
export const select = async (table, query = '') => {
  await signIn();
  return call(`/rest/v1/tvple_${table}?${query}`);
};
