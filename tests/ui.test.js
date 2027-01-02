// 캐릭터 연결과 화면 기준을 확인한다. 실행: node --test tests/ui.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
const order = html.match(/const SPECIES_ORDER = \[([^\]]+)\]/)[1].match(/[a-z]+/g);

test('대표 캐릭터 4종이 맨 앞에 있고, 첫 화면 6종은 앱 아이콘의 멍실이 다음에 사진 dog_1~dog_5 순서(꼬미·노을이·몽글이·나비·포근이)', () => {
  assert.deepEqual(order.slice(0, 4), ['bear', 'bunny', 'dragon', 'fox']);
  assert.ok(html.includes("const START_SPECIES = ['puppy', 'dragon', 'fox', 'bunny', 'kitten', 'bear'];"));
  assert.ok(html.includes("const DOG_IMG = { dragon: 'dog_1', fox: 'dog_2', bunny: 'dog_3', kitten: 'dog_4', bear: 'dog_5', puppy: 'dog_6', turtle: 'dog_7' };"));
});
test('사진 캐릭터: 로컬 assets/characters/ PNG가 있으면 사진, 없으면 그림으로 돌아가고, 외부 주소를 쓰지 않는다', () => {
  assert.ok(html.includes("const CHAR_DIR = 'assets/characters/';"));
  assert.ok(html.includes("const KID_IMG = { idle: 'kid_idle', happy: 'kid_happy', talk: 'kid_talk' };"));
  assert.ok(html.includes('return u ? `<img class="pic${o.sil ?') && html.includes(': petSVG(sp, o);'), '사진이 없으면 지금 그림');
  assert.ok(html.includes('function kidSVG(') && html.includes('kidSVG(st); };'), '어린이 그림 폴백');
  assert.ok(!/encodeURIComponent\(petSVG\(p\.sp/.test(html), '캔버스용 그림도 사진 우선(petSrc)');
  assert.ok(html.includes('probeAllPics();') && html.includes("fetch(CHAR_DIR + 'list.json'"), '켤 때 목록(list.json)에 있는 사진만 확인 (없는 파일 요청 없음)');
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'www', 'assets', 'characters', 'list.json'), 'utf8'));
  for (const f of list.files) assert.ok(fs.existsSync(path.join(__dirname, '..', 'www', 'assets', 'characters', f)), '목록의 사진이 있다: ' + f);
  assert.ok(html.includes('.dex-card .art img.sil,img.pic.sil{filter:brightness(0);opacity:.16}'), '잠금 실루엣');
  // 화면 그림은 모두 petPic을 거친다 (정의·폴백·캔버스 변환만 petSVG)
  const left = html.split('\n').filter(l => l.includes('petSVG(') && !l.includes('function petSVG') && !l.includes(': petSVG(sp, o);') && !l.includes('encodeURIComponent(petSVG(sp, o))'));
  assert.deepEqual(left, [], '직접 petSVG를 쓰는 화면');
  // CSP는 그대로: 외부 이미지 주소 없음
  assert.match(html, /img-src 'self' data: blob:/);
});
test('모든 캐릭터에 2D와 3D 데이터가 있다', () => {
  const sp = html.slice(html.indexOf('const SPECIES = {'), html.indexOf('const SPECIES_ORDER'));
  const pet3 = html.slice(html.indexOf('const PET3 = {'), html.indexOf('};', html.indexOf('const PET3 = {')));
  for (const id of order) {
    assert.ok(new RegExp(`\\n  ${id}: \\{`).test(sp), '2D ' + id);
    assert.ok(new RegExp(`\\n    ${id}: +\\{`).test(pet3), '3D ' + id);
    assert.ok(html.includes(`spId === '${id}'`), '조립 ' + id);
  }
});
test('필요한 동작과 표정이 모두 있다', () => {
  for (const t of ['sad', 'surprise', 'explain', 'cheer', 'jump', 'hop']) assert.ok(new RegExp(`TRICK_LEN = \\{[^}]*\\b${t}:`).test(html), t);
  for (const m of ['surprise', 'talk', 'sleep', 'happy', 'sad']) assert.ok(html.includes(`'${m}'`), m);
});
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
test('글자 색 대비가 충분하다', () => {
  for (const bg of ['#FFF8E9', '#FFFFFF', '#80DDBB', '#FFD36E', '#FF967F', '#75CFFF', '#BDA6F6']) assert.ok(ratio('#35435A', bg) >= 4.5, bg + ' ' + ratio('#35435A', bg));
  assert.ok(ratio('#5E6A80', '#FFFFFF') >= 4.5);
  assert.ok(ratio('#5E6A80', '#FFF8E9') >= 4.5);
});
test('팔레트가 적용됐고 13px보다 작은 글씨가 없다', () => {
  const css = html.slice(html.indexOf('<style>\n@font-face'), html.indexOf('</style>', html.indexOf('<style>\n@font-face')));
  for (const v of ['--wall:#FFF8E9', '--sky:#75CFFF', '--mint:#80DDBB', '--butter:#FFD36E', '--lav:#BDA6F6', '--coral:#FF967F', '--ink:#35435A']) assert.ok(css.includes(v), v);
  assert.deepEqual(css.match(/font-size:(?:1[0-2]|[0-9])(?:\.\d+)?px/g), null);
  assert.ok(css.includes('min-height:44px'));
});
test('없는 그림 파일을 가정하지 않는다', () => {
  assert.ok(!/src="[^"]*(bear|mascot|sprite)[^"]*\.(png|webp|glb|gltf)/.test(html));
});
test('영어 음성: 자연스러운 음성을 먼저 고르고, 영어 음성이 없으면 다른 언어로 읽지 않는다', () => {
  const a = html.indexOf('const voiceLang = v =>'), b = html.indexOf('const engVoices = ()', a);
  const ctx = {};
  require('node:vm').createContext(ctx);
  require('node:vm').runInContext(html.slice(a, b) + ';this.voiceScore = voiceScore;', ctx);
  const rank = list => list.map(n => ({ name: n, lang: 'en-US' })).sort((x, y) => ctx.voiceScore(y) - ctx.voiceScore(x))[0].name;
  assert.equal(rank(['Microsoft Zira - English (United States)', 'Google US English']), 'Google US English');
  assert.equal(rank(['Google US English', 'Microsoft Aria Online (Natural) - English (United States)']), 'Microsoft Aria Online (Natural) - English (United States)');
  assert.ok(ctx.voiceScore({ name: 'x', lang: 'en_US' }) >= 10);
  assert.ok(html.includes("if (lang.startsWith('en') && noEngVoice()) { warnNoEngVoice(); return; }"));
});
test('영어 게임 3종이 메뉴에 연결되어 있고 코인 보상에 한도가 있다', () => {
  for (const f of ['function egAlphabet', 'function egCatch', 'function egMatch', 'function openEngGames']) assert.ok(html.includes(f), f);
  assert.ok(html.includes("boundedReward('eg:' + key, 10, 5)"));
  const g = html.slice(html.indexOf('function egShell'), html.indexOf('function openEngGames'));
  assert.ok(!/S\.coins\s*-=/.test(g), '게임에서 코인을 빼앗지 않는다');
});
test('문장 기차·보물찾기·오늘의 미션이 연결되어 있다', () => {
  for (const f of ['function egTrain', 'function startWordHunt', 'function dayWordsQuiz', 'huntStart(list, cb)', 'huntStop()', "de.words = true", 'de.game = true', 'DAY_PET_XP']) assert.ok(html.includes(f), f);
  const h = html.slice(html.indexOf('function startWordHunt'), html.indexOf('function openEngGames'));
  assert.ok(!/setInterval|S\.coins\s*-=/.test(h), '시간제한과 코인 차감이 없다');
  const d = html.slice(html.indexOf('function dayEngState'), html.indexOf('/* ---------- 사용자 시험용 기록'));
  assert.ok(!/streak|연속/.test(d), '연속 기록이 없다');
});
const vmx = require('node:vm');
function musicData() {
  const a = html.indexOf('const MAJOR = ['), b = html.indexOf('const MUSIC_LITE', a), c = {};
  vmx.createContext(c); vmx.runInContext(html.slice(a, b) + ';this.T = MUSIC_TUNES;', c); return c.T;
}
const mod12 = x => ((x % 12) + 12) % 12;
test('음악: 길이가 맞고 음이 조성 안에 있으며, 강박은 코드와 어울린다', () => {
  const T = musicData();
  for (const k of ['house', 'village', 'obby', 'learn', 'game', 'sleep']) assert.ok(T[k], k);
  for (const [k, t] of Object.entries(T)) {
    const span = t.half ? 4 : 8;   // half: 한 마디에 코드 둘
    assert.equal(t.mel.length, t.chords.length * span, k + ' 멜로디 길이');
    let strong = 0, good = 0;
    t.mel.forEach((m, i) => {
      if (m === null) return;
      assert.ok(t.scale.includes(mod12(m)), `${k} ${i}번째 음 ${m}이 조성 밖이에요`);
      if (i % 4 === 0) { const [r, q] = t.chords[Math.floor(i / span)], tri = [r, r + (q[0] === 'm' ? 3 : 4), r + 7, ...({ M7: [r + 11], m7: [r + 10], 7: [r + 10] }[q] || [])].map(mod12); strong++; if (tri.includes(mod12(m))) good++; }
    });
    assert.equal(good, strong, k + ' 강박 음이 코드와 맞지 않아요');
    for (const [r, q] of t.chords) { assert.ok(t.scale.includes(mod12(r)), k); assert.ok(t.scale.includes(mod12(r + (q[0] === 'm' ? 3 : 4))), k + ' 코드 음'); assert.ok(t.scale.includes(mod12(r + 7)) || r === 11, k + ' 코드 5음'); }
    const notes = t.mel.filter(m => m !== null).map(m => t.tonic + m);
    assert.ok(Math.min(...notes) >= 55 && Math.max(...notes) <= 90, k + ' 음역');
    assert.ok(t.bpm >= 50 && t.bpm <= 150, k + ' 빠르기');
  }
});
test('음악: 모든 곡의 악기와 반주가 만들어져 있고, 악기 음정이 정확하다', () => {   // 01-02 사용자 요청으로 케이팝 반주를 더함
  const T = musicData(), a = html.indexOf('const SMP_SR = 32000'), b = html.indexOf('function smpBuf(', a), c = {};
  vmx.createContext(c); vmx.runInContext(html.slice(a, b) + ';this.I = SMP_INST;', c);
  for (const [k, t] of Object.entries(T)) { for (const i of [t.lead, t.alt].filter(Boolean)) assert.ok(c.I[i], k + ' 악기 ' + i); assert.ok(html.includes("tune.comp === '" + t.comp + "'") || t.comp === 'roll', k + ' 반주'); }
  for (const [i, m] of [['guitar', 56], ['guitar', 72], ['bass', 42], ['piano', 72], ['kalimba', 76], ['synth', 72], ['stab', 68], ['sbass', 42]]) {
    const f = 440 * Math.pow(2, (m - 69) / 12), y = c.I[i](f), pow = cents => { const w = 2 * Math.PI * f * Math.pow(2, cents / 1200) / 32000; let r = 0, q = 0; for (let n = 0; n < 16000; n++) { const h = .5 - .5 * Math.cos(2 * Math.PI * n / 16000); r += y[4000 + n] * h * Math.cos(w * n); q += y[4000 + n] * h * Math.sin(w * n); } return r * r + q * q; };
    assert.ok(pow(0) > pow(25) && pow(0) > pow(-25), i + ' ' + m + ' 음정'); assert.ok(y.every(Number.isFinite), i);
  }
  assert.ok(!/function sndChoir|ORCH_BOOST/.test(html), '쓰지 않는 오케스트라 소리는 남기지 않는다');
});
test('강아지 걸음: 움직인 거리만큼 발을 딛고, 몸을 통째로 튀기지 않는다', () => {
  assert.ok(html.includes('function dogGait(pt, g, fur) {') && html.includes('mixer.update = dt => { gait.before(); tick(dt); gait.after(dt);'));
  const G = html.slice(html.indexOf('function dogGait('), html.indexOf('function glbDogInto('));
  assert.ok(G.includes('S = Math.min(m.v * duty * P'), '보폭은 실제 속도에서 나온다');
  assert.ok(html.includes('if (real) { /* dogGait */ }') && html.includes('? 0 : pet.gait ? 0 : LOOK_UP'), '몸 기울임·튀기기 없음');
  assert.ok(html.includes('* easeGo(dt, a);') && html.includes('function easeGo('), '출발·도착은 부드럽게');
  const fs = require('node:fs'), path = require('node:path'), dir = path.join(__dirname, '..', 'www', 'models', 'dogs');
  for (const f of fs.readdirSync(dir)) { const d = fs.readFileSync(path.join(dir, f)), j = JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12))), n = new Set(j.skins[0].joints.map(i => j.nodes[i].name)); for (const k of ['root', 'spine', 'chest', 'neck', 'head', 'tail', 'tail2', 'earL', 'earR', ...['FL', 'FR', 'BL', 'BR'].flatMap(l => ['up' + l, 'low' + l, 'foot' + l])]) assert.ok(n.has(k), f + ' ' + k); }
});
test('게임에서 부르는 효과음이 모두 만들어져 있다', () => {
  const fx = html.slice(html.indexOf('const SND_FX = {'), html.indexOf('const SND_VOL'));
  const kinds = new Set([...html.matchAll(/\bsfx\('([a-zA-Z]+)'\)/g)].map(m => m[1]));
  assert.ok(kinds.size >= 10);
  for (const k of kinds) assert.ok(new RegExp(`\\n  ${k}\\(b, t\\)`).test(fx), k);
});
test('소리: 게임에 담은 댄스곡 하나 말고는 소리 파일을 쓰지 않고, 영어 음성은 효과음 설정과 분리되어 있다', () => {
  assert.deepEqual(html.match(/[\w/.:-]+\.(mp3|ogg|wav|m4a)(?=["'])/g), ['assets/audio/kpop_puppy.mp3']);   // 01-01 사용자 요청: 게임 안에 담은 댄스곡 하나만 허용
  const a = html.slice(html.indexOf('function engSay'), html.indexOf('function engSay') + 200);
  assert.ok(!a.includes('S.sound'));
  assert.ok(html.includes('SND_VOL') && html.includes("id=\"setMusicVol\""));
});
test('음악: 놀이 곡은 16마디 이상이고 밝은 장조이며 장면마다 다르다', () => {
  const T = musicData();
  for (const k of ['house', 'village', 'obby', 'game']) { assert.ok(T[k].mel.length >= 128, k); assert.ok(T[k].scale.includes(4) && !T[k].scale.includes(3), k + ' 장조'); assert.ok(T[k].bpm >= 90, k); assert.ok(T[k].perc >= 1 && T[k].alt, k + ' 리듬과 악기 바꾸기'); }
  const mels = Object.values(T).map(x => x.mel.join());
  assert.equal(new Set(mels).size, mels.length);
  assert.ok(html.includes('function openSoundTest'));
});
test('영어 게임 9종이 목록에 모두 연결되어 있고, 발음 게임은 마이크를 쓰지 않는다', () => {
  for (const k of ['abc', 'catch', 'match', 'train', 'hunt', 'cafe', 'jungle', 'story', 'speak']) assert.ok(html.includes(`['${k}', '`) && html.includes('list.map(x => row(...x))'), k);
  assert.ok(!/getUserMedia|SpeechRecognition/.test(html));
  const g = html.slice(html.indexOf('function egCafe'), html.indexOf('function openEngGames'));
  assert.ok(!/S\.coins\s*-=/.test(g));
});
test('이야기 모험이 지도와 놀이 메뉴에 있고, 게임이 끝나면 이야기로 돌아온다', () => {
  for (const f of ['function openSaga', 'function sagaPlay', 'function sagaEnd', 'id="eSaga"', 'data-game="saga"', 'if (sagaAfter)', 'cat.sagaLen']) assert.ok(html.includes(f), f);
});
test('학습 보상은 누적 방식이고, 쉬어도 줄어들지 않는다', () => {
  const m = html.slice(html.indexOf('/* ---------- 누적 학습'), html.indexOf('/* ---------- 사용자 시험용 기록'));
  assert.ok(m.includes('STUDY_GIFTS') && m.includes('WEEK_GOAL') && m.includes('e.days = (e.days || 0) + 1'));
  assert.ok(!/days\s*=\s*0[^,]*;.*lastDay|streak|연속 학습|e\.days\s*-=|S\.coins\s*-=/.test(m.replace('days: 0, got: false', '')), '기록을 깎지 않는다');
  assert.ok(html.includes('ENG_GAP = [0, 10 / 1440, 1, 3, 7, 14, 30]'));
  assert.ok(html.includes('n = weak ? 1 :'), '약한 단어는 쉽게');
  assert.ok(html.includes('areaProgress() >= AREA_NEED[k]'));
  assert.ok(html.includes('function openEngReport') && html.includes('id="rpOpen"'));
});

test('어른 영어는 직접 떠올려 쓰는 문제(받아쓰기, 한국어 보고 쓰기)를 낸다', () => {
  const f = html.slice(html.indexOf('function engAdultQuiz'), html.indexOf('function engDlgQ'));
  for (const k of ["type: 'dict'", "type: 'produce'", "engDlgQ(x, 'hear')", "engDlgQ(x, 'type')", "type: 'read'"]) assert.ok(f.includes(k), k);
  assert.ok(html.includes("if (st.adult) return engAdultQuiz(unit);"));
  assert.ok(html.includes("['type', 'dict', 'produce'].includes(q.type)"), '쓰기 문제는 입력창으로');
  assert.ok(html.includes("dict: '잘 듣고 들리는 문장을 그대로 써요'") && html.includes("produce: '한국어를 보고 영어로 써 봐요'"));
  assert.ok(html.includes('i === 0 || !!st.free || engDone'));
});
test('펫은 부드러운 테두리와 재질을 쓴다', () => {
  // 기본은 동화풍 재질(petMat), 저사양·예전 그래픽은 부드러운 만화 재질(toonSoft)
  assert.ok(html.includes("ink: petInk, mat: petMat(dog ? 'puppy' : spId, color)") && html.includes(": toonSoft(c);") && html.includes('gradSoft = new T.DataTexture'));
});
test('MALANG WORLD 2차: 새 표정과 동작, 정답·오답 반응, 영어 메뉴 7개', () => {
  for (const k of ["clap: 1.4", "think: 1.8", "curious: 1.3", "celebrate: 2", "case 'clap'", "case 'think'", "case 'celebrate'", "pt.mouthFlat", "pt.sparkle"]) assert.ok(html.includes(k), k);
  assert.ok(html.includes("petFace(ok ? 'excited' : 'think', ok ? 'clap' : 'think')"), '오답에 화내지 않고 생각하는 얼굴');
  for (const id of ['hubToday', 'eAlbum', 'hubListen', 'hubSentence', 'eGames', 'eReview', 'hubGrowth']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes('function openEngGrowth') && html.includes('const EG_GROUP'));
  assert.ok(html.includes("World.trick(ups.length ? 'celebrate' : 'clap')"));
});

// GLB 파일 검사: glTF 바이너리 머리말과 JSON 묶음을 직접 읽는다
function readGlb(file) {
  const b = fs.readFileSync(path.join(__dirname, '..', 'www', 'models', file));
  assert.equal(b.toString('ascii', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(4), 2);
  const len = b.readUInt32LE(12); return { size: b.length, json: JSON.parse(b.toString('utf8', 20, 20 + len)) };
}
test('새 말랑 베어 GLB: 관절과 얼굴과 애니메이션 10개, 휴대폰에 맞는 크기', () => {
  const { size, json } = readGlb('malang_bear.glb');
  const names = json.nodes.map(n => n.name);
  for (const n of ['MB_root', 'MB_body', 'MB_head', 'MB_skull', 'MB_armL', 'MB_armR', 'MB_legL', 'MB_legR', 'MB_earL', 'MB_earR', 'MB_tail', 'MB_eyeL', 'MB_eyeR', 'MB_mouth']) assert.ok(names.includes(n), n);
  assert.deepEqual(json.animations.map(a => a.name).sort(), ['dance', 'happy', 'idle', 'jump', 'run', 'sad', 'sleep', 'surprised', 'walk', 'wave']);
  assert.ok(json.materials.some(m => /^mat_ffdfb8$/i.test(m.name)), '염색할 털 재질 이름');
  assert.ok(size < 1.5e6, '1.5MB 이하');
});
test('새 광장 GLB와 게임 연결: 실패하면 예전 모습, 오프라인 캐시, 되돌리기 설정', () => {
  const { size, json } = readGlb('malang_plaza.glb');
  assert.ok(json.nodes.some(n => n.name === 'PZ_fountain') && size < 5e5);
  assert.ok(html.includes('<script src="vendor/GLTFLoader.js"></script>') && fs.existsSync(path.join(__dirname, '..', 'www', 'vendor', 'GLTFLoader.js')));
  assert.ok(html.includes("const nb = (spId === 'bear' && !!glbBear && !S.gfxOld && !dogKey) || !!gDog;"), '모델이 없으면 예전 곰');
  assert.ok(html.includes("console.warn('말랑 베어 모델을 불러오지 못해 예전 모습을 써요'"));
  assert.ok(html.includes('id="setGfx"'));
  const sw = fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8');
  for (const f of ['vendor/GLTFLoader.js', 'models/malang_bear.glb', 'models/malang_plaza.glb']) assert.ok(sw.includes(`'${f}'`), f);
});

// ---------- STEP 2: 배포 전 점검이 빌드보다 먼저 실행된다 ----------
test('CI: 시험·점검이 빌드와 배포보다 먼저, 잠금 파일로 설치', () => {
  const wf = f => fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', f), 'utf8');
  const before = (text, a, b) => text.indexOf(a) >= 0 && text.indexOf(b) > text.indexOf(a);
  const steps = t => t.slice(t.indexOf('steps:'));   // 실행 조건(paths)에 적힌 이름은 빼고 단계만 본다
  const an = steps(wf('android.yml')), io = steps(wf('ios.yml')), pg = steps(wf('pages.yml'));
  assert.ok(before(an, 'npm ci', 'npm test') && before(an, 'npm test', 'check_release.js') && before(an, 'smoke_test.js', 'gradlew'), 'android');
  assert.ok(before(io, 'npm ci', 'npm test') && before(io, 'check_release.js', 'xcodebuild'), 'ios');
  assert.ok(before(pg, 'npm test', 'deploy-pages') && before(pg, 'smoke_test.js', 'upload-pages-artifact'), 'pages');
  for (const f of ['android.yml', 'ios.yml', 'pages.yml']) assert.ok(wf(f).includes("'tests/**'"), '시험만 바뀌어도 실행: ' + f);
  for (const f of ['package-lock.json', 'tools/check_release.js', 'tools/smoke_test.js']) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
});
test('개인정보처리방침: 앱 안에서 볼 수 있고, 웹과 앱의 차이를 양쪽 언어로 쓴다', () => {
  const pv = fs.readFileSync(path.join(__dirname, '..', 'www', 'privacy.html'), 'utf8');
  assert.ok(pv.includes('설치형 앱(안드로이드·iOS)은') && pv.includes('The installed apps (Android and iOS)'));
  assert.ok(html.includes('id="privOpen"') && html.includes('<iframe src="privacy.html"'));
});
test('업데이트: 놀이 중에는 새로고침을 미룬다', () => {
  const sw = fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8');
  assert.ok(sw.includes("c.visibilityState === 'visible' ? c.postMessage({ type: 'malang-updated' })"));
  assert.ok(html.includes("e.data.type !== 'malang-updated'") && html.includes('const safe = () => !gameOn && !scrim'));
});

// ---------- STEP 3: 3D 성능 정리 ----------
test('3D 성능: 곰 1.1만·광장 2만 삼각형 이하, 광장은 합친 메시, 장식 충돌 정보', () => {
  const tris = file => { const { json } = readGlb(file); let n = 0; for (const m of json.meshes) for (const pr of m.primitives) { const acc = json.accessors[pr.indices ?? pr.attributes.POSITION]; n += acc.count / 3; } return { n: Math.round(n), json }; };
  const bear = tris('malang_bear.glb'), plaza = tris('malang_plaza.glb');
  assert.ok(bear.n <= 11000, '곰 삼각형 ' + bear.n);
  assert.ok(plaza.n <= 20000, '광장 삼각형 ' + plaza.n);
  assert.ok(plaza.json.meshes.length <= 40, '광장 메시(그리기 횟수) ' + plaza.json.meshes.length);
  const root = plaza.json.nodes.find(n => n.name === 'PZ_root');
  assert.ok(root && Array.isArray(root.extras?.colliders) && root.extras.colliders.length >= 8, '장식 충돌 정보');
  for (const c of root.extras.colliders) assert.ok(c.length === 3 && c.every(Number.isFinite) && c[2] > 0 && c[2] < 2);
  assert.ok(html.includes('OBS.push({ x0: x - r, x1: x + r, z0: z - 1.5 - r, z1: z - 1.5 + r })'));
});
test('저사양 재질, 펫 교체 시 재질 정리, 표정 전환 깜빡임', () => {
  assert.ok(html.includes('const LOW_GFX = (navigator.hardwareConcurrency || 8) <= 4') && html.includes('LOW_GFX ? new T.MeshStandardMaterial(opt)'));
  assert.ok(html.includes('if (pet) { scene.remove(pet.root); if (pet.dispose) pet.dispose(); }') && html.includes('prScene.remove(parts.root); if (parts.dispose) parts.dispose();'));
  assert.ok(html.includes('now - (f.swapT || 0) < 90'));
});

// ---------- STEP 4: 첫 모험 「첫 번째 별빛 조각」 ----------
const vmMod = require('node:vm');
const fnSrc = name => { const i = html.indexOf(`\nfunction ${name}(`); assert.ok(i >= 0, name); return html.slice(i + 1, html.indexOf('\n}\n', i) + 2); };
// 모험 함수를 꺼내 가짜 게임 위에서 실행한다 (화면·3D 없이 규칙만 확인)
function advSandbox(q1 = 0) {
  const log = { xp: 0, marks: [], badges: [], persist: 0, quest: [], say: [] };
  const ctx = {
    S: { adv: { q1, hint: 0, shards: [] }, coins: 50 }, log,
    ADV_NPC: 'somsom', ADV_REWARD: { xp: 40, words: ['red', 'key'], badge: 'firstShard', shard: 'village' },
    ADV_KO: { red: '빨간', blue: '파란', yellow: '노란' }, ADV_EN: { red: 'red', blue: 'blue', yellow: 'yellow' }, ADV_HEX: { red: '#f00', blue: '#00f', yellow: '#ff0' },
    ADV_LINE: { lost: ['a', 'b'], find: ['a', 'b'], hint: ['Look for the red one!', '빨간색을 찾아봐!'], give: ['a', 'b'], open: ['a', 'b'], thanks: ['Thank you!', '고마워!'], star: ['We found the first star!', '첫 번째 별을 찾았어!'] },
    ADV_ICON: { key: () => '' }, advBusy: false,
    advS() { return ctx.S.adv; }, advName: () => '솜솜', advSay: p => log.say.push(p[0]), advPop() {}, advShowAct() {}, renderAdv() {}, renderHUD() {}, advShardScreen() {},
    addXP: n => { log.xp += n; }, engMark: (w, ok) => log.marks.push([w, ok]), badge: id => log.badges.push(id), persist: () => { log.persist++; },
    engSay: t => log.say.push(t), say: t => log.say.push(t), sfx() {}, confetti() {}, setTimeout() {},
    World: { quest: (...a) => { log.quest.push(a); return true; }, trick() {} }
  };
  vmMod.createContext(ctx);
  vmMod.runInContext(['advFinish', 'advPick', 'advHint', 'advOpen'].map(fnSrc).join('\n') + '\nthis.advFinish = advFinish; this.advPick = advPick; this.advHint = advHint;', ctx);
  return ctx;
}
test('첫 모험: 보상은 딱 한 번 (경험치·조각·배지·복습 단어)', () => {
  const c = advSandbox(3);
  c.advFinish(); c.advFinish(); c.advFinish();
  assert.equal(c.S.adv.q1, 4);
  assert.equal(c.log.xp, 40);
  assert.deepEqual([...c.S.adv.shards], ['village']);
  assert.deepEqual(c.log.badges, ['firstShard']);
  assert.deepEqual(c.log.marks.map(m => m.join(':')), ['red:true', 'key:true']);
});
test('첫 모험: 다른 색 열쇠는 벌점 없이 힌트만 올라가고, 빨간 열쇠면 들고 간다', () => {
  const c = advSandbox(1);
  c.advPick('blue');
  assert.equal(c.S.adv.q1, 1); assert.equal(c.log.xp, 0); assert.equal(c.S.coins, 50);
  c.advHint(true); c.advHint(); c.advHint(); c.advHint();
  assert.equal(c.S.adv.hint, 3, '힌트는 3단계까지');
  assert.ok(c.log.say.includes('Look for the red one!'));
  c.advPick('red');
  assert.equal(c.S.adv.q1, 2); assert.equal(c.S.adv.hint, 0);
  assert.ok(c.log.quest.some(a => a[0] === 'carry' && a[1] === 'red'));
  c.advPick('red');
  assert.equal(c.S.adv.q1, 2, '단계가 지나면 다시 줍지 않는다');
});
test('첫 모험: 대사·화면·연결이 모두 있다', () => {
  for (const t of ['I lost my red key!', '빨간 열쇠를 잃어버렸어!', 'Find the red key!', '빨간 열쇠를 찾아봐!', 'Look for the red one!', '빨간색을 찾아봐!', 'Thank you!', 'We found the first star!', '첫 번째 별을 찾았어!']) assert.ok(html.includes(t), t);
  for (const f of ['advIntro', 'advShardScreen', 'advDoneScreen', 'advTeaser', 'advBoard', 'advPop', 'renderAdv', 'advShowAct', 'advTap', 'advGive', 'advSetup', 'advTick', 'aqOpen', 'aqState', 'aqShards']) assert.ok(html.includes(`function ${f}(`), f);
  assert.ok(html.includes('id="advCard"') && html.includes('id="actBtn"'));
  assert.ok(html.includes("showNode((id === ADV_NPC && advNode()) || menu(id, true))"), '솜솜 대화 분기');
  assert.ok(html.includes("if (u.use && /^q(key:|chest$|board$|portal$)/.test(u.use)) return advTap(u.use);"), '3D 누르기');
  assert.ok(html.includes('advSetup(root);') && html.includes('movePals(dt); advTick(dt);'));
  assert.ok(html.includes("firstShard: ['⭐', '첫 모험'"), '배지');
  assert.ok(html.includes("const ENG_EXTRA = [['key', '열쇠', '🔑']];"), '복습 단어 key');
  assert.ok(/const TOP = \[[^\]]*'adv'[,\]]/.test(html), '저장 허용 목록');
  assert.ok(html.includes("'.mini, .race-ui, .gate-wrap, .rest, .adv-ov'"), '안내 화면이 뜨면 달리기를 멈춘다');
});
test('첫 모험: 광장 GLB에 모험 소품 노드가 있다', () => {
  const { json } = readGlb('malang_plaza.glb'), names = new Set(json.nodes.map(n => n.name));
  for (const n of ['PZ_mstar', 'PZ_mstarCore', 'PZ_shard0', 'PZ_shard1', 'PZ_shard2', 'PZ_shard3', 'PZ_shard4', 'PZ_chest', 'PZ_chestLid', 'PZ_chestLock', 'PZ_key_red', 'PZ_key_blue', 'PZ_key_yellow', 'PZ_board', 'PZ_portal', 'PZ_portalDisc']) assert.ok(names.has(n), n);
});

// P1: 곰 GLB에 들어 있는 애니메이션을 실제로 재생한다
test('곰 GLB 애니메이션: AnimationMixer로 재생하고 상태별 동작을 고른다', () => {
  const fs2 = require('node:fs'), p2 = require('node:path');
  const h = fs2.readFileSync(p2.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  assert.match(h, /new T\.AnimationMixer\(g\)/);
  assert.match(h, /crossFadeFrom\(prev, fade, false\)/);
  assert.match(h, /if \(pet\.mixer\) \{ pet\.playClip\(petClip\(walking, inAir, rideKind\)\); pet\.mixer\.update\(dt\); \}/);
  assert.match(h, /mixer\.stopAllAction\(\); mixer\.uncacheRoot\(g\)/);   // 펫을 바꿀 때 정리
  // 상태 → 동작 이름은 GLB에 실제로 있는 10개 중에서만 고른다
  const glb = fs2.readFileSync(p2.join(__dirname, '..', 'www', 'models', 'malang_bear.glb'));
  const j = JSON.parse(glb.slice(20, 20 + glb.readUInt32LE(12)).toString());
  const have = new Set(j.animations.map(a => a.name.toLowerCase()));
  const map = h.match(/const CLIP_OF_TRICK = (\{[^}]+\})/)[1];
  const used = new Set([...map.matchAll(/'(\w+)'/g)].map(m => m[1]).concat(['jump', 'walk', 'run', 'sleep', 'happy', 'idle']));
  for (const u of used) assert.ok(have.has(u), u + ' 동작이 GLB에 없음');
});

// 마을 주인공(사람, Kenney Mini Characters CC0)
test('주인공: 모델·라이선스·캐시 목록이 있고, 쓰는 동작이 모델에 모두 있다', () => {
  const fs2 = require('node:fs'), p2 = require('node:path'), www = p2.join(__dirname, '..', 'www');
  const h = fs2.readFileSync(p2.join(www, 'index.html'), 'utf8'), sw = fs2.readFileSync(p2.join(www, 'sw.js'), 'utf8');
  const ids = JSON.parse(h.match(/const HERO_IDS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const names = Object.keys(eval('(' + h.match(/const HEROES = (\{[^}]+\})/)[1] + ')'));
  assert.deepEqual(names.sort(), ids.filter(i => i !== 'none').sort(), '고르기 화면과 저장 검사 목록이 같아야 함');
  assert.match(fs2.readFileSync(p2.join(www, 'models', 'people', 'LICENSE-Kenney-CC0.txt'), 'utf8'), /CC0/);
  assert.ok(sw.includes('models/people/Textures/colormap.png'));
  const used = ['idle', 'walk', 'sprint', 'jump', 'interact-right', 'emote-yes', 'emote-no'];
  for (const id of names) {
    for (const f of [`models/people/character-${id}.glb`, `models/people/hero-${id}.png`]) { assert.ok(fs2.existsSync(p2.join(www, f)), f); assert.ok(sw.includes(f), 'sw.js: ' + f); }
    const glb = fs2.readFileSync(p2.join(www, 'models', 'people', `character-${id}.glb`));
    const j = JSON.parse(glb.slice(20, 20 + glb.readUInt32LE(12)).toString());
    const have = new Set(j.animations.map(a => a.name));
    for (const u of used) assert.ok(have.has(u), `${id}: ${u}`);
    assert.ok(j.images.every(im => im.uri === 'Textures/colormap.png'), id + ' 텍스처');
  }
  // 집 안은 펫 중심 그대로: 주인공은 마을에서만, 둘이 하기·탈것·경주 때는 숨긴다
  assert.match(h, /const heroOn = \(\) => !!hero && ok && st\.area === 'village' && !duo && !rideKind && !race;/);
  // 펫 이름은 고르기 화면 HTML에 escapeHTML을 거쳐 들어간다
  assert.match(h, /\$\{escapeHTML\(josa\(p\.name, '이', '가'\)\)\} 뒤를 따라와요/);
  assert.match(h, /\$\{escapeHTML\(josa\(p\.name, '을', '를'\)\)\} 돌보고/);
  // 집 안에서는 주인공이 펫을 따라오고, 아이는 예전처럼 펫을 움직인다
  assert.match(h, /const heroHome = \(\) => !!hero && ok && st\.area === 'house' && !duo && !race;/);
  // 쓰다듬기 = 하이파이브, 대화하면 펫이 손을 흔든다
  assert.match(h, /const five = World\.highFive\(\);/);
  assert.match(h, /World\.setTalking\(id, true\); World\.trick\('wave'\);/);
  // 처음 시작 순서: 펫·이름 → 첫 장 안내. 사람 주인공 고르기는 ?hero=1일 때만 (2026-12-17 펫이 주인공)
  assert.match(h, /if \(HERO_ON && World\.canHero\(\)\) setTimeout\(\(\) => openHeroPick\(firstChapter\), 500\);/);
});

test('캐릭터 다듬기: 얼굴을 가리는 장식이 없고, 말풍선·주인공이 펫을 덮지 않는다', () => {
  // 용 가방끈은 눈(124) 위를 지나지 않고 볼 아래 배로 둘러 맨다
  assert.ok(!html.includes('M70 106 L146 160'), '옛 가방끈(눈을 가로지름)이 남아 있다');
  // 2D 광택은 12종 공통, 장식과 겹치는 종만 shine 값으로 옮긴다
  assert.match(html, /const plushShine = \(sp\.shine \?/);
  assert.match(html, /\$\{parts\.body\}\$\{plushShine\}\$\{dirt\}\$\{face\}/);
  for (const m of html.matchAll(/shine: \[(-?\d+), (-?\d+)\]/g)) assert.ok(Math.abs(+m[1]) <= 20 && Math.abs(+m[2]) <= 30, 'shine 이동이 너무 크다');
  // 3D 하이라이트: 다람쥐는 도토리 모자 아래
  assert.match(html, /const \[hlx, hly\] = sk === 'squirrel' \? \[-\.32, \.06\] : \[-\.22, \.29\];/);
  // 말풍선은 종마다 머리 꼭대기(귀·모자 포함) 위에 뜬다
  assert.match(html, /pt\.top = c\.hat \+ \.15 \+ \.38/);
  assert.match(html, /screen\(pet\.isEgg \? 1\.5 : \(pet\.top \|\| 1\.75\)/);
  // 집 안 주인공은 펫이 안쪽으로 걸어갈 때 카메라와 펫 사이를 막지 않게 옆으로 비킨다
  assert.match(html, /if \(heroWalk && back && back\[1\] > st\.z - \.2 && Math\.abs\(back\[0\] - st\.x\) < 1\.3\) back = houseMove\(/);
  // 주인공 고르기 카드는 그림을 크게
  assert.ok(html.includes('.item.hero-card .art{width:96px;height:96px}'));
  assert.equal((html.match(/class="item hero-card\$\{/g) || []).length, 2);
});

test('게임 스크립트 전체에 문법 오류가 없다 (따옴표 하나만 틀려도 첫 화면이 뜨지 않음)', () => {
  const vm = require('node:vm');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.ok(scripts.length >= 1);
  for (const [i, code] of scripts.entries()) assert.doesNotThrow(() => new vm.Script(code, { filename: `index.html 스크립트 ${i + 1}` }));
});

test('곰 선생님: 2D·저사양 3D는 크림색, 기본 3D(GLB) 곰은 코드로 안경을 쓴다', () => {
  const bear = html.slice(html.indexOf('  bear: {'), html.indexOf('  bunny: {'));
  assert.ok(bear.includes("kind: '비숑 선생님'") && bear.includes('stroke="#4A7FD6"'), '2D: 비숑 선생님 + 파란 안경');
  assert.match(html, /bear: +\{ body: '#FFDCB0'/);
  assert.match(html, /const skull = n\('MB_skull'\);\n    if \(skull\) \{/);
  assert.match(html, /new T\.TorusGeometry\(r, r \* \.11, 8, 28\)/);
  assert.match(html, /pt\.dispose = \(\) => \{ geos\.forEach\(x => x\.dispose\(\)\);/);
});

test('동화풍 펫 재질: 게임 안에서 만든 털 결, 저사양·예전 그래픽은 기존 만화 재질', () => {
  assert.match(html, /const petMat = \(spId, c\) => !LOW_GFX && !S\.gfxOld && PLUSH_SP\.has\(spId\)/);
  assert.match(html, /'#FFFFFF' \? plush\(c, SMOOTH_SP\.has\(spId\)\) : toonSoft\(c\);/);
  assert.match(html, /ink: petInk, mat: petMat\(dog \? 'puppy' : spId, color\) \}\);/);   // 강아지 시제품은 털 재질(용 아이디라도 매끈하지 않게)
  assert.ok(html.includes("SMOOTH_SP = new Set(['dragon', 'turtle', 'penguin'"), '용·거북·펭귄(과 공룡)은 매끈한 재질');
  const plushList = html.slice(html.indexOf('const PLUSH_SP = new Set(['), html.indexOf('SMOOTH_SP = new Set'));
  for (const sp of order) assert.ok(plushList.includes(`'${sp}'`), sp + ' 재질 목록');
  // 털 결은 캔버스로 만든다 (외부 이미지 파일 없음)
  const fur = html.slice(html.indexOf('function furNormal()'), html.indexOf('const plush = '));
  assert.ok(fur.includes("document.createElement('canvas')") && !/\.png|\.jpg|loader|fetch/i.test(fur));
});

test('광장 재질·빛: 나무·돌·물을 나누고, 저사양은 기존 재질·가벼운 그림자, 밤 설정과 이어지는 햇빛', () => {
  assert.match(html, /if \(!kind \|\| LOW_GFX\) return glbMat\(src\);/);
  assert.match(html, /if \(!LOW_GFX\) ensureUV\(o\.geometry\); o\.material = plazaMat\(o\.material\);/);
  assert.ok(html.includes("renderer.shadowMap.type = LOW_GFX ? T.PCFShadowMap : T.PCFSoftShadowMap"));
  assert.ok(html.includes('sun.shadow.mapSize.set(LOW_GFX ? 512 : 1024, LOW_GFX ? 512 : 1024)'));
  assert.ok(html.includes('sun.color.setRGB(1, .95 - .13 * st.night, .86 + .14 * st.night)'));
  // 그라데이션 하늘은 카메라를 따라가고, 밤·비에는 어두워지며, 안개와 상관없이 그린다
  assert.ok(html.includes('skyDome.position.copy(camera.position)') && html.includes('side: T.BackSide, depthWrite: false, fog: false'));
  // 예전 그래픽(gfxOld)에서는 광장 모델 자체를 쓰지 않는다 (되돌리기 유지)
  assert.match(html, /function usePlaza\(\) \{\n    if \(!glbPlaza \|\| !villageG \|\| S\.gfxOld\) return;/);
  const tiles = html.slice(html.indexOf('function normalTile(kind)'), html.indexOf('function ensureUV('));
  assert.ok(tiles.includes("document.createElement('canvas')") && !/\.png|\.jpg|fetch|loader/i.test(tiles), '결 타일은 게임 안에서 만든다');
});

test('주인공(사람) 4명: 코드로 만든 둥근 동화풍 모습, 쓰는 동작 이름이 모두 있고, 고르기 카드는 새 모습 초상', () => {
  const H = html.slice(html.indexOf('const HUMAN = {'), html.indexOf('const HERO_CLIPS'));
  for (const id of ['female-b', 'female-c', 'male-a', 'male-e']) assert.ok(H.includes(`'${id}':`), id);
  const clips = JSON.parse(html.match(/const HERO_CLIPS = (\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const trick = html.match(/HERO_TRICK = \{([^}]+)\}/)[1].match(/'([a-z-]+)'/g).map(x => x.slice(1, -1));
  const used = new Set([...trick, ...[...html.matchAll(/heroPlay\(([^;]+)\);/g)].flatMap(m => (m[1].match(/'([a-z-]+)'/g) || []).map(x => x.slice(1, -1)))]);
  for (const c of used) assert.ok(clips.includes(c), '동작 없음: ' + c);
  assert.ok(html.includes('canHero() { return ok && !S.gfxOld; },'), '외부 모델 없이 바로 보임');
  assert.match(html, /if \(hero\) \{ scene\.remove\(hero\.g\); hero\.dispose\(\); hero = null; \}/);
  assert.ok(html.includes('dispose() { own.forEach(x => x.dispose()); ownMat.forEach(x => x.dispose()); }'), '공유 도형·재질은 지우지 않고 자기 것(도형·그림자 재질)만 정리');
  assert.ok(html.includes('<img src="${World.heroPortrait(id) || `models/people/hero-${id}.png`}"'));
});

test('주인공 그림체 맞추기: 4명 모델 정의·대체 초상 파일·동작 이름·표정 부품·크기, 성별 고정 설정 없음', () => {
  const fs2 = require('node:fs'), path2 = require('node:path');
  for (const id of ['female-b', 'female-c', 'male-a', 'male-e']) {
    assert.ok(fs2.existsSync(path2.join(__dirname, '..', 'www', 'models', 'people', `hero-${id}.png`)), '대체 초상 ' + id);
    assert.ok(fs2.existsSync(path2.join(__dirname, '..', 'www', 'models', 'people', `character-${id}.glb`)), '라이선스와 함께 보관한 원본 ' + id);
  }
  assert.ok(fs2.existsSync(path2.join(__dirname, '..', 'www', 'models', 'people', 'LICENSE-Kenney-CC0.txt')));
  const H = html.slice(html.indexOf('const HUMAN = {'), html.indexOf('const HERO_CLIPS'));
  assert.ok(!/girl|boy|여자|남자/.test(H), '성별을 정하는 설정 없음');
  for (const k of ["const face = k => {   // idle | talk | happy | worry", "face(h.talking ? 'talk' : c === 'emote-yes' || c === 'interact-right' ? 'happy' : c === 'emote-no' ? 'worry' : 'idle');", 'hero.talking = !!talking && heroAct <= 0;'])
    assert.ok(html.includes(k), k);
  const sc = +html.match(/root\.scale\.setScalar\(([\d.]+)\);   \/\/ 펫보다 살짝 큰 키/)[1];
  assert.ok(sc >= 1 && sc <= 1.2, '주인공 크기 ' + sc);
  // 저장 호환: 주인공 저장값은 예전 그대로
  assert.ok(html.includes("const HERO_IDS = ['none', 'female-b', 'female-c', 'male-a', 'male-e'];"));
  assert.ok(html.includes("const HEROES = { 'female-b': '하나', 'female-c': '소라', 'male-a': '준', 'male-e': '민' };"));
});

test('주인공 다듬기: 신발 바닥이 땅에 닿고, 네 명마다 다른 소품·옷 모양, 움직임 줄이기 설정을 따른다', () => {
  const hip = .62, shoeY = +html.match(/add\(SPH, H\.shoe, 0, (-[\d.]+), \.05, \.115, ([\d.]+), \.16/)[1], shoeSy = +html.match(/add\(SPH, H\.shoe, 0, -[\d.]+, \.05, \.115, ([\d.]+), \.16/)[1];
  assert.ok(Math.abs(hip + shoeY - shoeSy) < .01, '신발 바닥 높이 ' + (hip + shoeY - shoeSy).toFixed(3));
  const H = html.slice(html.indexOf('const HUMAN = {'), html.indexOf('const HERO_CLIPS'));
  const props = { 'female-b': 'clip:', 'female-c': 'pack:', 'male-a': 'shorts: true', 'male-e': 'bow:' };
  for (const [id, k] of Object.entries(props)) assert.ok(H.split('\n').find(l => l.includes(`'${id}':`)).includes(k), id + ' ' + k);
  assert.ok(html.includes("matchMedia('(prefers-reduced-motion: reduce)').matches"), '움직임 줄이기');
  assert.ok(html.includes('const sway = walk || calm ? 0 : Math.sin(tm * 1.6) * .07;'));
  assert.ok(html.includes("const shg = new T.CircleGeometry(.36, 20)"), '발밑 접지 그림자');
});

// ---------- 말랑 축제 바구니 ----------
const festCtx = (() => {
  const a = html.indexOf('// FEST-LOGIC-START'), b = html.indexOf('// FEST-LOGIC-END');
  const ctx = {}; require('node:vm').createContext(ctx);
  require('node:vm').runInContext(html.slice(a, b) + ';Object.assign(this,{FEST_ITEMS,FEST_LEVELS,FEST_SLOTS,festDeal,festNew,festFree,festPick,festPickShelf,festUndo,festOut,festSuggest,festStars,festOrderText,festLeft});', ctx);
  return ctx;
})();
test('축제 바구니: 판 크기·층·3의 배수가 맞고, 위층 타일은 아래 타일을 딛고 있다', () => {
  const F = festCtx;
  for (const lv of ['easy', 'normal', 'hard']) for (let seed = 1; seed <= 60; seed++) {
    const d = F.festDeal(lv, seed), L = F.FEST_LEVELS[lv];
    assert.equal(d.tiles.length, L.layers.reduce((x, y) => x + y, 0));
    assert.equal(d.tiles.length % 3, 0);
    const per = {}; d.tiles.forEach(t => { per[t.k] = (per[t.k] || 0) + 1; assert.ok(t.k >= 0 && t.k < F.FEST_ITEMS.length); });
    Object.values(per).forEach(n => assert.equal(n % 3, 0, lv + seed));
    assert.equal(Object.keys(per).length, L.kinds);
    const pos = new Set(d.tiles.map(t => `${t.x},${t.y},${t.z}`)); assert.equal(pos.size, d.tiles.length, '같은 자리에 두 개 없음');
    for (const t of d.tiles) { assert.ok(t.x >= 0 && t.x <= 10 && t.y >= 0 && t.y <= 10); if (t.z) assert.ok(d.tiles.some(u => u.z === t.z - 1 && Math.abs(u.x - t.x) < 2 && Math.abs(u.y - t.y) < 2), '떠 있는 타일 없음'); }
  }
});
test('축제 바구니: 모든 판은 정해진 순서로 실제로 풀린다 (바구니가 넘치지 않는다)', () => {
  const F = festCtx;
  for (const lv of ['easy', 'normal', 'hard']) for (let seed = 1; seed <= 200; seed++) {
    const g = F.festNew(lv, seed);
    let maxTray = 0, r;
    for (const id of g.sol) { r = F.festPick(g, id); assert.ok(r.ok, `${lv} ${seed} 고를 수 있어야 함`); maxTray = Math.max(maxTray, g.tray.length); assert.ok(!r.fail, `${lv} ${seed} 실패하면 안 됨`); }
    assert.ok(r.win && g.won && g.over); assert.equal(g.packed, g.sets);
    assert.ok(maxTray < F.FEST_SLOTS);
    assert.equal(F.festStars(g) >= 1, true);
  }
});
test('축제 바구니: 덮인 타일은 못 고르고, 7칸이 차면 실패하며, 실패 뒤에는 더 고를 수 없다', () => {
  const F = festCtx, g = F.festNew('hard', 7);
  const under = g.tiles.find(t => !F.festFree(g.tiles, t));
  assert.equal(F.festPick(g, under.id).ok, false);
  // 같은 종류가 3개 모이지 않게 서로 다른 물건만 골라 바구니를 채운다
  let r;
  for (let n = 0; n < 50 && !g.over; n++) {
    const kinds = g.tray.map(x => x.k);
    const t = g.tiles.find(t => F.festFree(g.tiles, t) && kinds.filter(k => k === t.k).length < 2);
    if (!t) break; r = F.festPick(g, t.id);
  }
  if (g.over && !g.won) { assert.ok(r.fail); assert.equal(g.tray.length, F.FEST_SLOTS); const t = g.tiles.find(t => F.festFree(g.tiles, t)); assert.equal(F.festPick(g, t.id).ok, false); }
});
test('축제 바구니: 되돌리기·꺼내기는 판마다 1번, 포장·주문 점수와 힌트 보너스', () => {
  const F = festCtx, g = F.festNew('normal', 11);
  const free = g.tiles.find(t => F.festFree(g.tiles, t));
  F.festPick(g, free.id); assert.equal(g.tray.length, 1);
  assert.equal(F.festUndo(g), true); assert.equal(g.tray.length, 0); assert.equal(g.tiles[free.id].gone, false);
  F.festPick(g, free.id); assert.equal(F.festUndo(g), false, '두 번째 되돌리기는 안 됨');
  assert.equal(F.festOut(g), true); assert.equal(g.shelf.length, 1); assert.equal(g.tray.length, 0);
  assert.equal(F.festOut(g), false, '두 번째 꺼내기는 안 됨');
  assert.equal(F.festPickShelf(g, 0).ok, true); assert.equal(g.shelf.length, 0);
  // 주문 물건을 정해진 순서로 포장하면 주문 완료: 힌트 없이 +50, 힌트 보면 +40
  const h = F.festNew('normal', 12), o = h.orders[0]; assert.ok(o && !o.hint);
  for (const id of h.sol) F.festPick(h, id);
  assert.ok(h.done >= 1 && h.noHint === h.done);
  assert.equal(h.score, h.sets * 10 + h.done * 50 + 2 * 15);
  const k = F.festNew('normal', 12); k.orders.forEach(x => { x.hint = true; });
  const first = k.orders[0].k; let got = null;
  for (const id of k.sol) { const r = F.festPick(k, id); if (r.order && r.order.k === first) { got = r.order; break; } }
  assert.ok(got && got.hint); assert.equal(k.noHint, 0);
});
test('축제 바구니: 주문 문장·도움·난이도 설정', () => {
  const F = festCtx;
  assert.equal(F.festOrderText({ k: 0, ph: 0 }), 'Three apples, please!');
  assert.equal(F.festOrderText({ k: 4, ph: 1 }), 'Can I have three strawberries?');
  assert.equal(F.festOrderText({ k: 6, ph: 3 }), 'Candies, please!');
  assert.equal(F.FEST_LEVELS.hard.orders, 2); assert.ok(F.FEST_LEVELS.easy.showPic);
  for (const lv of ['easy', 'normal', 'hard']) { const g = F.festNew(lv, 3); assert.equal(g.orders.length, F.FEST_LEVELS[lv].orders); const s = F.festSuggest(g); assert.ok(F.festFree(g.tiles, g.tiles[s])); }
  // 배운 단어가 주문 물건에 먼저 들어간다
  const d = F.festDeal('easy', 5, ['pizza', 'hat']); assert.ok(d.kinds.includes(17) && d.kinds.includes(16));
});
test('축제 바구니: 메뉴 연결, 보상 한도·1회 지급, 코인을 빼앗지 않고 새 저장 필드를 만들지 않는다', () => {
  const g = html.slice(html.indexOf('function openFest('), html.indexOf('function openPlayMenu'));
  assert.ok(html.includes("if (b.dataset.game === 'fest') return openFest();"));
  assert.ok(g.includes("boundedReward('fest:' + level, L.coins, 5)"));
  assert.ok(g.includes('if (paid) return; paid = true;'));
  assert.ok(g.includes("S.rewardClaims['fest:gift'] = 1"));
  assert.ok(!/S\.coins\s*-=/.test(g), '코인을 빼앗지 않는다');
  assert.ok(!/localStorage|fetch\(|WebSocket|Math\.random\(\) *< *[0-9.]+ *\? *'(gift|rare)'/.test(g), '온라인·확률 보상 없음');
  assert.ok(!/S\.fest\b/.test(html), '새 최상위 저장 필드 없음');
  assert.ok(/festStar: \[/.test(html));
  for (const id of ['fsUndo', 'fsOut', 'fsHelp']) assert.ok(g.includes(`id="${id}"`));
  assert.ok(g.includes('aria-label="주문 듣기"') && g.includes("', 덮여 있어요'"));
});
test('졸려도 놀이 메뉴는 열리고(안내만 표시), 몸을 쓰는 놀이는 각자 기운을 검사한다', () => {
  const m = html.slice(html.indexOf('function openPlayMenu()'), html.indexOf('function openArcade('));
  assert.ok(!/if \(p\.energy < 15\) return/.test(m), '메뉴 자체는 막지 않는다');
  assert.ok(m.includes('sleepy ?'));
  for (const f of ['function openRunner()', 'function openGame()', 'function openArcade(def)', 'function startRound(kind)', 'function startDuo(kind)']) {
    const s = html.slice(html.indexOf(f), html.indexOf(f) + 400); assert.ok(/p\.energy < 15\) return say/.test(s), f);
  }
});

test('처음 5분은 놀이 먼저: 알이 깨어나도 영어 창을 억지로 열지 않고, 펫이 권한다', () => {
  const egg = html.slice(html.indexOf('function tapEgg'), html.indexOf('function feed('));
  assert.ok(!egg.includes('openEngAge()'), '알이 깨어날 때 영어 나이 고르기 창을 바로 띄우지 않는다');
  assert.ok(egg.includes('engInviteLater()'), '대신 몇 분 뒤 권하기를 예약한다');
  assert.ok(html.includes("if (q.id === 'feed') setTimeout(engInvite"), '쓰다듬기·밥을 끝내면 권한다');
  const inv = html.slice(html.indexOf('function engInvite()'), html.indexOf('function engInviteLater'));
  assert.ok(inv.includes("classList.add('nudge')") && !inv.includes('openEng'), '권하기는 영어 줄 반짝임과 말풍선뿐, 창을 열지 않는다');
  assert.ok(html.includes('if (p.hatched && engInvitePending())'), '첫 레슨 전에는 다시 켜도 영어 지도를 자동으로 띄우지 않는다');
  assert.ok(html.includes(".eng-bar.nudge .eb-go{animation:none}"), '움직임 줄이기 설정을 지킨다');
  assert.ok(/const AREA_NEED = \{ garden: 2,/.test(html), '마을은 레슨 없이 처음부터 갈 수 있다');
});
test('새싹 모드: 1장(우리 집) 동안은 꼭 필요한 버튼만 보이고, 끝나면 열린다', () => {
  const ids = [...html.slice(html.indexOf('const STORY = ['), html.indexOf('const STORY_MAP')).matchAll(/id: '([a-z0-9]+)'/g)].map(m => m[1]);
  const until = +html.match(/const SPROUT_UNTIL = (\d+);/)[1];
  assert.equal(ids[until], 'outside', 'SPROUT_UNTIL은 2장 첫 단계 자리여야 한다');
  assert.ok(ids.slice(0, until).includes('decor'), '1장 안에 상점(가구) 단계가 있으니 상점 버튼은 숨기지 않는다');
  assert.ok(html.includes("$('#home').classList.toggle('sprout', sproutMode())"), 'HUD가 새싹 모드를 켜고 끈다');
  assert.ok(/sproutMode = \(\) => [^\n]*S\.tut\.old/.test(html), '오래 한 아이는 새싹 모드가 아니다');
  const css = html.match(/#home\.sprout #photoBtn[^{]*\{display:none!important\}/);
  assert.ok(css, '새싹 모드 CSS');
  for (const sel of ['#photoBtn', '#emoteBtn', '#missionBtn', '[data-go="land"]', '[data-act="dex"]']) assert.ok(css[0].includes(sel), sel + ' 숨김');
  for (const sel of ['[data-act="shop"]', '[data-act="feed"]', '[data-go="door"]', '#questBtn', '#engBar', '#settingsBtn']) assert.ok(!css[0].includes(sel), sel + '는 보여야 한다');
  assert.ok(html.includes('return !advReady() || sproutMode() ||'), '1장 동안 첫 모험 카드는 숨긴다(목표는 하나씩)');
  assert.ok(html.includes('#home.sprout .actions{grid-template-columns:repeat(5,1fr)}'));
});
test('점프 코스 손맛: 늦게·미리 눌러도 뛰고, 뛸 때 쭉·닿을 때 꾹, 착지 먼지', () => {
  const ob = html.slice(html.indexOf('  function obbyStep(dt) {'), html.indexOf('  // ---------- 모험 안내 화살표'));
  assert.ok(ob.includes('if (obIn.jump) o.buf = .15;'), '미리 누르기(0.15초)');
  assert.ok(ob.includes('if (o.ground) o.coy = .12;'), '발판 끝 여유(0.12초)');
  assert.ok(ob.includes('o.buf > 0 && (o.ground || o.coy > 0)') && ob.includes('o.buf = o.coy = 0;'), '한 번 누르면 한 번만 뛴다');
  assert.ok(/pl\.pad\) \{[^\n]*o\.coy = 0/.test(ob), '튕김 발판 직후 여유 점프가 튕김을 덮지 않는다');
  assert.ok(ob.includes('if (wasAir && fallV < -3)'), '떨어지다 닿을 때만 꾹·먼지');
  assert.ok(ob.indexOf('puffStep(dt)') < ob.indexOf('if (o.done) return;'), '완주 뒤에도 먼지는 사라진다');
  const pf = html.slice(html.indexOf('  const puffs = [];'), html.indexOf('  function obReset() {'));
  assert.ok(pf.includes('puffs.length > 60') && pf.includes('material.dispose()'), '먼지 개수 제한과 정리');
  assert.ok(html.includes('function obReset() {\n    puffStep(0, true); st.obSq = 0;'), '코스를 다시 시작하면 남은 먼지를 치운다');
  assert.ok(/ob\.buf = ob\.coy = 0;[^\n]*st\.obSq = 0;/.test(html), '떨어져 돌아오면 미리 누른 점프를 지운다');
  assert.ok(html.includes("if (st.area === 'obby' && st.obSq) { sy *= 1 + st.obSq; sx *= 1 - st.obSq * .45; }"), '쭉·꾹 모양은 코스에서만');
});
test('오늘의 모험 길: 하루 4곳(돌보기·영어·마을·놀이) → 보물 상자, 한 번만 주고 날이 바뀌면 새 길', () => {
  const vm = require('node:vm');
  const a = html.indexOf('/* ---------- 오늘의 모험 길'), b = html.indexOf('function roadGo(k)');
  const c = { toasts: [], coins: 0 };
  vm.createContext(c);
  vm.runInContext(`let day = 'D1'; const today = () => day; let S = { coins: 0 }; const P = () => ({ hatched: true }); let sprout = false; const sproutMode = () => sprout;
    const addXP = () => {}; const sfx = () => {}; const confetti = () => {}; const World = { trick() {} }; const persist = () => {}; const renderHUD = () => {}; const toast = t => toasts.push(t);
    ${html.slice(html.indexOf('function dayEngState()'), html.indexOf('\n', html.indexOf('function dayEngState()')))}
    ${html.slice(a, b)}
    this.api = { roadMark, roadCount, S: () => S, setDay: d => { day = d; }, setSprout: v => { sprout = v; }, de: () => dayEngState() };`, c);
  const { api } = c;
  api.setSprout(true); api.roadMark('care');
  assert.equal(c.toasts.length, 0, '새싹 모드에서는 조용히 모은다');
  api.setSprout(false); api.roadMark('out');
  assert.equal(api.roadCount(), 2); assert.match(c.toasts.at(-1), /2\/4! 다음은 📚/);
  api.roadMark('out'); assert.equal(c.toasts.length, 1, '같은 곳을 또 들러도 다시 알리지 않는다');
  api.de().game = true; api.roadMark('play');
  assert.equal(api.S().coins, 40, '4곳을 다 들르면 40코인'); assert.match(c.toasts.at(-1), /완주/);
  api.roadMark('play'); api.de().lesson = true; api.roadMark('care');
  assert.equal(api.S().coins, 40, '보물 상자는 하루 한 번');
  api.setDay('D2'); assert.equal(api.roadCount(), 0, '다음 날 새 길');
  // 저장 검사·연결
  assert.ok(html.includes("['day', 'lesson', 'right', 'care', 'game', 'words', 'got', 'out', 'play', 'road', 'seen']"), '저장 검사가 새 칸을 허락한다');
  assert.ok(html.includes("if (id === 'outside') roadMark('out'); else if (['play', 'score', 'friend', 'obby'].includes(id)) roadMark('play');"));
  assert.ok(html.includes('const d = dayEngState(); roadAfter();'), '돌보기·영어는 오늘의 영어 확인에서 함께 센다');
  assert.ok(html.includes('#home.sprout #roadBtn,'), '1장 동안은 숨긴다');
  assert.ok(!/streak|연속/.test(html.slice(a, html.indexOf('function dayEngHTML'))), '연속 기록 압박이 없다');
});

test('강아지 시제품(?puppy=1): 평소에는 꺼져 있고, 저장 아이디는 그대로이며, 5품종은 네 발 몸과 대각선 걸음을 쓴다', () => {
  assert.ok(html.includes("const PUPPY_ON = (() => { try { return new URLSearchParams(location.search).get('puppy') !== '0'; } catch (e) { return true; } })();"), '기본으로 켜짐, ?puppy=0은 비교용');
  assert.ok(html.includes("const dogKey = PUPPY_ON && (npc ? (typeof npc === 'string' && DOG3[npc] ? npc : '') : DOG_OF[spId]);") && (html.match(/null, null, null, null, f\.breed \|\| true\)/g) || []).length === 3, '마을 친구 3곳은 자기 품종');
  // 마을 친구 8명은 서로 다른 품종이고, 모두 DOG3에 있다
  const fb = [...html.matchAll(/\n  \w+:\s+\{ name: '[^']+', sp: '\w+', breed: '(\w+)'/g)].map(m => m[1]);
  assert.equal(fb.length, 8, '친구 8명 품종'); assert.equal(new Set(fb).size, 8, '친구끼리 품종이 겹치지 않음');
  const d3all = html.slice(html.indexOf('const DOG3 = {'), html.indexOf('// 공룡 꼬리'));
  for (const b of fb) assert.ok(d3all.includes('\n    ' + b + ': {'), b + ' 품종 값');
  const dogOf = html.split('\n').find(l => l.startsWith('const DOG_OF = '));
  assert.ok(dogOf, 'DOG_OF');
  for (const sp of order) assert.ok(new RegExp(`\\b${sp}: '\\w+'`).test(dogOf), sp + '도 강아지 품종이 있다');
  assert.ok(!/S\.puppy|puppyTest\s*:/.test(html), '시제품 스위치는 저장에 새 칸을 만들지 않는다');
  assert.ok(html.includes('const dog = dogKey && !gDog ? DOG3[dogKey] : null;'), 'buildPet 강아지 분기 (Blender 모델이 있으면 그 모델)');
  // 색만 바꾼 같은 모델이 아니다: 5품종의 귀·머리·꼬리·다리 값이 서로 다르다
  const d3 = html.slice(html.indexOf('const DOG3 = {'), html.indexOf('// 공룡 꼬리'));
  const val = (b, k) => (d3.split('\n    ' + b + ': {')[1] || '').split('\n    // ')[0].match(new RegExp(k + ": ('?[\\w.]+'?)"))?.[1];
  const breeds = ['maltese', 'bichon', 'poodle', 'pomeranian', 'chihuahua'];
  for (const b of breeds) assert.ok(d3.includes('\n    ' + b + ': {'), b);
  const sig = breeds.map(b => ['ears', 'top', 'tail', 'hip'].map(k => val(b, k)).join('|'));
  assert.equal(new Set(sig).size, 5, '귀·머리·꼬리·다리 조합이 품종마다 다름: ' + sig.join(' / '));
  for (const b of breeds) { const n = ['ears', 'top', 'tail', 'hip'].filter(k => breeds.some(o => o !== b && val(o, k) !== val(b, k))).length; assert.ok(n >= 3, b + '는 다른 품종과 3가지 이상 다름'); }
  for (const k of ['legFL', 'legFR', 'legBL', 'legBR']) assert.ok(html.includes("['" + k.slice(3) + "'"), '다리 ' + k);
  assert.ok(html.includes("pt['leg' + k] = leg;"), '다리 4개를 pt에 연결');
  assert.ok(html.includes('else if (dog) { pt.armL = pt.legFL; pt.armR = pt.legFR; pt.armZ = false; pt.quad = true; }'), '앞다리가 팔 자리(옆으로 벌리지 않음)');
  assert.ok(html.includes('armA = quad ? legA :'), '네 발 걸음: 앞다리도 뒷다리만큼');
  assert.ok(html.includes('if (quad && o.air)') && html.includes('if (quad && o.eat)'), '점프·먹기 자세');
  assert.ok(html.includes("(spId === 'bunny' && !nb && !dog ? .22 : 0)") && html.includes("spId === 'bunny' && !cloth && !dog") && html.includes("form >= 2 && spId === 'bunny' && !dog"), '토끼 전용 보정은 강아지일 때 빠진다');
});
test('게임을 켤 때 영어 창을 자동으로 띄우지 않는다 (영어 줄에서 직접 연다)', () => {
  const s = html.slice(html.indexOf('function start(hotData)'));
  const boot = s.slice(0, s.indexOf('showRestoreNote();'));
  assert.ok(!boot.includes('openEnglish()'), '켤 때 openEnglish()를 부르지 않는다');
  assert.ok(html.includes("$('#engBar').addEventListener('click'") , '영어 줄을 누르면 연다');
});
test('2D 종이인형: 3D 세상의 펫·마을 친구·주인공이 고르는 화면과 같은 그림으로 서고, ?paper=0이면 예전 3D 인형', () => {
  assert.ok(html.includes("const PAPER_ON = (() => { try { return new URLSearchParams(location.search).get('paper') === '1'; } catch (e) { return false; } })();"), '종이인형은 기본 꺼짐(?paper=1로만), 기본은 3D 강아지');
  assert.ok(html.includes('if (PAPER_ON) return buildPaperPet(spId, hatId, form);'), '펫·마을 친구는 buildPet 첫 줄에서 종이인형으로');
  assert.ok(html.includes(": PAPER_ON && HUMAN[look] ? buildHumanPaper(look)"), '주인공도 종이인형 (AI 모델이 없을 때)');
  assert.ok(html.includes("if (PAPER_ON && HUMAN[look]) return (portraits[key] = svgUrl(heroSVG(look, 'happy', 'down')));"), '고르는 카드도 같은 그림');
  const fn = html.slice(html.indexOf('function buildPaperPet('), html.indexOf('function heroSVG('));
  for (const k of ['pt.setFace', 'pt.setDirt', 'pt.dirt', 'pt.top', 'pt.dispose', 'FORM_SCALE']) assert.ok(fn.includes(k), '예전 펫과 같은 연결: ' + k);
  assert.ok(fn.includes('petSrc(spId, { mood, stage, hat, dirt })'), '사진이 있으면 사진, 없으면 2D 그림');
  assert.ok(html.includes('m.onBeforeRender = (r, sc, cam) =>') && html.includes('castShadow = false'), '판은 늘 카메라를 보고, 그림자는 발밑 원으로');
  // 주인공 그림은 4명 × 표정마다 올바른 SVG (속성 중복 없음)
  const hs = html.slice(html.indexOf('function heroSVG('), html.indexOf('function buildHumanPaper('));
  assert.ok(!/\$\{st\}[^>]*stroke-width=/.test(hs), 'st 안에 이미 stroke-width가 있으니 다시 쓰지 않는다');
});

test('강아지 모델(GLB) 5마리(Blender 또는 AI): 뼈대 동작 8개·얼굴(부품 또는 그림)이 있고, 게임이 불러오며, 못 불러오면 코드로 만든 강아지', () => {
  const { size, json } = readGlb('dogs/bichon.glb');
  assert.ok(size < 1.2e6, 'GLB 크기 ' + size);
  const anims = (json.animations || []).map(a => a.name.toLowerCase()).sort();
  for (const a of ['idle', 'walk', 'run', 'jump', 'happy', 'sit', 'wave', 'sleep']) assert.ok(anims.includes(a), '동작 ' + a);
  assert.ok((json.skins || []).length >= 1, '뼈대(스킨)');
  const isAi = j => (j.materials || []).some(m => /^ai_/i.test(m.name || ''));   // AI로 만든 모델(tools/ai3d)은 얼굴이 그림(텍스처)에 들어 있다
  if (isAi(json)) assert.ok((json.textures || []).length >= 1, 'AI 모델 텍스처');
  if (['bichon', 'poodle', 'pomeranian', 'golden', 'corgi'].some(b => isAi(readGlb('dogs/' + b + '.glb').json))) assert.ok(html.includes('id="aiCredit"') && html.includes('CC BY 4.0'), 'AI 모델 출처 표시(CC BY)');
  else for (const k of ['MB_eyeL', 'MB_eyeR', 'MB_nose', 'MB_tongue', 'MB_glassesL', 'MB_glassesR']) assert.ok(json.nodes.some(n => n.name === k), k);
  for (const b of ['bichon', 'poodle', 'pomeranian', 'golden', 'corgi']) {
    assert.ok(html.includes(`${b}: 'models/dogs/${b}.glb'`), b + ' 모델 연결');
    const g = readGlb('dogs/' + b + '.glb'); assert.ok(g.size < 1.2e6 && (g.json.animations || []).length >= 8, b + ' 동작 8개');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8').includes(`'models/dogs/${b}.glb'`), b + ' 오프라인 캐시');
  }
  assert.ok(html.includes('m.vertexColors = vc;'), '두 가지 색 털(정점 색)');
  assert.ok(html.includes("if (spId === 'fox' && !dogKey) {") && html.includes("if (spId === 'dragon' && !cloth && !dogKey) {"), '예전 종 장식이 강아지에 붙지 않음');
  assert.ok(html.includes("console.warn(breed + ' 모델을 불러오지 못해 코드로 만든 강아지를 써요'"), '실패하면 코드 강아지');
  assert.ok(html.includes('function cloneSkinned(src)') && html.includes('m.skinning = !!o.isSkinnedMesh;'), '뼈대 모델 복제와 스킨 재질');
  const sw = fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8');
  assert.ok(sw.includes("'models/dogs/bichon.glb'"), '오프라인 캐시');
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'tools', 'blender_dogs', 'make_dogs.py')), '다시 만드는 스크립트');
});
test('AI 3D 캐릭터: 받은 강아지는 그림(텍스처) 그대로, 주인공은 목록(list.json)에 있는 모델만 불러온다', () => {
  assert.ok(html.includes("else if (/^ai_/i.test(o.material.name) && o.material.map) {"), 'ai_ 재질은 털 재질로 덮지 않는다');
  assert.ok(html.includes("fetch('models/heroes/list.json', { cache: 'no-cache' })"), '주인공 모델은 목록에 있는 것만');
  assert.ok(html.includes('const buildHuman = look => glbHeroes[look] && !S.gfxOld ? buildHumanGlb(look)'), '모델이 있으면 그 모델, 없으면 예전 주인공');
  const fn = html.slice(html.indexOf('function buildHumanGlb('), html.indexOf("const PAPER_STAGE"));
  for (const k of ['h.mixer', 'face:', 'dispose()', 'talking', "'jump' ? T.LoopOnce"]) assert.ok(fn.includes(k), '예전 주인공과 같은 연결: ' + k);
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'www', 'models', 'heroes', 'list.json'), 'utf8'));
  for (const f of list.files) assert.ok(fs.existsSync(path.join(__dirname, '..', 'www', 'models', 'heroes', f)), '목록의 모델이 있다: ' + f);
  for (const f of ['fit_dog.py', 'fit_hero.py', 'import_all.js']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'tools', 'ai3d', f)), f);
  for (const n of ['dog_bichon', 'dog_poodle', 'dog_pomeranian', 'dog_golden', 'dog_corgi', 'kid_female-b', 'kid_female-c', 'kid_male-a', 'kid_male-e']) assert.ok(fs.existsSync(path.join(__dirname, '..', 'tools', 'ai3d', 'refs', n + '.png')), '기준 그림 ' + n);
});

test('마지막 단계 말랑이와 영어 수다: 인터넷 없이 돌고, 주제 10개·실수 고치기·잠금 조건이 있다', () => {
  const i = html.indexOf('function openDogChat('), seg = html.slice(html.indexOf('const DOG_TOPICS = ['), i + 6000);
  assert.ok(i > 0 && seg.includes('function dogChatFix(') && seg.includes('function dogChatReply('));
  assert.ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(seg), '대화가 서버로 나가지 않는다(채팅 서버 꺼짐 원칙)');
  assert.equal((seg.match(/\{ id: '[a-z]+', e: '[^']+', t: '[^']+', q: \[/g) || []).length, 10, '주제 10개');
  assert.ok(html.includes("const dogChatOpen = () => { const e = engState(); return !!e.grad || [5, 6, 7, 8].includes(e.stage) || e.level >= 12; };"), '졸업·중학교 이상·Lv.12에서 열림');
  assert.ok(html.includes('id="eDogChat"') && html.includes("const ENG_ORDER = [0, 1, 2, 3, 6, 7, 8, 4, 5];"), '영어 지도 카드와 학년 순서');
});

test('펫이 주인공: 사람 주인공은 ?hero=1일 때만, 새 강아지 품종은 목록에 있는 파일만 불러온다', () => {
  assert.ok(html.includes("if (!HERO_ON) S.hero = 'none';") && html.includes("if (HERO_ON && World.canHero()) setTimeout(() => openHeroPick(firstChapter), 500);"), '처음 시작할 때 사람 주인공을 고르지 않는다');
  assert.ok(html.includes('id="setHero"${HERO_ON ? \'\' : \' hidden\'}>'), '설정의 주인공 줄 숨김');
  const m = html.match(/const DOG_GLB = \{([^}]*)\}/), sw = fs.readFileSync(path.join(__dirname, '..', 'www', 'sw.js'), 'utf8');
  for (const [, b, f] of m[1].matchAll(/(\w+): '([^']+)'/g)) {
    assert.equal(f, 'models/dogs/' + b + '.glb', b);
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'www', f)), '파일 없음 ' + f);
    assert.ok(sw.includes(`'${f}'`), '오프라인 캐시 ' + f);
  }
  assert.ok(html.includes('if (dogKey && DOG_GLB[dogKey] && !glbDogs[dogKey]) wantDog(dogKey);'), '시작 5마리 밖 품종은 보일 때 불러옴');
});

test('캐릭터 검토 반영: 쉴 때 얼굴이 보이고 가까이, 모자는 강아지 머리 뼈대에, 도감 그림은 3D 초상', () => {
  assert.ok(html.includes("const near = vill && !rideKind && !race && (st.stillT || 0) > 1.5 ? .82 : 1;"), '마을에서 쉬면 카메라가 다가간다');
  assert.ok(html.includes("st.face = Math.PI / 2; st.faceGoal = 0; st.camX = VX - 12.5;"), '마을에 오면 카메라 쪽으로 돌아본다');
  assert.ok(html.includes("pt.glbHead = g.getObjectByName('head');") && html.includes('pt.glbHead.attach(h);'), '모자가 머리 뼈대를 따라간다');
  assert.ok(html.includes('if (img) return `<img class="pic p3d"'), '도감·영어 화면 펫 그림도 3D 모델');
  assert.ok(!html.includes('민트색 작은 용 뿔을 단'), '말티푸 설명이 새 모델과 맞는다');
});

test('입체 마을과 집 안: 질감·가구 파일이 있고 오프라인 캐시에 들어 있으며, 움직이지 않는 물체는 합쳐 그린다', () => {
  const www = path.join(__dirname, '..', 'www'), sw = fs.readFileSync(path.join(www, 'sw.js'), 'utf8');
  const tex = new Set([...html.matchAll(/tex(?:Toon|Of)\('(\w+)'/g)].map(m => 'models/tex/' + m[1] + '.jpg')); tex.add('models/tex/roof2.jpg');
  const inter = [...html.match(/const INTERIOR = \[(.*)\];/)[1].matchAll(/\['(\w+)'/g)].map(m => 'models/interior/' + m[1] + '.glb');
  assert.ok(tex.size >= 8 && inter.length === 5);
  for (const f of [...tex, ...inter]) { assert.ok(fs.existsSync(path.join(www, f)), '파일 없음 ' + f); assert.ok(sw.includes(`'${f}'`), '오프라인 캐시 ' + f); }
  assert.ok(html.includes('data-go="street"') && html.includes('street: [1.6, -15.6]'), '주택가로 가는 버튼');
  assert.ok(html.includes('bake(houseG);') && html.includes('bake(villageG, 24);'), '그리기 횟수 줄이기');
  const on = (html.match(/bakeOn = true/g) || []).length; assert.ok(on >= 5);
  for (const dyn of ["ball = { m:", "nightBox = mesh(", "const tent = mesh(", "portalCore = mesh("]) assert.ok(new RegExp('bakeOn = false;[^\\n]*\\n? *' + dyn.replace(/[()[\]{}.]/g, '\\$&')).test(html), '움직이거나 바뀌는 물체는 합치지 않는다: ' + dyn);
});

test('남은 곳 입체화: 점프 발판은 판정 크기 그대로, 차고·마을회관·달리기·꾸미기 소품이 새 모양을 쓴다', () => {
  const bc = html.slice(html.indexOf('  function buildCourse(i) {'), html.indexOf('  function useCourse(i) {'));
  assert.equal((bc.match(/rgeo\(pl\.w(?: \+ \.02)?, \.4?5, pl\.d, /g) || []).length, 4, '발판 4종 모두 원래 크기(w·d)로 만든다');
  assert.ok(!/mesh\(BOX/.test(bc), '네모 상자 발판이 남지 않는다');
  assert.ok(html.includes("tag(gs, 'garage');") && html.includes("tag(hh, 'hall');"), '차고·마을회관을 누를 수 있다');
  assert.ok(html.includes('World.runGeo(w, h, d, r)') && html.includes('const shade = !World.lowGfx;'), '달리기: 둥근 모양, 저사양 기기는 그림자 없음');
  assert.ok(html.includes('function gamePet(p, mood) {') && html.includes('return petSrc(p.sp, { mood, stage: '), '3D가 안 되면 예전 그림');
});

test('실제 개 비율 강아지 19종: 관절 뼈대·동작 8개·그림, 모자 자리, 출처 표시, 마을 친구도 움직인다', () => {
  const real = html.match(/const DOG_REAL = \{([^\n]*)\};/)[1];
  for (const b of ['corgi', 'shiba', 'golden', 'jackrussell', 'collie', 'dachshund', 'bichon', 'maltese', 'poodle', 'pomeranian', 'chihuahua', 'yorkie', 'samoyed', 'pug', 'schnauzer', 'shihtzu', 'cocker', 'basset', 'sheepdog']) {
    const g = readGlb('dogs/' + b + '.glb'), names = g.json.nodes.map(n => n.name);
    assert.ok(g.size < 1.2e6, b + ' 크기 ' + g.size);
    for (const n of ['chest', 'neck', 'head', 'upFL', 'lowFL', 'footFL', 'upBR', 'lowBR', 'footBR']) assert.ok(names.includes(n), b + ' 뼈 ' + n);
    for (const a of ['idle', 'walk', 'run', 'jump', 'happy', 'sit', 'wave', 'sleep']) assert.ok(g.json.animations.some(x => x.name === a), b + ' 동작 ' + a);
    assert.ok(g.json.materials.some(m => /^ai_/.test(m.name) && m.pbrMetallicRoughness.baseColorTexture), b + ' 털 그림');
    assert.match(real, new RegExp(b + ': \\[[\\d., ]+\\]'), b + ' 장식 자리');
  }
  const credit = html.slice(html.indexOf('id="aiCredit"')).split('</p>')[0];
  for (const w of ['leijiaoshou', 'quander', 'kenchoo', 'FainoDS', 'PAndras', 'vicente betoret ferrero', 'GerardoA400', 'Stephengury', 'iRahulRajput', 'Juan Fernando Leoro', 'CC BY 4.0']) assert.ok(credit.includes(w), '출처 ' + w);
  assert.ok(html.includes('if (pt.mixer && pt.playClip) {') && html.includes('function refreshNpcs(breed) {'), '마을 친구·달리기에서도 뼈대 동작');
  assert.ok(html.includes('if (o.isSkinnedMesh) o.material.skinning = true;'), '눈동자·안경이 머리를 따라 움직인다');
  assert.ok(html.includes('const meetGap = n =>') && html.includes('gap = meetGap(n)'), '만날 때 몸길이에 맞춰 떨어져 선다');
  assert.ok(/const DOG_GLASS = \{[^}]*schnauzer:/.test(html), '안경은 품종별로 맞춘다');
  assert.ok(html.includes('all ? Math.min(100, done / all * 100)'), '레슨 진행 막대가 넘치지 않는다');
  assert.ok(html.includes("document.querySelectorAll('.adv-ov .adv-next')"), '모험 안내창도 뒤로가기로 닫힌다');
  assert.ok(!html.includes("sfx('pop'); wrap.querySelector('#gClose').focus"), '놀이를 시작할 때 닫기 버튼에 초점을 두지 않는다');
  assert.ok(html.includes('vegStand.visible = !race'), '달리기 길 위의 채소 가게는 시합 동안 치운다');
  assert.ok(html.includes('(orientation:landscape) and (max-height:500px)'), '가로 휴대폰에서 놀이 화면을 따로 둔다');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'tools', 'ai3d', 'import_all.js'), 'utf8').includes('REAL.includes(id)'), '인형풍 모델이 덮어쓰지 않는다');
});

test('시작 화면 다섯 강아지는 실제 모델을 찍은 사진이고, 인터넷 없이도 나온다', () => {
  const dir = path.join(__dirname, '..', 'www'), list = JSON.parse(fs.readFileSync(path.join(dir, 'assets/characters/list.json'), 'utf8')).files, sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
  for (let n = 1; n <= 5; n++) for (const st of ['', '_happy', '_sleep']) { const f = `dog_${n}${st}.png`; assert.ok(list.includes(f), '목록 ' + f); assert.ok(fs.statSync(path.join(dir, 'assets/characters', f)).size < 120000, '크기 ' + f); assert.ok(sw.includes("'assets/characters/" + f + "'"), '오프라인 ' + f); }
});

test('사실적인 그래픽: 모든 펫이 실제 개 모델, 부드러운 빛, 잎·풀, 느린 기기 안전장치', () => {
  const fs2 = require('node:fs'), p2 = require('node:path'), www = p2.join(__dirname, '..', 'www'), sw = fs2.readFileSync(p2.join(www, 'sw.js'), 'utf8');
  const of = html.match(/const DOG_OF = \{([^}]+)\}/)[1].match(/'(\w+)'/g).map(x => x.slice(1, -1)), glb = html.match(/const DOG_GLB = \{([^}]+)\}/)[1], real = html.match(/const DOG_REAL = \{(.+?)\};/)[1];
  assert.equal(of.length, 16);
  for (const b of of) { const f = `models/dogs/${b}.glb`; assert.ok(glb.includes(f), b + ' 실제 개 모델'); assert.ok(fs2.existsSync(p2.join(www, f)), f); assert.ok(sw.includes(`'${f}'`), 'sw.js: ' + f); assert.ok(real.includes(b + ':'), b + ' 장식 자리'); }
  assert.ok(html.includes('const waiting = !!(dogKey && DOG_GLB[dogKey]'), '모델을 받는 동안 만화 강아지를 보이지 않는다');
  assert.ok(html.includes('REAL = !S.gfxOld;'), '예전 그래픽 설정을 따른다');
  assert.ok(html.includes('if (!REAL || LOW_GFX) return;'), '저사양 기기는 풀포기를 심지 않는다');
  assert.ok(html.includes('.rest, #rdResult'), '놀이 결과창 버튼을 모험 카드가 덮지 않는다');
  assert.ok(html.includes('REAL && !st.lite'), '느리면 풀과 그림자를 줄인다');
});

test('내 코스 만들기: 자유 글 없이 공유, 내가 깨야 코드가 나오고, 보호자가 끄면 주고받기가 사라진다', () => {
  const m = html.slice(html.indexOf('function openCourses()'), html.indexOf('/* ---------- 감정 표현 ---------- */'));
  assert.ok(m.includes('S.parent.palsOff') && m.includes("off ? '' : c.best ?"), '보호자 설정과 완주 조건');
  assert.ok(!/<input/.test(m), '이름을 직접 쓰는 칸이 없다'); assert.ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(m), '서버로 보내지 않는다');
  assert.ok(html.includes('delete c.best; } persist(); openMaker(i);'), '코스를 고치면 다시 깨야 한다');
  const pk = html.slice(html.indexOf('const PLAY_TOP = {'), html.indexOf('function openPlayMenu()')), picks = new Function(pk + ';return playPicks;')();
  for (let i = 0; i < 30; i++) { const a = picks(['tag', 'saga'], i % 2, new Date(2027, 0, 1 + i)); assert.equal(a.length, 3); assert.equal(new Set(a.map(x => x[0])).size, 3); assert.equal(a[0][0], 'tag'); assert.ok(a.some(x => ['english', 'enggames', 'saga'].includes(x[0]))); }
  assert.equal(picks(['constructor'], true).length, 3);
});

test('귀여운 강아지 23마리: 표정 판 7개가 실제로 있고, 기분·깜빡임에 이어지며, 누르기 판정이 되고, 성격이 있다', () => {
  const cute = { bear: 'bichon', bunny: 'maltese', dragon: 'poodle', fox: 'pomeranian', kitten: 'chihuahua', puppy: 'corgi', turtle: 'golden', hamster: 'shiba', penguin: 'collie', squirrel: 'yorkie', sheep: 'samoyed', otter: 'dachshund', trex: 'pugRex', tri: 'frenchTri', stego: 'beagleStego', anky: 'schnauzerAnky' };
  const kit = html.match(/const DOG_CUTE = \{([^\n]*)\};/)[1];
  for (const breed of [...Object.values(cute), 'jackrussell', 'shihtzu', 'cocker', 'basset', 'sheepdog', 'pug', 'schnauzer']) {
  assert.ok(kit.includes(breed + ': { hat:'), breed + ' 모자 크기');
  const j = readGlb('dogs/' + breed + '.glb').json, names = j.nodes.map(n => n.name), parts = ['MB_eyeSleep', 'MB_eyeHappy', 'MB_eyeSad', 'MB_eyeWide', 'MB_mouthOpen', 'MB_mouthO', 'MB_mouthSad'];
  for (const n of parts) { const o = j.nodes.find(q => q.name === n); assert.ok(o && o.mesh !== undefined && o.skin !== undefined, n); assert.ok(j.accessors[j.meshes[o.mesh].primitives[0].indices].count > 60, n + ' 면이 너무 적다'); }
  for (const a of ['dance', 'beg', 'lie']) assert.ok(j.animations.some(x => x.name === a), '동작 ' + a);
  for (const m of j.meshes) for (const p of m.primitives) assert.equal(j.accessors[p.attributes.WEIGHTS_0].componentType, 5126, '무게는 소수여야 three r128에서 눌렀는지 알 수 있다');
  const face = Function('return ' + html.match(/const DOG_FACE = (\{[^}]+\})/)[1])();
  for (const m of ['normal', 'happy', 'love', 'eat', 'excited', 'sleep', 'sad', 'surprise', 'talk', 'curious', 'think']) { assert.ok(face[m], m); for (const [i, k] of face[m].entries()) if (k) assert.ok(names.includes((i ? 'MB_mouth' : 'MB_eye') + k), m + ' ' + k); }
  }
  const face = Function('return ' + html.match(/const DOG_FACE = (\{[^}]+\})/)[1])();
  assert.ok(new Set(['normal', 'love', 'sleep', 'sad', 'surprise'].map(m => face[m].join())).size === 5, '기분마다 얼굴이 다르다');
  assert.ok(html.includes("shut ? 'Sleep'"), '깜빡일 때 감은 눈'); assert.ok(html.includes('if (o.isSkinnedMesh) o.skeleton.dispose();'), '펫을 바꿀 때 뼈대 그림을 지운다');
  const t = Function(html.slice(html.indexOf('const TEMPER = {'), html.indexOf('function patPet(')) + 'return TEMPER')();
  for (const sp in cute) assert.ok(Object.keys(t[sp].acts).length >= 8 && t[sp].pat.length >= 4 && t[sp].teach.length >= 4 && t[sp].patDo.length >= 3, sp + ' 성격');
  const top = sp => Object.entries(t[sp].acts).filter(([k]) => k !== 'walk').sort((a, b) => b[1] - a[1])[0][0];
  for (const b of ['pugRex', 'frenchTri', 'beagleStego', 'schnauzerAnky']) { const g = readGlb('dogs/' + b + '.glb'), n = g.json.nodes.map(x => x.name); assert.ok(g.size < 1.4e6, b + ' 크기 ' + g.size); assert.ok(n.includes('MB_suit') && n.includes('MB_deco'), b + ' 옷 장식'); assert.equal((g.json.materials.find(m => m.name === 'ai_suit') || { extras: { base: [] } }).extras.base.length, 3, b + ' 옷만 염색'); }
  assert.ok(html.includes('m.color.setRGB(c.r / suitB[0]'), '공룡 옷 염색은 옷 색만 바꾼다');
  assert.ok(new Set(Object.keys(cute).map(top)).size >= 6, '펫마다 좋아하는 행동이 다르다');
  assert.equal(new Set(Object.keys(cute).flatMap(sp => t[sp].pat)).size, Object.keys(cute).reduce((n, sp) => n + t[sp].pat.length, 0), '말이 서로 겹치지 않는다');
  assert.ok(html.includes("k === 'beg' && p.hunger < 45 ? 5") && html.includes('cool[act] = now +'), '배고픔에 따라 바뀌고 같은 행동을 되풀이하지 않는다');
});

test('마을 속도: 화면 밖 친구는 쉬고, 색만 다른 재질은 합쳐 그리고, 매 장면 화면 크기를 다시 읽지 않는다', () => {
  assert.ok(html.includes("if (!seen(p, VX + n.x, n.z)) { n.tag.hidden = true; continue; }") && html.includes('if (!seen(p, VX + q.x, q.z))'), '화면 밖 친구');
  assert.match(html, /const mix = plain \? null : mixMat\(m\.material\)/); assert.match(html, /joinDecor\(o\)/);
  for (const n of ['houseG', 'villageG', 'obbyG', 'landG']) assert.ok(html.includes(n + ' = still(new T.Group())'), n);
  for (const fn of ['placeBubble', 'placeTag', 'screen', 'animateVillage']) { const i = html.indexOf('  function ' + fn + '('), body = html.slice(i, html.indexOf('\n  }\n', i)); assert.ok(i > 0 && !/clientWidth|offsetWidth|clientHeight|offsetHeight/.test(body), fn); }
  assert.ok(!/glassMat = [^;]*mix/.test(html), '밤에 색이 바뀌는 창문은 합치지 않는다');
  assert.ok(html.includes('if (st.lite) renderer.shadowMap.needsUpdate = (st.shF = !st.shF);'), '느린 기기는 그림자를 두 장면에 한 번');
});

test('공놀이: 성격마다 버릇이 다르고, 명령 6개가 모두 동작에 이어지며, 끝내면 공과 화면이 제자리로 돌아온다', () => {
  const i = html.indexOf('const TEMPER = {'), src = html.slice(i, html.indexOf('let toyUI = null;', i));
  const { TEMPER, toyStyle, TOY_BACK, TOY_CMD } = Function(src + ';return { TEMPER, toyStyle, TOY_BACK, TOY_CMD }')();
  const st = Object.keys(TEMPER).map(toyStyle);
  assert.equal(st.length, 16); assert.ok(new Set(st.map(x => x.after)).size >= 6, '돌아온 뒤 행동'); assert.ok(new Set(st.map(x => x.delay)).size === 3, '출발 빠르기'); assert.ok(st.some(x => !x.run) && st.some(x => x.tease >= .4));
  for (const x of [...st, toyStyle('없는 펫')]) assert.ok(TOY_BACK[x.after] && x.delay > 0, x.after);
  assert.deepEqual(TOY_CMD.map(c => c[1]), ['Fetch!', 'Come here!', 'Sit down!', 'Good job!', "Let's play!", 'Where is the ball?']);
  const doer = html.slice(html.indexOf('function toyDo(cmd)'), html.indexOf('function toyStep(dt)'));
  for (const [c] of TOY_CMD) if (c !== 'fetch') assert.ok(doer.includes(`'${c}'`), c);
  const len = html.match(/const TRICK_LEN = \{([^}]+)\}/)[1]; for (const k in TOY_BACK) assert.ok(new RegExp('\\b' + k + ':').test(len), k + ' 동작');
  assert.ok(html.includes("if (a !== 'house') toyStop();"), '집을 나가면 끝난다'); assert.ok(html.includes('toyUI._stop(); toyUI.remove(); toyUI = null; World.toyStop();'));
  assert.ok(html.includes("y.t - y.t0 > 6"), '공에 닿지 못해도 멈추지 않는다'); assert.ok(html.includes('left -= .05) toyStep('), '느린 기기도 같은 빠르기');
  const ui = html.slice(html.indexOf('function openToy()'), html.indexOf('function toyEnd(')); assert.ok(!/S\.coins|localStorage|fetch\(/.test(ui), '코인·점수가 없다');
});

test('물어 와 놀이: 단계마다 정답이 하나뿐이고, 물건마다 모양이 있고, 끝내면 공과 화면이 돌아온다', () => {
  const src = html.slice(html.indexOf('const BRING_KO = {'), html.indexOf('function openBring()')), jo = html.match(/const batchim = [^\n]+|function batchim[^\n]+/)[0] + '\n' + html.match(/const josa = [^\n]+/)[0];
  const { bringRound, BRING_RIDDLE, BRING_KO, BRING_COLOR } = Function(jo + '\n' + src + ';return { bringRound, BRING_RIDDLE, BRING_KO, BRING_COLOR }')();
  for (let n = 0; n < 300; n++) for (const st of [0, 1, 2, 5]) {
    const qs = bringRound(st); assert.equal(qs.length, 5); assert.equal(new Set(qs.map(q => q.say)).size, 5);
    for (const q of qs) {
      const a = q.items[q.ans]; assert.equal(a.id, q.name); assert.ok(q.items.length >= 2 && q.items.length <= 4 && /가져다줘$/.test(q.ko), q.ko);
      assert.equal(new Set(q.items.map(x => [x.id, x.c, x.big].join())).size, q.items.length, '똑같은 물건이 둘');
      const m = q.say.match(/^Bring me the (?:(big|small) )?(?:(red|blue|yellow|green|purple) )?(\w+)[.!]$/), fit = m ? x => x.id === m[3] && (!m[2] || x.c === m[2]) && (!m[1] || x[m[1]]) : (r => x => r[2].includes(x.id) || r[3].includes(x.id))(BRING_RIDDLE.find(r => r[0] === q.say));
      assert.equal(q.items.filter(fit).length, 1, '정답은 하나: ' + q.say); assert.ok(fit(a), q.say);
    }
  }
  const thing = html.slice(html.indexOf('function thing(id, c, k)'), html.indexOf('function fetStart(')); for (const id in BRING_KO) assert.ok(thing.includes(`id === '${id}'`), id + ' 모양');
  assert.ok(html.includes('ball = toy.fet.real; ball.m.visible = true;'), '원래 공을 돌려놓는다');
  const ui = html.slice(html.indexOf('function openBring()'), html.indexOf('function patPet(')); assert.ok(ui.includes('clearTimeout(timer); clearTimeout(idle); engStop();')); assert.ok(!/S\.coins|fetch\(/.test(ui), '틀려도 잃는 것이 없다');
  assert.ok(html.includes('id="hubBring"') && html.includes("dataset.game === 'bring'"), '메뉴에 있다');
});

test('강아지 표정과 움직임: 깜빡임은 늘 보이는 몸에 걸리고, 표정은 번지듯 바뀌며, 귀·꼬리가 늦게 따라오고, 품종마다 보폭이 다르다', () => {
  assert.ok(html.includes('!fur && o.isSkinnedMesh && !faces[o.name]'), '숨은 표정 판에 걸리면 나비처럼 깜빡이지 않는다');
  const G = html.slice(html.indexOf('function dogGait('), html.indexOf('function glbDogInto('));
  for (const k of ["spring('earO'", "spring('earB'", "spring('earS'", "spring('tailS'", "spring('tailU'"]) assert.ok(G.includes(k), k);
  assert.ok(!/k1 > \.5 \? 15 : 11/.test(G), '빨라질 때 꼬리가 튀지 않는다');
  const pace = Function('return ' + html.match(/const DOG_PACE = (\{[^}]+\})/)[1])(), breeds = html.match(/const DOG_GLB = \{([^\n]*)\};/)[1];
  for (const k in pace) { assert.ok(breeds.includes(k + ':'), k); assert.ok(pace[k].length === 4 && pace[k].every(v => v >= .5 && v <= 2), k); }
  assert.ok(pace.chihuahua[0] < 1 && pace.golden[0] > 1 && pace.dachshund[2] > 1.5, '치와와 잰걸음·골든 성큼·닥스훈트 엉덩이');
  // 깜빡임·표정 코드를 그대로 꺼내 30초를 돌려 본다
  const code = html.slice(html.indexOf('const shown = {}; for (const k in faces)'), html.indexOf('    const eyeTick = () =>')), face = html.match(/const DOG_FACE = \{[^\n]*/)[0];
  const run = Function('performance', 'T', `${face}
    const faces = {}; for (const k of ['MB_eyeSleep', 'MB_eyeHappy', 'MB_eyeSad', 'MB_eyeWide', 'MB_mouthOpen', 'MB_mouthO', 'MB_mouthSad']) faces[k] = { visible: false, material: { opacity: 1 }, userData: k.startsWith('MB_eye') ? { lidP: { value: 1 } } : {} };
    let faceMood = 'normal'; const pt = { gait: { n: 99 }, mv: {}, eyesOpen: { scale: { y: 1 } } }; ${code}
    return { faces, pt, show: showFace, mood: m => { faceMood = m; } };`);
  let now = 1000; const q = run({ now: () => now }, { MathUtils: { clamp: (v, a, b) => Math.min(b, Math.max(a, v)) } }), at = []; let was = false, big = 0, last = 0;
  for (let i = 0; i < 1800; i++) { now += 1000 / 60; q.show(); const e = q.faces.MB_eyeSleep, v = e.userData.lidP.value; assert.equal(e.material.opacity, 1, '눈꺼풀은 반투명해지지 않는다'); if (i) big = Math.max(big, Math.abs(v - last)); last = v; if (v > .5 && !was) at.push(now); was = v > .5; }
  const gaps = at.slice(1).map((t, i) => t - at[i]); assert.ok(at.length >= 4 && at.length <= 20, '30초 깜빡임 ' + at.length); assert.ok(Math.max(...gaps) - Math.min(...gaps) > 400, '간격이 고르지 않다'); assert.ok(big < .5, '한 장면에 툭 바뀌지 않는다 ' + big);
  q.mood('sad'); q.show(); assert.ok(q.faces.MB_mouthSad.material.opacity < .5); for (let i = 0; i < 20; i++) { now += 17; q.show(); } assert.equal(q.faces.MB_mouthSad.material.opacity, 1); assert.equal(q.faces.MB_mouthOpen.visible, false);
  q.mood('sleep'); for (let i = 0; i < 20; i++) { now += 17; q.show(); } q.mood('love'); for (let i = 0; i < 20; i++) { now += 17; q.show(); assert.ok(['MB_eyeSleep', 'MB_eyeHappy'].some(k => q.faces[k].visible && q.faces[k].userData.lidP.value === 1), '감은 눈에서 웃는 눈으로 갈 때 뜬 눈이 비치지 않는다'); }
  q.mood('normal'); for (let i = 0; i < 20; i++) { now += 17; q.show(); }
  q.pt.gait.n = 0; q.mood('love'); q.show(); assert.ok(q.faces.MB_eyeHappy.visible && q.faces.MB_eyeHappy.userData.lidP.value === 1 && q.faces.MB_eyeHappy.material.opacity === 1 && !q.faces.MB_mouthSad.visible, '초상은 바로 바뀐다');
});
test('강아지 소리와 만지는 곳: 열여섯 마리 모두 목소리가 있고, 일곱 군데가 동작·소리·표정에 이어진다', () => {
  const dogs = Function('return ' + html.match(/const DOG_OF = (\{[^}]+\})/)[1])(), pitch = Function('return ' + html.match(/const DOG_PITCH = (\{[^}]+\})/)[1])();
  assert.deepEqual(Object.keys(pitch).sort(), Object.keys(dogs).sort()); assert.ok(pitch.turtle < pitch.puppy && pitch.puppy < pitch.kitten, '큰 강아지가 더 낮다');
  const voice = html.slice(html.indexOf('const SND_DOG = {'), html.indexOf('const SFX_GAIN')), i = html.indexOf('const PAT_SPOT = {'), SPOT = Function(html.slice(i, html.indexOf('};', i) + 2) + 'return PAT_SPOT')();
  const len = html.match(/const TRICK_LEN = \{([^}]+)\}/)[1], face = html.match(/const DOG_FACE = \{([^\n]+)/)[1], find = html.slice(html.indexOf('function petSpot(pt)'), html.indexOf('const toyClamp'));
  assert.equal(Object.keys(SPOT).length, 7);
  for (const [k, [en, ko, act, snd, mood, lines]] of Object.entries(SPOT)) { assert.ok(find.includes(`'${k}'`), k + ' 자리'); assert.ok(new RegExp('\\b' + act + ':').test(len), act); assert.ok(new RegExp('\\n  ' + snd + ': \\[').test(voice), snd); assert.ok(face.includes(mood + ':'), mood); assert.ok(en && ko && lines.length >= 3); }
  for (const m of html.matchAll(/dogVoice\('([a-z0-9]+)'/g)) assert.ok(voice.includes(m[1] + ': ['), m[1]);
  const v = html.slice(html.indexOf('function dogVoice('), html.indexOf('function dogVoice(') + 700); assert.ok(v.includes('!S.sound') && v.includes('speechSynthesis.speaking') && v.includes('document.hidden'), '소리 끔·영어 음성·숨은 화면에서 조용하다');
  assert.ok(html.includes("boundedReward('patAll', 30, 1)"), '모두 찾은 선물은 한 번');
});

test('ambientCG 재질: 올록볼록 그림이 모두 있고 오프라인 캐시에 들어 있으며, 느린 기기에서는 쓰지 않는다', () => {
  const www = path.join(__dirname, '..', 'www'), sw = fs.readFileSync(path.join(www, 'sw.js'), 'utf8'), assets = fs.readFileSync(path.join(__dirname, '..', 'docs', 'ASSETS.md'), 'utf8');
  const bump = [...html.match(/const BUMP = \{(.*?)\}/)[1].matchAll(/'(\w+_n)'/g)].map(m => m[1]); assert.ok(bump.length >= 8);
  let total = 0;
  for (const f of new Set([...bump, 'pave', 'pave_n', 'rug', 'tile', 'fabric', 'bark'])) { const p = path.join(www, 'models/tex', f + '.jpg'); assert.ok(fs.existsSync(p), f); assert.ok(sw.includes(`'models/tex/${f}.jpg'`), '오프라인 ' + f); total += fs.statSync(p).size; }
  assert.ok(total < 1.5e6, '재질 용량');
  const d = html.slice(html.indexOf('function detail(m, name'), html.indexOf('function patFloor(')); assert.ok(d.includes('if (LOW_GFX || !REAL) return m;'), '느린 기기');
  assert.ok(html.includes('const stone = REAL && !LOW_GFX'), '느린 기기 돌길');
  for (const n of new Set([...html.matchAll(/tex(?:Toon|Of)\('(roof2?|stucco|plaster|bark|rug|fabric|tile|grass|pave)'/g)].map(m => m[1]))) assert.ok(new RegExp('\\b' + n + ': \\[').test(html.match(/const BUMP = \{(.*?)\}/)[1]) || n === 'pave_n', n + ' 올록볼록'); assert.ok(assets.includes('ambientCG') && assets.includes('CC0'), '출처 기록');
});
test('출시 준비: 처음 하는 날 밤에 잠기지 않고, 안드로이드 뒤로가기는 창만 닫고, 준비 중인 기능은 보이지 않는다', () => {
  assert.ok(html.includes('S.pets.length ? { limit: 60, breakEvery: 30, bedtime: true } : { limit: 60, breakEvery: 30, bedtime: false, asked: false }'), '새 저장만 밤 쉬기가 꺼진 채 시작, 하던 저장은 그대로');
  assert.ok(html.includes('pa.asked === false && contSec >= 300'), '조금 논 뒤 보호자에게 묻는다'); assert.ok(html.includes('closeSheet(); parentGate(openParent);'), '시간 설정은 보호자 확인을 거친다');
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')); assert.ok(pkg.dependencies['@capacitor/app'], '뒤로가기 부품');
  const src = html.slice(html.indexOf("(() => {\n  const app = window.Capacitor"), html.indexOf("window.addEventListener('keydown', e => {\n  if (e.key === 'Escape' && !e.repeat"));
  assert.ok(src.length > 100);
  const run = (native, left) => { let cb = null, min = 0; const app = { addListener: (n, f) => { assert.equal(n, 'backButton'); cb = f; }, minimizeApp: () => { min++; } };
    Function('window', 'closeTopLayer', 'persist', src)({ Capacitor: { isNativePlatform: () => native, Plugins: { App: app } } }, () => left-- > 0, () => {}); return { cb, min: () => min }; };
  const a = run(true, 2); a.cb(); a.cb(); assert.equal(a.min(), 0, '창이 있으면 앱은 그대로'); a.cb(); assert.equal(a.min(), 1, '닫을 창이 없을 때만 뒤로 보낸다');
  assert.equal(run(false, 0).cb, null, '웹에서는 쓰지 않는다');
  const pm = html.slice(html.indexOf('function openParent() {'), html.indexOf('/* ---------- 기록 백업'));
  assert.ok(pm.includes('${ONLINE.CHAT_ENABLED ? `<h4>온라인 친구 방문</h4>') && pm.includes('${qaShow ? `<h4>시험 참여 기록</h4>'));
  assert.ok(!pm.includes('아직 제공하지 않는') && !html.includes('새 그래픽 (털 재질'));
});
test('뜻 풀이는 받침에 맞는 조사를 쓰고, 영어 뒤에 조사를 붙이지 않는다', () => {
  const a = html.indexOf('const batchim = '), b = html.indexOf('const shuffle = ', a);
  const means = new Function(html.slice(a, b) + 'return means;')();
  assert.equal(means('ball', '공'), 'ball: "공"이라는 뜻이에요.');
  assert.equal(means('fish', '물고기'), 'fish: "물고기"라는 뜻이에요.');
  assert.equal(means('"I am happy."', '나는 행복해요.'), '"I am happy.": "나는 행복해요."라는 뜻이에요.');
  assert.ok(!/\}"라는/.test(html), '받침을 보지 않는 "라는"이 남아 있지 않다');
});
test('앱 음성은 차례대로 나오고, 새 말이 시작되면 밀린 말은 버린다', async () => {
  const cut = (x, y) => html.slice(html.indexOf(x), html.indexOf(y, html.indexOf(x)));
  const said = [], nat = { stop: async () => {}, speak: async o => { said.push(o.text); } };
  const { engSay, engStop } = new Function('nativeTTS', 'engCanSpeak', 'engState', 'noEngVoice', cut('function engStop()', '// 글을 아직 못 읽는') + 'let speechTimer = 0, speechWait = []; return { engSay, engStop };')(() => nat, () => true, () => ({}), () => false);
  engSay('잘 듣고', { lang: 'ko-KR' }); engSay('apple', { queue: true }); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(said, ['잘 듣고', 'apple']);
  engSay('one'); engSay('two', { queue: true }); engSay('three'); await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(said.slice(2), ['three']);
  engSay('four'); engStop(); await new Promise(r => setTimeout(r, 5));
  assert.equal(said.length, 3);
});
test('영어 학년: 탭·나이 바꾸기·오늘의 모험·미니게임이 같은 학년을 쓴다', () => {
  const vm = require('node:vm'), line = s => { const l = html.split('\n').find(x => x.startsWith(s)); assert.ok(l, s); return l; };
  const a = html.indexOf('const ENG = ['), ctx = {}; vm.createContext(ctx);
  vm.runInContext(`${html.slice(a, html.indexOf('\n];', a) + 3)}
    let E = { stage: 0, viewStage: 3, units: {} }; const engState = () => E, persist = () => {};
    ${line('const ENG_ORDER =')}\n${line('const engOrdered =')}\n${line('const engDone =')}\n${line('const engWords =')}\n${line('const ENG_EXTRA =')}\n${line('const engAllWords =')}
    ${line('function engNext(')}\n${line('function engSetStage(')}\n${line('const EG_LIST =')}\n${line('const egListFor =')}\n${line('const egMatchFits =')}
    this.T = { ENG, engNext, engSetStage, egListFor, egMatchFits, words: [...engAllWords.values()], get E() { return E; } };`, ctx);
  const T = ctx.T;
  // 유아 단계로 저장돼 있어도 5~6학년 탭에서는 5~6학년 레슨이 나온다
  assert.equal(T.engNext(3).si, 3); assert.ok(!T.ENG[3].units[T.engNext(3).ui].abc);
  assert.equal(T.engNext().si, 0);
  T.engSetStage(2); assert.equal(T.E.stage, 2); assert.equal(T.E.viewStage, 2);
  assert.ok(html.includes('const nx = engNext(si), nxU') && html.includes('id="eStageSet"') && html.includes("closest('#eStageSet')"));
  assert.equal(T.egListFor(0)[0][0], 'abc');
  for (const s of [2, 3, 4, 6, 8]) { const l = T.egListFor(s); assert.equal(l.at(-1)[0], 'abc'); assert.equal(l.length, T.egListFor(0).length); }
  // 어느 단계든 가장 어려운 카드 매칭(6쌍)을 채울 그림 낱말이 있다
  T.ENG.forEach((g, s) => { const pool = new Set(T.words.filter(x => x.e && !x.noPic && T.egMatchFits(x.stage, s) && x.w.length <= 9).map(x => x.e)); assert.ok(pool.size >= 6, `${g.name} ${pool.size}`); });
  assert.ok(T.words.filter(x => T.egMatchFits(x.stage, 3)).every(x => x.stage === 3));
});

test('댄스곡: 파일이 있고 오프라인에도 담기며, 영어 공부 장면에서는 틀지 않는다', () => {
  const www = path.join(__dirname, '..', 'www'), sw = fs.readFileSync(path.join(www, 'sw.js'), 'utf8');
  const a = html.indexOf('const KPOP = '), c = {}; vmx.createContext(c); vmx.runInContext(html.slice(a, html.indexOf('\n', a)) + ';this.K = KPOP;', c);
  const size = fs.statSync(path.join(www, c.K.file)).size;
  assert.ok(size > 300e3 && size < 1.5e6, String(size));
  assert.ok(sw.includes(c.K.file));
  assert.deepEqual([...c.K.on], ['game', 'obby']);
  assert.ok(html.includes('id="setKpop"') && html.includes('if (Song.want(key)) { next = 0; return; }'));
});

test('품종마다 자기 바탕 모델: 바탕 파일·치수·출처가 있고, 서로 다른 모양이다', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8'), own = fs.readFileSync(path.join(__dirname, '..', 'tools', 'ai3d', 'cute_own.py'), 'utf8');
  const head = b => { const g = readGlb('dogs/' + b + '.glb').json, m = g.meshes.find(x => x.name === 'cute_dog'); return g.accessors[m.primitives[0].attributes.POSITION].max.map(v => v.toFixed(3)).join(); }, seen = new Set();
  for (const b of ['golden', 'maltese', 'shiba', 'chihuahua', 'dachshund']) {
    assert.ok(own.includes(`'${b}': dict(`) && fs.existsSync(path.join(__dirname, '..', 'tools', 'ai3d', 'cute', b + '_src.glb')), b + ' 바탕');
    const g = readGlb('dogs/' + b + '.glb').json; for (const n of ['MB_eyeSleep', 'MB_eyeHappy', 'MB_eyeSad', 'MB_eyeWide', 'MB_mouthOpen', 'MB_mouthO', 'MB_mouthSad']) assert.ok(g.nodes.some(x => x.name === n), b + ' ' + n);
    assert.equal(g.animations.length, 11, b + ' 동작 11개'); seen.add(head(b));
  }
  assert.equal(seen.size, 5); assert.match(html, /name: '나비', kind: '장모 치와와'/); assert.ok(own.includes('fur=TLINE'), '나비는 긴 털로 부풀린다');
  const ch = readGlb('dogs/chihuahua.glb').json, tri = ch.accessors[ch.meshes.find(x => x.name === 'cute_dog').primitives[0].indices].count / 3; assert.ok(tri > 16000 && tri < 21000, '긴 털을 넣어도 가볍게: ' + tri);
  const lf = fs.readFileSync(path.join(__dirname, '..', 'tools', 'ai3d', 'long_fur.py'), 'utf8'), pf = lf.slice(lf.indexOf('def puff('), lf.indexOf('def soft(')); assert.ok(pf.length > 100 && !/tufts|sin\(/.test(pf), '나비 털 모양에 톱니를 새기지 않는다(너덜너덜해 보인다)'); assert.ok(lf.includes('def ears('), '귀는 깨끗한 곡면');
  assert.ok(readGlb('dogs/maltese.glb').json.nodes.some(n => n.name === 'MB_bow'), '말티즈 리본은 모자를 쓰면 숨긴다'); assert.match(html, /바탕 모델 9개/);
});

test('눈꺼풀: 투명하게 섞지 않고 위에서 내려와 감긴다', () => {
  const dir = path.join(__dirname, '..', 'www', 'models', 'dogs');
  for (const f of fs.readdirSync(dir)) {
    const g = readGlb('dogs/' + f);
    for (const k of ['MB_eyeSleep', 'MB_eyeHappy', 'MB_eyeSad', 'MB_eyeWide']) { const n = g.json.nodes.find(x => x.name === k), lid = n && n.extras && n.extras.lid; assert.ok(lid && lid.length === 5 && lid.every(v => v > 0 && v < 1) && lid[0] < lid[1], f + ' ' + k + ' 눈꺼풀 자리'); }
  }
  const h = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  assert.ok(h.includes('function lidShader(') && /lid\.value = shown\[k\];[^\n]*opacity = 1; continue;/.test(h), '눈 판은 불투명하게 두고 눈꺼풀 선만 움직인다');
});

test('강아지가 스스로 하는 행동: 모든 강아지가 발을 땅에 둔 채 털고·기지개 켜고·엎드리고·킁킁대다가 제자리로 돌아온다', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), www = path.join(__dirname, '..', 'www'), box = { console, performance }; box.self = box.window = box; vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(www, 'vendor', 'three.min.js'), 'utf8'), box); const T = box.THREE;
  const code = html.slice(html.indexOf('const DOG_PACE = '), html.indexOf('// 눈꺼풀: 판을')), dogGait = vm.runInContext(`(() => { const T = THREE; ${code}; return dogGait; })()`, box);
  for (const f of fs.readdirSync(path.join(www, 'models', 'dogs')).filter(f => f.endsWith('.glb'))) {
    // 모델에서 뼈만 읽는다
    const d = fs.readFileSync(path.join(www, 'models', 'dogs', f)), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), skin = j.skins[0];
    const nodes = j.nodes.map((o, i) => { const b = skin.joints.includes(i) ? new T.Bone() : new T.Object3D(); b.name = o.name || ''; if (o.translation) b.position.fromArray(o.translation); if (o.rotation) b.quaternion.fromArray(o.rotation); if (o.scale) b.scale.fromArray(o.scale); return b; });
    j.nodes.forEach((o, i) => (o.children || []).forEach(c => nodes[i].add(nodes[c]))); const g = new T.Object3D(); j.scenes[0].nodes.forEach(i => g.add(nodes[i])); g.updateMatrixWorld(true);
    const ac = j.accessors[skin.inverseBindMatrices], at = (j.bufferViews[ac.bufferView].byteOffset || 0) + (ac.byteOffset || 0), bones = skin.joints.map(i => nodes[i]);
    const inv = bones.map((_, i) => new T.Matrix4().fromArray(Array.from({ length: 16 }, (_, k) => bin.readFloatLE(at + (i * 16 + k) * 4)))), rest = bones.map(b => b.quaternion.clone());
    const pt = { dogGlb: f.slice(0, -4), root: new T.Object3D(), mv: {}, curClip: 'idle' }, m = dogGait(pt, g, { skeleton: { bones, boneInverses: inv } }), L = m.info().L; assert.ok(m, f);
    const pos = k => bones.find(b => b.name === k).getWorldPosition(new T.Vector3()), tick = () => { m.before(); bones.forEach((b, i) => b.quaternion.copy(rest[i])); m.actW = 9; m.look = 9; m.after(1 / 60); g.updateMatrixWorld(true); };
    for (let i = 0; i < 90; i++) tick();
    for (const act of ['shake', 'stretch', 'bow', 'sniff']) {
      const s = {}; for (const k of ['footFL', 'footFR', 'footBL', 'footBR', 'chest', 'head']) s[k] = pos(k); let low = 0, dip = 0, back = 0, t = 0; m.play(act); tick(); assert.equal(m.act, act, f);
      for (; m.act && t < 300; t++) { tick(); for (const k in s) { const p = pos(k); assert.ok([p.x, p.y, p.z].every(Number.isFinite), f + act); if (k.startsWith('foot')) low = Math.min(low, p.y - s[k].y); if (/^footB/.test(k)) back = Math.max(back, p.distanceTo(s[k])); } dip = Math.max(dip, s.head.y - pos('head').y); assert.ok(pos('chest').y > .12 * L, `${f} ${act} 가슴이 땅에 닿지 않는다`); }
      assert.ok(t < 200, '끝난다'); assert.ok(low > -.12 * L, `${f} ${act} 발이 땅속으로 들어가지 않는다 ${(low / L).toFixed(3)}`); assert.ok(back < .12 * L, `${f} ${act} 뒷발은 제자리 ${(back / L).toFixed(3)}`); if (act !== 'shake') assert.ok(dip > .1 * L, `${f} ${act} 몸을 낮춘다 ${(dip / L).toFixed(3)}`);
      for (let i = 0; i < 60; i++) tick(); assert.ok(pos('head').distanceTo(s.head) < .08 * L, `${f} ${act} 제자리로`);
    }
    m.play('bow'); pt.mv.eat = 1; for (let i = 0; i < 20; i++) tick(); assert.equal(m.act, '', f + ' 먹는 동안에는 시작하지 않는다');
  }
  assert.ok(html.includes("World.dogAct('shake')") && html.includes("World.dogAct('stretch')"), '목욕 뒤 털기, 자고 나서 기지개');
});

// ---------- 말랑 공연장 ----------
const showConst = (() => { const a = html.indexOf("  const SHX = 600"), b = html.indexOf('  let showG = null', a); assert.ok(a > 0 && b > a); return new Function(html.slice(a, b) + '; return { SHOW_CAST, SHOW_MOVES, SHOW_SEQ, SHOW_FORM, SHOW_JOIN, SHOW_COL };')(); })();
test('공연장: 마을에서 들어가고, 나가면 음악과 자리가 되돌아온다', () => {
  assert.ok(html.includes('data-go="hall"') && html.includes("if (u.use === 'hall') return World.goVillage('hall', true, startShow);") && html.includes("tag(hg, 'hall')"));
  const ex = html.slice(html.indexOf('function exitShow() {'), html.indexOf('let obbyStageNow = 0;')); assert.ok(ex.includes('Music.force(null)') && ex.includes('World.exitShow('));
  assert.ok(html.includes("'#gClose, #obExit, #shOut'"), '뒤로 가기로도 나갈 수 있다');
});
test('공연장: 모든 동작에 영어·한국어 이름과 몸짓이 있고, 자리는 겹치지 않으며 무대 밖으로 나가지 않는다', () => {
  const { SHOW_MOVES: M, SHOW_SEQ: Q, SHOW_FORM: F, SHOW_JOIN: J, SHOW_CAST: C } = showConst, len = html.match(/const TRICK_LEN = \{([^}]*)\}/)[1];
  for (const k of Q) assert.ok(M[k], k); assert.deepEqual([...new Set(Q)].sort(), Object.keys(M).sort(), '모든 동작이 한 번은 나온다');
  for (const [en, ko, trick] of Object.values(M)) { assert.match(en, /^[A-Z ]+$/); assert.match(ko, /[가-힣]/); assert.ok(new RegExp('\\b' + trick + ':').test(len), trick); }
  assert.ok(C.length >= 6, '내 강아지와 같은 종을 빼도 다섯 마리');
  for (const f of [...F, J]) { assert.equal(f.length, 5); f.forEach(([x, z], i) => { assert.ok(Math.abs(x) <= 3 && z <= .3 && z >= -3.6); f.slice(i + 1).forEach(([a, b]) => assert.ok(Math.hypot(a - x, b - z) > .85, '겹침')); }); }
  for (const [x, z] of J) assert.ok(Math.hypot(x, z) > 1.2, '내 강아지 자리와 겹치지 않는다');
});
test('공연장: 번쩍이는 빛이 없고, 화면 움직임 줄이기에서는 조명·관객·카메라가 쉰다', () => {
  const t = html.slice(html.indexOf('  function showTick(dt) {'), html.indexOf('  function showSpot(join) {'));
  assert.ok(t.includes('(showCalm ? 0 : t / 5) + i'), '무대 띠 색은 5초에 걸쳐 바뀐다'); assert.ok(t.includes('showCalm ? 0 : t * .45'), '조명'); assert.ok(t.includes('const w = showCalm ? 0'), '관객'); assert.ok(t.includes('a = showCalm ? 0 : Math.sin(st.t * .17)'), '카메라');
  assert.ok(!/opacity\s*=/.test(t) && !/Math\.random/.test(t), '빛의 세기를 갑자기 바꾸지 않는다');
});
test('공연장: 고를 수 있는 노래가 모두 있고, 새로 저장하는 값이 없다', () => {
  const ui = html.slice(html.indexOf('const SHOW_SONGS = '), html.indexOf('let obbyStageNow = 0;')), keys = [...ui.match(/const SHOW_SONGS = (.*);/)[1].matchAll(/\['(\w+)'/g)].map(m => m[1]);
  assert.ok(keys.length >= 4 && keys[0] === 'kpop'); for (const k of keys.slice(1)) assert.ok(new RegExp('\\n  ' + k + ': \\{ name:').test(html), k);
  assert.deepEqual([...new Set([...ui.matchAll(/\bS\.(\w+)/g)].map(m => m[1]))], ['music'], '저장에는 음악 켜기만 닿는다');
});

// ---------- 새 음악과 음악 고르기 ----------
test('새 음악 8곡: 장소 곡 5개와 공연 댄스곡 3개가 있고, 장소마다 제 곡으로 이어진다', () => {
  const T = musicData(); for (const k of ['land', 'myhome', 'camp', 'beach', 'rain', 'star', 'heart', 'party']) { assert.ok(T[k] && T[k].mel.length >= 128 && T[k].alt, k); assert.match(T[k].name, / · /, k + ' 이름'); }
  for (const k of ['star', 'heart', 'party']) { assert.equal(T[k].comp, 'pop'); assert.ok(T[k].bpm >= 110, k + ' 신나는 빠르기'); }
  assert.ok(html.includes("World.landInside() ? 'myhome' : 'land'") && html.includes("if (raining) return 'rain'") && html.includes("? 'camp' :") && html.includes("? 'beach' : ''"));
  const pop = html.slice(html.indexOf("tune.comp === 'pop') {"), html.indexOf('// 타악기: 작은 쉐이커와 나무 상자')); assert.ok(pop.length > 500 && !/fetch|\.mp3/.test(pop), '파일 없이 만든다');
});
test('음악 고르기: 고른 곡만 저장하고, 없는 곡이면 원래 곡이 나오며, 영어 공부·잠자는 시간 곡은 바꾸지 않는다', () => {
  const a = html.indexOf('const TUNE_PLACES = '), b = html.indexOf('const Music = (() => {', a), f = S => new Function('S', 'MUSIC_TUNES', html.slice(a, b) + '; return { pick: tunePick, at: TUNE_PLACES };')(S, musicData());
  assert.deepEqual(Object.keys(f({}).at), ['house', 'village', 'land', 'myhome']);
  assert.equal(f({}).pick('house'), ''); assert.equal(f({ tunes: { house: 'beach' } }).pick('house'), 'beach'); for (const bad of ['nothing', 'constructor', 'toString']) assert.equal(f({ tunes: { house: bad } }).pick('house'), '', bad);
  assert.ok(html.includes("sub(d, 'tunes', ['house', 'village', 'land', 'myhome'])"), '저장 검사'); assert.ok(html.includes('id="tuneReset"'), '처음 곡으로');
});

test('진짜 털: 모든 일반 강아지에 길이가 있고, 얼굴은 비우고, 느리면 줄어든다', () => {
  const F = eval('({' + html.match(/const DOG_FUR = \{([^\n]*)\};/)[1] + '})');
  const breeds = [...html.match(/const DOG_GLB = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): 'models/g)].map(m => m[1]).filter(b => !/Rex|Tri|Stego|Anky/.test(b));
  assert.ok(breeds.length >= 19);
  for (const b of breeds) { assert.ok(F[b], b); assert.ok(F[b][0] >= .015 && F[b][0] <= .07, b + ' 길이'); }
  const S = html.slice(html.indexOf('function furLen('), html.indexOf('function glbDogInto('));
  const at = (...a) => ({ getX: i => a[i][0], getY: i => a[i][1], getZ: i => a[i][2], count: a.length });
  const T = { MathUtils: { smoothstep: (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); } }, BufferAttribute: function (a) { this.array = a; } };
  const st = {}, pet = {}, mk = new Function('T', 'st', 'pet', 'FUR_LAYERS', 'LOW_GFX', S + '; return { furLen, furTick };')(T, st, pet, 14, false);
  const L = mk.furLen({ attributes: { position: at([0, 1, .5], [0, .6, -.5], [0, 0, 0]) } }, [{ geometry: { attributes: { position: at([0, 1, .5]) } } }], 1).array;
  assert.strictEqual(L[0], 0); assert.strictEqual(L[1], 1); assert.strictEqual(L[2], 0);
  const e = z => ({ matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1] } }), dog = o => Object.assign(o, { fur: Array.from({ length: 14 }, () => ({ visible: false })), furOn: { value: 0 }, furNow: -1, glbRoot: e(0) });
  dog(pet); const npc = dog({}), n = p => p.fur.filter(s => s.visible).length, cam = z => ({ ...e(z), fov: 40 });
  mk.furTick(pet, cam(4)); assert.strictEqual(n(pet), 14); mk.furTick(pet, cam(60)); assert.strictEqual(n(pet), 0);
  st.furQ = 1; mk.furTick(pet, cam(4)); mk.furTick(npc, cam(4)); assert.ok(n(pet) > 0 && n(pet) < 14); assert.strictEqual(n(npc), 0);
  st.furQ = 0; mk.furTick(pet, cam(4)); assert.strictEqual(n(pet), 0); assert.strictEqual(pet.furOn.value, 0);
});

test('배경음악은 케이팝 댄스곡이고, 영어 공부와 잠자는 시간만 조용하다', () => {
  const T = musicData(); for (const [k, t] of Object.entries(T)) { if (['learn', 'sleep'].includes(k)) { assert.equal(t.comp, 'roll', k); assert.ok(t.bpm <= 80, k); } else { assert.equal(t.comp, 'pop', k); assert.ok(t.bpm >= 104, k + ' 경쾌한 빠르기'); assert.equal(t.chords.length, 16, k); } }
});
