'use strict';
// 말랑 펫하우스 온라인 방 규칙 (서버와 게임이 같은 목록을 쓴다)
// 사람끼리의 대화는 정해진 문장 번호만 주고받는다. 자유 입력은 이 버전에 없다.
const PHRASES = [
  '안녕! 👋', '우리 나라에 온 걸 환영해!', '같이 놀자!', '여기 예쁘지?', '고마워!', '최고야! 👍',
  '따라와!', '잠깐만 기다려 줘', '이제 가 볼게, 안녕!', 'Hello!', 'Nice to meet you!', 'See you!'
];
const REPORT_REASONS = ['mean', 'spam', 'scary', 'other'];   // 나쁜 말·도배·무서움·기타
const LIMITS = {
  roomMax: 4,                    // 한 방 1~4명
  inviteTtlMs: 10 * 60 * 1000,   // 초대 코드 10분
  invitesPerHost: 3,             // 한 번에 살아 있는 초대 코드 수
  msgBytes: 4096,                // 메시지 크기
  snapshotBytes: 20000,          // 나라 요약 크기
  general: { cap: 30, perSec: 3 },   // 모든 메시지: 처음 30개, 초당 3개씩 다시 참
  move: { cap: 20, perSec: 12 },
  say: { cap: 3, perSec: 0.5 },      // 대화: 처음 3개, 2초에 1개씩
  strikes: 5                     // 제한을 이만큼 넘기면 연결을 끊는다
};
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 헷갈리는 0/O, 1/I 뺌
module.exports = { PHRASES, REPORT_REASONS, LIMITS, CODE_ALPHABET };
