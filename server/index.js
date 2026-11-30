'use strict';
// 말랑 펫하우스 비공개 방 서버 (WSS 전용). 게임은 이 서버 없이도 오프라인으로 그대로 돈다.
// 실행: TLS_KEY=키경로 TLS_CERT=인증서경로 SERVER_SECRET=비밀값 ALLOWED_ORIGINS=https://게임주소 node index.js
// 비밀값과 인증서는 환경 변수로만 받는다 (게임 파일·저장소에 넣지 않는다).
const fs = require('node:fs'), http = require('node:http'), https = require('node:https');
const { WebSocketServer } = require('ws');
const { Hub } = require('./src/hub');
const { LIMITS } = require('./src/protocol');

function start(opt = {}) {
  const insecureTest = !!opt.insecureTest;
  if (!opt.tls && !insecureTest) throw new Error('TLS(WSS) 설정이 없어 서버를 켜지 않았어요. TLS_KEY와 TLS_CERT를 정해 주세요.');
  if (insecureTest && process.env.MALANG_TEST !== '1') throw new Error('시험용 평문 모드는 MALANG_TEST=1일 때만 쓸 수 있어요.');
  const origins = opt.allowedOrigins || [];
  const hub = new Hub({ secret: opt.secret, now: opt.now, onReport: opt.onReport });
  const server = opt.tls ? https.createServer({ key: opt.tls.key, cert: opt.tls.cert }) : http.createServer();
  server.on('request', (req, res) => { res.writeHead(404); res.end(); });   // 웹 페이지는 주지 않는다
  const wss = new WebSocketServer({
    server, maxPayload: LIMITS.msgBytes,
    verifyClient: info => insecureTest ? true : origins.includes(info.origin)   // 정해진 게임 주소에서만
  });
  wss.on('connection', ws => {
    ws.alive = true; ws.on('pong', () => { ws.alive = true; });
    const c = hub.connect(msg => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); }, () => ws.close(1008));
    ws.on('message', (data, isBinary) => hub.handle(c, isBinary ? null : data.toString()));
    ws.on('close', () => hub.disconnect(c));
    ws.on('error', () => {});
  });
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 30000);
  return new Promise(resolve => server.listen(opt.port || 0, insecureTest ? '127.0.0.1' : opt.host, () => resolve({
    hub, port: server.address().port,
    close: () => new Promise(r => { clearInterval(beat); for (const ws of wss.clients) ws.terminate(); wss.close(); server.close(() => r()); })
  })));
}
module.exports = { start };

if (require.main === module) {
  const e = process.env;
  if (!e.SERVER_SECRET || e.SERVER_SECRET.length < 32) { console.error('SERVER_SECRET(32자 이상)을 환경 변수로 정해 주세요.'); process.exit(1); }
  if (!e.ALLOWED_ORIGINS) { console.error('ALLOWED_ORIGINS(게임 주소)를 정해 주세요. 예: https://example.github.io'); process.exit(1); }
  const reportFile = e.REPORT_FILE;   // 신고는 운영 담당자가 볼 수 있게 파일에 한 줄씩 남긴다
  start({
    port: +e.PORT || 8443, host: e.HOST || '0.0.0.0', secret: e.SERVER_SECRET,
    tls: { key: fs.readFileSync(e.TLS_KEY), cert: fs.readFileSync(e.TLS_CERT) },
    allowedOrigins: e.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean),
    onReport: r => { if (reportFile) fs.appendFile(reportFile, JSON.stringify(r) + '\n', () => {}); }
  }).then(s => console.log(`말랑 방 서버: wss://…:${s.port}`));
}
