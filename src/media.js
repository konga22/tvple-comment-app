// 사진·영상 한 칸. 글(post)에 kind:'video'가 있거나 주소가 영상이면 <video>로, 아니면 <img>로 그린다.
// 영상은 소리 없이 저절로 반복 재생(인스타 피드처럼). 작은 썸네일은 재생하지 않고 첫 장면만 보인다.
import { esc } from './util.js';

export const isVideo = (p) => !!p && (p.kind === 'video' || /^data:video|^blob:.*#v$|\.(mp4|webm|mov)(\?|#|$)/i.test(p.img || ''));
export const MAX_SEC = 15;   // 영상은 15초까지
export const MAX_MB = 40;

// attrs: img/video에 그대로 붙일 속성 글자, play: 재생할지(썸네일은 false)
export function media(p, { attrs = '', alt = '', play = true } = {}) {
  if (isVideo(p)) {
    const src = p.img.replace(/#v$/, '');
    return play
      ? `<video src="${src}" ${attrs} muted playsinline loop autoplay preload="auto" aria-label="${esc(alt)}" disablepictureinpicture></video>`
      : `<video src="${src}#t=0.1" ${attrs} muted playsinline preload="metadata" aria-hidden="true"></video><i class="vbadge" aria-hidden="true"></i>`;
  }
  return `<img src="${p.img}" ${attrs} alt="${esc(alt)}" />`;
}

// 고른 영상 파일 검사: 길이·크기. 통과하면 파일 그대로 돌려준다(폰 안에서 다시 압축하지 않는다)
export function checkVideo(file) {
  return new Promise((res, rej) => {
    if (file.size > MAX_MB * 1024 * 1024) return rej(new Error(`영상이 너무 커요. ${MAX_MB}MB까지 올릴 수 있어요`));
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    const url = URL.createObjectURL(file);
    const done = (fn) => { URL.revokeObjectURL(url); fn(); };
    v.onloadedmetadata = () => {
      const s = v.duration;
      done(() => (Number.isFinite(s) && s > MAX_SEC + 0.5 ? rej(new Error(`영상은 ${MAX_SEC}초까지예요. 앨범에서 잘라서 올려 주세요`)) : res(file)));
    };
    v.onerror = () => done(() => rej(new Error('이 영상은 열 수 없어요. 다른 영상으로 해 볼까요?')));
    v.src = url;
  });
}

// 영상 한 장면(캔버스에 그릴 수 있는 것)을 준비한다. at초로 옮겨 멈춘 상태
export function loadVideo(src, at = 0.3) {
  return new Promise((res, rej) => {
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    if (/^https?:/.test(src)) v.crossOrigin = 'anonymous';
    const t = setTimeout(() => rej(new Error('영상을 읽지 못했어요')), 20000);
    v.onloadeddata = () => {
      v.onseeked = () => { clearTimeout(t); res(v); };
      v.currentTime = Math.min(at, Math.max(0, (v.duration || 1) - 0.1));
    };
    v.onerror = () => { clearTimeout(t); rej(new Error('영상을 읽지 못했어요')); };
    v.src = src.replace(/#v$/, '');
  });
}
