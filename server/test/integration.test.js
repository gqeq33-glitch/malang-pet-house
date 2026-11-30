'use strict';
// 통합 시험: 실제 서버(시험용 평문, 127.0.0.1)와 ws 클라이언트 두 개로 같은 방 대화·움직임·서버 끊김을 확인한다
process.env.MALANG_TEST = '1';
const test = require('node:test'), assert = require('node:assert');
const WebSocket = require('ws');
const { start } = require('../index');
const { signGuardian } = require('../src/hub');
const SECRET = 'integration-secret-0123456789abcdef';

function client(port, pid) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`), box = [], waiters = [];
  ws.on('message', d => { const m = JSON.parse(d.toString()); box.push(m); waiters.splice(0).forEach(f => f()); });
  const until = (pred, ms = 3000) => new Promise((res, rej) => { const t0 = Date.now(); const check = () => { const m = box.find(pred); if (m) return res(m); if (Date.now() - t0 > ms) return rej(new Error('시간 초과')); waiters.push(check); setTimeout(check, 50); }; check(); });
  const send = m => ws.send(JSON.stringify(m));
  const ready = new Promise(r => ws.on('open', r)).then(() => { send({ t: 'hello', token: signGuardian(SECRET, pid, Date.now() + 3600e3) }); return until(m => m.t === 'hello'); });
  return { ws, box, until, send, ready, closed: new Promise(r => ws.on('close', r)) };
}

test('TLS 없이는 켜지지 않는다 (시험용 평문은 MALANG_TEST=1에서만)', async () => {
  await assert.rejects(async () => start({ secret: SECRET }), /TLS/);
  delete process.env.MALANG_TEST; await assert.rejects(async () => start({ insecureTest: true, secret: SECRET }), /MALANG_TEST/); process.env.MALANG_TEST = '1';
});
test('두 사람이 초대 코드로 같은 방에 들어가 움직이고 정해진 문장으로 대화한다', async () => {
  const srv = await start({ insecureTest: true, secret: SECRET });
  try {
    const a = client(srv.port, 'hostAAAA'), b = client(srv.port, 'guestBBB');
    await a.ready; await b.ready;
    a.send({ t: 'open', snapshot: { v: 1, name: 1, flag: { c: 0, e: 0 }, residents: [], rooms: [], placed: [] } }); await a.until(m => m.t === 'opened');
    a.send({ t: 'invite' }); const { code } = await a.until(m => m.t === 'invite');
    b.send({ t: 'join', code }); const j = await b.until(m => m.t === 'joined'); assert.equal(j.host, 'hostAAAA');
    await a.until(m => m.t === 'peer-in' && m.pid === 'guestBBB');
    b.send({ t: 'move', x: 3, z: 4, f: 1 }); const mv = await a.until(m => m.t === 'move'); assert.deepEqual([mv.x, mv.z], [3, 4]);
    a.send({ t: 'say', id: 0 }); const sy = await b.until(m => m.t === 'say'); assert.equal(sy.id, 0); assert.equal(sy.pid, 'hostAAAA');
    b.send({ t: 'text', text: 'hi' }); assert.equal((await b.until(m => m.code === 'free-text-disabled')).code, 'free-text-disabled');
    const c = client(srv.port, 'thirdCCC'); await c.ready; c.send({ t: 'join', code }); assert.equal((await c.until(m => m.t === 'error')).code, 'invite-used');
    b.send({ t: 'report', pid: 'hostAAAA', reason: 'spam' }); await b.until(m => m.t === 'reported'); assert.equal(srv.hub.reports.length, 1);
    a.send({ t: 'block', pid: 'guestBBB' }); await b.until(m => m.t === 'kicked');
    a.ws.close(); b.ws.close(); c.ws.close();
  } finally { await srv.close(); }
});
test('서버가 끊기면 클라이언트는 닫힘을 받는다 (게임은 오프라인으로 돌아간다)', async () => {
  const srv = await start({ insecureTest: true, secret: SECRET });
  const a = client(srv.port, 'hostAAAA'); await a.ready;
  await srv.close(); await a.closed;
  assert.equal(a.ws.readyState, WebSocket.CLOSED);
});
test('보호자 승인 없는 접속은 끊는다', async () => {
  const srv = await start({ insecureTest: true, secret: SECRET });
  try {
    const ws = new WebSocket(`ws://127.0.0.1:${srv.port}`); await new Promise(r => ws.on('open', r));
    const got = new Promise(r => ws.on('message', d => r(JSON.parse(d.toString()))));
    ws.send(JSON.stringify({ t: 'hello', token: 'no.token.here' }));
    assert.equal((await got).code, 'guardian'); await new Promise(r => ws.on('close', r));
  } finally { await srv.close(); }
});
