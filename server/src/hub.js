'use strict';
// 비공개 방 서버의 판단(초대 권한·만료·재사용·인원·차단·신고·전송 제한)은 모두 여기서 한다.
// 네트워크와 분리해 시계(now)·난수(rand)·보내기(send)를 바꿔 끼워 시험할 수 있다.
const crypto = require('node:crypto');
const { PHRASES, REPORT_REASONS, LIMITS, CODE_ALPHABET } = require('./protocol');
const { checkSnapshot } = require('./snapshot');
const { BlockStore, ReportStore } = require('./stores');

const PID = /^[A-Za-z0-9_-]{6,40}$/;
const DAY = 24 * 3600 * 1000;

// 보호자 승인 토큰: 운영 쪽(보호자 동의 확인을 마친 곳)이 서버 비밀키로 서명해 준다. pid.만료(ms).서명
function signGuardian(secret, pid, exp) {
  const sig = crypto.createHmac('sha256', secret).update(`${pid}.${exp}`).digest('base64url');
  return `${pid}.${exp}.${sig}`;
}
function verifyGuardian(secret, token, now) {
  if (!secret || typeof token !== 'string' || token.length > 200) return null;
  const [pid, exp, sig] = token.split('.');
  if (!PID.test(pid || '') || !/^\d{10,16}$/.test(exp || '') || +exp <= now) return null;
  const want = crypto.createHmac('sha256', secret).update(`${pid}.${exp}`).digest('base64url');
  const a = Buffer.from(sig || ''), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? pid : null;
}

class Bucket {
  constructor({ cap, perSec }, now) { this.cap = cap; this.rate = perSec; this.left = cap; this.t = now; }
  take(now) { this.left = Math.min(this.cap, this.left + (now - this.t) / 1000 * this.rate); this.t = now; if (this.left < 1) return false; this.left -= 1; return true; }
}

class Hub {
  constructor(opt = {}) {
    this.now = opt.now || Date.now;
    this.rand = opt.rand || (n => crypto.randomBytes(n));
    this.secret = opt.secret || '';
    this.onReport = opt.onReport || (() => {});
    this.rooms = new Map();     // roomId → { id, host, members:Set, snapshot, log:[] }
    this.invites = new Map();   // code → { room, exp, used, by }
    this.blockStore = opt.blockStore || new BlockStore();     // 서로 같은 방에 들어가지 못한다 (파일을 정하면 재시작 뒤에도 유지)
    this.reportStore = opt.reportStore || new ReportStore({ now: this.now });
    this.opens = new Map();       // pid → [방을 연 시각]   (10분에 5번)
    this.reportPair = new Map();  // '신고자>대상' → 마지막 신고 시각   (10분에 1번)
    this.reportDay = new Map();   // pid → [신고 시각]       (하루 10번)
  }
  get reports() { return this.reportStore.list(); }
  connect(send, close) {
    const now = this.now();
    return { pid: null, room: null, send, close, strikes: 0, b: { general: new Bucket(LIMITS.general, now), move: new Bucket(LIMITS.move, now), say: new Bucket(LIMITS.say, now) } };
  }
  err(c, code) { c.send({ t: 'error', code }); }
  strike(c, code) { this.err(c, code); if (++c.strikes >= LIMITS.strikes) { this.leave(c); c.close(); } }
  blocked(a, b) { return this.blockStore.has(a, b); }
  code() { const raw = this.rand(8); let s = ''; for (let i = 0; i < 8; i++) s += CODE_ALPHABET[raw[i] % CODE_ALPHABET.length]; return s; }

  handle(c, raw) {
    const now = this.now();
    if (typeof raw !== 'string' || Buffer.byteLength(raw) > LIMITS.msgBytes) return this.strike(c, 'too-big');
    if (!c.b.general.take(now)) return this.strike(c, 'rate');
    let m; try { m = JSON.parse(raw); } catch (e) { return this.strike(c, 'bad-json'); }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return this.strike(c, 'bad-msg');
    if (m.t === 'hello') return this.hello(c, m, now);
    if (!c.pid) return this.err(c, 'hello-first');
    switch (m.t) {
      case 'open': return this.open(c, m);
      case 'invite': return this.invite(c, now);
      case 'join': return this.join(c, m, now);
      case 'move': return this.move(c, m, now);
      case 'say': return this.say(c, m, now);
      case 'text': return this.err(c, 'free-text-disabled');   // 자유 입력 채팅은 이 버전에서 늘 거부
      case 'block': return this.block(c, m);
      case 'unblock': return this.unblock(c, m);
      case 'report': return this.report(c, m, now);
      case 'leave': this.leave(c); return c.send({ t: 'left' });
      default: return this.strike(c, 'unknown');
    }
  }
  hello(c, m, now) {
    if (!this.secret) { this.err(c, 'server-not-ready'); return c.close(); }
    const pid = verifyGuardian(this.secret, m.token, now);
    if (!pid) { this.err(c, 'guardian'); return c.close(); }   // 보호자 승인 없이는 접속하지 않는다
    c.pid = pid; c.send({ t: 'hello', pid, phrases: PHRASES.length });
  }
  open(c, m) {
    if (c.room) return this.err(c, 'in-room');
    const snap = m.snapshot;
    if (checkSnapshot(snap)) return this.err(c, 'bad-snapshot');   // 재귀 허용 목록 검사
    if (this.rooms.size >= LIMITS.roomsTotal) return this.err(c, 'server-busy');
    const now = this.now(), times = (this.opens.get(c.pid) || []).filter(t => now - t < LIMITS.opensWindowMs);
    if (times.length >= LIMITS.opensPerWindow) { this.opens.set(c.pid, times); return this.err(c, 'too-many-rooms'); }
    times.push(now); this.opens.set(c.pid, times);
    const id = this.rand(6).toString('hex');
    const room = { id, host: c, members: new Set([c]), snapshot: snap, log: [] };
    this.rooms.set(id, room); c.room = room; c.pos = [0, 0, 0];
    c.send({ t: 'opened', room: id });
  }
  invite(c, now) {
    const room = c.room;
    if (!room || room.host !== c) return this.err(c, 'not-host');   // 방 주인만 초대한다
    for (const [k, v] of this.invites) if (v.exp <= now || v.used) this.invites.delete(k);
    if ([...this.invites.values()].filter(v => v.by === c.pid).length >= LIMITS.invitesPerHost) return this.err(c, 'too-many-invites');
    if (this.invites.size >= LIMITS.invitesTotal) return this.err(c, 'server-busy');
    let code; do { code = this.code(); } while (this.invites.has(code));
    this.invites.set(code, { room, exp: now + LIMITS.inviteTtlMs, used: false, by: c.pid });
    c.send({ t: 'invite', code, exp: now + LIMITS.inviteTtlMs });
  }
  join(c, m, now) {
    if (c.room) return this.err(c, 'in-room');
    const code = String(m.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const inv = this.invites.get(code);
    if (!inv) return this.err(c, 'invite-unknown');
    if (inv.used) return this.err(c, 'invite-used');
    if (inv.exp <= now) { this.invites.delete(code); return this.err(c, 'invite-expired'); }
    const room = inv.room;
    if (!this.rooms.has(room.id)) return this.err(c, 'room-closed');
    if (room.members.size >= LIMITS.roomMax) return this.err(c, 'room-full');
    if ([...room.members].some(x => this.blocked(x.pid, c.pid))) return this.err(c, 'blocked');
    inv.used = true;   // 한 번 쓰면 끝 (일회용)
    room.members.add(c); c.room = room; c.pos = [0, 0, 0];
    c.send({ t: 'joined', room: room.id, host: room.host.pid, snapshot: room.snapshot, peers: [...room.members].filter(x => x !== c).map(x => ({ pid: x.pid, pos: x.pos })) });
    this.cast(room, { t: 'peer-in', pid: c.pid }, c);
  }
  move(c, m, now) {
    if (!c.room) return this.err(c, 'no-room');
    const ok = [m.x, m.z, m.f].every(Number.isFinite) && Math.abs(m.x) <= 500 && Math.abs(m.z) <= 500 && Math.abs(m.f) <= 7;
    if (!ok) return this.strike(c, 'bad-move');
    if (!c.b.move.take(now)) return;   // 움직임은 넘치면 조용히 버린다
    c.pos = [m.x, m.z, m.f];
    this.cast(c.room, { t: 'move', pid: c.pid, x: m.x, z: m.z, f: m.f }, c);
  }
  say(c, m, now) {
    if (!c.room) return this.err(c, 'no-room');
    if (!Number.isInteger(m.id) || m.id < 0 || m.id >= PHRASES.length) return this.strike(c, 'bad-phrase');
    if (!c.b.say.take(now)) return this.strike(c, 'rate');
    c.room.log.push({ at: now, pid: c.pid, id: m.id }); if (c.room.log.length > 30) c.room.log.shift();
    this.cast(c.room, { t: 'say', pid: c.pid, id: m.id }, null);
  }
  block(c, m) {
    if (typeof m.pid !== 'string' || !PID.test(m.pid) || m.pid === c.pid) return this.err(c, 'bad-block');
    const why = this.blockStore.add(c.pid, m.pid);
    if (why) return this.err(c, why);
    const room = c.room;
    if (room) {
      const other = [...room.members].find(x => x.pid === m.pid);
      if (other) { if (room.host === c) { this.leave(other); other.send({ t: 'kicked' }); } else { this.leave(c); c.send({ t: 'left' }); } }
    }
    c.send({ t: 'blocked', pid: m.pid });
  }
  unblock(c, m) {
    if (typeof m.pid !== 'string' || !PID.test(m.pid)) return this.err(c, 'bad-block');
    this.blockStore.remove(c.pid, m.pid); c.send({ t: 'unblocked', pid: m.pid });
  }
  report(c, m, now) {
    if (typeof m.pid !== 'string' || !PID.test(m.pid) || !REPORT_REASONS.includes(m.reason)) return this.err(c, 'bad-report');
    // 지금 같은 방에 있는 실제 참가자만 신고할 수 있다
    if (!c.room || m.pid === c.pid || ![...c.room.members].some(x => x.pid === m.pid)) return this.err(c, 'report-not-in-room');
    const key = `${c.pid}>${m.pid}`;
    if (now - (this.reportPair.get(key) || -Infinity) < LIMITS.reportPairCooldownMs) return this.err(c, 'report-too-soon');
    const day = (this.reportDay.get(c.pid) || []).filter(t => now - t < DAY);
    if (day.length >= LIMITS.reportsPerDay) { this.reportDay.set(c.pid, day); return this.err(c, 'report-limit'); }
    day.push(now); this.reportDay.set(c.pid, day); this.reportPair.set(key, now);
    const r = { at: now, by: c.pid, target: m.pid, reason: m.reason, room: c.room.id, recent: c.room.log.slice(-20) };
    this.reportStore.add(r); this.onReport(r);
    c.send({ t: 'reported' });
  }
  // 주기 정리: 만료·사용한 초대 코드, 오래된 방 만들기·신고 기록, 30일 지난 신고를 지운다
  sweep(now = this.now()) {
    for (const [k, v] of this.invites) if (v.exp <= now || v.used || !this.rooms.has(v.room.id)) this.invites.delete(k);
    for (const [k, list] of this.opens) { const keep = list.filter(t => now - t < LIMITS.opensWindowMs); if (keep.length) this.opens.set(k, keep); else this.opens.delete(k); }
    for (const [k, t] of this.reportPair) if (now - t >= LIMITS.reportPairCooldownMs) this.reportPair.delete(k);
    for (const [k, list] of this.reportDay) { const keep = list.filter(t => now - t < DAY); if (keep.length) this.reportDay.set(k, keep); else this.reportDay.delete(k); }
    return { invites: this.invites.size, rooms: this.rooms.size, expiredReports: this.reportStore.prune(now) };
  }
  leave(c) {
    const room = c.room; if (!room) return;
    room.members.delete(c); c.room = null;
    if (room.host === c) {   // 방 주인이 나가면 방을 닫고 초대 코드도 지운다
      this.rooms.delete(room.id);
      for (const [k, v] of this.invites) if (v.room === room) this.invites.delete(k);
      for (const x of room.members) { x.room = null; x.send({ t: 'room-closed' }); }
      room.members.clear();
    } else this.cast(room, { t: 'peer-out', pid: c.pid }, null);
  }
  disconnect(c) { this.leave(c); }
  cast(room, msg, except) { for (const x of room.members) if (x !== except) x.send(msg); }
}
module.exports = { Hub, signGuardian, verifyGuardian, Bucket };
