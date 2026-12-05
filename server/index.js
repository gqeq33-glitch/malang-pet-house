'use strict';
// 말랑 펫하우스 비공개 방 서버 (WSS 전용). 게임은 이 서버 없이도 오프라인으로 그대로 돈다.
// 실행: TLS_KEY=키경로 TLS_CERT=인증서경로 SERVER_SECRET=비밀값 ALLOWED_ORIGINS=https://게임주소 [REPORT_FILE=신고파일] [BLOCK_FILE=차단파일] node index.js
// 비밀값과 인증서는 환경 변수로만 받는다 (게임 파일·저장소에 넣지 않는다).
const fs = require('node:fs'), http = require('node:http'), https = require('node:https');
const { WebSocketServer } = require('ws');
const { Hub } = require('./src/hub');
const { LIMITS } = require('./src/protocol');
const { BlockStore, ReportStore } = require('./src/stores');

function start(opt = {}) {
  const insecureTest = !!opt.insecureTest;
  if (!opt.tls && !insecureTest) throw new Error('TLS(WSS) 설정이 없어 서버를 켜지 않았어요. TLS_KEY와 TLS_CERT를 정해 주세요.');
  if (insecureTest && process.env.MALANG_TEST !== '1') throw new Error('시험용 평문 모드는 MALANG_TEST=1일 때만 쓸 수 있어요.');
  const origins = opt.allowedOrigins || [];
  const now = opt.now || Date.now;
  // 차단은 BLOCK_FILE을 정하면 재시작 뒤에도 유지, 신고는 REPORT_FILE에 기록 후 30일 보관 (정하지 않으면 메모리에만)
  const hub = new Hub({ secret: opt.secret, now, onReport: opt.onReport,
    blockStore: new BlockStore({ file: opt.blockFile || '' }), reportStore: new ReportStore({ file: opt.reportFile || '', now }) });
  const perIp = new Map(); let conns = 0;
  const server = opt.tls ? https.createServer({ key: opt.tls.key, cert: opt.tls.cert }) : http.createServer();
  server.on('request', (req, res) => { res.writeHead(404); res.end(); });   // 웹 페이지는 주지 않는다
  const wss = new WebSocketServer({
    server, maxPayload: LIMITS.msgBytes,
    verifyClient: info => insecureTest ? true : origins.includes(info.origin)   // 정해진 게임 주소에서만
  });
  const connTotal = opt.connTotal || LIMITS.connTotal, connPerIp = opt.connPerIp || LIMITS.connPerIp;
  wss.on('connection', (ws, req) => {
    // 접속 수 상한: 서버 전체 300, 같은 주소 8
    const ip = (req && req.socket && req.socket.remoteAddress) || '?';
    if (conns >= connTotal || (perIp.get(ip) || 0) >= connPerIp) { ws.close(1013, 'busy'); return; }
    conns++; perIp.set(ip, (perIp.get(ip) || 0) + 1);
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    const c = hub.connect(msg => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }, () => ws.close(1008));
    ws.on('message', (data, isBinary) => hub.handle(c, isBinary ? null : data.toString()));
    ws.on('close', () => { hub.disconnect(c); conns--; const n = (perIp.get(ip) || 1) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip); });
    ws.on('error', () => {});
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 30000);
  const sweep = setInterval(() => hub.sweep(), LIMITS.sweepMs);   // 만료 초대·오래된 기록·30일 지난 신고 정리
  return new Promise(resolve => server.listen(opt.port || 0, insecureTest ? '127.0.0.1' : opt.host, () => resolve({
    hub, port: server.address().port, stats: () => ({ conns, ips: perIp.size }),
    close: () => new Promise(r => { clearInterval(beat); clearInterval(sweep); for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(() => r()); })
  })));
}
module.exports = { start };

if (require.main === module) {
  const e = process.env;
  if (!e.SERVER_SECRET || e.SERVER_SECRET.length < 32) { console.error('SERVER_SECRET(32자 이상)을 환경 변수로 정해 주세요.'); process.exit(1); }
  if (!e.ALLOWED_ORIGINS) { console.error('ALLOWED_ORIGINS(게임 주소)를 정해 주세요. 예: https://example.github.io'); process.exit(1); }
  start({
    port: +e.PORT || 8443, host: e.HOST || '0.0.0.0', secret: e.SERVER_SECRET,
    tls: { key: fs.readFileSync(e.TLS_KEY), cert: fs.readFileSync(e.TLS_CERT) },
    allowedOrigins: e.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean),
    reportFile: e.REPORT_FILE || '', blockFile: e.BLOCK_FILE || ''   // 신고는 운영 담당자가 보고, 기록 후 30일 지나면 자동 삭제
  }).then(s => console.log(`말랑 방 서버: wss://…:${s.port}`));
}
