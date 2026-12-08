// 크롬 원격 조종(DevTools 프로토콜) 아주 작은 클라이언트. 추가 설치 없이 Node 내장 WebSocket만 쓴다 (Node 22 이상).
// 페이지의 CSP(unsafe-eval 없음)는 DevTools에서 보내는 Runtime.evaluate를 막지 않으므로 화면 점검에 쓸 수 있다.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');

const CHROME_PATHS = ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'];
const findChrome = () => process.env.CHROME || CHROME_PATHS.find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });

class Page {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.wait = new Map(); this.handlers = [];
    ws.addEventListener('message', ev => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
      if (m.id && this.wait.has(m.id)) { const w = this.wait.get(m.id); this.wait.delete(m.id); clearTimeout(w.t); m.error ? w.rej(new Error(m.error.message)) : w.res(m.result); }
      else if (m.method) this.handlers.forEach(h => h(m.method, m.params || {}));
    });
    ws.addEventListener('close', () => { for (const w of this.wait.values()) { clearTimeout(w.t); w.rej(new Error('크롬 연결이 끊겼어요')); } this.wait.clear(); });
  }
  send(method, params = {}, timeout = 20000) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.wait.delete(id); rej(new Error(`응답 없음(${timeout / 1000}초): ${method}`)); }, timeout);
      this.wait.set(id, { res, rej, t });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(fn) { this.handlers.push(fn); }
  // 페이지 안에서 식을 계산한다. 예외가 나면 Error로 던진다
  async eval(expr, timeout = 15000) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, timeout }, timeout + 3000);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  }
}

async function launch({ width, height, mobile }) {
  const chrome = findChrome();
  if (!chrome) throw new Error('크롬을 찾지 못했어요 (CHROME 환경변수로 경로 지정)');
  const port = await freePort();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malang-manager-'));
  const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-first-run', '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, `--window-size=${width},${height}`, 'about:blank'];
  const proc = spawn(chrome, args, { stdio: 'ignore' });
  let list = null;
  for (let i = 0; i < 60 && !list; i++) {
    await sleep(250);
    try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); const j = await r.json(); if (j.some(t => t.type === 'page')) list = j; } catch (e) {}
  }
  if (!list) { proc.kill(); throw new Error('크롬이 켜지지 않았어요'); }
  const target = list.find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', () => rej(new Error('크롬 연결 실패')), { once: true }); });
  const page = new Page(ws);
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Log.enable'); await page.send('Network.enable'); await page.send('Inspector.enable').catch(() => {});
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
  if (mobile) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const close = async () => {
    try { ws.close(); } catch (e) {}
    try { proc.kill(); } catch (e) {}
    await sleep(400);
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  };
  return { page, close };
}

module.exports = { launch, findChrome, sleep };
