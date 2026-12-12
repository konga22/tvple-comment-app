// 두 폰 화면: 왼쪽 아이폰, 오른쪽 안드로이드. 출처가 다르면 저장소가 갈려 서로 다른 익명 사용자가 된다.
// 오른쪽 출처: 로컬 개발·미리보기는 127.0.0.1(왼쪽이 localhost일 때), 배포본은 Cloudflare 브랜치 별칭.
import './styles/fonts.css';
import './styles/tokens.css';

const RIGHT_ALIAS = 'https://android.tvple-comment-app.pages.dev'; // 같은 빌드를 올린 다른 출처
function rightOrigin() {
  const { protocol, hostname, port } = location;
  const p = port ? ':' + port : '';
  if (hostname === 'localhost') return `${protocol}//127.0.0.1${p}`;
  if (hostname === '127.0.0.1') return `${protocol}//localhost${p}`;
  return RIGHT_ALIAS;
}
const LEFT = location.origin;
const RIGHT = rightOrigin();

const PHONES = [
  { id: 'left', name: '아이폰', origin: LEFT, w: 390, h: 844, bezel: 12, band: 47, radius: 56, kind: 'ios' },
  { id: 'right', name: '안드로이드', origin: RIGHT, w: 412, h: 915, bezel: 8, band: 36, radius: 30, kind: 'and' },
];

const css = document.createElement('style');
css.textContent = `
  :root { color-scheme: dark; }
  html, body { margin: 0; height: 100%; background: #0c0d10; color: #f4f4f2; font-family: var(--font, Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif); font-size: 13px; overflow: hidden; }
  * { box-sizing: border-box; }
  #duo { height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 12px 24px; }
  #duo .row { display: flex; gap: 48px; align-items: flex-start; justify-content: center; }
  .dev { display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
  .dev__head { display: flex; gap: 10px; align-items: baseline; color: #9a9ca3; white-space: nowrap; min-height: 18px; }
  .dev__head b { color: #f4f4f2; font-size: 14px; font-weight: 800; }
  .dev__head code { color: #f4f4f2; font-family: ui-monospace, Menlo, monospace; }
  .dev__box { position: relative; }
  .body { position: absolute; left: 0; top: 0; transform-origin: 0 0; background: #1b1c21; box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 24px 60px rgba(0,0,0,.5); }
  .screen { position: absolute; background: #15161a; overflow: hidden; display: flex; flex-direction: column; }
  .status { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 0 28px; font-size: 15px; font-weight: 700; position: relative; }
  .status span:last-child { font-weight: 500; color: #9a9ca3; font-size: 12px; }
  .island { position: absolute; left: 50%; top: 11px; width: 120px; height: 34px; margin-left: -60px; background: #000; border-radius: 17px; }
  .punch { position: absolute; left: 50%; top: 10px; width: 16px; height: 16px; margin-left: -8px; background: #000; border-radius: 50%; }
  iframe { flex: 1; width: 100%; border: 0; background: #15161a; display: block; }
  .bar { display: flex; gap: 16px; align-items: center; color: #9a9ca3; min-height: 36px; }
  .bar button { font: inherit; font-weight: 800; background: #ffca28; color: #15161a; border-radius: 10px; padding: 9px 14px; cursor: pointer; }
  .bar button:disabled { background: #2b2d35; color: #9a9ca3; cursor: default; }
  .bar button.ghost { background: #1f2026; color: #f4f4f2; }
  .bar a { color: #9a9ca3; text-decoration: underline; text-underline-offset: 3px; }
`;
document.head.appendChild(css);
document.title = '티비플 (폰 두 대)';
document.body.innerHTML = '<div id="duo"><div class="row" id="row"></div><div class="bar" id="bar"></div></div>';

const phones = {};
const row = document.getElementById('row');
const bar = document.getElementById('bar');
const room = { code: null };

for (const h of PHONES) {
  const wrap = document.createElement('div');
  wrap.className = 'dev';
  wrap.innerHTML = `<div class="dev__head"><b>${h.name}</b><span>사용자 <code data-uid>----</code></span></div><div class="dev__box"><div class="body"><div class="screen"><div class="status"><span>9:41</span><span>${h.origin.replace(/^https?:\/\//, '')}</span>${h.kind === 'ios' ? '<i class="island"></i>' : '<i class="punch"></i>'}</div><iframe title="${h.name}" allow="clipboard-write"></iframe></div></div></div>`;
  row.appendChild(wrap);
  const body = wrap.querySelector('.body');
  const screen = wrap.querySelector('.screen');
  const status = wrap.querySelector('.status');
  const iframe = wrap.querySelector('iframe');
  body.style.width = h.w + 2 * h.bezel + 'px';
  body.style.height = h.h + 2 * h.bezel + 'px';
  body.style.borderRadius = h.radius + h.bezel * 0.6 + 'px';
  screen.style.left = screen.style.top = h.bezel + 'px';
  screen.style.width = h.w + 'px';
  screen.style.height = h.h + 'px';
  screen.style.borderRadius = h.radius + 'px';
  status.style.height = h.band + 'px';
  iframe.style.height = h.h - h.band + 'px';
  iframe.src = `${h.origin}/?single=1`;
  phones[h.id] = { ...h, wrap, body, iframe };
}

function layout() {
  const list = Object.values(phones);
  const outer = list.map((p) => [p.w + 2 * p.bezel, p.h + 2 * p.bezel]);
  const chrome = 18 + 8 + 36 + 14 + 24; // 머리줄·틈·아래 줄·여백
  const H = innerHeight - chrome;
  const W = innerWidth - 48;
  const totalW = outer.reduce((a, o) => a + o[0], 0) + 48 * (list.length - 1);
  const s = Math.min(1, H / Math.max(...outer.map((o) => o[1])), W / totalW);
  list.forEach((p, i) => {
    p.body.style.transform = `scale(${s})`;
    const box = p.body.parentElement;
    box.style.width = outer[i][0] * s + 'px';
    box.style.height = outer[i][1] * s + 'px';
  });
}
addEventListener('resize', layout);
layout();

// 오른쪽 폰을 왼쪽 방에 초대
const btn = document.createElement('button');
btn.disabled = true;
btn.textContent = '오른쪽 폰을 이 방에 초대';
const hint = document.createElement('span');
hint.textContent = '왼쪽 폰에서 방을 만들면 눌러져요';
const single = document.createElement('a');
single.href = '/?single=1';
single.textContent = '폰 한 대로 보기';
const reset = document.createElement('button');
reset.className = 'ghost';
reset.textContent = '두 폰 다 처음으로';
bar.append(btn, reset, hint, single);
// 두 폰 다 처음으로: 각 iframe 안에서 그 출처의 저장값을 지우고 첫 화면으로 다시 열게 한다(오른쪽은 다른 출처라 안에서 지워야 한다)
reset.addEventListener('click', () => {
  if (!confirm('두 폰 모두 이 기기의 방·내 정보·로그인을 지우고 처음 화면으로 돌아가요. 서버의 방과 사진은 그대로예요. 계속할까요?')) return;
  Object.values(phones).forEach((p) => p.iframe.contentWindow.postMessage({ source: 'tvple-parent', cmd: 'reset' }, p.origin));
  room.code = null;
  btn.disabled = true;
  hint.textContent = '두 폰을 처음 화면으로 돌렸어요. 왼쪽에서 방을 만들면 초대 버튼이 켜져요';
  Object.values(phones).forEach((p) => (p.wrap.querySelector('[data-uid]').textContent = '----'));
});
btn.addEventListener('click', () => {
  if (!room.code) return;
  const r = phones.right;
  r.iframe.src = `${r.origin}/?single=1#/i/${room.code}`;
  hint.textContent = '오른쪽 폰이 초대 링크로 들어갔어요';
});

// 앱(iframe 안)이 보내는 방 코드·사용자 id
addEventListener('message', (e) => {
  const m = e.data;
  if (!m || m.source !== 'tvple-app') return;
  const p = Object.values(phones).find((x) => x.iframe.contentWindow === e.source);
  if (!p || e.origin !== p.origin) return;
  if (m.uid) p.wrap.querySelector('[data-uid]').textContent = String(m.uid).slice(-4);
  if (p.id === 'left') {
    room.code = m.code || null;
    btn.disabled = !room.code;
    hint.textContent = room.code ? '왼쪽 폰의 방에 오른쪽 폰을 넣어요' : '왼쪽 폰에서 방을 만들면 눌러져요';
  }
});
