// 초대 링크를 연 친구의 첫 화면. 가입·설치·닉네임 입력 없이 사진 위를 눌러 바로 댓글을 단다.
import { media } from '../media.js';
import { get, serverMode, joinByCode, becomeGuest, renameMe, subscribe, roundPosts, nameOf, commentGate } from '../store.js';
import { esc, toast, iga } from '../util.js';
import { drawComments } from '../comments.js';
import { openComposer, openLockSheet, closeSheets, pickPhoto } from '../composer.js';
import { $ } from '../util.js';
import { go } from '../router.js';
import { skipTutorial } from '../tutorial.js';

const inKakao = () => /KAKAOTALK/i.test(navigator.userAgent);

export function invite(root, { code }) {
  skipTutorial();
  if (serverMode) {
    // 서버 방식: 링크를 열면 가입 없이 바로 방에 들어가고(익명 로그인), 그 방의 사진을 읽는다.
    let off = null;
    let gone = false;
    const enter = () => {
      root.innerHTML = '<p class="empty">방에 들어가는 중…</p>';
      joinByCode(code)
        .then(() => {
          if (gone) return;
          root.innerHTML = '';
          off = inviteView(root);
        })
        .catch((e) => {
          if (gone) return;
          // 망이 끊긴 것과 링크가 틀린 것을 나눠 알리고, 다시 눌러 볼 수 있게 한다
          const net = /인터넷|서버 오류|failed|network/i.test(String(e && e.message)) || navigator.onLine === false;
          root.innerHTML = `<div class="empty"><p style="margin:0 0 var(--s4)">${net ? '인터넷이 느리거나 끊겼어요. 연결을 확인하고 다시 눌러 주세요.' : '이 방을 찾지 못했어요. 링크를 다시 확인해 주세요.'}</p><button class="btn" data-retry>다시 들어가기</button></div>`;
          root.querySelector('[data-retry]').addEventListener('click', enter);
        });
    };
    enter();
    return () => {
      gone = true;
      if (off) off();
    };
  }
  // 링크로 들어온 사람은 새 친구다. 이미 방 멤버인 이 폰이면 새 친구인 척 바꿔서 보여 준다.
  if (get().me.joined) becomeGuest();
  return inviteView(root);
}

function inviteView(root) {

  const d0 = get();
  const hostName = nameOf(d0.round.hostId, d0);
  const sec = document.createElement('section');
  sec.className = 'screen invite';
  sec.style.setProperty('--reserve', '230px');
  root.appendChild(sec);
  let composer = null;
  let intro = true;
  let commented = false;

  // 사진: 방금 올라온 가장 최근 사진
  const latest = () => {
    const l = roundPosts(get());
    return l[l.length - 1] || null;
  };
  const post = latest();

  // 사진을 올리기 전에 이름을 한 번 확인한다. 자동 닉네임을 바꾸면 방금 단 맛보기 댓글 이름도 바뀐다.
  const startUpload = () => {
    closeSheets(sec);
    const sheet = document.createElement('div');
    sheet.className = 'sheet askname';
    sheet.innerHTML = `
      <div class="sheet__row" style="justify-content:space-between"><p class="sheet__msg" style="margin:0">방에서 쓸 이름이에요</p><button class="link" data-cancel>닫기</button></div>
      <input class="field" data-name maxlength="8" value="${esc(get().me.name)}" aria-label="내 이름" />
      <button class="btn" data-go>사진·영상 올리기</button>`;
    sec.appendChild(sheet);
    $('[data-cancel]', sheet).addEventListener('click', () => sheet.remove());
    $('[data-go]', sheet).addEventListener('click', () => {
      renameMe($('[data-name]', sheet).value);
      sheet.remove();
      pickPhoto(() => {
        toast('방에 들어왔어요');
        go('#/');
      });
    });
  };

  const build = () => {
    const d = get();
    if (!post && d.round.status !== 'open') {
      sec.innerHTML = `<div class="invite__head"><p class="h1">아직 방이 깨어나지 않았어요</p></div>
        <div class="scroll"><div class="bigshoot"><p class="h1" style="margin:0">${esc(hostName)}${iga(hostName)} 깨우면 시작해요</p><p class="small" style="margin:0">방이 깨어나면 이 링크로 다시 들어와 사진을 올려요.</p></div></div>`;
      return;
    }
    if (!post) {
      sec.innerHTML = `<div class="invite__head"><p class="h1">${esc(hostName)}${iga(hostName)} 방을 깨웠어요!</p><p class="invite__prompt">"${esc(d.round.prompt)}"</p></div>
        <div class="scroll"><div class="bigshoot"><p class="h1" style="margin:0">첫 컷의 주인공이 되어 보세요</p><p class="small" style="margin:0">아직 올라온 사진이 없어요. 내 사진이 방의 첫 사진이 돼요.</p></div></div>
        <footer class="dock"><button class="btn" data-up>지금 1컷 찍기</button></footer>`;
      sec.querySelector('[data-up]').addEventListener('click', startUpload);
      return;
    }
    sec.innerHTML = `
      ${inKakao() ? `<div class="small" style="padding:var(--s2) var(--s4) 0">사진이 안 올라가면 오른쪽 아래 ⋯ 를 눌러 다른 브라우저로 열어 주세요</div>` : ''}
      <div class="invite__head">
        <p class="h1">${esc(hostName)}${iga(hostName)} 방을 깨웠어요</p>
        <p class="invite__prompt">"${esc(d.round.prompt)}"</p>
      </div>
      <div class="invite__frame">
        <div class="photo" data-photo>
          ${media(post, { attrs: 'draggable="false"', alt: `${nameOf(post.authorId, d)}의 사진` })}
          <div class="layer"></div>
        </div>
        <p class="invite__hint" data-hint></p>
      </div>
      <div class="dock" data-dock></div>`;
    const photo = sec.querySelector('[data-photo]');
    photo.addEventListener('click', (e) => onTap(e, photo));
    paintDock();
    paintComments();
  };

  const paintDock = () => {
    const dock = sec.querySelector('[data-dock]');
    if (!dock) return;
    const hint = sec.querySelector('[data-hint]');
    if (hint) hint.textContent = commented ? `${nameOf(post.authorId, get())}의 사진` : '사진 아무 데나 눌러 한 마디 달아 보세요';
    if (!commented) {
      dock.innerHTML = '';
    } else {
      const lock = get().room.lock;
      dock.innerHTML = `${lock ? `<p class="small" style="margin:0">방금 1개 달았어요! 내 컷 올리면 오늘 마음껏 달 수 있어요</p>` : ''}<button class="btn" data-up>내 사진도 올리기</button>`;
      dock.querySelector('[data-up]').addEventListener('click', startUpload);
    }
  };

  const paintComments = (popId = null) => {
    const layer = sec.querySelector('.layer');
    if (layer && post) drawComments(layer, post.id, { level: 'all', intro, popId });
    intro = false;
  };

  const onTap = (e, photo) => {
    const gate = commentGate(get(), post);
    if (gate.why === 'lock') {
      return openLockSheet({ host: sec, message: '방금 1개 달았어요! 내 컷 올리면 오늘 마음껏 달 수 있어요', onUpload: startUpload });
    }
    if (gate.why) return toast('지금은 댓글을 달 수 없어요');
    const r = photo.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    if (composer) return composer.move(x, y);
    composer = openComposer({
      host: sec,
      photo,
      postId: post.id,
      x,
      y,
      onClose: () => (composer = null),
      onReopen: (c) => (composer = c),
      onPosted: (c) => {
        composer = null;
        commented = true;
        paintComments(c.id);
        paintDock();
      },
    });
  };

  build();
  const off = subscribe(() => {
    if (!composer) paintComments();
  });
  const onResize = () => paintComments();
  window.addEventListener('resize', onResize);
  return () => {
    off();
    window.removeEventListener('resize', onResize);
    closeSheets(sec);
  };
}
