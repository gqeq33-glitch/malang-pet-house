// 저장 데이터 검사(saveGuard)와 이름 정리, 채팅 제거를 확인한다. 실행: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www', 'index.html'), 'utf8');
const section = html.slice(html.indexOf('/* SAVE-GUARD-START'), html.indexOf('/* SAVE-GUARD-END */'));
const lineOf = name => html.split('\n').find(l => l.startsWith(`const ${name} = `));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${lineOf('escapeHTML')}\n${lineOf('cleanName')}\n${section}\nthis.saveGuard = saveGuard; this.migrateSave = migrateSave; this.SAVE_VERSION = SAVE_VERSION; this.cleanName = cleanName; this.escapeHTML = escapeHTML;`, ctx);
const { saveGuard, cleanName, escapeHTML, migrateSave, SAVE_VERSION } = ctx;

const table = (...ids) => Object.fromEntries(ids.map(i => [i, { name: i, slot: i === 'cape' ? 'back' : 'top' }]));
const cat = {
  SPECIES: table('cat', 'puppy'), HATS: table('ribbon'), DYES: table('base', 'pink'), WEAR: table('cape', 'stripe'), RIDES: table('bike'),
  ROOMS: table('mint', 'beach'), DECOR: table('teddy'), FRIENDS: table('somsom'), CROPS: table('carrot'), MISSIONS: table('feed'),
  titles: ['newbie'], palMax: 8, notes: 12, cleanName, engStages: 5, engWords: new Set(["What's up?", 'apple']), engUnits: new Set(['abc1']),
  normPal: d => (d && d.s === 'cat' && typeof d.id === 'string' ? { id: d.id, n: cleanName(d.n, 'x'), s: d.s } : null)
};
const pet = (o = {}) => Object.assign({ sp: 'cat', name: '나비', level: 3, xp: 10, hunger: 70, fun: 60, clean: 50, energy: 40, hat: null, asleep: false, hatched: true, taps: 3 }, o);
const save = (o = {}) => Object.assign({ v: 1, coins: 30, sound: true, active: 0, pets: [pet()], hats: [], rooms: ['mint'], room: 'mint', lastTick: 1000 }, o);
const strict = d => saveGuard(d, cat, { now: 5000 });
const fix = d => saveGuard(d, cat, { repair: true, now: 5000 });
const plain = v => JSON.parse(JSON.stringify(v));

test('정상 백업: 값이 그대로 유지된다', () => {
  const d = save({
    best: { obby: 12.5 }, story: { i: 2, prog: 1, doneSeen: true }, parent: { limit: 60, breakEvery: 30, bedtime: true }, play: { day: 'Thu Nov 05 2026', sec: 10, extra: 0, nightOk: '' },
    farm: { plots: [null, { crop: 'carrot', stage: 1, wet: true, start: 1000 }], pantry: { carrot: 2 }, harvested: 1, cooked: 0 }, missions: { day: 'ongoing', list: [{ id: 'feed', prog: 0, claimed: false }] },
    decor: { owned: ['teddy'], placed: { teddy: { x: 1, z: 2, r: 0 } } }, friends: { somsom: { pts: 3, met: true, day: '', q: 'none' } }, badges: { eng3: 'Thu Nov 05 2026' }, rewardClaims: { palAdd: 1 },
    stickers: { found: [1, 2], gifts: 0 }, pass: { pts: 10, got: 1 }, season: { id: 'halloween', year: 2026, candy: 1, found: [0] }, pals: [{ id: 'abc', n: '친구', s: 'cat' }], palId: 'abc123', palNote: 2,
    eng: { stage: 1, viewStage: 0, xp: 10, level: 2, units: { abc1: { stars: 3 } }, w: { "What's up?": { b: 1, due: 1000 } }, right: 3, wrong: 1, gifts: 1, slow: false, goals: { l1: 1 }, grad: { date: '2026. 11. 5.', score: 90 }, chatN: 1 }
  });
  const r = strict(d);
  assert.equal(r.err, undefined);
  const out = plain(r.data);
  assert.deepEqual(out.pets, plain(d.pets));
  assert.deepEqual(out.eng, plain(d.eng));
  assert.deepEqual(out.farm, plain(d.farm));
  assert.equal(out.coins, 30);
});
test('실력 점검 기록: 다음에 볼 회차가 저장되고, 잘못된 값은 고치며, 옛 기록은 그대로 둔다', () => {
  const go = (csat, f) => plain(f(save({ eng: { stage: 1, csat } })).data.eng.csat);
  assert.deepEqual(go({ n: 1, best: 80, last: 80, bad: ['abc1'], turn: 1 }, strict), { n: 1, best: 80, last: 80, bad: ['abc1'], turn: 1 });
  assert.equal(go({ n: 1, best: 80, last: 80, bad: [] }, strict).turn, undefined);
  assert.ok([0, 1].includes(go({ n: 1, best: 80, last: 80, bad: [], turn: 99 }, fix).turn));
});
test('긴 지문 기록: 맞힌 수와 시간만 남고, 모르는 이름이나 잘못된 값은 고친다', () => {
  const go = (eng, f) => plain(f(save({ eng: Object.assign({ stage: 1 }, eng) })).data.eng);
  assert.deepEqual(go({ long: { l1: { b: 3, t: 95 }, l2: { b: 1 } } }, strict).long, { l1: { b: 3, t: 95 }, l2: { b: 1 } });
  const o = go({ long: { l1: { b: 99, t: -5, x: '<b>' }, '<img>': { b: 1 }, l3: 7 } }, fix).long;
  assert.deepEqual(Object.keys(o), ['l1']); assert.ok(o.l1.b >= 0 && o.l1.b <= 9 && o.l1.t >= 1); assert.equal(o.l1.x, undefined);
  assert.equal(go({ csat: { n: 1, best: 80, last: 80, bad: [], clock: 0 } }, strict).csat.clock, 0);
});
test('옛 백업: 나중에 생긴 항목이 없어도 통과하고, 없앤 채팅 값은 지운다', () => {
  const r = strict({ v: 1, coins: 5, pets: [{ sp: 'cat', name: '콩' }], chatOK: true });
  assert.equal(r.err, undefined);
  assert.equal(r.data.chatOK, undefined);
  assert.equal(r.data.pets[0].level, 1);
  assert.deepEqual(plain(r.data.rooms), ['mint']);
});
test('목록에 없는 옛 아이템은 호환을 위해 빼고 통과한다', () => {
  const r = strict(save({ hats: ['ribbon', 'oldhat'], pets: [pet({ hat: 'oldhat' })], room: 'oldroom' }));
  assert.equal(r.err, undefined);
  assert.deepEqual(plain(r.data.hats), ['ribbon']);
  assert.equal(r.data.pets[0].hat, null);
  assert.equal(r.data.room, 'mint');
});
const rejects = {
  '버전이 다름': { v: 2, coins: 0, pets: [pet()] },
  '펫 없음': save({ pets: [] }),
  '펫 종류 위조': save({ pets: [pet({ sp: 'dragon' })] }),
  '펫 종류가 내장 이름': save({ pets: [pet({ sp: 'constructor' })] }),
  '펫이 너무 많음': save({ pets: Array.from({ length: 31 }, () => pet()) }),
  '코인 음수': save({ coins: -1 }),
  '코인 초과': save({ coins: 1e9 }),
  '코인이 글자': save({ coins: '<img src=x onerror=alert(1)>' }),
  '코인 없음': { v: 1, pets: [pet()] },
  '레벨 초과': save({ pets: [pet({ level: 99999 })] }),
  '레벨이 글자': save({ pets: [pet({ level: '9' })] }),
  '경험치 음수': save({ pets: [pet({ xp: -5 })] }),
  '상태 초과': save({ pets: [pet({ hunger: 101 })] }),
  '펫 속성 위조': save({ pets: [pet({ isAdmin: true })] }),
  '최상위 속성 위조': save({ hacked: 1 }),
  '위험한 키': JSON.parse('{"v":1,"coins":1,"pets":[{"sp":"cat","name":"a"}],"best":{"__proto__":{"x":1}}}'),
  '아이템 ID에 HTML': save({ hats: ['<img src=x>'] }),
  '아이템이 숫자': save({ hats: [1] }),
  '아이템 목록이 아님': save({ hats: 'ribbon' }),
  '방에 HTML': save({ room: '"><script>' }),
  '배열이 너무 김': save({ stickers: { found: Array(5000).fill(1), gifts: 0 } }),
  '글자가 너무 김': save({ newsSeen: 'x'.repeat(5000) }),
  '전체가 너무 큼': save({ badges: { a: 'x'.repeat(100), b: Array(40000).fill('x'.repeat(60)) } }),
  '문자열에 HTML': save({ newsSeen: '<b>x</b>' }),
  '너무 깊음': save({ daily: { a: { b: { c: { d: { e: { f: { g: { h: { i: 1 } } } } } } } } } }),
  '영어 레벨 위조': save({ eng: { level: -3 } }),
  '영어 속성 위조': save({ eng: { level: 1, evil: 1 } }),
  '친구 목록 위조': save({ pals: [{ id: 'a', n: 'x', s: 'dragon' }] }),
  '친구가 너무 많음': save({ pals: Array.from({ length: 9 }, (_, i) => ({ id: 'a' + i, n: 'x', s: 'cat' })) }),
  '보호자 값 위조': save({ parent: { limit: 'none' } }),
  '텃밭 단계 위조': save({ farm: { plots: [{ crop: 'carrot', stage: 99 }], pantry: {}, harvested: 0, cooked: 0 } }),
  '텃밭 시간이 글자': save({ farm: { plots: [{ crop: 'carrot', start: 'x' }], pantry: {}, harvested: 0, cooked: 0 } }),
  '가구 위치가 글자': save({ decor: { owned: ['teddy'], placed: { teddy: { x: 'a', z: 1, r: 0 } } } }),
  '친구 점수 위조': save({ friends: { somsom: { pts: -1 } } }),
  '배지에 객체': save({ badges: { eng3: { a: 1 } } }),
  '일일 기록 위조': save({ daily: { pat: 'x' } }),
  '목표 값 위조': save({ eng: { goals: { l1: 9 } } }),
  '더 새로운 버전': save({ sv: 999 })
};
for (const [name, d] of Object.entries(rejects)) test(`비정상 백업 거부: ${name}`, () => assert.ok(strict(d).err, '거부되어야 한다'));

test('이름의 XSS는 태그가 깨진 채 8글자로 줄어든다', () => {
  const r = strict(save({ pets: [pet({ name: '<img src=x onerror=alert(1)>' })] }));
  assert.equal(r.err, undefined);
  assert.ok(!/[<>]/.test(r.data.pets[0].name));
  assert.ok(r.data.pets[0].name.length <= 8);
  assert.equal(escapeHTML('<a b="c">&\''), '&lt;a b=&quot;c&quot;&gt;&amp;&#39;');
});
test('이름의 보이지 않는 글자를 뺀다', () => assert.equal(cleanName('a‮b​c', 'x'), 'abc'));

test('변조된 저장: 고쳐서 읽고 기록은 살린다', () => {
  const r = fix(save({ coins: 1e12, hacked: 1, hats: ['ribbon', '<x>'], room: '"><img>', pets: [pet({ level: 1e7, hunger: 900, name: '<b>나비</b>' }), pet({ sp: 'dragon' })], active: 9, eng: { level: 'x', xp: -1, evil: 1 }, newsSeen: '<script>' }));
  assert.equal(r.err, undefined);
  const d = r.data;
  assert.equal(d.coins, 100000000);
  assert.equal(d.hacked, undefined);
  assert.deepEqual(plain(d.hats), ['ribbon']);
  assert.equal(d.pets.length, 1);
  assert.equal(d.pets[0].level, 9999);
  assert.equal(d.pets[0].hunger, 100);
  assert.ok(!/[<>]/.test(d.pets[0].name));
  assert.equal(d.active, 0);
  assert.equal(d.eng.level, 1);
  assert.equal(d.eng.xp, 0);
  assert.equal(d.newsSeen, undefined);
  assert.ok(r.fixes.length > 0);
  assert.ok(!/[<>]/.test(JSON.stringify(d)));
});
test('펫이 아직 없는 새 저장은 그대로 읽는다', () => {
  const r = fix({ v: 1, coins: 30, pets: [], hats: [], rooms: ['mint'], room: 'mint', lastTick: 1 });
  assert.equal(r.err, undefined);
  assert.equal(r.fixes.length, 0);
});
test('저장 형식이 아니면 읽지 않는다', () => { for (const d of [null, [], 'x', { v: 1 }, { v: 3, pets: [] }]) assert.ok(fix(d).err); });
test('검사는 입력을 바꾸지 않는다', () => {
  const d = save({ hats: ['ribbon', 'oldhat'], chatOK: true }), before = JSON.stringify(d);
  strict(d); fix(d);
  assert.equal(JSON.stringify(d), before);
});

test('공개 버전에 채팅·PeerJS가 없다', () => {
  // 온라인 연결 코드는 ONLINE-START~END 안에만 있고 기본 꺼짐 (켜는 조건은 아래 온라인 시험)
  const noOnline = html.slice(0, html.indexOf('/* ONLINE-START')) + html.slice(html.indexOf('/* ONLINE-END */'));
  for (const w of ['PeerJS', 'peerjs', 'new window.Peer', 'openChat', 'chatCheck', 'RTCPeerConnection', 'WebSocket']) assert.ok(!noOnline.includes(w), w);
  assert.match(html, /const ONLINE = \{ CHAT_ENABLED: false, FREE_TEXT: false, SERVER: '', PRIVACY_STATE: 'planned', GUARDIAN_FLOW_READY: false, OPS_READY: false \};/);
  assert.ok(/connect-src 'self' blob:;/.test(html), '외부 서버 연결은 막고, 3D 모델 안의 그림(기기 메모리의 blob)만 허용');
  assert.ok(!fs.existsSync(path.join(root, 'www', 'vendor', 'peerjs.min.js')));
  assert.ok(!fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8').includes('peerjs'));
});
test('개인정보처리방침: 실제 메일을 지어내지 않았고 채팅이 없다고 양쪽 언어로 쓴다', () => {
  const pv = fs.readFileSync(path.join(root, 'www', 'privacy.html'), 'utf8');
  assert.equal(pv.match(/YOUR-EMAIL@example\.com/g).length, 2);
  assert.ok(pv.includes('온라인 채팅과 자유 입력 메시지가 없습니다') && pv.includes('no online chat'));
  assert.ok(!/PeerJS/.test(pv));
});
test('서비스 워커: 게임 화면은 네트워크 우선이고 옛 화면을 새로 연다', () => {
  const sw = fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8');
  assert.ok(sw.includes("req.mode === 'navigate'"));
  assert.ok(sw.includes('c.navigate(c.url)'));
});
test('마이그레이션: 옛 저장을 지금 버전으로 올리고 입력은 바꾸지 않는다', () => {
  const old = { v: 1, coins: 3, pets: [pet()], chatOK: true, eng: { level: 2, chatNick: 7 } }, before = JSON.stringify(old);
  const m = migrateSave(old);
  assert.equal(JSON.stringify(old), before);
  assert.equal(m.sv, SAVE_VERSION);
  assert.equal(m.chatOK, undefined);
  assert.equal(m.eng.chatNick, undefined);
  assert.equal(m.eng.level, 2);
});
test('지금 버전의 저장에 없앤 값이 있으면 거부한다', () => assert.ok(strict(save({ sv: SAVE_VERSION, chatOK: true })).err));
test('더 새로운 버전의 기기 저장은 멈추지 않고 읽는다', () => {
  const r = fix(save({ sv: 999 }));
  assert.equal(r.err, undefined);
  assert.equal(r.data.sv, SAVE_VERSION);
});
test('변조된 중첩 값: 고쳐서 읽는다', () => {
  const r = fix(save({ farm: { plots: [{ crop: 'carrot', stage: 99, wet: 'x', start: 'y', evil: 1 }], pantry: { carrot: -3 }, harvested: 'a', cooked: 0 }, decor: { owned: ['teddy'], placed: { teddy: { x: 'a', z: 5000, r: 0, evil: 1 } } }, friends: { somsom: { pts: 'x', met: 1, evil: 2 } }, badges: { a: { b: 1 } } }));
  assert.equal(r.err, undefined);
  const pl = r.data.farm.plots[0];
  assert.equal(pl.stage, 3); assert.equal(pl.start, 0); assert.equal(pl.wet, undefined); assert.equal(pl.evil, undefined);
  assert.deepEqual(plain(r.data.decor.placed.teddy), { x: 0, z: 1000, r: 0 });
  assert.equal(r.data.friends.somsom.pts, undefined); assert.equal(r.data.friends.somsom.evil, undefined);
  assert.equal(r.data.badges.a, undefined);
});
test('개인정보처리방침: 한국어와 영어의 구조가 같다', () => {
  const pv = fs.readFileSync(path.join(root, 'www', 'privacy.html'), 'utf8');
  const part = id => pv.slice(pv.indexOf(`<section id="${id}"`), pv.indexOf('</section>', pv.indexOf(`<section id="${id}"`)));
  const ko = part('ko'), en = part('en');
  const shape = x => x.split('<h2>').slice(1).map(sec => (sec.match(/<p>/g) || []).length);
  assert.equal(shape(ko).length, 7);
  assert.deepEqual(shape(ko), shape(en));
  assert.ok(ko.includes('말랑 영어 펫하우스') && en.includes('Malang English Pet House'));
  // 시행일이 양쪽 언어에서 같은 날짜여야 한다
  const kd = ko.match(/시행일: (\d{4})년 (\d{1,2})월 (\d{1,2})일/), ed = en.match(/Effective: ([A-Z][a-z]+) (\d{1,2}), (\d{4})/);
  assert.ok(kd && ed, '시행일 표기');
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  assert.deepEqual([+kd[1], +kd[2], +kd[3]], [+ed[3], MON.indexOf(ed[1]) + 1, +ed[2]]);
  assert.ok(!pv.includes('<h1>말랑 펫하우스'));
});
test('서비스 워커: 미리 받는 파일이 모두 있다', () => {
  const sw = fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8');
  // 필수(CORE)와 선택(OPTIONAL) 목록을 모두 읽어 실제 파일이 있는지 본다
  const listOf = name => { const m = sw.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\]`)); assert.ok(m, name + ' 목록'); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); };
  const core = listOf('CORE'), optional = listOf('OPTIONAL');
  assert.ok(core.includes('index.html') && core.includes('vendor/three.min.js') && core.includes('privacy.html'));
  assert.ok(optional.includes('models/malang_bear.glb') && optional.includes('models/malang_plaza.glb'));
  for (const f of [...core, ...optional]) if (f !== './') assert.ok(fs.existsSync(path.join(root, 'www', f)), f);
  assert.ok(sw.includes('c.addAll(CORE)') && sw.includes('OPTIONAL.map(f => c.add(f).catch('), '선택 파일이 없어도 설치는 계속');
});
test('서비스 워커(모의 실행): 인터넷이 끊기면 저장본을, 연결되면 새 화면을 준다', async () => {
  const handlers = {}, saved = new Map([['index.html', 'OLD']]);
  const cachesMock = { match: async k => saved.get(typeof k === 'string' ? k : k.url), open: async () => ({ put: async (k, v) => saved.set(k, v), addAll: async () => {} }), keys: async () => [], delete: async () => true };
  let online = false;
  const sandbox = { self: { addEventListener: (n, f) => { handlers[n] = f; }, location: { origin: 'https://a' } }, location: { origin: 'https://a' }, caches: cachesMock, URL, Response: { error: () => 'ERR' },
    fetch: async () => { if (!online) throw new Error('offline'); return { ok: true, clone: () => 'NEW', body: 'NEW' }; } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8'), sandbox);
  const go = () => new Promise((res, rej) => handlers.fetch({ request: { method: 'GET', url: 'https://a/', mode: 'navigate' }, respondWith: p => p.then(res, rej) }));
  assert.equal(await go(), 'OLD');
  online = true;
  assert.equal((await go()).body, 'NEW');
  await new Promise(r => setTimeout(r, 5));
  assert.equal(saved.get('index.html'), 'NEW');
});
test('서비스 워커(모의 실행): 새 버전 전환은 가려진 화면이 다시 열리기를 기다리지 않는다', async () => {
  const handlers = {}, opened = [], told = [];
  const clients = [
    { visibilityState: 'hidden', url: 'https://a/', navigate: u => { opened.push(u); return new Promise(() => {}); } }, // 실제 브라우저처럼 전환이 끝나야 열린다
    { visibilityState: 'visible', url: 'https://a/', postMessage: m => told.push(m.type) }
  ];
  const sandbox = { self: { addEventListener: (n, f) => { handlers[n] = f; }, clients: { claim: async () => {}, matchAll: async () => clients } }, location: { origin: 'https://a' }, URL,
    caches: { keys: async () => ['malang-v1'], delete: async () => true } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8'), sandbox);
  let work; handlers.activate({ waitUntil: p => { work = p; } });
  let timer; const late = new Promise(r => { timer = setTimeout(() => r('멈춤'), 500); });
  assert.notEqual(await Promise.race([work.then(() => '끝'), late]), '멈춤'); clearTimeout(timer);
  assert.deepEqual(opened, ['https://a/']); assert.deepEqual(told, ['malang-updated']);
});
test('서비스 워커(모의 실행): 새 화면에는 새 그림을, 같은 판이면 저장된 그림을, 오프라인이면 짝이 맞는 저장본을 준다', async () => {
  const handlers = {}, R = t => ({ ok: true, t, clone: () => R(t), text: async () => t }), key = k => typeof k === 'string' ? k : k.url, used = [];
  const store = new Map([['installed-page', R('PAGE1')], ['index.html', R('PAGE1')], ['https://a/g/roof.jpg', R('ROOF1')], ['https://a/g/privacy.html', R('PRIV1')]]);
  const cache = { match: async k => store.get(key(k)), put: async (k, v) => { store.set(key(k), v); }, delete: async k => store.delete(key(k)) };
  let online = true, server = { page: 'PAGE1', roof: 'ROOF1' };
  const box = () => ({ self: { addEventListener: (n, f) => { handlers[n] = f; } }, location: { origin: 'https://a' }, URL, Response: Object.assign(function (t) { return R(t); }, { error: () => R('ERR') }),
    caches: { match: async (k, o) => { used.push(o && o.cacheName); return store.get(key(k)); }, open: async () => cache },
    fetch: async r => { if (!online) throw new Error('offline'); return R(r.url.endsWith('roof.jpg') ? server.roof : r.url.endsWith('privacy.html') ? 'PRIV2' : server.page); } });
  const boot = () => vm.runInNewContext(fs.readFileSync(path.join(root, 'www', 'sw.js'), 'utf8'), box());
  const go = (url, mode) => new Promise((res, rej) => handlers.fetch({ request: { method: 'GET', url: 'https://a/g/' + url, mode }, respondWith: p => p.then(r => res(r.t), rej) })), rest = () => new Promise(r => setTimeout(r, 5));
  boot();
  assert.equal(await go('', 'navigate'), 'PAGE1'); server.roof = 'ROOF2'; assert.equal(await go('roof.jpg'), 'ROOF1', '같은 판이면 저장된 그림으로 빠르게');
  server.page = 'PAGE2'; assert.equal(await go('', 'navigate'), 'PAGE2'); assert.equal(await go('roof.jpg'), 'ROOF2', '새 화면에는 새 그림'); await rest();
  boot(); assert.equal(await go('roof.jpg'), 'ROOF2', '서비스 워커가 쉬다 켜져도 기억한다');
  assert.equal(await go('', 'navigate'), 'PAGE2'); assert.equal(await go('roof.jpg'), 'ROOF2', '다시 열어도 섞이지 않는다');
  await go('privacy.html', 'navigate'); await rest(); assert.equal(store.get('index.html').t, 'PAGE2', '다른 문서가 게임 화면 자리에 저장되지 않는다');
  online = false; assert.equal(await go('', 'navigate'), 'PAGE1'); assert.equal(await go('roof.jpg'), 'ROOF1', '오프라인에서는 짝이 맞는 옛 판'); assert.equal(await go('privacy.html', 'navigate'), 'PRIV1');
  assert.ok(used.every(n => /^malang-v\d+$/.test(n)), '설치 중인 다른 판의 저장본을 섞어 읽지 않는다');
});
test('새 학습 기록: 정상 값은 통과하고 위조 값은 거부한다', () => {
  const good = save({ eng: { level: 3, days: 4, lastDay: 'Fri Nov 06 2026', week: { id: 2965, days: 2, got: false }, weeks: 1, stars: 30, reviews: 2, w: { apple: { b: 6, due: 1, m: 2 } } } });
  const r = strict(good); assert.equal(r.err, undefined);
  assert.equal(r.data.eng.week.days, 2); assert.equal(r.data.eng.w.apple.m, 2);
  for (const bad of [{ days: -1 }, { days: 'x' }, { week: { id: 1, days: 99 } }, { week: { id: 1, days: 1, evil: 1 } }, { stars: '<b>' }, { w: { apple: { b: 7 } } }, { w: { apple: { b: 1, m: -1 } } }]) assert.ok(strict(save({ eng: Object.assign({ level: 1 }, bad) })).err, JSON.stringify(bad));
});

test('새 그래픽 설정(gfxOld)은 참·거짓만 받는다', () => {
  assert.equal(strict(save({ gfxOld: true })).err, undefined);
  assert.equal(strict(save({ gfxOld: false })).err, undefined);
  assert.ok(strict(save({ gfxOld: 'yes' })).err);
});

// ---------- STEP 2: 보호자 PIN 복구 코드, 이름 칸, 백업 왕복 ----------
function pinBox() {
  const a = html.indexOf('const PIN_KEY'), b = html.indexOf('function openPinSetup');
  const store = new Map();
  const box = { crypto: globalThis.crypto, TextEncoder, Uint8Array, localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) } };
  vm.createContext(box);
  vm.runInContext(html.slice(a, b) + '\nthis.pinSave = pinSave; this.pinState = pinState; this.pinHash = pinHash; this.hasRecovery = hasRecovery; this.normRC = normRC; this.pinClear = pinClear;', box);
  return box;
}
test('보호자 PIN: 만들면 복구 코드를 주고, 복구 코드는 해시로만 저장한다', async () => {
  const b = pinBox();
  const rc = await b.pinSave('4826');
  assert.match(rc, /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/, '헷갈리는 글자(0 O 1 I L) 없는 8자리');
  const st = b.pinState();
  assert.ok(b.hasRecovery(st));
  assert.ok(!JSON.stringify(st).includes(rc.replace('-', '')), '복구 코드는 저장하지 않는다');
  // 무작위 16진수 안에 '4826'이 우연히 들어갈 수 있어(약 0.3%) 글자로 찾지 않고, 저장 칸과 형식을 정확히 본다: 소금·해시·횟수 말고는 아무것도 없다
  assert.deepEqual(Object.keys(st).sort(), ['fails', 'hash', 'rhash', 'rsalt', 'salt', 'until'], '저장하는 칸은 이것뿐');
  for (const [k, n] of [['salt', 32], ['rsalt', 32], ['hash', 64], ['rhash', 64]]) assert.match(st[k], new RegExp(`^[0-9a-f]{${n}}$`), k + '에는 원래 PIN이 아니라 무작위 값·해시만');
  assert.equal(st.fails, 0); assert.equal(st.until, 0);
  assert.equal(await b.pinHash('4826', st.salt), st.hash);
  assert.equal(await b.pinHash(b.normRC(rc.toLowerCase().replace('-', ' ')), st.rsalt), st.rhash, '소문자·공백으로 써도 맞다');
  assert.notEqual(await b.pinHash(b.normRC('AAAA-AAAA'), st.rsalt), st.rhash);
});
test('PIN을 잊었을 때: 복구 코드가 있으면 곱셈으로는 지울 수 없다', () => {
  const f = html.slice(html.indexOf('  const forgot = () => {'), html.indexOf('  const pin = st => {'));
  const withCode = f.slice(0, f.indexOf('return;\n    }'));
  assert.ok(withCode.includes('hasRecovery(st0)') && withCode.includes('pinHash(normRC(inp.value), now.rsalt) === now.rhash'));
  assert.ok(!/a \* b/.test(withCode), '복구 코드 경로에는 곱셈 정답 확인이 없다');
  assert.ok(f.includes('lock(inp, opened + 600000)'), '예전 PIN은 10분 대기');
  assert.ok(withCode.includes('now.fails >= 5'), '복구 코드도 틀리면 잠긴다');
});
test('이름 칸: 전화번호·이메일·주소는 막고 보통 이름은 통과', () => {
  const box = {}; vm.createContext(box); vm.runInContext(lineOf('piiLike') + '\nthis.piiLike = piiLike;', box);
  for (const v of ['010-1234-5678', '01012345678', 'me@mail', 'www.site', 'abc.com', 'http://x', '123']) assert.equal(box.piiLike(v), true, v);
  for (const v of ['뽀삐', '구름2', '콩떡이7', 'Lulu', '말랑 베어', '12']) assert.equal(box.piiLike(v), false, v);
  assert.ok(html.includes("if (piiLike($('#nameInput').value)) return toast(PII_MSG);") && html.includes("if (piiLike(body.querySelector('#adoptName').value)) return toast(PII_MSG);"));
});
test('백업 코드 왕복: 만든 코드를 되살리면 같은 기록, 한 글자만 바뀌어도 거부', () => {
  const a = html.indexOf('const BACKUP_PREFIX'), b = html.indexOf('// 지금 저장을 따로 보관한 다음 바꾼다');
  const box = { TextEncoder, TextDecoder, btoa, atob, saveCatalog: () => cat };
  vm.createContext(box);
  vm.runInContext(`${lineOf('escapeHTML')}\n${lineOf('cleanName')}\n${section}\n${html.slice(a, b)}\nthis.readBackup = readBackup; this.toB64 = toB64; this.hashStr = hashStr;`, box);
  const d = save({ coins: 77, pets: [pet({ name: '구름이', level: 9 })] }), json = JSON.stringify(d);
  const code = 'MALANG1.' + box.toB64(json) + '.' + box.hashStr(json);
  const r = box.readBackup(code);
  assert.equal(r.err, undefined); assert.equal(r.data.coins, 77); assert.equal(r.data.pets[0].name, '구름이'); assert.equal(r.data.pets[0].level, 9);
  const mid = 'MALANG1.'.length + 10, broken = code.slice(0, mid) + (code[mid] === 'A' ? 'B' : 'A') + code.slice(mid + 1);
  assert.ok(box.readBackup(broken).err, '바뀐 코드');
  assert.ok(box.readBackup('HELLO').err, '다른 글자');
  assert.ok(box.readBackup(code.slice(0, code.length - 3)).err, '잘린 코드');
});

// ---------- STEP 4: 첫 모험 저장 (S.adv) ----------
test('첫 모험 저장: 정상 값은 그대로, 옛 저장은 없어도 통과', () => {
  const r = strict(save({ adv: { q1: 4, hint: 0, shards: ['village'] } }));
  assert.equal(r.err, undefined);
  assert.deepEqual(plain(r.data.adv), { q1: 4, hint: 0, shards: ['village'] });
  const old = strict(save());
  assert.equal(old.err, undefined);
  assert.equal(old.data.adv, undefined);
});
test('첫 모험 저장: 잘못된 값은 거부하고, 고칠 때는 범위 안으로 정리한다', () => {
  for (const adv of [{ q1: 9 }, { q1: 1.5 }, { hint: 7 }, { q1: 'done' }, { shards: 'village' }, { q1: 1, extra: true }, 'x']) assert.ok(strict(save({ adv })).err, JSON.stringify(adv));
  // 목록에 없는 조각 이름은 다른 목록과 같이 호환을 위해 빼고 통과한다
  assert.deepEqual(plain(strict(save({ adv: { q1: 1, shards: ['moon'] } })).data.adv.shards), []);
  const f = fix(save({ adv: { q1: 9, hint: -2, shards: ['village', 'village', 'moon', 3], extra: 1 } }));
  assert.equal(f.err, undefined);
  assert.deepEqual(plain(f.data.adv), { q1: 4, hint: 0, shards: ['village'] });
});
test('첫 모험 저장: 백업 왕복(JSON)에서도 그대로 남는다', () => {
  const d = save({ adv: { q1: 2, hint: 3, shards: [] } });
  const back = strict(JSON.parse(JSON.stringify(strict(d).data)));
  assert.equal(back.err, undefined);
  assert.deepEqual(plain(back.data.adv), { q1: 2, hint: 3, shards: [] });
});

// P1: 저장 실패를 조용히 넘기지 않는다
test('저장 실패: 한 번만 알리고, 다시 저장되면 회복을 알린다', () => {
  const a = html.indexOf('let saveFailing = false;'), b = html.indexOf('\n}', html.indexOf('function persist()', a)) + 2;
  assert.ok(a > 0 && b > a);
  const msgs = [], store = { fail: true, data: null };
  const c = { msgs, S: { coins: 1 }, SAVE_KEY: 'k', restoring: false, toast: m => msgs.push(m),
    localStorage: { setItem: (k, v) => { if (store.fail) throw new Error('QuotaExceededError'); store.data = v; } } };
  vm.createContext(c);
  vm.runInContext(`${html.slice(a, b)}\nthis.persist = persist;`, c);
  c.persist(); c.persist(); c.persist();
  assert.equal(msgs.length, 1); assert.match(msgs[0], /저장되지 않고/); assert.match(msgs[0], /백업 코드/);
  store.fail = false; c.persist(); c.persist();
  assert.equal(msgs.length, 2); assert.match(msgs[1], /다시 저장/); assert.equal(store.data, '{"coins":1}');
});
test('웹판만 저장 보관(storage.persist)을 요청하고, 앱판(Capacitor)은 건너뛴다', () => {
  assert.match(html, /!window\.Capacitor\?\.isNativePlatform\?\.\(\) && navigator\.storage && navigator\.storage\.persist\) navigator\.storage\.persisted\(\)\.then\(on => on \|\| navigator\.storage\.persist\(\)\)\.catch/);
});

// 마을 주인공(사람): 저장 칸 hero
test('주인공 저장: 정해진 값만 받고, 이상한 값은 빼며, 예전 저장(칸 없음)도 그대로 통과', () => {
  for (const h of ['none', 'female-b', 'female-c', 'male-a', 'male-e']) assert.equal(strict(save({ hero: h })).data.hero, h);
  assert.equal(strict(save()).err, undefined); assert.equal(strict(save()).data.hero, undefined);
  for (const h of ['zombie', 'soldier', '<img onerror=x>', 3, null, {}]) assert.ok(strict(save({ hero: h })).err, String(h));
  const f = fix(save({ hero: 'zombie' })); assert.equal(f.err, undefined); assert.equal(f.data.hero, undefined);
  assert.equal(strict(JSON.parse(JSON.stringify(strict(save({ hero: 'male-a' })).data))).data.hero, 'male-a');   // 백업 왕복
});

// ---------- 친밀도 단계 (friends[id].tier: 받은 단계 선물 0~2) ----------
test('친밀도 저장: tier는 0~2 정수만, 옛 저장(칸 없음)도 통과, 꼬깔 보상 횟수(rtotal)는 다시 불러와도 남는다', () => {
  const ok = strict(save({ friends: { somsom: { pts: 420, met: true, day: '', q: 'none', tier: 2, rtotal: 3 } } }));
  assert.equal(ok.err, undefined);
  assert.equal(ok.data.friends.somsom.tier, 2); assert.equal(ok.data.friends.somsom.rtotal, 3);
  const old = strict(save({ friends: { somsom: { pts: 420, met: true } } }));
  assert.equal(old.err, undefined); assert.equal(old.data.friends.somsom.tier, undefined);
  for (const tier of [3, -1, 1.5, '2', true]) assert.ok(strict(save({ friends: { somsom: { pts: 1, tier } } })).err, JSON.stringify(tier));
  const f = fix(save({ friends: { somsom: { pts: 1, tier: 9 } } }));
  assert.equal(f.err, undefined); assert.ok(f.data.friends.somsom.tier === undefined || f.data.friends.somsom.tier <= 2);
  // 백업 왕복(JSON)
  const back = strict(JSON.parse(JSON.stringify(ok.data)));
  assert.equal(back.err, undefined); assert.equal(back.data.friends.somsom.tier, 2);
});
test('친밀도 단계: 하트로 단계를 정하고, 단계 선물은 한 번만 (반복해도 다시 받지 않음)', () => {
  const a = html.indexOf('const heartsOf = '), b = html.indexOf('let watered = ');
  const box = { S: { coins: 0, friends: {}, decor: { owned: ['plant'], placed: {} } }, toasts: [] };
  vm.createContext(box);
  vm.runInContext(`const FRIENDS = { somsom: { name: '솜솜' }, porong: { name: '포롱' } };
    const DECOR = { balloon: { name: '풍선 다발', e: '🎈' }, plant: { name: '큰 화분', e: '🌿' } };
    const batchim = s => { const c = s.charCodeAt(s.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 > 0; };
    const josa = (s, x, y) => s + (batchim(s) ? x : y);
    const decorState = () => S.decor, toast = m => toasts.push(m), sfx = () => {}, persist = () => {}, badge = () => {}, confetti = () => {}, setTimeout = f => f();
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('const heartsOf = '))}
    ${html.slice(a, b)}
    this.addFriend = addFriend; this.bondOf = bondOf; this.bondCheck = bondCheck; this.bondNext = bondNext; this.fs = fs;`, box);
  assert.equal(box.bondOf('somsom'), 0); assert.equal(box.bondNext('somsom'), '하트 2개 더 모으면 친구');
  box.addFriend('somsom', 199); assert.equal(box.bondOf('somsom'), 0); assert.equal(box.fs('somsom').tier, undefined);
  box.addFriend('somsom', 1); assert.equal(box.bondOf('somsom'), 1); assert.equal(box.fs('somsom').tier, 1);
  const coins1 = box.S.coins;
  for (let i = 0; i < 20; i++) box.bondCheck('somsom');   // 반복해도 선물은 그대로
  assert.equal(box.S.coins, coins1); assert.equal(box.fs('somsom').tier, 1);
  box.addFriend('somsom', 200); assert.equal(box.bondOf('somsom'), 2); assert.equal(box.fs('somsom').tier, 2);
  assert.ok(box.S.decor.owned.includes('balloon')); assert.equal(box.bondNext('somsom'), '');
  const n = box.S.decor.owned.length; box.addFriend('somsom', 500); assert.equal(box.S.decor.owned.length, n);
  // 이미 가진 가구는 30코인으로 대신, 옛 저장(tier 없음 + 하트 4개)은 두 단계 선물을 한 번에
  box.S.friends.porong = { pts: 450, met: true }; const c0 = box.S.coins;
  box.bondCheck('porong'); assert.equal(box.fs('porong').tier, 2); assert.equal(box.S.coins, c0 + 30);
  box.bondCheck('porong'); assert.equal(box.S.coins, c0 + 30);
  // 하트(pts)를 줄이는 코드가 없다
  assert.ok(!/\.pts\s*(-=|=\s*0\b)/.test(html.slice(html.indexOf('function fs(id)'), html.indexOf('/* ---------- 대화창'))));
});
test('대화 건너뛰기 버튼이 있고 대화창을 닫는다', () => {
  assert.ok(html.includes('id="talkSkip" type="button" aria-label="대화 건너뛰기"'));
  assert.match(html, /\$\('#talkSkip'\)\.addEventListener\('click', \(\) => \{ sfx\('tap'\); closeTalk\(\); \}\);/);
});

// ---------- 빵집 영어 주문 퀘스트 (fs('tosil').q: none → order → carry → done) ----------
function bakeryBox() {
  const box = { S: { coins: 0, friends: {} }, said: [], log: [] };
  vm.createContext(box);
  vm.runInContext(`const persist = () => log.push('save'), sfx = () => {}, engSay = t => said.push(t), confetti = () => {}, render = () => {}, addXP = () => {}, mission = () => {};
    const today = () => 'Fri Nov 27 2026', menu = id => ({ text: 'menu:' + id }), back = id => ({ label: 'back', fn: () => menu(id) });
    const addFriend = (id, n) => { fs(id).pts += n; };
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('const heartsOf = '))}
    ${html.slice(html.indexOf('/* BAKERY-START'), html.indexOf('/* BAKERY-END */'))}
    this.bakeryQuest = bakeryQuest; this.bunCheck = bunCheck; this.bunDeliver = bunDeliver; this.bunOK = bunOK; this.normEn = normEn; this.bunQ = bunQ; this.fs = fs;`, box);
  return box;
}
const tap = (node, label) => { const all = [...(node.chips || []), ...(node.choices || [])]; const c = all.find(x => x.label === label) || all.find(x => x.label.startsWith(label + ' ·')) || all.find(x => x.label.startsWith(label)); assert.ok(c, '버튼 없음: ' + label); return c.fn(); };
test('빵집: 허용 답 목록과 정규화(대소문자·문장부호·축약형)', () => {
  const b = bakeryBox();
  for (const t of ["I'd like a bun, please.", "i'd like a bun please", 'I would like a bun, please!', 'Can I have a bun?', 'can i have a bun please', 'CAN I HAVE A BUN, PLEASE', 'A bun, please.', "I’d like a bun.", 'Id like a bun please', 'May I have a bun, please?'])
    assert.ok(b.bunOK(t), t);
  for (const t of ['I like a bun', 'bun', 'Can I have a cat?', "I'd like two buns, please.", 'please bun a like', '']) assert.ok(!b.bunOK(t), t);
});
const strictT = d => saveGuard(d, Object.assign({}, cat, { FRIENDS: table('somsom', 'tosil') }), { now: 5000 });
test('빵집: 부탁 → 주문(틀리면 정답 보여 주고 다시) → 배달 → 선물 한 번만, 다시 불러와도 진행이 맞다', () => {
  const b = bakeryBox();
  assert.equal(b.bunQ(), 'none');
  let n = b.bakeryQuest(); assert.match(n.text, /솜솜/);
  n = tap(n, '좋아요!'); assert.equal(b.fs('tosil').q, 'order'); assert.ok(n.chips.length >= 5);
  assert.ok(n.choices.some(c => c.label === '🔊 듣기'));
  tap(n, '🔊 듣기'); assert.equal(b.said.at(-1), "I'd like a bun, please.");
  // 틀린 순서 → 정답을 보여 주고 다시, 진행은 그대로
  n = tap(n, 'bun'); n = tap(n, "I'd"); assert.equal(n.build, "bun I'd");
  n = tap(n, '✅ 주문하기'); assert.match(n.text, /I'd like a bun, please\./); assert.equal(n.build, ''); assert.equal(b.fs('tosil').q, 'order');
  // 다른 자연스러운 표현으로 정답
  for (const w of ['Can', 'I', 'have', 'a', 'bun']) n = tap(n, w);
  n = tap(n, '✅ 주문하기'); assert.equal(b.fs('tosil').q, 'carry'); assert.match(n.text, /Here you are!/);
  // 저장 → 검사 → 다시 불러오기
  const saved = strictT(JSON.parse(JSON.stringify(save({ friends: b.S.friends }))));
  assert.equal(saved.err, undefined); assert.equal(saved.data.friends.tosil.q, 'carry');
  const b2 = bakeryBox(); b2.S.friends = JSON.parse(JSON.stringify(saved.data.friends));
  assert.equal(b2.bunQ(), 'carry'); assert.match(b2.bakeryQuest().text, /솜솜에게 가져다주렴/);
  const c0 = b2.S.coins; n = b2.bunDeliver(); assert.equal(b2.S.coins, c0 + 25); assert.equal(b2.fs('tosil').q, 'done');
  b2.bunDeliver(); b2.bunDeliver(); assert.equal(b2.S.coins, c0 + 25, '선물은 한 번만');
  const again = strictT(JSON.parse(JSON.stringify(save({ friends: b2.S.friends }))));
  const b3 = bakeryBox(); b3.S.friends = JSON.parse(JSON.stringify(again.data.friends)); assert.equal(b3.bunQ(), 'done');
  assert.equal(b3.bunDeliver().text, 'menu:somsom');
});
test('빵집: 영어를 몰라도 힌트 3단계로 끝까지, 이상한 저장값은 처음 상태로 본다', () => {
  const b = bakeryBox();
  let n = tap(b.bakeryQuest(), '좋아요!');
  n = tap(n, '💡 힌트 1/3'); assert.ok(n.chips.every(c => c.label.includes(' · ')), '낱말 뜻');
  n = tap(n, '💡 힌트 2/3'); assert.match(n.text, /다음 낱말은 "I'd"/);
  n = tap(n, '💡 힌트 3/3'); n = tap(n, '✨ 정답 넣기'); assert.equal(n.build, "I'd like a bun please");
  n = tap(n, '✅ 주문하기'); assert.equal(b.fs('tosil').q, 'carry');
  const c = bakeryBox(); c.S.friends.tosil = { pts: 0, met: true, q: 'evil' }; assert.equal(c.bunQ(), 'none');
  // 제한 시간·실패 벌칙·연속 기록 코드가 없다
  const code = html.slice(html.indexOf('/* BAKERY-START'), html.indexOf('/* BAKERY-END */'));
  assert.ok(!/setTimeout|setInterval|coins\s*-=|streak|연속/.test(code.replace(/연속 기록 없음/, '')));
});

// ---------- 도서관 책 빌리기 (fs('kokkal').q: none → ask → carry → done) ----------
function libraryBox() {
  const box = { S: { coins: 0, friends: {} }, said: [], deco: [] };
  vm.createContext(box);
  vm.runInContext(`const persist = () => {}, sfx = () => {}, engSay = t => said.push(t), confetti = () => {}, render = () => {}, addXP = () => {}, mission = () => {};
    const today = () => 'Sun Nov 29 2026', menu = id => ({ text: 'menu:' + id }), back = id => ({ label: 'back', fn: () => menu(id) });
    const shuffle = a => a.slice(), addFriend = (id, n) => { fs(id).pts += n; }, World = { setLibraryDone: on => deco.push(on) };
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('const heartsOf = '))}
    const normEn = ${html.match(/const normEn = ([\s\S]*?);\nconst BUN_SET/)[1]};
    ${html.slice(html.indexOf('/* LIBRARY-START'), html.indexOf('/* LIBRARY-END */'))}
    this.libraryQuest = libraryQuest; this.libDeliver = libDeliver; this.libOK = libOK; this.libQ = libQ; this.fs = fs;`, box);
  return box;
}
const strictL = d => saveGuard(d, Object.assign({}, cat, { FRIENDS: table('somsom', 'kokkal', 'banjjak') }), { now: 5000 });
test('도서관: 허용 답변 (Can/May/Could, please 유무, 대소문자·문장부호)', () => {
  const b = libraryBox();
  for (const t of ['Can I borrow this book?', 'May I borrow this book?', 'could i borrow this book', 'MAY I BORROW THIS BOOK, PLEASE!', 'Can I borrow this book please']) assert.ok(b.libOK(t), t);
  for (const t of ['Can I eat this book?', 'Give me book!', 'I borrow you this book.', 'Can I borrow this cat?', '']) assert.ok(!b.libOK(t), t);
});
test('도서관: 틀려도 벌점 없이 다시 → 고르기 → 전달 → 선물 한 번만, 저장·백업 복원 뒤에도 진행 유지', () => {
  const b = libraryBox();
  let n = tap(b.libraryQuest(), '좋아요!'); assert.equal(b.fs('kokkal').q, 'ask');
  const c0 = b.S.coins;
  n = tap(n, 'Can I eat this book?'); assert.match(n.text, /먹는 게 아니에요/); assert.match(n.text, /Can I borrow this book\?/);
  assert.equal(b.fs('kokkal').q, 'ask'); assert.equal(b.S.coins, c0, '벌점 없음');
  tap(n, '🔊 듣기'); assert.equal(b.said.at(-1), 'Can I borrow this book?');
  n = tap(n, 'May I borrow this book?'); assert.equal(b.fs('kokkal').q, 'carry');
  // 백업 코드 왕복과 같은 JSON → 저장 검사 → 다시 불러오기
  const saved = strictL(JSON.parse(JSON.stringify(save({ friends: b.S.friends }))));
  assert.equal(saved.err, undefined); assert.equal(saved.data.friends.kokkal.q, 'carry');
  const b2 = libraryBox(); b2.S.friends = JSON.parse(JSON.stringify(saved.data.friends));
  assert.equal(b2.libQ(), 'carry');
  n = b2.libDeliver(); assert.equal(b2.S.coins, 25); assert.equal(b2.libQ(), 'done'); assert.deepEqual([...b2.deco], [true], '도서관 장식');
  assert.ok(b2.fs('kokkal').pts >= 30 && b2.fs('banjjak').pts >= 20, '친밀도 반영');
  b2.libDeliver(); b2.libDeliver(); assert.equal(b2.S.coins, 25, '선물은 한 번만');
  const again = strictL(JSON.parse(JSON.stringify(save({ friends: b2.S.friends }))));
  const b3 = libraryBox(); b3.S.friends = JSON.parse(JSON.stringify(again.data.friends));
  assert.equal(b3.libQ(), 'done'); assert.equal(b3.libDeliver().text, 'menu:banjjak');
});
test('도서관: 힌트 3단계(뜻 → 어색한 말 지우기 → ⭐ 정답)로 영어를 몰라도 끝까지, 이상한 저장값은 처음으로', () => {
  const b = libraryBox();
  let n = tap(b.libraryQuest(), '좋아요!');
  const opts = x => x.choices.filter(c => !/^🔊|^💡/.test(c.label));
  assert.equal(opts(n).length, 5);
  n = tap(n, '💡 힌트 1/3'); assert.ok(opts(n).every(c => c.label.includes(' · ')), '뜻');
  n = tap(n, '💡 힌트 2/3'); assert.equal(opts(n).length, 3);
  n = tap(n, '💡 힌트 3/3'); const star = opts(n).filter(c => c.label.startsWith('⭐'));
  assert.equal(star.length, 2); star[0].fn(); assert.equal(b.fs('kokkal').q, 'carry');
  const c = libraryBox(); c.S.friends.kokkal = { pts: 0, met: true, q: 'hack' }; assert.equal(c.libQ(), 'none');
  const code = html.slice(html.indexOf('/* LIBRARY-START'), html.indexOf('/* LIBRARY-END */'));
  assert.ok(!/setTimeout|setInterval|coins\s*-=|streak/.test(code));
});

// ---------- 내 땅 1단계: 청크·배치·충돌·해금·되돌리기 ----------
function landBox(coins = 100) {
  const box = { S: { coins, land: undefined }, saved: 0 };
  vm.createContext(box);
  vm.runInContext(`${section}\nconst persist = () => { saved++; }, World = { landRefresh: () => {} };
    ${html.slice(html.indexOf('const LAND_ITEMS = {'), html.indexOf('const LAND_RULES'))}
    this.WorldStore = WorldStore; this.landPlace = landPlace; this.landRemove = landRemove; this.landUndoLast = landUndoLast; this.landRewards = landRewards; this.landGrow = landGrow; this.homeBuild = homeBuild; this.homeRemove = homeRemove; this.homeNew = homeNew; this.homePlace = homePlace; this.homeMove = homeMove; this.homeTake = homeTake; this.homeItemAt = homeItemAt; this.landFree = landFree; this.landCanPlace = landCanPlace;`, box);
  return box;
}
const landCat = Object.assign({}, cat, { FRIENDS: table('somsom', 'kokkal', 'tosil') });
const strictLand = d => saveGuard(d, landCat, { now: 5000 });
const fixLand = d => saveGuard(d, landCat, { repair: true, now: 5000 });
const landBase = () => ({ version: 1, unlockedChunks: ['home:0,0', 'home:1,0', 'home:0,1', 'home:1,1'], placed: [], house: { rooms: [] }, activeIsland: 'home', claimed: [] });
test('내 땅 저장: 예전 저장(land 없음)도 그대로 열리고, 정상 land는 그대로 남는다 (백업 왕복 포함)', () => {
  const old = strictLand(save()); assert.equal(old.err, undefined); assert.equal(old.data.land, undefined);
  const land = { version: 1, unlockedChunks: ['home:0,0', 'home:1,0', 'home:0,1', 'home:1,1', 'home:2,0'], placed: [['tree', 'home', 10, 10, 0], ['fence', 'home', 33, 3, 1]], house: { rooms: ['yard'] }, activeIsland: 'home', claimed: ['garden'], pos: ['home', 10.5, 15] };
  const rest = o => { const c = plain(o); delete c.unlockedChunks; return c; };
  const r = strictLand(save({ land: JSON.parse(JSON.stringify(land)) })); assert.equal(r.err, undefined); assert.deepEqual(rest(r.data.land), rest(land));
  for (const c of land.unlockedChunks) assert.ok(r.data.land.unlockedChunks.includes(c), '열려 있던 땅은 그대로: ' + c);
  const back = strictLand(JSON.parse(JSON.stringify(r.data))); assert.equal(back.err, undefined); assert.deepEqual(plain(back.data.land), plain(r.data.land));
});
test('내 땅 저장: 열린 청크 밖·건물 자리·겹침·모르는 물건·보상 없이 늘린 청크는 거부(백업)하고, 기기 저장은 고쳐 읽는다', () => {
  const bad = [
    Object.assign(landBase(), { placed: [['tree', 'home', 48, 3, 0]] }),
    Object.assign(landBase(), { placed: [['tree', 'home', 3, -17, 0]] }),
    Object.assign(landBase(), { placed: [['tree', 'home', 3, 3, 0]] }),
    Object.assign(landBase(), { placed: [['tree', 'home', 9, 9, 0], ['lamp', 'home', 9, 9, 0]] }),
    Object.assign(landBase(), { placed: [['castle', 'home', 9, 9, 0]] }),
    Object.assign(landBase(), { placed: [['tree', 'home', 9.5, 9, 0]] }),
    Object.assign(landBase(), { placed: [['tree', 'home', 9, 9, 7]] }),
    Object.assign(landBase(), { unlockedChunks: [...landBase().unlockedChunks, 'home:3,0'] }),
    Object.assign(landBase(), { grow: 99 }), Object.assign(landBase(), { grow: 1.5 }),
    Object.assign(landBase(), { house: { rooms: ['floor2'] } }),
    Object.assign(landBase(), { activeIsland: 'isle2' }), Object.assign(landBase(), { evil: 1 }), 'land'
  ];
  for (const land of bad) assert.ok(strictLand(save({ land })).err, JSON.stringify(land).slice(0, 80));
  const big = Object.assign(landBase(), { placed: Array.from({ length: 501 }, (_, k) => ['flower', 'home', 6 + (k % 20), 8 + Math.floor(k / 20), 0]) });
  assert.ok(strictLand(save({ land: big })).err, '501개');
  const f = fixLand(save({ land: Object.assign(landBase(), { placed: [['tree', 'home', 9, 9, 0], ['lamp', 'home', 9, 9, 0], ['tree', 'home', 3, 3, 0], ['tree', 'home', 48, 3, 0]], activeIsland: 'isle2' }) }));
  assert.equal(f.err, undefined); assert.deepEqual(plain(f.data.land.placed), [['tree', 'home', 9, 9, 0]]); assert.equal(f.data.land.activeIsland, 'home');
});
test('내 땅 해금: 영어 등급 보상은 문턱마다 한 번만, 청크·방이 열리고 다시 받지 않는다', () => {
  const b = landBox();
  assert.deepEqual(b.landRewards(2).map(r => r.id), []);
  assert.deepEqual(b.landRewards(6).map(r => r.id), ['garden', 'house']);
  const L = b.WorldStore.get();
  assert.ok(L.unlockedChunks.includes('home:2,0') && L.unlockedChunks.includes('home:2,1')); assert.deepEqual([...L.house.rooms], ['yard', 'room', 'floor2']);
  assert.deepEqual(b.landRewards(6).map(r => r.id), [], '두 번 받지 않음');
  assert.deepEqual(b.landRewards(15).map(r => r.id), ['isle2', 'garage']);
  assert.deepEqual(b.landRewards(40).map(r => r.id), ['hall', 'flag', 'terrain']);
  assert.equal(L.unlockedChunks.length, 32, '첫 땅 16 + 두 번째 섬 8 + 눈 언덕 8');
  const r = strictLand(save({ land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined, '보상으로 연 청크는 저장 검사를 통과');
  assert.match(html, /const landGot = review \? \[\] : landRewards\(e\.level\);/);
  assert.equal((html.match(/landRewards\(/g) || []).length, 2, '정의 1 + 레슨 완료 1');
});
test('내 땅 배치·충돌·되돌리기: 놓기·돌리기·치우기(코인 전부 돌려줌)·되돌리기, 단단한 물건은 못 지나감', () => {
  const b = landBox(20);
  assert.equal(b.landPlace('tree', 'home', 10, 10, 1, []), '');
  assert.equal(b.S.coins, 14);
  assert.equal(b.landPlace('lamp', 'home', 10, 10, 0, []), '이미 무언가 놓여 있어요');
  assert.equal(b.landPlace('lamp', 'home', 4, 4, 0, []), '건물 자리예요');
  assert.equal(b.landPlace('lamp', 'home', 48, 4, 0, []), '아직 열리지 않은 땅이에요');
  assert.equal(b.landPlace('flower', 'home', 12, 12, 0, [[12.4, 12.7]]), '친구가 서 있는 자리예요');
  assert.equal(b.landPlace('lamp', 'home', 11, 11, 0, []), '');
  assert.equal(b.landPlace('lamp', 'home', 12, 11, 0, []), '코인이 모자라요');   // 6코인 남음, 가로등 8코인
  const L = b.WorldStore.get();
  assert.equal(b.landFree(L, 'home', 10.5, 10.5), false); assert.equal(b.landFree(L, 'home', 3.2, 3.8), false); assert.equal(b.landFree(L, 'home', 9.5, 10.5), true);
  assert.equal(b.landPlace('flower', 'home', 9, 10, 2, []), ''); assert.equal(b.landFree(L, 'home', 9.5, 10.5), true);
  assert.equal(b.landFree(L, 'home', -16.5, 5), false); assert.equal(b.landFree(L, 'home', 49, 5), false, '열리지 않은 땅');
  assert.equal(b.landFree(L, 'home', -0.5, 5), true, '왼쪽으로도 넓어진 땅');
  const c0 = b.S.coins; assert.equal(b.landRemove('home', 11, 11), ''); assert.equal(b.S.coins, c0 + 8);
  assert.equal(b.landUndoLast(), ''); assert.equal(b.S.coins, c0); assert.ok(L.placed.some(t => t[2] === 11 && t[3] === 11));
  assert.equal(b.landUndoLast(), ''); assert.ok(!L.placed.some(t => t[2] === 9 && t[3] === 10), '꽃 놓기 되돌림');
  assert.equal(L.placed.find(t => t[0] === 'tree')[4], 1, '돌린 방향 저장');
  const r = strictLand(save({ land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined);
});
test('내 땅 저장 창구(WorldStore)와 화면 연결: get·save로만 쓰고, 먼 청크는 그리지 않는다', () => {
  assert.match(html, /const WorldStore = \{\n  kind: 'localStorage',/);
  assert.ok(html.includes('for (const g of Object.values(landChunkG)) g.visible = Math.hypot(g.userData.cx - st.camX, g.userData.cz - st.camZ) < 30;'));
  assert.ok(html.includes("else if (st.area === 'land') [nx, nz] = landMove(st.x, st.z, nx, nz);"), '직접 조종 충돌');
  assert.ok(html.includes("} else if (st.area === 'land' && landRules && !landRules.free(landIsland,"), '걷기 충돌');
  assert.ok(html.includes("const list = st.area === 'village' ? pickV : st.area === 'land' ? pickL : pickH;"));
});

// ---------- 내 땅 2단계: 더 넓은 땅, 영어 레벨마다 넓히기, 예전 저장 지키기 ----------
const landConst = expr => { const box = {}; vm.createContext(box); return vm.runInContext(`${section}\n;JSON.parse(JSON.stringify(${expr}))`, box); };
test('내 땅 넓히기: 첫 땅은 예전의 4배(64×64칸), Lv.2~17은 오를 때마다 겹치지 않게 넓어져 128×128칸', () => {
  const start = landConst('LAND_START'), grow = landConst('LAND_GROW');
  assert.equal(start.length, 16); for (const c of ['home:0,0', 'home:1,0', 'home:0,1', 'home:1,1']) assert.ok(start.includes(c), '예전 첫 땅 포함');
  assert.deepEqual(grow.map(g => g.lv), Array.from({ length: 16 }, (_, k) => k + 2), '레벨마다 하나씩');
  const all = [...start, ...grow.flatMap(g => g.chunks)]; assert.equal(new Set(all).size, all.length, '겹치는 조각 없음'); assert.equal(all.length, 64);
  // 넓어질 때마다 이미 있는 땅과 이어져 있다 (걸어서 갈 수 있다)
  const open = new Set(start); for (const g of grow) { assert.ok(g.chunks.length >= 2, '두 조각 넘게'); let left = g.chunks.slice(); while (left.length) { const k = left.findIndex(c => { const [x, z] = c.split(':')[1].split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => open.has(`home:${x + a},${z + b}`)); }); assert.ok(k >= 0, '이어진 땅'); open.add(left.splice(k, 1)[0]); } }
  const b = landBox(), L = b.WorldStore.get(); assert.equal(b.landGrow(1), null); assert.equal(L.unlockedChunks.length, 16);
  let n = 16; for (let lv = 2; lv <= 17; lv++) { assert.ok(b.landGrow(lv), 'Lv.' + lv); assert.ok(L.unlockedChunks.length > n); n = L.unlockedChunks.length; assert.equal(b.landGrow(lv), null, '두 번 넓어지지 않음'); }
  assert.equal(n, 64); assert.equal(b.landGrow(99), null); assert.equal(b.landGrow(3), null, '레벨이 낮게 들어와도 땅이 줄지 않음'); assert.equal(L.unlockedChunks.length, 64);
  assert.equal(b.landPlace('tree', 'home', -48, -48, 0, []), '', '왼쪽 위 끝'); assert.equal(b.landPlace('tree', 'home', 79, 79, 0, []), '', '오른쪽 아래 끝'); assert.notEqual(b.landPlace('tree', 'home', 80, 79, 0, []), '');
  const r = strictLand(save({ land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined); assert.equal(r.data.land.placed.length, 2); assert.equal(r.data.land.unlockedChunks.length, 64);
  assert.match(html, /const landMore = !review && S\.land \? landGrow\(e\.level\) : null;/);
});
test('예전 저장 지키기: 넓히기 전 저장의 물건·코인·방·자동차·나라가 등급마다 하나도 안 바뀐다 (백업·기기 저장 모두)', () => {
  // 넓히기 전(v118) 규칙으로 만든 저장: 등급별로 열려 있던 청크를 그대로 적었다
  const old = [[[], [], []], [['garden'], ['home:2,0'], ['yard']], [['garden', 'house'], ['home:2,0', 'home:2,1'], ['yard', 'room', 'floor2']],
    [['garden', 'house', 'isle2', 'garage', 'hall', 'flag', 'terrain'], ['home:2,0', 'home:2,1', 'isle2:0,0', 'isle2:1,0', 'home:0,2', 'home:1,2', 'home:2,2', 'isle2:0,1', 'isle2:1,1'], ['yard', 'room', 'floor2']]];
  const kinds = ['tile', 'path', 'brick', 'fence', 'tree', 'bush', 'flower', 'lamp', 'hut', 'tent'];
  for (const [claimed, more, rooms] of old) {
    const chunks = ['home:0,0', 'home:1,0', 'home:0,1', 'home:1,1', ...more], placed = [];
    for (const [k, c] of chunks.entries()) { const [i, xz] = c.split(':'), [cx, cz] = xz.split(',').map(Number); for (const [dx, dz] of [[0, 0], [15, 0], [0, 15], [15, 15], [13, 9]]) placed.push([kinds[placed.length % 10], i, cx * 16 + dx, cz * 16 + dz, k % 4]); }
    const land = { version: 1, unlockedChunks: chunks, placed, house: { rooms }, activeIsland: more.length > 3 ? 'isle2' : 'home', claimed, pos: [more.length > 3 ? 'isle2' : 'home', 9.25, 10.5] };
    if (claimed.includes('garage')) land.car = { parts: CAR_ALL(), color: 2, built: true, rewarded: true };
    if (claimed.includes('hall')) land.nation = { name: 1, flag: { c: 1, e: 2 }, residents: ['somsom'], share: { mode: 'private', invited: [] } };
    for (const read of [strictLand, fixLand]) {
      const r = read(save({ coins: 777, land: JSON.parse(JSON.stringify(land)) })); assert.equal(r.err, undefined);
      assert.equal(r.data.coins, 777, '코인'); assert.deepEqual(plain(r.data.land.placed), placed, '놓은 물건 ' + placed.length + '개');
      for (const k of ['house', 'activeIsland', 'claimed', 'pos', 'car', 'nation']) assert.deepEqual(plain(r.data.land)[k], land[k], k);
      const raw = landBox(777); raw.S.land = JSON.parse(JSON.stringify(land)); raw.landGrow(1); assert.deepEqual(plain(raw.S.land.placed), placed); for (const c of landConst('LAND_START')) assert.ok(raw.S.land.unlockedChunks.includes(c), '들어갈 때 빠진 첫 땅을 채움');
      // 넓어진 땅으로 들어가도 그대로
      const b = landBox(777); b.S.land = JSON.parse(JSON.stringify(r.data.land)); b.landGrow(40); b.landRewards(0);
      assert.deepEqual(plain(b.S.land.placed), placed); assert.equal(b.S.coins, 777);
    }
  }
});
test('나중에 생길 건물 자리: 놓기 전에 막고, 예전에 놓인 물건이 있으면 잃지 않고 코인으로 돌려준다', () => {
  const b = landBox(100), L = b.WorldStore.get();
  assert.equal(b.landPlace('tree', 'home', 22, 36, 0, []), '나중에 건물이 생길 자리예요'); assert.equal(b.S.coins, 100);
  L.placed.push(['hut', 'home', 22, 36, 0], ['tree', 'home', 10, 10, 0]); b.landRewards(20);
  assert.deepEqual(plain(L.placed), [['tree', 'home', 10, 10, 0]]); assert.equal(b.S.coins, 115, '놀이집 15코인');
  const r = fixLand(save({ coins: 50, land: Object.assign(landBase(), { claimed: ['hall'], placed: [['lamp', 'home', 22, 36, 0]] }) })); assert.equal(r.err, undefined); assert.equal(r.data.coins, 58); assert.equal(r.data.land.placed.length, 0);
  const price = landConst('LAND_PRICE'); for (const m of html.slice(html.indexOf('const LAND_ITEMS = {'), html.indexOf('const landItemOpen')).matchAll(/(\w+): \{ cat: [^}]*?price: (\d+)/g)) assert.equal(price[m[1]], +m[2], m[1]);
});

// ---------- 내 땅 3단계: 내 집 짓기 ----------
test('내 집 짓기: 크기만큼 코인을 내고, 레벨·자리·물건을 살피고, 넓히기·옮기기·허물기에서 코인이 맞는다', () => {
  const b = landBox(1000), L = b.WorldStore.get(), at = (o, x, z) => Object.assign(b.homeNew(L), { i: 'home', x, z }, o);
  assert.match(b.homeBuild(at({}, 3, 3), 1), /건물 자리/); assert.match(b.homeBuild(at({}, 45, 10), 1), /열리지 않은/); assert.match(b.homeBuild(at({}, 20, 30), 1), /건물 자리/, '나중에 마을회관이 생길 자리');
  b.landPlace('flower', 'home', 21, 11, 0, []); const c0 = b.S.coins;
  assert.match(b.homeBuild(at({}, 20, 10), 1), /물건/); assert.equal(b.S.coins, c0, '못 지으면 코인을 안 낸다'); assert.equal(L.homes, undefined); b.landRemove('home', 21, 11);
  assert.equal(b.homeBuild(at({}, 20, 10), 1), ''); assert.equal(b.S.coins, 950); assert.equal(L.homes.length, 1);
  assert.equal(b.landFree(L, 'home', 22, 12), false, '집 안으로는 걸어서 못 들어감'); assert.equal(b.landFree(L, 'home', 22, 15.5), true, '문 앞 길'); assert.equal(b.landPlace('tree', 'home', 22, 15, 0, []), '건물 자리예요');
  assert.match(b.homeBuild(at({}, 30, 10), 1), /Lv\.8/, '두 번째 집은 Lv.8'); assert.match(b.homeBuild(at({}, 24, 12), 8), /다른 집/);
  const h = JSON.parse(JSON.stringify(L.homes[0]));
  assert.match(b.homeBuild(Object.assign({}, h, { s: 2 }), 5), /Lv\.12/); assert.equal(b.homeBuild(Object.assign({}, h, { s: 1, x: 19, z: 9 }), 5), ''); assert.equal(b.S.coins, 850, '차이만 낸다'); assert.equal(L.homes.length, 1);
  assert.equal(b.homeBuild(Object.assign({}, L.homes[0], { x: 30, w: 3 }), 5), ''); assert.equal(b.S.coins, 850, '옮기기·색은 무료');
  assert.equal(b.homeBuild(at({}, 19, 9), 8), ''); assert.equal(b.homeBuild(at({}, 6, 20), 20), ''); assert.match(b.homeBuild(Object.assign(at({}, 30, 20), { n: 4 }), 99), /3채/);
  for (const read of [strictLand, fixLand]) { const r = read(save({ coins: b.S.coins, land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined); assert.deepEqual(plain(r.data.land), plain(L)); assert.equal(r.data.coins, b.S.coins); }
  for (const n of [1, 2, 3]) assert.equal(b.homeRemove(n), ''); assert.equal(b.S.coins, 1000, '모두 허물면 처음 코인'); assert.notEqual(b.homeRemove(1), '');
  b.S.coins = 10; assert.match(b.homeBuild(at({}, 20, 10), 1), /코인/); assert.equal(L.homes.length, 0);
});
test('내 집 저장 검사: 겹친 집·모르는 크기나 색·닫힌 땅·번호 겹침·네 채는 거부하고, 기기 저장은 바른 집만 남긴다', () => {
  const H = o => Object.assign({ n: 1, i: 'home', x: 20, z: 10, s: 0, w: 0, f: 0, p: 0, g: 0 }, o), L = homes => Object.assign(landBase(), { homes });
  assert.equal(strictLand(save({ land: L([H()]) })).err, undefined);
  for (const homes of [[H({ s: 3 })], [H({ w: 9 })], [H({ x: 20.5 })], [H({ x: 47 })], [H({ x: 3, z: 3 })], [H({ n: 0 })], [H({ n: 4 })], [H({ i: 'isle2' })], [H({ i: 'in1' })], [H({ evil: 1 })], [H(), H({ x: 30 })], [H(), H({ n: 2, x: 24 })], [null], 'x']) assert.ok(strictLand(save({ land: L(homes) })).err, JSON.stringify(homes));
  const r = fixLand(save({ land: L([H(), H({ n: 2, x: 24 }), H({ n: 3, x: 30 })]) })); assert.equal(r.err, undefined); assert.deepEqual(plain(r.data.land.homes).map(h => h.n), [1, 3]);
  assert.equal(strictLand(save({ land: landBase() })).data.land.homes, undefined, '집이 없던 저장에는 아무것도 더하지 않는다');
});
test('집 안: 벽 안에서만 걷고, 어디에 있었든 내 땅은 바깥에서 시작하며, 집 안 자리는 저장하지 않는다', () => {
  const b = landBox(1000), L = b.WorldStore.get(); b.homeBuild(Object.assign(b.homeNew(L), { i: 'home', x: 20, z: 10 }), 1);
  assert.equal(b.landFree(L, 'in1', 4, 3.5), true); assert.equal(b.landFree(L, 'in1', .2, 3), false); assert.equal(b.landFree(L, 'in1', 7.8, 3), false); assert.equal(b.landFree(L, 'in1', 4, 6.9), false); assert.equal(b.landFree(L, 'in2', 4, 3), false, '없는 집');
  assert.ok(html.includes('const first = !S.land; landIn = 0;')); assert.ok(html.includes("if (p && !p[0].startsWith('in'))"));
});

// ---------- 내 집 가구·가전 ----------
function furnBox(coins = 2000) { const b = landBox(coins), L = b.WorldStore.get(); assert.equal(b.homeBuild(Object.assign(b.homeNew(L), { i: 'home', x: 20, z: 6 }), 20), ''); return [b, L]; }
test('내 집 가구: 놓기·돌리기·옮기기·치우기·되돌리기에서 코인이 맞고, 벽·문 앞·다른 가구와 겹치지 않는다', () => {
  const [b, L] = furnBox(1050), c = () => b.S.coins; assert.equal(c(), 1000);
  assert.match(b.homePlace('bed', 'in2', 0, 0, 0), /집 안/); assert.match(b.homePlace('bed', 'home', 0, 0, 0), /집 안/); assert.match(b.homePlace('castle', 'in1', 0, 0, 0), /없는/); assert.equal(b.landPlace('bed', 'home', 12, 12, 0, []), '없는 물건이에요', '가구는 땅에 못 놓음');
  assert.match(b.homePlace('bed', 'in1', 7, 0, 0), /벽/); assert.match(b.homePlace('bed', 'in1', 0, 5, 0), /벽/); assert.match(b.homePlace('fridge', 'in1', 3, 6, 0), /문 앞/); assert.equal(c(), 1000, '못 놓으면 코인을 안 낸다');
  assert.equal(b.homePlace('bed', 'in1', 0, 0, 0), ''); assert.equal(c(), 940); assert.match(b.homePlace('tv', 'in1', 1, 2, 0), /겹쳐요/);
  assert.equal(b.landFree(L, 'in1', 1.5, 2.5), false, '침대는 못 지나감'); assert.equal(b.landFree(L, 'in1', 2.5, 2.5), true);
  assert.equal(b.homePlace('rug', 'in1', 2, 2, 0), ''); assert.equal(b.landFree(L, 'in1', 3.5, 2.5), true, '양탄자는 밟고 지나감'); assert.equal(b.homePlace('table', 'in1', 2, 2, 0), '', '양탄자 위에 탁자'); assert.match(b.homePlace('rug', 'in1', 3, 3, 1), /겹쳐요/); assert.equal(c(), 895);
  const bed = b.homeItemAt(L, 'in1', 1, 2); assert.equal(bed[0], 'bed'); assert.equal(b.homeItemAt(L, 'in1', 2, 2)[0], 'table'); assert.equal(b.homeItemAt(L, 'in1', 4, 3)[0], 'rug');
  assert.match(b.homeMove(bed, 2, 1, 0), /겹쳐요/); assert.deepEqual(plain(bed), ['bed', 'in1', 0, 0, 0], '못 옮기면 그대로'); assert.equal(b.homeMove(bed, 5, 0, 1), ''); assert.equal(c(), 895, '옮기기는 무료'); assert.equal(b.landFree(L, 'in1', 7.4, 1.5), false, '돌리면 3×2칸');
  assert.equal(b.landUndoLast(), ''); assert.deepEqual(plain(L.placed.find(t => t[0] === 'bed')), ['bed', 'in1', 0, 0, 0]); assert.equal(c(), 895);
  assert.equal(b.homeTake(L.placed.find(t => t[0] === 'bed')), ''); assert.equal(c(), 955); assert.equal(b.landUndoLast(), ''); assert.equal(c(), 895); assert.equal(L.placed.length, 3);
  for (const read of [strictLand, fixLand]) { const r = read(save({ coins: c(), land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined); assert.deepEqual(plain(r.data.land.placed), plain(L.placed)); }
  b.S.coins = 5; assert.match(b.homePlace('tv', 'in1', 5, 0, 0), /코인/);
});
test('내 집 가구: 집을 넓히면 그대로, 작은 집으로 줄일 때 안 들어가면 막고, 허물면 가구 값까지 돌려받는다', () => {
  const [b, L] = furnBox(2050), h = o => Object.assign({}, plain(L.homes[0]), o); let c = b.S.coins;
  for (let x = 0; x < 8; x++) for (const z of [0, 1, 2, 3, 4, 5, 6]) b.homePlace('plant', 'in1', x, z, 0);
  const n = L.placed.length; assert.ok(n >= 48); assert.equal(b.S.coins, c - n * 12);
  for (const s of [1, 2]) { assert.equal(b.homeBuild(h({ s }), 20), ''); const r = strictLand(save({ coins: b.S.coins, land: JSON.parse(JSON.stringify(L)) })); assert.equal(r.err, undefined, '넓힌 집에서도 모든 가구가 바른 자리'); assert.equal(r.data.land.placed.length, n); }
  assert.equal(b.homeBuild(h({ s: 0 }), 20), ''); assert.equal(b.homeBuild(h({ s: 1 }), 20), ''); b.homePlace('tv', 'in1', 10, 0, 0); assert.match(b.homeBuild(h({ s: 0 }), 20), /작은 집/); assert.equal(L.homes[0].s, 1);
  assert.equal(b.homeRemove(1), ''); assert.equal(b.S.coins, 2050, '집값과 가구 값을 모두 돌려받음'); assert.equal(L.placed.length, 0);
});
test('내 집 가구 저장 검사: 없는 집·모르는 가구·벽 밖·문 앞·겹침은 거부하고, 땅 물건과 섞이지 않는다', () => {
  const L = placed => Object.assign(landBase(), { homes: [{ n: 1, i: 'home', x: 20, z: 6, s: 0, w: 0, f: 0, p: 0, g: 0 }], placed });
  assert.equal(strictLand(save({ land: L([['tv', 'in1', 0, 0, 0], ['rug', 'in1', 0, 0, 0], ['tree', 'home', 0, 0, 0]]) })).err, undefined);
  for (const t of [['tv', 'in2', 0, 0, 0], ['tree', 'in1', 0, 0, 0], ['tv', 'home', 10, 10, 0], ['toString', 'in1', 0, 0, 0], ['tv', 'in1', 7, 0, 0], ['tv', 'in1', -1, 0, 0], ['tv', 'in1', 3, 6, 0], ['tv', 'in1', 0, 0, 4], ['tv', 'in1', .5, 0, 0], ['tv', 'in1', 0, 0]]) assert.ok(strictLand(save({ land: L([t]) })).err, JSON.stringify(t));
  const r = fixLand(save({ land: L([['tv', 'in1', 0, 0, 0], ['bed', 'in1', 1, 0, 0], ['lamp', 'in1', 4, 0, 0]]) })); assert.equal(r.err, undefined); assert.deepEqual(plain(r.data.land.placed).map(t => t[0]), ['tv', 'lamp']);
});
test('내 집 가전: 냉장고·TV·세탁기·오븐·에어컨·컴퓨터가 있고, 가구마다 모양·영어 이름·한국어 말이 있다', () => {
  const H = landConst('HOME_ITEMS'); for (const k of ['fridge', 'tv', 'washer', 'oven', 'aircon', 'computer']) assert.ok(H[k] && H[k].on && H[k].off, k);
  for (const [k, it] of Object.entries(H)) { assert.ok(html.includes(`(kind === '${k}')`), k + ' 모양'); assert.ok(it.en && it.say && it.name && it.price > 0, k); }
});

// ---------- 자동차 조립 · 내 나라 ----------
function carBox(opt = {}) {
  const box = { S: { coins: 0, land: undefined, friends: {}, rides: [] }, Q: Object.assign({ tosil: 'none', kokkal: 'none', neurit: 'none', adv: 0 }, opt) };
  vm.createContext(box);
  vm.runInContext(`${section}\nconst persist = () => {}, World = { landRefresh: () => {}, portrait: () => '' };
    const FRIENDS = { tosil: { name: '토실' }, kokkal: { name: '꼬깔' }, somsom: { name: '솜솜' }, neurit: { name: '느릿' }, porong: { name: '포롱' }, banjjak: { name: '반짝' }, ruru: { name: '루루' }, mongsil: { name: '몽실' }, extra: { name: 'x' } };
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('let watered = '))}
    const bunQ = () => Q.tosil, libQ = () => Q.kokkal, advS = () => ({ q1: Q.adv });
    ${html.slice(html.indexOf('const LAND_ITEMS = {'), html.indexOf('const LAND_RULES'))}
    ${html.slice(html.indexOf('const CAR_PART_INFO = {'), html.indexOf('function openGarage()'))}
    ${html.slice(html.indexOf('const nationState = L =>'), html.indexOf('function openNation()'))}
    this.WorldStore = WorldStore; this.landRewards = landRewards; this.carCollect = carCollect; this.carLessonPart = carLessonPart; this.carBuild = carBuild; this.carState = carState;
    this.nationState = nationState; this.nationToggle = nationToggle; this.nationCanFlag = nationCanFlag; this.nationSnapshot = nationSnapshot; this.fs = fs; this.landFree = landFree;`, box);
  return box;
}
test('자동차: 차고가 열려야 부품을 받고, 부품은 레슨·부탁·탐험에서 한 번씩, 다 모아야 조립', () => {
  const b = carBox({ tosil: 'done', kokkal: 'done', adv: 4 });
  b.fs('neurit').q = 'done';   // 해변 조개 찾기 끝냄
  b.landRewards(10);
  assert.deepEqual([...b.carCollect(b.WorldStore.get())], [], '차고 전에는 없음');
  assert.equal(b.carLessonPart(), false);
  b.landRewards(15);
  assert.deepEqual([...b.carCollect(b.WorldStore.get())].sort(), ['engine', 'paint', 'seat', 'wheel']);
  assert.deepEqual([...b.carCollect(b.WorldStore.get())], [], '다시 모아도 같은 부품을 또 받지 않음');
  assert.equal(b.carBuild(b.WorldStore.get()).ok, false, '차체가 없으면 조립 못 함');
  assert.equal(b.carLessonPart(), true); assert.equal(b.carLessonPart(), false, '차체도 한 번만');
  const c0 = b.S.coins, r1 = b.carBuild(b.WorldStore.get());
  assert.equal(r1.ok, true); assert.equal(r1.first, true); assert.equal(b.S.coins, c0 + 50);
  assert.deepEqual([...b.S.rides], ['car']);
  const r2 = b.carBuild(b.WorldStore.get()); assert.equal(r2.first, false); assert.equal(b.S.coins, c0 + 50, '완성 보상은 한 번만');
  assert.deepEqual([...b.S.rides], ['car'], '탈것 목록에 한 번만');
  const saved = strictLand(save({ land: JSON.parse(JSON.stringify(b.WorldStore.get())) })); assert.equal(saved.err, undefined); assert.equal(saved.data.land.car.built, true);
});
test('자동차 저장 검사: 부품이 모자란데 완성·보상받음, 모르는 부품, 완성 안 한 차를 탈것 목록에 넣은 값은 거부', () => {
  const L = Object.assign(landBase(), { claimed: ['garden', 'house', 'isle2', 'garage'] });
  for (const car of [{ parts: ['body'], built: true }, { parts: ['rocket'] }, { parts: [], rewarded: true }, { parts: [], color: 99 }, 'car'])
    assert.ok(strictLand(save({ land: Object.assign({}, L, { car }) })).err, JSON.stringify(car));
  assert.ok(strictLand(save({ land: Object.assign(landBase(), { car: { parts: CAR_ALL(), built: true } }) })).err, '차고 없이 완성');
  const catCar = Object.assign({}, landCat, { RIDES: table('bike', 'car') });
  assert.ok(saveGuard(save({ rides: ['car'], land: Object.assign({}, L, { car: { parts: ['body'] } }) }), catCar, { now: 5000 }).err, '조립 안 한 차');
  const ok = saveGuard(save({ rides: ['car'], rideSel: 'car', land: Object.assign({}, L, { car: { parts: CAR_ALL(), color: 2, built: true, rewarded: true } }) }), catCar, { now: 5000 });
  assert.equal(ok.err, undefined); assert.deepEqual(plain(ok.data.rides), ['car']);
});
function CAR_ALL() { return ['body', 'wheel', 'seat', 'engine', 'paint']; }
test('자동차 탑승·이동·충돌: 집 안에서는 못 타고, 달리기보다 조금만 빠르며, 내 땅에서는 같은 충돌 규칙을 쓴다', () => {
  const m = html.match(/car: \{ lift: ([\d.]+), mul: ([\d.]+) \}/); assert.ok(m);
  const mul = +m[2]; assert.ok(mul > 1 && mul <= 1.3, '달리기보다 조금 빠름: ' + mul);
  assert.ok(5.6 * mul < 7.5, '최대 속도 제한');
  assert.ok(html.includes("rideKind = ok && kind && RIDE3[kind] && (st.area === 'village' || st.area === 'land') ? kind : null;"), '집 안(실내)에서는 소환 안 됨');
  assert.ok(html.includes("if (a !== 'village' && a !== 'land' && rideKind) setRide(null);"), '집에 들어가면 내림');
  // 탈것이든 걷기든 내 땅 이동은 landMove(같은 충돌)를 거친다
  assert.ok(html.includes("const l = Math.min(1, Math.hypot(drive.x, drive.z)), a = Math.atan2(drive.x, drive.z), sp = (2.2 + 3.4 * l) * dt * (rideKind ? RIDE3[rideKind].mul : 1)"));
  const b = carBox(); b.landRewards(15); const L = b.WorldStore.get(); L.placed.push(['fence', 'home', 12, 12, 0]);
  assert.equal(b.landFree(L, 'home', 12.5, 12.5), false); assert.equal(b.landFree(L, 'home', 6.5, 37.5), true, '차고 바닥은 지나갈 수 있음');
  assert.ok(html.includes("rideWheels.push({ m: w, r: .16 })"), '바퀴는 다른 탈것과 같은 형식');
  assert.match(html, /const lo = LOW_GFX \|\| S\.gfxOld, ol = lo \? \{\} : \{ outline: 1\.04 \};/);
});
const natCat = Object.assign({}, cat, { FRIENDS: table('tosil', 'kokkal', 'somsom', 'neurit', 'porong', 'banjjak', 'ruru', 'mongsil') });
const strictNat = d => saveGuard(d, natCat, { now: 5000 });
test('내 나라: 20등급 마을회관 뒤에만, 국기는 30등급, 주민은 친구 단계 이상 8명까지, 공유는 초대한 친구만', () => {
  const b = carBox();
  b.landRewards(19); assert.equal(strictNat(save({ land: Object.assign(JSON.parse(JSON.stringify(b.WorldStore.get())), { nation: { name: 0 } }) })).err !== undefined, true, '회관 전 나라 자료 거부');
  b.landRewards(20); const L = b.WorldStore.get(); assert.equal(b.nationCanFlag(L), false);
  const N = b.nationState(L);
  b.S.friends = {}; for (const id of ['tosil', 'kokkal', 'somsom', 'neurit', 'porong', 'banjjak', 'ruru', 'mongsil', 'extra']) b.fs(id).met = true;
  assert.equal(b.nationToggle(L, 'tosil'), '친구 단계(하트 2개)가 되면 초대할 수 있어요');
  for (const id of ['tosil', 'kokkal', 'somsom', 'neurit', 'porong', 'banjjak', 'ruru', 'mongsil', 'extra']) b.fs(id).pts = 250;
  for (const id of ['tosil', 'kokkal', 'somsom', 'neurit', 'porong', 'banjjak', 'ruru', 'mongsil']) assert.equal(b.nationToggle(L, id), '');
  assert.equal(b.nationToggle(L, 'extra'), '주민은 8명까지예요'); assert.equal(N.residents.length, 8);
  assert.equal(b.nationToggle(L, 'ruru'), ''); assert.equal(N.residents.length, 7, '다시 누르면 내보냄');
  b.landRewards(30); assert.equal(b.nationCanFlag(L), true);
  assert.equal(b.nationSnapshot(L, 'pal1'), null, '기본은 나만 보기');
  N.share = { mode: 'invited', invited: ['pal1'] };
  const snap = b.nationSnapshot(L, 'pal1'); assert.ok(snap && snap.v === 1 && !('pos' in snap)); assert.equal(b.nationSnapshot(L, 'stranger'), null, '초대 안 한 사람은 못 봄');
  const ok = strictNat(save({ land: JSON.parse(JSON.stringify(L)) }));
  assert.equal(ok.err, undefined);
  for (const nation of [{ name: 99 }, { name: '내이름' }, { flag: { c: 77 } }, { residents: ['nobody'] }, { share: { mode: 'public' } }, { school: 'x' }])
    assert.ok(strictNat(save({ land: Object.assign(JSON.parse(JSON.stringify(L)), { nation: Object.assign({ name: 0 }, nation) }) })).err, JSON.stringify(nation));
  // 아이가 글자를 직접 쓰는 칸이 없다
  const ui = html.slice(html.indexOf('function openNation()'), html.indexOf('function landTalk('));
  assert.ok(!/<input|<textarea|contenteditable/i.test(ui));
});

// ---------- 꽃집 퀘스트 (fs('porong').q2: none → ask → plant → done) ----------
function flowerBox() {
  const box = { S: { coins: 0, friends: {} }, said: [], bed: [] };
  vm.createContext(box);
  vm.runInContext(`const persist = () => {}, sfx = () => {}, engSay = t => said.push(t), confetti = () => {}, render = () => {}, addXP = () => {}, mission = () => {}, say = () => {};
    const menu = id => ({ text: 'menu:' + id }), back = id => ({ label: 'back', fn: () => menu(id) }), shuffle = a => a.slice();
    const addFriend = (id, n) => { fs(id).pts += n; }, World = { setFlowerBed: s => bed.push(s), goVillage: (n, r, cb) => cb() };
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('const heartsOf = '))}
    const normEn = ${html.match(/const normEn = ([\s\S]*?);\nconst BUN_SET/)[1]};
    ${html.slice(html.indexOf('/* FLOWER-START'), html.indexOf('/* FLOWER-END */'))}
    this.flowerQuest = flowerQuest; this.flwPlant = flwPlant; this.flwBedTap = flwBedTap; this.flwOK = flwOK; this.flwQ = flwQ; this.fs = fs;`, box);
  return box;
}
const strictF = d => saveGuard(d, Object.assign({}, cat, { FRIENDS: table('somsom', 'porong') }), { now: 5000 });
test('꽃집: 허용 답(Can I have / I\'d like / May I, please 유무, 대소문자·문장부호)', () => {
  const b = flowerBox();
  for (const t of ['Can I have a red flower?', "I'd like a red flower, please.", 'i would like a red flower please', 'MAY I HAVE A RED FLOWER', 'A red flower, please!', 'Can I have a red flower please']) assert.ok(b.flwOK(t), t);
  for (const t of ['Can I eat a red flower?', 'I have a blue car.', 'Red flower give me now!', 'Can I have a blue flower?', '']) assert.ok(!b.flwOK(t), t);
});
test('꽃집: 틀려도 벌점 없이 다시 → 고르기 → 화단에 심기 → 꽃이 핌, 선물 한 번만, 저장 다시 불러와도 단계 유지, 물주기 부탁과 따로', () => {
  const b = flowerBox();
  b.fs('porong').q = 'done';   // 예전 물주기 부탁을 끝낸 저장
  let n = tap(b.flowerQuest(), '좋아요!'); assert.equal(b.fs('porong').q2, 'ask'); assert.equal(b.fs('porong').q, 'done', '물주기 부탁은 그대로');
  n = tap(n, 'Can I eat a red flower?'); assert.match(n.text, /먹는 게 아니에요/); assert.equal(b.S.coins, 0); assert.equal(b.flwQ(), 'ask');
  tap(n, '🔊 듣기'); assert.equal(b.said.at(-1), 'Can I have a red flower?');
  n = tap(n, "I'd like a red flower, please."); assert.equal(b.flwQ(), 'plant'); assert.deepEqual([...b.bed], ['plant']);
  const saved = strictF(JSON.parse(JSON.stringify(save({ friends: b.S.friends })))); assert.equal(saved.err, undefined); assert.equal(saved.data.friends.porong.q2, 'plant');
  const b2 = flowerBox(); b2.S.friends = JSON.parse(JSON.stringify(saved.data.friends)); assert.equal(b2.flwQ(), 'plant');
  b2.flwBedTap(); assert.equal(b2.flwQ(), 'done'); assert.equal(b2.S.coins, 25); assert.ok(b2.bed.includes('bloom'));
  b2.flwBedTap(); assert.equal(b2.flwPlant(), false); assert.equal(b2.S.coins, 25, '선물은 한 번만');
  assert.ok(b2.fs('porong').pts >= 30, '친밀도 반영');
});
test('꽃집: 힌트 3단계로 영어를 몰라도 끝까지, 이상한 저장값은 처음, 마을 화단·대사 반영, 제한 시간 없음', () => {
  const b = flowerBox();
  let n = tap(b.flowerQuest(), '좋아요!');
  const opts = x => x.choices.filter(c => !/^🔊|^💡/.test(c.label));
  n = tap(n, '💡 힌트 1/3'); assert.ok(opts(n).every(c => c.label.includes(' · ')));
  n = tap(n, '💡 힌트 2/3'); assert.equal(opts(n).length, 3);
  n = tap(n, '💡 힌트 3/3'); const star = opts(n).filter(c => c.label.startsWith('⭐')); assert.equal(star.length, 2); star[1].fn(); assert.equal(b.flwQ(), 'plant');
  const c = flowerBox(); c.S.friends.porong = { pts: 0, met: true, q2: 'hacked' }; assert.equal(c.flwQ(), 'none');
  assert.ok(html.includes("World.setFlowerBed(flwQ());"), '켤 때 화단 상태 복구');
  assert.ok(html.includes("greet && id === 'porong' && flwQ() === 'done'"), '포롱 대사 반영');
  const code = html.slice(html.indexOf('/* FLOWER-START'), html.indexOf('/* FLOWER-END */'));
  assert.ok(!/setTimeout|setInterval|coins\s*-=|streak/.test(code));
  assert.ok(strictF(save({ friends: { porong: { pts: 1, q2: 'plant' } } })).err === undefined, 'q2 저장 허용');
});

// ---------- 내 땅 사용성: 분류·미리보기 정보·다음 할 일·진행·경계 ----------
test('내 땅 건축 분류: 7가지 분류에 모든 물건, 크기·방향·비용 정보, 새 물건도 저장 검사 통과', () => {
  const cats = html.match(/const LAND_CATS = (\[[^\n]+\]);/)[1];
  for (const c of ['floor', 'path', 'fence', 'tree', 'flower', 'light', 'house']) assert.ok(cats.includes(`'${c}'`), c);
  const b = landBox(200);
  assert.equal(b.landPlace('hut', 'home', 15, 10, 1, []), ''); assert.equal(b.landPlace('bush', 'home', 16, 10, 0, []), ''); assert.equal(b.landPlace('brick', 'home', 15, 15, 0, []), '');
  const L = b.WorldStore.get();
  assert.equal(b.landFree(L, 'home', 15.5, 10.5), false, '놀이집 못 지나감'); assert.equal(b.landFree(L, 'home', 15.5, 15.5), true, '벽돌길 지나감');
  assert.equal(strictLand(save({ land: JSON.parse(JSON.stringify(L)) })).err, undefined);
  assert.match(html, /const landItemInfo = \(kind, r\) => \{ const it = LAND_ITEMS\[kind\]; return `\$\{it\.e\} \$\{it\.name\} · 1×1칸/);
});
test('내 땅 청크 경계·위치 복구: 이웃 청크 칸도 같은 규칙, 열리지 않은 청크는 막힘, 위치는 옆 칸으로 넘어가지 않게 저장', () => {
  const b = landBox(100), L = b.WorldStore.get();
  assert.equal(b.landPlace('tree', 'home', 15, 3, 0, []), ''); assert.equal(b.landPlace('tree', 'home', 16, 3, 0, []), '');
  assert.equal(b.landFree(L, 'home', 15.99, 3.5), false); assert.equal(b.landFree(L, 'home', 16.01, 3.5), false); assert.equal(b.landFree(L, 'home', 15.5, 4.5), true);
  assert.equal(b.landFree(L, 'home', 47.99, 5), true); assert.equal(b.landFree(L, 'home', 48.01, 5), false, '열리지 않은 이웃 청크');
  assert.equal(b.landPlace('flower', 'home', 47, 31, 0, []), ''); assert.equal(b.landPlace('flower', 'home', 48, 31, 0, []), '아직 열리지 않은 땅이에요');
  assert.ok(html.includes('Math.round((st.x - LX) * 1000) / 1000'), '위치는 0.001 단위로 저장');
});
test('내 땅 다음에 할 일·진행 화면: 하나만 추천, 등급·다음 보상·필요한 경험치', () => {
  const box = { S: { coins: 100, land: undefined, friends: {} }, E: { level: 1, xp: 10 } };
  vm.createContext(box);
  vm.runInContext(`${section}\nconst persist = () => {}, World = { landRefresh: () => {} }, engState = () => E;
    ${lineOf('engNeed')}\n${lineOf('ENG_RANKS')}\n${lineOf('engRank')}
    ${html.slice(html.indexOf('const LAND_ITEMS = {'), html.indexOf('const LAND_RULES'))}
    const CAR_PART_INFO = { body: { e: '🚙', name: '차체', how: '레슨' }, wheel: { e: '🛞', name: '바퀴', how: '빵집' }, seat: { e: '💺', name: '좌석', how: '도서관' }, engine: { e: '⚙️', name: '동력', how: '모험' }, paint: { e: '🎨', name: '색', how: '해변' } };
    ${html.slice(html.indexOf('function landNextTip(L) {'), html.indexOf('function openLandProgress()'))}
    this.WorldStore = WorldStore; this.landNextTip = landNextTip; this.landProgress = landProgress; this.landRewards = landRewards; this.landPlace = landPlace;`, box);
  const L = box.WorldStore.get();
  assert.equal(box.landNextTip(L).act, 'build');
  box.landPlace('flower', 'home', 9, 9, 0, []);
  assert.match(box.landNextTip(L).t, /Lv\.3/);
  const pg = box.landProgress(L); assert.equal(pg.next.id, 'garden'); assert.equal(pg.xpNeed, 55 + 60 - 10); assert.equal(pg.lessons, 2);
  box.landRewards(15); L.car = { parts: ['body'] }; assert.equal(box.landNextTip(L).act, 'garage'); assert.match(box.landNextTip(L).t, /바퀴/);
  box.landRewards(20); L.car = { parts: ['body', 'wheel', 'seat', 'engine', 'paint'], built: true }; assert.equal(box.landNextTip(L).act, 'nation');
});

// ---------- 온라인 친구 나라 방문: 기본 꺼짐, 켜는 조건, 연결 창구 ----------
function onlineBox() {
  const box = { S: { parent: {} } };
  vm.createContext(box);
  vm.runInContext(`${html.slice(html.indexOf('/* ONLINE-START'), html.indexOf('/* ONLINE-END */'))}
    this.ONLINE = ONLINE; this.ONLINE_PHRASES = ONLINE_PHRASES; this.onlineBlockers = onlineBlockers; this.onlineReady = onlineReady; this.OnlineClient = OnlineClient;`, box);
  return box;
}
test('온라인: 기본 꺼짐, 다섯 조건(켜기·WSS 주소·법정대리인 동의 절차·개인정보처리방침·보호자 허용)이 모두 있어야 접속', () => {
  const b = onlineBox();
  assert.equal(b.ONLINE.CHAT_ENABLED, false); assert.equal(b.ONLINE.FREE_TEXT, false); assert.equal(b.ONLINE.GUARDIAN_FLOW_READY, false);
  assert.equal(b.onlineBlockers().length, 5); assert.equal(b.onlineReady(), false);
  const all = { CHAT_ENABLED: true, SERVER: 'wss://rooms.example.org/play', PRIVACY_STATE: 'active', GUARDIAN_FLOW_READY: true };
  assert.equal(b.onlineReady({ parent: { online: true } }, all), true);
  for (const k of Object.keys(all)) assert.equal(b.onlineReady({ parent: { online: true } }, Object.assign({}, all, { [k]: k === 'SERVER' ? 'ws://rooms.example.org' : false })), false, k);
  assert.equal(b.onlineReady({ parent: {} }, all), false, '보호자 허용 없음');
  for (const bad of ['http://x.org', 'ws://x.org', 'wss://', 'wss://x.org/<script>', 'javascript:alert(1)']) assert.equal(b.onlineReady({ parent: { online: true } }, Object.assign({}, all, { SERVER: bad })), false, bad);
});
test('온라인: CSP는 서버 주소가 없으면 외부 연결을 막고, 주소를 정하면 그 WSS 주소만 허용해야 한다', () => {
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  const conn = csp.match(/connect-src ([^;]+);/)[1].trim().split(/\s+/);
  const server = html.match(/SERVER: '([^']*)'/)[1];
  if (!server) assert.deepEqual(conn, ["'self'", 'blob:']);
  else assert.deepEqual(conn, ["'self'", 'blob:', server.replace(/(wss:\/\/[^/]+).*/, '$1')]);
  assert.ok(!/wss?:\/\/\*|\*\s/.test(csp), '와일드카드 금지');
});
test('온라인: 정해진 문장은 서버와 같고, 자유 입력은 보내지 않으며, WSS만 연결한다', async () => {
  const b = onlineBox();
  const { PHRASES } = require(path.join(root, 'server', 'src', 'protocol.js'));
  assert.deepEqual([...b.ONLINE_PHRASES], PHRASES);
  const c = new b.OnlineClient(class { constructor() { throw new Error('연결하면 안 됨'); } });
  await assert.rejects(c.connect('ws://127.0.0.1:1', 't'), /wss-only/);
  assert.equal(c.text('hi'), false); assert.equal(c.say(0), false, '연결 전에는 보내지 않음');
});
test('온라인: 연결이 끊기면 offline을 알리고 오프라인으로 돌아간다 (가짜 소켓)', async () => {
  const b = onlineBox(), sent = [];
  class FakeWS { constructor(url) { this.url = url; FakeWS.last = this; setTimeout(() => this.onopen && this.onopen(), 0); } send(d) { sent.push(JSON.parse(d)); } close() { setTimeout(() => this.onclose && this.onclose(), 0); } }
  const c = new b.OnlineClient(FakeWS); let off = 0; c.on('offline', () => off++);
  await c.connect('wss://rooms.example.org/play', 'tok');
  assert.equal(c.state, 'online'); assert.equal(sent[0].t, 'hello');
  assert.equal(c.say(2), true); assert.equal(c.say(99), false); assert.deepEqual(sent.at(-1), { t: 'say', id: 2 });
  FakeWS.last.onclose(); assert.equal(c.state, 'offline'); assert.equal(off, 1);
  assert.equal(c.say(1), false, '끊긴 뒤에는 보내지 않음');
});
test('온라인: 실제 서버와 연결 → 서버가 꺼지면 오프라인 복귀 (server/에 ws가 있을 때)', async t => {
  let start, signGuardian;
  try { ({ start } = require(path.join(root, 'server', 'index.js'))); ({ signGuardian } = require(path.join(root, 'server', 'src', 'hub.js'))); }
  catch (e) { return t.skip('server/ 패키지가 설치되지 않음 (cd server && npm ci)'); }
  if (typeof WebSocket === 'undefined') return t.skip('Node 기본 WebSocket 없음');
  process.env.MALANG_TEST = '1';
  const secret = 'client-test-secret-0123456789abcdef', srv = await start({ insecureTest: true, secret });
  const b = onlineBox();
  class LocalWS extends WebSocket { constructor(url) { super(url.replace('wss://rooms.example.org/play', `ws://127.0.0.1:${srv.port}`)); } }   // 시험에서만 평문 시험 서버로 돌림
  const c = new b.OnlineClient(LocalWS), got = []; let off = 0;
  c.on('msg', m => got.push(m)); c.on('offline', () => off++);
  await c.connect('wss://rooms.example.org/play', signGuardian(secret, 'kidAAAAA', Date.now() + 60e3));
  for (let k = 0; k < 40 && !got.some(m => m.t === 'hello'); k++) await new Promise(r => setTimeout(r, 50));
  assert.ok(got.some(m => m.t === 'hello'), '보호자 승인 토큰으로 접속');
  await srv.close();
  for (let k = 0; k < 40 && off === 0; k++) await new Promise(r => setTimeout(r, 50));
  assert.equal(off, 1); assert.equal(c.state, 'offline');
});
test('온라인: 개인정보처리방침에 계획(수집 항목·목적·보관 기간·삭제·신고·차단)이 양쪽 언어로 있고, 아직 켜지 않았다고 쓴다', () => {
  const pv = fs.readFileSync(path.join(root, 'www', 'privacy.html'), 'utf8');
  for (const k of ['아직 제공하지 않음', '수집 항목', '이용 목적', '보관 기간', '차단', '신고', '삭제', '법정대리인 동의']) assert.ok(pv.includes(k), k);
  for (const k of ['not offered yet', 'Data collected', 'Purpose', 'Retention', 'block', 'report', 'Deletion', 'legal guardian']) assert.ok(pv.includes(k), k);
  assert.equal((pv.match(/data-online="planned"/g) || []).length, 2);
  assert.ok(!pv.includes('data-online="active"'));
  assert.ok(html.includes("PRIVACY_STATE: 'planned'"), '방침이 계획 단계면 게임도 접속하지 않음');
});

test('온라인: 개인정보처리방침의 신고·차단 보관 설명이 서버 구현 값과 같다', () => {
  const pv = fs.readFileSync(path.join(root, 'www', 'privacy.html'), 'utf8');
  const { REPORT_RETENTION_DAYS } = require(path.join(root, 'server', 'src', 'protocol.js'));
  assert.ok(pv.includes(`신고 기록은 기록한 날부터 ${REPORT_RETENTION_DAYS}일이 지나면 자동으로 지우며`));
  assert.ok(pv.includes(`report records are deleted automatically ${REPORT_RETENTION_DAYS} days after they are made`));
  assert.ok(pv.includes('차단 목록은 차단을 풀 때까지 보관') && pv.includes('block lists are kept until the block is removed'));
  assert.ok(!pv.includes('처리 후 30일'), '구현과 다른 옛 문구 없음');
  const stores = fs.readFileSync(path.join(root, 'server', 'src', 'stores.js'), 'utf8');
  assert.ok(stores.includes('prune(now = this.now())') && stores.includes('remove(a, b)'), '삭제 코드가 있다');
});

// ---------- 캠핑장 퀘스트 (fs('ruru').q2: none → pack → ask → decor → done, 꾸미기 fs('ruru').cs) ----------
function campBox() {
  const box = { S: { coins: 0, friends: {} }, said: [], camp: [], fin: 0 };
  vm.createContext(box);
  vm.runInContext(`const persist = () => {}, sfx = () => {}, engSay = t => said.push(t), confetti = () => {}, render = () => {}, addXP = () => {}, mission = () => {}, say = () => {};
    const menu = id => ({ text: 'menu:' + id }), back = id => ({ label: 'back', fn: () => menu(id) }), shuffle = a => a.slice();
    const addFriend = (id, n) => { fs(id).pts += n; }, World = { setCamp: (c, d) => camp.push([c, d]), campFinale: cb => { fin++; cb && cb(); } };
    ${html.slice(html.indexOf('function fs(id) {'), html.indexOf('const heartsOf = '))}
    const normEn = ${html.match(/const normEn = ([\s\S]*?);\nconst BUN_SET/)[1]};
    ${html.slice(html.indexOf('/* CAMP-START'), html.indexOf('/* CAMP-END */'))}
    this.campQuest = campQuest; this.campOK = campOK; this.campQ = campQ; this.campStyle = campStyle; this.fs = fs;`, box);
  return box;
}
const strictC = d => saveGuard(d, Object.assign({}, cat, { FRIENDS: table('somsom', 'ruru') }), { now: 5000 });
const tapC = (node, label) => { const all = [...(node.chips || []), ...(node.choices || [])]; const c = all.find(x => x.label === label) || all.find(x => x.label.startsWith(label)); assert.ok(c, '버튼 없음: ' + label + ' / ' + all.map(x => x.label).join('|')); return c.fn(); };
test('캠핑장: 허용 답(Can/May/Could I have, I\'d like, please 유무)', () => {
  const b = campBox();
  for (const t of ['Can I have a flashlight?', 'May I have a flashlight, please?', "I'd like a flashlight, please.", 'could i have a flashlight please', 'A FLASHLIGHT, PLEASE!']) assert.ok(b.campOK(t), t);
  for (const t of ['Can I eat a flashlight?', 'I have a flashlight cake.', 'Flashlight! Give!', 'Can I have a TV?', '']) assert.ok(!b.campOK(t), t);
});
test('캠핑장: 준비물(틀려도 벌점 없음) → 영어 부탁 → 꾸미기 → 끝, 단계마다 저장·백업 복구, 선물 한 번', () => {
  const b = campBox(); const saveRound = box => { const r = strictC(JSON.parse(JSON.stringify(save({ friends: box.S.friends })))); assert.equal(r.err, undefined); const nb = campBox(); nb.S.friends = JSON.parse(JSON.stringify(r.data.friends)); return nb; };
  let n = tapC(b.campQuest(), '좋아요!'); assert.equal(b.campQ(), 'pack');
  n = tapC(n, '📺'); assert.match(n.text, /전기가 없어서/); assert.match(n.text, /0\/3/); assert.equal(b.S.coins, 0);
  n = tapC(n, '💡 힌트'); assert.match(n.text, /⛺/);
  n = tapC(n, '⛺'); n = tapC(n, '🔦');
  const b1 = saveRound(b); assert.equal(b1.campQ(), 'pack', '중간 저장 복구(준비물 단계)');
  n = tapC(n, '🛌'); assert.equal(b.campQ(), 'ask');
  const b2 = saveRound(b); assert.equal(b2.campQ(), 'ask');
  n = tapC(b2.campQuest(), 'Can I eat a flashlight?'); assert.match(n.text, /먹는 게 아니에요/); assert.equal(b2.campQ(), 'ask');
  n = tapC(n, '🔊 듣기'); assert.equal(b2.said.at(-1), 'Can I have a flashlight?');
  n = tapC(n, 'May I have a flashlight, please?'); assert.equal(b2.campQ(), 'decor');
  n = tapC(n, '🩵'); n = tapC(n, '🏮'); assert.deepEqual([...b2.camp.at(-1)], [1, 2], '고르는 동안 텐트가 바뀜');
  const b3 = saveRound(b2); assert.equal(b3.campQ(), 'decor');
  n = tapC(b3.campQuest(), '🩵'); n = tapC(n, '🏮'); n = tapC(n, '✅ 다 꾸몄어요!');
  assert.equal(b3.campQ(), 'done'); assert.equal(b3.S.coins, 20); assert.equal(b3.fs('ruru').cs, '1,2'); assert.equal(b3.fin, 1, '펫과 마무리 장면');
  n = tapC(b3.campQuest(), '🎨 텐트 다시 꾸미기'); n = tapC(n, '💛'); n = tapC(n, '✅ 이걸로 바꿀래요');
  assert.equal(b3.S.coins, 20, '다시 꾸며도 선물은 한 번'); assert.equal(b3.fs('ruru').cs, '2,2');
  const b4 = saveRound(b3); assert.equal(b4.campQ(), 'done'); assert.deepEqual([...b4.campStyle()], [2, 2]);
});
test('캠핑장: 힌트 3단계로 끝까지, 이상한 저장값은 처음, 선물 텐트는 끝낸 뒤에만 땅에 놓임, 키보드로 고르기', () => {
  const b = campBox(); b.S.friends.ruru = { pts: 0, met: true, q2: 'ask' };
  let n = b.campQuest();
  const opts = x => x.choices.filter(c => !/^🔊|^💡/.test(c.label));
  n = tapC(n, '💡 힌트 1/3'); assert.ok(opts(n).every(c => c.label.includes(' · ')));
  n = tapC(n, '💡 힌트 2/3'); assert.equal(opts(n).length, 3);
  n = tapC(n, '💡 힌트 3/3'); opts(n).filter(c => c.label.startsWith('⭐'))[0].fn(); assert.equal(b.campQ(), 'decor');
  const c = campBox(); c.S.friends.ruru = { pts: 0, met: true, q2: 'xx', cs: '9,9' }; assert.equal(c.campQ(), 'none'); assert.deepEqual([...c.campStyle()], [0, 0]);
  assert.ok(html.includes("if (!landItemOpen(kind)) return '캠핑장 루루의 부탁을 끝내면 놓을 수 있어요';"));
  assert.ok(html.includes("const landItemOpen = kind => !LAND_ITEMS[kind] || LAND_ITEMS[kind].need !== 'camp' || (typeof campQ === 'function' && campQ() === 'done');"));
  assert.equal(strictC(save({ friends: { ruru: { pts: 1, q2: 'done', cs: '1,2' } } })).err, undefined);
  assert.equal(strictLand(save({ land: Object.assign(landBase(), { placed: [['tent', 'home', 9, 9, 1]] }) })).err, undefined);
  // 대화 선택지는 <button>이고 열릴 때 첫 버튼에 초점 (Enter·Tab으로 고를 수 있다)
  assert.ok(html.includes("const b = document.createElement('button'); b.className = 'chip-word';") && html.includes("box.querySelector('button')?.focus({ preventScroll: true });"));
  const code = html.slice(html.indexOf('/* CAMP-START'), html.indexOf('/* CAMP-END */'));
  assert.ok(!/setTimeout|setInterval|coins\s*-=|streak|연속/.test(code.replace('연속 기록 없음', '')));
});

test('축제 바구니 저장값(최고 점수·코인 횟수·선물·배지)이 엄격 검사와 백업 복원을 그대로 통과한다', () => {
  const d = save({ best: { fest_easy: 210, fest_normal: 380, fest_hard: 655 }, rewardClaims: { 'fest:easy': 5, 'fest:hard': 1, 'fest:gift': 1 }, badges: { festStar: 'Sat Dec 05 2026' }, decor: { owned: ['teddy'], placed: {} } });
  const r = strict(plain(d));
  assert.equal(r.err, undefined);
  assert.deepEqual(plain(r.data.best), { fest_easy: 210, fest_normal: 380, fest_hard: 655 });
  assert.equal(r.data.rewardClaims['fest:gift'], 1); assert.equal(r.data.rewardClaims['fest:easy'], 5);
  assert.equal(r.data.badges.festStar, 'Sat Dec 05 2026');
  // 백업 코드처럼 문자열로 바꿨다가 다시 읽어도 같다
  const again = strict(JSON.parse(JSON.stringify(r.data)));
  assert.deepEqual(plain(again.data.best), plain(r.data.best));
  // 예전 저장(축제 값 없음)도 그대로 읽힌다
  assert.equal(strict(save()).err, undefined);
});

test('새 디자인 사람 아이: 네 명 모두 부드러운 메시(이어진 몸통·관 팔다리·면에 붙은 얼굴 그림·머리카락 껍질), 팔다리 테두리 없음', () => {
  assert.ok(html.includes("const NEW_LOOK = new Set(['female-b', 'female-c', 'male-a', 'male-e']);"));
  for (const k of ['function sweepGeo(', 'function paintGeo(', 'function inflateGeo(', 'function headGeo(', 'function hairGeo(', 'function faceCanvas(', 'function buildHuman2(']) assert.ok(html.includes(k), k);
  assert.ok(html.includes("for (const k of ['idle', 'blink', 'talk', 'happy', 'worry'])"), '표정 그림 5가지');
  const b2 = html.slice(html.indexOf('function buildHuman2('), html.indexOf('const buildHuman = look =>'));
  assert.ok(b2.includes('meshOf(lg, vmat(), hip, 0)') && b2.includes('meshOf(ag, vmat(), sh, 0)'), '팔다리에는 테두리를 붙이지 않는다');
  assert.ok(b2.includes('new T.LatheGeometry('), '몸통·치마는 회전 윤곽 하나');
  assert.ok(b2.includes('const calm = ') && b2.includes("const sway = walk || calm ? 0"), '움직임 줄이기');
  assert.ok(b2.includes('dispose() { own.forEach(x => x.dispose()); ownMat.forEach(x => x.dispose()); ownTex.forEach(x => x.dispose()); }'), '자기 도형·재질·그림만 정리');
  for (const c of HERO_CLIPS_NAMES()) assert.ok(b2.includes(`'${c}'`) || c === 'walk' || c === 'sprint' || c === 'idle', '동작 ' + c);
});
function HERO_CLIPS_NAMES() { return JSON.parse(html.match(/const HERO_CLIPS = (\[[^\]]+\])/)[1].replace(/'/g, '"')); }
test('공룡 4종: 종 목록·3D 설정·종별 모양·재질·해금·먹이에 모두 연결되고, 2D 카드 그림이 모든 표정에서 그려진다', () => {
  const vm2 = require('node:vm');
  const lines = html.split('\n'), a = lines.findIndex(l => l.startsWith('const INK')), b = lines.findIndex(l => l.startsWith('function eggSVG'));
  const box = { S: { pets: [] } }; vm2.createContext(box);
  vm2.runInContext(lines.slice(a, b).join('\n') + '\nthis.SPECIES = SPECIES; this.petSVG = petSVG; this.SPECIES_ORDER = SPECIES_ORDER;', box);
  const foods = [...html.matchAll(/\{ id: '([a-z]+)',\s+e: '/g)].map(m => m[1]);
  for (const sp of ['trex', 'tri', 'stego', 'anky']) {
    assert.ok(box.SPECIES_ORDER.includes(sp), '순서 ' + sp);
    assert.ok(box.SPECIES[sp] && foods.includes(box.SPECIES[sp].fav), '먹이 ' + sp);
    for (const mood of ['normal', 'happy', 'sleep', 'surprise', 'sad']) { const svg = box.petSVG(sp, { mood, stage: 'kid', hat: 'ribbon' }); assert.ok(svg.startsWith('<svg') && svg.length > 800, sp + ' ' + mood); }
    assert.ok(new RegExp(`\\n    ${sp}: +\\{ body: '#`).test(html), 'PET3 ' + sp);
    assert.ok(html.includes(`} else if (spId === '${sp}') {`), 'buildPet 모양 ' + sp);
  }
  const smooth = html.slice(html.indexOf('SMOOTH_SP = new Set(['), html.indexOf('SMOOTH_SP = new Set([') + 120);
  for (const sp of ['trex', 'tri', 'stego', 'anky']) assert.ok(smooth.includes(`'${sp}'`), '매끈한 재질 ' + sp);
  const unlock = html.slice(html.indexOf('const SPECIES_UNLOCK = {'), html.indexOf('const SPECIES_UNLOCK = {') + 800);
  for (const sp of ['tri', 'stego', 'anky']) assert.ok(unlock.includes(`  ${sp}: `), '해금 ' + sp);
  // 무섭거나 뾰족한 표현을 쓰지 않는다 (이빨·발톱 없음)
  const dinoCode = ['trex', 'tri', 'stego', 'anky'].map(sp => html.slice(html.indexOf(`} else if (spId === '${sp}') {`), html.indexOf('} else if (spId ===', html.indexOf(`} else if (spId === '${sp}') {`) + 10))).join('\n');
  assert.ok(!/이빨|teeth|claw|발톱/.test(dinoCode.replace(/이빨·발톱·무서운 표정 없음/g, '')));
});
test('공룡 저장 호환: 저장 검사·백업·친구 코드가 새 종을 받아들인다 (SPECIES 키를 그대로 쓴다)', () => {
  const dcat = Object.assign({}, cat, { SPECIES: table('cat', 'trex', 'tri', 'stego', 'anky') });
  for (const sp of ['trex', 'tri', 'stego', 'anky']) {
    const r = saveGuard(save({ pets: [pet({ sp, name: '공룡' + sp.length, hat: 'ribbon' })] }), Object.assign({}, dcat, { HATS: table('ribbon') }), { now: 5000 });
    assert.equal(r.err, undefined, sp); assert.equal(r.data.pets[0].sp, sp);
    const back = saveGuard(JSON.parse(JSON.stringify(r.data)), Object.assign({}, dcat, { HATS: table('ribbon') }), { now: 5000 }); assert.equal(back.err, undefined, '백업 왕복 ' + sp);
  }
  assert.ok(html.includes('return { SPECIES, HATS,'), '게임의 저장 목록은 SPECIES 전체');
  assert.ok(html.includes("if (!d || typeof d !== 'object' || !has(SPECIES, d.s)"), '친구 코드도 SPECIES 키로 검사');
});

// ---------- 강아지 교체 안전망 (PUPPY_WORLD_MIGRATION_PLAN M-1·M-2): 저장 아이디는 바꾸지 않고 겉모습만 바꾼다 ----------
const PUPPY_SAFE_SPECIES = ['bear', 'bunny', 'dragon', 'fox', 'kitten', 'puppy', 'otter', 'hamster', 'penguin', 'squirrel', 'turtle', 'sheep', 'trex', 'tri', 'stego', 'anky'];
test('강아지 교체 안전망: 펫 종 저장 아이디 16개와 주인공 아이디 5개가 그대로 있다', () => {
  const order = html.split('\n').find(l => l.startsWith('const SPECIES_ORDER = '));
  assert.ok(order, 'SPECIES_ORDER 줄');
  assert.deepEqual(JSON.parse(order.slice(order.indexOf('['), order.lastIndexOf(']') + 1).replace(/'/g, '"')), PUPPY_SAFE_SPECIES, '종 아이디·순서를 바꾸면 옛 저장의 펫이 사라진다');
  const blk = html.slice(html.indexOf('const SPECIES = {'), html.indexOf('const SPECIES_ORDER = '));
  for (const sp of PUPPY_SAFE_SPECIES) assert.ok(blk.includes(`\n  ${sp}: {`), 'SPECIES에 ' + sp);
  assert.ok(html.includes("const HERO_IDS = ['none', 'female-b', 'female-c', 'male-a', 'male-e'];"), '주인공 아이디');
});
test('강아지 교체 안전망: 16종 모두 옛 저장의 이름·레벨·모자·염색·옷이 그대로 읽히고 백업 왕복도 같다', () => {
  const pcat = Object.assign({}, cat, { SPECIES: table(...PUPPY_SAFE_SPECIES) });
  for (const sp of PUPPY_SAFE_SPECIES) {
    const d = save({ pets: [pet({ sp, name: '내펫' + sp.length, level: 12, xp: 33, hat: 'ribbon', dye: 'pink', back: 'cape', top: 'stripe' }), pet({ sp: 'puppy', name: '둘째', level: 2 })], active: 1 });
    for (const read of [x => saveGuard(x, pcat, { now: 5000 }), x => saveGuard(x, pcat, { repair: true, now: 5000 })]) {
      const r = read(plain(d)); assert.equal(r.err, undefined, sp);
      assert.equal(r.data.pets.length, 2, sp + ' 펫 수');
      const q = r.data.pets[0];
      assert.deepEqual([q.sp, q.name, q.level, q.xp, q.hat, q.dye, q.back, q.top], [sp, '내펫' + sp.length, 12, 33, 'ribbon', 'pink', 'cape', 'stripe'], sp);
      const back = saveGuard(plain(r.data), pcat, { now: 5000 }); assert.equal(back.err, undefined, '백업 왕복 ' + sp);
      assert.deepEqual(plain(back.data.pets), plain(r.data.pets), '백업 왕복 같음 ' + sp);
    }
  }
});
test('강아지 교체 안전망: 모르는 종 아이디는 기기 저장에서 펫을 빼 버린다 → 아이디 이름 바꾸기 금지의 근거', () => {
  const r = saveGuard(save({ pets: [pet({ sp: 'maltese' }), pet()] }), cat, { repair: true, now: 5000 });
  assert.equal(r.err, undefined);
  assert.equal(r.data.pets.length, 1, '모르는 종(maltese)의 펫은 빠진다');
  assert.ok(strict(save({ pets: [pet({ sp: 'maltese' })] })).err, '백업 복원은 거부');
});

// ---------- 만든 점프 코스: 코드·저장·오늘의 코스 ----------
function courseLab() {
  const box = {}; vm.createContext(box);
  vm.runInContext(`${html.split('\n').find(l => l.startsWith('const hashStr = '))}\n${html.slice(html.indexOf('const CB_TYPES = ['), html.indexOf('function courseBox()'))}
    this.lab = { cbBuild, cbRead, cbCode, cbRandom, cbLen, dayCourse, CB_WORDS, CB_LEN };`, box);
  return box.lab;
}
test('코스 코드: 만든 코스가 그대로 돌아오고, 바뀐 코드·긴 코스·이상한 글자는 거부한다', () => {
  const L = courseLab(), c = { r: '010202320', n: [1, 7] };
  assert.deepEqual(plain(L.cbRead(L.cbCode(c)).c), c);
  assert.ok(L.cbRead(L.cbCode(c).replace('202', '212')).err, '블록을 바꾸면 거부');
  assert.ok(L.cbRead(L.cbCode({ r: '610'.repeat(16), n: [0, 0] })).err, '너무 긴 코스');
  for (const t of ['', null, 'MALANGF1.abc', 'MALANGC1.<img src=x>-00.a', L.cbCode({ r: '010', n: [0, 0] }), L.cbCode({ r: '010202320', n: [9, 0] })]) assert.ok(L.cbRead(t).err, String(t));
});
test('오늘의 코스: 1년 내내 같은 날은 같은 코스, 뛸 수 있는 간격, 영어 문과 체크포인트가 있다', () => {
  const L = courseLab(), seen = new Set();
  for (let i = 0; i < 365; i++) {
    const d = new Date(2027, 0, 1 + i), g = L.dayCourse(d); assert.deepEqual(plain(g), plain(L.dayCourse(new Date(2027, 0, 1 + i, 20))));
    seen.add(g.r); assert.ok(!L.cbRead(L.cbCode(g)).err, g.r); assert.ok(/^(?:...)*8/.test(g.r) && /^(?:...)*9/.test(g.r), g.r);
    const C = L.cbBuild(g.r, 'x', () => 0), P = C.plats.filter(p => !p.jelly && p.quiz !== 0);
    for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], gap = (a.z - a.d / 2) - (b.z + b.d / 2); assert.ok(gap >= 1.6 && gap <= 2.31, `${g.r} ${k} ${gap}`); assert.ok(b.y - a.y <= (a.pad ? 3 : .5) + 1e-9, `${g.r} 높이 ${k}`); }
  }
  assert.ok(seen.size > 350);
  for (const w of L.CB_WORDS) assert.ok(w.length === 3 && w[1] !== w[2], w[0]);
});
test('만든 코스 저장: 정상은 남고, 이상한 코스·글자는 백업에서 거부하고 기기 저장은 고쳐 읽는다', () => {
  const courses = { mine: [{ r: '010202', n: [0, 1], best: 12.3 }], got: [], day: { k: '2026-12-28', best: 20 }, days: 3 };
  const ok = saveGuard(save({ courses, recent: ['tag'] }), cat, { now: 5000 }); assert.equal(ok.err, undefined); assert.deepEqual(plain(ok.data.courses), courses); assert.deepEqual(plain(ok.data.recent), ['tag']);
  for (const bad of [{ mine: [{ r: '0x', n: [0, 1] }] }, { mine: [{ r: '010', n: [0, 99] }] }, { got: 'x' }, { memo: '글자' }, { day: { k: '<b>', best: 1 } }]) {
    assert.ok(saveGuard(save({ courses: bad }), cat, { now: 5000 }).err, JSON.stringify(bad));
    const f = saveGuard(save({ courses: bad }), cat, { repair: true, now: 5000 }); assert.equal(f.err, undefined); assert.deepEqual(plain(f.data.courses.mine), []); assert.equal(f.data.courses.memo, undefined);
  }
});
