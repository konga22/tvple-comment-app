// PC 폭에서 맨 위 창으로 열면 폰 두 대(아이폰·안드로이드)를 나란히 보여 주고, 그 밖(폰, iframe 안, ?single=1)에서는 앱 하나를 연다.
const q = new URLSearchParams(location.search);
const duo = window.top === window && window.innerWidth >= 900 && q.get('single') !== '1';
if (duo) import('./duo.js');
else import('./main.js');
