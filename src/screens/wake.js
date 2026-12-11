// 호스트 방 깨우기: 한 줄 + (고르지 않아도 되는) 1등 주제 + 링크 보내기. 보내고 나면 QR과 링크 복사.
import qrcode from 'qrcode-generator';
import { get, doWake, inviteLink, shortLink, wakeEligibility } from '../store.js';
import { esc, toast, copyText } from '../util.js';
import { ICON } from '../icons.js';
import { go } from '../router.js';

const TOPICS = ['제일 어지러운 책상', '가장 처량한 야식'];

export function wakeScreen(root) {
  const d0 = get();
  const elig = wakeEligibility(d0);
  if (elig !== 'host') {
    go('#/');
    return;
  }
  let topic = '';
  let custom = false;

  const askScreen = () => {
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><button class="iconbtn" data-back aria-label="뒤로">${ICON.back}</button></div>
        <div class="scroll">
          <div class="wake">
            <div>
              <h1 class="h1">오늘 방 깨우기</h1>
              <p class="small" style="margin:var(--s1) 0 0">친구들에게 던질 한 줄이에요. 호스트만 보낼 수 있는 알림이에요</p>
            </div>
            <div>
              <input class="wake__input" data-prompt maxlength="20" placeholder="뭐해? 지금 책상 찍어" aria-label="소환 멘트" />
              <div class="wake__count small" data-count>0/20</div>
            </div>
            <div class="form__group">
              <span class="small">오늘의 1등 주제 (안 골라도 돼요)</span>
              <div class="chips">
                ${TOPICS.map((t) => `<button class="chip" data-topic="${t}" aria-pressed="false">${t}</button>`).join('')}
                <button class="chip" data-custom aria-pressed="false">직접 입력</button>
              </div>
              <input class="field" data-topic-input maxlength="14" placeholder="주제를 적어 주세요" hidden />
            </div>
          </div>
        </div>
        <footer class="dock"><button class="btn" data-send>방 깨우고 카톡 링크 보내기</button></footer>
      </section>`;
    const input = root.querySelector('[data-prompt]');
    const tInput = root.querySelector('[data-topic-input]');
    input.addEventListener('input', () => (root.querySelector('[data-count]').textContent = `${input.value.length}/20`));
    const sync = () => {
      root.querySelectorAll('[data-topic]').forEach((b) => b.setAttribute('aria-pressed', String(!custom && topic === b.dataset.topic)));
      root.querySelector('[data-custom]').setAttribute('aria-pressed', String(custom));
      tInput.hidden = !custom;
    };
    root.querySelectorAll('[data-topic]').forEach((b) =>
      b.addEventListener('click', () => {
        custom = false;
        topic = topic === b.dataset.topic ? '' : b.dataset.topic;
        sync();
      })
    );
    root.querySelector('[data-custom]').addEventListener('click', () => {
      custom = !custom;
      topic = '';
      sync();
      if (custom) tInput.focus();
    });
    root.querySelector('[data-back]').addEventListener('click', () => go('#/'));
    root.querySelector('[data-send]').addEventListener('click', async () => {
      const prompt = input.value;
      const t = custom ? tInput.value.trim() : topic;
      try {
        await doWake({ prompt, topic: t });
      } catch (e) {
        return toast(e.message === 'already open' ? '이미 방이 열려 있어요' : '방을 깨우지 못했어요');
      }
      await sendLink(get());
      sentScreen();
    });
    input.focus({ preventScroll: true });
  };

  const sendLink = async (d) => {
    const url = inviteLink(d);
    const text = `${d.me.name}: "${d.round.prompt}"`;
    try {
      if (navigator.share) {
        await navigator.share({ title: '티비플', text, url });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return; // 공유 창을 닫았다. 아래 화면에서 다시 복사할 수 있다
    }
    if (await copyText(`${text}\n${url}`)) toast('카톡에 붙여 넣을 링크를 복사했어요');
  };

  const sentScreen = () => {
    const d = get();
    root.innerHTML = `
      <section class="screen">
        <div class="topbar"><span></span></div>
        <div class="scroll">
          <div class="wake">
            <div>
              <h1 class="h1">방을 깨웠어요</h1>
              <p class="small" style="margin:var(--s1) 0 0">"${esc(d.round.prompt)}"</p>
            </div>
            <div>
              <div class="qr" aria-label="방 입장 QR"><canvas data-qr width="220" height="220"></canvas></div>
              <p class="small linkline" style="margin:var(--s3) 0 0">${esc(shortLink(d))}</p>
            </div>
            <button class="link" data-copy style="align-self:center">카톡 단톡방에 소환 링크 복사</button>
          </div>
        </div>
        <footer class="dock"><button class="btn" data-enter>방으로 가기</button></footer>
      </section>`;
    drawQr(root.querySelector('[data-qr]'), inviteLink(d));
    root.querySelector('[data-copy]').addEventListener('click', async () => {
      const ok = await copyText(`${d.me.name}: "${d.round.prompt}"\n${inviteLink(d)}`);
      toast(ok ? '링크를 복사했어요' : '복사가 안 돼요. 주소를 길게 눌러 복사해 주세요');
    });
    root.querySelector('[data-enter]').addEventListener('click', () => go('#/'));
  };

  askScreen();
}

function drawQr(canvas, text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const c = canvas.getContext('2d');
  const cell = canvas.width / n;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#15161a';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(Math.floor(k * cell), Math.floor(r * cell), Math.ceil(cell), Math.ceil(cell));
}
