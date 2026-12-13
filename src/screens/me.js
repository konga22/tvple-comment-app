// 내 설정: 나에게만 적용되는 것(이름, 알림). 방 전체 규칙은 방 설정(방장만)에 있다.
// 아래 시연 도구는 발표·시험용이라 실제 서비스에는 들어가지 않는다.
import { get, setNotify, serverMode, renameMe, setMyAvatar, renewRecoveryCode, isRoomOwner, demoOn, announceNow, startNextRound, makeHostSleep, addFakePost, resetAll } from '../store.js';
import { esc, toast, cropSquare, resetDevice } from '../util.js';
import { openConfirm } from '../composer.js';
import { av } from '../avatar.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';
import { showTutorial } from '../tutorial.js';

export function mySettings(root) {
  const draw = () => {
    const s = get();
    const notify = s.me.notify !== false;
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><button class="iconbtn" data-back aria-label="방으로 돌아가기">${ICON.back}</button><span class="small">내 설정</span><span style="width:44px"></span></div>
        <div class="scroll">
          <div class="form">
            <h1 class="h1">내 설정</h1>
            <p class="small" style="margin:0">나에게만 적용돼요. 다른 친구에게는 보이지 않아요.</p>
            <div class="form__group">
              <h2>내 이름</h2>
              <input class="field" data-name maxlength="8" value="${esc(s.me.name === '나' ? '' : s.me.name)}" placeholder="내 이름" />
              <button class="btn" data-save style="margin-top:var(--s2)">이름 저장</button>
            </div>
            <div class="form__group">
              <h2>프로필 사진</h2>
              <div class="profile">
                ${av(s.me.id, s.me.name, 72, s)}
                <div style="display:flex;flex-direction:column;gap:var(--s2);align-items:flex-start">
                  <button class="link" data-avatar>${s.me.avatar ? '사진 바꾸기' : '사진 올리기'}</button>
                  ${s.me.avatar ? '<button class="link" data-avatar-del>사진 지우기</button>' : ''}
                  <span class="small">없으면 이름 첫 글자가 보여요</span>
                </div>
              </div>
            </div>
            <div class="form__group">
              <h2>방 깨우기 알림 받기</h2>
              <div class="lockrow">
                <div>
                  <b>${notify ? '켜짐' : '꺼짐'}</b>
                  <span>호스트가 방을 깨우면 알려 줘요. 웹 시제품에서는 알림이 실제로 오지 않고, 카톡으로 받은 링크로 대신 열어요.</span>
                </div>
                <button class="sw" role="switch" aria-checked="${notify}" data-notify aria-label="방 깨우기 알림 받기"></button>
              </div>
              <button class="link" data-tour style="align-self:flex-start">사용법 다시 보기</button>
              <button class="link" data-launch style="align-self:flex-start">정식 앱에서는 이렇게 와요</button>
            </div>
            ${
              isRoomOwner(s)
                ? `<div class="form__group">
              <h2>방장 복구 코드</h2>
              <p class="small" style="margin:0">폰을 바꿔도 이 코드를 넣으면 방장을 되찾아요. 남에게 알려 주지 마세요.<br />보기를 누르면 새 코드로 바뀌어요. 옛 코드는 더는 안 돼요.</p>
              <div class="lockrow"><div><b data-codeshow>••••</b></div><button class="link" data-codebtn>보기</button></div>
            </div>`
                : ''
            }
            <div class="form__group">
              <h2>처음 화면으로 돌리기</h2>
              <p class="small" style="margin:0">이 기기에 저장된 방·내 정보·로그인을 지우고 첫 화면으로 가요. 서버에 있는 방과 사진은 지워지지 않아요. 방장이면 복구 코드를 적어 두세요.</p>
              <button class="btn is-quiet" data-reset-device style="margin-top:var(--s2)">처음 화면으로 돌리기</button>
            </div>
            ${
              demoOn || import.meta.env.DEV
                ? `            <div class="form__group">
              <h2>시연 도구</h2>
              <p class="small" style="margin:0">발표와 시험용입니다. 실제 서비스에는 들어가지 않아요.</p>
              <div class="list">
                <button data-t="announce">지금 바로 표지 발표하기<small>밤 10시를 기다리지 않고 지금 발표해요</small></button>
                <button data-t="photo">내 시험용 사진 올리기<small>카메라 없이 가짜 사진 한 장을 내 사진으로 올려요</small></button>
                <button data-t="next">다음 라운드 시작<small>발표가 끝난 뒤 다음 날 호스트로 넘어가요</small></button>
                <button data-t="sleep">호스트가 잠수한 날 보기<small>저녁 8시가 지나 방이 저절로 열린 모습이에요</small></button>
                <button data-t="invite">초대 링크 첫 화면 보기<small>새 친구가 링크를 열었을 때의 화면이에요</small></button>
                <button data-t="new">새 방 만들기</button>
                <button data-t="reset">처음 시험용 상태로 되돌리기</button>
              </div>
            </div>`
                : ''
            }
          </div>
        </div>
      </section>`;
    root.querySelector('[data-back]').addEventListener('click', () => go('#/'));
    root.querySelector('[data-reset-device]').addEventListener('click', () =>
      openConfirm({ host: root.querySelector('.screen'), message: '이 기기의 방·내 정보·로그인을 지우고 처음 화면으로 갈까요? 서버의 방과 사진은 그대로예요.', okText: '지우고 처음으로', onOk: resetDevice })
    );
    root.querySelector('[data-save]').addEventListener('click', async () => {
      await renameMe(root.querySelector('[data-name]').value);
      toast('이름을 바꿨어요');
      draw();
    });
    root.querySelector('[data-avatar]').addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = 'image/*';
      inp.onchange = async () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        try {
          await setMyAvatar(await cropSquare(f));
          toast('프로필 사진을 바꿨어요');
          draw();
        } catch (e) {
          toast(e.message || '사진을 올리지 못했어요');
        }
      };
      inp.click();
    });
    root.querySelector('[data-avatar-del]')?.addEventListener('click', async () => {
      await setMyAvatar('');
      draw();
    });
    root.querySelector('[data-codebtn]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget; // await 뒤에는 currentTarget이 비므로 먼저 잡는다
      const el = root.querySelector('[data-codeshow]');
      if (!el || btn.disabled) return;
      const hidden = el.textContent.includes('•');
      btn.disabled = true; // 두 번 눌러 코드가 두 번 바뀌는 것을 막는다
      try {
        const next = hidden ? await renewRecoveryCode() : '••••';
        if (!el.isConnected) return; // 그 사이 화면이 바뀌었으면 그리지 않는다
        el.textContent = next;
        btn.textContent = hidden ? '가리기' : '보기';
      } catch {
        toast('코드를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요');
      } finally {
        btn.disabled = false;
      }
    });
    root.querySelector('[data-tour]').addEventListener('click', () => showTutorial(document.getElementById('phone'), { force: true }));
    root.querySelector('[data-launch]').addEventListener('click', () => go('#/launch'));
    root.querySelector('[data-notify]').addEventListener('click', async () => {
      await setNotify(get().me.notify === false);
      draw();
    });
    const act = {
      announce: () => {
        announceNow();
        go('#/result');
      },
      photo: () => {
        addFakePost();
        toast('내 시험용 사진을 올렸어요');
        go('#/');
      },
      next: () => {
        if (get().round.status !== 'announced') return toast('먼저 표지를 발표해 주세요');
        startNextRound();
        go('#/');
      },
      sleep: () => {
        makeHostSleep();
        go('#/');
      },
      invite: () => go(`#/i/${get().room.code}`),
      new: () => go('#/new'),
      reset: () => {
        resetAll();
        go('#/');
        toast('처음 시험용 상태로 돌렸어요');
      },
    };
    root.querySelectorAll('[data-t]').forEach((b) =>
      b.addEventListener('click', () => {
        if (serverMode && b.dataset.t !== 'invite' && b.dataset.t !== 'new') return toast('서버 방에서는 시연 도구를 쓸 수 없어요');
        // 되돌릴 수 없는 둘은 한 번 더 묻는다
        if (b.dataset.t === 'announce' || b.dataset.t === 'reset') {
          return openConfirm({ host: root.querySelector('.screen'), message: b.dataset.t === 'announce' ? '지금 표지를 발표할까요?' : '처음 시험용 상태로 되돌릴까요? 지금 데이터가 사라져요.', okText: '확인', onOk: () => act[b.dataset.t]() });
        }
        act[b.dataset.t]();
      })
    );
  };
  draw();
}
