// "친구들 방 구경하기"에 쓰는 목데이터. 서버를 건드리지 않고 앱에 실려 있다(설계: docs/목데이터.md).
// 이 파일은 순수 데이터와 만드는 함수뿐이라 tools/demo-rooms.js(서버 방 만들기)도 같은 것을 읽는다.
// 사진은 public/demo/<파일>.jpg(5:8로 잘라 둔 것, tools/crop-demo.sh). PHOTOS_READY=false 로 두면 사진 대신 임시 그림을 쓴다(사진이 없을 때만).
import { fakePhoto, deviceId } from './fake.js';
import { uid } from './util.js';

export const PHOTOS_READY = true;
const TEMP_KINDS = ['desk', 'ramen', 'lecture', 'cat'];

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

// 댓글: [쓴 사람, x, y, 글, 모양]  (x·y는 5:8로 자른 사진 위 0~1. 사진 속 물건 위치에 맞춘 값이다)
// 오늘 사진: { file, by, ago(분), hearts, cm }   지난 표지: { file, by, daysAgo, prompt, cm }
export const ROOMS = [
  {
    key: 'jeju',
    name: '제주 졸업여행',
    sub: '친구 5명 · 오늘 5컷',
    prompt: '지금 어디야? 바로 찍어',
    members: ['민수', '지수', '하늘', '보람', '도윤'],
    today: [
      { file: 'jeju-coast-car', by: '민수', ago: 120, hearts: 3, cm: [['지수', 0.25, 0.8, '운전 누가 함?', 'arrow'], ['하늘', 0.88, 0.33, '바다 색 실화냐 ㅋㅋ', 'stamp'], ['보람', 0.37, 0.4, '귤 방향제 몇 갠데 ㅋㅋ', 'barrage'], ['도윤', 0.65, 0.52, '민수 졸음운전 각', 'arrow'], ['지수', 0.7, 0.12, '이때 비 왔지?', 'barrage']] },
      { file: 'jeju-tangerine-stand', by: '지수', ago: 95, hearts: 2, cm: [['하늘', 0.75, 0.3, '사장님 서비스 받았냐', 'arrow'], ['민수', 0.2, 0.25, '한 봉지 만원 ㅋㅋ', 'stamp'], ['도윤', 0.55, 0.6, '쪼그려 앉은 거 귀엽다', 'arrow'], ['보람', 0.17, 0.52, '나 먹어봄 달아', 'barrage']] },
      { file: 'jeju-pork-grill', by: '하늘', ago: 70, hearts: 4, cm: [['민수', 0.42, 0.52, '지금 뒤집어야 함!!', 'arrow'], ['지수', 0.72, 0.42, '껍질 바삭각', 'stamp'], ['보람', 0.1, 0.82, '소주 벌써 두 병째', 'barrage'], ['도윤', 0.15, 0.15, '쌈 싸서 먹여줘', 'arrow'], ['민수', 0.5, 0.72, '이거 먹으러 온 거임', 'barrage'], ['지수', 0.7, 0.25, '찍지 말고 먹어 ㅋㅋ', 'stamp']] },
      { file: 'jeju-car-sleep', by: '보람', ago: 40, hearts: 1, cm: [['민수', 0.45, 0.45, '쟤네 또 잔다', 'arrow'], ['하늘', 0.55, 0.58, '목 꺾인 거 봐 ㅋㅋ', 'arrow'], ['지수', 0.85, 0.28, '일어나면 도착이다', 'barrage']] },
      { file: 'jeju-guesthouse-night', by: '도윤', ago: 12, hearts: 0, cm: [['하늘', 0.1, 0.82, '슬리퍼 누가 내 거 신음', 'arrow']] },
    ],
    past: [
      { file: 'jeju-beach-feet', by: '지수', daysAgo: 1, prompt: '오늘 바다 보여줘', cm: [['민수', 0.45, 0.72, '저 발 누구 거야', 'arrow'], ['보람', 0.2, 0.7, '내 발이 제일 하얗네', 'stamp'], ['도윤', 0.5, 0.55, '물 차갑다며 ㅋㅋ', 'barrage']] },
      { file: 'jeju-airport-hands', by: '민수', daysAgo: 3, prompt: '공항 도착 인증', cm: [['지수', 0.4, 0.25, '다들 캐리어 큼 ㅋㅋ', 'barrage'], ['하늘', 0.6, 0.55, '첫날 텐션 미쳤네', 'arrow'], ['보람', 0.5, 0.08, '벌써 돌아가고 싶다', 'stamp']] },
    ],
  },
  {
    key: 'mt',
    name: '과 동기 MT',
    sub: '친구 4명 · 오늘 4컷',
    prompt: '지금 뭐해? 바로 찍어',
    members: ['서연', '태오', '예린', '하준'],
    today: [
      { file: 'mt-bbq-night', by: '태오', ago: 50, hearts: 3, cm: [['하준', 0.4, 0.77, '불 조절 누가 함', 'arrow'], ['서연', 0.45, 0.33, '고기 타는 냄새 여기까지 옴', 'barrage'], ['예린', 0.35, 0.82, '숯불 분위기 ㅇㅈ', 'stamp'], ['하준', 0.2, 0.55, '집게 내놔 ㅋㅋ', 'arrow'], ['서연', 0.55, 0.12, '이 와중에 감성샷?', 'barrage']] },
      { file: 'mt-boardgame', by: '서연', ago: 30, hearts: 2, cm: [['태오', 0.5, 0.45, '누가 판 뒤엎었냐', 'arrow'], ['예린', 0.4, 0.13, '과자 벌써 다 먹음', 'barrage'], ['하준', 0.85, 0.55, '저 손 내 거 아님', 'arrow'], ['태오', 0.33, 0.6, '내가 이기고 있었음', 'stamp']] },
      { file: 'mt-ramyeon-morning', by: '예린', ago: 8, hearts: 1, cm: [['서연', 0.25, 0.75, '해장 라면 인정', 'stamp'], ['태오', 0.5, 0.42, '나도 하나 남겨', 'arrow']] },
      { file: 'mt-floor-sleep', by: '하준', ago: 3, hearts: 0, cm: [] },
    ],
    past: [
      { file: 'mt-bus-window', by: '서연', daysAgo: 1, prompt: '출발 인증', cm: [['태오', 0.6, 0.6, '버스에서 벌써 잔다', 'arrow'], ['예린', 0.7, 0.3, '산이 왜 이리 흐려', 'barrage'], ['하준', 0.7, 0.78, '나 멀미 중', 'stamp']] },
      { file: 'mt-hands-lawn', by: '예린', daysAgo: 2, prompt: '단체 파이팅', cm: [['서연', 0.6, 0.45, '손 열두 개 아니냐', 'arrow'], ['태오', 0.85, 0.75, '이거 누구 손이야', 'barrage'], ['하준', 0.2, 0.1, '잔디에서 뭐함', 'arrow'], ['서연', 0.25, 0.75, '이때가 제일 멀쩡', 'stamp']] },
    ],
  },
  {
    key: 'bday',
    name: '수아 생일',
    sub: '친구 4명 · 오늘 4컷',
    prompt: '오늘 수아 뭐해? 바로 찍어',
    members: ['유진', '수아', '다은', '지후'],
    today: [
      { file: 'bday-cake-candles', by: '유진', ago: 60, hearts: 4, cm: [['수아', 0.5, 0.3, '촛불 끄기 전에 소원!!', 'arrow'], ['다은', 0.7, 0.5, '딸기 몇 개 올렸냐', 'barrage'], ['지후', 0.3, 0.68, '이거 직접 만든 거?', 'arrow'], ['다은', 0.82, 0.3, '수아 울어?', 'stamp'], ['지후', 0.72, 0.72, '케이크 각 잡았네', 'barrage'], ['수아', 0.2, 0.5, '한 입만', 'arrow']] },
      { file: 'bday-gift-pile', by: '다은', ago: 45, hearts: 2, cm: [['유진', 0.55, 0.75, '내 선물 어디 있음', 'arrow'], ['지후', 0.35, 0.38, '리본 색 미쳤다', 'stamp'], ['수아', 0.85, 0.55, '저거 다 열어 봄?', 'barrage']] },
      { file: 'bday-miyeokguk', by: '수아', ago: 20, hearts: 2, cm: [['유진', 0.4, 0.65, '생일 미역국은 지켜야지', 'stamp'], ['다은', 0.45, 0.55, '엄마가 해줌?', 'arrow'], ['지후', 0.7, 0.42, '반찬 소박하다 ㅋㅋ', 'barrage'], ['유진', 0.6, 0.82, '숟가락 두 개는 누구 거', 'arrow']] },
      { file: 'bday-balloons', by: '지후', ago: 6, hearts: 0, cm: [['다은', 0.5, 0.4, '풍선 불다 쓰러질 뻔 ㅋㅋ', 'barrage']] },
    ],
    past: [
      { file: 'bday-cafe-dessert', by: '다은', daysAgo: 1, prompt: '생일 전날 카페', cm: [['유진', 0.6, 0.52, '케이크 두 조각 아니냐', 'arrow'], ['수아', 0.82, 0.72, '커피 얼음 다 녹음', 'barrage'], ['지후', 0.6, 0.2, '햇빛 맛집', 'stamp']] },
      { file: 'bday-polaroid-wall', by: '수아', daysAgo: 4, prompt: '작년 사진 꺼내기', cm: [['유진', 0.3, 0.5, '이 벽 뭐야 감성', 'arrow'], ['다은', 0.7, 0.45, '사진 어디서 뽑음', 'barrage'], ['지후', 0.5, 0.18, '저 전구 사자', 'stamp']] },
    ],
  },
];

const photoSrc = (file, i) => (PHOTOS_READY ? `/demo/${file}.jpg` : fakePhoto(TEMP_KINDS[i % TEMP_KINDS.length], ''));

function nextAt22(from) {
  const d = new Date(from);
  d.setHours(22, 0, 0, 0);
  if (+d <= from) d.setDate(d.getDate() + 1);
  return +d;
}

// 방 하나를 앱의 상태 모양(fake.js의 seed()와 같은 모양)으로 만든다. 방문자는 '나'이고 오늘 아직 안 올렸다.
export function buildDemo(key, now = Date.now()) {
  const R = ROOMS.find((r) => r.key === key) || ROOMS[0];
  const me = { id: deviceId(), name: '나', joined: true };
  const mem = R.members.map((name, i) => ({ id: `m_${R.key}_${i}`, name }));
  const idOf = (name) => (mem.find((m) => m.name === name) || mem[0]).id;
  const posts = [];
  const comments = [];
  const history = [];
  const addCm = (post, list, from, cap) => {
    list.forEach(([who, x, y, text, style], i) => {
      const at = Math.min(from + (3 + i * 4) * MIN, cap - 30 * 1000);
      comments.push({ id: uid(), postId: post.id, authorId: idOf(who), name: who, x, y, text, style, ts: at, taste: false });
    });
  };
  R.today.forEach((p, i) => {
    const post = {
      id: `d_${R.key}_${i}`,
      roundId: 'r1',
      authorId: idOf(p.by),
      img: photoSrc(p.file, i),
      hearts: mem.slice(0, p.hearts).map((m) => m.id),
      saveOpen: false,
      commentsOn: true,
      ts: now - p.ago * MIN,
    };
    posts.push(post);
    addCm(post, p.cm, post.ts, now);
  });
  R.past.forEach((p, i) => {
    const roundId = `r0_${i}`;
    const at = now - p.daysAgo * DAY;
    const post = {
      id: `d_${R.key}_p${i}`,
      roundId,
      authorId: idOf(p.by),
      img: photoSrc(p.file, R.today.length + i),
      hearts: mem.slice(0, 2 + (i % 2)).map((m) => m.id),
      saveOpen: true,   // 지난 표지는 주인이 저장을 열어 둔 것으로: 구경하는 사람도 9:16 저장·스튜디오 패스를 눌러 볼 수 있게
      commentsOn: true,
      ts: at,
    };
    posts.push(post);
    addCm(post, p.cm, at, at + 2 * HOUR);
    history.push({ roundId, postId: post.id, prompt: p.prompt, at });
  });
  history.sort((a, b) => a.at - b.at);
  const first = Math.min(...R.today.map((p) => now - p.ago * MIN));
  return {
    v: 1,
    demo: true,
    browse: R.key,
    me,
    room: {
      id: `room_${R.key}`,
      code: `demo${R.key}`,
      name: R.name,
      lock: true,
      ownerControl: true,
      ownerId: mem[0].id,
      recoveryCode: '0000',
      members: [...mem, { id: me.id, name: me.name }],
    },
    round: {
      id: 'r1',
      hostId: mem[0].id,
      prompt: R.prompt,
      topic: '',
      status: 'open',
      createdAt: first - 12 * HOUR,
      openedAt: first - 10 * MIN,
      autoOpenAt: first - 10 * MIN,
      announceAt: nextAt22(now),
      winnerPostId: null,
    },
    posts,
    comments,
    history,
  };
}
