// 우리 방 패스(수익 모델, 2026-12-16 지휘 세션): 방당 월 2,900원, 한 명이 내면 방 전원이 쓴다.
// 혜택 셋을 글이 아니라 실제 화면으로 보여 준다: ① 30일 지난 표지 보관 ② 방 꾸미기(보드 색) ③ 월말 어워즈 카드.
// 시제품: 결제는 붙이지 않는다. 켜고 끄는 값은 이 기기에만 저장한다(방 이름별).
import { get, nameOf, commentsOf } from '../store.js';
import { esc, toast } from '../util.js';
import { av } from '../avatar.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';

const PRICE = 2900;
const KEY = 'pinpin.pass.v1';
export const THEMES = [
  ['', '기본 보드', '#15161a'],
  ['cork', '코르크', '#3a2b1f'],
  ['sea', '밤바다', '#13212e'],
  ['plum', '자두', '#2a1826'],
];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const roomKey = (d = get()) => d.room.id || d.room.name;
export const passOf = (d = get()) => read()[roomKey(d)] || null;
// 방 꾸미기: 패스가 켜진 방만 보드 색을 바꾼다. main.js가 화면을 그릴 때마다 부른다
export function applyTheme(d = get()) {
  const p = passOf(d);
  document.documentElement.dataset.theme = (p && p.theme) || '';
}

// 이번 달 어워즈: 표지왕(표지가 가장 많이 된 사람), 댓글왕(댓글을 가장 많이 단 사람), 가장 시끄러운 사진(댓글이 가장 많은 사진)
export function awards(d = get()) {
  const cnt = (arr) => arr.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map());
  const top = (m) => [...m].sort((a, b) => b[1] - a[1])[0] || null;
  const covers = top(cnt(d.history.map((h) => d.posts.find((p) => p.id === h.postId)?.authorId).filter(Boolean)));
  const talker = top(cnt(d.comments.map((c) => c.authorId)));
  const loud = d.posts.map((p) => [p, commentsOf(p.id, d).length]).sort((a, b) => b[1] - a[1])[0] || null;
  return { covers, talker, loud };
}
const who = (id, d) => (id === d.me.id ? '나' : nameOf(id, d));

export function awardsCard(d = get()) {
  const a = awards(d), m = new Date().getMonth() + 1;
  return `<div class="awcard">
    <div class="awcard__top"><b>${esc(d.room.name)}</b><span>${m}월 어워즈</span></div>
    ${a.loud ? `<div class="awcard__photo"><img src="${a.loud[0].img}" alt="" /><span>가장 시끄러웠던 사진 · 댓글 ${a.loud[1]}개</span></div>` : ''}
    <div class="awcard__rows">
      ${a.covers ? `<div>${av(a.covers[0], who(a.covers[0], d), 30, d)}<span>표지왕</span><b>${esc(who(a.covers[0], d))}</b><em>표지 ${a.covers[1]}번</em></div>` : ''}
      ${a.talker ? `<div>${av(a.talker[0], who(a.talker[0], d), 30, d)}<span>댓글왕</span><b>${esc(who(a.talker[0], d))}</b><em>댓글 ${a.talker[1]}개</em></div>` : ''}
    </div>
  </div>`;
}

export function pass(root) {
  let preview = (passOf() || {}).theme || 'cork';
  const draw = () => {
    const d = get(), p = passOf(d), on = !!p;
    const mem = d.room.members.filter((m) => m.joined !== false);
    const n = Math.max(1, mem.length), each = Math.ceil(PRICE / n / 10) * 10;
    const covers = [...d.history].reverse().map((h) => d.posts.find((x) => x.id === h.postId)).filter(Boolean).slice(0, 4);
    const payer = on ? who(p.by, d) : null;
    if (!on) document.documentElement.dataset.theme = preview;   // 패스 전에는 고른 색을 이 화면에서만 미리 보여 준다
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><button class="iconbtn" data-back aria-label="뒤로">${ICON.back}</button><span class="small">${esc(d.room.name)}</span><span style="width:44px"></span></div>
        <div class="scroll">
          <div class="pass">
            <h1 class="h1">우리 방 패스</h1>
            <div class="pass__split" aria-label="한 명이 내면 방 전원이 써요">
              <div class="pass__avs">${mem.slice(0, 6).map((m) => `<span>${av(m.id, who(m.id, d), 40, d)}<em>${on ? (m.id === p.by ? '냄' : '0원') : `${each.toLocaleString('ko-KR')}원`}</em></span>`).join('')}</div>
              <p>${on ? `<b>${esc(payer)}</b>가 켰어요. 방 ${n}명 모두 써요.` : `월 <b>${PRICE.toLocaleString('ko-KR')}원</b>, 한 명이 내면 방 ${n}명 모두 써요.<br />나눠 내면 한 사람 ${each.toLocaleString('ko-KR')}원꼴이에요.`}</p>
            </div>

            <div class="pass__perk">
              <h2>지난 표지를 계속 보관</h2>
              <p class="small">무료 방은 최근 30일 표지만 앨범에 남아요. 패스 방은 처음부터 전부 남아요.</p>
              <div class="pass__strip">${covers.map((c) => `<span><img src="${c.img}" alt="" /></span>`).join('')}<span class="pass__lock ${on ? 'is-open' : ''}">${on ? '30일 지난<br />표지도 보관 중' : '30일 지난<br />표지'}</span></div>
            </div>

            <div class="pass__perk">
              <h2>방 꾸미기</h2>
              <p class="small">우리 방 보드 색을 바꿔요. 방 사람 모두에게 같이 보여요.</p>
              <div class="pass__themes">${THEMES.map(([k, t, c]) => `<button data-th="${k}" class="${(on ? (p.theme || '') : preview) === k ? 'on' : ''}" style="--c:${c}"><i></i><span>${t}</span></button>`).join('')}</div>
            </div>

            <div class="pass__perk">
              <h2>월말 어워즈 카드</h2>
              <p class="small">한 달 동안 우리 방 사진과 댓글로 자동으로 만들어요. 캡처해서 단톡방에 올리기 좋게.</p>
              ${awardsCard(d)}
            </div>
            <p class="small" style="margin:0">시제품이라 결제는 되지 않고, 켜고 끄는 건 이 폰에만 남아요.</p>
          </div>
        </div>
        <footer class="dock">${on ? '<button class="btn is-quiet" data-off>패스 끄기</button>' : `<button class="btn" data-on>패스 켜기 · 월 ${PRICE.toLocaleString('ko-KR')}원</button>`}</footer>
      </section>`;
    root.querySelector('[data-back]').addEventListener('click', () => history.length > 1 ? history.back() : go('#/'));
    root.querySelectorAll('[data-th]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.th;
      if (on) { const s = read(); s[roomKey(d)].theme = k; write(s); applyTheme(d); toast(k ? '보드 색을 바꿨어요' : '기본 보드로 돌렸어요'); }
      else { preview = k; document.documentElement.dataset.theme = k; toast('미리 보기예요. 패스를 켜면 방에 남아요'); }
      draw();
    }));
    root.querySelector('[data-on]')?.addEventListener('click', () => {
      const s = read(); s[roomKey(d)] = { by: d.me.id, at: Date.now(), theme: preview }; write(s); applyTheme(d);
      toast('패스를 켰어요(시제품: 결제 없음)'); draw();
    });
    root.querySelector('[data-off]')?.addEventListener('click', () => {
      const s = read(); delete s[roomKey(d)]; write(s); applyTheme(d); toast('패스를 껐어요'); draw();
    });
  };
  draw();
  return () => applyTheme();   // 미리 보기만 하고 나가면 원래 보드 색으로
}
