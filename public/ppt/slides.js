// 핀핀 발표 자료(얍 발표 자료와 같은 틀). 평가지 문항은 제목으로 드러내지 않고 이야기 흐름에 녹였다.
// covers = 그 장이 답하는 기말 발표 평가지 문항(화면에는 안 보인다. 빠진 문항 점검용).
// 숫자 출처: 커밋 113개·버그 수정 19개는 git log(12/12~12/15), 시험 숫자는 docs/작업일지.md(12/13~12/14 실서버 시험).
export const DEMO = { reset: [] };
export const SLIDES = [
  { cls: 'cover', html: `<div>
    <h1>핀핀</h1>
    <p class="sub">사진 위에 댓글을 핀처럼 꽂아 노는 방</p>
    <p class="lead">단톡방 친구들이 매일 한 컷씩 올리고, 사진 속 웃긴 자리에 정확히 한 줄을 꽂는 웹앱</p>
    <p class="by">김민상 · 2026년 12월</p></div>
    <div class="motif" aria-hidden="true"><div class="shot"><img src="/demo/jeju-pork-grill.jpg" alt=""><span class="cm a" style="left:42%;top:52%"><b><i>민수</i>지금 뒤집어야 함!!</b></span><span class="cm s" style="left:72%;top:42%"><b>껍질 바삭각</b></span><span class="cm r" style="left:28%;top:82%"><b>소주 벌써 두 병째</b></span><span class="cm a" style="left:24%;top:17%"><b><i>도윤</i>쌈 싸서 먹여줘</b></span></div><p class="cap">제주 졸업여행 방 · 하늘의 한 컷에 친구 넷이 꽂은 댓글</p></div>` },

  { covers: ['사용자의 불편'], html: `
    <h2>드립은 사진 속 한 자리를 가리키는데,<br>단톡방에선 사진 밑으로 밀려난다</h2>
    <p class="lead">금요일 밤 단톡방에 민수의 엽사가 올라온다. “왼쪽 표정ㅋㅋ”, “뒤에 커피 뭐임” 드립이 쏟아지지만, 열 줄만 내려가도 어느 자리를 가리킨 말인지 알 수 없다. 다음 날이면 누가 뭘 올렸는지도 남지 않는다.</p>
    <div class="rows">
      <div><span class="k">카톡 단톡방</span><span class="v">사진과 댓글이 따로 쌓인다. “왼쪽 표정ㅋㅋ”처럼 자리를 말로 설명해야 한다</span></div>
      <div><span class="k">인스타 스토리</span><span class="v">24시간 뒤 사라지고, 반응은 각자 DM으로 흩어진다</span></div>
      <div><span class="k">사진 꾸미기 앱</span><span class="v">혼자 스티커를 붙여 보내는 것. 친구들이 같은 사진에 같이 다는 자리가 없다</span></div>
    </div>` },

  { covers: ['기존 방식 대비 효용'], cls: 'cmp cmp1', html: `
    <div class="cm-l"><h2>같은 엽사 한 장,<br>드립이 표정 바로 옆에 남는다</h2><div class="cm-t"><div class="side"><h3>단톡방에서는</h3><p>사진을 올리고 위치를 말로 설명한다. 드립은 사진과 떨어져 쌓이고 다음 날 대화에 묻힌다.</p></div><div class="side on"><h3>핀핀에서는</h3><p>사진에서 웃긴 자리를 눌러 한 줄. 친구 화면에도 같은 자리에 말풍선으로 뜬다.</p><p>밤 10시에 가장 많은 친구가 댓글을 단 사진이 ‘오늘의 표지’가 되어 우리 방 앨범에 쌓이고, 이미지 한 장으로 바로 저장된다.</p></div></div><p class="note">다시 열 이유도 여기서 생긴다. 첫 댓글 1개는 공짜, 둘째부터는 오늘 내 사진을 1컷 올려야 한다. 표지 주인은 내일 방을 깨우는 호스트가 된다.</p></div>
    <div class="cm-r"><figure class="on"><img src="img/cmp-pin-detail.jpg" alt=""><figcaption>핀핀에서는</figcaption></figure></div>` },

  { covers: ['핵심 작업 완료', '예외 상황 대응'], cls: 'demo', html: `<div>
    <h2>지금 처음 연 사람으로<br>해 보겠습니다</h2>
    <p class="lead">가입·설치 없이 이름만 정한다. 사용법 세 장을 넘기고 시작한다.</p>
    <div class="rows">
      <div><span class="k">방 만들기</span><span class="v">방 이름과 내 이름만 적는다</span></div>
      <div><span class="k">한 컷 올리고 꽂기</span><span class="v">오늘 사진을 올리고, 사진 속 웃긴 자리를 눌러 한 줄</span></div>
      <div><span class="k">일부러 빨리 두 번</span><span class="v">2초 안에 연달아 달면 서버가 받지 않고 “조금만 천천히 달아 주세요 (2초에 하나)”</span></div>
    </div>
    <div class="qr"><span id="qr"></span><div><p class="url" data-url></p><p>설치 없이 바로</p></div></div>
    <p class="newtab"><a href="/" target="_blank" rel="noopener">새 탭에서 열기</a> · 사진 고르기가 슬라이드 안에서 막히면</p></div>
    <div class="live" id="live"><iframe title="핀핀 실제 앱" data-src="/"></iframe></div>` },

  { covers: ['조건 변경'], cls: 'cmp cmp1', html: `
    <div class="cm-l"><h2>같은 둘째 댓글이,<br>오늘 내 사진을 올렸는지에 따라 갈린다</h2><p class="lead">방 기본 설정은 ‘오늘 내 사진을 올려야 계속 달 수 있음’이다. 같은 사람이 같은 사진에 둘째 댓글을 달려 할 때 화면이 이렇게 달라진다.</p><div class="cm-t"><div class="side"><h3>오늘 내 사진 0장</h3><p>첫 댓글은 공짜로 달린다. 둘째를 달려 하면 “방금 1개 달았어요! 내 컷 올리면 오늘 마음껏 달 수 있어요”와 <b>지금 1컷 찍기</b>.</p><p>거절이 아니라 보상 말투로 바꾼 것이 사용자 결정이다.</p></div><div class="side on"><h3>오늘 내 사진 1장</h3><p>잠금이 풀려 같은 사진에 계속 단다. 표지 점수에는 한 사람이 한 사진에 5개까지만 센다.</p><p>방장이 잠금을 끄면 사진 없이도 누구나 계속 단다.</p></div></div></div>
    <div class="cm-r"><figure><img src="img/cmp-pin-lock.jpg" alt=""><figcaption>오늘 내 사진 0장</figcaption></figure></div>` },

  { covers: ['예외 상황 대응'], html: `
    <h2>망이 끊기거나 잘못 들어와도<br>방은 그대로 있다</h2>
    <div class="rows">
      <div><span class="k">인터넷이 끊긴 순간</span><span class="v">열어도 방을 잊지 않는다. “인터넷이 느리거나 끊겼어요. 내 방은 그대로 있어요”와 <b>다시 시도</b></span></div>
      <div><span class="k">없는 초대 코드</span><span class="v">“이 방을 찾지 못했어요. 링크를 다시 확인해 주세요.”와 <b>다시 들어가기</b></span></div>
      <div><span class="k">카톡 안에서 열면</span><span class="v">맨 위 한 줄 “사진 올리기·저장은 크롬이(아이폰은 사파리가) 편해요”와 <b>외부 브라우저로 열기</b>·<b>주소 복사</b></span></div>
      <div><span class="k">사진이 한 장뿐인 날</span><span class="v">표지를 억지로 정하지 않고 “오늘은 ○○ 혼자 지킴”</span></div>
    </div>` },

  { covers: ['팀의 설계 결정'], html: `
    <h2>설치도 가입도 없이,<br>링크 하나로 들어오게 만들었다</h2>
    <div class="rows">
      <div><span class="k">앱 대신 웹</span><span class="v">단톡방에 링크 하나 던지면 바로 들어와야 해서 설치 없는 웹. 가입도 없이 이름만 정한다</span></div>
      <div><span class="k">1등 대신 표지</span><span class="v">댓글 단 친구 수 → 댓글 수 → 먼저 올린 사진 순. 사진이 2장 이상일 때만 정한다</span></div>
      <div><span class="k">사진 주인 보호</span><span class="v">이미지 저장은 사진 주인만, 주인이 열어 줘야 친구도. 방장이 켜 둔 방에서는 주인이 자기 사진 댓글을 지우거나 안 받을 수 있다</span></div>
      <div><span class="k">방장 복구 코드</span><span class="v">폰을 바꿔도 4자리 코드로 방장을 되찾는다. 서버에는 코드를 해시로만 둔다</span></div>
      <div><span class="k">AI가 좋아져도</span><span class="v">드립 한 줄은 AI가 대신 써 줄 수 있다. 하지만 같은 사진 앞에서 친구들이 같이 웃은 기록은 그 방에서만 생긴다</span></div>
    </div>` },

  { covers: ['AI 제안에 대한 판단'], html: `
    <h2>AI가 짠 설계의 실시간 연결 대신,<br>재 보고 더 가벼운 길을 골랐다</h2>
    <div class="rows">
      <div><span class="k">AI의 처음 설계</span><span class="v">AI가 쓴 서버 설계는 실시간 연결(웹소켓)을 켜서 새 댓글을 다른 폰에 바로 보이게 하자는 것이었다</span></div>
      <div><span class="k">따져 본 것</span><span class="v">이 앱은 라이브러리 없이 fetch만 써서 연결 유지·재접속을 손으로 짜야 한다. 게다가 아이폰은 앱을 가리면 연결이 조용히 끊겨, 어차피 돌아왔을 때 따라잡는 읽기가 필요하다</span></div>
      <div><span class="k">고른 것</span><span class="v">주기적으로 읽되 ‘바뀐 것만 받기’를 얹었다. 홈을 30초 열어 두고 받는 양을 재 보니 104,830바이트에서 43,740바이트로 줄었다</span></div>
    </div>
    <p class="note">기획 제안도 같은 식으로 걸렀다. Gemini 회의 뒤 매일 1등을 뽑는 순위 경쟁을 ‘오늘의 표지’로 바꿨고, 카톡 안 브라우저에서 크롬으로 로그인 토큰을 주소로 넘기는 방법은 토큰이 기록에 남고 두 브라우저가 서로 로그아웃시켜 버려서 버렸다.</p>` },

  { covers: ['Git으로 확인한 개선'], html: `
    <h2>일부러 큰 방을 만들어 보니,<br>1,001번째 댓글부터 사라졌다</h2>
    <div class="rows">
      <div><span class="k">본 것</span><span class="v">시험 계정 24개로 사진 24장·댓글 2,399개를 단 방에서, 1,001번째부터의 최신 댓글이 화면에 안 나오고 2초마다 약 820KB를 다시 받았다</span></div>
      <div><span class="k">원인</span><span class="v">서버는 한 번에 1,000줄까지만 돌려주는데, 앱은 “개수가 다르면 전체 다시 읽기”를 했다. 개수가 영영 안 맞아 끝없이 다시 읽었다</span></div>
      <div><span class="k">커밋 7db9aea</span><span class="v">src/backend/server.js 16줄 추가, 4줄 삭제. 1,000줄씩 나눠 끝까지 읽게 고친 뒤 한 번 읽는 양이 426KB+395KB에서 49KB로, 전체 다시 읽기는 0번</span></div>
    </div>
    <p class="note">12월 12일부터 나흘 동안 커밋 113개, 그중 실제로 써 보며 찾은 버그 수정이 19개다. 망이 끊긴 순간 앱을 열면 방을 잃던 문제도 그중 하나다.</p>` },

  { covers: ['실제 사용 사례'], html: `
    <h2>친구 단톡방에 풀기 전에,<br>시험 계정으로 먼저 부딪쳐 봤다</h2>
    <div class="rows">
      <div><span class="k">두 폰 동시 댓글</span><span class="v">휴대폰 크기 창 둘이 같은 사진에 12번 동시에 달아 12번 모두 성공. 두 화면의 댓글 목록이 똑같았다(빠짐·겹침 0)</span></div>
      <div><span class="k">큰 방</span><span class="v">24명·댓글 2,399개 방에서 홈이 22ms에 그려지고, 사진 20번을 바꿔 열어도 메모리가 10MB 그대로</span></div>
      <div><span class="k">아무 데나 누르기</span><span class="v">한 판에 200~220번씩 6판. 방장 복구 코드 ‘보기’ 버튼 오류 1개를 찾아 고쳤다</span></div>
      <div><span class="k">들은 말로 고친 것</span><span class="v">첫 화면이 바로 방 만들기라 어렵다는 말에 첫 화면과 사용법 세 장을 새로 넣었다</span></div>
    </div>
    <p class="note">위 시험은 시험 계정으로 했고, 시험 방은 끝난 뒤 지웠다. 바깥 사용자는 아직 없다.</p>` },

  { covers: ['수익 모델'], cls: 'rev', html: `
    <div class="rv-l"><h2>댓글은 공짜,<br>릴스로 만들 땐 월 1,900원</h2><div class="nums"><div><b>320원</b><span>6명 방 한 사람 몫</span></div><div><b>778만 명</b><span>셋로그 월 이용자</span></div><div><b>7일 뒤</b><span>먼저 잴 재방문</span></div></div></div>
    <div class="rv-r"><figure><img src="img/rev-pin-video.jpg" alt=""><figcaption>15초 영상</figcaption></figure><figure><img src="img/rev-pin-reel.jpg" alt=""><figcaption>댓글 릴스</figcaption></figure><figure><img src="img/rev-pin-pass.jpg" alt=""><figcaption>스튜디오 패스</figcaption></figure></div>` },

  { covers: ['외부 공개 판단'], html: `
    <h2>링크만 받은 친구도<br>여기까지는 혼자 쓸 수 있다</h2>
    <div class="two">
      <div class="side on"><h3>링크만으로 되는 것</h3><p>링크로 방 들어가기, 사진·15초 영상 올리기, 사진·영상 위 댓글, 밤 10시 표지와 앨범, 이미지 저장, 방장 넘기기·복구 코드</p></div>
      <div class="side"><h3>아직 안 되는 것</h3><p>푸시 알림(웹이라 카톡 소환 링크로 대신한다), 실제 카톡 안 브라우저에서 외부 브라우저 열기 확인, 링크만 알면 누구나 들어오는 방에서의 괴롭힘 대응</p></div>
    </div>
    <p class="note">다음 한 달: 과 동기·동아리 단톡방 세 곳에서 2주 써 보고, 7일째에도 사진을 올리는 사람 비율을 잰다.</p>` },

  { cls: 'cover end', html: `
    <h2>오늘 엽사 한 장,<br>친구 표정 옆에 <span class="hl">핀 하나</span></h2>
    <p class="lead" data-url></p>
    <p class="by">감사합니다</p>` },
  { cls: 'refs', html: `
    <h2>참고와 출처</h2>
    <div class="rows">
      <div><span class="k">11쪽</span><span class="v">화면은 지금 배포된 앱(시연 방 ‘제주 졸업여행’, 결제 없이 켜고 끔. 영상은 시연 사진으로 만든 6초 시험 영상). 출처: 와이즈앱·리테일 추정(뉴시스 2026.6.5), 교육부·한국교육개발원 2025 교육기본통계. 수익 모델은 Gemini 회의(티비플 031·032).</span></div>
    </div>` },
];
