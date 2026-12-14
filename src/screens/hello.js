// 처음 연 사람(방 없음)의 첫 화면. 입력 칸 없이 "사진에 댓글 꽂는 방"을 보여 주고, 구경하거나 방을 만들게 한다.
// 사용자 피드백("처음부터 방 만들기 화면이라 어려워") + Gemini 026: 첫 화면 → 방 만들기, 튜토리얼은 이 화면 위에 처음 한 번.
import { demoRoomList, enterBrowse } from '../store.js';
import { esc, toast } from '../util.js';
import { go } from '../router.js';
import { showTutorial } from '../tutorial.js';

const BUBS = [
  { x: 18, y: 22, t: '발 왜 이렇게 하얌 ㅋㅋ' },
  { x: 58, y: 48, t: '모래 다 묻었네' },
  { x: 26, y: 72, t: '여기 어디야?', mine: true },
];

export function hello(root) {
  root.innerHTML = `
    <section class="screen hello">
      <div class="topbar hello__bar"><b class="hello__logo">핀핀</b><button class="link" data-how>사용법</button></div>
      <div class="scroll hello__scroll">
        <h1 class="hello__t">사진 위에 댓글을<br>핀처럼 꽂아 노는 방</h1>
        <button class="hello__hero" data-hero aria-label="예시 방 구경하기">
          <img src="/demo/jeju-beach-feet.jpg" alt="" draggable="false" />
          ${BUBS.map((b, i) => `<span class="hello__b${b.mine ? ' is-mine' : ''}" style="left:${b.x}%;top:${b.y}%;animation-delay:${0.25 + i * 0.22}s"><i></i>${esc(b.t)}</span>`).join('')}
        </button>
        <p class="hello__sub">먼저 구경만 해도 돼요</p>
        <div class="browse__list hello__list">${demoRoomList.map((r) => `<button class="browse__it" data-browse="${r.key}"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></button>`).join('')}</div>
      </div>
      <footer class="dock">
        <button class="btn" data-new>우리 방 만들기</button>
        <button class="link" data-code>초대 코드가 있어요</button>
      </footer>
    </section>`;
  root.querySelector('[data-how]').addEventListener('click', () => showTutorial(document.getElementById('phone') || document.body, { force: true }));
  root.querySelector('[data-hero]').addEventListener('click', () => enterBrowse(demoRoomList[0].key));
  root.querySelectorAll('[data-browse]').forEach((b) => b.addEventListener('click', () => enterBrowse(b.dataset.browse)));
  root.querySelector('[data-new]').addEventListener('click', () => go('#/new'));
  root.querySelector('[data-code]').addEventListener('click', () => {
    const v = (prompt('친구가 보낸 초대 링크나 코드를 붙여 넣어 주세요') || '').trim();
    if (!v) return;
    const m = v.match(/#\/i\/([A-Za-z0-9]+)/) || v.match(/^([A-Za-z0-9]{4,20})$/);
    if (!m) return toast('초대 링크나 코드를 다시 확인해 주세요');
    go(`#/i/${m[1]}`);
  });
  // 처음 온 사람에게는 이 화면 위에 사용법을 한 번 띄운다(건너뛰기 가능, 다시 보기는 '사용법')
  setTimeout(() => showTutorial(document.getElementById('phone') || document.body), 250);
}
