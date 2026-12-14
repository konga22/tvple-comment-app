// 프로필 동그라미: 사진이 있으면 사진, 없으면 이름 첫 글자.
import { esc, cut } from './util.js';
import { avatarOf } from './store.js';

export function av(id, name, size = 24, d) {
  const src = avatarOf(id, d);
  const st = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px`;
  const inner = src ? `<img src="${src}" alt="" draggable="false" />` : esc(cut((name || '?').trim(), 1));
  return `<span class="av" style="${st}" aria-hidden="true">${inner}</span>`;
}
