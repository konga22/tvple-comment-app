// 사이트 주소는 여기 한 곳에서만 정한다(카톡·SNS 미리보기 그림은 절대 주소여야 해서 빌드 때 index.html 에 넣는다).
// 도메인을 바꿀 때(예: 핀핀.kro.kr)는 빌드 전에 SITE_URL=https://새주소 를 주거나 아래 기본값만 고친다. 앱 안의 초대 링크·QR·카드는 열린 주소(location.origin)를 따라가므로 따로 고칠 곳이 없다.
import { defineConfig } from 'vite';

const SITE_URL = (process.env.SITE_URL || 'https://tvple-comment-app.pages.dev').replace(/\/$/, '');

export default defineConfig({
  plugins: [{ name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL) }],
});
