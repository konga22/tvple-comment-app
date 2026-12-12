// 카카오톡 인앱 브라우저 대응. 첫 맛보기 댓글은 막지 않고, 사진 올리기·저장이 잘 안 되는 곳이라 크롬/사파리를 권한다.
// 외부 브라우저로 옮기면 저장 공간이 달라 익명 로그인이 새로 만들어진다 → 사진을 올리기 '전에' 옮기도록 권한다(올린 뒤 옮기면 그 사진 주인 권한을 잃는다).
// 옮길 때는 방이 있으면 초대 주소를 열어, 바깥 브라우저에서 새 사용자로 같은 방에 바로 들어가게 한다.
import { copyText, toast } from './util.js';
import { get, hasRoom, serverMode, inviteLink } from './store.js';

export const isKakao = () => /KAKAOTALK/i.test(navigator.userAgent);
export const isAndroid = () => /Android/i.test(navigator.userAgent);
const FLAG = 'tvple-inapp-stay'; // '그냥 여기서 할게요'를 고른 탭 동안은 다시 묻지 않는다
const BAR_OFF = 'tvple-inapp-bar-off';

function targetUrl() {
  try {
    const d = get();
    if (serverMode && hasRoom() && d.room && d.room.code) return inviteLink(d);
  } catch {}
  return location.href;
}

// 안드로이드: 카톡의 외부 열기 주소. 아이폰: 그런 주소가 없어 주소를 복사해 사파리에 붙이게 한다.
export async function openExternal() {
  const url = targetUrl();
  if (isAndroid()) {
    const to = `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
    window.__tvpleExt = to; // 시험이 어디로 보내려 했는지 읽는 자리
    location.href = to;
    return;
  }
  const ok = await copyText(url);
  toast(ok ? '주소를 복사했어요. 사파리를 열어 붙여 넣어 주세요' : '주소를 길게 눌러 복사한 뒤 사파리에 붙여 넣어 주세요');
}
// 받침에 따라 달라지는 조사까지 함께 둔다(크롬이·크롬으로 / 사파리가·사파리로)
const B = () => (isAndroid() ? { ga: '크롬이', ro: '크롬으로' } : { ga: '사파리가', ro: '사파리로' });
const openLabel = () => (isAndroid() ? '외부 브라우저로 열기' : '주소 복사');

// 맨 위 얇은 한 줄
export function mountInAppBar() {
  if (!isKakao() || sessionStorage.getItem(BAR_OFF)) return;
  const phone = document.getElementById('phone');
  if (!phone || phone.querySelector('.inbar')) return;
  const bar = document.createElement('div');
  bar.className = 'inbar';
  bar.innerHTML = `<span class="inbar__t">사진 올리기·저장은 ${B().ga} 편해요</span><button class="inbar__go" data-go>${openLabel()}</button><button class="inbar__x" data-x aria-label="닫기">×</button>`;
  phone.appendChild(bar);
  phone.classList.add('has-inbar');
  bar.querySelector('[data-go]').addEventListener('click', openExternal);
  bar.querySelector('[data-x]').addEventListener('click', () => {
    sessionStorage.setItem(BAR_OFF, '1');
    bar.remove();
    phone.classList.remove('has-inbar');
  });
}

// 사진 올리기처럼 옮기기 전에 해야 하는 순간: 카톡 안이면 한 번 권하고, 계속하겠다고 하면 그대로 진행한다.
export function askExternal(proceed) {
  if (!isKakao() || sessionStorage.getItem(FLAG)) return proceed();
  const host = document.getElementById('phone');
  host.querySelectorAll('.sheet--ext').forEach((n) => n.remove());
  const sheet = document.createElement('div');
  sheet.className = 'sheet sheet--ext';
  sheet.innerHTML = `
    <p class="sheet__msg">카톡 안에서는 사진 올리기·저장이 잘 안 될 수 있어요. 올린 뒤에 ${B().ro} 옮기면 내 사진이 아닌 걸로 보여서, 올리기 전에 옮겨 주세요.</p>
    <button class="btn" data-go>${openLabel()}</button>
    <button class="link" data-stay style="align-self:center">그냥 여기서 할게요</button>`;
  host.appendChild(sheet);
  sheet.querySelector('[data-go]').addEventListener('click', () => {
    openExternal();
    if (!isAndroid()) sheet.remove();
  });
  sheet.querySelector('[data-stay]').addEventListener('click', () => {
    sessionStorage.setItem(FLAG, '1');
    sheet.remove();
    proceed();
  });
}
