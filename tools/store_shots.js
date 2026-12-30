// 구글 플레이용 휴대폰 스크린샷(1080x1920) 만들기: 화면 없는 크롬으로 실제 게임을 열어 장면별로 찍는다.
// 추가 설치 없음(크롬 + Node 22 이상의 내장 WebSocket). 결과: docs/store-screenshots/play_*.png
// 실행: node tools/store_shots.js   (크롬 위치가 다르면 CHROME=크롬경로)
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawn } = require('node:child_process');
const www = path.join(__dirname, '..', 'www'), out = path.join(__dirname, '..', 'docs', 'store-screenshots');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => fs.existsSync(p));
if (!chrome) { console.log('크롬을 찾지 못했어요 (CHROME 환경변수로 지정)'); process.exit(1); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  const file = path.join(www, rel);
  if (rel === '__feature') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); return res.end(FEATURE); }
  if (!file.startsWith(www) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  // 촬영용 창구: 게임 코드는 함수 안에 있어 밖에서 부를 수 없으므로, 찍는 동안만 보내는 화면에 한 줄을 끼운다 (www 파일은 그대로)
  if (rel === 'index.html') {
    const h = fs.readFileSync(file, 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replace('\nfunction openRunner() {', '\nwindow.__shot = s => { eval(s); return "ok"; };\nfunction openRunner() {');
    res.writeHead(200, { 'Content-Type': TYPES['.html'] }); return res.end(h);
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});

const pup = (n, x, h, y = 0) => `<img src="assets/characters/${n}.png" style="left:${x}px;height:${h}px;bottom:${y}px">`;
const FEATURE = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Jua;src:url(fonts/Jua-Regular.woff2)}@font-face{font-family:GD;src:url(fonts/GowunDodum-Regular.woff2)}
*{margin:0}body{width:1024px;height:500px;overflow:hidden;position:relative;background:linear-gradient(#cfeeff 0 66%,#a9dc9b 66%);color:#33405c}
h1{position:absolute;left:54px;top:70px;font:72px/1.08 Jua}h1 b{font-weight:400;color:#e4573d}p{position:absolute;left:58px;top:246px;font:27px/1.4 GD;font-weight:700}
img{position:absolute;filter:drop-shadow(0 8px 5px rgba(40,70,40,.28))}</style><h1>말랑 <b>영어</b><br>펫하우스</h1><p>강아지를 키우며 영어를 배워요</p>
${pup('dog_2_happy', 440, 250, 118)}${pup('dog_3_happy', 752, 240, 122)}${pup('dog_1_happy', 380, 250, 14)}${pup('dog_4_happy', 790, 240, 10)}${pup('dog_6_happy', 545, 330, 24)}`;

// 보기 좋은 시험용 저장: 다 자란 강아지 친구들, 코인, 새 소식·보호자 안내 창 없음. 그림은 모두 실제 게임 화면이다
const DOGS = [['puppy', '멍실이'], ['fox', '노을이'], ['bear', '포근이'], ['bunny', '몽글이'], ['dragon', '꼬미'], ['kitten', '나비']];
const SAVE = { v: 1, coins: 320, sound: false, music: false, active: 0, newsSeen: '99', tut: { step: 'done', old: true }, story: { i: 6, prog: 1 }, eng: { stage: 1 },
  parent: { limit: 60, breakEvery: 30, bedtime: false },
  pets: DOGS.map(([sp, name]) => ({ sp, name, level: 12, xp: 60, hunger: 96, fun: 97, clean: 98, energy: 95, hat: null, asleep: false, hatched: true, taps: 12 })),
  hats: ['ribbon', 'crown'], rooms: ['mint'], room: 'mint', lastTick: Date.now() };
const only = process.argv.slice(2);   // 예: node tools/store_shots.js home toy (고른 장면만)

server.listen(0, '127.0.0.1', async () => {
  const url = `http://127.0.0.1:${server.address().port}/index.html`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'malang-shots-'));
  const cp = spawn(chrome, ['--headless=new', '--no-sandbox', ...(process.platform === 'win32' && !process.env.SOFT ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--hide-scrollbars', '--mute-audio', `--user-data-dir=${dir}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) { await sleep(150); try { port = +fs.readFileSync(path.join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) {} }
  const finish = code => { try { cp.kill(); } catch (e) {} server.close(); setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} process.exit(code); }, 500); };
  if (!port) { console.log('크롬 디버그 연결 실패'); return finish(1); }
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const wait = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } };
  const cdp = (method, params = {}) => new Promise(r => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : r; };
  const shot = async name => {
    const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); console.log('찍음', name);
  };
  try {
    await cdp('Page.enable'); await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 432, height: 768, deviceScaleFactor: 2.5, mobile: true });   // 1080x1920
    // 게임 스크립트보다 먼저 저장을 넣는다 (새로고침하면 게임이 지금 상태를 저장해 덮어쓰므로)
    // 언제 찍어도 낮 2시 화면이 되게 시계를 맞춘다
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const R = Date, t = new R(); t.setHours(14, 0, 0, 0); const off = t - R.now(); window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off); } static now() { return R.now() + off; } }; })();
      try { const s = ${JSON.stringify(SAVE)}; s.lastTick = Date.now(); s.active = +new URLSearchParams(location.search).get('pet') || 0; localStorage.setItem('malang-pet-house-v1', JSON.stringify(s)); } catch (e) {}` });
    // 장면: [파일 이름, 강아지, 준비 코드, 기다릴 시간, (이어서 할 코드, 기다릴 시간)]. 장면마다 새로 켜서 서로 영향이 없게 한다
    const scenes = [
      ['home', 'puppy', "say('같이 놀자! Let’s play!', 60000); setMood('happy', 60000)", 3500],
      ['toy', 'fox', "openToy()", 2500, "document.head.insertAdjacentHTML('beforeend', '<style>#bubble{visibility:hidden}</style>'); toyThrow(.3, 1.4)", 3000],
      ['lesson', 'bear', "engLesson(0, ENG[0].units[2])", 2500],
      ['village', 'dragon', "document.querySelector('#roomTabs [data-go=\"door\"]').click()", 7000, "World.goVillage('plaza', true, () => patPet())", 7500],
      ['course', 'kitten', "playMade('day')", 4000],
      ['friends', 'puppy', "openDex()", 1500],
      ['shop', 'bunny', "openShop('hat')", 1500],
      ['parent', 'bear', "openParent()", 1500]
    ];
    for (const [i, [name, sp, run, ms, then, ms2]] of scenes.entries()) {
      if (only.length && !only.includes(name)) continue;
      await cdp('Page.navigate', { url: `${url}?pet=${DOGS.findIndex(d => d[0] === sp)}` }); await sleep(5500);
      const go = async code => { const r = await js(`(() => { try { return __shot(${JSON.stringify(code)}); } catch (e) { return String(e); } })()`); if (r !== 'ok') { console.log('장면 오류', name, r); process.exitCode = 1; } };
      await go(run); await sleep(ms); if (then) { await go(then); await sleep(ms2); }
      await shot(`play_${i + 1}_${name}`);
    }
    // 대표 그림(1024x500): 게임 글꼴과 게임 안 강아지 사진만 쓴다
    if (!only.length || only.includes('feature')) {
      await cdp('Emulation.setDeviceMetricsOverride', { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false });
      await cdp('Page.navigate', { url: url.replace('index.html', '__feature') }); await sleep(1500); await js('document.fonts.ready.then(() => 1)');
      await shot('play_feature_1024x500');
    }
    console.log('완료 →', out); finish(0);
  } catch (e) { console.log('실패', e && e.message); finish(1); }
});
