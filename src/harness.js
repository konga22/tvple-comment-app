// 여러 폰 동시 접속 시험용(개발 서버 + ?harness=1 에서만). 부모 창(tools/devices.html)이 시키는 동작을 실제 앱 함수로 하고,
// 서버에서 읽은 시각·화면에 보이는 것을 부모에게 알려 준다. 같은 맥의 시계를 쓰므로 부모가 시간 차를 잴 수 있다.
import { get, subscribe, setOnPulled, addPost, addComment, doWake, startNextRound, setPostFlag, joinByCode, demoAnnounce, demoReset, pull } from './store.js';
import { cropPhoto } from './util.js';
import { go } from './router.js';

const ok = (o) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o);
const send = (msg) => parent.postMessage({ source: 'tvple-harness', ...msg }, '*');

function summary() {
  const d = get();
  const today = d.posts.filter((p) => p.roundId === d.round.id);
  const mine = today.find((p) => p.authorId === d.me.id);
  return {
    uid: d.me.id,
    name: d.me.name,
    hash: location.hash,
    status: d.round.status,
    prompt: d.round.prompt,
    host: d.round.hostId || null,
    anyoneWake: !!d.round.anyoneWake,
    winner: d.round.winnerPostId || null,
    today: today.length,
    postIds: today.map((p) => p.id),
    myPostId: mine ? mine.id : null,
    comments: d.comments.filter((c) => !String(c.id).startsWith('tmp_')).length,
    saveOpen: Object.fromEntries(today.map((p) => [p.id, !!p.saveOpen])),
    // 화면에 실제로 보이는 것(다시 그린 뒤에 센다)
    dom: {
      tiles: document.querySelectorAll('.tile').length,
      bubbles: document.querySelectorAll('.layer .cm').length,
      saveBtn: !!document.querySelector('[data-save]:not([disabled])'),
      openBtn: !!document.querySelector('[data-open]'),
      homePrompt: document.querySelector('.home__prompt')?.textContent || '',
    },
  };
}
const report = (kind) =>
  requestAnimationFrame(() =>
    setTimeout(() => send({ type: 'report', kind, at: Date.now(), s: summary() }), 30)
  );

// 시험 사진: 휴대폰 사진 크기(4032×3024, 약 5MB)를 만들어 앱이 쓰는 줄이기 함수(cropPhoto)를 그대로 지나가게 한다.
async function fakePhoto(label) {
  const w = 4032;
  const h = 3024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `hsl(${Math.random() * 360},45%,40%)`);
  g.addColorStop(1, `hsl(${Math.random() * 360},45%,30%)`);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  const id = x.getImageData(0, 0, w, h);
  let s = (Math.random() * 1e9) | 0;
  for (let i = 0; i < id.data.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const n = ((s >> 16) % 50) - 25;
    id.data[i] += n;
    id.data[i + 1] += n;
    id.data[i + 2] += n;
  }
  x.putImageData(id, 0, 0);
  x.fillStyle = '#fff';
  x.font = '300px sans-serif';
  x.fillText(label, 200, 1700);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
  return cropPhoto(new File([blob], 'p.jpg', { type: 'image/jpeg' }));
}

const cmds = {
  goto: async ({ hash }) => go(hash),
  state: async () => {},
  pull: async () => pull(),
  join: async ({ code }) => joinByCode(code),
  demoReset: async () => demoReset(),
  demoAnnounce: async () => demoAnnounce(),
  nextRound: async () => startNextRound(),
  wake: async ({ prompt }) => doWake({ prompt, topic: '' }),
  setSaveOpen: async ({ value }) => {
    const d = get();
    const p = d.posts.find((x) => x.id === d.round.winnerPostId) || d.posts.find((x) => x.authorId === d.me.id && x.roundId === d.round.id);
    await setPostFlag(p.id, 'saveOpen', !!value);
  },
  addPost: async ({ label }) => {
    const img = await fakePhoto(label || '시험'); // 사진 만들기는 시간에 넣지 않는다
    return { t0: Date.now(), run: () => addPost(img) };
  },
  comment: async ({ on, text }) => {
    const d = get();
    const target = on === 'mine' ? d.posts.find((p) => p.authorId === d.me.id && p.roundId === d.round.id) : d.posts.find((p) => p.authorId !== d.me.id && p.roundId === d.round.id);
    if (!target) throw new Error('댓글 달 사진이 없어요');
    return { t0: Date.now(), run: () => addComment(target.id, { x: 0.3 + Math.random() * 0.4, y: 0.3 + Math.random() * 0.4, text, style: 'arrow', name: '' }) };
  },
};

window.addEventListener('message', async (e) => {
  if (e.source !== parent || !ok(e.origin) || e.data?.source !== 'tvple-parent') return;
  const { id, cmd, args } = e.data;
  try {
    const fn = cmds[cmd];
    if (!fn) throw new Error('모르는 명령 ' + cmd);
    let r = await fn(args || {});
    let t0 = Date.now();
    if (r && r.run) {
      t0 = r.t0;
      r = await r.run();
      if (r === null) throw new Error('거절됨');
    }
    send({ type: 'ack', id, ok: true, t0, t1: Date.now() });
    report('ack');
  } catch (err) {
    send({ type: 'ack', id, ok: false, err: err.message, t1: Date.now() });
  }
});

subscribe(() => report('change')); // 읽은 내용이 바뀌어 화면을 다시 그린 때
setOnPulled(() => send({ type: 'pulled', at: Date.now(), uid: get().me.id })); // 바뀌지 않아도 읽은 시각
send({ type: 'ready', at: Date.now() });
report('ready');
