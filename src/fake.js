import { sk } from './slot.js';
// 시험용 가짜 데이터. 서버(Supabase)를 붙이기 전까지 모든 화면을 이 데이터로 잇는다.
// 사진마다 "시험용 사진"이라고 적혀 있어 진짜 사진과 헷갈리지 않는다(이름을 빈 글자로 주면 글자 없이 그린다: 발표용 데모 방).
import { uid } from './util.js';

const LABEL = (name) =>
  !name ? '' : `<text x="24" y="842" font-size="22" font-weight="700" fill="#ffffff" fill-opacity=".75" font-family="sans-serif">시험용 사진 · ${name}</text>`;

const SCENES = {
  desk: (n) => `
    <rect width="540" height="864" fill="#3b3f4a"/>
    <rect y="430" width="540" height="434" fill="#8a6a4a"/>
    <rect x="96" y="250" width="290" height="190" rx="10" fill="#c9ccd2"/>
    <rect x="110" y="264" width="262" height="160" rx="4" fill="#1c1d22"/>
    <rect x="60" y="440" width="360" height="22" rx="8" fill="#aeb2ba"/>
    <rect x="410" y="372" width="76" height="86" rx="10" fill="#e8e2d6"/>
    <path d="M486 392h18a18 18 0 0 1 0 38h-18" fill="none" stroke="#e8e2d6" stroke-width="10"/>
    <ellipse cx="448" cy="372" rx="38" ry="8" fill="#5a3b2a"/>
    <circle cx="90" cy="610" r="44" fill="#5f8f5b"/><circle cx="130" cy="590" r="34" fill="#6fa36a"/>
    <rect x="70" y="640" width="80" height="70" rx="8" fill="#b4582f"/>
    <rect x="230" y="560" width="150" height="90" rx="6" fill="#e9d48a" transform="rotate(-6 305 605)"/>
    ${LABEL(n)}`,
  ramen: (n) => `
    <rect width="540" height="864" fill="#202125"/>
    <rect y="360" width="540" height="504" fill="#6b4f3a"/>
    <circle cx="270" cy="560" r="190" fill="#e9e4da"/>
    <circle cx="270" cy="560" r="158" fill="#d79a4a"/>
    <path d="M150 540q60-40 120 0t120 0M156 590q60-40 114 0t114 0M170 640q50-30 100 0t100 0" fill="none" stroke="#f1dd9c" stroke-width="14" stroke-linecap="round"/>
    <circle cx="330" cy="500" r="40" fill="#f3efe6"/><circle cx="330" cy="500" r="18" fill="#e8a53a"/>
    <rect x="360" y="300" width="14" height="300" rx="7" fill="#c9a36a" transform="rotate(24 367 450)"/>
    <rect x="392" y="300" width="14" height="300" rx="7" fill="#c9a36a" transform="rotate(30 399 450)"/>
    <rect x="40" y="130" width="260" height="120" rx="14" fill="#2c2d33"/>
    ${LABEL(n)}`,
  lecture: (n) => `
    <rect width="540" height="864" fill="#4a5560"/>
    <rect x="40" y="60" width="460" height="260" rx="8" fill="#2f4a3f"/>
    <path d="M80 130h260M80 180h200M80 230h300" stroke="#e6e9e2" stroke-width="8" stroke-linecap="round" opacity=".8"/>
    <rect y="470" width="540" height="394" fill="#6f5a46"/>
    <rect x="30" y="560" width="220" height="40" rx="8" fill="#8a7358"/><rect x="290" y="560" width="220" height="40" rx="8" fill="#8a7358"/>
    <rect x="30" y="700" width="220" height="40" rx="8" fill="#8a7358"/><rect x="290" y="700" width="220" height="40" rx="8" fill="#8a7358"/>
    <circle cx="140" cy="500" r="34" fill="#2a2a2f"/><circle cx="400" cy="500" r="34" fill="#2a2a2f"/>
    <circle cx="140" cy="640" r="34" fill="#2a2a2f"/><circle cx="400" cy="660" r="34" fill="#2a2a2f" transform="rotate(30 400 660)"/>
    <text x="410" y="650" font-size="26" font-weight="800" fill="#ffffff" fill-opacity=".8" font-family="sans-serif">zzz</text>
    ${LABEL(n)}`,
  cat: (n) => `
    <rect width="540" height="864" fill="#b9a68b"/>
    <rect y="520" width="540" height="344" fill="#7d6a8a" opacity=".0"/>
    <rect y="500" width="540" height="364" fill="#8c5e4a"/>
    <ellipse cx="270" cy="600" rx="170" ry="120" fill="#d9a15f"/>
    <circle cx="270" cy="420" r="96" fill="#d9a15f"/>
    <path d="M190 360l-12-86 70 46zM350 360l12-86-70 46z" fill="#d9a15f"/>
    <circle cx="238" cy="416" r="12" fill="#222"/><circle cx="302" cy="416" r="12" fill="#222"/>
    <path d="M258 450q12 12 24 0" fill="none" stroke="#222" stroke-width="6" stroke-linecap="round"/>
    <path d="M200 560l30 30M250 540l30 40M310 560l-28 36" stroke="#b97d3d" stroke-width="12" stroke-linecap="round"/>
    ${LABEL(n)}`,
};

export function fakePhoto(kind, name) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 864" width="1080" height="1728">${SCENES[kind](name)}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

export function randomNick() {
  const a = ['익명', '지나가던', '배고픈', '졸린', '수상한'];
  const b = ['감자', '고구마', '두더지', '오리', '펭귄', '토마토'];
  return `${a[Math.floor(Math.random() * a.length)]} ${b[Math.floor(Math.random() * b.length)]}`;
}

export function deviceId() {
  let id = '';
  try {
    id = localStorage.getItem(sk('tvple-device')) || '';
    if (!id) {
      id = `d_${uid()}${uid()}`;
      localStorage.setItem(sk('tvple-device'), id);
    }
  } catch {
    id = `d_${uid()}`;
  }
  return id;
}

export function seed() {
  const now = Date.now();
  const me = { id: deviceId(), name: '나', joined: true };
  const mem = [
    { id: 'm1', name: '민수' },
    { id: 'm2', name: '지수' },
    { id: 'm3', name: '하늘' },
    { id: 'm4', name: '보람' },
  ];
  const roundId = 'r1';
  const mk = (id, authorId, kind, ago, hearts, saveOpen = false) => ({
    id,
    roundId,
    authorId,
    img: fakePhoto(kind, mem.find((m) => m.id === authorId).name),
    hearts,
    saveOpen,
    commentsOn: true,
    ts: now - ago,
  });
  const cm = (postId, name, x, y, text, style, ago) => ({
    id: uid(),
    postId,
    authorId: `f_${name}`,
    name,
    x,
    y,
    text,
    style,
    ts: now - ago,
    taste: false,
  });
  return {
    v: 1,
    demo: true,
    me,
    room: {
      id: 'room1',
      code: 'x7k2m9q4wz',
      name: '시험용 방',
      lock: true,
      ownerControl: true,
      ownerId: me.id, // 시험용 방은 이 폰의 주인이 방장이다
      recoveryCode: '4827', // 시험용 방장 복구 코드
      members: [...mem, { id: me.id, name: me.name }],
    },
    round: {
      id: roundId,
      hostId: 'm1',
      prompt: '뭐해? 지금 책상 찍어',
      topic: '제일 어지러운 책상',
      status: 'open',
      createdAt: now - 20 * HOUR,
      openedAt: now - 40 * MIN,
      autoOpenAt: now - 2 * HOUR,
      announceAt: now + 3 * HOUR + 12 * MIN,
      winnerPostId: null,
    },
    posts: [
      { ...mk('h1', 'm3', 'lecture', 2 * 24 * HOUR, ['f1', 'f2']), roundId: 'r0a' },
      { ...mk('h2', 'm2', 'ramen', 24 * HOUR, ['f1', 'f3', 'f4']), roundId: 'r0b' },
      mk('p1', 'm1', 'desk', 35 * MIN, ['f1', 'f2', 'f3']),
      mk('p2', 'm2', 'ramen', 28 * MIN, ['f1']),
      mk('p3', 'm3', 'lecture', 20 * MIN, ['f1', 'f2']),
      mk('p4', 'm4', 'cat', 12 * MIN, []),
    ],
    comments: [
      cm('h1', '민수', 0.5, 0.35, '출석부에 이름 있냐', 'arrow', 2 * 24 * HOUR - 5 * MIN),
      cm('h2', '하늘', 0.5, 0.6, '국물이 반이다', 'barrage', 24 * HOUR - 5 * MIN),
      cm('h2', '보람', 0.3, 0.3, '파 어디 갔어', 'stamp', 24 * HOUR - 9 * MIN),
      cm('p1', '지수', 0.3, 0.33, '노트북 화면 뭐 보는 중?', 'arrow', 30 * MIN),
      cm('p1', '하늘', 0.82, 0.5, '머그컵 3개째 아니냐', 'stamp', 25 * MIN),
      cm('p1', '보람', 0.2, 0.74, '포스트잇 누구 거', 'barrage', 18 * MIN),
      cm('p2', '민수', 0.5, 0.62, '이 시간에 라면?', 'arrow', 22 * MIN),
      cm('p2', '하늘', 0.74, 0.4, '계란 반숙 인정', 'barrage', 19 * MIN),
      cm('p3', '민수', 0.74, 0.76, '맨 뒤 저 사람 잔다', 'arrow', 15 * MIN),
      cm('p3', '지수', 0.26, 0.76, '출석 체크 했냐', 'stamp', 13 * MIN),
      cm('p3', '보람', 0.5, 0.3, '교수님 시선 조심', 'barrage', 11 * MIN),
      cm('p3', '하늘', 0.28, 0.58, '내 자리 앞줄이다', 'arrow', 9 * MIN),
      cm('p4', '지수', 0.5, 0.45, '표정 왜 이래', 'arrow', 8 * MIN),
    ],
    // 지난 라운드의 표지 (시험용). 우리 방 앨범 화면이 이걸 보여 준다.
    history: [
      { roundId: 'r0a', postId: 'h1', prompt: '뭐해? 지금 앞 찍어', at: now - 2 * 24 * HOUR },
      { roundId: 'r0b', postId: 'h2', prompt: '오늘 점심 뭐야', at: now - 24 * HOUR },
    ],
  };
}
