// 우리 방 앨범: 날짜별 오늘의 표지 목록. 매일 쌓이는 방 앨범을 보여 주는 화면.
import { media } from '../media.js';
import { get, nameOf, commenterCount } from '../store.js';
import { esc } from '../util.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';
import { passOf, askPass, PRICE } from './pass.js';
import { makeReel, saveAll } from '../card.js';
import { toast } from '../util.js';

const fmtDay = (ts) => {
  const d = new Date(ts);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export function past(root) {
  const d = get();
  const items = [...d.history]
    .reverse()
    .map((h) => ({ h, p: d.posts.find((x) => x.id === h.postId) }))
    .filter((x) => x.p);
  root.innerHTML = `
    <section class="screen">
      <div class="topbar"><button class="iconbtn" data-back aria-label="방으로 돌아가기">${ICON.back}</button><span class="small">${esc(d.room.name)}</span><span style="width:44px"></span></div>
      <div class="scroll">
        <div class="past">
          <h1 class="h1">우리 방 앨범</h1>
          ${items.length ? `<div class="past__pro">
            <button data-pro="mont"><b>표지 모음 영상</b><span>표지 ${Math.min(items.length, 8)}장을 영상 하나로 · 무료</span></button>
            <button data-pro="zip"><b>한 번에 저장</b><span>표지 카드 ${items.length}장을 파일 하나로</span>${passOf(d) ? '' : '<em>PRO</em>'}</button>
          </div>` : ''}
          ${passOf(d) ? '' : `<button class="pass__ban" data-pass><b>무료 방은 최근 30일 표지만 남아요</b><span>스튜디오 패스 · 월 ${PRICE.toLocaleString('ko-KR')}원, 한 명이 내면 방 전원 ›</span></button>`}
          ${
            items.length
              ? items
                  .map(
                    ({ h, p }) => `<button class="past__row" data-id="${p.id}">
                      <span class="past__thumb">${media(p, { attrs: 'loading="lazy"', play: false })}${ICON.crown}</span>
                      <span class="past__info"><b>${esc(nameOf(p.authorId, d) === d.me.name && p.authorId === d.me.id ? '나' : nameOf(p.authorId, d))}의 사진</b>
                        <span>${fmtDay(h.at)} · "${esc(h.prompt || '뭐해?')}"</span>
                        <span>댓글 단 사람 ${commenterCount(p, d)}명</span></span>
                    </button>`
                  )
                  .join('')
              : `<p class="small" style="margin:0">아직 앨범이 비어 있어요. 오늘 밤 첫 표지가 여기에 쌓여요.</p>`
          }
        </div>
      </div>
    </section>`;
  root.querySelector('[data-back]').addEventListener('click', () => go('#/'));
  root.querySelector('[data-pass]')?.addEventListener('click', () => go('#/pass'));
  const host = document.getElementById('phone');
  root.querySelectorAll('[data-pro]').forEach((b) => b.addEventListener('click', () => {
    const posts = items.map((x) => x.p);
    const act = () => {
      if (b.dataset.pro === 'zip') return saveAll(host, posts);
      if (posts.length < 2) return toast('표지가 2장 이상 모이면 합본을 만들 수 있어요');
      // 15초 안에 들어가게: 장면 하나 1.4~3초, 최근 표지 8장까지
      const list = posts.slice(0, 8).reverse();
      makeReel(host, list, { seg: Math.max(1400, Math.min(3000, 15000 / list.length)), name: 'pinpin-album' });
    };
    if (b.dataset.pro === 'zip' && !passOf()) return askPass(host, () => { past(root); act(); });   // 표지 모음 영상은 무료, 한 번에 저장은 패스
    act();
  }));
  root.querySelectorAll('.past__row').forEach((b) => b.addEventListener('click', () => go(`#/photo/${b.dataset.id}`)));
}
