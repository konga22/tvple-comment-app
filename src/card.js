// 저장 이미지(인스타 스토리 크기 1080×1920). 화면에서 캔버스로 그린다. 서버 합성 없음. 영상 글은 첫 장면으로.
// 스토리 앱이 가리는 곳(위 약 250px, 아래 약 340px)에는 꼭 필요한 글자를 두지 않는다. 앱 이름·주소·QR은 돌아오는 길이라 둔다.
import qrcode from 'qrcode-generator';
import { get, commentsOf, nameOf, inviteLink, shortLink } from './store.js';
import { visibleComments } from './comments.js';
import { copyText, toast, $ } from './util.js';
import { ICON } from './icons.js';
import { isKakao, isAndroid, openExternal } from './inapp.js';
import { passOf, askPass } from './screens/pass.js';
import { isVideo, loadVideo } from './media.js';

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

// 카드 한 장을 '바탕(사진까지) + 댓글 하나하나 + 아랫줄'로 나눠 만든다. 사진 저장은 한 번에 겹쳐 그리고,
// 스튜디오 패스의 릴스 영상은 같은 조각을 시간에 맞춰 하나씩 꽂는다.
// faces: 흐리게 가릴 자리 [{x, y, r}](사진 기준 0~1), mark: 아랫줄 핀핀 표시·주소·QR을 넣을지, prompt: 지난 표지의 소환 멘트
export async function buildScene(post, { faces = [], mark = true, prompt: pr = null } = {}) {
  const d = get();
  await Promise.all([
    ...['500', '700', '800'].map((w) => document.fonts.load(`${w} 40px Pretendard`, '핀핀 뭐해? 가나다라 1등 0123456789')),
    ...['700', '800'].map((w) => document.fonts.load(`${w} 40px Paperlogy`, '핀핀 뭐해? 가나다라 1등 0123456789')),
  ]).catch(() => {});
  const video = isVideo(post) ? await loadVideo(post.img, 0.3) : null;
  const img = video || (await loadImage(post.img));
  const iw = video ? video.videoWidth : img.naturalWidth, ih = video ? video.videoHeight : img.naturalHeight;
  const under = document.createElement('canvas');
  under.width = W;
  under.height = H;
  const c = under.getContext('2d');

  c.fillStyle = '#15161a'; // 어두운 보드(다크 테마)
  c.fillRect(0, 0, W, H);

  // 윗줄: 소환 멘트와 날짜
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#f4f4f2';
  c.font = `800 52px ${FONTD}`;
  let prompt = `"${pr || d.round.prompt || '뭐해?'}"`;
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

  // 사진(또는 영상의 지금 장면) 5:8. 비율이 다르면 가운데를 잘라 채운다. 영상 릴스는 이 부분만 장면마다 다시 그린다
  const photo = (cx) => {
    const s = Math.max(PW / iw, PH / ih), sw = PW / s, sh = PH / s;
    cx.save();
    roundRect(cx, PX, PY, PW, PH, 4);
    cx.clip();
    cx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, PX, PY, PW, PH);
    cx.restore();
    for (const f of faces) blurSpot(cx, PX + f.x * PW, PY + f.y * PH, f.r * PW);
    pin(cx, W / 2, PY - 18, 20);
  };
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const bc = cv.getContext('2d');
  bc.drawImage(under, 0, 0);
  photo(bc);

  // 댓글을 구워 넣는다 (최대 15개)
  const list = visibleComments(post.id, 'all');
  const items = list.map((cm) => (cx, s = 1, alpha = 1) => drawComment(cx, cm, s, alpha));
  // 아랫줄과 표지 배지는 따로(영상에서도 처음부터 보인다)
  const foot = (fc) => drawFoot(fc, d, post, mark);
  return { base: cv, under, photo, video, items, foot };
}

export async function renderCard(post, o = {}) {
  const sc = await buildScene(post, o);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  c.drawImage(sc.base, 0, 0);
  sc.items.forEach((f) => f(c));
  sc.foot(c);
  return cv;
}

// 얼굴 가리기: 그 자리를 작게 줄였다가 부드럽게 키워 동그랗게 흐린다(네모 모자이크가 아니라 흐림)
function blurSpot(c, x, y, r) {
  const ry = r * 1.12, sw = Math.round(r * 2), sh = Math.round(ry * 2);
  // 작게 줄였다 키우기를 여러 번(4px까지) 해서 얼굴 윤곽이 남지 않게 흐린다
  let src = document.createElement('canvas');
  src.width = sw;
  src.height = sh;
  src.getContext('2d').drawImage(c.canvas, x - r, y - ry, sw, sh, 0, 0, sw, sh);
  for (const s of [24, 10, 4]) {
    const t = document.createElement('canvas');
    t.width = s;
    t.height = Math.round(s * 1.12);
    const tc = t.getContext('2d');
    tc.imageSmoothingQuality = 'high';
    tc.drawImage(src, 0, 0, t.width, t.height);
    src = t;
  }
  let up = src;
  for (const s of [12, 40]) {
    const t = document.createElement('canvas');
    t.width = s;
    t.height = Math.round(s * 1.12);
    const tc = t.getContext('2d');
    tc.imageSmoothingQuality = 'high';
    tc.drawImage(up, 0, 0, t.width, t.height);
    up = t;
  }
  c.save();
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  c.clip();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(up, x - r, y - ry, r * 2, ry * 2);
  c.fillStyle = 'rgba(255,255,255,.08)';
  c.fill();
  c.restore();
}

function drawComment(c, cm, s, alpha) {
  c.textBaseline = 'middle';
  {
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
    c.save();   // 영상에서 꽂힐 때: 말풍선 가운데를 기준으로 커졌다가 제자리
    c.globalAlpha = alpha;
    if (s !== 1) {
      c.translate(bx + bw / 2, py);
      c.scale(s, s);
      c.translate(-(bx + bw / 2), -py);
    }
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
    c.restore();
  }

}

function drawFoot(c, d, post, mark) {
  // 오늘의 표지 배지(책갈피 모양, 포인트색 하나)
  if (d.history.some((h) => h.postId === post.id) || d.round.winnerPostId === post.id) {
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

  if (!mark) return;   // 스튜디오 패스: 핀핀 표시·주소·QR 끄기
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
}

/* ---------- 스튜디오 패스: 댓글 릴스(올린 영상 위로 댓글이 탁·탁·탁 꽂힘), 한 번에 저장(ZIP) / 무료: 표지 모음 영상 ---------- */
const easeBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
export const reelOk = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
// scenes: buildScene 결과 여러 개. seg: 한 장면 길이(ms, 영상 글이면 영상 길이). onProgress(0~1)
// 영상 글: 원래 영상이 재생되는 위로 친구 댓글이 하나씩 탁 꽂힌다(원래 소리도 같이 넣어 본다. 안 되는 브라우저는 소리 없이)
export async function recordReel(scenes, { seg = 6000, onProgress } = {}) {
  if (!reelOk()) throw new Error('이 브라우저는 영상 저장을 못 해요. 크롬이나 사파리 최신판에서 열어 주세요');
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((x) => MediaRecorder.isTypeSupported(x));
  if (!type) throw new Error('이 브라우저는 영상 저장을 못 해요');
  const RW = 720, RH = 1280;
  const cv = document.createElement('canvas');
  cv.width = RW;
  cv.height = RH;
  const out = cv.getContext('2d');
  const work = document.createElement('canvas');   // 원래 크기(1080×1920)에서 그린 뒤 줄여 담는다(얼굴 흐림이 좌표를 그대로 쓰게)
  work.width = W;
  work.height = H;
  const c = work.getContext('2d');
  const lens = scenes.map((sc) => (sc.video ? Math.min(15, sc.video.duration || 6) * 1000 : seg));
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  const total = lens.reduce((a, b) => a + b, 0);
  let playing = -1;
  const frame = (t) => {
    let i = scenes.length - 1;
    while (i > 0 && t < starts[i]) i--;
    const sc = scenes[i], len = lens[i], local = t - starts[i];
    if (sc.video && playing !== i) { playing = i; sc.video.currentTime = 0; sc.video.play().catch(() => {}); }
    c.fillStyle = '#15161a';
    c.fillRect(0, 0, W, H);
    c.globalAlpha = Math.min(1, local / 260);   // 장면마다 스르륵
    if (sc.video) { c.drawImage(sc.under, 0, 0); sc.photo(c); }
    else c.drawImage(sc.base, 0, 0);
    c.globalAlpha = 1;
    const n = sc.items.length, start = len > 3000 ? 650 : 300;
    const gap = Math.min(sc.video ? 900 : 420, (len - start - (len > 3000 ? 1100 : 450)) / Math.max(n, 1));
    sc.items.forEach((f, j) => {
      const tj = start + j * gap;
      if (local < tj) return;
      const q = Math.min(1, (local - tj) / 200);
      f(c, 0.55 + 0.45 * easeBack(q), Math.min(1, q * 2));
    });
    sc.foot(c);
    out.drawImage(work, 0, 0, RW, RH);
  };
  frame(0);
  const stream = cv.captureStream(30);
  // 원래 영상 소리: 첫 영상 장면의 소리를 녹화에 섞는다(스피커로는 내지 않는다)
  let actx = null;
  const sv = scenes.find((x) => x.video)?.video;
  if (sv) {
    try {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      const src = actx.createMediaElementSource(sv), dst = actx.createMediaStreamDestination();
      src.connect(dst);
      sv.muted = false;
      dst.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    } catch { actx = null; sv.muted = true; }
  }
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  rec.start(200);
  const t0 = performance.now();
  await new Promise((res) => {
    const step = () => {
      const t = performance.now() - t0;
      frame(Math.min(t, total - 1));
      onProgress?.(Math.min(1, t / total));
      if (t < total + 120) requestAnimationFrame(step);
      else res();
    };
    requestAnimationFrame(step);
  });
  const done = new Promise((r) => (rec.onstop = r));
  rec.stop();
  await done;
  stream.getTracks().forEach((x) => x.stop());
  scenes.forEach((x) => x.video?.pause());
  actx?.close().catch(() => {});
  return new Blob(chunks, { type: type.split(';')[0] });
}
const extOf = (blob) => (/mp4/.test(blob.type) ? 'mp4' : 'webm');

// 영상 미리보기 + 저장(폰은 공유 창으로 사진첩에, PC는 내려받기)
export function showVideo(host, blob, name, back) {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('div');
  v.className = 'cardview reelview';
  v.innerHTML = `<div class="cardview__bar"><button class="iconbtn" data-close aria-label="닫기">${ICON.back}</button><span class="small">릴스 영상 · ${Math.round(blob.size / 1024)}KB</span><span style="width:44px"></span></div>
    <video src="${url}" autoplay loop muted playsinline></video>
    <div class="cardview__btns"><button class="btn" data-vsave>영상 저장</button>${back ? '<button class="btn is-quiet" data-vback>사진으로</button>' : ''}</div>`;
  host.appendChild(v);
  const shut = () => { v.remove(); URL.revokeObjectURL(url); };
  $('[data-close]', v).addEventListener('click', shut);
  $('[data-vback]', v)?.addEventListener('click', shut);
  addEventListener('hashchange', shut, { once: true });
  $('[data-vsave]', v).addEventListener('click', async () => {
    const file = new File([blob], `${name}.${extOf(blob)}`, { type: blob.type });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('영상을 내려받았어요');
  });
  return v;
}

// 녹화 중 표시(진행 막대)
function busyView(host, label) {
  const b = document.createElement('div');
  b.className = 'reelbusy';
  b.innerHTML = `<p>${label}</p><div class="reelbusy__bar"><i></i></div><span class="small">영상은 폰 안에서 만들어요. 서버로 보내지 않아요</span>`;
  host.appendChild(b);
  return { set: (k) => ($('i', b).style.width = `${Math.round(k * 100)}%`), done: () => b.remove() };
}
export async function makeReel(host, posts, { seg, name, mark = true, faces = [], back = false } = {}) {
  const bz = busyView(host, posts.length > 1 ? '표지 모아 영상 만드는 중' : '영상에 댓글 꽂는 중');
  try {
    const d = get();
    const scenes = [];
    for (const p of posts) {
      const h = d.history.find((x) => x.postId === p.id);
      const sc = await buildScene(p, { mark, faces: posts.length === 1 ? faces : [], prompt: h?.prompt });
      if (posts.length > 1) sc.video = null;   // 표지 모음(무료)은 영상 글도 한 장면으로만 짧게
      scenes.push(sc);
    }
    const blob = await recordReel(scenes, { seg: seg || (posts.length > 1 ? 1900 : 6000), onProgress: bz.set });
    bz.done();
    return showVideo(host, blob, name || 'pinpin-reel', back);
  } catch (e) {
    bz.done();
    toast(e.message || '영상을 만들지 못했어요');
  }
}

// ZIP(압축 없이 묶기): 앨범 표지 카드 전부를 파일 하나로
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], cen = [];
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(lh.buffer), nm, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    cen.push(new Uint8Array(ch.buffer), nm);
    off += 30 + nm.length + sz;
  }
  const cs = cen.reduce((n, x) => n + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cs, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
export async function saveAll(host, posts, { mark = true } = {}) {
  const bz = busyView(host, `표지 ${posts.length}장 묶는 중`);
  try {
    const d = get(), files = [];
    for (let i = 0; i < posts.length; i++) {
      const p = posts[i], h = d.history.find((x) => x.postId === p.id);
      const cv = await renderCard(p, { mark, prompt: h?.prompt });
      const b = await new Promise((r) => cv.toBlob(r, 'image/png'));
      const dt = new Date(h?.at || p.ts);
      files.push({ name: `${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}_${i + 1}.png`, data: new Uint8Array(await b.arrayBuffer()) });
      bz.set((i + 1) / posts.length);
    }
    const blob = zip(files);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(d.room.name || 'pinpin').replace(/[\\/:*?"<>|]/g, '')}_표지모음.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    bz.done();
    toast(`표지 ${files.length}장을 한 파일로 내려받았어요`);
  } catch (e) {
    bz.done();
    toast(e.message || '묶지 못했어요');
  }
}

// 카드 미리보기 화면. 길게 눌러 저장도 되고, 버튼으로 공유 창을 열 수도 있다.
// 스튜디오 패스 줄: 댓글 릴스(영상 글만) · 얼굴 가리기(사진을 톡 누르면 흐림) · 핀핀 표시 끄기. 패스가 꺼진 방에서 누르면 패스 안내가 뜬다.
export async function openCardView(host, post) {
  const view = document.createElement('div');
  view.className = 'cardview';
  view.innerHTML = `
    <div class="cardview__bar">
      <button class="iconbtn" data-close aria-label="닫기">${ICON.back}</button>
      <span class="small">이미지 저장</span>
      <span style="width:44px"></span>
    </div>
    <div class="small" data-loading style="margin:auto">카드를 만드는 중…</div>`;
  host.appendChild(view);
  $('[data-close]', view).addEventListener('click', () => view.remove());
  addEventListener('hashchange', () => view.remove(), { once: true }); // 뒤로 가기·화면 이동 때 카드가 남지 않게

  let faces = [], mark = true, hiding = false, cv, url;
  const h = get().history.find((x) => x.postId === post.id);
  const opts = () => ({ faces, mark, prompt: h?.prompt });
  try {
    cv = await renderCard(post, opts());
    url = cv.toDataURL('image/png');
    const link = inviteLink(get());
    $('[data-loading]', view).remove();
    const img = document.createElement('img');
    img.src = url;
    img.alt = '저장할 이미지';
    view.appendChild(img);
    const hint = document.createElement('p');
    hint.className = 'small';
    hint.style.margin = '0';
    hint.textContent = '이미지를 길게 눌러도 저장돼요';
    view.appendChild(hint);
    const pro = document.createElement('div');
    pro.className = 'cardpro';
    view.appendChild(pro);
    const row = document.createElement('div');
    row.className = 'cardview__btns';
    row.innerHTML = '<button class="btn" data-card-save>저장</button><button class="btn is-quiet" data-card-share>공유</button>';
    view.appendChild(row);

    const repaint = async () => { cv = await renderCard(post, opts()); url = cv.toDataURL('image/png'); img.src = url; };
    const vid = isVideo(post);
    pro.classList.toggle('is-two', !vid);
    const paintPro = () => {
      const on = !!passOf();
      pro.innerHTML = `
        ${vid ? `<button data-pro="reel"><i>▶</i>댓글 릴스${on ? '' : '<em>PRO</em>'}</button>` : ''}
        <button data-pro="face" class="${hiding ? 'is-on' : ''}"><i>◐</i>얼굴 가리기${on ? '' : '<em>PRO</em>'}</button>
        <button data-pro="mark" class="${!mark ? 'is-on' : ''}"><i>⌀</i>핀핀 표시 ${mark ? '끄기' : '켜기'}${on ? '' : '<em>PRO</em>'}</button>`;
      hint.textContent = hiding ? '가릴 얼굴을 톡 누르세요 · 다시 누르면 지워져요' : '이미지를 길게 눌러도 저장돼요';
      img.classList.toggle('is-hiding', hiding);
    };
    paintPro();
    pro.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pro]');
      if (!b) return;
      const act = async () => {
        if (b.dataset.pro === 'reel') return makeReel(host, [post], { mark, faces, back: true, name: 'pinpin-reel' });
        if (b.dataset.pro === 'face') { hiding = !hiding; paintPro(); return; }
        if (b.dataset.pro === 'mark') { mark = !mark; paintPro(); await repaint(); }
      };
      if (!passOf()) return askPass(host, () => { paintPro(); act(); });
      act();
    });
    // 얼굴 가리기: 카드 이미지 위 누른 자리를 사진 좌표로 바꿔 흐림 동그라미를 넣고 뺀다
    img.addEventListener('click', async (e) => {
      if (!hiding) return;
      const r = img.getBoundingClientRect();
      const sc = Math.min(r.width / W, r.height / H), ox = r.left + (r.width - W * sc) / 2, oy = r.top + (r.height - H * sc) / 2;
      const x = ((e.clientX - ox) / sc - PX) / PW, y = ((e.clientY - oy) / sc - PY) / PH;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      const hit = faces.findIndex((f) => Math.hypot((f.x - x) * PW, (f.y - y) * PH) < f.r * PW);
      if (hit >= 0) faces.splice(hit, 1);
      else faces.push({ x, y, r: 0.1 });
      await repaint();
    });

    // 카톡·인스타 같은 인앱 브라우저는 다운로드·공유가 막히는 일이 많다. 그때는 완성 이미지를 크게 띄우고 길게 눌러 저장하게 한다.
    const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
    const phone = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const showFull = () => {
      const f = document.createElement('div');
      f.className = 'savefull';
      f.innerHTML = `<p>이미지를 길게 눌러 저장하세요</p><img src="${url}" alt="저장할 이미지" />${isKakao() ? `<button class="link" data-ext>${isAndroid() ? '크롬에서 열면 한 번에 저장돼요 · 외부 브라우저로 열기' : '사파리에서 열면 한 번에 저장돼요 · 주소 복사'}</button>` : ''}<button class="link" data-x>닫기</button>`;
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
