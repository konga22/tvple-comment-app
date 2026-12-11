// 1등 발표: 왕관, 주인이 저장 열기, 내일 호스트.
import { get, setPostFlag, subscribe, winnerPost, soloPost, nameOf, startNextRound } from '../store.js';
import { esc, toast } from '../util.js';
import { av } from '../avatar.js';
import { ICON } from '../icons.js';
import { drawComments } from '../comments.js';
import { openCardView } from '../card.js';
import { go } from '../router.js';

export function result(root) {
  const sec = document.createElement('section');
  sec.className = 'screen result';
  sec.style.setProperty('--reserve', '262px');
  root.appendChild(sec);
  let intro = true;

  const draw = () => {
    const d = get();
    if (d.round.status !== 'announced') {
      // 아직 발표 전이면 홈으로
      go('#/');
      return;
    }
    const w = winnerPost(d);
    const solo = soloPost(d);
    if (!w && solo) {
      // 사진이 1장뿐인 날은 왕관 없이 "혼자 지킴"
      const who = solo.authorId === d.me.id ? '나' : nameOf(solo.authorId, d);
      sec.innerHTML = `
        <div class="topbar"><button class="iconbtn" data-back aria-label="방으로">${ICON.back}</button></div>
        <div class="result__head">
          <p class="h1">오늘은 ${esc(who)} 혼자 지킴</p>
          <p class="small" style="margin:0">사진이 2장은 있어야 왕관이 나와요 · 내일은 아무나 깨우기</p>
        </div>
        <div class="photo"><img src="${solo.img}" alt="오늘 올라온 사진" draggable="false" /><div class="layer"></div></div>
        <footer class="dock"><button class="btn" data-next>다음 라운드로 넘어가기</button></footer>`;
      sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
      sec.querySelector('[data-next]').addEventListener('click', () => {
        startNextRound();
        go('#/');
      });
      drawComments(sec.querySelector('.layer'), solo.id, { level: 'all', intro });
      intro = false;
      return;
    }
    if (!w) {
      sec.innerHTML = `
        <div class="topbar"><button class="iconbtn" data-back aria-label="방으로">${ICON.back}</button></div>
        <div class="result__head"><p class="h1">오늘은 올라온 사진이 없어요</p><p class="small" style="margin:0">내일은 1등이 나오길 바라요</p></div>
        <div class="scroll"></div>
        <footer class="dock"><button class="btn" data-next>다음 라운드로</button></footer>`;
      sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
      sec.querySelector('[data-next]').addEventListener('click', () => {
        startNextRound();
        go('#/');
      });
      return;
    }
    const owner = w.authorId === d.me.id;
    const winner = owner ? '나' : nameOf(w.authorId, d);
    const nh = d.round.nextHostId;
    const nhName = nh === d.me.id ? '나' : nameOf(nh, d);
    const next = d.round.streakSkip
      ? `${winner}가 2번 연속 1등이라 내일 호스트는 2등 ${nhName}`
      : nh
        ? `내일 호스트는 ${nhName}`
        : '내일은 아무나 방을 깨워요';
    const second = w.saveOpen ? `${owner ? '내가' : `${esc(winner)}가`} 오늘 1등 짤 저장을 열었어요 · ${next}` : next;
    let action;
    if (owner && !w.saveOpen) action = `<button class="btn" data-open>친구들도 저장하게 열기</button>`;
    else if (owner || w.saveOpen) action = `<button class="btn" data-save>9:16 짤 저장</button>`;
    else action = `<button class="btn" disabled>${esc(winner)}가 저장을 열면 저장할 수 있어요</button>`;

    sec.innerHTML = `
      <div class="topbar"><button class="iconbtn" data-back aria-label="방으로">${ICON.back}</button><span></span><span style="width:44px"></span></div>
      <div class="result__head">
        <p class="h1 who">${av(w.authorId, nameOf(w.authorId, d), 32, d)}오늘의 1등 · ${esc(winner)}</p>
        <p class="small" style="margin:0">${d.round.topic ? `주제 ${esc(d.round.topic)} · ` : ''}${second}</p>
      </div>
      <div class="photo">${ICON.crown}<img src="${w.img}" alt="오늘의 1등 사진" draggable="false" /><div class="layer"></div></div>
      <footer class="dock">${action}<button class="link" data-next>다음 라운드로 넘어가기</button></footer>`;
    sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
    sec.querySelector('[data-next]').addEventListener('click', () => {
      startNextRound();
      go('#/');
    });
    sec.querySelector('[data-open]')?.addEventListener('click', () => {
      setPostFlag(w.id, 'saveOpen', true).catch(() => toast('저장을 열지 못했어요'));
      toast('방 전원에게 알렸어요: 오늘 1등 짤 저장을 열었어요');
    });
    sec.querySelector('[data-save]')?.addEventListener('click', () => openCardView(document.getElementById('phone'), get().posts.find((p) => p.id === w.id)));
    const layer = sec.querySelector('.layer');
    drawComments(layer, w.id, { level: 'all', intro });
    intro = false;
  };

  draw();
  const off = subscribe(draw);
  return () => {
    off();
  };
}
