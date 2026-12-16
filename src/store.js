// 상태 저장소 + 하루 흐름 규칙.
// 서버 작업(정해진 시각에 도는 일)은 두지 않는다. 방을 열 때와 1초마다 현재 시각으로 계산해서 상태를 바꾼다.
import { seed, randomNick, fakePhoto } from './fake.js';
import { uid, cut } from './util.js';
import * as sv from './backend/server.js';
import { toast } from './util.js';
import { sk } from './slot.js';
import { buildDemo, ROOMS as DEMO_ROOMS } from './demoData.js';
const toastErr = (m) => toast(m);

// 서버 방식: .env.local 에 Supabase 값이 있을 때만 켜진다. 없으면 아래 localStorage 시제품 그대로.
// 구경하기: 처음 연 사람이 앱에 실린 목데이터 방(src/demoData.js)을 서버 없이 둘러본다. 이 탭에서만 켜지고, 바뀐 것은 저장하지 않는다.
const BROWSE = sk('tvple-browse');
let browseKey = '';
try {
  browseKey = sessionStorage.getItem(BROWSE) || '';
} catch {}
if (browseKey && !DEMO_ROOMS.some((r) => r.key === browseKey)) browseKey = '';
export const browsing = !!browseKey;
export const demoRoomList = DEMO_ROOMS.map((r) => ({ key: r.key, name: r.name, sub: r.sub }));
export function enterBrowse(key) {
  try {
    sessionStorage.setItem(BROWSE, key);
  } catch {}
  location.hash = '#/';
  location.reload();
}
export function leaveBrowse() {
  try {
    sessionStorage.removeItem(BROWSE);
  } catch {}
  location.hash = '#/new';
  location.reload();
}
export const serverMode = sv.enabled && !browsing;

const KEY = sk('tvple-proto-v1');
const HOUR = 3600 * 1000;
export const AUTO_OPEN_TEXT = '오늘 호스트 잠수! 아무나 첫 컷 던져';

let data = null;
try {
  data = browsing ? buildDemo(browseKey) : serverMode ? null : JSON.parse(localStorage.getItem(KEY) || 'null');
} catch {
  data = null;
}
if (!data || data.v !== 1) data = seed();

const subs = new Set();
let lastSig = '';
export const get = () => data;
export const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};
export let saveFailed = false;

function persist() {
  if (serverMode || browsing) return; // 서버가 기준이라 이 폰에는 저장하지 않는다. 구경 중인 것도 저장하지 않는다
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    saveFailed = false;
  } catch {
    saveFailed = true; // 사진이 쌓여 저장 공간이 찼다. 새로고침하면 마지막 상태가 사라진다
  }
}

export function update(fn) {
  lastSig = ''; // 이 폰에서 바꾼 것은 다음 읽기에서 서버 내용으로 맞춘다
  fn(data);
  normalize(data);
  persist();
  subs.forEach((f) => f(data));
}

// 1초마다 부른다. 시각이 지나 상태가 바뀌었으면(밤 10시 발표, 저녁 8시 자동 오픈) 저장하고 알린다.
const tickSubs = new Set();
export const onTick = (f) => {
  tickSubs.add(f);
  return () => tickSubs.delete(f);
};
export function tick() {
  const st = data.round.status;
  normalize(data);
  if (data.round.status !== st) {
    persist();
    subs.forEach((f) => f(data));
  } else tickSubs.forEach((f) => f(data));
}

// ----- 서버 방식 -----
let pulling = false;
// 시험 도구(tools/devices.html, ?harness=1)가 '서버에서 읽은 시각'을 알 수 있게 하는 훅. 평소에는 비어 있다.
let loaded = false; // 서버에서 방을 한 번이라도 읽었나(못 읽었으면 자리 채움 데이터가 보이면 안 된다)
export const hasLoaded = () => loaded;
export let onPulled = null;
export const setOnPulled = (f) => (onPulled = f);
export async function pull() {
  if (!serverMode || pulling) return;
  pulling = true;
  try {
    const s = await sv.load(data?.me?.name || randomNick());
    loaded = true;
    if (s) {
      // 서버에서 읽은 내용이 그대로면 화면을 다시 그리지 않는다(입력 중 포커스·글자·깜빡임 보호)
      const sig = JSON.stringify(s);
      if (sig !== lastSig) {
        lastSig = sig;
        data = s;
        subs.forEach((f) => f(data));
      }
      if (onPulled) onPulled();
    }
  } catch (e) {
    console.warn('서버에서 읽지 못했어요', e);
  } finally {
    pulling = false;
  }
}
export const hasRoom = () => !serverMode || !!sv.roomId();
let inited = false;
export async function initServer() {
  if (!serverMode) return;
  if (!inited) data = seed(); // 방이 없을 때 화면이 깨지지 않게 하는 빈 자리. 실제 화면은 방 만들기·초대로 간다.
  await pull();
  if (inited) return; // 다시 시도로 또 불렀을 때 주기 읽기·리스너를 두 번 달지 않는다
  inited = true;
  schedule();
  // 화면이 다시 보이면(앱 전환·잠금 해제) 바로 한 번 읽는다
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pull();
  });
}
// 읽기 주기: 홈 2초(바뀐 것만 받아 가벼워서 반대편에 3초 안에 보이게), 사진 상세 1.5초(댓글이 빨리 보이게). 숨은 화면에서는 읽지 않는다.
let pullMs = 2000;
let timer = null;
function schedule() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (!document.hidden) pull();
  }, pullMs);
}
export function setPullRate(ms) {
  if (!serverMode || ms === pullMs) return;
  pullMs = ms;
  schedule();
}
async function act(fn) {
  const r = await fn();
  await pull();
  return r;
}
export async function joinByCode(code) {
  if (sv.roomId() && data.room?.code === code) return;
  const rid = await sv.join(code, randomNick());
  sv.setRoom(rid);
  await pull();
}
// 한 곳에서 부르는 쓰기: 화면은 서버 방식인지 몰라도 된다.
export async function doWake({ prompt, topic }) {
  if (serverMode) return act(() => sv.wake(prompt, topic));
  update((s) => wake(s, { prompt, topic }));
}
export async function setRoomSetting(key, value) {
  if (serverMode) return act(() => sv.updateRoomSettings(null, key === 'lock' ? value : null, key === 'ownerControl' ? value : null));
  update((d) => (d.room[key] = value));
}
export async function setPostFlag(id, key, value) {
  if (serverMode) return act(() => sv.updatePost(id, key === 'saveOpen' ? value : null, key === 'commentsOn' ? value : null));
  update((s) => (s.posts.find((p) => p.id === id)[key] = value));
}
export async function deleteComment(id) {
  if (serverMode) return act(() => sv.deleteComment(id));
  update((st) => (st.comments = st.comments.filter((c) => c.id !== id)));
}
export async function setNotify(on) {
  if (serverMode) return act(() => sv.updateMe(null, on));
  update((st) => (st.me.notify = on));
}

export function resetAll() {
  if (serverMode) return;
  data = browsing ? buildDemo(browseKey) : seed();
  persist();
  subs.forEach((f) => f(data));
}

// 정해진 시각이 지났는지 방을 열 때 계산한다(서버 작업 없이).
export function nextAt(hour, from) {
  const d = new Date(from);
  d.setHours(hour, 0, 0, 0);
  if (+d <= from) d.setDate(d.getDate() + 1);
  return +d;
}

export function normalize(d, now = Date.now()) {
  if (serverMode) return; // 시각 규칙은 서버(tvple_advance)가 계산한다
  const r = d.round;
  if (r.status === 'idle' && now >= r.autoOpenAt) {
    r.status = 'open';
    r.openedAt = r.autoOpenAt;
    r.prompt = AUTO_OPEN_TEXT;
    r.auto = true;
    r.announceAt = nextAt(22, now);
  }
  if (r.status === 'open' && now >= r.announceAt) announce(d, now);
}

// ----- 읽기 -----
export const me = (d = data) => d.me;
export const nameOf = (id, d = data) => d.room.members.find((m) => m.id === id)?.name || '누군가';
export const roundPosts = (d = data) =>
  d.posts.filter((p) => p.roundId === d.round.id).sort((a, b) => a.ts - b.ts);
export const commentsOf = (postId, d = data) =>
  d.comments.filter((c) => c.postId === postId).sort((a, b) => a.ts - b.ts);
// 표지 기준(사용자 결정 12/12): 사진 주인 본인의 댓글은 세지 않는다.
export const RANK_CAP = 5; // 한 사람이 한 사진에서 점수로 인정받는 댓글 수 상한
const othersOf = (p, d) => commentsOf(p.id, d).filter((c) => c.authorId !== p.authorId);
export const commenterCount = (p, d = data) => new Set(othersOf(p, d).map((c) => c.authorId)).size;
export const score = (p, d = data) => {
  const per = new Map();
  othersOf(p, d).forEach((c) => per.set(c.authorId, (per.get(c.authorId) || 0) + 1));
  return [...per.values()].reduce((a, n) => a + Math.min(n, RANK_CAP), 0);
};
export const MIN_POSTS_FOR_CROWN = 2; // 표지는 사진이 2장 이상일 때만
export const soloPost = (d = data) => d.posts.find((p) => p.id === d.round.soloPostId) || null;
export const iPosted = (d = data) => roundPosts(d).some((p) => p.authorId === d.me.id);
export const isHost = (d = data) => d.round.hostId === d.me.id;
export const isRoomOwner = (d = data) => d.room.ownerId === d.me.id;
export const avatarOf = (id, d = data) =>
  d.room.members.find((m) => m.id === id)?.avatar || (id === d.me.id ? d.me.avatar : '') || '';
// 방장이 켜 둔 방에서만 사진 주인이 댓글을 지우고 끌 수 있다 (사용자 결정, 기본 켜짐 확정)
export const ownerControlOn = (d = data) => d.room.ownerControl !== false;
export const winnerPost = (d = data) => d.posts.find((p) => p.id === d.round.winnerPostId) || null;

export function phase(d = data) {
  return d.round.status; // idle | open | announced
}

// 지금 이 폰의 사람이 댓글을 달 수 있나. 이유까지 돌려준다.
export function commentGate(d = data, post = null) {
  if (d.round.status === 'announced') return { ok: false, why: 'closed' };
  if (post && post.roundId !== d.round.id) return { ok: false, why: 'closed' }; // 지난 라운드 사진
  if (post && d.room.ownerControl !== false && post.commentsOn === false) return { ok: false, why: 'off' };
  if (!d.room.lock) return { ok: true };
  if (iPosted(d)) return { ok: true };
  const mine = d.comments.filter(
    (c) => c.authorId === d.me.id && roundPosts(d).some((p) => p.id === c.postId)
  ).length;
  if (mine === 0) return { ok: true, taste: true }; // 잠금 방에서도 누구나 하루 1개는 공짜
  return { ok: false, why: 'lock' };
}

export function wakeEligibility(d = data, now = Date.now()) {
  const r = d.round;
  if (r.status !== 'idle') return 'none';
  if (r.hostId === d.me.id || r.anyoneWake) return 'host'; // 호스트의 특권은 방 깨우기 알림 하나
  return 'wait';
}

export function countdownText(d = data, now = Date.now()) {
  const r = d.round;
  if (r.status === 'announced') return '오늘의 표지가 나왔어요';
  if (r.status === 'idle') {
    if (r.anyoneWake) return '오늘은 아무나 방을 깨울 수 있어요';
    return `저녁 8시까지 안 깨우면 방이 저절로 열려요`;
  }
  const left = Math.max(0, r.announceAt - now);
  const s = Math.ceil(left / 1000);
  const t =
    s >= 3600
      ? `${Math.floor(s / 3600)}시간${Math.floor((s % 3600) / 60) ? ` ${Math.floor((s % 3600) / 60)}분` : ''}`
      : s >= 60
        ? `${Math.floor(s / 60)}분`
        : `${s}초`;
  return `표지 발표까지 ${t}`;
}

// ----- 쓰기 (update 안에서 부른다) -----
export function wake(d, { prompt, topic }, now = Date.now()) {
  const r = d.round;
  r.status = 'open';
  r.openedAt = now;
  r.prompt = (prompt || '').trim() || '뭐해?';
  r.topic = topic || '';
  r.wokenBy = d.me.id;
  r.announceAt = nextAt(22, now);
}

// 표지 고르기(서버 20261212140000_tvple_cover.sql과 같은 기준): 댓글 단 사람 수(본인 제외) → 댓글 수(본인 제외, 사람당 5개까지) → 먼저 올린 사진.
// roundPosts가 올린 시각 순이라 같은 점수면 앞선 사진이 먼저 나온다(sort는 안정 정렬).
export function rankPosts(d = data) {
  return [...roundPosts(d)].sort(
    (a, b) => commenterCount(b, d) - commenterCount(a, d) || score(b, d) - score(a, d)
  );
}

export function announce(d, now = Date.now()) {
  const r = d.round;
  const ps = roundPosts(d);
  const ranked = rankPosts(d);
  const w = ps.length >= MIN_POSTS_FOR_CROWN ? ranked[0] : null; // 사진 2장 이상일 때만 표지
  let nextHostId = null;
  r.streakSkip = false;
  if (w) {
    // 같은 사람이 2번 연속 표지면 내일 호스트는 다음 순서(다른 사람)에게 넘어간다.
    const last = d.history[d.history.length - 1];
    const lastAuthor = last && d.posts.find((p) => p.id === last.postId)?.authorId;
    if (lastAuthor && lastAuthor === w.authorId) {
      const second = ranked.find((p) => p.authorId !== w.authorId);
      if (second) {
        nextHostId = second.authorId;
        r.streakSkip = true;
      }
    } else nextHostId = w.authorId;
  }
  r.status = 'announced';
  r.announcedAt = now;
  r.winnerPostId = w ? w.id : null;
  r.soloPostId = !w && ps.length === 1 ? ps[0].id : null; // 혼자 올린 날
  r.nextHostId = nextHostId; // 없으면 내일은 아무나 깨운다
}

export function announceNow() {
  update((d) => {
    if (d.round.status === 'idle') wake(d, { prompt: '시연용으로 바로 깨웠어요' });
    if (d.round.status === 'open') announce(d);
  });
}

// 시연용: 지금 표지 발표 / 오늘 라운드 초기화 (주소에 ?demo=1 일 때만 방 설정 맨 아래에 보인다)
export const demoOn = new URLSearchParams(location.search).get('demo') === '1';
export async function demoAnnounce() {
  if (serverMode) return act(() => sv.demoAnnounce());
  announceNow();
}
export async function demoReset() {
  if (serverMode) return act(() => sv.demoReset());
  update((d) => {
    const ids = d.posts.filter((p) => p.roundId === d.round.id).map((p) => p.id);
    d.posts = d.posts.filter((p) => !ids.includes(p.id));
    d.comments = (d.comments || []).filter((c) => !ids.includes(c.postId));
    Object.assign(d.round, { status: 'open', announcedAt: null, winnerPostId: null, nextHostId: null, streakSkip: false, soloPostId: null });
  });
}

export function startNextRound() {
  if (serverMode) return act(() => sv.nextRound());
  update((d) => {
    const r = d.round;
    const hostId = r.nextHostId || null;
    if (r.winnerPostId) d.history.push({ roundId: r.id, postId: r.winnerPostId, prompt: r.prompt, at: r.announcedAt || Date.now() });
    const now = Date.now();
    d.round = {
      id: `r_${uid()}`,
      hostId,
      anyoneWake: !hostId,
      prompt: '',
      topic: '',
      status: 'idle',
      createdAt: now,
      openedAt: null,
      autoOpenAt: nextAt(20, now),
      announceAt: null,
      winnerPostId: null,
    };
  });
}

export function makeHostSleep() {
  // 시연: 호스트가 잠수한 날을 만든다. 새 라운드를 열고 마감 시각을 지금으로 당긴다.
  startNextRound();
  update((d) => {
    d.round.autoOpenAt = Date.now() - 1;
  });
}

// img: 사진 dataURL 글자, 또는 영상 파일(File/Blob). 영상은 이 기기 방식에선 이 화면 동안만 남는 주소로 둔다(저장 공간이 작아서)
export function addPost(img) {
  if (serverMode) return act(() => sv.addPost(img));
  const video = typeof img !== 'string';
  update((d) => {
    d.posts.push({
      id: `p_${uid()}`,
      roundId: d.round.id,
      authorId: d.me.id,
      img: video ? URL.createObjectURL(img) : img,
      ...(video ? { kind: 'video' } : {}),
      hearts: [],
      saveOpen: false,
      commentsOn: true,
      ts: Date.now(),
    });
    if (!d.me.joined) {
      d.me.joined = true;
      d.room.members.push({ id: d.me.id, name: d.me.name });
    }
  });
}

export function addFakePost() {
  const kinds = ['desk', 'ramen', 'lecture', 'cat'];
  const k = kinds[Math.floor(Math.random() * kinds.length)];
  addPost(fakePhoto(k, data.me.name));
}

export function addComment(postId, { x, y, text, style, name, onFail }) {
  const gate = commentGate(data, data.posts.find((p) => p.id === postId));
  if (!gate.ok) return null;
  if (serverMode) {
    // 먼저 화면에 보이고(손맛), 서버가 거절하면 지운다. 성공하면 서버 값으로 바뀐다.
    const tmp = { id: `tmp_${uid()}`, postId, authorId: data.me.id, name: cut((name || data.me.name).trim(), 8) || data.me.name, x, y, text: cut(text.trim(), 20), style, ts: Date.now(), taste: !!gate.taste };
    data.comments.push(tmp);
    subs.forEach((f) => f(data));
    sv.addComment(postId, x, y, tmp.text, style)
      .catch((e) => {
        const m = String(e.message || '');
        const why = m.includes('lock') ? '내 컷을 올려야 더 달 수 있어요' : m.includes('too fast') ? '조금만 천천히 달아 주세요 (2초에 하나)' : m.includes('closed') ? '마감된 사진이라 달 수 없어요' : m.includes('off') ? '이 사진은 댓글을 받지 않아요' : '댓글을 달지 못했어요. 다시 눌러 주세요';
        data.comments = data.comments.filter((c) => c.id !== tmp.id);
        subs.forEach((f) => f(data));
        if (onFail) onFail(why);
        else toastErr(why);
      })
      .finally(() => pull());
    return tmp;
  }
  const c = {
    id: `c_${uid()}`,
    postId,
    authorId: data.me.id,
    name: cut((name || data.me.name).trim(), 8) || data.me.name,
    x,
    y,
    text: cut(text.trim(), 20),
    style,
    ts: Date.now(),
    taste: !!gate.taste,
  };
  update((d) => d.comments.push(c));
  return c;
}

// 이름을 바꾸면 방금 단 맛보기 댓글의 작성자 이름도 같이 바뀐다
export function renameMe(name) {
  if (serverMode) return act(() => sv.updateMe(cut((name || '').trim(), 8) || data.me.name, null));
  update((d) => {
    const n = cut((name || '').trim(), 8) || d.me.name;
    d.me.name = n;
    const m = d.room.members.find((x) => x.id === d.me.id);
    if (m) m.name = n;
    d.comments.forEach((c) => {
      if (c.authorId === d.me.id) c.name = n;
    });
  });
}

export function becomeGuest() {
  update((d) => {
    d.room.members = d.room.members.filter((m) => m.id !== d.me.id);
    d.me = { id: `g_${uid()}${uid()}`, name: randomNick(), joined: false };
    // 민수가 방금 깨운 상태로 보여 준다
    if (d.round.status === 'idle') wake(d, { prompt: '뭐해? 지금 책상 찍어', topic: '' });
    if (d.round.status === 'announced') {
      d.round.status = 'open';
      d.round.announceAt = Date.now() + 3 * HOUR;
      d.round.winnerPostId = null;
    }
  });
}

export function createRoom({ name, myName, lock = true, ownerControl = true }) {
  if (serverMode)
    return (async () => {
      const r = await sv.createRoom(name, cut((myName || '나').trim(), 8) || '나');
      sv.setRoom(r.room_id, r.recovery_code);
      if (!lock || !ownerControl) await sv.updateRoomSettings(r.room_id, lock, ownerControl);
      await pull();
    })();
  update((d) => {
    d.me.name = cut((myName || '나').trim(), 8) || '나';
    d.me.joined = true;
    const now = Date.now();
    d.demo = false;
    d.room = {
      id: `room_${uid()}`,
      code: `${uid()}${uid()}`.slice(0, 10),
      name: cut((name || '우리 방').trim(), 12) || '우리 방',
      lock,
      ownerControl,
      ownerId: d.me.id,
      recoveryCode: String(Math.floor(1000 + Math.random() * 9000)),
      members: [{ id: d.me.id, name: d.me.name, avatar: d.me.avatar || '' }],
    };
    d.posts = [];
    d.comments = [];
    d.history = [];
    d.round = {
      id: `r_${uid()}`,
      hostId: d.me.id,
      prompt: '',
      topic: '',
      status: 'idle',
      createdAt: now,
      openedAt: null,
      autoOpenAt: nextAt(20, now),
      announceAt: null,
      winnerPostId: null,
    };
  });
}

export const inviteLink = (d = data) =>
  `${location.origin}${location.pathname}#/i/${d.room.code}`;
export const shortLink = (d = data) => `${location.host}/#/i/${d.room.code}`;

// ----- 프로필 사진, 방장 넘기기, 방장 복구 코드 -----
export function setMyAvatar(img) {
  if (serverMode) return act(() => sv.setAvatar(img));
  update((d) => {
    d.me.avatar = img || '';
    const m = d.room.members.find((x) => x.id === d.me.id);
    if (m) m.avatar = img || '';
  });
}

// 방장만 다른 멤버에게 방장을 넘긴다.
export function transferOwner(memberId) {
  if (serverMode) return act(() => sv.transferOwner(memberId));
  update((d) => {
    if (d.room.ownerId !== d.me.id) return;
    if (!d.room.members.some((m) => m.id === memberId)) return;
    d.room.ownerId = memberId;
  });
}

const MAX_FAILS = 5;
const LOCK_MS = 60 * 1000;
// 방장 복구 코드를 넣어 방장 자격을 되찾는다. 틀리면 5번 뒤 1분 막는다.
// (시제품은 코드를 이 폰에 그대로 둔다. 서버 단계에서는 해시로만 저장하고 시도 제한도 서버가 센다.)
export function recoverOwner(code, now = Date.now()) {
  if (serverMode) return act(() => sv.recoverOwner(code));
  const d = data;
  if ((d.me.lockUntil || 0) > now) return { ok: false, wait: Math.ceil((d.me.lockUntil - now) / 1000) };
  const good = String(code || '').trim() === String(d.room.recoveryCode);
  update((s) => {
    if (good) {
      s.room.ownerId = s.me.id;
      s.me.fails = 0;
    } else {
      s.me.fails = (s.me.fails || 0) + 1;
      if (s.me.fails >= MAX_FAILS) {
        s.me.lockUntil = now + LOCK_MS;
        s.me.fails = 0;
      }
    }
  });
  if (good) return { ok: true };
  const locked = (data.me.lockUntil || 0) > now;
  return locked ? { ok: false, wait: Math.ceil(LOCK_MS / 1000) } : { ok: false, left: MAX_FAILS - (data.me.fails || 0) };
}

// 방장이 내 설정에서 코드를 다시 볼 때마다 새 코드로 바꾼다. 옛 코드는 더는 안 된다.
// (서버는 해시만 가지므로 옛 코드를 다시 보여 줄 수 없다. 시제품도 같은 동작으로 맞춘다.)
export function renewRecoveryCode() {
  if (serverMode) return act(() => sv.renewRecovery());
  let code = '';
  update((d) => {
    if (d.room.ownerId !== d.me.id) return;
    do code = String(Math.floor(1000 + Math.random() * 9000));
    while (code === d.room.recoveryCode);
    d.room.recoveryCode = code;
  });
  return code;
}
