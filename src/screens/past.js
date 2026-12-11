// 지난 1등: 날짜별 1등 짤 목록. 왕관만 만든다는 결정 안에서, 매일 쌓이는 방 앨범을 보여 주는 화면.
import { get, nameOf, commentsOf } from '../store.js';
import { esc } from '../util.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';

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
          <h1 class="h1">지난 1등</h1>
          ${
            items.length
              ? items
                  .map(
                    ({ h, p }) => `<button class="past__row" data-id="${p.id}">
                      <span class="past__thumb"><img src="${p.img}" alt="" loading="lazy" />${ICON.crown}</span>
                      <span class="past__info"><b>${esc(nameOf(p.authorId, d) === d.me.name && p.authorId === d.me.id ? '나' : nameOf(p.authorId, d))}의 사진</b>
                        <span>${fmtDay(h.at)} · "${esc(h.prompt || '뭐해?')}"</span>
                        <span>댓글 ${commentsOf(p.id, d).length}개</span></span>
                    </button>`
                  )
                  .join('')
              : `<p class="small" style="margin:0">아직 지난 1등이 없어요. 오늘 밤 첫 1등이 여기에 쌓여요.</p>`
          }
        </div>
      </div>
    </section>`;
  root.querySelector('[data-back]').addEventListener('click', () => go('#/'));
  root.querySelectorAll('.past__row').forEach((b) => b.addEventListener('click', () => go(`#/photo/${b.dataset.id}`)));
}
