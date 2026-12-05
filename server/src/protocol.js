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
  invitesPerHost: 3,             // 한 사람이 동시에 가진 초대 코드
  invitesTotal: 1000,            // 서버 전체 살아 있는 초대 코드
  roomsTotal: 200,               // 서버 전체 방
  opensPerWindow: 5, opensWindowMs: 10 * 60 * 1000,   // 한 사람이 10분에 방을 5번까지 연다
  connTotal: 300, connPerIp: 8,  // 접속 수
  msgBytes: 4096,                // 메시지 크기
  snapshotBytes: 20000,          // 나라 요약 크기
  general: { cap: 30, perSec: 3 },   // 모든 메시지: 처음 30개, 초당 3개씩 다시 참
  move: { cap: 20, perSec: 12 },
  say: { cap: 3, perSec: 0.5 },      // 대화: 처음 3개, 2초에 1개씩
  strikes: 5,                    // 제한을 이만큼 넘기면 연결을 끊는다
  reportPairCooldownMs: 10 * 60 * 1000,   // 같은 사람이 같은 상대를 다시 신고하려면 10분
  reportsPerDay: 10,             // 한 사람이 하루에 하는 신고
  reportsMem: 1000,              // 메모리에 두는 신고 수
  blocksPerUser: 100, blocksTotal: 10000,
  sweepMs: 60 * 1000             // 만료 자료 정리 주기
};
// 신고 기록 보관: 기록한 날부터 30일이 지나면 자동으로 지운다 (개인정보처리방침과 같은 값). 파일은 최대 5MB·5,000건
const REPORT_RETENTION_DAYS = 30, REPORT_FILE_MAX_BYTES = 5 * 1024 * 1024, REPORT_FILE_MAX_LINES = 5000;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 헷갈리는 0/O, 1/I 뺌
module.exports = { PHRASES, REPORT_REASONS, LIMITS, CODE_ALPHABET, REPORT_RETENTION_DAYS, REPORT_FILE_MAX_BYTES, REPORT_FILE_MAX_LINES };
