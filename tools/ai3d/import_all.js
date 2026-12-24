// AI로 만든 캐릭터를 한 번에 게임에 넣는다: node tools/ai3d/import_all.js
// tools/ai3d/inbox/ 안의 파일을 이름으로 알아본다
//   dog_<품종>.glb            → 강아지 (fit_dog.py) → www/models/dogs/<품종>.glb
//   kid_<주인공>.glb/.fbx     → 주인공, 뼈대·동작이 이미 든 파일 하나 (fit_hero.py)
//   kid_<주인공>/ 폴더        → 주인공, Mixamo에서 받은 동작 FBX 여러 개 (idle.fbx, walk.fbx …)
// 품종: bichon poodle pomeranian golden corgi / 주인공: female-b female-c male-a male-e
// 돌려 세워야 하면 파일 이름 끝에 _turn90, _turn180, _turn270 (예: dog_corgi_turn180.glb)
// Blender 위치는 BLENDER 환경 변수로 바꿀 수 있다
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
const ROOT = path.join(__dirname, '..', '..'), INBOX = path.join(__dirname, 'inbox');
const BLENDER = process.env.BLENDER || 'C:/Users/gqeq3/Tools/blender-4.5.10-windows-x64/blender.exe';
const BREEDS = ['bichon', 'poodle', 'pomeranian', 'golden', 'corgi', 'maltese', 'shiba', 'chihuahua', 'dachshund', 'samoyed', 'yorkie', 'collie', 'pug', 'shihtzu', 'schnauzer', 'cocker', 'basset', 'jackrussell', 'sheepdog'], HEROES = ['female-b', 'female-c', 'male-a', 'male-e'];
if (!fs.existsSync(INBOX)) { fs.mkdirSync(INBOX, { recursive: true }); console.log('inbox 폴더를 만들었어요. 받은 파일을 여기에 넣어 주세요:', INBOX); process.exit(0); }
const REAL = ['corgi', 'shiba', 'golden', 'jackrussell', 'collie', 'dachshund', 'bichon', 'maltese', 'poodle', 'pomeranian', 'chihuahua', 'yorkie', 'samoyed', 'pug', 'schnauzer', 'shihtzu', 'cocker', 'basset', 'sheepdog', 'pugRex', 'frenchTri', 'beagleStego', 'schnauzerAnky'];   // 실제 개 비율 모델(fit_real.py)로 바꾼 품종: 인형풍 모델로 덮어쓰지 않는다
const jobs = [];
for (const f of fs.readdirSync(INBOX)) {
  const m = f.match(/^(dog|kid)_([a-z-]+?)(?:_turn(\d+))?(\.glb|\.gltf|\.fbx)?$/i); if (!m) { console.log('건너뜀(이름 규칙과 다름):', f); continue; }
  const [, kind, id, turn, ext] = m, full = path.join(INBOX, f), dir = fs.statSync(full).isDirectory();
  if (kind === 'dog' && REAL.includes(id)) { console.log('건너뜀(실사 모델 사용 중):', f); continue; }
  if (kind === 'dog' && BREEDS.includes(id) && ext && !dir) jobs.push({ name: f, args: ['tools/ai3d/fit_dog.py', '--', full, id].concat(turn ? ['--turn', turn] : []) });
  else if (kind === 'kid' && HEROES.includes(id) && (dir || ext)) jobs.push({ name: f, args: ['tools/ai3d/fit_hero.py', '--', id, full].concat(turn ? ['--turn', turn] : []) });
  else console.log('건너뜀(품종·주인공 이름을 모름):', f);
}
if (!jobs.length) { console.log('넣을 파일이 없어요:', INBOX); process.exit(0); }
let bad = 0;
for (const j of jobs) {
  process.stdout.write('▶ ' + j.name + ' … ');
  const r = spawnSync(BLENDER, ['-b', '-P', ...j.args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || ''), ok = /\nOK\s*$/m.test(out);
  if (!ok) bad++;
  console.log(ok ? '완료 ' + ((out.match(/^GLB .*$/m) || [''])[0]) : '실패\n' + out.split('\n').filter(l => /Error|Traceback|SystemExit|line \d+/.test(l)).slice(-8).join('\n'));
}
console.log(bad ? `\n${bad}개 실패` : '\n모두 완료. 미리보기: tools/ai3d/preview/  → 게임 캐시 버전(www/sw.js VERSION)을 올리고 시험해 주세요');
process.exit(bad ? 1 : 0);
