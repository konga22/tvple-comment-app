// 우리 방 홈. 엄지가 누를 곳은 하단 버튼 하나, 역할에 따라 글자만 바뀐다.
import { media } from '../media.js';
import { get, subscribe, onTick, roundPosts, commenterCount, nameOf, iPosted, wakeEligibility, countdownText } from '../store.js';
import { esc, iga } from '../util.js';
import { av } from '../avatar.js';
import { ICON } from '../icons.js';
import { pickPhoto } from '../composer.js';
import { go } from '../router.js';
import { showTutorial } from '../tutorial.js';

export function home(root) {
  const draw = () => {
    const d = get();
    const r = d.round;
    const posts = roundPosts(d);
    const host = r.anyoneWake ? '아무나' : nameOf(r.hostId, d);
    const elig = wakeEligibility(d);
    const open = r.status === 'open';
    const posted = iPosted(d);

    let promptHtml;
    if (r.status === 'idle') promptHtml = `<p class="home__prompt is-empty">아직 방이 잠들어 있어요</p>`;
    else promptHtml = `<p class="home__prompt">"${esc(r.prompt)}"</p>${r.topic ? `<p class="home__topic">오늘의 주제 · ${esc(r.topic)}</p>` : ''}`;

    let action;
    if (r.status === 'announced') action = `<button class="btn" data-act="result">표지 발표 보기</button>`;
    else if (elig === 'host') action = `<button class="btn" data-act="wake">방 깨우기</button>`;
    else if (elig === 'wait') action = `<button class="btn" disabled>${esc(host)}${iga(host)} 깨우길 기다려요</button>`;
    else if (!posted) {
      action =
        (d.room.lock ? `<div class="home__hint">오늘 첫 댓글은 공짜예요. 내 사진을 올리면 마음껏 달 수 있어요</div>` : '') +
        `<button class="btn" data-act="shoot">지금 1컷 찍기</button>`;
    } else {
      action = `<div class="home__hint">친구 사진을 눌러 댓글을 달아 보세요</div>`;
    }

    const tiles = posts
      .map((p) => {
        const n = commenterCount(p, d); // 기준과 같은 숫자: 댓글 단 사람 수(주인 본인 제외)
        const crown = r.winnerPostId === p.id ? ICON.crown : '';
        const mine = p.authorId === d.me.id;
        return `<button class="tile" data-id="${p.id}" aria-label="${esc(nameOf(p.authorId, d))}의 사진, 댓글 단 사람 ${n}명">
          ${media(p, { attrs: 'loading="lazy" decoding="async"', play: false })}${crown}
          <span class="tile__meta"><span>${av(p.authorId, nameOf(p.authorId, d), 20, d)}${mine ? '내 사진' : esc(nameOf(p.authorId, d))}</span><span>${n}명 참여</span></span>
        </button>`;
      })
      .join('');

    root.innerHTML = `
      <section class="screen home">
        <header class="home__head">
          <div class="home__row">
            <span class="home__title">${esc(d.room.name)} · 오늘 호스트 ${esc(host)}</span>
          </div>
          <div class="home__links"><button class="link" data-go="past">우리 방 앨범</button><button class="link" data-go="settings">방 설정</button><button class="link" data-go="me">내 설정</button><button class="link" data-go="pass">스튜디오 패스</button></div>
          ${promptHtml}
          <div class="home__count" data-count>${esc(countdownText(d))}</div>
        </header>
        <div class="scroll">
          ${posts.length ? `<div class="grid">${tiles}</div>` : `<div class="empty"><img class="empty__img" src="/illust/empty-board.webp" width="960" height="720" alt="" draggable="false" /><p style="margin:0">${open ? '아직 올라온 사진이 없어요. 첫 컷의 주인공이 되어 보세요.' : '방이 깨어나면 오늘 올라온 사진이 여기에 모여요.'}</p></div>`}
        </div>
        <footer class="dock">${action}</footer>
      </section>`;

    root.querySelectorAll('.tile').forEach((t) => t.addEventListener('click', () => go(`#/photo/${t.dataset.id}`)));
    root.querySelector('[data-go=settings]').addEventListener('click', () => go('#/settings'));
    root.querySelector('[data-go=me]').addEventListener('click', () => go('#/me'));
    root.querySelector('[data-go=past]').addEventListener('click', () => go('#/past'));
    root.querySelector('[data-go=pass]').addEventListener('click', () => go('#/pass'));
    const on = (sel, fn) => root.querySelector(sel)?.addEventListener('click', fn);
    on('[data-act=wake]', () => go('#/wake'));
    on('[data-act=result]', () => go('#/result'));
    on('[data-act=shoot]', () => pickPhoto());
  };

  draw();
  showTutorial(document.getElementById('phone')); // 처음 한 번만
  const off1 = subscribe(draw);
  const off2 = onTick(() => {
    const el = root.querySelector('[data-count]');
    if (el) el.textContent = countdownText(get());
  });
  return () => {
    off1();
    off2();
  };
}
