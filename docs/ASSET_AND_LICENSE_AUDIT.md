# 에셋·라이선스 감사 (PHASE 0, 읽기 전용)

작성일: 2026-12-10 · 아무것도 내려받거나 바꾸지 않았습니다.

## 1. 지금 들어 있는 에셋

| 파일 | 크기 | 출처·라이선스 | 게임에서 쓰는지 | 근거 |
|---|---|---|---|---|
| `www/vendor/three.min.js` (r128) | 약 590KB | three.js, MIT (`THREE-LICENSE.txt` 동봉) | 씀(필수) | `sw.js` CORE |
| `www/vendor/GLTFLoader.js` | 약 95KB | three.js r128, MIT | 씀(곰·광장) | `index.html` 697줄 |
| `www/models/malang_bear.glb` | 약 504KB | 이 프로젝트에서 직접 만듦(`tools/assetmaker/`) | 씀(곰 펫, 새 그래픽 켰을 때) | `glbBearInto` 1974줄 |
| `www/models/malang_plaza.glb` | 약 368KB | 직접 만듦 | 씀(광장) | `docs/ASSETS.md` |
| `www/models/people/*.glb` 4개 + `Textures/colormap.png` | 약 1.1MB(초상 PNG 포함) | Kenney Mini Characters, CC0 (`LICENSE-Kenney-CC0.txt`) | **3D 모델은 안 씀** (11-30부터 코드로 만든 사람) | `setHero`→`buildHuman`(2204줄), `character-` 참조 없음 |
| `www/models/people/hero-*.png` 4개 | 위에 포함 | Kenney 모델로 찍은 초상 | 대체용만 (`World.heroPortrait`가 실패할 때) | 6464줄 |
| `www/fonts/Jua`, `GowunDodum` (woff2) | 약 740KB | SIL OFL 1.1 (원문 동봉) | 씀 | `sw.js` CORE |
| `www/icons/*.png` | 약 720KB | 직접 만듦(`tools/make_icons.py`) | 씀 | manifest |
| 음악·효과음 | 0KB | 코드로 직접 연주(WebAudio), 파일 없음 | 씀 | `MUSIC_TUNES` |
| 영어 음성 | 0KB | 기기 TTS | 씀 | `engSay` |
| 펫 2D 그림 | 0KB | 코드 SVG(`SPECIES[].draw`) | 씀 | `petSVG` |

**광고, 분석 도구, 유료 API, 유료 에셋은 하나도 없습니다.** 외부 서버 연결은 CSP로 막혀 있습니다.

## 2. 문제 목록

### A-1 [P3] 쓰지 않는 Kenney 모델 1.1MB를 오프라인 캐시가 받는다
- **현재 상태:** `sw.js`의 `OPTIONAL`에 `character-*.glb` 4개와 `colormap.png`가 남아 있습니다.
- **코드 근거:** `www/sw.js` OPTIONAL 목록, `index.html`에서 `character-` 문자열 참조 0건
- **문제점:** 설치할 때마다 쓰지 않는 파일을 내려받습니다.
- **사용자 영향:** 데이터 사용량과 저장 공간이 약 1MB 더 듭니다(게임 동작에는 영향 없음).
- **수정할 곳:** `www/sw.js` OPTIONAL, `tools/check_release.js`(필수 파일 검사가 있으면)
- **수정 방법:** 캐시 목록에서 GLB 4개와 colormap을 빼고, 초상 PNG 대체가 필요한지 확인한 뒤 결정합니다. 파일 삭제는 강아지 주인공 적용과 함께 합니다.
- **테스트 방법:** `node tools/check_release.js`, 오프라인 모드로 새 설치 확인
- **예상 위험:** 초상을 못 찍는 기기에서 고르기 카드 그림이 빈칸이 될 수 있습니다.

### A-2 [P2] 강아지 에셋을 어디서 얻을지 정해야 함
아래 "3. 강아지 에셋 후보"에 정리했습니다.

### A-3 [P2] 개인정보처리방침 문의 이메일이 자리표시
- **현재 상태:** `check_release.js`가 경고 1건을 냅니다("문의 이메일이 자리표시예요").
- **수정 방법:** 사용자가 실제 주소를 정하면 `python tools/set_contact_email.py 주소`를 실행합니다. **주소를 지어내지 않습니다.**

## 3. 강아지 에셋 후보 (아무것도 받지 않음)

| 방법 | 비용 | 라이선스 | 장점 | 단점 | 판단 |
|---|---|---|---|---|---|
| **A. 코드로 직접 만들기** (지금 펫·사람 방식) | 무료 | 프로젝트 소유 | 파일 크기 0, 저장값·옷·염색과 바로 연결, 라이선스 걱정 없음 | 긴 털·곱슬 질감 표현이 어려움 | **기본 추천** |
| **B. Blender로 직접 만들어 GLB로** (곰 방식, Blender 4.5 설치됨) | 무료 | 프로젝트 소유 | 털 질감, 진짜 뼈대 애니메이션 | 품종당 약 0.3~0.5MB, 만드는 시간이 큼 | 우선 5종에만 고려 |
| C. CC0 무료 3D 묶음 (예: Kenney, Quaternius) | 무료 | CC0로 알려짐(**모델마다 받기 전에 다시 확인**) | 빠름 | 품종이 정해져 있어 5종이 다 없을 수 있음, 그림체가 다름 | 참고용 |
| D. 3D 모델 공유 사이트 (예: Poly Pizza, Sketchfab) | 무료~유료 | 모델마다 다름(CC-BY는 출처 표시 의무, NC는 판매 불가) | 품종이 많음 | 라이선스 섞임, 그림체 불일치 | 비추천 |
| E. Mixamo | 무료 | Adobe 약관 | 사람 동작이 많음 | **사람 뼈대 전용, 강아지에는 못 씀** | 해당 없음 |
| F. AI 3D 생성 서비스 | 대부분 유료·약관 복잡 | 서비스마다 다름 | 빠름 | 유료이고 상업 이용 조건 확인 필요 | 승인 없이 쓰지 않음 |

**추천 순서**
1. A로 품종 공통 뼈대와 5종을 먼저 만들어 화면으로 비교합니다.
2. 털 질감이 모자란 품종만 B로 보강합니다.

C·D는 그림체가 맞지 않고 라이선스 확인 부담이 있어 쓰지 않는 쪽을 권합니다. 어떤 것이든 내려받기 전에 파일 이름, 출처, 크기, 라이선스를 사용자에게 먼저 묻습니다.

털 질감을 비용 없이 내는 방법은 지금 펫에 쓰는 기법을 이어 쓰는 것입니다(코드 근거: `furNormal`, `plush`, `petMat`).
- 털 결을 노멀 타일로 그리기
- 털 껍질 여러 겹 쌓기
- 곱슬은 작은 구를 덩어리로 붙이기
