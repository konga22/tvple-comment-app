import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/screens.css';
import { route, start, go } from './router.js';
import { get, subscribe, serverMode, hasRoom, hasLoaded, initServer, browsing, leaveBrowse, tick, update, normalize, announceNow, startNextRound, makeHostSleep, addFakePost, resetAll, demoOn, demoAnnounce, demoReset } from './store.js';
import { resetDevice } from './util.js';
import { mountInAppBar } from './inapp.js';
import { home } from './screens/home.js';
import { detail } from './screens/detail.js';
import { newRoom, settings, ownerCode } from './screens/room.js';
import { mySettings } from './screens/me.js';
import { wakeScreen } from './screens/wake.js';
import { invite } from './screens/invite.js';
import { result } from './screens/result.js';
import { past } from './screens/past.js';
import { launch } from './screens/launch.js';
import { hello } from './screens/hello.js';
import { pass, applyTheme } from './screens/pass.js';

route('/', home);
route('/photo/:id', detail);
route('/new', newRoom);
route('/hello', hello);
route('/owner-code', ownerCode);
route('/settings', settings);
route('/wake', (r) => wakeScreen(r, {}));
route('/me', mySettings);
route('/i/:code', invite);
route('/result', result);
route('/past', past);
route('/launch', launch);
route('/pass', pass);

// 방을 열 때 한 번 시각을 계산한다 (서버 작업 없이)
update(() => {});
applyTheme();   // 예전 우리 방 패스의 보드 색이 남아 있으면 지운다
setInterval(tick, 1000);
const boot = async () => {
  await initServer(); // 서버 방식이면 로그인하고 내 방을 읽는다
  // 내 방은 있는데 망 때문에 못 읽었으면 방을 잊지 않고 다시 시도 화면을 보인다(자리 채움 시험 데이터를 보이면 안 된다)
  if (serverMode && hasRoom() && !hasLoaded() && !/^#\/(new|i\/)/.test(location.hash)) {
    const app = document.getElementById('app');
    app.innerHTML = '<section class="screen"><div class="scroll"><div class="empty"><p style="margin:0 0 var(--s4)">인터넷이 느리거나 끊겼어요. 내 방은 그대로 있어요. 연결을 확인하고 다시 눌러 주세요.</p><button class="btn" data-retry>다시 시도</button></div></div></section>';
    app.querySelector('[data-retry]').addEventListener('click', boot);
    return;
  }
  // 서버 방식인데 방이 없으면 첫 화면으로 보낸다(초대 링크·방 만들기·첫 화면은 그대로 연다)
  if (serverMode && !hasRoom() && !/^#\/(new|hello|i\/)/.test(location.hash)) location.hash = '#/hello';
  start(document.getElementById('app'));
};
boot();
mountInAppBar(); // 카톡 인앱일 때만 맨 위에 얇은 안내 한 줄
// 구경하기 중이면 맨 위에 얇은 한 줄: 여기서 한 건 이 폰에만 남고, 나가면 방 만들기로 돌아간다
if (browsing) {
  const phone = document.getElementById('phone');
  if (phone && !phone.querySelector('.inbar')) {
    const bar = document.createElement('div');
    bar.className = 'inbar';
    bar.innerHTML = '<span class="inbar__t">구경 중이에요 · 여기서 한 건 이 폰에만 남아요</span><button class="inbar__go" data-leave>내 방 만들기</button>';
    phone.appendChild(bar);
    phone.classList.add('has-inbar');
    bar.querySelector('[data-leave]').addEventListener('click', leaveBrowse);
  }
}

// 두 폰 화면(src/duo.js) 안에서 열렸을 때: 방 코드와 내 id를 맨 위 창에 알려 준다(초대 버튼·머리줄용). 맨 위 창 출처를 알 때만 보낸다.
if (window.top !== window) {
  // 두 폰 화면의 '두 폰 다 처음으로': 부모가 시키면 이 기기 저장값을 지우고 첫 화면으로 다시 연다
  window.addEventListener('message', (e) => {
    if (e.source === parent && e.origin === ((location.ancestorOrigins && location.ancestorOrigins[0]) || '') && e.data && e.data.source === 'tvple-parent' && e.data.cmd === 'reset') resetDevice();
  });
  const top = (location.ancestorOrigins && location.ancestorOrigins[0]) || '';
  if (top) {
    const tell = () => {
      const d = get();
      parent.postMessage({ source: 'tvple-app', uid: d.me.id, code: hasRoom() ? d.room.code : null }, top);
    };
    subscribe(tell);
    tell();
  }
}

// 여러 폰 동시 접속 시험(tools/devices.html)에서만: 개발 서버 + 주소에 ?harness=1 일 때 부모 창과 메시지를 주고받는다. 배포 빌드에는 들어가지 않는다.
if (import.meta.env.DEV && new URLSearchParams(location.search).get('harness') === '1') import('./harness.js');

// PC에서는 390×844 틀이 창 높이에 맞게 줄어든다
const fit = () => {
  const k = Math.min(1, (window.innerHeight - 24) / 844);
  document.getElementById('phone').style.setProperty('--k', String(k));
};
fit();
addEventListener('resize', fit);

// PC에서만 보이는 시험용 화면 이동. 배포본에서는 숨기고, 개발 서버이거나 주소에 ?demo=1 일 때만 보인다.
// 서버 방식에서는 시연 버튼이 실제 방에 닿으므로 서버가 막아 주는 것(방장만 하는 표지 발표·라운드 초기화)만 쓰고, 방을 어지럽히는 잠수 시연은 뺀다.
const dev = document.getElementById('dev');
if (!(import.meta.env.DEV || demoOn)) {
  dev.remove();
} else {
  dev.innerHTML = `
  <h2>시험용 화면 이동</h2>
  <p>${serverMode ? '서버에 연결돼 있어요. 시연 버튼은 실제 방에 반영되고, 방장만 눌러져요.' : '서버 없이 이 브라우저에서만 돌아요.'}</p>
  <button data-g="#/">우리 방 홈</button>
  <button data-g="#/new">방 만들기</button>
  <button data-g="#/wake">방 깨우기 (호스트일 때)</button>
  <button data-g="invite">초대 링크 첫 화면</button>
  <button data-g="#/result">표지 발표 (발표 후)</button>
  <button data-g="#/past">우리 방 앨범</button>
  <button data-g="#/settings">방 설정</button>
  <button data-g="#/me">내 설정</button>
  <p class="dim" style="margin-top:16px">시연${serverMode ? ' (실제 방)' : ''}</p>
  <button data-a="announce">지금 바로 표지 발표하기</button>
  <button data-a="photo">내 시험용 사진 올리기</button>
  <button data-a="next">다음 라운드 시작</button>
  ${serverMode ? '' : '<button data-a="sleep">호스트가 잠수한 날</button>'}
  <button data-a="reset">${serverMode ? '오늘 라운드 초기화' : '처음 상태로'}</button>`;
  dev.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.g === 'invite') return go(`#/i/${get().room.code}`);
    if (b.dataset.g) return go(b.dataset.g);
    const a = {
      announce: () => (serverMode ? demoAnnounce() : announceNow(), go('#/result')),
      photo: () => (addFakePost(), go('#/')),
      next: () => (get().round.status === 'announced' ? (startNextRound(), go('#/')) : go('#/')),
      sleep: () => (makeHostSleep(), go('#/')),
      reset: () => (serverMode ? demoReset() : resetAll(), go('#/')),
    }[b.dataset.a];
    if (!a) return;
    // 되돌릴 수 없는 시연 버튼은 한 번 더 묻는다
    if ((b.dataset.a === 'announce' || b.dataset.a === 'reset') && !confirm(b.dataset.a === 'announce' ? '지금 표지를 발표할까요?' : '오늘 라운드를 처음으로 돌릴까요? 오늘 사진·댓글이 지워져요.')) return;
    a();
  });
}

// 시험·점검용 손잡이
window.__tvple = { get, update, normalize, announceNow, startNextRound, makeHostSleep, addFakePost, resetAll };

// 사진이 못 뜨면(올리는 중이거나 망이 잠깐 끊김) 잠깐 뒤 같은 주소를 다시 받는다. 3번까지, 1.5초씩 늘려서.
document.addEventListener(
  'error',
  (e) => {
    const im = e.target;
    if (!(im instanceof HTMLImageElement)) return;
    const src = im.getAttribute('src');
    if (!src || src.startsWith('data:')) return;
    const n = Number(im.dataset.retry || 0);
    if (n >= 3) return;
    im.dataset.retry = String(n + 1);
    setTimeout(() => {
      if (im.isConnected && im.getAttribute('src') === src) {
        im.removeAttribute('src');
        im.setAttribute('src', src);
      }
    }, 1500 * (n + 1));
  },
  true,
);
