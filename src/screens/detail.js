// 사진 상세: 사진 74%, 말풍선 최대 15개, 눌러서 달기, 길게 눌러 원본, 옆으로 밀어 다음 친구 사진.
import { media, isVideo } from '../media.js';
import { get, setPullRate, setPostFlag, deleteComment, subscribe, nameOf, commentGate, ownerControlOn } from '../store.js';
import { esc, toast, fmtClock } from '../util.js';
import { ICON } from '../icons.js';
import { drawComments, hitComment, LEVELS, visibleComments } from '../comments.js';
import { openComposer, openLockSheet, openConfirm, closeSheets, pickPhoto } from '../composer.js';
import { openCardView } from '../card.js';
import { go, replace } from '../router.js';

let level = 'all'; // 'all' | 'five' | 'hidden'  (화면을 오가도 유지)
let navDir = '';
export const setNavDir = (d) => (navDir = d);

export function detail(root, { id }) {
  const first = get().posts.find((p) => p.id === id);
  if (!first) {
    go('#/');
    return;
  }
  const roundId = first.roundId;
  let composer = null;
  let intro = true;
  let holdHide = false;
  const posts = () => get().posts.filter((p) => p.roundId === roundId).sort((a, b) => a.ts - b.ts);
  const cur = () => get().posts.find((p) => p.id === id);

  const sec = document.createElement('section');
  sec.className = 'screen detail';
  sec.style.setProperty('--reserve', '176px');
  root.appendChild(sec);

  const build = () => {
    const d = get();
    const p = cur();
    if (!p) return;
    const list = posts();
    const idx = list.findIndex((x) => x.id === id);
    const owner = p.authorId === d.me.id;
    const canSave = owner || p.saveOpen;
    sec.innerHTML = `
      <div class="ambient" aria-hidden="true">${media(p, { attrs: 'draggable="false"', play: false })}</div>
      <div class="detail__top">
        <button class="iconbtn" data-back aria-label="방으로 돌아가기">${ICON.back}</button>
        <div class="who">${owner ? '내 사진' : `${esc(nameOf(p.authorId, d))}의 사진`} · ${idx + 1}/${list.length}</div>
        <button class="iconbtn" data-eye aria-label="댓글 숨기기, 길게 누르면 보기 단계 바꾸기">${level === 'hidden' ? ICON.eyeOff : ICON.eye}</button>
        <button class="savebtn ${canSave ? '' : 'is-off'}" data-save>저장</button>
      </div>
      <div class="photo detail__photo ${navDir ? `from-${navDir}` : ''}" data-photo>
        ${media(p, { attrs: 'draggable="false"', alt: `${nameOf(p.authorId, d)}의 ${isVideo(p) ? '영상' : '사진'}` })}
        <div class="layer"></div>
      </div>
      <div class="detail__bottom"></div>`;
    navDir = '';
    sec.querySelector('[data-back]').addEventListener('click', () => go('#/'));
    sec.querySelector('[data-save]').addEventListener('click', () => {
      const q = cur();
      if (!(q.authorId === get().me.id || q.saveOpen)) return toast('주인이 허락하면 저장돼요');
      openCardView(document.getElementById('phone'), cur());
    });
    bindEye();
    bindPhoto();
    paintBottom();
    paintComments();
  };

  const paintBottom = () => {
    const d = get();
    const p = cur();
    const bottom = sec.querySelector('.detail__bottom');
    if (!p || !bottom) return;
    const owner = p.authorId === d.me.id;
    const live = p.roundId === d.round.id;
    const control = owner && live && ownerControlOn(d); // 방장이 켜 둔 방에서만 주인이 지우기·끄기를 쓴다
    sec.querySelector('[data-save]')?.classList.toggle('is-off', !(owner || p.saveOpen));
    const gate = commentGate(d, p);
    let hint = '사진을 눌러 댓글 달기 · 길게 누르면 원본만 보여요';
    if (gate.taste) hint = '사진을 눌러 댓글 달기 · 오늘 첫 댓글은 공짜예요';
    if (gate.why === 'lock') hint = '내 컷 올리면 오늘 마음껏 댓글 달 수 있어요';
    if (gate.why === 'closed') hint = '마감된 사진이에요. 댓글은 그대로 남아요';
    if (gate.why === 'off') hint = '이 사진은 댓글을 받지 않아요';
    bottom.innerHTML = `
      <div class="detail__row">
        <span class="small">${esc(nameOf(p.authorId, d))} · ${fmtClock(p.ts)}</span>
      </div>
      ${
        owner
          ? `<div class="toggles">
              <label>저장 허락 <button class="sw" role="switch" aria-checked="${p.saveOpen}" data-sw="saveOpen" aria-label="친구들도 이미지 저장 허락"></button></label>
              ${control ? `<label>댓글 받기 <button class="sw" role="switch" aria-checked="${p.commentsOn}" data-sw="commentsOn" aria-label="댓글 받기"></button></label>` : ''}
            </div>
            <div class="small">${control ? '댓글을 길게 누르면 내 사진에서 지울 수 있어요' : hint}</div>`
          : `<div class="small">${hint}</div>`
      }`;
    bottom.querySelectorAll('[data-sw]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = b.dataset.sw;
        setPostFlag(id, key, !cur()[key]).then(() => {
        const q = cur();
        if (key === 'saveOpen') toast(q.saveOpen ? '친구들도 이 사진을 이미지로 저장할 수 있어요' : '이제 나만 이미지로 저장할 수 있어요');
        else toast(q.commentsOn ? '댓글을 다시 받아요' : '댓글 받기를 껐어요');
        }).catch(() => toast('바꾸지 못했어요'));
      })
    );
  };

  // 이미 보여 준 댓글 id. 새로 들어온 다른 친구 댓글만 '새 핀'으로 반짝인다.
  const shown = new Set();
  let firstPaint = true;
  const paintComments = (popId = null) => {
    const layer = sec.querySelector('.layer');
    if (!layer) return;
    const meId = get().me.id;
    const now = visibleComments(id, 'all').filter((c) => !String(c.id).startsWith('tmp_'));
    const fresh = firstPaint ? [] : now.filter((c) => !shown.has(c.id) && c.authorId !== meId).map((c) => c.id);
    now.forEach((c) => shown.add(c.id));
    firstPaint = false;
    drawComments(layer, id, { level: holdHide ? 'hidden' : level, intro, popId, fresh });
    intro = false;
  };

  // ----- 눈 버튼: 탭은 숨기기·보이기, 길게 누르면 전체 → 5개 → 숨기기 -----
  const bindEye = () => {
    const eye = sec.querySelector('[data-eye]');
    let t = null;
    let long = false;
    eye.addEventListener('pointerdown', () => {
      long = false;
      t = setTimeout(() => {
        long = true;
        level = level === 'all' ? 'five' : level === 'five' ? 'hidden' : 'all';
        eye.innerHTML = level === 'hidden' ? ICON.eyeOff : ICON.eye;
        toast(`댓글 보기: ${LEVELS[level]}`);
        paintComments();
      }, 450);
    });
    const end = () => clearTimeout(t);
    eye.addEventListener('pointerleave', end);
    eye.addEventListener('pointercancel', end);
    eye.addEventListener('pointerup', () => {
      end();
      if (long) return;
      level = level === 'hidden' ? 'all' : 'hidden';
      eye.innerHTML = level === 'hidden' ? ICON.eyeOff : ICON.eye;
      paintComments();
    });
  };

  // ----- 사진: 탭(달기) / 길게(원본만, 또는 내 사진이면 댓글 지우기) / 옆으로 밀기 -----
  const bindPhoto = () => {
    const photo = sec.querySelector('[data-photo]');
    const layer = photo.querySelector('.layer');
    let s = null;
    photo.addEventListener('contextmenu', (e) => e.preventDefault());
    photo.addEventListener('pointerdown', (e) => {
      s = { x: e.clientX, y: e.clientY, moved: false, long: false, timer: null };
      s.timer = setTimeout(() => {
        if (!s || s.moved) return;
        s.long = true;
        const p = cur();
        const g = get();
        const hit = p && p.authorId === g.me.id && p.roundId === g.round.id && ownerControlOn(g) ? hitComment(layer, s.x, s.y) : null;
        if (hit) {
          openConfirm({
            host: sec,
            message: '이 댓글을 내 사진에서 지울까요?',
            okText: '내 사진에서 지우기',
            onOk: () => {
              deleteComment(hit).then(() => toast('지웠어요')).catch(() => toast('지우지 못했어요'));
            },
          });
        } else {
          holdHide = true;
          paintComments();
        }
      }, 420);
    });
    photo.addEventListener('pointermove', (e) => {
      if (!s) return;
      if (Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) {
        s.moved = true;
        clearTimeout(s.timer);
      }
    });
    const finish = (e, cancelled) => {
      if (!s) return;
      clearTimeout(s.timer);
      const st = s;
      s = null;
      if (holdHide) {
        holdHide = false;
        paintComments();
      }
      if (cancelled || st.long) return;
      const dx = e.clientX - st.x;
      const dy = e.clientY - st.y;
      if (st.moved) {
        if (!composer && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.2) swipe(dx < 0 ? 1 : -1); // 댓글 쓰는 중에는 옆으로 밀어도 사진이 안 넘어간다
        return;
      }
      const r = photo.getBoundingClientRect();
      onTap(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)), photo);
    };
    photo.addEventListener('pointerup', (e) => finish(e, false));
    photo.addEventListener('pointercancel', (e) => finish(e, true));
  };

  const swipe = (delta) => {
    const list = posts();
    const i = list.findIndex((x) => x.id === id) + delta;
    if (i < 0 || i >= list.length) return toast(delta > 0 ? '마지막 사진이에요' : '첫 사진이에요');
    navDir = delta > 0 ? 'next' : 'prev';
    replace(`#/photo/${list[i].id}`);
  };

  const onTap = (x, y, photo) => {
    const d = get();
    const p = cur();
    const gate = commentGate(d, p);
    if (gate.why === 'closed') return toast('마감된 사진이에요. 댓글은 그대로 남아요');
    if (gate.why === 'off') return toast('이 사진은 댓글을 받지 않아요');
    if (gate.why === 'lock') {
      return openLockSheet({ host: sec, message: '방금 1개 달았어요! 내 컷 올리면 오늘 마음껏 달 수 있어요', onUpload: () => pickPhoto(() => go('#/')) });
    }
    if (composer) {
      composer.move(x, y);
      return;
    }
    composer = openComposer({
      host: sec,
      photo,
      postId: id,
      x,
      y,
      onClose: () => (composer = null),
      onReopen: (c) => (composer = c),
      onPosted: (c) => {
        composer = null;
        if (level === 'hidden') level = 'all';
        paintComments(c.id);
        paintBottom();
      },
    });
  };

  build();
  const off = subscribe(() => {
    if (!cur()) return go('#/');
    // 내 사진이 올라가 잠금이 풀렸거나 댓글이 바뀌었을 때: 입력 중이 아니면 아래쪽과 댓글만 다시 그린다
    paintBottom();
    if (!composer) paintComments();
  });
  const onResize = () => paintComments();
  window.addEventListener('resize', onResize);
  setPullRate(1500);
  return () => {
    setPullRate(2000);
    off();
    window.removeEventListener('resize', onResize);
    closeSheets(sec);
  };
}
