// 게임 전체 코드를 크롬에서 한 번에 복사하는 페이지를 만든다. 실행: node tools/make_copy_page.js
// 만든 파일: code_copy.html (커밋하지 않음). 외부 라이브러리(www/vendor)와 그림·소리 파일은 빼고 직접 쓴 코드만 담는다.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), www = path.join(root, 'www');
const files = ['index.html', 'sw.js', 'manifest.webmanifest', 'privacy.html'].filter(f => fs.existsSync(path.join(www, f)));
const all = files.map(f => `===== www/${f} =====\n${fs.readFileSync(path.join(www, f), 'utf8').replace(/\r\n/g, '\n')}`).join('\n\n');
const sha = (() => { try { return require('node:child_process').execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim(); } catch (e) { return ''; } })();
const kb = Math.round(Buffer.byteLength(all) / 1024);
const data = JSON.stringify(all).split('<').join(String.fromCharCode(92) + 'u003c');   // 코드 안의 </script>가 페이지 스크립트를 끊지 않게 (< 를 유니코드 이스케이프로)
const page = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>말랑 펫하우스 전체 코드 복사</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#FFF8EC;color:#35435A}header{position:sticky;top:0;background:#FFF8EC;padding:16px 20px;border-bottom:2px solid #35435A;display:flex;gap:14px;align-items:center;flex-wrap:wrap}
h1{font-size:20px;margin:0}button{font-size:18px;font-weight:700;padding:12px 22px;border-radius:14px;border:2px solid #35435A;background:#FF9478;color:#35435A;cursor:pointer}button.ok{background:#9BD77E}
.info{font-size:14px}textarea{width:100%;box-sizing:border-box;height:calc(100vh - 90px);border:0;padding:16px 20px;font:12px/1.4 Consolas,monospace;background:#fff;white-space:pre}</style></head><body>
<header><h1>🐾 말랑 펫하우스 전체 코드</h1><button id="copy">📋 전체 코드 복사 + 파일 저장</button>
<span class="info">파일 ${files.length}개 (${files.join(', ')}) · 약 ${kb}KB${sha ? ` · 커밋 ${sha}` : ''} · ${new Date().toLocaleString('ko-KR')} 기준</span></header>
<textarea id="code" readonly spellcheck="false"></textarea>
<script>
const ALL = ${data};
const ta = document.getElementById('code'), btn = document.getElementById('copy');
ta.value = ALL;
// 복사할 때 같은 내용을 .txt 파일로도 저장한다 → 다른 AI에 파일로 첨부하기 쉽게
const saveFile = (text, name) => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); } catch (e) {} };
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '_' + z(d.getHours()) + z(d.getMinutes()); };
btn.onclick = async () => {
  saveFile(ALL, '말랑펫하우스_전체코드_' + stamp() + '.txt');
  try { await navigator.clipboard.writeText(ALL); }
  catch (e) { ta.focus(); ta.select(); document.execCommand('copy'); }
  btn.textContent = '✅ 복사하고 파일로 저장했어요! (' + ALL.length.toLocaleString() + '자)'; btn.classList.add('ok');
  setTimeout(() => { btn.textContent = '📋 전체 코드 복사 + 파일 저장'; btn.classList.remove('ok'); }, 3000);
};
</script></body></html>`;
fs.writeFileSync(path.join(root, 'code_copy.html'), page);
console.log('만들었어요: code_copy.html', files.length + '개 파일', kb + 'KB');
