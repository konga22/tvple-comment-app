// 사진 위에 댓글 말풍선을 그린다. 홈 상세·초대 화면·표지 발표 화면이 같이 쓴다.
import { get, commentsOf } from './store.js';
import { esc, clamp, reduceMotion } from './util.js';

export const LEVELS = { all: '전체', five: '깔끔하게 5개', hidden: '숨기기' };
const MAX = 15; // 한 번에 보이는 최대 개수 (최신 순)

export function visibleComments(postId, level) {
  const all = commentsOf(postId);
  if (level === 'hidden') return [];
  return all.slice(level === 'five' ? -5 : -MAX);
}

// 말풍선 하나를 사진(W×H) 안에 놓는다. 가장자리에서는 안쪽으로 접힌다. 화살표는 꼬리 끝이 (x, y)를 가리킨다.
export function placeCm(el, style, x, y, W, H) {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const px = x * W;
  const py = y * H;
  let left = clamp(px - w / 2, 6, Math.max(6, W - 6 - w));
  let top;
  if (style === 'arrow') {
    top = clamp(py - h - 8, 4, Math.max(4, H - h - 12));
    el.style.setProperty('--tail', `${clamp(px - left, 12, w - 12)}px`);
  } else {
    top = clamp(py - h / 2, 4, Math.max(4, H - h - 4));
  }
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

// opts: { level, intro, popId }
export function drawComments(layer, postId, opts = {}) {
  const { level = 'all', intro = false, popId = null } = opts;
  const meId = get().me.id;
  layer.innerHTML = '';
  const W = layer.clientWidth;
  const H = layer.clientHeight;
  const list = visibleComments(postId, level);
  const calm = reduceMotion();
  const fresh = new Set(opts.fresh || []);

  list.forEach((c, i) => {
    const el = document.createElement('div');
    const mine = c.authorId === meId;
    el.className = `cm cm--${c.style} ${mine ? 'is-mine' : ''}`;
    el.dataset.id = c.id;
    el.innerHTML = `<span class="cm__in"><span class="cm__t"><span class="cm__n">${esc(c.name)}</span>${esc(c.text)}</span></span>`;
    layer.appendChild(el);

    placeCm(el, c.style, c.x, c.y, W, H);
    const px = c.x * W;
    const py = c.y * H;

    if (fresh.has(c.id) && c.id !== popId) {
      // 다른 친구의 새 핀: 탁 박히고 노랑 링이 한 번 반짝인다(발표장 뒷자리에서도 보이게)
      if (!calm) {
        el.classList.add('is-pop-other', 'is-fresh');
        const ring = document.createElement('div');
        ring.className = 'ring ring--fresh';
        ring.style.left = `${px}px`;
        ring.style.top = `${py}px`;
        layer.appendChild(ring);
        setTimeout(() => ring.remove(), 700);
      }
    } else if (popId && c.id === popId) {
      if (!calm) {
        el.classList.add(mine ? 'is-pop-me' : 'is-pop-other');
        const ring = document.createElement('div');
        ring.className = 'ring';
        ring.style.left = `${px}px`;
        ring.style.top = `${py}px`;
        layer.appendChild(ring);
        setTimeout(() => ring.remove(), 320);
      }
    } else if (intro && !calm) {
      // 사진이 0.4초 깨끗하게 보인 뒤 톡톡 뜬다
      el.classList.add('is-in');
      el.querySelector('.cm__in').style.animationDelay = `${400 + i * 45}ms`;
    }
  });
}

export const hitComment = (layer, clientX, clientY) => {
  for (const el of layer.querySelectorAll('.cm')) {
    const r = el.getBoundingClientRect();
    if (clientX >= r.left - 6 && clientX <= r.right + 6 && clientY >= r.top - 6 && clientY <= r.bottom + 6) return el.dataset.id;
  }
  return null;
};
