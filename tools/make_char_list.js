// 사진 캐릭터 목록 만들기: www/assets/characters/ 안의 PNG 이름을 list.json에 적는다.
// 게임은 이 목록에 있는 사진만 불러온다 (없는 파일을 찾느라 '파일 없음' 요청이 생기지 않게).
// 실행: node tools/make_char_list.js   (사진을 넣거나 뺀 뒤 한 번)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '..', 'www', 'assets', 'characters');
fs.mkdirSync(dir, { recursive: true });
const files = fs.readdirSync(dir).filter(f => /^(dog_\d+(_(idle|happy|eat|sleep|sad))?|kid_(idle|happy|talk))\.png$/.test(f)).sort();
fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify({ files }, null, 2) + '\n');
console.log(`사진 ${files.length}개를 목록에 적었어요: ${files.join(', ') || '(없음)'}`);
const odd = fs.readdirSync(dir).filter(f => f.endsWith('.png') && !files.includes(f));
if (odd.length) console.log('⚠️  이름 규칙에 맞지 않아 빠진 파일: ' + odd.join(', ') + ' (dog_1.png, dog_1_happy.png, kid_idle.png 같은 이름이어야 해요)');
