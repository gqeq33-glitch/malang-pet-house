// 제미나이에게 보낼 묶음을 만든다 (커밋된 최신판 기준, 작업 중인 파일은 넣지 않는다). 설치 없이 크롬과 git만 쓴다.
// 실행: node tools/gemini/pack.js [받을 폴더]   → 기본 tools/gemini/out (저장소에는 올리지 않는다)
// 아직 커밋하지 않은 사본을 찍어 볼 때: SRC=<사본 폴더> node tools/gemini/pack.js <받을 폴더>
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { launch, sleep } = require('../ai_manager/cdp.js');
const root = path.join(__dirname, '..', '..'), out = path.resolve(process.argv[2] || path.join(__dirname, 'out'));
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 28 }), raw = f => process.env.SRC ? fs.readFileSync(path.join(process.env.SRC, f)) : git('show', 'HEAD:' + f), show = f => raw(f).toString('utf8').replace(/\r\n/g, '\n');
const files = git('ls-files').toString().split('\n').filter(Boolean);
// 비밀값이 섞였으면 만들지 않는다
const SECRET = /AIza[0-9A-Za-z_-]{30,}|\bsk-[A-Za-z0-9_-]{24,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|[A-Za-z0-9._%+-]+@(?:gmail|naver|daum|kakao|hanmail|outlook|icloud)\.[a-z]+/;
const join = list => list.map(f => `\n\n===== 파일: ${f} =====\n${show(f)}`).join('');
const html = show('www/index.html'), cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('코드 자리를 못 찾았어요: ' + a); return html.slice(i, j); };
const gait = cut('/* 강아지 걸음(실제 개의 걸음새)', '// 눈꺼풀: 판을');
const text = {
  '1_게임_전체코드_index.html.txt': html,
  '2_강아지_걸음_코드.txt': '게임이 강아지를 실제로 걷고 뛰게 하는 코드 (three.js). 모델에 든 walk·run 동작 위에 이 코드가 덮어쓴다. 그림 6은 이 코드로 찍었다.\n\n' + gait,
  '3_강아지_모델_만드는_코드.txt': join(files.filter(f => /^tools\/ai3d\/[^/]+\.(py|js|md)$/.test(f))),
  '4_나머지_코드와_시험.txt': join(files.filter(f => /^(www\/(sw\.js|manifest\.webmanifest|privacy\.html)|package\.json|capacitor\.config\.[a-z]+|tests\/[^/]+\.js|tools\/[^/]+\.(js|py)|\.github\/workflows\/[^/]+)$/.test(f)))
};
const page = `<!doctype html><meta charset="utf-8"><script src="/vendor/three.min.js"></script><script src="/vendor/GLTFLoader.js"></script><script>
const T = THREE, N = 230, R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), kept = {}; R.setSize(N, N);
const load = b => kept[b] || (kept[b] = new Promise((a, c) => new T.GLTFLoader().load('/models/dogs/' + b + '.glb', a, undefined, c)).then(g => { const s = new T.Scene(), L = new T.DirectionalLight('#FFF8EC', .42); L.position.set(2, 4, 4); s.add(new T.HemisphereLight('#FFFFFF', '#E6D3C4', .5), L, g.scene);
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material, map = m.map, c = m.color.clone(); if (map) map.encoding = T.LinearEncoding; else c.convertLinearToSRGB(); if (/^MB_(eye|mouth)/.test(o.name)) o.visible = false;
    o.material = new T.MeshStandardMaterial({ map, color: map ? '#FFFFFF' : c, emissiveMap: map, emissive: map ? '#FFFFFF' : c, emissiveIntensity: map ? .28 : .3, roughness: .8, skinning: true, transparent: m.transparent, depthWrite: !m.transparent }); o.frustumCulled = false; });
  return { s, g, mx: new T.AnimationMixer(g.scene) }; }));
// 게임 코드 그대로 걷게 한다. pace = 다리 길이의 몇 배를 1초에 가는가, k = 걸음 한 바퀴에서의 시점
${gait}
function walk(b, d, pace, k) {
  if (!d.pt) { let fur = null; d.g.scene.traverse(o => { if (!fur && o.isSkinnedMesh && !/^MB_/.test(o.name)) fur = o; }); d.g.scene.updateMatrixWorld(true); d.pt = { dogGlb: b, root: new T.Object3D(), mv: {}, curClip: 'walk' }; d.m = dogGait(d.pt, d.g.scene, fur); }
  if (typeof pace === 'string') {   // 스스로 하는 행동: 처음부터 그 시점까지 그대로 돌린다
    const m = d.m, tick = () => { m.before(); d.mx.update(1 / 120); m.after(1 / 120); }; d.pace = 0; d.pt.mv.speed = 0; d.pt.curClip = 'idle'; for (let i = 0; i < 360; i++) { m.actW = 9; tick(); } m.play(pace); for (let i = 0; i < k * 120; i++) tick(); return;
  }
  const m = d.m, tick = () => { m.before(); d.mx.update(1 / 120); m.after(1 / 120); }; if (d.pace !== pace) { d.pace = pace; tick(); d.pt.mv.speed = pace * m.info().L * m.info().sc; for (let i = 0; i < 240; i++) tick(); }
  for (let i = 0, last = m.info().ph; i < 400; i++) { tick(); const ph = m.info().ph, gap = (ph - k + 1) % 1; if (gap < .06 && (last - k + 1) % 1 > .5) break; last = ph; }
}
// cells: [품종, 빠르기(0=가만히), 걸음 시점 0~1, 보는 방향, 이름표]. 같은 크기로 견주도록 화면 넓이는 모두 같다
window.sheet = async (cells, cols) => { const H = N + 24, cv = document.createElement('canvas'); cv.width = cols * N; cv.height = Math.ceil(cells.length / cols) * H; const x = cv.getContext('2d'); x.fillStyle = '#F4EFE8'; x.fillRect(0, 0, cv.width, cv.height); x.font = '15px sans-serif'; x.fillStyle = '#333'; x.textAlign = 'center';
  for (let i = 0; i < cells.length; i++) { const [b, pace, k, view, name] = cells[i], d = await load(b), { s, g, mx } = d; if (!d.idle) { d.idle = mx.clipAction(g.animations.find(c => c.name === 'idle')); d.idle.play(); mx.update(0); }
    if (pace) walk(b, d, pace, k); s.updateMatrixWorld(true);
    const cam = new T.OrthographicCamera(-1.15, 1.15, 1.15, -1.15, .1, 20); cam.position.set(...(view === 'side' ? [8, .75, 0] : [3.2, 1.9, 7.6])); cam.lookAt(0, .75, 0); cam.updateMatrixWorld(true); R.render(s, cam);
    const px = i % cols * N, py = (i / cols | 0) * H; x.drawImage(R.domElement, px, py); x.fillText(name, px + N / 2, py + N + 15); }
  return cv.toDataURL('image/jpeg', .9); };
</script>`;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const [n, t] of Object.entries(text)) { const hit = t.match(SECRET); if (hit) throw new Error(`${n}에 비밀값이나 메일 주소처럼 보이는 글자가 있어요. 묶음을 만들지 않았어요.`); }
  for (const [n, t] of Object.entries(text)) fs.writeFileSync(path.join(out, n), t);
  const sv = http.createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } try { r.end(raw('www' + path.posix.normalize(q.url.split('?')[0]))); } catch (e) { r.writeHead(404); r.end(); } });
  await new Promise(a => sv.listen(0, '127.0.0.1', a)); const L = await launch({ width: 400, height: 400 });
  try {
    await L.page.send('Page.navigate', { url: `http://127.0.0.1:${sv.address().port}/` }); for (let i = 0; i < 40 && !await L.page.eval('!!window.sheet').catch(() => 0); i++) await sleep(250);
    const own = [...fs.readFileSync(path.join(__dirname, '..', 'ai3d', 'cute_own.py'), 'utf8').matchAll(/^    '(\w+)': dict\(h=/gm)].map(m => m[1]).concat('bichon', 'poodle', 'pomeranian', 'corgi');
    const dogs = files.filter(f => /^www\/models\/dogs\/\w+\.glb$/.test(f)).map(f => path.basename(f, '.glb')), step = Array.from({ length: 8 }, (_, k) => k / 8);
    const sheets = { '5_강아지_전체_모습.jpg': [dogs.map(b => [b, 0, 0, 'front', b + (own.includes(b) ? ' (own base)' : '')]), 6], '6_강아지_걷기와_뛰기.jpg': [[['corgi', 'walk', 1.6], ['corgi', 'trot', 4], ['corgi', 'run', 7.5], ['golden', 'walk', 1.6], ['golden', 'run', 7.5], ['samoyed', 'run', 7.5]].flatMap(([b, c, v]) => step.map(k => [b, v, k, 'side', `${b} ${c} ${k * 100}%`])), 8] };
    const acts = { shake: 1.15, stretch: 2.3, bow: 1.9, sniff: 2.6 };
    if (gait.includes('const ACT = ')) sheets['7_강아지_스스로_하는_행동.jpg'] = [Object.entries(acts).flatMap(([a, s]) => (a === 'shake' ? ['golden'] : ['corgi', 'dachshund']).flatMap(b => step.map(k => [b, a, a === 'shake' ? .25 + k * .4 : (k + .06) * s, a === 'shake' ? 'front' : 'side', `${b} ${a} ${(a === 'shake' ? .25 + k * .4 : (k + .06) * s).toFixed(2)}s`]))), 8];
    for (const [n, [cells, cols]] of Object.entries(sheets)) fs.writeFileSync(path.join(out, n), Buffer.from((await L.page.eval(`sheet(${JSON.stringify(cells)},${cols})`, 90000)).split(',')[1], 'base64'));
  } finally { await L.close(); sv.close(); }
  for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + 'KB');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
