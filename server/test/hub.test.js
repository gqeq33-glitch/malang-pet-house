'use strict';
// 서버 판단 단위 시험: 시계를 바꿔 끼워 초대 만료·재사용·차단·신고·전송 제한을 확인한다
const test = require('node:test'), assert = require('node:assert');
const { Hub, signGuardian, verifyGuardian } = require('../src/hub');
const { LIMITS, PHRASES } = require('../src/protocol');

const SECRET = 'unit-test-secret-0123456789abcdef';
function setup() {
  let t = 1_800_000_000_000; const clock = { now: () => t, add: ms => { t += ms; } };
  const hub = new Hub({ secret: SECRET, now: clock.now });
  const user = pid => { const box = []; const c = hub.connect(m => box.push(m), () => { c.closed = true; }); c.box = box; c.last = () => box[box.length - 1]; hub.handle(c, JSON.stringify({ t: 'hello', token: signGuardian(SECRET, pid, t + 3600e3) })); return c; };
  const send = (c, m) => hub.handle(c, JSON.stringify(m));
  return { hub, clock, user, send };
}
function hostWithInvite(s, pid = 'hostAAAA') {
  const h = s.user(pid); s.send(h, { t: 'open', snapshot: { v: 1, name: 2, flag: { c: 1, e: 0 }, residents: ['tosil'], rooms: [], placed: [] } });
  s.send(h, { t: 'invite' }); return { h, code: h.last().code };
}

test('보호자 승인 토큰이 없거나 틀리거나 만료되면 접속하지 않는다', () => {
  const s = setup();
  for (const token of [undefined, 'x', signGuardian('wrong-secret', 'kidAAAAA', 1_800_000_000_000 + 1e6), signGuardian(SECRET, 'kidAAAAA', 1_700_000_000_000)]) {
    const c = s.hub.connect(() => {}, () => { c.closed = true; }); s.hub.handle(c, JSON.stringify({ t: 'hello', token })); assert.ok(c.closed && !c.pid);
  }
  const noSecret = new Hub({}), c = noSecret.connect(m => { c.m = m; }, () => { c.closed = true; });
  noSecret.handle(c, JSON.stringify({ t: 'hello', token: 'a.b.c' })); assert.equal(c.m.code, 'server-not-ready'); assert.ok(c.closed);
  assert.equal(verifyGuardian(SECRET, signGuardian(SECRET, 'kidAAAAA', 2e12), 1e12), 'kidAAAAA');
});
test('초대: 방 주인만 만들고, 무작위 8글자 일회용, 10분 뒤 만료, 다시 쓰면 거부', () => {
  const s = setup(), { h, code } = hostWithInvite(s);
  assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
  const g = s.user('guestBBB'); s.send(g, { t: 'invite' }); assert.equal(g.last().code, 'not-host');
  s.send(g, { t: 'join', code }); assert.equal(g.last().t, 'joined'); assert.equal(g.last().snapshot.name, 2);
  const g2 = s.user('guestCCC'); s.send(g2, { t: 'join', code }); assert.equal(g2.last().code, 'invite-used');
  s.send(h, { t: 'invite' }); const c2 = h.last().code;
  s.clock.add(LIMITS.inviteTtlMs + 1); s.send(g2, { t: 'join', code: c2 }); assert.equal(g2.last().code, 'invite-expired');
  s.send(g2, { t: 'join', code: 'ZZZZZZZZ' }); assert.equal(g2.last().code, 'invite-unknown');
});
test('방은 4명까지, 방 주인이 나가면 방과 초대 코드가 닫힌다', () => {
  const s = setup(), { h } = hostWithInvite(s); const users = [];
  for (const p of ['g1AAAAAA', 'g2AAAAAA', 'g3AAAAAA', 'g4AAAAAA']) {
    s.clock.add(1000); s.send(h, { t: 'invite' }); const code = h.last().code; const u = s.user(p); s.send(u, { t: 'join', code }); users.push(u);
  }
  assert.deepEqual(users.map(u => u.box.some(m => m.t === 'joined') || u.last().code), [true, true, true, 'room-full']);
  s.send(h, { t: 'invite' }); const left = h.last().code;
  s.send(h, { t: 'leave' }); assert.ok(users.slice(0, 3).every(u => u.box.some(m => m.t === 'room-closed')));
  const late = s.user('lateAAAA'); s.send(late, { t: 'join', code: left }); assert.equal(late.last().code, 'invite-unknown');
});
test('대화: 정해진 문장 번호만, 자유 입력은 늘 거부, 너무 빠르면 막고 계속하면 끊는다', () => {
  const s = setup(), { h, code } = hostWithInvite(s), g = s.user('guestBBB'); s.send(g, { t: 'join', code });
  s.send(h, { t: 'say', id: 2 }); assert.deepEqual(g.last(), { t: 'say', pid: 'hostAAAA', id: 2 });
  s.send(h, { t: 'say', id: PHRASES.length }); assert.equal(h.last().code, 'bad-phrase');
  s.send(h, { t: 'text', text: '안녕 내 이름은' }); assert.equal(h.last().code, 'free-text-disabled');
  const before = g.box.filter(m => m.t === 'say').length;
  for (let k = 0; k < 6; k++) s.send(h, { t: 'say', id: 0 });
  const got = g.box.filter(m => m.t === 'say').length - before; assert.ok(got <= LIMITS.say.cap, '전송 제한: ' + got);
  assert.ok(h.box.some(m => m.code === 'rate'));
  for (let k = 0; k < 10 && !h.closed; k++) s.send(h, { t: 'say', id: 99 });
  assert.ok(h.closed, '계속 어기면 연결을 끊는다');
});
test('차단: 방 주인이 차단하면 내보내고, 서로 다시 같은 방에 못 들어간다. 손님이 차단하면 손님이 나간다', () => {
  const s = setup(), { h, code } = hostWithInvite(s), g = s.user('guestBBB'); s.send(g, { t: 'join', code });
  s.send(h, { t: 'block', pid: 'guestBBB' }); assert.ok(g.box.some(m => m.t === 'kicked')); assert.equal(g.room, null);
  s.send(h, { t: 'invite' }); s.send(g, { t: 'join', code: h.last().code }); assert.equal(g.last().code, 'blocked');
  const s2 = setup(), a = hostWithInvite(s2), b = s2.user('guestBBB'); s2.send(b, { t: 'join', code: a.code });
  s2.send(b, { t: 'block', pid: 'hostAAAA' }); assert.equal(b.room, null); assert.ok(a.h.box.some(m => m.t === 'peer-out'));
});
test('신고: 정해진 이유만, 최근 대화 번호를 함께 남겨 운영 담당자가 볼 수 있게 한다', () => {
  const got = [];
  let t = 1_800_000_000_000; const hub = new Hub({ secret: SECRET, now: () => t, onReport: r => got.push(r) });
  const s = { hub, clock: { add: ms => { t += ms; } }, user: pid => { const box = []; const c = hub.connect(m => box.push(m), () => {}); c.box = box; c.last = () => box[box.length - 1]; hub.handle(c, JSON.stringify({ t: 'hello', token: signGuardian(SECRET, pid, t + 3600e3) })); return c; }, send: (c, m) => hub.handle(c, JSON.stringify(m)) };
  const { h, code } = hostWithInvite(s), g = s.user('guestBBB'); s.send(g, { t: 'join', code });
  s.send(h, { t: 'say', id: 5 });
  s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'nope' }); assert.equal(g.last().code, 'bad-report');
  s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'mean' }); assert.equal(g.last().t, 'reported');
  assert.equal(got.length, 1); assert.equal(got[0].target, 'hostAAAA'); assert.deepEqual(got[0].recent.map(x => x.id), [5]);
  assert.ok(!('text' in got[0]), '자유 글은 없다');
});
test('잘못된 메시지·크기·나라 요약은 거부한다', () => {
  const s = setup(), u = s.user('userAAAA');
  s.hub.handle(u, 'x'.repeat(LIMITS.msgBytes + 1)); assert.equal(u.last().code, 'too-big');
  s.hub.handle(u, '{bad'); assert.equal(u.last().code, 'bad-json');
  s.send(u, { t: 'open', snapshot: { v: 1, secret: 'x' } }); assert.equal(u.last().code, 'bad-snapshot');
  s.send(u, { t: 'move', x: 1, z: 1, f: 0 }); assert.equal(u.last().code, 'no-room');
});
