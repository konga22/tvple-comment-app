// 발표 자료 넘기기(얍 발표 자료와 같은 틀). 슬라이드 내용은 slides.js 한 곳에만 쓴다.
// 키: → · Space · PageDown 다음 / ← · PageUp 이전 / Home·End / F 전체 화면 / R 시연 앱 처음부터.
import { SLIDES, DEMO } from './slides.js';
const APP = location.origin + '/';
const LABEL = location.host;

const stage = document.getElementById('stage');
const total = SLIDES.length;
let at = 0;

// 시연 앱은 같은 주소라 이 브라우저의 저장소를 같이 쓴다. DEMO.reset 에 적힌 기록만 지우고 연다(처음 연 사람처럼).
function startDemo(f) {
  try { (DEMO.reset || []).forEach((k) => localStorage.removeItem(k)); } catch {}
  const src = f.dataset.src || '/';
  f.src = src + (src.includes('?') ? '&' : '?') + 't=' + Date.now();
}
function fitLive() {
  const box = document.getElementById('live'); if (!box) return;
  const f = box.querySelector('iframe');
  if (!f.src) startDemo(f);
  f.style.transform = `scale(${box.clientWidth / 390})`;
}
const ro = new ResizeObserver(fitLive);

function show(i) {
  at = Math.max(0, Math.min(total - 1, i));
  const s = SLIDES[at];
  stage.innerHTML = `<section class="slide ${s.cls || ''}" aria-label="${at + 1}번째 장">${s.html}</section>`;
  document.getElementById('count').textContent = `${s.tag ? s.tag + '   ' : ''}${at + 1} / ${total}`;
  document.getElementById('bar').style.width = `${((at + 1) / total) * 100}%`;
  document.getElementById('prev').disabled = at === 0;
  document.getElementById('next').disabled = at === total - 1;
  history.replaceState(null, '', `#${at + 1}`);
  stage.querySelectorAll('[data-url]').forEach((el) => (el.textContent = LABEL));
  const qr = document.getElementById('qr');
  if (qr && window.qrcode) { const q = qrcode(0, 'M'); q.addData(APP); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const live = document.getElementById('live');
  ro.disconnect(); if (live) { ro.observe(live); fitLive(); }
}

addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(at + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(at - 1); }
  else if ((e.key === 'r' || e.key === 'R') && document.getElementById('live')) startDemo(document.querySelector('#live iframe'));
  else if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(total - 1);
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
});
document.getElementById('prev').onclick = () => show(at - 1);
document.getElementById('next').onclick = () => show(at + 1);
// 앱 화면(iframe)을 누른 뒤에도 키로 넘길 수 있게, 바깥을 누르면 발표 쪽으로 포커스를 돌린다
stage.addEventListener('click', (e) => { if (!e.target.closest('.live')) stage.focus(); });
addEventListener('hashchange', () => { const n = (parseInt(location.hash.slice(1), 10) || 1) - 1; if (n !== at) show(n); });
show((parseInt(location.hash.slice(1), 10) || 1) - 1);
