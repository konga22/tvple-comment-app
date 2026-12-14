import { sk } from './slot.js';
// 작은 도우미들. 화면 코드가 공통으로 쓴다.

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const uid = () => Math.random().toString(36).slice(2, 10);
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function vibrate(ms) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* 아이폰 사파리는 진동이 안 된다. 화면 동작만으로 손맛을 낸다 */
  }
}

let toastTimer;
export function toastOff() {
  clearTimeout(toastTimer);
  document.querySelector('#phone .toast')?.classList.remove('is-on');
}

// keep: true면 직접 끄기 전까지 남는다(올리는 중 같은 진행 표시)
export function toast(msg, keep = false) {
  const host = document.getElementById('phone');
  let el = host.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    host.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  if (!keep) toastTimer = setTimeout(() => el.classList.remove('is-on'), 2400);
}

export function fmtDur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return m ? `${h}시간 ${m}분` : `${h}시간`;
  }
  if (s >= 60) return `${Math.floor(s / 60)}분`;
  return `${s}초`;
}

export function fmtClock(ts) {
  const d = new Date(ts);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// 사진 하나를 5:8(800×1280)로 가운데를 잘라 줄인다. 댓글 좌표 비율이 기기마다 어긋나지 않게 하려는 것.
export function cropPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const W = 800; // 긴 변 1280px(5:8). 폰 사진 3~8MB를 올리기 전에 줄인다
      const H = 1280;
      const ratio = 5 / 8;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (sw / sh > ratio) sw = sh * ratio;
      else sh = sw / ratio;
      const sx = (img.naturalWidth - sw) / 2;
      const sy = (img.naturalHeight - sh) / 2;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      const heic = /hei[cf]/i.test(file.type || '') || /\.hei[cf]$/i.test(file.name || '');
      reject(new Error(heic ? '이 사진 형식(HEIC)은 열 수 없어요. 카메라 설정을 "호환성 우선"으로 하거나 다른 사진을 골라 주세요' : '사진을 열지 못했어요. 다른 사진을 골라 주세요'));
    };
    img.src = url;
  });
}

// 프로필 사진: 가운데 정사각으로 자르고 512px(1080px 이하)로 줄인다. 캔버스에 다시 그리므로 EXIF(위치 등)는 남지 않는다.
export function cropSquare(file, size = 512) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - s) / 2;
      const sy = (img.naturalHeight - s) / 2;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      c.getContext('2d').drawImage(img, sx, sy, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 열지 못했어요'));
    };
    img.src = url;
  });
}

// 받침 있으면 '이', 없으면 '가' (이름 뒤 조사)
export function iga(name) {
  const ch = String(name || '').trim().slice(-1);
  const c = ch.charCodeAt(0);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? '이' : '가';
  return '가';
}

// 이 기기에 저장된 티비플 값(방·내 정보·익명 로그인)을 모두 지우고 첫 화면으로 다시 연다. 서버의 방·사진은 그대로 둔다.
export function resetDevice() {
  [localStorage, sessionStorage].forEach((st) => {
    Object.keys(st)
      .filter((k) => k.startsWith(sk('tvple')))
      .forEach((k) => st.removeItem(k));
  });
  location.hash = '';
  location.reload();
}

// 글자 n개로 자르기. slice는 이모지를 반쪽(\ud83d)으로 잘라 ?가 뜨고 저장이 거절될 수 있어 글자 단위로 자른다.
export const cut = (s, n) => Array.from(String(s ?? '')).slice(0, n).join('');
