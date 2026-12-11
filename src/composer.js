// 사진을 눌렀을 때 올라오는 댓글 입력 시트, 잠금 안내 시트, 사진 올리기.
import { get, addComment, addPost, saveFailed } from './store.js';
import { esc, toast, cropPhoto, vibrate } from './util.js';

export const STYLES = [
  ['arrow', '화살표'],
  ['barrage', '탄막'],
  ['stamp', '도장'],
];
let lastStyle = 'arrow';

export function pickPhoto(after) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    toast('사진 올리는 중…');
    try {
      const img = await cropPhoto(f);
      await addPost(img);
      toast(saveFailed ? '저장 공간이 가득 찼어요. 새로고침하면 사라져요' : '올렸어요');
      if (after) after();
    } catch (e) {
      toast(e.message || '사진을 올리지 못했어요. 다시 해 볼까요?');
    }
  };
  inp.click();
}

function remove(sheet) {
  if (sheet) sheet.remove();
}

export function closeSheets(host) {
  host.querySelectorAll('.sheet').forEach(remove);
  host.querySelectorAll('.dot').forEach(remove);
}

// 입력 시트. 돌려주는 객체로 점을 옮기거나 닫을 수 있다.
export function openComposer({ host, photo, postId, x, y, onPosted, onClose }) {
  closeSheets(host);
  const d = get();
  const dot = document.createElement('div');
  dot.className = 'dot';
  photo.appendChild(dot);
  const pos = { x, y };
  const place = () => {
    dot.style.left = `${pos.x * 100}%`;
    dot.style.top = `${pos.y * 100}%`;
  };
  place();

  let style = lastStyle;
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
  setTimeout(() => text.focus({ preventScroll: true }), 30);

  const close = () => {
    sheet.remove();
    dot.remove();
    if (onClose) onClose();
  };
  let sent = false; // 연타로 같은 댓글이 두 번 가지 않게
  const submit = () => {
    if (sent || !text.value.trim()) return;
    sent = true;
    const c = addComment(postId, { x: pos.x, y: pos.y, text: text.value, style, name: nick.value });
    if (!c) {
      sent = false;
      toast('지금은 댓글을 달 수 없어요');
      return;
    }
    vibrate(10);
    sheet.remove();
    dot.remove();
    onPosted(c);
  };
  text.addEventListener('input', () => (post.disabled = !text.value.trim()));
  text.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  post.addEventListener('click', submit);
  sheet.querySelector('[data-cancel]').addEventListener('click', close);
  sheet.querySelectorAll('.chip').forEach((b) =>
    b.addEventListener('click', () => {
      style = lastStyle = b.dataset.style;
      sheet.querySelectorAll('.chip').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    })
  );
  return {
    move(nx, ny) {
      pos.x = nx;
      pos.y = ny;
      place();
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
