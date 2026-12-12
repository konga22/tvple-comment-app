// 저장 칸 이름표. 평소에는 아무것도 안 붙는다.
// PC 두 폰 화면의 오른쪽 폰은 주소에 ?slot=right 가 붙어 같은 출처인데도 저장값(익명 로그인·방)이 왼쪽과 갈린다.
// (그래서 배포를 출처 하나로 해도 두 폰이 서로 다른 사용자가 된다.)
const slot = new URLSearchParams(location.search).get('slot');
const pre = slot ? slot.replace(/[^a-z0-9]/gi, '') + ':' : '';
export const sk = (key) => pre + key;
