"""Build a "copy the whole code" page: every project text file embedded, each with a copy button.

The first entry is a single-file version of the game (3D library and fonts from public CDNs),
so copying just that one file and opening it in a browser runs the game.
Run:  python tools/make_code_page.py <output.html>
"""
import base64, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
game = (ROOT / "www" / "index.html").read_text(encoding="utf-8")
# 한 파일 실행용은 CDN의 3D 라이브러리·글꼴을 쓰므로 앱용 보안 설정(CSP)을 뺀다
game_nocsp = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\s*', "", game)
single = game_nocsp.replace('<script src="vendor/three.min.js"></script>',
                      '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>')
single = re.sub(r'@font-face\{font-family:"(Jua|Gowun Dodum)";src:url\("fonts/[^)]*\) format\("woff2"\);font-display:swap\}\n', "", single)
single = single.replace('<link rel="preload" href="fonts/Jua-Regular.woff2" as="font" type="font/woff2" crossorigin>\n',
                        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&family=Gowun+Dodum&display=swap">\n')

FILES = [
    ("index.html", "게임 전체 (한 파일 실행용)", "이 파일 하나만 저장해서 크롬·엣지로 열면 바로 실행돼요. 3D 라이브러리와 글꼴은 인터넷에서 불러와요.", single, True),
    ("www/index.html", "앱용 게임 파일", "설치형 앱(PWA·안드로이드)에 들어가는 원본이에요. vendor/three.min.js와 fonts 폴더가 옆에 있어야 해요.", game, False),
    ("www/sw.js", "오프라인 캐시", "인터넷 없이도 앱이 켜지게 해 줘요.", None, False),
    ("www/manifest.webmanifest", "앱 설치 정보", "앱 이름·아이콘·전체 화면 설정이에요.", None, False),
    ("www/privacy.html", "개인정보처리방침", "스토어 등록에 필요한 페이지예요.", None, False),
    ("tests/security.test.js", "보안 테스트", "저장 검증과 채팅 제거를 확인해요. 실행: node --test tests/security.test.js", None, False),
    ("tests/ui.test.js", "캐릭터·화면 검사", "대표 캐릭터 연결, 색상 대비, 글씨 크기를 확인해요.", None, False),
    ("tests/content.test.js", "영어 내용 검사", "번역 누락, 중복, 정답 오류를 기계로 검사해요. 사람 검수를 대신하지는 못해요.", None, False),
    (".github/workflows/ios.yml", "iOS 빌드 확인", "맥 없이 시뮬레이터용 컴파일을 확인해요.", None, False),
    ("docs/STORY_DESIGN.md", "이야기 모험 설계", "교육 방식 조사와 구성을 적었어요.", None, False),
    ("docs/MOBILE.md", "4단계: 모바일 앱", "빌드 구조와 기기 점검표예요.", None, False),
    ("docs/CONTENT_REVIEW.md", "3단계: 영어 내용 검수", "교사·원어민 검수 방법이에요.", None, False),
    ("docs/USER_TEST_PLAN.md", "5단계: 사용자 시험", "보호자 동의서, 지표, 설문이에요.", None, False),
    ("docs/STORE_SUBMISSION.md", "6단계: 스토어·수익화", "제출 자료와 결제 설계예요.", None, False),
    ("tools/export_content.py", "검수용 CSV 만들기", "", None, False),
    ("tools/set_contact_email.py", "문의 이메일 설정", "실제 주소를 정하면 개인정보처리방침에 넣어요.", None, False),
    ("README.md", "설치·출시 안내서", "PWA 설치, 구글 플레이, 앱스토어 출시 방법이에요.", None, False),
    ("capacitor.config.json", "네이티브 앱 설정", "앱 ID와 이름이에요.", None, False),
    ("package.json", "Capacitor 패키지 목록", "", None, False),
    (".github/workflows/android.yml", "안드로이드 자동 빌드", "GitHub에서 APK/AAB를 만들어요.", None, False),
    (".github/workflows/pages.yml", "웹앱 자동 배포", "GitHub Pages에 올려요.", None, False),
    ("tools/make_artifact.py", "공유 페이지 만들기 도구", "", None, False),
    ("tools/make_icons.py", "아이콘 만들기 도구", "", None, False),
    ("tools/make_fonts.py", "글꼴 줄이기 도구", "", None, False),
    ("tools/check_release.js", "배포 전 점검", "필수 파일·문법·3D 모델·설정을 확인해요. CI가 빌드 전에 실행해요.", None, False),
    ("tools/smoke_test.js", "브라우저 첫 화면 시험", "크롬을 화면 없이 켜서 휴대폰·PC 크기에서 첫 화면이 뜨는지 봐요.", None, False),
    ("docs/REVIEW_GUIDE.md", "코드 검토 안내서", "검토하시는 분이 구조·시험·한계를 빨리 파악하도록 정리했어요.", None, False),
    ("docs/ASSETS.md", "3D 에셋 안내", "말랑 베어·광장 GLB의 내용, 라이선스, 다시 만드는 법이에요.", None, False),
    ("tools/assetmaker/malang_assets.js", "3D 에셋 설계 코드", "말랑 베어와 광장을 만드는 코드예요. GLB 파일 자체는 그림 파일이라 여기 넣지 않았어요.", None, False),
    ("tools/assetmaker/index.html", "3D 에셋 제작기", "브라우저에서 GLB·PNG를 다시 만들어요.", None, False),
    ("tools/assetmaker/save_server.py", "제작기 저장 서버", "", None, False),
    ("tools/store_shots.js", "스토어 스크린샷 만들기", "크롬을 화면 없이 켜서 1080x1920 게임 화면을 장면별로 찍어요. 실행: node tools/store_shots.js", None, False),
    ("tools/make_upload_key.cmd", "플레이 업로드 키 도우미", "더블클릭하면 서명 키를 만들고 GitHub 비밀값 4개로 등록해요. 비밀번호는 직접 입력해요.", None, False),
    ("docs/PLAY_출시_체크리스트.md", "구글 플레이 출시 체크리스트", "준비된 것과 사용자가 할 일을 순서대로 정리했어요.", None, False),
    ("docs/HUMAN_OVERHAUL_1단계_분석.md", "사람 캐릭터 개편 1단계 분석", "현재 구조 분석, 문제(P0·P1·P2), 상용 게임 비교 평가표예요.", None, False),
    ("docs/종합개선_1단계_진단.md", "종합 개선 1단계 진단", "보안·캐릭터·재미 진단과 P0·P1·P2 문제 목록이에요.", None, False),
    ("docs/HUMAN_2단계_설계_에셋검증.md", "사람 주인공 설계·에셋 검증", "Kenney Mini Characters(CC0) 검증, 주인공+펫 동반 설계와 1차 구현 기록이에요.", None, False),
    ("server/README.md", "온라인 방 서버 안내", "비공개 방 서버가 하는 일, 실행 방법, 켜기 전에 준비할 것이에요. 게임에서는 기본 꺼짐.", None, False),
    ("server/index.js", "온라인 방 서버 (WSS)", "", None, False),
    ("server/src/hub.js", "방 서버 판단 (초대·차단·신고·제한)", "", None, False),
    ("server/src/snapshot.js", "방 서버 나라 요약 검사 (재귀 허용 목록)", "", None, False),
    ("server/src/stores.js", "방 서버 신고·차단 저장소 (30일 삭제·재시작 유지)", "", None, False),
    ("server/test/security.test.js", "방 서버 보안 시험", "", None, False),
    ("docs/점검_보안_진단_2026-12-05.md", "전체 점검·보안 진단 (12-05)", "명령 실행 결과와 문제/영향/수정/확인 표예요.", None, False),
    ("server/src/protocol.js", "방 서버 규칙 (정해진 문장)", "", None, False),
    ("server/package.json", "방 서버 패키지 목록", "", None, False),
    ("server/test/hub.test.js", "방 서버 단위 시험", "", None, False),
    ("server/test/integration.test.js", "방 서버 통합 시험", "", None, False),
    ("docs/기능_구현현황.md", "기능 구현 현황", "코드에 이미 있는 기능과 문서에만 있는 기능을 나눈 대조표예요.", None, False),
    ("docs/글로벌_1단계_감사.md", "글로벌 품질 PHASE 1 감사", "그래픽·캐릭터·게임성·영어·보안 감사 보고서와 문제 목록이에요.", None, False),
    ("docs/게임_세부_정리.md", "게임 세부 정리", "펫·마을·영어·놀이·기술 구조·남은 일을 한 문서로 정리했어요. 위 '게임 세부 정리' 칸과 같은 내용이에요.", None, False),
    ("docs/AI_매니저.md", "AI 매니저 안내", "게임을 실제로 켜서 눌러 보고 보고서를 남기는 점검 도구 설명이에요. 실행: npm run manager", None, False),
    ("tools/ai_manager/inspect.js", "AI 매니저 점검 코드", "", None, False),
    ("tools/ai_manager/cdp.js", "AI 매니저 크롬 연결 코드", "", None, False),
    ("tools/ai3d/fit_dog.py", "AI 3D 강아지 맞추기 도구", "", None, False),
    ("tools/ai3d/fit_real.py", "실사 강아지 맞추기 도구", "", None, False),
    ("tools/ai3d/real_coat.py", "실사 강아지 털색 도구", "", None, False),
    ("tools/ai3d/shoot_real.py", "실사 강아지 사진 찍기 도구", "", None, False),
    ("tools/ai3d/fit_hero.py", "AI 3D 주인공 맞추기 도구", "", None, False),
    ("tools/ai3d/import_all.js", "3D 모델 한꺼번에 가져오기", "", None, False),
    ("tools/blender_dogs/make_dogs.py", "Blender 강아지 만들기", "", None, False),
    ("tools/mixamo_heroes/make_heroes.py", "Blender 주인공 만들기", "", None, False),
    ("tools/assetmaker/malang_pets.js", "예전 펫 3D 설계 코드", "", None, False),
    ("tools/assetmaker/pets.html", "예전 펫 3D 제작기", "", None, False),
    ("tools/make_char_list.js", "사진 캐릭터 목록 만들기", "", None, False),
    ("tools/make_copy_page.js", "복사 페이지 도구", "", None, False),
    ("www/assets/characters/list.json", "사진 캐릭터 목록", "", None, False),
    ("www/models/heroes/list.json", "주인공 모델 목록", "", None, False),
    ("www/models/people/LICENSE-Kenney-CC0.txt", "주인공 모델 라이선스", "Kenney Mini Characters CC0 라이선스 원문이에요.", None, False),
]
items = []
for path, title, desc, text, main in FILES:
    if text is None:
        text = (ROOT / path).read_text(encoding="utf-8")
    items.append({"path": path, "title": title, "desc": desc, "main": main, "lines": text.count("\n") + 1,
                  "kb": round(len(text.encode("utf-8")) / 1024), "b64": base64.b64encode(text.encode("utf-8")).decode("ascii")})

guide = (ROOT / "docs" / "게임_세부_정리.md").read_text(encoding="utf-8")
NL = chr(10)
parts = guide.split(NL + "## ")
GUIDE = [{"t": x.split(NL, 1)[0].strip(), "b": ("## " + x).strip()} for x in parts[1:]]

PAGE = """<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>말랑 영어 펫하우스 코드</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&family=Gowun+Dodum&display=swap">
<style>
/* Layout: 한 줄 머리말 + 큰 '게임 전체 복사' 카드 + 나머지 파일 목록(펼치면 코드) */
:root{
  --bg:#EAF7F1; --card:#FFFFFF; --ink:#4A3B44; --muted:#7D6A74; --line:#D9E9E1; --accent:#FF8FA3; --accent-ink:#FFFFFF; --mint:#7ED9C3; --code-bg:#F6FBF8;
  --display:"Jua","Gowun Dodum","Apple SD Gothic Neo","Malgun Gothic",sans-serif;
  --body:"Gowun Dodum","Apple SD Gothic Neo","Malgun Gothic",sans-serif;
  --mono:ui-monospace,"Cascadia Code","D2Coding",Consolas,monospace;
}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--bg:#1F2A27;--card:#28362F;--ink:#EAF2EE;--muted:#A9BDB4;--line:#3A4B44;--accent:#FF8FA3;--accent-ink:#2A1A20;--mint:#7ED9C3;--code-bg:#1B2421;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#1F2A27;--card:#28362F;--ink:#EAF2EE;--muted:#A9BDB4;--line:#3A4B44;--accent:#FF8FA3;--accent-ink:#2A1A20;--mint:#7ED9C3;--code-bg:#1B2421;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:15px;line-height:1.55}
.wrap{max-width:760px;margin:0 auto;padding-block:28px 48px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:flex;flex-direction:column;gap:16px}
h1{font-family:var(--display);font-weight:400;font-size:32px;line-height:1.2;margin:0;text-wrap:balance}
.lead{margin:0;color:var(--muted);max-width:60ch}
.links{display:flex;flex-wrap:wrap;gap:8px}
.links a{color:var(--ink);text-decoration:none;font-family:var(--display);font-size:15px;padding:6px 14px;border-radius:99px;background:var(--card);box-shadow:0 0 0 2px var(--line) inset}
.links a:hover,.links a:focus-visible{box-shadow:0 0 0 2px var(--ink) inset;outline:none}
.file{background:var(--card);border-radius:20px;box-shadow:0 0 0 2px var(--line) inset;padding:14px 16px;display:flex;flex-direction:column;gap:8px;min-width:0}
.file.main{box-shadow:0 0 0 3px var(--ink) inset;padding:18px}
.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.name{flex:1;min-width:0}
.name b{font-family:var(--display);font-weight:400;font-size:18px;display:block}
.main .name b{font-size:22px}
.name code{font-family:var(--mono);font-size:12.5px;color:var(--muted);word-break:break-all}
.meta{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.desc{margin:0;font-size:14px;color:var(--muted)}
button{font:inherit;cursor:pointer;color:inherit}
.copy{border:0;border-radius:14px;padding:9px 16px;font-family:var(--display);font-size:16px;background:var(--accent);color:var(--accent-ink);box-shadow:0 3px 0 rgba(0,0,0,.18)}
.main .copy{font-size:19px;padding:12px 22px}
.copy:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(0,0,0,.18)}
.copy.done{background:var(--mint);color:#1F3A32}
.show{border:0;background:none;font-family:var(--display);font-size:14px;color:var(--muted);padding:6px 4px}
.show:hover{color:var(--ink)}
button:focus-visible{outline:3px solid var(--mint);outline-offset:2px}
textarea{width:100%;height:320px;resize:vertical;font-family:var(--mono);font-size:12px;line-height:1.5;color:var(--ink);background:var(--code-bg);border:0;border-radius:12px;box-shadow:0 0 0 1.5px var(--line) inset;padding:12px;white-space:pre;overflow:auto;box-sizing:border-box}
.guide{background:var(--card);border-radius:20px;box-shadow:0 0 0 3px var(--accent) inset;padding:18px;display:flex;flex-direction:column;gap:10px}
.guide h2{font-family:var(--display);font-weight:400;font-size:24px;margin:0}
.gsec{border-top:2px dashed var(--line);padding-top:10px;display:flex;flex-direction:column;gap:6px}
.gsec .row b{font-family:var(--display);font-weight:400;font-size:17px;flex:1;min-width:0}
.gsec .copy{font-size:14px;padding:7px 12px}
.gsec pre{margin:0;white-space:pre-wrap;word-break:break-word;font-family:var(--body);font-size:14px;line-height:1.6;background:var(--code-bg);border-radius:12px;padding:10px 12px;box-shadow:0 0 0 1.5px var(--line) inset}
.hint{margin:0;font-size:13px;color:var(--muted)}
.toast{position:fixed;left:50%;bottom:max(20px,env(safe-area-inset-bottom,0px));transform:translate(-50%,120px);background:var(--ink);color:var(--bg);font-family:var(--display);padding:10px 18px;border-radius:99px;transition:transform .3s;z-index:9}
.toast.on{transform:translate(-50%,0)}
@media (prefers-reduced-motion:reduce){.toast{transition:none}}
</style>

<main class="wrap">
  <h1>말랑 영어 펫하우스 전체 코드</h1>
  <p class="lead">버튼을 누르면 파일 내용이 통째로 복사돼요. 메모장에 붙여 넣고 파일 이름 그대로 저장하면 돼요. 게임만 실행해 보려면 맨 위 <b>index.html</b> 하나면 충분해요.</p>
  <div class="links">
    <a href="https://github.com/gqeq33-glitch/malang-pet-house" target="_blank" rel="noopener">GitHub 저장소</a>
    <a href="https://github.com/gqeq33-glitch/malang-pet-house/archive/refs/heads/main.zip" target="_blank" rel="noopener">전체 폴더 zip 받기</a>
    <a href="https://gqeq33-glitch.github.io/malang-pet-house/" target="_blank" rel="noopener">웹앱 바로가기</a>
  </div>
  <div id="allBox" style="margin-bottom:12px"><button class="copy" id="copyAll" style="width:100%;padding:14px;font-size:17px">📋 전체 코드 한 번에 복사 + 파일 저장</button><p class="hint" style="margin-top:6px">모든 파일을 파일 이름 표시와 함께 이어서 복사하고, 같은 내용을 <b>.txt 파일</b>로 받기 폴더에 저장해요. 다른 AI에 그 파일을 첨부하면 돼요. 게임만 실행하려면 아래 index.html 하나만 복사하면 돼요.</p></div>
  <section class="guide" id="guide"><h2>📖 게임 세부 정리</h2><p class="desc">게임 내용을 주제별로 나눠 정리했어요. 칸마다 따로 복사하거나, 아래 버튼으로 정리 전체를 한 번에 복사할 수 있어요.</p><button class="copy" id="copyGuide" style="width:100%;padding:12px;font-size:17px">📋 게임 세부 정리 전체 복사</button><div id="gsecs" style="display:flex;flex-direction:column;gap:10px"></div></section>
  <h2 style="font-family:var(--display);font-weight:400;font-size:24px;margin:8px 0 0">🗂️ 파일별 코드</h2>
  <div id="files"></div>
  <p class="hint">아이콘·글꼴·3D 라이브러리 같은 그림과 바이너리 파일은 복사할 수 없어서 목록에 없어요. 전부 필요하면 위의 zip 받기를 눌러 주세요.</p>
</main>
<div class="toast" id="toast" role="status"></div>
<script id="data" type="application/json">__DATA__</script>
<script id="guideData" type="application/json">__GUIDE__</script>
<script>
(() => {
  const files = JSON.parse(document.getElementById('data').textContent);
  const dec = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
  const toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2200); };
  const box = document.getElementById('files');
  box.style.display = 'flex'; box.style.flexDirection = 'column'; box.style.gap = '12px';
  // 복사할 때 같은 내용을 파일로도 저장한다 → 다른 AI에 파일로 첨부하기 쉽게 (텍스트 파일, 받기 폴더에 저장)
  const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}`; };
  const saveFile = (text, name) => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); } catch (e) {} };
  const allText = () => files.map(f => `===== 파일: ${f.path} =====` + String.fromCharCode(10) + dec(f.b64)).join(String.fromCharCode(10, 10));
  document.getElementById('copyAll').addEventListener('click', e => {
    const b = e.currentTarget, text = allText();
    saveFile(text, `말랑펫하우스_전체코드_${stamp()}.txt`);
    const fallback = () => { let a = document.getElementById('allArea'); if (!a) { a = document.createElement('textarea'); a.id = 'allArea'; a.readOnly = true; a.setAttribute('aria-label', '전체 코드'); document.getElementById('allBox').appendChild(a); } a.value = text; a.focus(); a.select(); toast('자동 복사가 막혀 있어요. 선택된 코드를 Ctrl+C로 복사해 주세요'); };
    try { navigator.clipboard.writeText(text).then(() => { b.textContent = '✓ 전체 복사됨'; toast(`파일 ${files.length}개를 복사했어요`); setTimeout(() => { b.textContent = '📋 전체 코드 한 번에 복사 + 파일 저장'; }, 2200); }, fallback); } catch (err) { fallback(); }
  });
  const copyText = (text, b, label, msg) => {
    const ok = () => { b.textContent = '✓ 복사됨'; b.classList.add('done'); toast(msg); setTimeout(() => { b.textContent = label; b.classList.remove('done'); }, 2200); };
    const fallback = () => { const a = document.createElement('textarea'); a.value = text; a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select(); let done = false; try { done = document.execCommand('copy'); } catch (err) {} a.remove(); done ? ok() : toast('자동 복사가 막혀 있어요. 글을 길게 눌러 직접 복사해 주세요'); };
    try { navigator.clipboard.writeText(text).then(ok, fallback); } catch (err) { fallback(); }
  };
  const guide = JSON.parse(document.getElementById('guideData').textContent);
  const gbox = document.getElementById('gsecs');
  guide.forEach((g, i) => {
    const el = document.createElement('div'); el.className = 'gsec';
    const row = document.createElement('div'); row.className = 'row';
    const t = document.createElement('b'); t.textContent = g.t;
    const btn = document.createElement('button'); btn.className = 'copy'; btn.id = 'gcopy-' + i; btn.textContent = '📋 이 칸 복사';
    const sh = document.createElement('button'); sh.className = 'show'; sh.textContent = '펼치기 ▾'; sh.setAttribute('aria-expanded', 'false');
    row.append(t, sh, btn);
    const pre = document.createElement('pre'); pre.textContent = g.b; pre.hidden = true;
    sh.addEventListener('click', () => { pre.hidden = !pre.hidden; sh.textContent = pre.hidden ? '펼치기 ▾' : '접기 ▴'; sh.setAttribute('aria-expanded', String(!pre.hidden)); });
    btn.addEventListener('click', () => copyText(g.b, btn, '📋 이 칸 복사', `'${g.t}' 복사했어요`));
    el.append(row, pre); gbox.appendChild(el);
  });
  document.getElementById('copyGuide').addEventListener('click', e => saveFile(guide.map(g => g.b).join(String.fromCharCode(10, 10)), `말랑펫하우스_게임세부정리_${stamp()}.md`) || copyText(guide.map(g => g.b).join(String.fromCharCode(10, 10)), e.currentTarget, '📋 게임 세부 정리 전체 복사', '게임 세부 정리 전체를 복사했어요'));
  files.forEach((f, i) => {
    const el = document.createElement('section');
    el.className = 'file' + (f.main ? ' main' : '');
    el.innerHTML = `<div class="row"><div class="name"><b>${f.title}</b><code>${f.path}</code></div><span class="meta">${f.lines.toLocaleString()}줄 · ${f.kb}KB</span><button class="copy" id="copy-${i}">📋 복사</button></div>${f.desc ? `<p class="desc">${f.desc}</p>` : ''}<button class="show" id="show-${i}" aria-expanded="false">코드 펼쳐 보기 ▾</button>`;
    box.appendChild(el);
    let text = null, area = null;
    const get = () => text ?? (text = dec(f.b64));
    const open = () => {
      if (area) return area;
      area = document.createElement('textarea'); area.id = 'code-' + i; area.readOnly = true; area.spellcheck = false; area.value = get();
      area.setAttribute('aria-label', f.path + ' 코드'); el.appendChild(area);
      const s = el.querySelector('.show'); s.textContent = '코드 접기 ▴'; s.setAttribute('aria-expanded', 'true');
      return area;
    };
    el.querySelector('.show').addEventListener('click', e => {
      if (area) { area.remove(); area = null; e.target.textContent = '코드 펼쳐 보기 ▾'; e.target.setAttribute('aria-expanded', 'false'); }
      else open();
    });
    el.querySelector('.copy').addEventListener('click', e => {
      const b = e.currentTarget;
      saveFile(get(), f.path.split('/').pop() + (f.path.endsWith('.txt') ? '' : '.txt'));
      const ok = () => { b.textContent = '✓ 복사됨'; b.classList.add('done'); toast(`${f.path} 복사했어요`); setTimeout(() => { b.textContent = '📋 복사'; b.classList.remove('done'); }, 2500); };
      const fallback = () => { const a = open(); a.focus(); a.select(); toast('자동 복사가 막혀 있어요. 선택된 코드를 Ctrl+C로 복사해 주세요'); };
      try { navigator.clipboard.writeText(get()).then(ok, fallback); } catch (err) { fallback(); }
    });
  });
})();
</script>
"""
out = Path(sys.argv[1])
out.parent.mkdir(parents=True, exist_ok=True)
safe = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<" + chr(92) + "/")
out.write_text(PAGE.replace("__GUIDE__", safe(GUIDE)).replace("__DATA__", safe(items)), encoding="utf-8", newline=NL)
print(out, round(out.stat().st_size / 1024), "KB", len(items), "files")
