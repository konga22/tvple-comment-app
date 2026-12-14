// 해시 주소로 화면을 바꾼다. 서버 설정이 필요 없어 어디에 올려도 링크 하나로 열린다.
const routes = [];
let cleanup = null;
let root = null;

export function route(pattern, render) {
  const keys = [];
  const re = new RegExp(
    `^${pattern.replace(/:([a-z]+)/g, (_, k) => {
      keys.push(k);
      return '([^/]+)';
    })}$`
  );
  routes.push({ re, keys, render });
}

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export function replace(hash) {
  history.replaceState(null, '', hash);
  render();
}

export function render() {
  const path = location.hash.replace(/^#/, '') || '/';
  if (cleanup) {
    cleanup();
    cleanup = null;
  }
  for (const r of routes) {
    const m = path.match(r.re);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; } });   // 깨진 %가 든 링크에서도 화면이 멈추지 않게
      root.innerHTML = '';
      try {
        cleanup = r.render(root, params) || null;
      } catch (e) {
        console.error(e);
        root.innerHTML = `<section class="screen" style="justify-content:center;align-items:center;gap:16px;padding:24px;text-align:center"><p class="h1">화면을 열지 못했어요</p><button class="btn" onclick="location.hash='#/'">처음으로</button></section>`;
      }
      return;
    }
  }
  location.hash = '#/';
}

export function start(el) {
  root = el;
  window.addEventListener('hashchange', render);
  render();
}
