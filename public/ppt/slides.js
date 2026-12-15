// 핀핀 발표 자료(얍 발표 자료와 같은 틀). 장마다 tag = 기말 발표 평가지 문항 이름.
// 숫자 출처: 커밋 113개·버그 수정 19개는 git log(12/12~12/15), 시험 숫자는 docs/작업일지.md(12/13~12/14 실서버 시험).
export const DEMO = { reset: [] };
export const SLIDES = [
  { cls: 'cover', html: `<div>
    <h1>핀핀</h1>
    <p class="sub">사진 위에 댓글을 핀처럼 꽂아 노는 방</p>
    <p class="lead">단톡방 친구들이 매일 한 컷씩 올리고, 사진 속 웃긴 자리에 정확히 한 줄을 꽂는 웹앱</p>
    <p class="by">김민상 · 2026년 12월</p></div>
    <div class="motif" aria-hidden="true"><div class="print"><i></i></div><span class="pin"></span><span class="b b1">이 표정 뭐임ㅋㅋ</span><span class="b b2 y">커피 왜 들고 있어</span></div>` },

  { tag: '사용자의 불편', html: `
    <h2>드립은 사진을 가리키는데,<br>단톡방에선 사진 밑으로 밀려난다</h2>
    <p class="lead">친구 엽사가 올라오면 다들 한마디씩 한다. 그런데 그 말이 사진 속 어느 표정, 어느 물건을 가리키는지는 대화가 몇 줄만 내려가도 사라지고, 다음 날이면 누가 뭘 올렸는지도 남지 않는다.</p>
    <div class="rows">
      <div><span class="k">카톡 단톡방</span><span class="v">사진과 댓글이 따로 쌓인다. “왼쪽 표정ㅋㅋ”처럼 자리를 말로 설명해야 한다</span></div>
      <div><span class="k">인스타 스토리</span><span class="v">24시간 뒤 사라지고, 반응은 각자 DM으로 흩어진다</span></div>
      <div><span class="k">사진 꾸미기 앱</span><span class="v">혼자 스티커를 붙여 보내는 것. 친구들이 같은 사진에 같이 다는 자리가 없다</span></div>
    </div>` },

  { tag: '기존 방식 대비 효용', html: `
    <h2>같은 일을 핀핀으로 하면</h2>
    <p class="lead">“친구 엽사의 표정 옆에 드립 한 줄 남기기”</p>
    <div class="rows">
      <div><span class="k">지금까지</span><span class="v">단톡방에 사진을 올리고 위치를 말로 설명한다. 드립은 사진과 떨어져 쌓이고 다음 날 대화에 묻힌다</span></div>
      <div><span class="k">핀핀에서는</span><span class="v">사진에서 웃긴 자리를 눌러 한 줄. 친구 화면에도 같은 자리에 말풍선으로 뜬다</span></div>
      <div><span class="k">남는 것</span><span class="v">밤 10시에 가장 많은 친구가 댓글을 단 사진이 ‘오늘의 표지’가 되어 우리 방 앨범에 쌓이고, 9:16 한 장으로 저장된다</span></div>
      <div><span class="k">다시 열 이유</span><span class="v">첫 댓글 1개는 공짜, 둘째부터는 오늘 내 사진을 1컷 올려야 한다. 표지 주인은 내일 방을 깨우는 호스트가 된다</span></div>
    </div>` },

  { tag: '핵심 작업 완료', cls: 'demo', html: `<div>
    <h2>처음 연 사람이 친구 사진에 한 줄 꽂기까지</h2>
    <div class="flow"><span>링크 열기</span><i></i><span>사용법 세 장</span><i></i><span>방 이름·내 이름</span><i></i><span>오늘 한 컷</span><i></i><span>사진 위에 꽂기</span></div>
    <p class="lead">가입·설치 없이 이름만 정하면 된다. 오른쪽은 지금 돌아가는 실제 앱이고, QR을 찍으면 같은 화면이 휴대폰에서 열린다.</p>
    <div class="qr"><span id="qr"></span><div><p class="url" data-url></p><p>설치 없이 바로</p></div></div>
    <p class="newtab"><a href="/" target="_blank" rel="noopener">새 탭에서 열기</a> · 사진 고르기가 슬라이드 안에서 막히면</p></div>
    <div class="live" id="live"><iframe title="핀핀 실제 앱" data-src="/"></iframe></div>` },

  { tag: '조건 변경', html: `
    <h2>같은 둘째 댓글, 내 사진을 올렸는지 하나만 바꾸면</h2>
    <p class="lead">방 기본 설정은 ‘오늘 내 사진을 올려야 계속 달 수 있음’이다. 같은 사람이 같은 사진에 둘째 댓글을 달려 할 때 화면이 이렇게 갈린다.</p>
    <div class="two">
      <div class="side"><h3>오늘 내 사진 0장</h3><p>첫 댓글은 공짜로 달린다. 둘째를 달려 하면 “방금 1개 달았어요! 내 컷 올리면 오늘 마음껏 달 수 있어요”와 <b>지금 1컷 찍기</b>.</p><p>거절이 아니라 보상 말투로 바꾼 것이 사용자 결정이다.</p></div>
      <div class="side on"><h3>오늘 내 사진 1장</h3><p>잠금이 풀려 같은 사진에 계속 단다. 표지 점수에는 한 사람이 한 사진에 5개까지만 센다.</p><p>방장이 잠금을 끄면 사진 없이도 누구나 계속 단다.</p></div>
    </div>` },

  { tag: '예외 상황 대응', html: `
    <h2>망이 끊기거나, 잘못 들어왔을 때</h2>
    <div class="rows">
      <div><span class="k">인터넷이 끊긴 순간 열면</span><span class="v">방을 잊지 않는다. “인터넷이 느리거나 끊겼어요. 내 방은 그대로 있어요”와 다시 시도</span></div>
      <div><span class="k">없는 초대 코드</span><span class="v">“이 방을 찾지 못했어요. 링크를 다시 확인해 주세요.”와 다시 들어가기</span></div>
      <div><span class="k">2초 안에 연달아 달기</span><span class="v">서버가 거절하고 “조금만 천천히 달아 주세요 (2초에 하나)”</span></div>
      <div><span class="k">카톡 안에서 열면</span><span class="v">맨 위 한 줄 “사진 올리기·저장은 크롬이(아이폰은 사파리가) 편해요”와 외부 브라우저로 열기·주소 복사</span></div>
      <div><span class="k">사진이 한 장뿐인 날</span><span class="v">표지를 억지로 정하지 않고 “오늘은 ○○ 혼자 지킴”</span></div>
    </div>` },

  { tag: 'AI 제안에 대한 판단', html: `
    <h2>AI 말을 그대로 쓰지 않았다</h2>
    <div class="rows">
      <div><span class="k">받아들임</span><span class="v">Gemini 회의 뒤 매일 1등을 뽑는 순위 경쟁을 빼고 ‘오늘의 표지’로 바꿨다. 기준도 하트 대신 댓글을 단 친구 수로</span></div>
      <div><span class="k">고침</span><span class="v">새 댓글을 빨리 받으려고 실시간 연결(웹소켓)이 거론됐다. 아이폰은 앱을 가리면 연결이 조용히 끊겨 어차피 따라잡기 읽기가 필요해서, 주기 읽기에 ‘바뀐 것만 받기’를 얹었다. 홈 30초 동안 받는 양 104,830→43,740바이트</span></div>
      <div><span class="k">버림</span><span class="v">카톡 안 브라우저에서 크롬으로 옮길 때 로그인 토큰을 주소로 넘기는 방법은 토큰이 기록에 남고 두 브라우저가 서로 로그아웃시켜 버렸다. 대신 사진 올리기 전에 옮기라고 안내한다</span></div>
    </div>` },

  { tag: 'Git으로 확인한 개선', html: `
    <h2>큰 방을 일부러 만들어 찾은 문제, 커밋 하나로 고친 기록</h2>
    <div class="rows">
      <div><span class="k">문제</span><span class="v">시험 계정 24개로 사진 24장·댓글 2,399개를 단 방에서, 1,001번째부터의 최신 댓글이 화면에 안 나오고 2초마다 약 820KB를 다시 받았다</span></div>
      <div><span class="k">원인</span><span class="v">서버는 한 번에 1,000줄까지만 돌려주는데, 앱은 “개수가 다르면 전체 다시 읽기”를 했다. 개수가 영영 안 맞아 끝없이 다시 읽었다</span></div>
      <div><span class="k">커밋 7db9aea</span><span class="v">src/backend/server.js 16줄 추가 4줄 삭제. 1,000줄씩 나눠 끝까지 읽게 고친 뒤 한 번 읽는 양이 426KB+395KB에서 49KB로, 전체 다시 읽기는 0번</span></div>
    </div>
    <p class="note">12월 12일부터 나흘 동안 커밋 113개, 그중 실제로 써 보며 찾은 버그 수정이 19개다. 망이 끊긴 순간 앱을 열면 방을 잃던 문제도 그중 하나다.</p>` },

  { tag: '팀의 설계 결정', html: `
    <h2>왜 이렇게 만들었나</h2>
    <div class="rows">
      <div><span class="k">앱 대신 웹</span><span class="v">단톡방에 링크 하나 던지면 바로 들어와야 해서 설치 없는 웹. 가입도 없이 이름만 정한다</span></div>
      <div><span class="k">방장과 호스트를 나눔</span><span class="v">방장(방을 만든 사람)만 방 설정을 바꾼다. 호스트(그날 표지 주인)는 내일 방을 깨우는 알림 하나만 보낸다</span></div>
      <div><span class="k">1등 대신 표지</span><span class="v">댓글 단 친구 수 → 댓글 수 → 먼저 올린 사진 순. 사진이 2장 이상일 때만 정한다</span></div>
      <div><span class="k">사진 주인 보호</span><span class="v">9:16 저장은 사진 주인만, 주인이 열어 줘야 친구도. 방장이 켜 둔 방에서는 주인이 자기 사진 댓글을 지우거나 안 받을 수 있다</span></div>
      <div><span class="k">방장 복구 코드</span><span class="v">폰을 바꿔도 4자리 코드로 방장을 되찾는다. 서버에는 코드를 해시로만 둔다</span></div>
    </div>` },

  { tag: '실제 사용 사례', html: `
    <h2>실제 서버에서 사람처럼 써 본 것</h2>
    <div class="rows">
      <div><span class="k">두 폰 동시 댓글</span><span class="v">휴대폰 크기 창 둘이 같은 사진에 12번 동시에 달아 12번 모두 성공. 두 화면의 댓글 목록이 똑같았다(빠짐·겹침 0)</span></div>
      <div><span class="k">큰 방</span><span class="v">24명·댓글 2,399개 방에서 홈이 22ms에 그려지고, 사진 20번을 바꿔 열어도 메모리가 10MB 그대로</span></div>
      <div><span class="k">아무 데나 누르기</span><span class="v">한 판에 200~220번씩 6판. 방장 복구 코드 ‘보기’ 버튼 오류 1개를 찾아 고쳤다</span></div>
      <div><span class="k">그래서 고친 것</span><span class="v">첫 화면이 바로 방 만들기라 어렵다는 말을 듣고 첫 화면과 사용법 세 장을 새로 넣었다. 첫 사진을 올린 직후 깨진 그림이 보이던 것도 고쳤다</span></div>
    </div>
    <p class="note tiny">아직 바깥 사용자는 없다. 위 시험은 시험 계정으로 했고, 시험 방은 끝난 뒤 지웠다.</p>` },

  { tag: '외부 공개 판단', html: `
    <h2>오늘 처음 쓰는 사람에게 맡길 수 있는 것</h2>
    <div class="rows">
      <div><span class="k">맡길 수 있다</span><span class="v">링크로 방 들어가기, 사진 올리기, 사진 위 댓글, 밤 10시 표지와 앨범, 9:16 저장, 방장 넘기기·복구 코드</span></div>
      <div><span class="k">아직 아니다</span><span class="v">푸시 알림(웹이라 카톡 소환 링크로 대신한다), 실제 카톡 안 브라우저에서 외부 브라우저 열기 확인, 링크만 알면 누구나 들어오는 방에서의 괴롭힘 대응</span></div>
      <div><span class="k">다음 한 달</span><span class="v">과 동기·동아리 단톡방 세 곳에서 2주 써 보고, 7일째에도 사진을 올리는 사람 비율을 잰다</span></div>
    </div>` },

  { cls: 'cover end', html: `
    <h2>오늘 엽사 한 장,<br>친구 표정 옆에 <span class="hl">핀 하나</span></h2>
    <p class="lead" data-url></p>
    <p class="by">감사합니다</p>` },
];
