// '출시 모습' 한 장: 웹에서는 위젯·확실한 알림이 안 되어서(기획서 '웹 시제품 한계와 대체'), 정식 앱이 되면 이렇게 온다는 걸 이 방의 실제 데이터로 그려 보여 준다.
// 누르는 곳은 없다. 들어오는 길은 내 설정의 알림 줄 아래 작은 링크 하나.
import { media } from '../media.js';
import { get, nameOf, countdownText, commenterCount } from '../store.js';
import { esc, fmtClock } from '../util.js';
import { iga } from '../util.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';

export function launch(root) {
  const d = get();
  const now = Date.now();
  const host = d.round.hostId ? nameOf(d.round.hostId, d) : '호스트';
  const prompt = d.round.prompt || '뭐해? 지금 바로 찍어';
  const today = d.posts.filter((p) => p.roundId === d.round.id);
  const last = d.history.length ? d.history[d.history.length - 1] : null;
  const winner = (last && d.posts.find((p) => p.id === last.postId)) || today[today.length - 1] || d.posts[d.posts.length - 1] || null;
  const winName = winner ? (winner.authorId === d.me.id ? '나' : nameOf(winner.authorId, d)) : '지수';
  const comments = d.comments.filter((c) => today.some((p) => p.id === c.postId)).length;
  const photo = winner ? media(winner) : '';
  const clock = fmtClock(now).replace(/^(오전|오후) /, '');
  const notif = (when, title, body) => `
    <div class="lm__n">
      <img class="lm__ico" src="/icon.svg" alt="" />
      <div class="lm__tx"><div class="lm__top"><b>핀핀</b><span>${when}</span></div><div class="lm__t">${esc(title)}</div><div class="lm__b">${esc(body)}</div></div>
    </div>`;
  root.innerHTML = `
    <section class="screen">
      <div class="topbar"><button class="iconbtn" data-back aria-label="뒤로">${ICON.back}</button><span class="small">출시 모습</span><span style="width:44px"></span></div>
      <div class="scroll">
        <div class="launch">
          <h1 class="h1">정식 앱이 되면 이렇게 와요</h1>
          <p class="small" style="margin:0">웹에서는 알림과 위젯이 안 돼서, 이 방의 진짜 내용으로 미리 그려 봤어요.</p>

          <h2>잠금 화면 알림</h2>
          <div class="lm__wall">
            <div class="lm__clock">${clock}</div>
            ${notif('지금', `${host}${iga(host)} 방을 깨웠어요`, `"${prompt}"`)}
            ${notif('1분 전', '오늘의 표지가 나왔어요', `${winName}의 사진 · 댓글 단 사람 ${winner ? commenterCount(winner, d) : 3}명`)}
          </div>

          <h2>홈 화면 위젯</h2>
          <div class="lm__wall lm__wall--wg">
            <div class="wg__row">
              <div class="wg wg--s">${photo}<span class="wg__crown">${ICON.crown}</span><span class="wg__cap">${esc(winName)}의 사진</span></div>
              <div class="wg wg--s wg--stat"><span>오늘의 ${esc(d.room.name)}</span><b>${today.length}장</b><span>댓글 ${comments}개</span></div>
            </div>
            <div class="wg wg--m">
              <div class="wg__thumb">${photo}</div>
              <div class="wg__info"><b>${esc(d.room.name)}</b><span>오늘 사진 ${today.length}장 · 댓글 ${comments}개</span><span class="wg__t">${esc(countdownText(d, now))}</span></div>
            </div>
          </div>
          <p class="small" style="margin:0">알림이나 위젯을 누르면 바로 오늘 사진방이 열려요. 아이폰·안드로이드 앱에서 되고, 이 웹 시제품에서는 그림으로만 보여 드려요.</p>
        </div>
      </div>
    </section>`;
  root.querySelector('[data-back]').addEventListener('click', () => history.length > 1 ? history.back() : go('#/me'));
}
