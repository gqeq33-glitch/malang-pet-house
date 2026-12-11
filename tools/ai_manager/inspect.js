// AI 매니저 1단계: 게임을 실제로 실행해서 눌러 보고 문제를 모은다. 무료(외부 서비스·API를 부르지 않음).
// 크롬을 화면 없이 켜서 진짜 마우스 클릭·키 입력으로 첫 펫 고르기 → 집 → 마을 → 점프 코스 → 영어 → 설정·소리 → 내 땅을 돌아다닌다.
// 모으는 것: 자바스크립트 오류·예외, 콘솔 오류, 못 불러온 파일(404), 멈춤(응답 없음·화면 갱신 멈춤), 빈 화면, 누를 수 없는 버튼.
// 실행: npm run manager            → 보고서 reports/ai_manager/latest.md (+ 날짜별 사본, 화면 사진 reports/ai_manager/shots/)
//       npm run manager -- --quick → PC 화면 한 번만
// 결과: 🟢 통과 · 🟡 확인 필요 · 🔴 고쳐야 함. 🔴가 하나라도 있으면 종료 코드 1.
// 2단계(고치기·시험·로컬 커밋)는 Claude 예약 작업이 이 보고서를 읽고 한다 (docs/AI_매니저.md).
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { launch, sleep } = require('./cdp');

const root = path.resolve(__dirname, '..', '..');
const www = process.env.SMOKE_WWW ? path.resolve(process.env.SMOKE_WWW) : path.join(root, 'www');
const outDir = process.env.MANAGER_OUT ? path.resolve(process.env.MANAGER_OUT) : path.join(root, 'reports', 'ai_manager');   // 시험용으로 다른 곳에 쓸 수 있음
const shotDir = path.join(outDir, 'shots');
const QUICK = process.argv.includes('--quick');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const ICON = { ok: '🟢', warn: '🟡', fail: '🔴' };

// ---------- 게임 파일을 내주는 작은 서버 (smoke_test.js와 같은 방식) ----------
function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.join(www, rel);
    if (!file.startsWith(www) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// ---------- 한 번의 점검(화면 크기 하나) ----------
async function inspect(base, vp) {
  const { page, close } = await launch(vp);
  const problems = [];   // 아직 어느 단계에도 붙지 않은 문제들
  const add = (kind, text, where) => problems.push({ kind, text: String(text).slice(0, 600), where: where || '' });
  page.on((m, p) => {
    if (m === 'Runtime.exceptionThrown') {
      const d = p.exceptionDetails || {}, desc = (d.exception && d.exception.description) || d.text || '예외';
      const fr = (d.stackTrace && d.stackTrace.callFrames && d.stackTrace.callFrames[0]) || null;
      add('예외', desc, fr ? `${path.basename(fr.url || '')}:${fr.lineNumber + 1}:${fr.columnNumber + 1} (${fr.functionName || '익명'})` : (d.url ? `${path.basename(d.url)}:${(d.lineNumber || 0) + 1}` : ''));
    } else if (m === 'Runtime.consoleAPICalled' && (p.type === 'error' || p.type === 'assert')) {
      const text = (p.args || []).map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(' ');
      const fr = p.stackTrace && p.stackTrace.callFrames && p.stackTrace.callFrames[0];
      add('콘솔 오류', text, fr ? `${path.basename(fr.url || '')}:${fr.lineNumber + 1} (${fr.functionName || '익명'})` : '');
    } else if (m === 'Log.entryAdded' && p.entry && p.entry.level === 'error' && p.entry.source !== 'network') {
      add('브라우저 경고', p.entry.text, p.entry.url ? path.basename(p.entry.url) : '');
    } else if (m === 'Network.responseReceived' && p.response && p.response.status >= 400) {
      add('파일 없음', `${p.response.status} ${p.response.url.replace(base, '')}`);
    } else if (m === 'Network.loadingFailed' && !p.canceled && p.errorText !== 'net::ERR_ABORTED') {
      add('불러오기 실패', p.errorText);
    } else if (m === 'Inspector.targetCrashed') {
      add('탭 멈춤', '크롬 탭이 죽었어요 (메모리 부족 또는 그래픽 오류)');
    }
  });

  const steps = [];
  let shotNo = 0;
  const tag = `${vp.name}`;

  // ----- 조작 도우미 -----
  const ev = (expr, t) => page.eval(expr, t);
  const exists = sel => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); })()`);
  // 진짜 마우스로 누른다. 다른 창에 가려졌으면 알려 주고, 그래도 눌러서 다음으로 넘어간다
  async function click(sel, note) {
    // 창이 미끄러져 올라오는 중이면 위치가 바뀌므로, 버튼 자리가 멈출 때까지 잠깐 기다린다
    const pos = () => ev(`(() => { const all = [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.getClientRects().length); const e = all[all.length - 1]; if (!e) return ''; const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); })()`);
    for (let i = 0, prev = await pos(); i < 15; i++) { await sleep(120); const cur = await pos(); if (cur === prev) break; prev = cur; }
    const info = await ev(`(() => {
      const all = [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
      const e = all[all.length - 1];   // 같은 선택자가 여럿이면 가장 위(나중)에 그려진 것
      if (!e) return { ok: false, why: 'none' };
      if (e.disabled) return { ok: false, why: 'disabled' };
      e.scrollIntoView({ block: 'center', inline: 'center' });
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      const covered = !(top && (top === e || e.contains(top)));
      return { ok: true, x, y, covered, coverBy: covered && top ? (top.id ? '#' + top.id : top.className ? '.' + String(top.className).split(' ')[0] : top.tagName) : '' };
    })()`);
    if (!info.ok) throw new Error(`버튼을 누를 수 없어요: ${note || sel} (${info.why === 'none' ? '화면에 없음' : '눌리지 않게 막혀 있음'})`);
    if (info.covered) {
      add('가려진 버튼', `${note || sel} 버튼이 ${info.coverBy}에 가려져 손가락으로 누를 수 없어요`);
      await ev(`(() => { const all = [...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.getClientRects().length); all[all.length - 1].click(); })()`);
    } else {
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: info.x, y: info.y, button: 'left', clickCount: 1 });
    }
    await sleep(350);
  }
  const KEYS = { Enter: [13, 'Enter', '\r'], ' ': [32, 'Space', ' '], ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'], Escape: [27, 'Escape'], w: [87, 'KeyW', 'w'], d: [68, 'KeyD', 'd'] };
  async function key(k, holdMs = 60) {
    const [vk, code, text] = KEYS[k];
    await page.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, text });
    await sleep(holdMs);
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  }
  async function tapAt(fx, fy) {   // 화면 비율 위치를 누른다
    const { w, h } = await ev('({ w: innerWidth, h: innerHeight })');
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x: w * fx, y: h * fy, button: 'left', clickCount: 1 });
  }
  // 대화창·안내 창이 떠 있으면 닫는다 (점검 흐름을 막지 않게)
  async function settle() {
    for (let i = 0; i < 8; i++) {
      if (await exists('#talk:not([hidden]) #talkSkip')) { await click('#talkSkip', '대화 건너뛰기'); await sleep(300); continue; }
      if (await exists('#talk:not([hidden]) #talkChoices button')) { await click('#talkChoices button', '대화 대답'); await sleep(300); continue; }
      if (await exists('.scrim [data-close]')) { await click('.scrim [data-close]', '창 닫기'); await sleep(300); continue; }
      if (await exists('#game #gHome')) { await click('#game #gHome', '게임 끝 화면 닫기'); await sleep(500); continue; }
      if (await exists('#game #gClose')) { await click('#game #gClose', '게임 그만하기'); await sleep(500); continue; }
      break;
    }
  }
  // 어떤 화면이 뜰 때까지 기다린다 (펫이 문까지 걸어가는 시간 등)
  async function waitFor(sel, ms = 10000) { const end = Date.now() + ms; while (Date.now() < end) { if (await exists(sel)) return true; await sleep(300); } return false; }
  // 멈춤 검사: 페이지가 대답하는지, 1초 동안 화면이 몇 번 다시 그려지는지
  async function health() {
    const t0 = Date.now();
    try {
      const r = await ev(`new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res({ fps: n, boot: !!document.getElementById('bootFail'), text: (document.body.innerText || '').trim().length, canvas: (() => { const c = document.getElementById('world'); return !!(c && c.getClientRects().length && c.width > 0); })() }); }; requestAnimationFrame(f); })`, 8000);
      return { ...r, ms: Date.now() - t0 };
    } catch (e) { return { frozen: true, err: e.message, ms: Date.now() - t0 }; }
  }
  async function shot(name) {
    const file = `${tag}-${String(++shotNo).padStart(2, '0')}-${name.replace(/[^\p{L}\p{N}]+/gu, '_')}.jpg`;
    try {
      const r = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 55 }, 15000);
      const buf = Buffer.from(r.data, 'base64'); fs.writeFileSync(path.join(shotDir, file), buf);
      return { file, bytes: buf.length };
    } catch (e) { return { file: '', bytes: 0 }; }
  }

  // 한 단계를 실행하고 결과를 기록한다
  async function step(name, fn, opt = {}) {
    const t0 = Date.now(); let err = null;
    try { await fn(); } catch (e) { err = e.message; }
    await sleep(opt.wait ?? 900);
    const h = await health();
    const s = await shot(name);
    const found = problems.splice(0);
    const res = { name, ms: Date.now() - t0, status: 'ok', notes: [], problems: found, shot: s.file, fps: h.fps };
    if (err) { res.notes.push(`조작 실패: ${err}`); res.status = opt.optional ? 'warn' : 'fail'; }
    if (h.frozen) { res.notes.push(`멈춤: 페이지가 8초 넘게 대답하지 않아요 (${h.err})`); res.status = 'fail'; }
    else {
      if (h.boot) { res.notes.push('시작 실패 화면(#bootFail)이 떠 있어요'); res.status = 'fail'; }
      if (h.text < 2 && !h.canvas) { res.notes.push('빈 화면: 글자도 3D 화면도 보이지 않아요'); res.status = 'fail'; }
      if (opt.needCanvas && !h.canvas) { res.notes.push('3D 화면(#world)이 보이지 않아요'); res.status = 'fail'; }
      if (h.fps < 2) { res.notes.push(`화면 갱신이 거의 멈췄어요 (1초에 ${h.fps}번)`); if (res.status === 'ok') res.status = 'warn'; }
    }
    // 아주 작은 사진은 거의 한 가지 색(빈 화면)이라는 뜻
    const minBytes = vp.width * vp.height / 80;
    if (s.bytes && s.bytes < minBytes) { res.notes.push(`화면 사진이 너무 단순해요 (${s.bytes}바이트) — 빈 화면일 수 있어요`); if (res.status === 'ok') res.status = 'warn'; }
    for (const p of found) {
      const bad = p.kind === '예외' || p.kind === '탭 멈춤' || p.kind === '파일 없음' || (p.kind === '콘솔 오류' && !/AudioContext|speechSynthesis|autoplay/i.test(p.text));
      if (bad) res.status = 'fail'; else if (res.status === 'ok') res.status = 'warn';
    }
    steps.push(res);
    console.log(`  ${ICON[res.status]} [${tag}] ${name}${res.notes.length ? ' — ' + res.notes.join(' / ') : ''}${found.length ? ` (문제 ${found.length}건)` : ''}`);
    return res;
  }

  // ===== 1부: 처음 하는 아이 =====
  await step('게임 열기', async () => { await page.send('Page.navigate', { url: `${base}/index.html` }); await sleep(2500); if (!(await exists('#startBtn'))) throw new Error('첫 화면의 시작 버튼이 없어요'); }, { wait: 500 });
  await step('펫 고르기', async () => {
    const n = await ev(`document.querySelectorAll('#chips .chip').length`);
    if (!n) throw new Error('고를 수 있는 펫이 없어요');
    await click('#chips .chip:nth-child(2)', '두 번째 펫'); await click('#chips .chip:nth-child(1)', '첫 번째 펫');
    await click('#nameInput', '이름 칸');
    await page.send('Input.insertText', { text: '말랑' });
  }, { wait: 300 });
  await step('시작하기 → 집', async () => {
    await click('#startBtn', '이 아이로 할래요');
    await sleep(1800);
    if (await exists('.scrim [data-hero]')) await click('.scrim [data-hero]', '주인공 고르기');
    await sleep(1500); await settle();
    if (!(await exists('#home'))) throw new Error('집 화면이 뜨지 않았어요');
  }, { needCanvas: true });
  await step('알 깨우기(톡톡)', async () => {
    await click('#world', '3D 화면');
    // 엔터 = 알 톡톡. 깨어나면 바로 멈춘다 (더 누르면 다른 버튼에 초점이 가서 엉뚱한 창이 열릴 수 있음)
    for (let i = 0; i < 12; i++) {
      const st = await ev(`(document.getElementById('stageTxt') || {}).textContent || ''`);
      if (st && st !== '알') break;
      if (await ev(`document.activeElement && document.activeElement.id === 'world'`) === false) await click('#world', '3D 화면');
      await key('Enter'); await sleep(450);
    }
    await sleep(3500);
    // 처음 5분은 놀이 먼저: 알이 깨어나자마자 영어 창(나이 고르기·레슨)이 떠서는 안 된다
    const pushed = await ev(`!!document.querySelector('.scrim [data-age], #game')`);
    await settle();
    if (await ev(`(document.getElementById('stageTxt') || {}).textContent || ''`) === '알') throw new Error('알을 톡톡 두드려도 깨어나지 않았어요');
    if (pushed) throw new Error('알이 깨어나자마자 영어 창이 떴어요 (처음 5분은 펫과 놀이 먼저)');
  }, { needCanvas: true });
  await step('집 방 돌아보기', async () => {
    for (const r of ['kitchen', 'bedroom', 'bath', 'living']) { await click(`#roomTabs [data-go="${r}"]`, `방 ${r}`); await sleep(1300); await settle(); }
  }, { needCanvas: true });
  await step('밥·놀이 메뉴', async () => {
    await click('#actions [data-act="feed"]', '밥'); await sleep(900); await settle();
    await click('#actions [data-act="play"]', '놀이'); await sleep(700);
    if (!(await exists('.scrim [data-game]'))) throw new Error('놀이 메뉴가 열리지 않았어요');
    await settle();
  });
  await step('처음부터 마을로 나가기', async () => {
    await click('#roomTabs [data-go="door"]', '밖으로'); const ok = await waitFor('#villageTabs', 15000); await settle();
    if (!ok) throw new Error('레슨 전에도 마을에 나갈 수 있어야 하는데 15초를 기다려도 마을 메뉴가 보이지 않아요');
    await click('#villageTabs [data-go="home"]', '집으로'); await waitFor('#roomTabs', 15000); await settle();
  }, { needCanvas: true });
  if (vp.short) { await close(); return steps; }

  // ===== 2부: 오래 한 아이 (저장을 바꿔 모든 곳을 연다) =====
  await step('오래 한 저장으로 다시 열기', async () => {
    // 게임은 페이지를 닫을 때 저장을 다시 쓰므로, 새 페이지가 시작될 때(게임 코드보다 먼저) 저장을 바꾼다
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { if (sessionStorage.getItem('mgr-old') === '1') { sessionStorage.removeItem('mgr-old');
      const k = 'malang-pet-house-v1', s = JSON.parse(localStorage.getItem(k) || 'null');
      if (s && s.pets && s.pets.length) { s.tut = { step: 'done', old: true }; s.coins = Math.max(s.coins || 0, 3000);
        s.pets.forEach(p => { p.hatched = true; p.asleep = false; p.energy = 100; p.hunger = 100; p.fun = 100; p.clean = 100; });
        localStorage.setItem(k, JSON.stringify(s)); sessionStorage.setItem('mgr-old-done', '1'); } } } catch (e) {}` });
    await ev(`sessionStorage.setItem('mgr-old', '1')`);
    await page.send('Page.reload'); await sleep(3500); await settle();
    if (await ev(`sessionStorage.getItem('mgr-old-done')`) !== '1') throw new Error('저장을 찾지 못했어요 (1부에서 시작이 안 됐을 수 있어요)');
    if (await ev(`(document.getElementById('stageTxt') || {}).textContent || ''`) === '알') throw new Error('저장을 바꿨는데도 아직 알이에요');
  }, { needCanvas: true });
  await step('마을로 나가기', async () => { await click('#roomTabs [data-go="door"]', '밖으로'); const ok = await waitFor('#villageTabs', 15000); await settle(); if (!ok) throw new Error('15초를 기다려도 마을 메뉴가 보이지 않아요'); }, { needCanvas: true });
  for (const [k, nm] of [['plaza', '광장'], ['bakery', '빵집'], ['library', '도서관'], ['flower', '꽃집'], ['playground', '놀이터'], ['camp', '캠핑장'], ['beach', '해변'], ['meadow', '꽃언덕'], ['garden', '텃밭']]) {
    await step(`마을 ${nm}`, async () => { await settle(); await click(`#villageTabs [data-go="${k}"]`, nm); await sleep(2600); await settle(); }, { needCanvas: true, wait: 400 });
  }
  await step('마을 걷기·점프', async () => { await click('#world', '3D 화면'); await key('ArrowUp', 900); await key('ArrowRight', 600); await key(' '); await sleep(600); await settle(); }, { needCanvas: true });
  await step('점프 코스 고르기', async () => {
    await click('#villageTabs [data-go="portal"]', '점프 코스'); await sleep(4500);
    if (!(await exists('.scrim [data-stage]'))) throw new Error('점프 코스 고르기 창이 열리지 않았어요');
  });
  await step('점프 코스 1단계 달리기', async () => {
    await click('.scrim [data-stage="0"]', '1단계'); await sleep(2500);
    if (!(await exists('.obby-ui'))) throw new Error('점프 코스 화면(.obby-ui)이 뜨지 않았어요');
    await click('#world', '3D 화면');
    for (let i = 0; i < 6; i++) { await key('w', 500); await key(' '); }
    await sleep(800);
  }, { needCanvas: true });
  await step('점프 코스 나가기', async () => {
    if (await exists('#obExit')) await click('#obExit', '나가기');
    await sleep(1500); await settle();
    if (await exists('#obHome')) await click('#obHome', '마을로');
    await sleep(2500); await settle();
  }, { needCanvas: true });
  await step('말랑 영어 열기', async () => {
    await click('#actions [data-act="play"]', '놀이'); await click('.scrim [data-game="english"]', '말랑 영어'); await sleep(700);
    if (await exists('.scrim [data-age]')) { await click('.scrim [data-age]', '나이 고르기'); await sleep(900); }
    if (!(await exists('.scrim #hubToday'))) throw new Error('영어 지도(오늘의 영어 모험)가 열리지 않았어요');
  });
  await step('영어 레슨 몇 문제', async () => {
    await click('.scrim #hubToday', '오늘의 영어 모험'); await sleep(1200);
    for (let i = 0; i < 6; i++) {
      if (await exists('.scrim #eNext')) await click('.scrim #eNext', '다음');
      else if (await exists('.scrim .sheet-body [data-a], .scrim .sheet-body .eg-opt, .scrim .sheet-body .opt')) await click('.scrim .sheet-body [data-a], .scrim .sheet-body .eg-opt, .scrim .sheet-body .opt', '보기 하나');
      await sleep(900);
    }
    await settle();
  }, { optional: true });
  await step('영어 게임 목록·한 게임', async () => {
    await click('#actions [data-act="play"]', '놀이'); await click('.scrim [data-game="enggames"]', '영어 게임'); await sleep(700);
    const n = await ev(`document.querySelectorAll('.scrim [data-eg]').length`);
    if (!n) throw new Error('영어 게임 목록이 비어 있어요');
    await click('.scrim [data-eg]', '첫 영어 게임'); await sleep(1500);
    if (await exists('#gStart')) { await click('#gStart', '시작'); await sleep(1500); }
    if (await exists('#gClose')) await click('#gClose', '그만하기');
    await sleep(800); await settle();
  });
  await step('설정 열기', async () => { await click('#settingsBtn', '설정'); await sleep(600); if (!(await exists('#setSoundTest'))) throw new Error('설정 창이 열리지 않았어요'); });
  await step('소리 들어 보기', async () => {
    await click('#setSoundTest', '소리 들어 보기'); await sleep(600);
    const n = await ev(`document.querySelectorAll('.scrim [data-tune]').length`);
    if (!n) throw new Error('곡 목록이 비어 있어요');
    for (let i = 1; i <= Math.min(n, 4); i++) { await click(`.scrim [data-tune]:nth-of-type(${i})`, `곡 ${i}`); await sleep(500); }
    if (await exists('.scrim [data-fx]')) await click('.scrim [data-fx]', '효과음');
    await click('#sndBack', '설정으로'); await sleep(500); await settle();
  });
  await step('상점·친구들', async () => {
    await click('#actions [data-act="shop"]', '상점'); await sleep(600); await settle();
    await click('#actions [data-act="dex"]', '친구들'); await sleep(600); await settle();
  });
  await step('오늘의 모험 길', async () => {
    await click('#roadBtn', '오늘의 모험 길'); await sleep(600);
    if ((await ev(`document.querySelectorAll('.scrim .road .rd-stop').length`)) !== 5) throw new Error('모험 길 창에 들를 곳 4개와 보물 상자가 보이지 않아요');
    if (await exists('.scrim .sheet-body > [data-road]')) { await click('.scrim .sheet-body > [data-road]', '다음 곳 가기'); await sleep(3000); }
    await settle(); await sleep(1500); await settle();   // 집으로 돌아간 뒤 늦게 열리는 밥 창까지 닫는다
  });
  await step('내 땅으로', async () => {
    if (await exists('#villageTabs [data-go="myland"]')) await click('#villageTabs [data-go="myland"]', '내 땅');
    else await click('#roomTabs [data-go="land"]', '내 땅');
    await sleep(4000); await settle();
    if (!(await exists('#landTabs'))) throw new Error('내 땅 메뉴가 보이지 않아요');
  }, { needCanvas: true });
  await step('땅 꾸미기(짓기)', async () => {
    await click('#landTabs [data-land="build"]', '짓기'); await sleep(700);
    const n = await ev(`document.querySelectorAll('.scrim [data-lb]:not([disabled])').length`);
    if (!n) throw new Error('놓을 수 있는 물건이 없어요');
    await click('.scrim [data-lb]:not([disabled])', '첫 물건'); await sleep(600);
    await tapAt(0.5, 0.55); await sleep(700);
    if (await exists('#bRot')) await click('#bRot', '돌리기');
    if (await exists('#bOk')) await click('#bOk', '놓기');
    await sleep(700);
    if (await exists('#bEnd')) await click('#bEnd', '그만');
  }, { needCanvas: true });
  await step('땅 치우기·되돌리기·진행', async () => {
    await click('#landTabs [data-land="remove"]', '치우기'); await sleep(500);
    if (await exists('#bEnd')) await click('#bEnd', '그만');
    await click('#landTabs [data-land="undo"]', '되돌리기'); await sleep(500);
    await click('#landTabs [data-land="progress"]', '진행'); await sleep(600); await settle();
  });
  await step('집으로 돌아오기', async () => { await click('#landTabs [data-land="home"]', '집으로'); await sleep(3500); await settle(); if (!(await exists('#roomTabs'))) throw new Error('집 메뉴가 보이지 않아요'); }, { needCanvas: true });
  await step('잠재우기·깨우기', async () => { await click('#actions [data-act="sleep"]', '잠'); await sleep(1500); await settle(); await click('#actions [data-act="sleep"]', '깨우기'); await sleep(1200); await settle(); });
  await step('새로 고침 후 저장 유지', async () => {
    await page.send('Page.reload'); await sleep(3500); await settle();
    const name = await ev(`(document.getElementById('petName') || {}).textContent || ''`);
    if (!name.includes('말랑')) throw new Error(`새로 고침 뒤 펫 이름이 '${name}'이에요 (저장이 사라졌을 수 있어요)`);
  }, { needCanvas: true });

  await close();
  return steps;
}

// ---------- 보고서 ----------
function report(runs, t0) {
  const all = runs.flatMap(r => r.steps.map(s => ({ ...s, vp: r.vp })));
  const cnt = k => all.filter(s => s.status === k).length;
  const verdict = cnt('fail') ? 'fail' : cnt('warn') ? 'warn' : 'ok';
  const now = new Date(), stamp = now.toLocaleString('ko-KR', { hour12: false });
  const L = [];
  L.push(`# 말랑 펫하우스 AI 매니저 점검 보고서`, '', `- 점검 시각: ${stamp}`, `- 걸린 시간: ${Math.round((Date.now() - t0) / 1000)}초`, `- 결과: ${ICON[verdict]} 통과 ${cnt('ok')} · 확인 필요 ${cnt('warn')} · 고쳐야 함 ${cnt('fail')}`, `- 화면 사진: reports/ai_manager/shots/ (커밋하지 않음)`, '');
  // 같은 문제를 한 번만 묶어서 보여 준다 (고칠 목록)
  const groups = new Map();
  for (const s of all) for (const p of s.problems) {
    const key = `${p.kind}|${p.text.split('\n')[0]}|${p.where}`;
    if (!groups.has(key)) groups.set(key, { ...p, at: [] });
    groups.get(key).at.push(`${s.vp} · ${s.name}`);
  }
  for (const s of all) if (s.status === 'fail') for (const n of s.notes) { const key = `단계 실패|${n}`; if (!groups.has(key)) groups.set(key, { kind: '단계 실패', text: n, where: '', at: [] }); groups.get(key).at.push(`${s.vp} · ${s.name}`); }
  L.push('## 고칠 목록', '');
  if (!groups.size) L.push('없음 — 오류·멈춤·빈 화면이 발견되지 않았어요.', '');
  else {
    let i = 0;
    for (const g of groups.values()) {
      L.push(`${++i}. **${g.kind}** ${g.where ? `\`${g.where}\`` : ''}`, '', '   ```', ...g.text.split('\n').slice(0, 8).map(x => '   ' + x), '   ```', `   - 나온 곳: ${[...new Set(g.at)].slice(0, 6).join(', ')}`, '');
    }
  }
  L.push('## 단계별 결과', '');
  for (const r of runs) {
    L.push(`### ${r.vp} (${r.size})`, '', '| | 단계 | 시간 | 화면 갱신/초 | 메모 | 사진 |', '|---|---|---|---|---|---|');
    for (const s of r.steps) L.push(`| ${ICON[s.status]} | ${s.name} | ${(s.ms / 1000).toFixed(1)}초 | ${s.fps ?? '-'} | ${[...s.notes, ...s.problems.map(p => `${p.kind}: ${p.text.split('\n')[0].slice(0, 80)}`)].join('<br>').replace(/\|/g, '\\|') || ''} | ${s.shot ? `shots/${s.shot}` : ''} |`);
    L.push('');
  }
  L.push('## 참고', '', '- 크롬을 화면 없이(그래픽 카드 없이 소프트웨어로) 돌리므로 화면 갱신 수는 실제 휴대폰보다 낮게 나와요. 0~1이면 멈춤을 의심해요.', '- 소리는 꺼진 상태(mute)로 재생 시도만 해요. 실제로 들리는지는 사람이 확인해야 해요.', '- 영어 레슨 단계는 문제 모양이 바뀌면 일부 조작을 못 할 수 있어 🟡로만 표시해요.', '');
  return { md: L.join('\n'), verdict };
}

(async () => {
  fs.mkdirSync(shotDir, { recursive: true });
  for (const f of fs.readdirSync(shotDir)) if (f.endsWith('.jpg')) fs.rmSync(path.join(shotDir, f));
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const t0 = Date.now();
  const vps = [{ name: 'PC', width: 1280, height: 800 }];
  if (!QUICK) vps.push({ name: '휴대폰', width: 390, height: 844, mobile: true, short: true });
  const runs = [];
  for (const vp of vps) {
    console.log(`▶ ${vp.name} ${vp.width}x${vp.height} 점검 시작`);
    try { runs.push({ vp: vp.name, size: `${vp.width}x${vp.height}`, steps: await inspect(base, vp) }); }
    catch (e) { runs.push({ vp: vp.name, size: `${vp.width}x${vp.height}`, steps: [{ name: '점검 실행', ms: 0, status: 'fail', notes: [`점검 도구가 멈췄어요: ${e.message}`], problems: [], shot: '' }] }); }
  }
  server.close();
  const { md, verdict } = report(runs, t0);
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;   // 이 PC 날짜 기준
  fs.writeFileSync(path.join(outDir, 'latest.md'), md);
  fs.writeFileSync(path.join(outDir, `${day}.md`), md);
  console.log(`\n${ICON[verdict]} 보고서: ${path.relative(root, path.join(outDir, 'latest.md'))}`);
  process.exit(verdict === 'fail' ? 1 : 0);
})();
