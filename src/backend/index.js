// 저장 방식 고르기: .env.local 에 값이 있으면 Supabase, 없으면 지금처럼 localStorage(시제품).
// 화면과 store.js 는 아직 localStorage 방식만 쓴다. Supabase 로 바꾸는 일은 표를 서버에 올린 뒤 시작한다.
import { enabled } from './supabase.js';
export const mode = enabled ? 'supabase' : 'local';
