// 귀여운 강아지 모델(www/models/dogs)을 찍어 시작 화면 사진(www/assets/characters/dog_N.png)을 만든다. Blender 없이 크롬만 쓴다.
// 실행: node tools/ai3d/shoot_cute.js bichon 5   → 그다음 node tools/make_char_list.js   (번호는 www/index.html의 DOG_IMG 순서)
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { launch, sleep } = require('../ai_manager/cdp.js');
const www = path.join(__dirname, '..', '..', 'www'), [breed, num] = process.argv.slice(2);
const page = `<!doctype html><script src="/vendor/three.min.js"></script><script src="/vendor/GLTFLoader.js"></script><script>
const T = THREE; window.shoot = async (clip, t, on) => {
  const g = await new Promise((a, b) => new T.GLTFLoader().load('/models/dogs/${breed}.glb', a, undefined, b)), R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new T.Scene(); R.setSize(384, 384);
  s.add(new T.HemisphereLight('#FFFFFF', '#E6D3C4', .5)); const L = new T.DirectionalLight('#FFF8EC', .42); L.position.set(2, 4, 4); s.add(L, g.scene);
  g.scene.traverse(o => { if (!o.isMesh) return; const m = o.material, map = m.map, c = m.color.clone(); if (map) map.encoding = T.LinearEncoding; else c.convertLinearToSRGB(); if (/^MB_(eye|mouth)/.test(o.name)) o.visible = on.includes(o.name);
    o.material = new T.MeshStandardMaterial({ map, color: map ? '#FFFFFF' : c, emissiveMap: map, emissive: map ? '#FFFFFF' : c, emissiveIntensity: map ? .28 : .3, roughness: .8, skinning: true, transparent: m.transparent, depthWrite: !m.transparent, polygonOffset: m.transparent, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); o.frustumCulled = false; });
  const mx = new T.AnimationMixer(g.scene); mx.clipAction(g.animations.find(a => a.name === clip)).play(); mx.update(t); s.updateMatrixWorld(true);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20), d = new T.Vector3(.42, .16, 1).normalize(); cam.position.copy(d).multiplyScalar(8); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); const b = new T.Box3(), v = new T.Vector3();
  g.scene.traverse(o => { if (!o.isSkinnedMesh || !o.visible) return; for (let i = 0; i < o.geometry.attributes.position.count; i += 3) { v.fromBufferAttribute(o.geometry.attributes.position, i); o.boneTransform(i, v); b.expandByPoint(v.applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse)); } });
  const h = Math.max(b.max.x - b.min.x, b.max.y - b.min.y) * .53, x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2; Object.assign(cam, { left: x - h, right: x + h, top: y + h, bottom: y - h }); cam.updateProjectionMatrix(); R.render(s, cam); return R.domElement.toDataURL('image/png'); };
</script>`;
(async () => {
  const sv = http.createServer((q, r) => { if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(page); } fs.readFile(path.join(www, path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200); r.end(d || ''); }); }).listen(0, '127.0.0.1'); await sleep(100);
  const L = await launch({ width: 400, height: 400 }); await L.page.send('Page.navigate', { url: `http://127.0.0.1:${sv.address().port}/` }); for (let i = 0; i < 40 && !await L.page.eval('!!window.shoot').catch(() => 0); i++) await sleep(200);
  for (const [st, clip, t, on] of [['', 'idle', 0, []], ['_happy', 'wave', .17, ['MB_eyeHappy', 'MB_mouthOpen']], ['_sleep', 'sleep', 0, ['MB_eyeSleep']]]) { const u = await L.page.eval(`shoot('${clip}',${t},${JSON.stringify(on)})`, 40000), f = path.join(www, 'assets', 'characters', `dog_${num}${st}.png`); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); console.log(path.basename(f), fs.statSync(f).size); }
  await L.close(); sv.close(); process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
