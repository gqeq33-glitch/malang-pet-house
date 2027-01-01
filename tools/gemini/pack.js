// 제미나이에게 보낼 묶음을 만든다 (커밋된 최신판 기준, 작업 중인 파일은 넣지 않는다). 설치 없이 크롬과 git만 쓴다.
// 실행: node tools/gemini/pack.js [받을 폴더]   → 기본 tools/gemini/out (저장소에는 올리지 않는다)
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { launch, sleep } = require('../ai_manager/cdp.js');
const root = path.join(__dirname, '..', '..'), out = path.resolve(process.argv[2] || path.join(__dirname, 'out'));
const git = (...a) => execFileSync('git', a, { cwd: root, maxBuffer: 1 << 28 }), show = f => git('show', 'HEAD:' + f).toString('utf8');
const files = git('ls-files').toString().split('\n').filter(Boolean);
// 비밀값이 섞였으면 만들지 않는다
const SECRET = /AIza[0-9A-Za-z_-]{30,}|\bsk-[A-Za-z0-9_-]{24,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|[A-Za-z0-9._%+-]+@(?:gmail|naver|daum|kakao|hanmail|outlook|icloud)\.[a-z]+/;
const join = list => list.map(f => `\n\n===== 파일: ${f} =====\n${show(f)}`).join('');
const html = show('www/index.html'), cut = (a, b) => { const i = html.indexOf(a), j = html.indexOf(b, i); if (i < 0 || j < 0) throw new Error('코드 자리를 못 찾았어요: ' + a); return html.slice(i, j); };
const text = {
  '1_게임_전체코드_index.html.txt': html,
  '2_강아지_움직임_코드.txt': '말랑 펫하우스에서 강아지 모델·동작·표정을 다루는 부분만 뽑은 것 (전체는 1번 파일)\n\n' + cut('const DOG_OF = {', 'const DOG_GLASS') + '\n\n/* ... */\n\n' + cut('// Blender 강아지(GLB): 한 덩어리 몸', '// 얼굴 그림 (캔버스)'),
  '3_강아지_모델_만드는_코드.txt': join(files.filter(f => /^tools\/ai3d\/[^/]+\.(py|js|md)$/.test(f))),
  '4_나머지_코드와_시험.txt': join(files.filter(f => /^(www\/(sw\.js|manifest\.webmanifest|privacy\.html)|package\.json|capacitor\.config\.[a-z]+|tests\/[^/]+\.js|tools\/[^/]+\.(js|py)|\.github\/workflows\/[^/]+)$/.test(f)))
};
const page = `<!doctype html><meta charset="utf-8"><script src="/vendor/three.min.js"></script><script src="/vendor/GLTFLoader.js"></script><script>
const T = THREE, N = 230, R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), kept = {}; R.setSize(N, N);
const load = b => kept[b] || (kept[b] = new Promise((a, c) => new T.GLTFLoader().load('/models/dogs/' + b + '.glb', a, undefined, c)).then(g => { const s = new T.Scene(), L = new T.DirectionalLight('#FFF8EC', .42); L.position.set(2, 4, 4); s.add(new T.HemisphereLight('#FFFFFF', '#E6D3C4', .5), L, g.scene);
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material, map = m.map, c = m.color.clone(); if (map) map.encoding = T.LinearEncoding; else c.convertLinearToSRGB(); if (/^MB_(eye|mouth)/.test(o.name)) o.visible = false;
    o.material = new T.MeshStandardMaterial({ map, color: map ? '#FFFFFF' : c, emissiveMap: map, emissive: map ? '#FFFFFF' : c, emissiveIntensity: map ? .28 : .3, roughness: .8, skinning: true, transparent: m.transparent, depthWrite: !m.transparent }); o.frustumCulled = false; });
  return { s, g, mx: new T.AnimationMixer(g.scene) }; }));
// cells: [품종, 동작, 0~1 시점, 보는 방향, 이름표]. 같은 크기로 견주도록 화면 넓이는 모두 같다
window.sheet = async (cells, cols) => { const H = N + 24, cv = document.createElement('canvas'); cv.width = cols * N; cv.height = Math.ceil(cells.length / cols) * H; const x = cv.getContext('2d'); x.fillStyle = '#F4EFE8'; x.fillRect(0, 0, cv.width, cv.height); x.font = '15px sans-serif'; x.fillStyle = '#333'; x.textAlign = 'center';
  for (let i = 0; i < cells.length; i++) { const [b, clip, k, view, name] = cells[i], { s, g, mx } = await load(b), a = g.animations.find(c => c.name === clip); mx.stopAllAction(); mx.clipAction(a).reset().play(); mx.setTime(a.duration * k); s.updateMatrixWorld(true);
    const cam = new T.OrthographicCamera(-1.15, 1.15, 1.15, -1.15, .1, 20); cam.position.set(...(view === 'side' ? [8, .75, 0] : [3.2, 1.9, 7.6])); cam.lookAt(0, .75, 0); cam.updateMatrixWorld(true); R.render(s, cam);
    const px = i % cols * N, py = (i / cols | 0) * H; x.drawImage(R.domElement, px, py); x.fillText(name, px + N / 2, py + N + 15); }
  return cv.toDataURL('image/jpeg', .9); };
</script>`;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const [n, t] of Object.entries(text)) { const hit = t.match(SECRET); if (hit) throw new Error(`${n}에 비밀값이나 메일 주소처럼 보이는 글자가 있어요. 묶음을 만들지 않았어요.`); }
  for (const [n, t] of Object.entries(text)) fs.writeFileSync(path.join(out, n), t);
  const sv = http.createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } try { r.end(git('show', 'HEAD:www' + path.posix.normalize(q.url.split('?')[0]))); } catch (e) { r.writeHead(404); r.end(); } });
  await new Promise(a => sv.listen(0, '127.0.0.1', a)); const L = await launch({ width: 400, height: 400 });
  try {
    await L.page.send('Page.navigate', { url: `http://127.0.0.1:${sv.address().port}/` }); for (let i = 0; i < 40 && !await L.page.eval('!!window.sheet').catch(() => 0); i++) await sleep(250);
    const own = [...fs.readFileSync(path.join(__dirname, '..', 'ai3d', 'cute_own.py'), 'utf8').matchAll(/^    '(\w+)': dict\(h=/gm)].map(m => m[1]).concat('bichon', 'poodle', 'pomeranian', 'corgi');
    const dogs = files.filter(f => /^www\/models\/dogs\/\w+\.glb$/.test(f)).map(f => path.basename(f, '.glb')), step = Array.from({ length: 8 }, (_, k) => k / 8);
    const sheets = { '5_강아지_전체_모습.jpg': [dogs.map(b => [b, 'idle', 0, 'front', b + (own.includes(b) ? ' (own base)' : '')]), 6], '6_강아지_걷기와_뛰기.jpg': [[['corgi', 'walk'], ['corgi', 'run'], ['chihuahua', 'walk'], ['samoyed', 'run']].flatMap(([b, c]) => step.map(k => [b, c, k, 'side', `${b} ${c} ${k * 100}%`])), 8] };
    for (const [n, [cells, cols]] of Object.entries(sheets)) fs.writeFileSync(path.join(out, n), Buffer.from((await L.page.eval(`sheet(${JSON.stringify(cells)},${cols})`, 90000)).split(',')[1], 'base64'));
  } finally { await L.close(); sv.close(); }
  for (const f of fs.readdirSync(out)) console.log(f, Math.round(fs.statSync(path.join(out, f)).size / 1024) + 'KB');
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
