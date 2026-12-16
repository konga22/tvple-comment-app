// 표지 발표: 오늘의 표지, 나머지 사진 한 줄, 주인이 저장 열기, 내일 호스트.
import { media } from '../media.js';
import { get, setPostFlag, subscribe, roundPosts, winnerPost, soloPost, nameOf, startNextRound } from '../store.js';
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
      // 사진이 1장뿐인 날은 표지 없이 "혼자 지킴"
      const who = solo.authorId === d.me.id ? '나' : nameOf(solo.authorId, d);
      sec.innerHTML = `
        <div class="topbar"><button class="iconbtn" data-back aria-label="방으로">${ICON.back}</button></div>
        <div class="result__head">
          <p class="h1">오늘은 ${esc(who)} 혼자 지킴</p>
          <p class="small" style="margin:0">사진이 2장은 있어야 표지가 정해져요 · 내일은 아무나 깨우기</p>
        </div>
        <div class="photo">${media(solo, { attrs: 'draggable="false"', alt: '오늘 올라온 사진' })}<div class="layer"></div></div>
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
        <div class="result__head"><p class="h1">오늘은 올라온 사진이 없어요</p><p class="small" style="margin:0">내일은 표지가 나오길 바라요</p></div>
        <div class="scroll"></div>
        <footer class="dock"><button class="btn" data-next>다음 라운드로</button></footer>`;
      sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
      sec.querySelector('[data-next]').addEventListener('click', () => {
        startNextRound();
        go('#/');
      });
      return;
    }
    const others = roundPosts(d).filter((p) => p.id !== w.id);
    sec.style.setProperty('--reserve', others.length ? '330px' : '262px'); // 나머지 사진 한 줄만큼 표지 사진을 줄인다
    const owner = w.authorId === d.me.id;
    const winner = owner ? '나' : nameOf(w.authorId, d);
    const nh = d.round.nextHostId;
    const nhName = nh === d.me.id ? '나' : nameOf(nh, d);
    const next = d.round.streakSkip
      ? `어제는 ${winner}님이 깨웠으니 내일은 ${nhName} 차례!`
      : nh
        ? `내일 호스트는 ${nhName}`
        : '내일은 아무나 방을 깨워요';
    const second = w.saveOpen ? `${owner ? '내가' : `${esc(winner)}님이`} 오늘의 표지 저장을 열었어요 · ${next}` : next;
    let action;
    if (owner && !w.saveOpen) action = `<button class="btn" data-open>친구들도 저장하게 열기</button>`;
    else if (owner || w.saveOpen) action = `<button class="btn" data-save>이미지 저장</button>`;
    else action = `<button class="btn" disabled>표지 주인이 저장을 열면 저장할 수 있어요</button>`;

    sec.innerHTML = `
      <div class="topbar"><button class="iconbtn" data-back aria-label="방으로">${ICON.back}</button><span></span><span style="width:44px"></span></div>
      <div class="result__head">
        <p class="h1 who">${av(w.authorId, nameOf(w.authorId, d), 32, d)}오늘의 표지 · ${esc(winner)}</p>
        <p class="small" style="margin:0">${d.round.topic ? `주제 ${esc(d.round.topic)} · ` : ''}${second}</p>
      </div>
      <div class="photo">${ICON.crown}${media(w, { attrs: 'draggable="false"', alt: '오늘의 표지 사진' })}<div class="layer"></div></div>
      ${
        others.length
          ? `<div class="strip" aria-label="오늘 올라온 나머지 사진">${others
              .map((p) => `<button class="strip__it" data-id="${p.id}" aria-label="${esc(nameOf(p.authorId, d))}의 사진">${media(p, { attrs: 'loading="lazy"', play: false })}</button>`)
              .join('')}</div>`
          : ''
      }
      <footer class="dock">${action}<button class="link" data-next>다음 라운드로 넘어가기</button></footer>`;
    sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
    sec.querySelectorAll('.strip__it').forEach((b) => b.addEventListener('click', () => go(`#/photo/${b.dataset.id}`)));
    sec.querySelector('[data-next]').addEventListener('click', () => {
      startNextRound();
      go('#/');
    });
    sec.querySelector('[data-open]')?.addEventListener('click', () => {
      setPostFlag(w.id, 'saveOpen', true).catch(() => toast('저장을 열지 못했어요'));
      toast('방 전원에게 알렸어요: 오늘의 표지 저장을 열었어요');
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
