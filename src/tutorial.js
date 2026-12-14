// 처음 연 사람에게 핵심 흐름을 4장으로 알려 준다. 건너뛰기 가능, 한 번 보면 다시 안 뜨고, 내 설정에서 다시 볼 수 있다.
import { sk } from './slot.js';

const KEY = () => sk('tvple-tour-seen');
const seen = () => {
  try {
    return localStorage.getItem(KEY()) === '1';
  } catch {
    return true; // 저장소가 막힌 브라우저에서는 매번 뜨지 않게
  }
};
const mark = () => {
  try {
    localStorage.setItem(KEY(), '1');
  } catch {}
};

const CARDS = [
  { t: '매일 오늘의 한 컷', p: '호스트가 방을 깨우면, 다 같이 오늘 사진을 한 장씩 올려요.', art: 'photo' },
  { t: '사진 위 원하는 곳을 눌러요', p: '누른 자리에 말풍선이 핀처럼 꽂혀요. 끌어서 옮길 수도 있어요.', art: 'pin' },
  { t: '내 컷을 올리면 마음껏', p: '오늘 첫 댓글은 공짜예요. 둘째부터는 내 사진을 올려야 달 수 있어요.', art: 'lock' },
  { t: '밤 10시에 오늘의 표지', p: '댓글 단 사람이 가장 많은 사진이 표지가 되고, 9:16 짤로 저장해 스토리에 올려요.', art: 'cover' },
];

const art = (k) => {
  if (k === 'pin') return '<div class="tour__art tour__art--pin"><i class="tour__bub">여기 봐 ㅋㅋ</i></div>';
  if (k === 'lock') return '<div class="tour__art tour__art--lock"><i class="tour__bub">첫 댓글은 공짜</i><i class="tour__bub is-dim">둘째는 내 컷 먼저</i></div>';
  if (k === 'cover') return '<div class="tour__art tour__art--cover"><i class="tour__crown"></i><span>오늘의 표지</span></div>';
  return '<div class="tour__art tour__art--photo"><i></i><i></i><i></i><i></i></div>';
};

// 초대 링크로 들어온 사람은 튜토리얼 없이 바로 사진으로 간다. 이 폰은 본 걸로 쳐서, 나중에 홈에 와도 안 뜬다.
export const skipTutorial = mark;

export function showTutorial(host, { force = false } = {}) {
  if (!host || (!force && seen())) return;
  if (host.querySelector('.tour')) return;
  const el = document.createElement('div');
  el.className = 'tour';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '핀핀 사용법');
  el.innerHTML = `
    <button class="tour__skip link" data-skip>건너뛰기</button>
    <div class="tour__track" data-track>
      ${CARDS.map((c) => `<div class="tour__card">${art(c.art)}<h2>${c.t}</h2><p>${c.p}</p></div>`).join('')}
    </div>
    <div class="tour__foot">
      <div class="tour__dots" data-dots>${CARDS.map(() => '<i></i>').join('')}</div>
      <button class="btn" data-next>다음</button>
    </div>`;
  host.appendChild(el);
  const track = el.querySelector('[data-track]');
  const dots = [...el.querySelectorAll('[data-dots] i')];
  const next = el.querySelector('[data-next]');
  const idx = () => Math.round(track.scrollLeft / track.clientWidth);
  const paint = () => {
    const i = idx();
    dots.forEach((d, n) => d.classList.toggle('is-on', n === i));
    next.textContent = i === CARDS.length - 1 ? '시작하기' : '다음';
  };
  const close = () => {
    mark();
    el.remove();
  };
  track.addEventListener('scroll', paint, { passive: true });
  next.addEventListener('click', () => {
    const i = idx();
    if (i >= CARDS.length - 1) return close();
    track.scrollTo({ left: (i + 1) * track.clientWidth, behavior: 'smooth' });
  });
  el.querySelector('[data-skip]').addEventListener('click', close);
  paint();
}
