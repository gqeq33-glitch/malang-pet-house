# Mixamo로 강아지 주인공에 동작 입히기

두 발로 서는 강아지 주인공 4명에게 Mixamo의 자동 뼈대와 동작(걷기·뛰기·인사·춤 등)을 붙이는 방법입니다.
**Adobe 로그인, 업로드, 내려받기는 사용자가 직접 합니다.** 저는 로그인 정보를 입력하지 않습니다.

## 1. 준비된 파일

모델 만드는 스크립트는 `tools/mixamo_heroes/make_heroes.py`입니다. 다시 만들려면 다음 명령을 실행합니다.

```bash
C:/Users/gqeq3/Tools/blender-4.5.10-windows-x64/blender.exe -b -P tools/mixamo_heroes/make_heroes.py -- tools/mixamo_heroes/out
```

| 파일 | 주인공 | 품종 | 특징 |
|---|---|---|---|
| `tools/mixamo_heroes/out/hero-female-b.fbx` | 하나 | 캐벌리어 킹 찰스 스패니얼 | 양갈래 같은 긴 귀, 별 머리핀, 치마 |
| `tools/mixamo_heroes/out/hero-female-c.fbx` | 소라 | 사모예드 | 정수리 털 묶음, 노란 배낭 |
| `tools/mixamo_heroes/out/hero-male-a.fbx` | 준 | 비글 | 안경, 반바지, 손목 밴드 |
| `tools/mixamo_heroes/out/hero-male-e.fbx` | 민 | 프렌치 불도그 | 안경, 멜빵, 나비넥타이 |

- 모두 T자세(팔을 옆으로 곧게)입니다. 앞은 -Y, 위는 +Z입니다.
- 미리보기 그림은 같은 폴더의 `*-preview.png`입니다.

## 2. Mixamo에서 할 일 (주인공마다 반복)

1. https://www.mixamo.com 에 Adobe 계정으로 로그인합니다.
2. 오른쪽의 **UPLOAD CHARACTER**를 누르고 `hero-female-b.fbx`를 올립니다.
3. 자동 뼈대 화면에서 동그라미 표시를 놓습니다.
   - 턱: 머리가 크니 주둥이 바로 아래에 둡니다.
   - 손목, 팔꿈치, 무릎, 사타구니
   - Skeleton LOD는 **Standard Skeleton (65)** 또는 손가락이 없는 쪽을 고릅니다. 손이 동그란 공이라 손가락은 필요 없습니다.
4. 뼈대가 붙으면 아래 동작을 하나씩 골라 내려받습니다.

| 게임 동작 | Mixamo 검색어 예시 |
|---|---|
| idle (가만히) | Happy Idle |
| walk (걷기) | Walking |
| run (뛰기) | Running |
| jump (점프) | Jump |
| wave (인사) | Waving |
| cheer (기뻐하기) | Cheering |
| dance (춤) | Silly Dancing |
| sad (슬픔) | Sad Idle |

5. 내려받기 설정
   - Format: **FBX Binary(.fbx)**
   - Skin: 첫 번째 동작은 **With Skin**, 나머지는 **Without Skin**
   - Frames per Second: 30, Keyframe Reduction: none
   - 걷기·뛰기는 **In Place**를 켭니다. 게임이 위치를 직접 움직이기 때문입니다.
6. 받은 파일을 아래 폴더에 넣습니다. 파일 이름은 동작 이름으로 바꿔 주세요.
   - 예: `tools/mixamo_heroes/downloaded/female-b/idle.fbx`, `walk.fbx`, …

## 3. 그다음 제가 할 일

1. Blender로 받은 FBX의 뼈대와 동작을 합쳐 주인공마다 GLB 하나로 만듭니다(`www/models/heroes/hero-<id>.glb`).
2. 게임의 `setHero`에서 GLB가 있으면 곰 GLB처럼 `AnimationMixer`로 동작을 재생하게 합니다.
   - 동작 연결: `HERO_CLIPS`(idle·walk·sprint·emote-yes·emote-no·jump) → 위 표의 동작
   - GLB를 못 불러오면 지금처럼 코드로 만든 주인공이 나옵니다.
3. 색은 재질 이름(fur, top, bottom, shoe 등)으로 다시 입히고, 얼굴 표정은 지금처럼 눈·입 그림을 바꿉니다.
4. 자동 시험, AI 매니저 점검, 화면 확인을 한 뒤 보고합니다.

## 4. 라이선스 주의 (확인 필요)

- Adobe는 Mixamo 캐릭터와 동작을 게임 같은 프로젝트에 무료로 넣어 쓸 수 있다고 안내합니다. 다만 받은 원본 파일을 따로 배포하는 것은 금지로 알려져 있습니다.
- 이 게임의 GitHub 저장소는 공개 저장소입니다. 그래서 받은 FBX(`tools/mixamo_heroes/downloaded/`)는 `.gitignore`로 막아 올리지 않습니다.
- 게임에 들어가는 GLB도 웹에서 내려받을 수 있는 형태가 됩니다. 출시 전에 Adobe의 현재 약관(Mixamo FAQ, Adobe 일반 이용 약관)을 사용자가 직접 확인해 주세요. 제 설명은 법률 판단이 아닙니다.
- 모델 자체(`out/*.fbx`)는 이 프로젝트에서 직접 만든 것이라 제한이 없습니다.
