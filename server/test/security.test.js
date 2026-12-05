'use strict';
// 서버 보안 시험: 나라 요약 재귀 검사, 자원 상한, 신고 제한, 정리, 신고 보관 기간, 차단 유지, 접속 상한
process.env.MALANG_TEST = '1';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const WebSocket = require('ws');
const { Hub, signGuardian } = require('../src/hub');
const { checkSnapshot } = require('../src/snapshot');
const { BlockStore, ReportStore } = require('../src/stores');
const { LIMITS, REPORT_RETENTION_DAYS, REPORT_FILE_MAX_LINES } = require('../src/protocol');
const { start } = require('../index');

const SECRET = 'security-test-secret-0123456789abcdef';
const DAY = 24 * 3600 * 1000;
const GOOD = { v: 1, name: 3, flag: { c: 2, e: 1 }, residents: ['tosil', 'kokkal'], rooms: ['yard'], placed: [['tree', 'home', 10, 10, 0], ['hut', 'home', 15, 10, 3]] };
const clone = o => JSON.parse(JSON.stringify(o));
function setup(opt = {}) {
  let t = 1_800_000_000_000; const clock = { now: () => t, add: ms => { t += ms; } };
  const hub = new Hub(Object.assign({ secret: SECRET, now: clock.now }, opt));
  const user = pid => { const box = []; const c = hub.connect(m => box.push(m), () => { c.closed = true; }); c.box = box; c.last = () => box[box.length - 1]; hub.handle(c, JSON.stringify({ t: 'hello', token: signGuardian(SECRET, pid, t + 400 * DAY) })); return c; };
  const send = (c, m) => hub.handle(c, JSON.stringify(m));
  return { hub, clock, user, send };
}
const tmp = name => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'malang-srv-')), name);

test('나라 요약: 정상값은 통과', () => { assert.equal(checkSnapshot(GOOD), ''); assert.equal(checkSnapshot(Object.assign(clone(GOOD), { placed: [], residents: [], rooms: [] })), ''); });
test('나라 요약: 중첩 위조·모르는 필드·위험 키는 거부', () => {
  const bad = [
    Object.assign(clone(GOOD), { flag: { c: { x: 1 }, e: 0 } }), Object.assign(clone(GOOD), { flag: { c: 1, e: 0, evil: 1 } }), Object.assign(clone(GOOD), { secret: 'x' }),
    Object.assign(clone(GOOD), { residents: [{ id: 'tosil' }] }), Object.assign(clone(GOOD), { residents: ['<script>'] }), Object.assign(clone(GOOD), { placed: [['tree', 'home', 1, 1]] }),
    Object.assign(clone(GOOD), { placed: [['castle', 'home', 1, 1, 0]] }), Object.assign(clone(GOOD), { placed: [['tree', 'isle9', 1, 1, 0]] }), Object.assign(clone(GOOD), { rooms: [['yard']] }),
    JSON.parse('{"v":1,"name":0,"flag":{"c":0,"e":0},"residents":[],"rooms":[],"placed":[],"__proto__":{"admin":true}}'),
    JSON.parse('{"v":1,"name":0,"flag":{"c":0,"e":0,"constructor":1},"residents":[],"rooms":[],"placed":[]}'),
    (() => { const o = clone(GOOD); delete o.flag; return o; })(), [], 'x', null
  ];
  for (const b of bad) assert.notEqual(checkSnapshot(b), '', JSON.stringify(b).slice(0, 80));
});
test('나라 요약: 거대 배열·잘못된 숫자·전체 크기는 거부', () => {
  assert.notEqual(checkSnapshot(Object.assign(clone(GOOD), { placed: Array.from({ length: 501 }, () => ['flower', 'home', 1, 1, 0]) })), '');
  assert.notEqual(checkSnapshot(Object.assign(clone(GOOD), { residents: Array.from({ length: 9 }, () => 'tosil') })), '');
  for (const n of [{ name: 8 }, { name: -1 }, { name: 1.5 }, { v: 2 }, { name: '1' }]) assert.notEqual(checkSnapshot(Object.assign(clone(GOOD), n)), '', JSON.stringify(n));
  assert.notEqual(checkSnapshot(Object.assign(clone(GOOD), { placed: [['tree', 'home', 64, 1, 0]] })), '');
  assert.notEqual(checkSnapshot(Object.assign(clone(GOOD), { placed: [['tree', 'home', 1, 1, 4]] })), '');
  assert.equal(checkSnapshot(GOOD, 'x'.repeat(LIMITS.snapshotBytes + 1)), 'size');
  const s = setup(), u = s.user('userAAAA'); s.send(u, { t: 'open', snapshot: Object.assign(clone(GOOD), { flag: { c: 99, e: 0 } }) }); assert.equal(u.last().code, 'bad-snapshot');
});
test('방 만들기 남용: 한 사람이 10분에 5번까지, 전체 방 수 상한, 10분 지나면 다시', () => {
  const s = setup(), u = s.user('userAAAA');
  for (let k = 0; k < 5; k++) { s.send(u, { t: 'open', snapshot: GOOD }); assert.equal(u.last().t, 'opened'); s.send(u, { t: 'leave' }); }
  s.send(u, { t: 'open', snapshot: GOOD }); assert.equal(u.last().code, 'too-many-rooms');
  s.clock.add(LIMITS.opensWindowMs + 1); s.send(u, { t: 'open', snapshot: GOOD }); assert.equal(u.last().t, 'opened');
  const s2 = setup();
  for (let k = 0; k < LIMITS.roomsTotal; k++) { const x = s2.user('host' + String(k).padStart(4, '0')); s2.send(x, { t: 'open', snapshot: GOOD }); }
  const late = s2.user('lateAAAA'); s2.send(late, { t: 'open', snapshot: GOOD }); assert.equal(late.last().code, 'server-busy');
  assert.equal(s2.hub.rooms.size, LIMITS.roomsTotal);
});
test('신고: 지금 같은 방의 실제 참가자만, 같은 상대는 10분에 1번, 하루 10번까지', () => {
  const s = setup(), h = s.user('hostAAAA'); s.send(h, { t: 'open', snapshot: GOOD }); s.send(h, { t: 'invite' }); const code = h.last().code;
  const g = s.user('guestBBB');
  s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'mean' }); assert.equal(g.last().code, 'report-not-in-room', '방 밖에서는 못 함');
  s.send(g, { t: 'join', code });
  s.send(g, { t: 'report', pid: 'strangerX', reason: 'mean' }); assert.equal(g.last().code, 'report-not-in-room', '방에 없는 사람');
  s.send(g, { t: 'report', pid: 'guestBBB', reason: 'mean' }); assert.equal(g.last().code, 'report-not-in-room', '자기 자신');
  s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'mean' }); assert.equal(g.last().t, 'reported');
  s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'spam' }); assert.equal(g.last().code, 'report-too-soon');
  for (let k = 1; k < LIMITS.reportsPerDay; k++) { s.clock.add(LIMITS.reportPairCooldownMs + 1); s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'spam' }); assert.equal(g.last().t, 'reported', 'k=' + k); }
  s.clock.add(LIMITS.reportPairCooldownMs + 1); s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'spam' }); assert.equal(g.last().code, 'report-limit');
  assert.equal(s.hub.reports.length, LIMITS.reportsPerDay);
});
test('정리: 방 주인이 나가면 방·초대가 지워지고, sweep이 만료 초대와 오래된 사람별 기록을 지운다', () => {
  const s = setup(), h = s.user('hostAAAA'); s.send(h, { t: 'open', snapshot: GOOD }); s.send(h, { t: 'invite' }); s.send(h, { t: 'invite' });
  const g = s.user('guestBBB'); s.send(g, { t: 'join', code: h.box.filter(m => m.t === 'invite')[0].code }); s.send(g, { t: 'report', pid: 'hostAAAA', reason: 'mean' });
  assert.equal(s.hub.invites.size, 2);
  s.send(h, { t: 'leave' }); assert.equal(s.hub.rooms.size, 0); assert.equal(s.hub.invites.size, 0); assert.equal(g.room, null);
  const h2 = s.user('hostCCCC'); s.send(h2, { t: 'open', snapshot: GOOD }); s.send(h2, { t: 'invite' });
  s.clock.add(LIMITS.inviteTtlMs + 1); const r = s.hub.sweep(); assert.equal(r.invites, 0, '만료 초대 정리');
  s.clock.add(DAY + 1); s.hub.sweep();
  assert.equal(s.hub.opens.size, 0); assert.equal(s.hub.reportPair.size, 0); assert.equal(s.hub.reportDay.size, 0);
  s.hub.disconnect(h2); assert.equal(s.hub.rooms.size, 0, '연결이 끊기면 방도 닫힘');
});
test('신고 보관: 기록 후 30일이 지나면 메모리와 파일에서 지우고, 다시 켤 때 만료·깨진 줄을 버린다', () => {
  assert.equal(REPORT_RETENTION_DAYS, 30);
  let t = 1_800_000_000_000; const file = tmp('reports.jsonl');
  const st = new ReportStore({ file, now: () => t });
  st.add({ at: t, by: 'aaaaaa', target: 'bbbbbb', reason: 'mean', recent: [] });
  t += 10 * DAY; st.add({ at: t, by: 'aaaaaa', target: 'cccccc', reason: 'spam', recent: [] });
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 2);
  t += 21 * DAY; assert.equal(st.prune(t), 1); assert.equal(st.list().length, 1);
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 1, '파일에서도 지움');
  fs.appendFileSync(file, '{깨진 줄\n' + JSON.stringify({ at: t - 40 * DAY, by: 'x' }) + '\n');
  const again = new ReportStore({ file, now: () => t }); assert.equal(again.list().length, 1, '만료·깨진 줄은 버림');
  assert.equal(fs.readFileSync(file, 'utf8').trim().split('\n').length, 1);
});
test('신고 보관: 파일 용량·줄 수 상한, 쓰기 오류는 세고 멈추지 않는다', () => {
  let t = 1_800_000_000_000; const file = tmp('reports.jsonl');
  const st = new ReportStore({ file, now: () => t });
  for (let k = 0; k < REPORT_FILE_MAX_LINES + 20; k++) st.add({ at: t, by: 'aaaaaa', target: 'bbbbbb', reason: 'mean', recent: [], k });
  assert.ok(fs.readFileSync(file, 'utf8').trim().split('\n').length <= REPORT_FILE_MAX_LINES);
  const broken = { readFileSync: () => { throw Object.assign(new Error('x'), { code: 'ENOENT' }); }, appendFileSync: () => { throw new Error('disk full'); }, statSync: () => ({ size: 0 }), writeFileSync: () => { throw new Error('disk full'); }, renameSync: () => {} };
  const bad = new ReportStore({ file: '/x/reports.jsonl', fs: broken, now: () => t });
  assert.equal(bad.add({ at: t, by: 'aaaaaa' }), false); assert.equal(bad.errors, 1); assert.equal(bad.list().length, 1, '메모리에는 남김');
});
test('차단 유지: 파일을 정하면 서버를 다시 켜도 차단이 남고, 풀면 지워진다. 깨진 파일은 옆에 두고 빈 목록으로 시작', () => {
  const file = tmp('blocks.json');
  const s1 = setup({ blockStore: new BlockStore({ file }) }), a = s1.user('userAAAA'); s1.send(a, { t: 'block', pid: 'userBBBB' }); assert.equal(a.last().t, 'blocked');
  const s2 = setup({ blockStore: new BlockStore({ file }) });   // 재시작
  assert.equal(s2.hub.blocked('userBBBB', 'userAAAA'), true);
  const h = s2.user('userAAAA'); s2.send(h, { t: 'open', snapshot: GOOD }); s2.send(h, { t: 'invite' }); const code = h.last().code;
  const b = s2.user('userBBBB'); s2.send(b, { t: 'join', code }); assert.equal(b.last().code, 'blocked');
  s2.send(h, { t: 'unblock', pid: 'userBBBB' }); assert.equal(h.last().t, 'unblocked');
  const s3 = setup({ blockStore: new BlockStore({ file }) }); assert.equal(s3.hub.blocked('userAAAA', 'userBBBB'), false, '푼 차단은 파일에서도 지움');
  fs.writeFileSync(file, '{망가짐'); const st = new BlockStore({ file }); assert.equal(st.total, 0); assert.equal(st.errors, 1);
  assert.ok(fs.readdirSync(path.dirname(file)).some(n => n.startsWith('blocks.json.bad-')));
  const mem = new BlockStore(); for (let k = 0; k < LIMITS.blocksPerUser; k++) mem.add('userAAAA', 'u' + String(k).padStart(6, '0'));
  assert.equal(mem.add('userAAAA', 'overflow1'), 'too-many-blocks');
});
test('접속 상한: 같은 주소에서 정한 수를 넘으면 바로 닫는다', async () => {
  const srv = await start({ insecureTest: true, secret: SECRET, connPerIp: 2 });
  try {
    const open = () => new Promise(r => { const ws = new WebSocket(`ws://127.0.0.1:${srv.port}`); ws.on('open', () => r({ ws, ok: true })); ws.on('close', code => r({ ws, ok: false, code })); });
    const a = await open(), b = await open(); await new Promise(r => setTimeout(r, 100));
    const c = await new Promise(r => { const ws = new WebSocket(`ws://127.0.0.1:${srv.port}`); ws.on('close', code => r(code)); });
    assert.ok(a.ok && b.ok); assert.equal(c, 1013);
    a.ws.close(); b.ws.close(); await new Promise(r => setTimeout(r, 150)); assert.equal(srv.stats().conns, 0, '닫으면 수를 되돌림');
  } finally { await srv.close(); }
});
