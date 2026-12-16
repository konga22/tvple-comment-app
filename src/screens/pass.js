// 스튜디오 패스(수익 모델, 2026-12-17 다시 정함): 방당 월 1,900원, 한 명이 내면 방 전원이 쓴다.
// 사용자 평 "보드 색·어워즈 카드는 하찮다, 돈 쓴 맛이 있어야 한다"로 Gemini와 다시 회의(티비플 031·032)해 바꿨고,
// 이어서 "사진 슬라이드 영상을 누가 봐, 영상을 올릴 수 있어야 릴스가 된다"로 영상 글을 넣고 표지 모음 영상은 무료로 뺐다.
// 패스: ① 올린 영상 위로 친구 댓글이 탁·탁·탁 꽂히는 댓글 릴스 ② 얼굴 톡 가리기 ③ 표지 한 번에 저장 ④ 핀핀 표시 끄기 ⑤ 30일 지난 표지 보관.
// 사진·영상 올리기·댓글·표지·기본 이미지 저장·표지 모음 영상은 무료. 시제품이라 결제는 붙이지 않고, 켜고 끄는 값은 이 기기에만 저장한다(방별).
import { get, nameOf } from '../store.js';
import { esc, toast, iga } from '../util.js';
import { av } from '../avatar.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';
import { visibleComments } from '../comments.js';
import { media, isVideo } from '../media.js';

export const PRICE = 1900;
const KEY = 'pinpin.studio.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const roomKey = (d = get()) => d.room.id || d.room.name;
export const passOf = (d = get()) => read()[roomKey(d)] || null;
export function setPass(on, d = get()) {
  const s = read();
  if (on) s[roomKey(d)] = { by: d.me.id, at: Date.now() };
  else delete s[roomKey(d)];
  write(s);
}
// 예전 '우리 방 패스'의 보드 색은 뺐다. 남아 있던 색이 보이지 않게 지운다(main.js가 부른다)
export function applyTheme() { delete document.documentElement.dataset.theme; }

const who = (id, d) => (id === d.me.id ? '나' : nameOf(id, d));
const share = (d) => { const n = Math.max(1, d.room.members.filter((m) => m.joined !== false).length); return { n, each: Math.ceil(PRICE / n / 10) * 10 }; };
const won = (n) => n.toLocaleString('ko-KR');
// 미리 보기에 쓸 글: 영상 글이 있으면 영상, 없으면 댓글이 가장 많은 사진
function bestPost(d) {
  const by = (arr) => arr.map((p) => [p, visibleComments(p.id, 'all').length]).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return by(d.posts.filter(isVideo)) || by(d.posts);
}

// 패스가 꺼진 방에서 PRO 버튼을 누르면 아래에서 올라오는 안내. 켜면 onOn을 부른다
export function askPass(host, onOn) {
  const d = get(), { n, each } = share(d);
  const s = document.createElement('div');
  s.className = 'passask';
  s.innerHTML = `<div class="passask__sheet" role="dialog" aria-label="스튜디오 패스">
      <b class="passask__t">스튜디오 패스로 열려요</b>
      <ul><li>올린 영상 위로 댓글이 꽂히는 <b>댓글 릴스</b></li><li>얼굴을 톡 눌러 <b>흐리게 가리기</b></li><li>표지 이미지 <b>한 번에 저장</b></li><li>이미지 아래 <b>핀핀 표시 끄기</b></li></ul>
      <p>월 ${won(PRICE)}원, 한 명이 내면 방 ${n}명 모두 써요 · 한 사람 ${won(each)}원꼴</p>
      <button class="btn" data-yes>스튜디오 패스 켜기(체험)</button>
      <div class="passask__row"><button class="link" data-more>자세히 보기</button><button class="link" data-no>닫기</button></div>
    </div>`;
  host.appendChild(s);
  requestAnimationFrame(() => s.classList.add('is-in'));
  const shut = () => { s.classList.remove('is-in'); setTimeout(() => s.remove(), 200); };
  s.addEventListener('click', (e) => { if (e.target === s) shut(); });
  s.querySelector('[data-no]').addEventListener('click', shut);
  s.querySelector('[data-more]').addEventListener('click', () => { shut(); go('#/pass'); });
  s.querySelector('[data-yes]').addEventListener('click', () => { setPass(true); shut(); toast('스튜디오 패스를 켰어요(시제품: 결제 없음)'); onOn?.(); });
}

export function pass(root) {
  const draw = () => {
    const d = get(), p = passOf(d), on = !!p, { n, each } = share(d);
    const mem = d.room.members.filter((m) => m.joined !== false);
    const bp = bestPost(d), cms = bp ? visibleComments(bp.id, 'all').slice(0, 6) : [];
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><button class="iconbtn" data-back aria-label="뒤로">${ICON.back}</button><span class="small">${esc(d.room.name)}</span><span style="width:44px"></span></div>
        <div class="scroll">
          <div class="pass">
            <h1 class="h1">스튜디오 패스</h1>
            <p class="pass__lead">편집 앱 켜서 30분 걸리던 걸 버튼 한 번에.</p>
            <div class="pass__split" aria-label="한 명이 내면 방 전원이 써요">
              <div class="pass__avs">${mem.slice(0, 6).map((m) => `<span>${av(m.id, who(m.id, d), 40, d)}<em>${on ? (m.id === p.by ? '냄' : '0원') : `${won(each)}원`}</em></span>`).join('')}</div>
              <p>${on ? `${p.by === d.me.id ? '<b>내가</b>' : `<b>${esc(who(p.by, d))}</b>${iga(who(p.by, d))}`} 켰어요. 방 ${n}명 모두 써요.` : `월 <b>${won(PRICE)}원</b>, 한 명이 내면 방 ${n}명 모두 써요. 한 사람 ${won(each)}원꼴.`}</p>
            </div>

            <div class="pass__perk">
              <div class="pass__demo reel" aria-hidden="true">${bp ? `${media(bp)}${cms.map((c, i) => `<span style="left:${(c.x * 100).toFixed(0)}%;top:${(c.y * 100).toFixed(0)}%;animation-delay:${(0.5 + i * 0.45).toFixed(2)}s">${esc(c.text)}</span>`).join('')}<i class="pass__rec">● 릴스</i>` : ''}</div>
              <div><h2>올린 영상에 댓글이 꽂히는 릴스</h2><p class="small">15초 영상을 올리면 친구 댓글이 영상 위에 탁·탁·탁 꽂히는 릴스로 바로 저장돼요. 원래 소리도 그대로. 편집 앱을 켤 필요가 없어요.</p></div>
            </div>

            <div class="pass__perk">
              <div class="pass__demo face" aria-hidden="true">${bp ? `${media(bp)}<b style="left:38%;top:30%"></b><b style="left:64%;top:46%"></b><u></u>` : ''}</div>
              <div><h2>얼굴 톡 가리기</h2><p class="small">스토리에 올리기 전에 친구·행인 얼굴을 손가락으로 톡. 그 자리가 동그랗게 흐려져요. 모자이크 앱을 따로 켤 필요가 없어요.</p></div>
            </div>

            <div class="pass__mini">
              <div><b>표지 한 번에 저장</b><span>앨범 표지 이미지 전부를 파일 하나로</span></div>
              <div><b>핀핀 표시 끄기</b><span>이미지 아래 앱 이름·주소·QR 없이</span></div>
              <div><b>30일 지난 표지 보관</b><span>무료 방은 최근 30일만 남아요</span></div>
            </div>
            <p class="small" style="margin:0">사진·영상 올리기, 댓글, 오늘의 표지, 이미지 저장, 표지 모음 영상은 계속 무료예요. 시제품이라 결제는 되지 않고, 켜고 끄는 건 이 폰에만 남아요.</p>
          </div>
        </div>
        <footer class="dock">${on ? '<button class="btn is-quiet" data-off>스튜디오 패스 끄기</button>' : `<button class="btn" data-on>스튜디오 패스 켜기 · 월 ${won(PRICE)}원</button>`}</footer>
      </section>`;
    root.querySelector('[data-back]').addEventListener('click', () => (history.length > 1 ? history.back() : go('#/')));
    root.querySelector('[data-on]')?.addEventListener('click', () => { setPass(true, d); toast('스튜디오 패스를 켰어요(시제품: 결제 없음)'); draw(); });
    root.querySelector('[data-off]')?.addEventListener('click', () => { setPass(false, d); toast('스튜디오 패스를 껐어요'); draw(); });
  };
  draw();
}
