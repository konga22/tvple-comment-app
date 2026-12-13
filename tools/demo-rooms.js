// 발표용 데모 방: 본 방 1 + 예비 방 2를 만들고, 지운다. 개발 서버에서만 연다(tools/demo-rooms.html).
// 쓰는 것은 앱과 같은 공개 키와 익명 사용자 토큰뿐이다. 이 브라우저의 사용자가 세 방의 방장이고, 친구 4명은 이 실행 안에서만 만든 익명 사용자다.
import { signIn } from '../src/backend/supabase.js';
import { fakePhoto } from '../src/fake.js';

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

// 사진: 앱의 시험용 그림(글자 없이)을 800×1280 JPEG로
async function jpeg(kind) {
  const img = new Image();
  img.src = fakePhoto(kind, '');
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 800;
  c.height = 1280;
  c.getContext('2d').drawImage(img, 0, 0, 800, 1280);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
}
async function post(u, room, kind) {
  const p = await u.rpc('add_post', { p_room: room });
  await u.upload(p.image_path, await jpeg(kind));
  return p;
}

// 위치 드립: 그림 안 물건 위치(0~1)에 맞춘 한 마디(20자 이내)
const JOKES = {
  desk: [[0.44, 0.4, '여기서 일하는 척 중', 'arrow'], [0.83, 0.48, '커피가 일 다 함', 'barrage'], [0.17, 0.74, '식물만 건강', 'stamp'], [0.57, 0.7, '저 포스트잇 뭐라 적힘?', 'arrow']],
  ramen: [[0.5, 0.65, '국물 원샷각', 'arrow'], [0.61, 0.58, '계란이 반칙', 'stamp'], [0.7, 0.45, '젓가락 각도 미쳤다', 'barrage'], [0.2, 0.2, '이 배경은 뭐임', 'arrow']],
  lecture: [[0.5, 0.2, '칠판 글씨 누가 알아봄', 'arrow'], [0.77, 0.75, '여기 zzz 나다', 'stamp'], [0.26, 0.62, '앞자리 비었네', 'barrage']],
  cat: [[0.5, 0.5, '표정 뭐임ㅋㅋ', 'stamp'], [0.4, 0.68, '발바닥 꼬순내', 'arrow'], [0.5, 0.27, '귀 접힌 거 실화?', 'barrage']],
};
const KINDS = ['desk', 'ramen', 'lecture', 'cat'];

// 한 회차: 모두 사진 1장씩 올리고, 서로의 사진에 위치 드립 댓글(사람마다 약 2초 간격 제한이 있어 천천히)
async function fill(people, room, count, shift = 0) {
  const k0 = shift % people.length; // 회차마다 사진 주인 순서를 돌려 지난 표지가 매번 같은 그림이 되지 않게
  const who = [...people.slice(k0), ...people.slice(0, k0)].slice(0, count);
  const posts = [];
  for (let i = 0; i < who.length; i++) posts.push({ by: who[i], ...(await post(who[i], room, KINDS[i % KINDS.length])), kind: KINDS[i % KINDS.length] });
  await Promise.all(
    who.map(async (u, ui) => {
      let k = 0;
      for (const p of posts) {
        if (p.by === u) continue;
        const jokes = JOKES[p.kind];
        const [x, y, text, style] = jokes[(ui + k) % jokes.length];
        k++;
        await sleep(2300);
        try {
          await u.rpc('add_comment', { p_post: p.id, p_x: x, p_y: y, p_text: text, p_style: style });
        } catch (e) {
          log(`  댓글 건너뜀(${u.name}): ${e.message}`);
        }
      }
    }),
  );
  return posts;
}

async function makeRoom(name, owner, friends, pastRounds) {
  const people = [owner, ...friends];
  const byId = (id) => people.find((p) => p.id === id);
  const r = await owner.rpc('create_room', { p_name: name, p_my_name: owner.name });
  const room = r.room_id;
  for (const f of friends) await f.rpc('join', { p_code: r.code, p_my_name: f.name });
  log(`  [${name}] 방 만들기·친구 ${friends.length}명 입장`);
  let host = owner;
  const prompts = ['어제 뭐 먹었어?', '지금 책상 찍어'];
  for (let i = 0; i < pastRounds; i++) {
    await host.rpc('wake', { p_room: room, p_prompt: prompts[i % prompts.length], p_topic: '' });
    await fill(people, room, 3, i + 1);
    await owner.rpc('demo_announce', { p_room: room }); // 표지 발표(방장)
    const next = await owner.rpc('next_round', { p_room: room });
    host = next.host_id ? byId(next.host_id) || owner : owner;
    log(`  [${name}] 지난 표지 ${i + 1}개 만듦`);
  }
  await host.rpc('wake', { p_room: room, p_prompt: '뭐해? 지금 바로 찍어', p_topic: '' });
  await fill(people, room, 4);
  log(`  [${name}] 오늘 사진 4장 + 위치 드립 댓글 완료`);
  return { room, code: r.code, recovery: r.recovery_code, name };
}

async function make() {
  $('make').disabled = true;
  $('log').textContent = '';
  try {
    const owner = await me('민수');
    const friends = await Promise.all(['지수', '하늘', '보람'].map(friend));
    log(`방장 1명(이 브라우저) + 친구 ${friends.length}명을 준비했어요`);
    const rooms = await Promise.all([makeRoom('발표용 본 방', owner, friends, 2), makeRoom('예비 방 1', owner, friends, 1), makeRoom('예비 방 2', owner, friends, 1)]);
    localStorage.setItem(LIST, JSON.stringify([...JSON.parse(localStorage.getItem(LIST) || '[]'), ...rooms]));
    const base = $('base').value.replace(/\/$/, '');
    log('\n=== 완성 ===');
    rooms.forEach((r) => log(`${r.name}\n  초대 주소: ${base}/#/i/${r.code}\n  방장 복구 코드: ${r.recovery}   (발표 폰에서 방장이 되려면 방 설정의 복구 코드 입력)\n  방 ID: ${r.room}`));
    log('\n시연 폰은 위 초대 주소로 들어가 방장 복구 코드를 넣고, 주소 끝에 ?demo=1 을 붙여 '+'표지 발표·초기화 버튼을 씁니다.');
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
