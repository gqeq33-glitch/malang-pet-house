'use strict';
// 운영 기록 저장소. 파일을 정하지 않으면 메모리에만 두고, 서버를 다시 켜면 사라진다.
// 파일 쓰기는 임시 파일에 쓴 뒤 이름을 바꿔(원자적 교체) 중간에 꺼져도 깨진 파일이 남지 않게 한다. 쓰기 오류는 세어 두고 게임 진행은 막지 않는다.
const nodeFs = require('node:fs');
const { LIMITS, REPORT_RETENTION_DAYS, REPORT_FILE_MAX_BYTES, REPORT_FILE_MAX_LINES } = require('./protocol');
const PID = /^[A-Za-z0-9_-]{6,40}$/;
const DAY = 24 * 3600 * 1000;

function atomicWrite(fs, file, text) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

// 차단: 서버를 다시 켜도 유지한다 (BLOCK_FILE). 한 사람 100명, 전체 1만 명까지. 풀면(unblock) 파일에서도 지운다
class BlockStore {
  constructor({ file = '', fs = nodeFs } = {}) {
    this.file = file; this.fs = fs; this.map = new Map(); this.errors = 0; this.total = 0;
    if (file) this.load();
  }
  load() {
    let raw;
    try { raw = this.fs.readFileSync(this.file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') this.errors++; return; }
    try {
      const d = JSON.parse(raw);
      if (!d || d.v !== 1 || typeof d.blocks !== 'object' || Array.isArray(d.blocks)) throw new Error('shape');
      for (const [a, list] of Object.entries(d.blocks)) {
        if (!PID.test(a) || !Array.isArray(list)) continue;
        for (const b of list.slice(0, LIMITS.blocksPerUser)) if (typeof b === 'string' && PID.test(b) && b !== a && this.total < LIMITS.blocksTotal) { if (!this.map.has(a)) this.map.set(a, new Set()); if (!this.map.get(a).has(b)) { this.map.get(a).add(b); this.total++; } }
      }
    } catch (e) {   // 깨진 파일은 옆에 남겨 두고(운영자 확인용) 빈 목록으로 시작한다
      this.errors++; try { this.fs.renameSync(this.file, `${this.file}.bad-${Date.now()}`); } catch (e2) {}
    }
  }
  save() {
    if (!this.file) return true;
    const blocks = {}; for (const [a, set] of this.map) if (set.size) blocks[a] = [...set];
    try { atomicWrite(this.fs, this.file, JSON.stringify({ v: 1, blocks })); return true; } catch (e) { this.errors++; return false; }
  }
  has(a, b) { return !!((this.map.get(a) && this.map.get(a).has(b)) || (this.map.get(b) && this.map.get(b).has(a))); }
  add(a, b) {
    const set = this.map.get(a) || new Set();
    if (set.has(b)) return '';
    if (set.size >= LIMITS.blocksPerUser) return 'too-many-blocks';
    if (this.total >= LIMITS.blocksTotal) return 'server-busy';
    set.add(b); this.map.set(a, set); this.total++; this.save(); return '';
  }
  remove(a, b) {
    const set = this.map.get(a); if (!set || !set.has(b)) return false;
    set.delete(b); this.total--; if (!set.size) this.map.delete(a); this.save(); return true;
  }
  list(a) { return [...(this.map.get(a) || [])]; }
}

// 신고: 기록한 날부터 30일이 지나면 자동으로 지운다. 메모리는 최근 1,000건, 파일(REPORT_FILE)은 최대 5MB·5,000건
class ReportStore {
  constructor({ file = '', fs = nodeFs, now = Date.now } = {}) {
    this.file = file; this.fs = fs; this.now = now; this.items = []; this.errors = 0; this.fileLines = 0;
    if (file) this.load();
  }
  get retentionMs() { return REPORT_RETENTION_DAYS * DAY; }
  load() {
    let raw;
    try { raw = this.fs.readFileSync(this.file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') this.errors++; return; }
    const cut = this.now() - this.retentionMs;
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      try { const r = JSON.parse(line); if (r && Number.isFinite(r.at) && r.at >= cut) this.items.push(r); } catch (e) { /* 깨진 줄은 버린다 */ }
    }
    this.items = this.items.slice(-REPORT_FILE_MAX_LINES);
    this.rewrite();   // 시작할 때 만료·깨진 줄을 정리한다
  }
  rewrite() {
    if (!this.file) return true;
    let lines = this.items.map(r => JSON.stringify(r));
    while (lines.length && Buffer.byteLength(lines.join('\n')) > REPORT_FILE_MAX_BYTES) lines.shift();   // 너무 크면 오래된 것부터 뺀다
    try { atomicWrite(this.fs, this.file, lines.length ? lines.join('\n') + '\n' : ''); this.fileLines = lines.length; return true; } catch (e) { this.errors++; return false; }
  }
  add(r) {
    this.items.push(r);
    if (this.items.length > Math.max(LIMITS.reportsMem, REPORT_FILE_MAX_LINES)) this.items.shift();
    if (!this.file) { if (this.items.length > LIMITS.reportsMem) this.items.shift(); return true; }
    try {
      this.fs.appendFileSync(this.file, JSON.stringify(r) + '\n', { mode: 0o600 }); this.fileLines++;
      const st = this.fs.statSync(this.file);
      // 파일 줄 수와 크기를 세어 넘치면 오래된 것부터 정리한다
      if (st.size > REPORT_FILE_MAX_BYTES || this.fileLines > REPORT_FILE_MAX_LINES) { this.items = this.items.slice(-REPORT_FILE_MAX_LINES); this.rewrite(); }
      return true;
    } catch (e) { this.errors++; return false; }   // 저장 실패: 메모리에는 남기고 오류 수를 센다 (운영 점검용)
  }
  prune(now = this.now()) {
    const cut = now - this.retentionMs, before = this.items.length;
    this.items = this.items.filter(r => r.at >= cut);
    if (this.items.length !== before) this.rewrite();
    return before - this.items.length;
  }
  list() { return this.items.slice(); }
}
module.exports = { BlockStore, ReportStore, atomicWrite };
