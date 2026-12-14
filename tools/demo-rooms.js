// 발표용 데모 방: src/demoData.js의 방 3개(실제 사진·댓글)를 서버에 만들고, 지운다. 개발 서버에서만 연다(tools/demo-rooms.html).
// 쓰는 것은 앱과 같은 공개 키와 익명 사용자 토큰뿐이다. 이 브라우저의 사용자가 세 방의 방장이고, 친구들은 이 실행 안에서만 만든 익명 사용자다(방마다 이름만 다르게 들어간다).
import { signIn } from '../src/backend/supabase.js';
import { ROOMS } from '../src/demoData.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const LIST = 'tvple-demo-rooms'; // 만든 방(지울 때 쓴다). 이 브라우저에만 저장
const $ = (id) => document.getElementById(id);
const log = (m) => ($('log').textContent += m + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function http(path, init, token) {
  const res = await fetch(`${URL_}${path}`, { ...init, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init && init.headers) } });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${path} → ${body?.message || body?.msg || res.status}`);
  return body;
}
function person(name, token, id) {
  return {
    name,
    id,
    token,
    rpc: (fn, args) => http(`/rest/v1/rpc/tvple_${fn}`, { method: 'POST', body: JSON.stringify(args) }, token),
    upload: (path, blob) => http(`/storage/v1/object/tvple-photos/${path}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob }, token),
  };
}
async function friend(name) {
  const s = await http('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ data: {} }) });
  return person(name, s.access_token, s.user.id);
}
async function me(name) {
  const uid = await signIn(); // 앱과 같은 익명 로그인(이 브라우저의 사용자)
  const token = JSON.parse(localStorage.getItem('tvple-sb-session')).access_token;
  return person(name, token, uid);
}

// 사진: public/demo/<파일>.jpg (5:8로 잘라 둔 것, tools/crop-demo.sh). 개발 서버가 /demo/ 로 준다.
const photoCache = new Map();
async function jpeg(file) {
  if (!photoCache.has(file)) {
    const r = await fetch(`/demo/${file}.jpg`);
    if (!r.ok) throw new Error(`사진이 없어요: public/demo/${file}.jpg`);
    photoCache.set(file, await r.blob());
  }
  return photoCache.get(file);
}
async function post(u, room, file) {
  const p = await u.rpc('add_post', { p_room: room });
  await u.upload(p.image_path, await jpeg(file));
  return p;
}

// 사람마다 약 2초 간격 제한이 있어 사람별로 차례대로, 사람끼리는 동시에 단다.
// 규칙(첫 댓글 1개는 공짜, 2개째부터는 내 사진을 올려야 함) 때문에 그 라운드에 사진을 올린 뒤에 단다.
async function commentAll(byName, room, posts) {
  const jobs = new Map(); // 이름 → [[post, comment], ...]
  for (const p of posts) for (const c of p.cm) {
    if (c[0] === p.by) continue; // 자기 사진에는 달지 않는다
    if (!jobs.has(c[0])) jobs.set(c[0], []);
    jobs.get(c[0]).push([p, c]);
  }
  await Promise.all([...jobs].map(async ([name, list]) => {
    for (const [p, [, x, y, text, style]] of list) {
      await sleep(2300);
      try {
        await byName(name).rpc('add_comment', { p_post: p.id, p_x: x, p_y: y, p_text: text, p_style: style });
      } catch (e) {
        log(`  댓글 건너뜀(${name}): ${e.message}`);
      }
    }
  }));
}

// 한 라운드: 모두 사진 1장씩(내 것이 정해진 사람은 그 파일, 아니면 다른 사진을 가져다 쓴다) → 댓글
async function round(byName, R, room, items) {
  const posts = [];
  for (const name of R.members) {
    const it = items.find((x) => x.by === name);
    const file = it ? it.file : items[0].file; // 표지가 아닌 사람의 사진은 앨범에 안 보인다
    const made = await post(byName(name), room, file);
    posts.push({ id: made.id, by: name, cm: it ? it.cm : [] });
  }
  await commentAll(byName, room, posts);
  return posts;
}

async function makeRoom(R, owner, friends) {
  const people = [owner, ...friends.slice(0, R.members.length - 1)];
  const byName = (n) => people[Math.max(0, R.members.indexOf(n))];
  const byId = (id) => people.find((p) => p.id === id);
  const r = await owner.rpc('create_room', { p_name: R.name, p_my_name: R.members[0] });
  const room = r.room_id;
  for (let i = 1; i < R.members.length; i++) await people[i].rpc('join', { p_code: r.code, p_my_name: R.members[i] });
  log(`  [${R.name}] 방 만들기·친구 ${R.members.length - 1}명 입장`);
  let host = owner;
  const past = [...R.past].sort((a, b) => b.daysAgo - a.daysAgo); // 오래된 것부터
  for (const [i, pr] of past.entries()) {
    await host.rpc('wake', { p_room: room, p_prompt: pr.prompt, p_topic: '' });
    await round(byName, R, room, [pr]);
    await owner.rpc('demo_announce', { p_room: room }); // 표지 발표(방장)
    const next = await owner.rpc('next_round', { p_room: room });
    host = next.host_id ? byId(next.host_id) || owner : owner;
    log(`  [${R.name}] 지난 표지 ${i + 1}개 (${pr.file})`);
  }
  await host.rpc('wake', { p_room: room, p_prompt: R.prompt, p_topic: '' });
  await round(byName, R, room, R.today);
  log(`  [${R.name}] 오늘 사진 ${R.today.length}장 + 댓글 ${R.today.reduce((n, t) => n + t.cm.length, 0)}개 완료`);
  return { room, code: r.code, recovery: r.recovery_code, name: R.name };
}

const dryOn = () => $('dry') && $('dry').checked;
async function make() {
  $('make').disabled = true;
  $('log').textContent = '';
  try {
    if (dryOn()) {
      for (const R of ROOMS) {
        const cm = [...R.today, ...R.past].reduce((n, t) => n + t.cm.length, 0);
        log(`[연습] ${R.name}: 사람 ${R.members.length}명, 지난 표지 ${R.past.length}개, 오늘 사진 ${R.today.length}장, 댓글 ${cm}개`);
        for (const f of [...R.today, ...R.past].map((x) => x.file)) await jpeg(f);
      }
      return log('[연습] 사진 19장을 모두 읽었어요. 서버에는 아무것도 쓰지 않았어요.');
    }
    const owner = await me(ROOMS[0].members[0]);
    const maxF = Math.max(...ROOMS.map((r) => r.members.length)) - 1;
    const friends = await Promise.all(Array.from({ length: maxF }, (_, i) => friend('친구' + (i + 1))));
    log(`방장 1명(이 브라우저) + 친구 ${friends.length}명을 준비했어요`);
    const rooms = []; // 한 사람이 방 여러 곳에서 동시에 달면 '2초에 하나' 제한에 걸려서 방은 차례대로 만든다
    for (const R of ROOMS) rooms.push(await makeRoom(R, owner, friends));
    localStorage.setItem(LIST, JSON.stringify([...JSON.parse(localStorage.getItem(LIST) || '[]'), ...rooms]));
    const base = $('base').value.replace(/\/$/, '');
    log('\n=== 완성 ===');
    rooms.forEach((r) => log(`${r.name}\n  초대 주소: ${base}/#/i/${r.code}\n  방장 복구 코드: ${r.recovery}\n  방 ID: ${r.room}`));
    log('\n지울 때는 이 목록의 방 ID를 docs/작업일지.md에 옮겨 적은 뒤 이 페이지의 "만든 방 지우기"를 씁니다.');
  } catch (e) {
    log('\n실패: ' + e.message);
  } finally {
    $('make').disabled = false;
  }
}

async function wipe() {
  if (!confirm('이 브라우저에서 만든 데모 방을 모두 지울까요? 사진·댓글도 함께 지워지고 되돌릴 수 없어요.')) return;
  $('wipe').disabled = true;
  try {
    const rooms = JSON.parse(localStorage.getItem(LIST) || '[]');
    if (!rooms.length) return log('이 브라우저에서 만든 데모 방이 없어요');
    const owner = await me('민수');
    const left = [];
    for (const r of rooms) {
      try {
        const posts = await http(`/rest/v1/tvple_posts?select=image_path&room_id=eq.${r.room}`, {}, owner.token);
        const gone = posts.length ? await http('/storage/v1/object/tvple-photos', { method: 'DELETE', body: JSON.stringify({ prefixes: posts.map((p) => p.image_path) }) }, owner.token) : [];
        await owner.rpc('delete_room', { p_room: r.room });
        log(`지움: ${r.name} (사진 파일 ${gone.length}/${posts.length}개 지워짐)${gone.length < posts.length ? ' 응답: ' + JSON.stringify(gone).slice(0, 160) : ''}`);
      } catch (e) {
        left.push(r);
        log(`못 지움: ${r.name} → ${e.message}${/delete_room|Could not find/i.test(e.message) ? '  (서버에 방 지우기 함수가 아직 없어요: 마이그레이션 20261213100000 적용 필요)' : ''}`);
      }
    }
    localStorage.setItem(LIST, JSON.stringify(left));
  } finally {
    $('wipe').disabled = false;
  }
}

$('make').addEventListener('click', make);
$('wipe').addEventListener('click', wipe);
window.demoRooms = { make, wipe };
