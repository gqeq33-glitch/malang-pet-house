// 영어 내용의 기계적 품질 검사. 번역과 발음의 정확성은 사람이 봐야 하므로 이 테스트로 "검수 완료"가 되지는 않는다.
// 실행: node --test tests/content.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
const a = html.indexOf('const ENG = ['), b = html.indexOf('// 레슨별 학습 정보', a);
const ctx = {};
vm.createContext(ctx);
vm.runInContext(html.slice(a, b) + '\nthis.ENG = ENG;', ctx);
const ENG = ctx.ENG;
const units = ENG.flatMap((st, si) => st.units.map(u => Object.assign({ si }, u)));
// 실제로 뜻이 여러 개인 단어 (orange: 오렌지·주황, cook: 요리하다·요리사)
const HOMONYM = new Set(['orange', 'cook', 'whose']);
const EN = /^[\x20-\x7e]+$/, KO = /[가-힣]/;

test('레슨 번호가 겹치지 않는다', () => {
  const ids = units.map(u => u.id);
  assert.equal(new Set(ids).size, ids.length);
});
test('단어: 영어와 뜻이 있고, 같은 단어의 뜻이 레슨마다 다르지 않다', () => {
  const seen = new Map(), bad = [];
  for (const u of units) {
    const inUnit = new Set();
    for (const [w, k] of u.w || []) {
      if (!EN.test(w) || !KO.test(k)) bad.push(['형식', u.id, w]);
      if (inUnit.has(w)) bad.push(['레슨 안 중복', u.id, w]);
      inUnit.add(w);
      if (seen.has(w) && seen.get(w) !== k && !HOMONYM.has(w)) bad.push(['뜻이 다름', u.id, w, seen.get(w), k]);
      seen.set(w, k);
    }
  }
  assert.deepEqual(bad, []);
});
test('그림 문제: 한 레슨 안에서 그림이 겹치지 않는다', () => {
  const bad = [];
  for (const u of units) { if (u.noPic) continue; const e = (u.w || []).map(x => x[2]).filter(Boolean); if (new Set(e).size !== e.length) bad.push(u.id); }
  assert.deepEqual(bad, []);
});
test('문장: 영어와 뜻이 있고 같은 문장이 겹치지 않는다', () => {
  const seen = new Set(), bad = [];
  for (const u of units) for (const [en, ko] of u.s || []) { if (!EN.test(en) || !KO.test(ko)) bad.push(['형식', u.id, en]); if (seen.has(en)) bad.push(['중복', u.id, en]); seen.add(en); }
  assert.deepEqual(bad, []);
});
test('빈칸·대화·읽기: 정답이 오답과 겹치지 않는다', () => {
  const bad = [];
  for (const u of units) {
    for (const x of u.b || []) { if (!x[0].includes('___')) bad.push(['빈칸 없음', u.id, x[0]]); if (x[2].includes(x[1])) bad.push(['정답=오답', u.id, x[0]]); if (new Set(x[2]).size !== x[2].length) bad.push(['오답 중복', u.id, x[0]]); }
    for (const x of u.talk || []) { if (x[2].includes(x[1])) bad.push(['정답=오답', u.id, x[0]]); if (!KO.test(x[3])) bad.push(['뜻 없음', u.id, x[0]]); }
    for (const x of u.r || []) { if (x.o.includes(x.a)) bad.push(['정답=오답', u.id, x.q]); if (!KO.test(x.k)) bad.push(['뜻 없음', u.id, x.q]); }
  }
  assert.deepEqual(bad, []);
});
test('회화: 상황마다 대화 6개, 정답이 오답과 겹치지 않고 같은 질문이 반복되지 않는다', () => {
  const bad = [], seen = new Map();
  for (const u of units) {
    if (!u.d) continue;
    if (u.d.length !== (ENG[u.si].adult ? 3 : 6)) bad.push(['개수', u.id]);   // 어른 영어는 대화 3개 + 다른 문제 유형
    for (const x of u.d) {
      if (!EN.test(x[0] + x[2] + x[4].join('')) || !KO.test(x[1]) || !KO.test(x[3])) bad.push(['형식', u.id, x[0]]);
      if (x[4].includes(x[2]) || x[4][0] === x[4][1]) bad.push(['보기', u.id, x[0]]);
      const k = x[0] + '|' + x[2];
      if (seen.has(k)) bad.push(['중복', u.id, seen.get(k), x[0]]);
      seen.set(k, u.id);
    }
  }
  assert.deepEqual(bad, []);
});
test('영어 문장은 대문자로 시작하고 문장 부호로 끝난다', () => {
  const bad = [];
  const sen = (u, t) => { if (!/^[A-Z"]/.test(t) || !/[.!?"]$/.test(t)) bad.push([u.id, t]); };
  for (const u of units) { for (const x of u.s || []) sen(u, x[0]); for (const x of u.d || []) { sen(u, x[0]); sen(u, x[2]); } }
  assert.deepEqual(bad, []);
});
test('난이도: 위 단계로 갈수록 문장이 짧아지지 않는다', () => {
  const avg = si => { const list = ENG[si].units.flatMap(u => (u.s || []).map(x => x[0].split(' ').length)); return list.length ? list.reduce((p, c) => p + c, 0) / list.length : 0; };
  const v = [1, 2, 3].map(avg);
  assert.ok(v[0] <= v[1] + .3 && v[1] <= v[2] + .3, JSON.stringify(v));
});
test('학습 영역이 모두 있다', () => {
  const ids = new Set(units.map(u => u.id));
  for (const k of ['abc1', 'ph_rhyme', 'ph_vowel', 'color', 'number', 'animal', 'food', 'hello', 'c_day', 'c_exam']) assert.ok(ids.has(k), k);
});
test('영어 게임에 쓰는 단어 묶음이 충분하다', () => {
  for (const id of ['animal', 'food', 'color', 'number', 'transport', 'home']) {
    const u = units.find(x => x.id === id), pics = (u.w || []).map(w => w[2]).filter(Boolean);
    assert.ok(pics.length >= 6, id);
    assert.equal(new Set(pics).size, pics.length, id + ' 그림 중복');
  }
  const abc = units.filter(u => u.abc).flatMap(u => u.w.map(w => w[3]));
  assert.equal(abc.sort().join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
});
test('자연스럽지 않은 알파벳 문장을 쓰지 않는다', () => assert.ok(!html.includes('X is in box')));
test('문장 기차: 문장과 뜻이 있고 첫 글자와 문장 부호가 맞으며 겹치지 않는다', () => {
  const m = html.slice(html.indexOf('const EG_TRAIN = {'), html.indexOf('function egTrain'));
  const c2 = {}; vm.createContext(c2); vm.runInContext(m + ';this.T = EG_TRAIN;', c2);
  const all = [...c2.T.easy, ...c2.T.normal];
  assert.ok(c2.T.easy.length >= 5 && c2.T.normal.length >= 5);
  assert.equal(new Set(all.map(x => x[0])).size, all.length);
  for (const [en, ko] of all) { assert.ok(/^[A-Z][^.?!]*[.?!]$/.test(en), en); assert.ok(KO.test(ko), en); }
  for (const x of c2.T.easy) assert.ok(x[0].split(' ').length <= 4, x[0]);
  for (const x of c2.T.normal) assert.ok(x[0].split(' ').length >= 5 && x[0].split(' ').length <= 6, x[0]);
  for (const t of ['I like apples.', 'The cat is sleeping.', 'I want a red balloon.', 'Can I have some milk?']) assert.ok(all.some(x => x[0] === t), t);
});
function chunk(startMark, endMark, expose) { const m = html.slice(html.indexOf(startMark), html.indexOf(endMark, html.indexOf(startMark))); const c3 = {}; vm.createContext(c3); vm.runInContext(m + `;this.X = ${expose};`, c3); return c3.X; }
test('이야기 극장: 모든 장면에 갈 수 있고 끝이 있으며, 영어와 뜻이 있고 복습 단어가 실제로 있다', () => {
  const S = chunk('const STORIES = {', 'function egStory', 'STORIES');
  const words = new Set(units.flatMap(u => (u.w || []).map(w => w[0])));
  assert.equal(Object.keys(S).length, 3);
  for (const [id, st] of Object.entries(S)) {
    const seen = new Set(), walk = k => { if (seen.has(k)) return; seen.add(k); const sc = st.scenes[k]; assert.ok(sc, id + ':' + k); sc.c.forEach(c => walk(c[2])); };
    walk(st.start);
    assert.deepEqual([...seen].sort(), Object.keys(st.scenes).sort(), id + ' 도달 못 하는 장면');
    assert.ok(Object.values(st.scenes).some(sc => !sc.c.length), id + ' 끝');
    assert.ok(Object.values(st.scenes).some(sc => sc.c.length > 1), id + ' 갈림길');
    for (const sc of Object.values(st.scenes)) { assert.ok(/^[A-Z]/.test(sc.en) && /[.!?"]$/.test(sc.en) && EN.test(sc.en), sc.en); assert.ok(KO.test(sc.k), sc.en); for (const c of sc.c) { assert.ok(EN.test(c[0]) && KO.test(c[1]), c[0]); } }
    for (const w of st.review) assert.ok(words.has(w), id + ' ' + w);
  }
});
test('펫 카페: 주문 문장의 관사와 복수형이 맞다', () => {
  const m = html.slice(html.indexOf('const CAFE_MENU = ['), html.indexOf('function egCafe'));
  const c4 = {}; vm.createContext(c4); vm.runInContext(m + ';this.M = CAFE_MENU; this.O = cafeOrder;', c4);
  const order = (w, n) => c4.O(c4.M.find(x => x.w === w), n).en;
  assert.equal(order('apple', 1), 'Can I have an apple, please?');
  assert.equal(order('cookie', 2), 'Can I have two cookies, please?');
  assert.equal(order('sandwich', 3), 'Can I have three sandwiches, please?');
  assert.equal(order('milk', 0), 'Can I have some milk, please?');
  assert.ok(c4.O(c4.M[0], 2).ko.includes('2개'));
});
test('방향 단어와 정글 문장에 필요한 단어가 레슨에 있다', () => {
  const words = new Set(units.flatMap(u => (u.w || []).map(w => w[0])));
  for (const w of ['left', 'right', 'up', 'down', 'behind', 'next to', 'on']) assert.ok(words.has(w), w);
});
test('이야기 모험: 8장 구성과 대사, 답, 단어 연결이 맞다', () => {
  const m = html.slice(html.indexOf('const SAGA_WHO = {'), html.indexOf('const SAGA_TREE'));
  const c5 = {}; vm.createContext(c5);
  for (const f of ['egAlphabet', 'egCatch', 'egCafe', 'egJungle', 'egTrain', 'egSpeak']) c5[f] = () => {};
  vm.runInContext(m + ';this.W = SAGA_WHO; this.S = SAGA;', c5);
  assert.equal(c5.S.length, 8);
  const ids = new Set(units.map(u => u.id)), seen = new Set();
  for (const ch of c5.S) {
    assert.ok(KO.test(ch.t), ch.t);
    if (ch.words) assert.ok(ids.has(ch.words), ch.words);
    for (const [who, en, ko] of [...ch.before, ...ch.after]) {
      assert.ok(c5.W[who], who);
      assert.ok(EN.test(en) && /^[A-Z]/.test(en) && /[.!?]$/.test(en), en);
      assert.ok(KO.test(ko), en);
      assert.ok(!seen.has(en), '겹치는 대사: ' + en); seen.add(en);
    }
    assert.ok(KO.test(ch.ask.k) && KO.test(ch.ask.ak), ch.t);
    assert.ok(!ch.ask.o.includes(ch.ask.a) && ch.ask.o.length >= 2, ch.t);
    assert.ok(EN.test(ch.ask.q) && /\?$/.test(ch.ask.q), ch.ask.q);
  }
  assert.ok(c5.S.filter(x => x.gift).length >= 3);
});
// 게임과 이야기까지 모은 영어 문장 전체
function allEnglish() {
  const out = [];
  for (const u of units) {
    for (const x of u.s || []) out.push(x[0]);
    for (const x of u.b || []) { out.push(x[0].replace('___', x[1])); }
    for (const x of u.talk || []) out.push(x[0], x[1]);
    for (const x of u.r || []) out.push(x.p, x.q);
    for (const x of u.d || []) out.push(x[0], x[2], ...x[4]);
  }
  const train = chunk('const EG_TRAIN = {', 'function egTrain', 'EG_TRAIN'); out.push(...train.easy.map(x => x[0]), ...train.normal.map(x => x[0]));
  for (const st of Object.values(chunk('const STORIES = {', 'function egStory', 'STORIES'))) for (const sc of Object.values(st.scenes)) { out.push(sc.en); sc.c.forEach(c => out.push(c[0])); }
  return out;
}
test('레슨마다 카테고리, 나이, 목표가 있고 지시서의 20개 카테고리가 모두 있다', () => {
  const m = chunk('const ENG_META = {', 'const engMeta', 'ENG_META');
  const need = ['Alphabet & Phonics', 'Animals', 'Colors', 'Numbers', 'Food', 'Family', 'Body', 'School', 'Toys', 'Clothes', 'Weather', 'Nature', 'Transportation', 'Home', 'Feelings', 'Daily Routines', 'Greetings', 'Places', 'Action Words', 'Simple Sentences'];
  for (const u of units) { assert.ok(m[u.id], '정보 없음: ' + u.id); assert.ok(need.includes(m[u.id][0]), u.id); assert.ok(m[u.id][1] && KO.test(m[u.id][2]), u.id); }
  const have = new Set(Object.values(m).map(x => x[0]));
  for (const c of need) assert.ok(have.has(c), '카테고리 없음: ' + c);
  for (const k of Object.keys(m)) assert.ok(units.some(u => u.id === k), '없는 레슨: ' + k);
});
test('알파벳: 대표 단어가 그 글자로 시작한다 (X는 예외로 따로 표시)', () => {
  for (const u of units.filter(x => x.abc)) for (const [w, , , l] of u.w) { if (l === 'X') assert.ok(w.includes('x')); else assert.equal(w[0].toUpperCase(), l, w); }
  assert.ok(html.includes("inWord: x.l === 'X'") && html.includes("이 글자가 들어 있는 그림은?"));
  assert.ok(html.includes("mode = isX ? 'case'"), 'X는 첫소리 문제를 내지 않는다');
});
test('영어 문장 기계 검사: a/an, 대문자 I, 띄어쓰기, 미국식 표기', () => {
  const uk = /\b(colour|favourite|centre|grey|neighbour|metre|autumn|holiday|football|biscuit|mum|lorry|rubbish|flat)\b/i;
  const exceptAn = /\ban (hour|honest)\b/i, bad = [];
  for (const t of allEnglish()) {
    if (/\ba [aeiou]/i.test(t) && !/\ba (uni|one|use)/i.test(t)) bad.push(['a→an', t]);
    if (/\ban [^aeiou\s]/i.test(t) && !exceptAn.test(t)) bad.push(['an→a', t]);
    if (/(^|[ "])i( |'|\b[.,!?])/.test(t)) bad.push(['소문자 i', t]);
    if (/ {2}| [.,!?]|\.\.[^.]/.test(t)) bad.push(['띄어쓰기', t]);
    if (uk.test(t)) bad.push(['영국식', t]);
    if (/\b(\w+) \1\b/i.test(t) && !/\b(that that|had had|bye bye|choo choo)\b/i.test(t)) bad.push(['같은 단어 반복', t]);
  }
  assert.deepEqual(bad, []);
});
test('그림 검사: 뜻과 맞지 않는 것으로 확인한 그림을 다시 쓰지 않는다', () => {
  const words = units.flatMap(u => u.w || []);
  assert.ok(!words.some(w => w[0] === 'jump' && w[2]));
  assert.equal(words.find(w => w[0] === 'scared')[1], '무서워하는');
});
test('새 레슨과 보기: 같은 뜻의 단어가 한 레슨에 겹쳐 답이 둘이 되지 않는다', () => {
  for (const u of units) { const ks = (u.w || []).map(w => w[1]); assert.equal(new Set(ks).size, ks.length, u.id); }
});

test('어른 영어: 레슨마다 표현·문장·빈칸·대화·읽기가 모두 있다', () => {
  const st = ENG.find(g => g.adult);
  assert.ok(st && st.free && st === ENG[5], '어른 영어는 6번째 자리 그대로라 기존 진도가 잠기지 않는다(뒤에 학교 단계가 붙음)');
  assert.ok(st.units.length >= 14);
  for (const u of st.units) {
    assert.ok(u.w.length >= 6 && u.s.length === 4 && u.b.length === 3 && u.d.length === 3 && u.r.length === 1, u.id);
    for (const b of u.b) { assert.ok(b[0].includes('___') && !b[2].includes(b[1]) && KO.test(b[3]), u.id + ' ' + b[0]); }
    for (const r of u.r) assert.ok(!r.o.includes(r.a) && KO.test(r.k), u.id);
  }
});

test('학교 단계(중학교·고등학교·수능): 기존 단계 뒤에 붙고, 레슨마다 단어·문장·빈칸·대화·읽기가 있다', () => {
  assert.deepEqual(ENG.slice(0, 6).map(g => g.id), ['s0', 's1', 's2', 's3', 's4', 's5'], '기존 단계 번호가 그대로라 저장 진도가 안 바뀐다');
  const sc = ENG.filter(g => g.school);
  assert.deepEqual(sc.map(g => g.id), ['s6', 's7', 's8']);
  for (const st of sc) {
    assert.ok(st.free && st.adult && st.units.length >= 4, st.id);
    for (const u of st.units) {
      assert.ok(u.w.length >= 6 && u.s.length === 4 && u.b.length === 3 && u.d.length === 3 && u.r.length === 1, u.id);
      for (const r of u.r) assert.ok(!r.o.includes(r.a) && KO.test(r.k), u.id);
    }
  }
  assert.ok(ENG.find(g => g.id === 's8').desc.includes('기출 문제 아님'), '수능 지문은 새로 쓴 연습 지문임을 밝힌다');
});

/* ---------- 수능까지 가는 길·실전 대화·함께 배우기 ---------- */
const roadBox = () => {
  const c = {}; vm.createContext(c);
  const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  vm.runInContext(cut('const CSAT_BANK = [', 'const CSAT_GOAL') + cut('const TALK_JOBS = [', 'function openTalkJobs(') + cut('const FAM_WHO = ', 'const famState') + ';this.X = { CSAT_BANK, TALK_JOBS, talkCheck, FAM_STAGE };', c);
  return c.X;
};
test('학교 단계는 중학교 10·고등학교 8·수능 14 레슨 이상이고, 새 수능 레슨은 보기가 4개다', () => {
  const n = id => ENG.find(g => g.id === id).units.length;
  assert.ok(n('s6') >= 10 && n('s7') >= 8 && n('s8') >= 14);
  for (const u of ENG.find(g => g.id === 's8').units.slice(4)) assert.equal(u.r[0].o.length, 3, u.id);
});
test('수능형 실력 점검: 20문항, 보기 5개, 정답이 하나뿐이고 해설과 이어 줄 레슨이 있다', () => {
  const { CSAT_BANK } = roadBox(), ids = new Set(units.map(u => u.id));
  assert.equal(CSAT_BANK.length, 20); assert.equal(CSAT_BANK.filter(q => q.s).length, 5);
  for (const q of CSAT_BANK) {
    assert.equal(new Set([q.a, ...q.o]).size, 5, q.t); assert.ok(ids.has(q.u), q.u);
    assert.ok(KO.test(q.w) && (q.s ? q.s.length >= 1 : q.p && KO.test(q.k)), q.t);
  }
  // 늘 가장 긴 보기가 정답이면 읽지 않고도 맞힌다
  const longest = CSAT_BANK.filter(q => q.o.every(o => o.length < q.a.length)).length;
  assert.ok(longest <= 9, '정답이 가장 긴 문항 ' + longest);
  assert.ok(html.includes('실제 수능 점수나 등급을 약속하지 않아요'));
});
test('실전 대화 미션: 본보기 대답은 모두 통과하고, 한국어나 딴말은 통과하지 않는다', () => {
  const { TALK_JOBS, talkCheck } = roadBox();
  assert.ok(TALK_JOBS.length >= 6);
  for (const j of TALK_JOBS) { assert.equal(j.turns.length, 4, j.id); for (const t of j.turns) { assert.equal(talkCheck(t, t.m), 'ok', t.m); assert.equal(talkCheck(t, '몰라요'), 'ko'); assert.equal(talkCheck(t, 'banana purple'), 'miss', t.d); assert.ok(KO.test(t.tip) && KO.test(t.k)); } }
});
test('함께 배우기: 어른이 고르는 단계가 모두 있고 기록이 아이 기록과 따로 저장된다', () => {
  const { FAM_STAGE } = roadBox();
  for (const [s] of FAM_STAGE) assert.ok(ENG[s].units.some(u => (u.w || []).length), s);
  assert.ok(html.includes("'csat', 'fam', 'jobs']") && html.includes('if (first && !t.who && q.key) engMark(q.key, false)'));
});

/* 단어 산책길 */
const TR = (() => {
  const c = {}; vm.createContext(c); const i = html.indexOf('const WORD_TRAIL = {'); vm.runInContext(html.slice(i, html.indexOf('\n};', i) + 3) + '\nthis.W = WORD_TRAIL;', c);
  return Object.entries(c.W).flatMap(([si, t]) => t.split('\n').map(l => { const [h, b] = l.split('|'); return { si: +si, t: h, w: b.split(';').map(x => x.split('=')) }; }));
})();
test('단어 산책길: 레슨 단어와 합쳐 한 낱말이 3,000개를 넘고, 형식이 맞고 겹치지 않는다', () => {
  const taught = new Map(units.flatMap(u => (u.w || []).map(x => [x[0].toLowerCase(), x[1]]))), all = new Set([...taught.keys()].filter(w => /^[a-z-]+$/.test(w))), bad = [], seen = new Set();
  for (const th of TR) {
    assert.ok(ENG[th.si], th.t); assert.ok(th.w.length >= 10, th.t + ' ' + th.w.length);
    for (const x of th.w) {
      if (x.length !== 2 || !/^[A-Za-z][A-Za-z' -]*[a-z]$/.test(x[0]) || !KO.test(x[1]) || /[A-Za-z]/.test(x[1])) bad.push(['형식', x]);
      if (seen.has(x[0])) bad.push(['겹침', x[0]]);
      const k = taught.get(x[0].toLowerCase()); if (k && k !== x[1] && !HOMONYM.has(x[0])) bad.push(['레슨과 뜻이 다름', x[0], k, x[1]]);   // 레슨에서도 배우는 단어는 뜻이 똑같아야 한다
      seen.add(x[0]); if (!x[0].includes(' ')) all.add(x[0].toLowerCase());
    }
  }
  assert.deepEqual(bad, []); assert.ok(all.size >= 3000, String(all.size));
});
test('단어 산책길: 뜻이 비슷한 단어는 오답 보기로 나오지 않고, 어느 단어나 보기가 충분하다', () => {
  const c = {}; vm.createContext(c);
  vm.runInContext(html.split('\n').filter(l => /^const mean(Parts|Near) = /.test(l)).join('\n') + '\nthis.near = meanNear;', c);
  assert.ok(c.near('금하다, 금지', '금지하다')); assert.ok(c.near('양(가축)', '양')); assert.ok(!c.near('사과', '바다'));
  const by = {}; for (const th of TR) (by[th.si] = by[th.si] || []).push(...th.w);
  for (const list of Object.values(by)) for (const x of list) assert.ok(list.filter(y => y !== x && !c.near(x[1], y[1])).length >= 20, x[0]);
});
test('단어 산책길: 단어마다 그 단어가 들어간 예문과 우리말 뜻이 있고, 빈칸 문제의 답이 하나다', () => {
  const c = {}; vm.createContext(c); const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  vm.runInContext(`const engAllWords = new Map(), shuffle = a => a.slice(), escapeHTML = s => s;
    ${cut('const WORD_TRAIL = {', 'const TRAIL_PACK')}
    ${cut('const TRAIL = Object', '// 예문에서 그 단어가')}
    ${cut('const meanParts', 'function trailQuiz')}
    ${cut('const exAt = ', 'const TRAIL_ALL')}
    this.T = TRAIL; this.at = exAt; this.can = canBlank; this.blank = exBlank;`, c);
  const bad = [], seen = new Set(); let n = 0;
  for (const g of c.T) for (const t of g.themes) for (const x of t.w) {
    n++; const [en, ko, more] = x.ex || [];
    if (!en || !ko || more !== undefined || !/^["A-Z].*[.!?]"?$/.test(en) || KO.test(en) || !KO.test(ko) || !/[.!?]$/.test(ko) || en.length > 70) { bad.push(['형식', x.w, en, ko]); continue; }
    if (!c.at(x).test(en)) bad.push(['단어 없음', x.w, en]);
    if (seen.has(en)) bad.push(['같은 예문', en]); seen.add(en);
    if (!c.can(x)) continue;
    const q = c.blank(x);
    if (!q.q.includes('____') || q.o.length !== 2 || new Set([q.a, ...q.o]).size !== 3 || q.o.some(w => c.at({ w }).test(en))) bad.push(['빈칸', x.w, q.q, [...q.o]]);
  }
  assert.ok(n >= 2900); assert.equal(JSON.stringify(bad), '[]');
});
test('3~4학년·5~6학년: 레슨이 14개씩이고, 새 레슨마다 단어·문장·빈칸·대화가 있으며 5~6학년은 읽기도 있다', () => {
  for (const si of [2, 3]) {
    assert.ok(ENG[si].units.length >= 14, ENG[si].id);
    for (const u of ENG[si].units.slice(6)) {
      assert.ok(u.w.length >= 6 && u.s.length >= 4 && u.b.length >= 2 && u.talk.length >= 1, u.id);
      if (si === 3) { assert.ok(u.r && u.r.length, u.id); for (const r of u.r) assert.ok(r.p.split(' ').length >= 20, u.id); }
      for (const x of [...u.b, ...u.talk]) assert.equal(new Set([x[1], ...x[2]]).size, 3, x[0]);
    }
  }
});
test('레슨과 산책길에 함께 나오는 단어도 예문을 잃지 않는다', () => {
  const c = {}; vm.createContext(c); const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  vm.runInContext(`const engAllWords = new Map([['camera', { w: 'camera', k: '사진기', e: '📷', stage: 2 }]]);
    ${cut('const WORD_TRAIL = {', 'const TRAIL_PACK')}
    ${cut('const TRAIL = Object', '// 예문에서 그 단어가')}
    this.x = engAllWords.get('camera'); this.n = TRAIL.flatMap(g => g.themes.flatMap(t => t.w)).filter(x => !x.ex).length;`, c);
  assert.equal(c.x.e, '📷'); assert.ok(/camera/i.test(c.x.ex[0])); assert.equal(c.n, 0);
});
test('실력 점검 2회: 1회와 같은 기준을 지키고, 같은 자리에 같은 유형이며 지문이 겹치지 않는다', () => {
  const c = {}; vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('const CSAT_BANK = ['), html.indexOf('const CSAT_GOAL')) + ';this.S = CSAT_SETS;', c);
  const ids = new Set(units.map(u => u.id)), [A, B] = c.S;
  assert.equal(c.S.length, 2); assert.equal(B.length, 20); assert.equal(B.filter(q => q.s).length, 5);
  B.forEach((q, i) => {
    assert.equal(new Set([q.a, ...q.o]).size, 5, q.t); assert.ok(ids.has(q.u), q.u); assert.equal(q.u, A[i].u, q.t); assert.equal(q.t, A[i].t);
    assert.ok(KO.test(q.w) && (q.s ? q.s.length >= 1 : q.p && KO.test(q.k)), q.t); assert.ok(!KO.test((q.p || q.s.join(' ')) + q.q + q.a + q.o.join('')), q.t);
  });
  assert.equal(new Set([...A, ...B].map(q => q.p || q.s.join(' '))).size, 40);
  assert.ok(B.filter(q => q.o.every(o => o.length < q.a.length)).length <= 9);
  // 번호를 고르는 유형은 1회와 답이 달라야 외워서 맞힐 수 없다
  for (const t of ['어법', '어휘', '무관한 문장', '글의 순서', '문장 넣기']) assert.notEqual(A.find(q => q.t === t).a.slice(0, 13), B.find(q => q.t === t).a.slice(0, 13), t);
});
test('실력 점검은 1회와 2회를 번갈아 내고, 짧은 점검은 같은 유형 자리를 한 번만 낸다', () => {
  const c = {}; vm.createContext(c); const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
  vm.runInContext(`let E = {}; const engState = () => E, shuffle = a => a.slice().sort(() => Math.random() - .5);
    ${cut('const CSAT_BANK = [', 'const csatSolid')} ${cut('function csatPick(', 'function startCsat(')}
    this.pick = (st, n) => { E = { csat: st }; return csatPick(n); }; this.S = CSAT_SETS;`, c);
  const set = l => c.S.findIndex(s => s[0] === l[0] && s.length === l.length);
  assert.equal(set(c.pick({ n: 0 }, 20)), 0); assert.equal(set(c.pick({ n: 3 }, 20)), 1, '예전에 1회를 본 아이는 2회부터');
  assert.equal(set(c.pick({ n: 1, turn: 1 }, 20)), 1); assert.equal(set(c.pick({ n: 2, turn: 0 }, 20)), 0);
  for (let i = 0; i < 30; i++) { const l = c.pick({ n: 0 }, 10), at = l.map(q => c.S[0].includes(q) ? c.S[0].indexOf(q) : c.S[1].indexOf(q)); assert.equal(l.length, 10); assert.equal(new Set(at).size, 10); assert.equal(l.filter(q => q.s).length, 3); }
});
test('긴 지문: 단계가 오를수록 길어지고, 문단마다 번역이 있으며 정답이 하나뿐이다', () => {
  const c = {}; vm.createContext(c);
  vm.runInContext(html.slice(html.indexOf('const LONG_READ = ['), html.indexOf('const longState')) + ';this.L = LONG_READ;', c);
  const ids = new Set(units.map(u => u.id)), len = x => x.p.join(' ').split(/\s+/).length, lv = {};
  assert.ok(c.L.length >= 6); assert.equal(new Set(c.L.map(x => x.id)).size, c.L.length);
  for (const x of c.L) {
    assert.ok(/^l[1-9]\d?$/.test(x.id), '저장 검사를 통과하는 이름: ' + x.id); assert.equal(x.p.length, x.k.length, x.id); assert.ok(x.min >= 2 && x.qs.length >= 2, x.id);
    assert.ok(x.p.every(t => !KO.test(t)) && x.k.every(t => KO.test(t)), x.id); (lv[x.lv] = lv[x.lv] || []).push(len(x));
    for (const q of x.qs) {
      assert.equal(new Set([q.a, ...q.o]).size, 5, q.q); assert.ok(KO.test(q.w) && !KO.test(q.q + q.a + q.o.join('')), q.q); if (q.u) assert.ok(ids.has(q.u), q.u);
      if (q.t === '어휘' || q.t === '가리키는 사람') for (const o of [q.a, ...q.o]) assert.ok(x.p.join(' ').includes(o), o + ' 가 지문에 없음');
      if (q.t === '빈칸 추론') assert.ok(x.p.join(' ').includes('______'));
    }
  }
  const [m, h, k] = ['중학교', '고등학교', '수능 대비'].map(t => lv[t]);
  assert.ok(Math.min(...m) >= 120 && Math.max(...m) < Math.min(...h) && Math.max(...h) < Math.min(...k), JSON.stringify(lv));
  const qs = c.L.flatMap(x => x.qs); assert.ok(qs.filter(q => q.o.every(o => o.length < q.a.length)).length <= qs.length / 2);
});
test('시간 재기: 끌 수 있고, 목표를 넘겨도 문제 풀이를 막지 않는다', () => {
  assert.ok(html.includes("csatState().clock !== 0") && html.includes('id="csClock"'));
  const f = html.slice(html.indexOf('function studyClock('), html.indexOf('const clockNote'));
  assert.ok(f.includes('!sh.wrap.isConnected') && f.includes('clearInterval(iv)'), '화면을 닫으면 시계도 멈춘다');
  assert.ok(!/disabled|close\(\)|done\(\)|grade\(\)/.test(f), '시계가 풀이를 끝내지 않는다');
});
