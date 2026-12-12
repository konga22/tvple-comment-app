// 서버 방식(Supabase): 화면이 쓰는 상태 모양(room/round/posts/comments/me)을 서버 표에서 만들어 준다.
// 쓰기는 모두 tvple_ 함수(rpc)로만 한다. 규칙(잠금·방장·호스트)은 서버가 한 번 더 확인한다.
import { enabled, signIn, rpc, select, NET_MSG } from './supabase.js';
export { enabled };

const ROOM_KEY = 'tvple-sb-room';
const CODE_KEY = 'tvple-sb-recovery';
export const roomId = () => localStorage.getItem(ROOM_KEY) || '';
export const setRoom = (id, recovery) => {
  localStorage.setItem(ROOM_KEY, id);
  if (recovery) localStorage.setItem(CODE_KEY + ':' + id, recovery);
};
export const forgetRoom = () => localStorage.removeItem(ROOM_KEY);

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const token = () => JSON.parse(localStorage.getItem('tvple-sb-session') || '{}').access_token;

// 사진: 비공개 저장소라 잠깐 쓰는 주소(서명 주소)로 받는다. 50분 동안 기억해 둔다.
const urlCache = new Map();
async function signed(paths) {
  const need = paths.filter((p) => !(urlCache.get(p)?.exp > Date.now()));
  if (need.length) {
    const res = await fetch(`${URL_}/storage/v1/object/sign/tvple-photos`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 3600, paths: need }),
    });
    if (res.ok) {
      for (const r of await res.json()) {
        // 성공한 주소는 50분 기억. 파일이 아직 없는 사진(올리는 중)은 10초만 '없음'으로 기억해 폴링마다 다시 묻지 않는다.
        if (r.signedURL) urlCache.set(r.path, { url: `${URL_}/storage/v1${r.signedURL}`, exp: Date.now() + 50 * 60 * 1000 });
        else urlCache.set(r.path, { url: '', exp: Date.now() + 10 * 1000 });
      }
    }
  }
  return (p) => urlCache.get(p)?.url || '';
}

async function upload(path, dataUrl, upsert = false) {
  const blob = await (await fetch(dataUrl)).blob();
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 90000); // 사진은 느린 망에서 오래 걸리니 90초
  let res;
  try {
    res = await fetch(`${URL_}/storage/v1/object/tvple-photos/${path}`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${token()}`, 'Content-Type': 'image/jpeg', ...(upsert ? { 'x-upsert': 'true' } : {}) },
      body: blob,
      signal: ac.signal,
    });
  } catch {
    throw new Error(NET_MSG);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok && res.status !== 409 && res.status !== 400) throw new Error('사진을 올리지 못했어요');
  if (res.status === 400) {
    const b = await res.json().catch(() => ({}));
    if (!/Duplicate|already exists/i.test(b.message || '')) throw new Error('사진을 올리지 못했어요');
  }
}

const ms = (t) => (t ? Date.parse(t) : null);

// 서버 표 → 화면 상태. 방이 없으면 null.
export async function load(nick) {
  const rid = roomId();
  if (!rid) return null;
  const uid = await signIn();
  try {
    await rpc('advance', { p_room: rid });
  } catch (e) {
    // 방을 잊는 것은 서버가 '이 방의 멤버가 아님'이라고 분명히 말할 때만. 망이 느리거나 끊겼거나 서버가 잠깐 아픈 것이면 방 번호를 그대로 두고 다시 읽게 한다.
    if (/not a member/i.test(String(e && e.message))) {
      forgetRoom();
      return null;
    }
    throw e;
  }
  const q = `room_id=eq.${rid}`;
  const [rooms, members, rounds, posts, comments] = await Promise.all([
    select('rooms', `select=id,code,name,owner_id,lock,owner_control&id=eq.${rid}`),
    select('members', `${q}&select=user_id,name,avatar_path,notify,joined&order=created_at`),
    select('rounds', `${q}&order=created_at.asc`),
    select('posts', `${q}&order=created_at.asc`),
    select('comments', `${q}&order=created_at.asc`),
  ]);
  const room = rooms[0];
  if (!room) {
    forgetRoom();
    return null;
  }
  const cur = rounds[rounds.length - 1];
  const avatarPaths = members.map((m) => m.avatar_path).filter(Boolean);
  const want = new Set(posts.filter((p) => p.round_id === cur.id || rounds.some((r) => r.winner_post_id === p.id)).map((p) => p.image_path));
  const urlOf = await signed([...want, ...avatarPaths]);
  const mine = members.find((m) => m.user_id === uid);
  return {
    v: 1,
    server: true,
    demo: false,
    me: { id: uid, name: mine?.name || nick, joined: true, avatar: mine?.avatar_path ? urlOf(mine.avatar_path) : '', notify: mine?.notify !== false },
    room: {
      id: room.id,
      code: room.code,
      name: room.name,
      lock: room.lock,
      ownerControl: room.owner_control,
      ownerId: room.owner_id,
      recoveryCode: room.owner_id === uid ? localStorage.getItem(CODE_KEY + ':' + rid) || '' : '',
      members: members.map((m) => ({ id: m.user_id, name: m.name, avatar: m.avatar_path ? urlOf(m.avatar_path) : '' })),
    },
    round: {
      id: cur.id,
      hostId: cur.host_id,
      anyoneWake: cur.any_wake,
      status: cur.status,
      prompt: cur.prompt,
      topic: cur.topic,
      createdAt: ms(cur.created_at),
      openedAt: ms(cur.opened_at),
      autoOpenAt: ms(cur.auto_open_at),
      announceAt: ms(cur.announce_at),
      announcedAt: ms(cur.announced_at),
      winnerPostId: cur.winner_post_id,
      nextHostId: cur.next_host_id,
      streakSkip: cur.streak_skip,
      soloPostId: cur.solo_post_id,
    },
    posts: posts.map((p) => ({
      id: p.id,
      roundId: p.round_id,
      authorId: p.author_id,
      img: urlOf(p.image_path),
      hearts: [],
      saveOpen: p.save_open,
      commentsOn: p.comments_on,
      ts: ms(p.created_at),
    })),
    comments: comments.map((c) => ({
      id: c.id,
      postId: c.post_id,
      authorId: c.author_id,
      name: c.name,
      x: c.x,
      y: c.y,
      text: c.text,
      style: c.style,
      ts: ms(c.created_at),
      taste: c.taste,
    })),
    history: rounds
      .filter((r) => r.winner_post_id && r.id !== cur.id)
      .map((r) => ({ roundId: r.id, postId: r.winner_post_id, prompt: r.prompt, at: ms(r.announced_at) })),
  };
}

export const createRoom = (name, myName) => rpc('create_room', { p_name: name, p_my_name: myName });
export const join = (code, myName) => rpc('join', { p_code: code, p_my_name: myName });
export const updateMe = (name, notify, avatarPath = null) => rpc('update_me', { p_room: roomId(), p_name: name, p_avatar_path: avatarPath, p_notify: notify });
// 프로필 사진: 정사각 512px 사진을 avatar_<내 id>.jpg 로 덮어쓰고 경로를 저장한다(덮어쓰기 정책은 20261212110000 마이그레이션).
export async function setAvatar(dataUrl) {
  if (!dataUrl) return updateMe(null, null, '');
  const uid = await signIn();
  const path = `${roomId()}/avatar_${uid}.jpg`;
  await upload(path, dataUrl, true);
  urlCache.delete(path);
  return updateMe(null, null, path);
}
export const wake = (prompt, topic) => rpc('wake', { p_room: roomId(), p_prompt: prompt, p_topic: topic || '' });
export const nextRound = () => rpc('next_round', { p_room: roomId() });
// 시연용(?demo=1): 방장만 부를 수 있다(20261212120000 마이그레이션)
export const demoAnnounce = () => rpc('demo_announce', { p_room: roomId() });
export const demoReset = () => rpc('demo_reset', { p_room: roomId() });
export const updateRoomSettings = (rid, lock, ownerControl) => rpc('update_room_settings', { p_room: rid || roomId(), p_lock: lock, p_owner_control: ownerControl });
export const updatePost = (id, saveOpen, commentsOn) => rpc('update_post', { p_post: id, p_save_open: saveOpen, p_comments_on: commentsOn });
export const addComment = (post, x, y, text, style) => rpc('add_comment', { p_post: post, p_x: x, p_y: y, p_text: text, p_style: style });
export const deleteComment = (id) => rpc('delete_comment', { p_comment: id });
export const transferOwner = (to) => rpc('transfer_owner', { p_room: roomId(), p_to: to });
export const recoverOwner = (code) => rpc('recover_owner', { p_room: roomId(), p_code: code });
export const renewRecovery = async () => {
  const c = await rpc('renew_recovery', { p_room: roomId() });
  localStorage.setItem(CODE_KEY + ':' + roomId(), c);
  return c;
};
export async function addPost(dataUrl) {
  const p = await rpc('add_post', { p_room: roomId() });
  await upload(p.image_path, dataUrl);
  return p;
}
