// 서버 방식(Supabase): 화면이 쓰는 상태 모양(room/round/posts/comments/me)을 서버 표에서 만들어 준다.
// 쓰기는 모두 tvple_ 함수(rpc)로만 한다. 규칙(잠금·방장·호스트)은 서버가 한 번 더 확인한다.
import { sk } from '../slot.js';
import { enabled, signIn, rpc, select, NET_MSG } from './supabase.js';
export { enabled };

const ROOM_KEY = sk('tvple-sb-room');
const CODE_KEY = sk('tvple-sb-recovery');
export const roomId = () => localStorage.getItem(ROOM_KEY) || '';
// 증분 읽기용 기억: 처음 한 번 전체를 읽고, 그 뒤에는 바뀐 것만 받아 여기에 합친다. 방이 바뀌면 버린다.
let cache = null;
export const setRoom = (id, recovery) => {
  cache = null;
  localStorage.setItem(ROOM_KEY, id);
  if (recovery) localStorage.setItem(CODE_KEY + ':' + id, recovery);
};
export const forgetRoom = () => {
  cache = null;
  localStorage.removeItem(ROOM_KEY);
};

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const token = () => JSON.parse(localStorage.getItem(sk('tvple-sb-session')) || '{}').access_token;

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
        // 성공한 주소는 50분 기억. 파일이 아직 없는 사진(올리는 중)은 1.5초만 '없음'으로 기억한다(읽기 주기 2초마다 다시 묻고, 올리기가 끝나면 바로 보인다).
        if (r.signedURL) urlCache.set(r.path, { url: `${URL_}/storage/v1${r.signedURL}`, exp: Date.now() + 50 * 60 * 1000 });
        else urlCache.set(r.path, { url: '', exp: Date.now() + 1500 });
      }
    }
  }
  // 처음 보는 파일은 앞 1바이트만 받아 파일 종류(사진·영상)를 알아 둔다. 한 번 알면 다시 묻지 않는다
  await Promise.all(paths.filter((p) => urlCache.get(p)?.url && !kindCache.has(p) && !/avatar_/.test(p)).map(async (p) => {
    try {
      const r = await fetch(urlCache.get(p).url, { headers: { Range: 'bytes=0-0' } });
      kindCache.set(p, /^video\//.test(r.headers.get('content-type') || '') ? 'video' : 'image');
    } catch {}
  }));
  return (p) => urlCache.get(p)?.url || '';
}
const kindCache = new Map();
const kindOf = (p) => kindCache.get(p) || 'image';

// data: 사진 dataURL 글자, 또는 영상 파일(Blob). 영상도 서버가 정한 같은 경로(…/<글 id>.jpg)에 올리고 파일 종류만 영상으로 적는다.
// (서버 표·저장소 규칙을 바꾸지 않으려고. 받는 쪽은 파일 종류를 보고 영상인지 안다: kindOf)
async function upload(path, data, upsert = false) {
  const blob = typeof data === 'string' ? await (await fetch(data)).blob() : data;
  const video = /^video\//.test(blob.type);
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), video ? 240000 : 90000); // 느린 망: 사진 90초, 영상 4분
  let res;
  try {
    res = await fetch(`${URL_}/storage/v1/object/tvple-photos/${path}`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${token()}`, 'Content-Type': video ? blob.type : 'image/jpeg', ...(upsert ? { 'x-upsert': 'true' } : {}) },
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

// 서버는 한 번에 최대 1000줄만 돌려준다(PostgREST 기본값). 큰 방은 쪽으로 나눠 끝까지 읽는다.
// total을 알면 그만큼 모이면 멈추고, 모르면 빈 쪽이 나올 때까지 읽는다. 읽는 중 새로 달린 댓글은 뒤에 붙으니 순서가 밀리지 않는다.
const selectAll = async (table, query, total = null) => {
  const out = [];
  for (let guard = 0; guard < 200; guard++) {
    const rows = await select(table, `${query}&limit=1000&offset=${out.length}`);
    out.push(...rows);
    if (!rows.length || (total !== null && out.length >= total)) break;
  }
  return out;
};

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
  if (!cache || cache.rid !== rid) cache = { rid, rounds: [], posts: new Map(), comments: new Map(), cursor: '', members: [], membersAt: 0 };
  const c = cache;
  const first = !c.rounds.length;
  const lastId = first ? '' : c.rounds[c.rounds.length - 1].id;
  // 한 번에 읽는다(방 1줄 안에 멤버·회차·사진·댓글을 끼워 받는다). 첫 읽기는 전체, 그 뒤에는 바뀐 것만:
  // 가장 최근 회차 1줄 + 이번 회차 사진 + 마지막 시각 이후 댓글 + 댓글 전체 개수. 멤버는 작아서 매번 전부 받는다.
  // 멤버 목록은 방이 커질수록 무거워서 15초에 한 번만 통째로 받고, 그 사이에는 사람 수만 본다(사람 수가 달라지면 바로 다시 받는다). 내가 이름·사진을 바꿀 때는 바로 받는다.
  const MEMBERS = 'user_id,name,avatar_path,notify,joined';
  const needMembers = first || Date.now() - c.membersAt > 15000;
  const embed = `${needMembers ? `members:tvple_members(${MEMBERS})` : 'mcount:tvple_members(count)'},rounds:tvple_rounds(*),posts:tvple_posts(*),comments:tvple_comments(*),total:tvple_comments(count),ptotal:tvple_posts(count)`;
  const filt = first
    ? 'rounds.order=created_at.asc&posts.order=created_at.asc&comments.order=created_at.asc'
    : `rounds.order=created_at.desc&rounds.limit=1&posts.round_id=eq.${lastId}&comments.created_at=gte.${c.cursor || '1970-01-01T00:00:00Z'}&comments.order=created_at.asc`;
  const rooms = await select('rooms', `id=eq.${rid}&select=id,code,name,owner_id,lock,owner_control,${embed}${needMembers ? '&members.order=created_at' : ''}&${filt}`);
  const room = rooms[0];
  if (!room) {
    forgetRoom();
    return null;
  }
  if (needMembers) {
    c.members = room.members;
    c.membersAt = Date.now();
  } else if (room.mcount && room.mcount[0] && room.mcount[0].count !== c.members.length) {
    c.members = await select('members', `${q}&select=${MEMBERS}&order=created_at`);
    c.membersAt = Date.now();
  }
  const members = c.members;
  const roundsIn = room.rounds;
  const postsIn = room.posts;
  const commentsIn = room.comments;
  const postTotal = room.ptotal && room.ptotal[0] ? room.ptotal[0].count : null;
  const commentTotal = room.total && room.total[0] ? room.total[0].count : null;
  let rounds;
  if (first) rounds = roundsIn;
  else if (roundsIn[0] && roundsIn[0].id !== lastId) {
    // 새 회차가 생겼다(자는 동안 발표·다음 회차가 지나갔을 수 있다): 회차와 사진을 전체로 다시 읽어 맞춘다
    rounds = await selectAll('rounds', `${q}&order=created_at.asc,id.asc`);
    c.posts = new Map((await selectAll('posts', `${q}&order=created_at.asc,id.asc`)).map((p) => [p.id, p])); // 읽은 뒤에 바꿔서, 중간에 끊겨도 기억이 반쯤 비지 않는다
  } else rounds = roundsIn[0] ? [...c.rounds.slice(0, -1), roundsIn[0]] : c.rounds;
  c.rounds = rounds;
  for (const p of postsIn) c.posts.set(p.id, p);
  // 사진도 개수가 다르면(시연 '라운드 초기화'처럼 같은 회차의 사진이 지워짐) 사진을 전체로 다시 읽는다
  if (postTotal !== null && postTotal !== c.posts.size) {
    c.posts = new Map((await selectAll('posts', `${q}&order=created_at.asc,id.asc`)).map((p) => [p.id, p]));
  } // 같은 id는 덮어써서 두 번 들어가지 않고, 저장 허용·댓글 허용 같은 바뀐 값도 반영된다
  for (const m of commentsIn) c.comments.set(m.id, m);
  // 개수가 서로 다르면(지워졌거나 빠졌다) 댓글만 전체로 다시 읽어 맞춘다. 지운 댓글은 이 길로만 사라진다.
  if (commentTotal !== null && commentTotal !== c.comments.size) {
    c.comments = new Map((await selectAll('comments', `${q}&order=created_at.asc,id.asc`, commentTotal)).map((m) => [m.id, m]));
  }
  // 시각 순서(같은 시각이면 id 순). 서버가 돌려주는 시각 글자는 끝자리 0이 빠질 수 있어 글자가 아니라 숫자로 비교한다
  const byTime = (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : 1);
  const posts = [...c.posts.values()].sort(byTime);
  const comments = [...c.comments.values()].sort(byTime);
  const last = comments.length ? comments[comments.length - 1].created_at : '';
  // 끝 시각에서 10초 되돌려 읽는다: 늦게 확정된 댓글이 있어도 놓치지 않고, 겹친 것은 id로 걸러진다
  c.cursor = last ? new Date(Date.parse(last) - 10000).toISOString() : '';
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
      kind: kindOf(p.image_path),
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
const freshMembers = () => {
  if (cache) cache.membersAt = 0;
};
export const updateMe = (name, notify, avatarPath = null) => (freshMembers(), rpc('update_me', { p_room: roomId(), p_name: name, p_avatar_path: avatarPath, p_notify: notify }));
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
export const transferOwner = (to) => (freshMembers(), rpc('transfer_owner', { p_room: roomId(), p_to: to }));
export const recoverOwner = (code) => (freshMembers(), rpc('recover_owner', { p_room: roomId(), p_code: code }));
export const renewRecovery = async () => {
  const c = await rpc('renew_recovery', { p_room: roomId() });
  localStorage.setItem(CODE_KEY + ':' + roomId(), c);
  return c;
};
export async function addPost(data) {
  const p = await rpc('add_post', { p_room: roomId() });
  await upload(p.image_path, data);
  if (typeof data !== 'string') kindCache.set(p.image_path, 'video');
  return p;
}
