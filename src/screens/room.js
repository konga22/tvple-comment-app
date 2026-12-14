// 방 만들기와 방 설정(방장만 바꿈, 다른 멤버는 읽기 전용). 개인 설정은 me.js. 호스트(그날 1등)와 방장(방을 만든 사람)은 다른 역할이다.
import { get, serverMode, hasRoom, demoRoomList, enterBrowse, demoOn, demoAnnounce, demoReset, setRoomSetting, isRoomOwner, createRoom, nameOf, transferOwner, recoverOwner } from '../store.js';
import { esc, toast } from '../util.js';
import { av } from '../avatar.js';
import { openConfirm } from '../composer.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';

function fieldsHtml(lock, ownerControl, ro = false) {
  const dis = ro ? 'disabled' : '';
  return `
    <div class="form__group">
      <h2>오늘 1컷 올려야 댓글</h2>
      <div class="lockrow">
        <div>
          <b>${lock ? '켜짐' : '꺼짐'}</b>
          <span>첫 댓글 1개는 공짜, 2개째부터는 내 사진을 올려야 달 수 있어요.<br />귀찮아지면 꺼도 돼요.</span>
        </div>
        <button class="sw" role="switch" aria-checked="${lock}" data-lock aria-label="오늘 1컷 올려야 댓글" ${dis}></button>
      </div>
    </div>
    <div class="form__group">
      <h2>사진 주인 권한</h2>
      <div class="lockrow">
        <div>
          <b>${ownerControl ? '켜짐' : '꺼짐'}</b>
          <span>사진 주인이 자기 사진의 댓글을 지우거나 끌 수 있어요.<br />놀림이 지나칠 때 쓰는 안전장치예요.</span>
        </div>
        <button class="sw" role="switch" aria-checked="${ownerControl}" data-owner aria-label="사진 주인이 자기 사진 댓글을 지우고 끌 수 있게 하기" ${dis}></button>
      </div>
    </div>
    ${ro ? '<p class="small" style="margin:0">방 설정은 방장만 바꿀 수 있어요. 내 이름·알림은 내 설정에서 바꿔요.</p>' : ''}`;
}

export function newRoom(root) {
  const d = get();
  root.innerHTML = `
    <section class="screen">
      <div class="topbar"><button class="iconbtn" data-back aria-label="뒤로">${ICON.back}</button></div>
      <div class="scroll">
        <div class="form">
          <h1 class="h1">방 만들기</h1>
          ${
            serverMode && !hasRoom()
              ? `<div class="browse">
            <p class="small" style="margin:0">먼저 구경만 해도 돼요. 친구들이 쓰던 방이에요.</p>
            <div class="browse__list">${demoRoomList.map((r) => `<button class="browse__it" data-browse="${r.key}"><b>${esc(r.name)}</b><span>${esc(r.sub)}</span></button>`).join('')}</div>
          </div>`
              : ''
          }
          <div class="form__group">
            <h2>방 이름</h2>
            <input class="field" data-name maxlength="12" placeholder="우리 방" />
            <input class="field" data-my maxlength="8" placeholder="내 이름" value="${esc(d.me.name === '나' ? '' : d.me.name)}" />
          </div>
          <div class="mini" aria-hidden="true">
            <p class="mini__title" data-mini>우리 방</p>
            <div class="mini__row">
              <i class="mini__print"></i>
              <i class="mini__print mini__print--2"><b>여기 봐 ㅋㅋ</b></i>
              <i class="mini__print mini__print--3"></i>
            </div>
          </div>
          <p class="small mini__cap" style="margin:0">이 방이 이렇게 보여요. 매일 사진을 올리고 사진 위에 댓글을 꽂아요.</p>
          <details class="more">
            <summary>방장과 매일 밤 10시는요?</summary>
            <p class="small" style="margin:0">방을 만들면 내가 방장이에요. 방 규칙(댓글 잠금 등)은 만든 뒤 방 설정에서 바꿔요. 매일 밤 10시에 오늘의 표지가 정해지고, 표지 주인이 다음 날 호스트가 돼요.</p>
          </details>
        </div>
      </div>
      <footer class="dock"><button class="btn" data-create>방 만들기</button></footer>
    </section>`;
  const mini = root.querySelector('[data-mini]');
  root.querySelector('[data-name]').addEventListener('input', (e) => (mini.textContent = e.target.value.trim() || '우리 방')); // 보드 제목에 실시간 반영
  root.querySelector('[data-back]').addEventListener('click', () => (history.length > 1 ? history.back() : go('#/')));
  root.querySelectorAll('[data-browse]').forEach((b) => b.addEventListener('click', () => enterBrowse(b.dataset.browse)));
  root.querySelector('[data-create]').addEventListener('click', async () => {
    try {
      await createRoom({ name: root.querySelector('[data-name]').value, myName: root.querySelector('[data-my]').value });
    } catch (e) {
      return toast('방을 만들지 못했어요. 다시 해 볼까요?');
    }
    go('#/owner-code');
  });
}

// 방을 만든 직후 방장 복구 코드를 한 번 보여 준다(내 설정에서 다시 볼 수 있다).
export function ownerCode(root) {
  const d = get();
  root.innerHTML = `
    <section class="screen">
      <div class="scroll">
        <div class="form form--center">
          <h1 class="h1">방장 복구 코드</h1>
          <p class="small" style="margin:0">폰을 바꾸거나 브라우저를 지우면 방장 자격을 잃을 수 있어요. 그때 이 4자리 코드를 넣으면 방장을 되찾아요. 적어 두세요. 내 설정에서 다시 볼 수 있어요.</p>
          <div class="bigcode" aria-label="방장 복구 코드">${esc(d.room.recoveryCode)}</div>
        </div>
      </div>
      <footer class="dock"><button class="btn" data-ok>적어 뒀어요</button></footer>
    </section>`;
  root.querySelector('[data-ok]').addEventListener('click', () => go('#/wake'));
}

export function settings(root) {
  const draw = () => {
    const s = get();
    const ro = !isRoomOwner(s);
    const owner = s.room.ownerId === s.me.id ? '나' : nameOf(s.room.ownerId, s);
    const host = s.round.anyoneWake ? '아무나' : s.round.hostId === s.me.id ? '나' : nameOf(s.round.hostId, s);
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><button class="iconbtn" data-back aria-label="방으로 돌아가기">${ICON.back}</button><span class="small">${esc(s.room.name)}</span><span style="width:44px"></span></div>
        <div class="scroll">
          <div class="form">
            <h1 class="h1">방 설정</h1>
            <p class="small" style="margin:0">방장 <b>${esc(owner)}</b>: 방 설정은 방장만 바꿔요.<br />오늘 호스트 <b>${esc(host)}</b>: 매일 바뀌고, 방을 깨우는 알림만 보내요.</p>
            <div data-fields></div>
            <div class="form__group" data-members></div>
            <div class="form__group" data-recover></div>
            ${demoOn && !ro ? '<div class="form__group"><h2>시연용</h2><p class="small" style="margin:0">방장만 보여요. 이 방의 오늘 라운드만 바뀌어요.</p><button class="btn is-quiet" data-demo="announce">지금 표지 발표</button><button class="btn is-quiet" data-demo="reset">오늘 라운드 초기화</button></div>' : ''}
          </div>
        </div>
      </section>`;
    const holder = root.querySelector('[data-fields]');
    holder.innerHTML = fieldsHtml(s.room.lock, s.room.ownerControl !== false, ro);
    holder.querySelector('[data-lock]').addEventListener('click', async () => {
      await setRoomSetting('lock', !get().room.lock).catch(() => toast('바꾸지 못했어요'));
      draw();
    });
    holder.querySelector('[data-owner]').addEventListener('click', async () => {
      await setRoomSetting('ownerControl', get().room.ownerControl === false).catch(() => toast('바꾸지 못했어요'));
      draw();
    });
    // 멤버 목록: 방장은 다른 멤버에게 방장을 넘길 수 있다.
    const hostId = s.round.hostId;
    root.querySelector('[data-members]').innerHTML = `<h2>멤버</h2>${s.room.members
      .map((m) => {
        const tag = [m.id === s.room.ownerId ? '방장' : '', m.id === hostId && !s.round.anyoneWake ? '오늘 호스트' : ''].filter(Boolean).join(' · ');
        const canGive = !ro && m.id !== s.me.id;
        return `<div class="mrow">${av(m.id, m.name, 36, s)}<span class="mrow__name">${esc(m.id === s.me.id ? '나' : m.name)}${tag ? `<small>${tag}</small>` : ''}</span>${canGive ? `<button class="link" data-give="${m.id}">방장 넘기기</button>` : ''}</div>`;
      })
      .join('')}`;
    root.querySelectorAll('[data-give]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.give;
        openConfirm({
          host: root.querySelector('.screen'),
          message: `${nameOf(id, s)}에게 방장을 넘길까요? 넘기면 나는 방 설정을 바꿀 수 없어요.`,
          okText: '넘기기',
          onOk: async () => {
            await transferOwner(id).catch(() => toast('넘기지 못했어요'));
            toast(`${nameOf(id, get())}가 방장이에요`);
            draw();
          },
        });
      })
    );
    root.querySelectorAll('[data-demo]').forEach((b) =>
      b.addEventListener('click', () => {
        const announce = b.dataset.demo === 'announce';
        // 발표 중 잘못 눌러도 한 번 더 묻는다(초기화는 오늘 사진·댓글이 지워진다)
        openConfirm({
          host: root.querySelector('.screen'),
          message: announce ? '지금 표지를 발표할까요? 오늘 라운드가 바로 끝나요.' : '오늘 라운드를 처음으로 돌릴까요? 오늘 올라온 사진과 댓글이 모두 지워져요.',
          okText: announce ? '지금 발표' : '초기화',
          onOk: async () => {
            b.disabled = true;
            try {
              await (announce ? demoAnnounce() : demoReset());
              toast(announce ? '표지를 발표했어요' : '오늘 라운드를 처음으로 돌렸어요');
            } catch (e) {
              toast('시연 동작을 못 했어요');
            }
            b.disabled = false;
            draw();
          },
        });
      })
    );
    // 방장이 아닌 사람: 복구 코드로 방장 되찾기
    const rec = root.querySelector('[data-recover]');
    if (ro) {
      rec.innerHTML = `<h2>방장 복구 코드</h2>
        <p class="small" style="margin:0">방장이었는데 폰을 바꿨다면 4자리 코드를 넣어 방장을 되찾아요.</p>
        <div class="coderow"><input class="field" data-code inputmode="numeric" maxlength="4" placeholder="4자리 코드" aria-label="방장 복구 코드" /><button class="btn" style="width:auto;padding:0 var(--s5)" data-recover-go>되찾기</button></div>
        <p class="formerr" data-err role="status"></p>`;
      rec.querySelector('[data-recover-go]').addEventListener('click', async () => {
        const res = await recoverOwner(rec.querySelector('[data-code]').value).catch(() => ({ ok: false, left: '?' }));
        if (res.ok) {
          toast('방장을 되찾았어요');
          draw();
        } else
          rec.querySelector('[data-err]').textContent = res.wait
            ? `너무 많이 틀렸어요. ${res.wait}초 뒤에 다시 해 주세요`
            : `코드가 달라요. ${res.left}번 더 틀리면 잠시 막혀요`;
      });
    } else rec.remove();
    root.querySelector('[data-back]').addEventListener('click', () => go('#/'));
  };
  draw();
}
