// 사진을 눌렀을 때 올라오는 댓글 입력 시트, 잠금 안내 시트, 사진 올리기.
import { get, addComment, addPost, saveFailed } from './store.js';
import { esc, toast, cropPhoto, vibrate, clamp } from './util.js';
import { placeCm } from './comments.js';
import { askExternal } from './inapp.js';
import { checkVideo } from './media.js';

export const STYLES = [
  ['arrow', '화살표'],
  ['barrage', '탄막'],
  ['stamp', '도장'],
];
let lastStyle = 'arrow';

let uploading = false; // 올리는 중에 다시 눌러 같은 사진이 두 번 올라가지 않게
// 카톡 안이면 올리기 전에 크롬/사파리로 옮기길 한 번 권한다(src/inapp.js). 그 밖에서는 바로 고른다.
export const pickPhoto = (after) => (uploading ? toast('사진을 올리는 중이에요. 조금만 기다려 주세요') : askExternal(() => pickPhotoNow(after)));
function pickPhotoNow(after) {
  if (uploading) return toast('사진을 올리는 중이에요. 조금만 기다려 주세요');
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*,video/*';   // 사진 또는 15초까지 영상. 카메라가 바로 열리고 사진·동영상 중 골라 찍는다
  inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f || uploading) return;
    uploading = true;
    const video = /^video\//.test(f.type);
    toast(video ? '영상 올리는 중… 조금 걸려요' : '사진 올리는 중…', true); // 끝날 때까지 남는다
    try {
      const img = video ? await checkVideo(f) : await cropPhoto(f);
      await addPost(img);
      toast(saveFailed ? '저장 공간이 가득 찼어요. 새로고침하면 사라져요' : '올렸어요');
      if (after) after();
    } catch (e) {
      toast(e.message || '사진을 올리지 못했어요. 다시 해 볼까요?');
    } finally {
      uploading = false;
    }
  };
  inp.click();
}

function remove(sheet) {
  if (sheet) sheet.remove();
}

export function closeSheets(host) {
  host.querySelectorAll('.sheet').forEach(remove);
  host.querySelectorAll('.dot, .cm--preview').forEach(remove);
  host.querySelectorAll('.photo').forEach((p) => (p.style.transform = ''));
}

// 입력 시트 + 사진 위 미리보기 말풍선. 글자를 치면 말풍선에 바로 보이고, 말풍선을 끌어 위치를 옮긴다. '달기'를 눌러야 저장된다.
// 돌려주는 객체로 위치를 옮기거나 닫을 수 있다.
export function openComposer({ host, photo, postId, x, y, onPosted, onClose, onReopen, init }) {
  closeSheets(host);
  const d = get();
  const dot = document.createElement('div');
  dot.className = 'dot';
  photo.appendChild(dot);
  const pv = document.createElement('div');
  pv.className = 'cm cm--preview is-mine';
  pv.innerHTML = '<span class="cm__in"><span class="cm__t"></span></span>';
  photo.appendChild(pv);
  const pvText = pv.querySelector('.cm__t');
  const pos = { x, y };
  let style = (init && init.style) || lastStyle;
  const size = () => ({ W: photo.clientWidth, H: photo.clientHeight });

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet__row">
      <div class="chips" role="group" aria-label="말풍선 모양" style="flex:1">
        ${STYLES.map(([k, t]) => `<button class="chip" data-style="${k}" aria-pressed="${k === style}">${t}</button>`).join('')}
      </div>
      <button class="link" data-cancel>취소</button>
    </div>
    <div class="sheet__row">
      <input class="field field--nick" maxlength="8" value="${esc(d.me.name)}" aria-label="닉네임" />
      <input class="field" data-text maxlength="20" placeholder="20자 안에 한 마디" aria-label="댓글" enterkeyhint="send" />
    </div>
    <button class="btn" data-post disabled>달기</button>`;
  host.appendChild(sheet);
  const text = sheet.querySelector('[data-text]');
  const nick = sheet.querySelector('.field--nick');
  const post = sheet.querySelector('[data-post]');
  if (init && init.text) {
    text.value = init.text;
    post.disabled = false;
  }

  // 키보드·시트가 가리면 사진을 위로 밀어 올린다(끌기 중에는 건드리지 않는다)
  const lift = () => {
    photo.style.transition = 'none'; // 되돌린 자리를 바로 재려고(움직이는 도중 값을 재면 어긋난다)
    photo.style.transform = '';
    const vv = window.visualViewport;
    const gap = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    sheet.style.transform = gap ? `translateY(${-gap}px)` : '';
    const r = (pv.isConnected ? pv : dot).getBoundingClientRect();
    const dr = dot.getBoundingClientRect();
    const need = Math.max(r.bottom, dr.bottom) - (sheet.getBoundingClientRect().top - 12);
    photo.getBoundingClientRect(); // 강제로 한 번 계산
    photo.style.transition = '';
    photo.style.transform = need > 0 ? `translateY(${-Math.min(need, 360)}px)` : '';
  };
  const draw = (soft) => {
    pv.className = `cm cm--${style} cm--preview is-mine${text.value.trim() ? '' : ' is-empty'}${soft ? ' is-soft' : ''}${dragging ? ' is-drag' : ''}`;
    pvText.textContent = text.value.trim() || '여기에 달려요';
    const { W, H } = size();
    placeCm(pv, style, pos.x, pos.y, W, H);
    dot.style.left = `${pos.x * 100}%`;
    dot.style.top = `${pos.y * 100}%`;
  };
  let dragging = false;
  draw(false);
  requestAnimationFrame(lift);
  setTimeout(() => text.focus({ preventScroll: true }), 30);
  const vv = window.visualViewport;
  if (vv) vv.addEventListener('resize', lift);

  // 말풍선 끌기: 잡은 자리와 지점의 차이를 유지한 채 사진 안에서만 움직인다
  pv.style.touchAction = 'none';
  let grab = null;
  const stop = (e) => e.stopPropagation(); // 사진의 넘기기·탭 처리로 새지 않게
  pv.addEventListener('pointerdown', (e) => {
    stop(e);
    const r = photo.getBoundingClientRect();
    grab = { dx: pos.x * r.width - (e.clientX - r.left), dy: pos.y * r.height - (e.clientY - r.top) };
    dragging = true;
    pv.setPointerCapture(e.pointerId);
    draw(false);
    vibrate(5);
  });
  pv.addEventListener('pointermove', (e) => {
    stop(e);
    if (!grab) return;
    const r = photo.getBoundingClientRect();
    pos.x = clamp((e.clientX - r.left + grab.dx) / r.width, 0, 1);
    pos.y = clamp((e.clientY - r.top + grab.dy) / r.height, 0, 1);
    draw(false);
  });
  const end = (e) => {
    stop(e);
    if (!grab) return;
    grab = null;
    dragging = false;
    draw(false);
    lift();
  };
  pv.addEventListener('pointerup', end);
  pv.addEventListener('pointercancel', end);
  pv.addEventListener('click', stop);

  const cleanup = () => {
    sheet.remove();
    dot.remove();
    pv.remove();
    photo.style.transform = '';
    if (vv) vv.removeEventListener('resize', lift);
  };
  const close = () => {
    cleanup();
    if (onClose) onClose();
  };
  let sent = false; // 연타로 같은 댓글이 두 번 가지 않게
  const submit = () => {
    if (sent || !text.value.trim()) return;
    sent = true;
    const snap = { text: text.value, style, name: nick.value, x: pos.x, y: pos.y };
    const c = addComment(postId, {
      x: pos.x,
      y: pos.y,
      text: snap.text,
      style,
      name: nick.value,
      onFail: (why) => {
        // 서버가 거절하면 같은 자리·같은 글로 다시 열어 이유를 알려 준다
        toast(why);
        const again = openComposer({ host, photo, postId, x: snap.x, y: snap.y, onPosted, onClose, onReopen, init: { text: snap.text, style: snap.style } });
        if (onReopen) onReopen(again);
      },
    });
    if (!c) {
      sent = false;
      toast('지금은 댓글을 달 수 없어요');
      return;
    }
    vibrate(10);
    cleanup(); // 바로 이어서 그 자리에 진짜 댓글이 톡 뜬다(onPosted → 다시 그리기)
    onPosted(c);
  };
  text.addEventListener('input', () => {
    post.disabled = !text.value.trim();
    draw(false);
    lift();
  });
  text.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  post.addEventListener('click', submit);
  sheet.querySelector('[data-cancel]').addEventListener('click', close);
  sheet.querySelectorAll('.chip').forEach((b) =>
    b.addEventListener('click', () => {
      style = lastStyle = b.dataset.style;
      sheet.querySelectorAll('.chip').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      draw(false);
    })
  );
  return {
    move(nx, ny) {
      pos.x = nx;
      pos.y = ny;
      draw(true);
      lift();
    },
    close,
  };
}

export function openLockSheet({ host, message, onUpload }) {
  closeSheets(host);
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <div class="sheet__row" style="justify-content:space-between;align-items:flex-start">
      <p class="sheet__msg" style="margin:0">${esc(message)}</p>
      <button class="link" data-cancel>닫기</button>
    </div>
    <button class="btn" data-up>지금 1컷 찍기</button>`;
  host.appendChild(sheet);
  sheet.querySelector('[data-cancel]').addEventListener('click', () => sheet.remove());
  sheet.querySelector('[data-up]').addEventListener('click', () => {
    sheet.remove();
    onUpload();
  });
}

export function openConfirm({ host, message, okText, onOk }) {
  closeSheets(host);
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    <p class="sheet__msg">${esc(message)}</p>
    <button class="btn" data-ok>${esc(okText)}</button>
    <button class="link" data-cancel style="align-self:center">취소</button>`;
  host.appendChild(sheet);
  sheet.querySelector('[data-cancel]').addEventListener('click', () => sheet.remove());
  sheet.querySelector('[data-ok]').addEventListener('click', () => {
    sheet.remove();
    onOk();
  });
}
