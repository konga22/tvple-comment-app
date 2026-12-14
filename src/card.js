// 9:16 공유 카드(1080×1920). 화면에서 캔버스로 그린다. 서버 합성 없음.
// 스토리 앱이 가리는 곳(위 약 250px, 아래 약 340px)에는 꼭 필요한 글자를 두지 않는다. 앱 이름·주소·QR은 돌아오는 길이라 둔다.
import qrcode from 'qrcode-generator';
import { get, commentsOf, nameOf, inviteLink, shortLink } from './store.js';
import { visibleComments } from './comments.js';
import { copyText, toast, $ } from './util.js';
import { ICON } from './icons.js';
import { isKakao, isAndroid, openExternal } from './inapp.js';

const W = 1080;
const H = 1920;
const PX = 90;
const PY = 210;
const PW = 900;
const PH = 1440;
const K = PW / 390; // 화면 글자 크기를 카드 크기로 키우는 배율
const FONTD = 'Paperlogy, Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const FONT = 'Pretendard, -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

function loadImage(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('사진을 읽지 못했어요'));
    if (/^https?:/.test(src)) i.crossOrigin = 'anonymous'; // 서버 서명 주소 사진도 캔버스를 오염시키지 않고 저장되게
    i.src = src;
  });
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// 빨간 압정(머리 반사광 포함)
function pin(c, x, y, r) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.35)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 3;
  c.fillStyle = '#ff3e2d';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.beginPath();
  c.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2);
  c.fill();
}

export async function renderCard(post) {
  const d = get();
  await Promise.all([
    ...['500', '700', '800'].map((w) => document.fonts.load(`${w} 40px Pretendard`, '핀핀 뭐해? 가나다라 1등 0123456789')),
    ...['700', '800'].map((w) => document.fonts.load(`${w} 40px Paperlogy`, '핀핀 뭐해? 가나다라 1등 0123456789')),
  ]).catch(() => {});
  const img = await loadImage(post.img);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');

  c.fillStyle = '#15161a'; // 어두운 보드(다크 테마)
  c.fillRect(0, 0, W, H);

  // 윗줄: 소환 멘트와 날짜
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#f4f4f2';
  c.font = `800 52px ${FONTD}`;
  let prompt = `"${d.round.prompt || '뭐해?'}"`;
  while (c.measureText(prompt).width > 640 && prompt.length > 4) prompt = `${prompt.slice(0, -2)}…"`;
  c.fillText(prompt, PX, 160);
  c.fillStyle = '#9a9ca3';
  c.font = `700 34px ${FONTD}`;
  c.textAlign = 'right';
  const dt = new Date(post.ts);
  c.fillText(`${dt.getMonth() + 1}월 ${dt.getDate()}일`, PX + PW, 160);
  c.textAlign = 'left';

  // 인화지 프레임과 압정
  c.save();
  c.shadowColor = 'rgba(0,0,0,.6)';
  c.shadowBlur = 36;
  c.shadowOffsetY = 10;
  c.fillStyle = '#fffdf9';
  roundRect(c, PX - 18, PY - 18, PW + 36, PH + 52, 12); // 아래가 조금 넓은 즉석사진 비율
  c.fill();
  c.restore();

  // 사진 5:8
  c.save();
  roundRect(c, PX, PY, PW, PH, 4);
  c.clip();
  c.drawImage(img, PX, PY, PW, PH);
  c.restore();

  pin(c, W / 2, PY - 18, 20);

  // 댓글을 구워 넣는다 (최대 15개)
  const list = visibleComments(post.id, 'all');
  c.textBaseline = 'middle';
  for (const cm of list) {
    const px = PX + cm.x * PW;
    const py = PY + cm.y * PH;
    const fs = (cm.style === 'barrage' ? 17 : 14) * K;
    c.font = `800 ${fs}px ${FONT}`;
    const tw = c.measureText(cm.text).width;
    const padX = 10 * K;
    const bw = tw + padX * 2;
    const bh = fs * 1.25 + 12 * K;
    let bx = Math.min(Math.max(px - bw / 2, PX + 10), PX + PW - 10 - bw);
    let by;
    if (cm.style === 'arrow') {
      by = Math.min(Math.max(py - bh - 8 * K, PY + 8), PY + PH - bh - 8);
      c.save();
      c.shadowColor = 'rgba(0,0,0,.3)';
      c.shadowBlur = 16;
      c.shadowOffsetY = 5;
      c.fillStyle = '#fffdf9';
      roundRect(c, bx, by, bw, bh, 10 * K);
      c.fill();
      c.restore();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(23,23,26,.25)';
      c.stroke();
      c.fillStyle = '#17171a';
      c.fillText(cm.text, bx + padX, by + bh / 2 + 1);
      pin(c, Math.min(Math.max(px, bx + 24), bx + bw - 24), by + bh + 12, 12);
    } else if (cm.style === 'stamp') {
      by = Math.min(Math.max(py - bh / 2, PY + 8), PY + PH - bh - 8);
      c.save();
      c.translate(bx + bw / 2, by + bh / 2);
      c.rotate((-5 * Math.PI) / 180);
      c.fillStyle = 'rgba(255,253,249,.86)';
      roundRect(c, -bw / 2, -bh / 2, bw, bh, 4 * K);
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = '#ff3e2d';
      c.stroke();
      c.lineWidth = 1.5;
      roundRect(c, -bw / 2 + 7, -bh / 2 + 7, bw - 14, bh - 14, 3 * K);
      c.stroke();
      c.fillStyle = '#ff3e2d';
      c.fillText(cm.text, -bw / 2 + padX, 1);
      c.restore();
    } else {
      by = Math.min(Math.max(py - bh / 2, PY + 8), PY + PH - bh - 8);
      c.fillStyle = '#17171a';
      roundRect(c, bx, by, bw, bh, bh / 2);
      c.fill();
      c.fillStyle = '#f5f2eb';
      c.fillText(cm.text, bx + padX, by + bh / 2);
    }
  }

  // 오늘의 표지 배지(책갈피 모양, 포인트색 하나)
  if (d.round.winnerPostId === post.id) {
    c.fillStyle = '#ff3e2d';
    const cx = PX + 24;
    const cy = PY + 24;
    const s = 3.6;
    c.beginPath();
    c.moveTo(cx + 5 * s, cy + 2 * s);
    c.lineTo(cx + 19 * s, cy + 2 * s);
    c.lineTo(cx + 19 * s, cy + 22 * s);
    c.lineTo(cx + 12 * s, cy + 17 * s);
    c.lineTo(cx + 5 * s, cy + 22 * s);
    c.closePath();
    c.fill();
  }

  // 아랫줄: 앱 이름 + 짧은 주소, 오른쪽 QR
  c.textBaseline = 'alphabetic';
  c.font = `800 64px ${FONTD}`;
  const nameW = c.measureText('핀핀').width;
  c.fillStyle = '#ffd43b'; // 노랑 스티커 위에 앱 이름(어두운 보드에선 형광펜 반쪽이면 글자 위쪽이 묻혀서 통째로 깐다)
  roundRect(c, PX - 14, 1716, nameW + 28, 80, 10);
  c.fill();
  c.fillStyle = '#17171a';
  c.fillText('핀핀', PX, 1778);
  c.fillStyle = '#9a9ca3';
  c.font = `500 36px ${FONT}`;
  c.fillText(shortLink(d), PX, 1832);

  const qr = qrcode(0, 'M');
  qr.addData(inviteLink(d));
  qr.make();
  const n = qr.getModuleCount();
  const box = 140;
  const qx = 880;
  const qy = 1700;
  c.fillStyle = '#ffffff';
  roundRect(c, qx, qy, box, box, 6);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#17171a';
  c.stroke();
  const pad = 10;
  const cell = (box - pad * 2) / n;
  c.fillStyle = '#17171a';
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      if (qr.isDark(r, k)) c.fillRect(qx + pad + k * cell, qy + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  return cv;
}

// 카드 미리보기 화면. 길게 눌러 저장도 되고, 버튼으로 공유 창을 열 수도 있다.
export async function openCardView(host, post) {
  const view = document.createElement('div');
  view.className = 'cardview';
  view.innerHTML = `
    <div class="cardview__bar">
      <button class="iconbtn" data-close aria-label="닫기">${ICON.back}</button>
      <span class="small">인스타 스토리 한 장 (9:16)</span>
      <span style="width:44px"></span>
    </div>
    <div class="small" data-loading style="margin:auto">카드를 만드는 중…</div>`;
  host.appendChild(view);
  $('[data-close]', view).addEventListener('click', () => view.remove());
  addEventListener('hashchange', () => view.remove(), { once: true }); // 뒤로 가기·화면 이동 때 카드가 남지 않게

  try {
    const cv = await renderCard(post);
    const url = cv.toDataURL('image/png');
    const link = inviteLink(get());
    $('[data-loading]', view).remove();
    const img = document.createElement('img');
    img.src = url;
    img.alt = '9:16 공유 카드';
    view.appendChild(img);
    const hint = document.createElement('p');
    hint.className = 'small';
    hint.style.margin = '0';
    hint.textContent = '이미지를 길게 눌러도 저장돼요';
    view.appendChild(hint);
    const row = document.createElement('div');
    row.className = 'cardview__btns';
    row.innerHTML = '<button class="btn" data-card-save>저장</button><button class="btn is-quiet" data-card-share>공유</button>';
    view.appendChild(row);

    // 카톡·인스타 같은 인앱 브라우저는 다운로드·공유가 막히는 일이 많다. 그때는 완성 이미지를 크게 띄우고 길게 눌러 저장하게 한다.
    const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
    const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const showFull = () => {
      const f = document.createElement('div');
      f.className = 'savefull';
      f.innerHTML = `<p>이미지를 길게 눌러 저장하세요</p><img src="${url}" alt="9:16 공유 카드" />${isKakao() ? `<button class="link" data-ext>${isAndroid() ? '크롬에서 열면 한 번에 저장돼요 · 외부 브라우저로 열기' : '사파리에서 열면 한 번에 저장돼요 · 주소 복사'}</button>` : ''}<button class="link" data-x>닫기</button>`;
      const ext = $('[data-ext]', f);
      if (ext) ext.addEventListener('click', openExternal);
      view.appendChild(f);
      $('[data-x]', f).addEventListener('click', () => f.remove());
    };
    const download = () => {
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tvple-card.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    };
    const fileOf = async () => new File([await new Promise((r) => cv.toBlob(r, 'image/png'))], 'tvple-card.png', { type: 'image/png' });
    // 폰: 공유 창에 이미지 파일만 올려 '이미지 저장'으로 사진첩에 넣게 한다. PC: 내려받기.
    $('[data-card-save]', view).addEventListener('click', async () => {
      if (inApp) return showFull();
      if (phone) {
        try {
          const file = await fileOf();
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file] });
            return;
          }
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
        return showFull();
      }
      download();
      toast('이미지를 내려받았어요');
    });
    // 공유: 이미지 + 초대 링크
    $('[data-card-share]', view).addEventListener('click', async () => {
      if (inApp) {
        const ok = await copyText(link);
        if (ok) toast('초대 주소를 복사했어요. 이미지는 저장을 눌러 주세요');
        return;
      }
      try {
        const file = await fileOf();
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: link });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
      const ok = await copyText(link);
      download();
      toast(ok ? '이미지를 내려받고 초대 주소를 복사했어요' : '이미지를 내려받았어요');
    });
  } catch (e) {
    const l = $('[data-loading]', view);
    if (l) {
      l.textContent = e.message || '카드를 만들지 못했어요. 다시 해 볼까요?';
      const r = document.createElement('button');
      r.className = 'btn';
      r.textContent = '다시 만들기';
      r.addEventListener('click', () => {
        view.remove();
        openCardView(host, post);
      });
      view.appendChild(r);
    }
  }
}


