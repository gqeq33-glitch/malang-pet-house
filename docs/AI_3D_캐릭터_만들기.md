# AI 3D로 캐릭터 다시 만들기 (Meshy)

코드로 만든 강아지·사람이 블록 같고 조잡해서, **AI 3D 생성 사이트(Meshy)**로 진짜 3D 모델을 만든 뒤 게임에 넣습니다.
사이트 가입·로그인·결제는 직접 하셔야 합니다. 받은 파일을 게임에 넣는 일은 Claude가 합니다.

## 0. 준비된 것

| 무엇 | 어디 |
|---|---|
| 기준 그림 9장 (강아지 5, 주인공 4) | `tools/ai3d/refs/` |
| 받은 파일 넣는 곳 | `tools/ai3d/inbox/` (공개 저장소에 안 올라감) |
| 한 번에 게임에 넣기 | `node tools/ai3d/import_all.js` |

기준 그림 이름과 받은 파일 이름 (이름을 똑같이 맞춰 주세요):

| 기준 그림 | 누구 | 받은 파일 이름 |
|---|---|---|
| `dog_bichon.png` | 포근이 선생님 (비숑) | `dog_bichon.glb` |
| `dog_poodle.png` | 꼬미 (말티푸) | `dog_poodle.glb` |
| `dog_pomeranian.png` | 노을이 (포메라니안) | `dog_pomeranian.glb` |
| `dog_golden.png` | 느긋이 (골든 리트리버) | `dog_golden.glb` |
| `dog_corgi.png` | 멍실이 (웰시코기) | `dog_corgi.glb` |
| `kid_female-b.png` | 하나 | `kid_female-b.glb` 또는 `kid_female-b` 폴더 |
| `kid_female-c.png` | 소라 | `kid_female-c.glb` 또는 폴더 |
| `kid_male-a.png` | 준 | `kid_male-a.glb` 또는 폴더 |
| `kid_male-e.png` | 민 | `kid_male-e.glb` 또는 폴더 |

## 1. 라이선스 (꼭 확인)

- **Meshy 무료**: 만든 모델은 CC BY 4.0. 상업적으로 써도 되지만 **출처 표기**(예: "3D 모델: Meshy로 생성")가 필요합니다. 최신 모델(Meshy 6·7)로 만든 결과는 무료로 **내려받을 수 없습니다**.
- **Meshy 유료(Pro 이상)**: 출처 표기 없이 상업적으로 쓸 수 있습니다.
- 앱을 팔 계획이면 유료 한 달로 9개를 한꺼번에 만드는 것이 깔끔합니다.
- 조건은 바뀔 수 있으니 결제 전에 Meshy 요금 페이지를 다시 확인해 주세요.

## 2. 강아지 5마리 (Meshy만 쓰면 끝)

1. meshy.ai에 로그인 → **Image to 3D**
2. `tools/ai3d/refs/dog_corgi.png` 같은 기준 그림을 올립니다.
3. 설정
   - 텍스처(색칠) **켜기**
   - 대칭(Symmetry) **켜기**
   - 폴리곤은 **적게**(3만 개 이하 권장, 게임이 가벼워집니다)
4. 결과가 마음에 들 때까지 다시 만들어도 됩니다. 귀엽지 않으면 그 결과는 버리세요.
5. **GLB**로 내려받아 `tools/ai3d/inbox/dog_corgi.glb` 이름으로 저장합니다.

뼈대·동작(걷기·뛰기·앉기·손 흔들기 등 8가지)은 Claude가 자동으로 넣습니다.

## 3. 주인공 4명 (Meshy + 움직임)

사람은 걷고 손 흔드는 동작이 필요합니다. 둘 중 하나를 쓰세요.

### 방법 A: Meshy 안에서 동작까지
1. Image to 3D로 `kid_female-b.png`를 올립니다. 인물이면 **A자 자세(A-pose)** 옵션을 켭니다.
2. 결과에서 **Animate(리깅)** → 사람(Humanoid) → 동작을 고릅니다: 가만히(Idle), 걷기(Walk), 뛰기(Run), 손 흔들기(Wave), 기뻐하기(Cheer), 고개 젓기(No), 점프(Jump)
3. 동작이 든 **GLB**로 내려받아 `tools/ai3d/inbox/kid_female-b.glb`로 저장합니다.
   (한 번에 동작 하나씩만 받아지면 방법 B처럼 폴더에 하나씩 넣어도 됩니다)

### 방법 B: Meshy에서 모양만 → Mixamo(무료, Adobe 로그인)에서 동작
1. Meshy에서 **FBX**로 내려받습니다.
2. mixamo.com → Upload Character → FBX 올리기 → 턱·손목·팔꿈치·무릎·사타구니 점 찍기
3. 동작마다 내려받기. **In Place(제자리)** 체크를 꼭 켭니다.
   - 첫 번째(Idle)는 **With Skin**, 나머지는 **Without Skin**
4. `tools/ai3d/inbox/kid_female-b/` 폴더에 이 이름으로 저장합니다:
   `idle.fbx`, `walk.fbx`, `run.fbx`, `wave.fbx`, `cheer.fbx`, `no.fbx`, `jump.fbx`

## 4. 게임에 넣기 (Claude에게 "받았어"라고 말하면 됩니다)

```
node tools/ai3d/import_all.js
```

- 강아지는 `www/models/dogs/<품종>.glb`를 새 모델로 바꿉니다(예전 Blender 모델은 git 기록에 남아 있습니다).
- 주인공은 `www/models/heroes/<아이디>.glb`로 넣고 목록(`list.json`)에 적습니다. 목록에 있는 주인공만 게임이 불러옵니다.
- 미리보기 그림이 `tools/ai3d/preview/`에 생깁니다. 모델이 옆이나 뒤를 보고 있으면 파일 이름 끝에 `_turn90`, `_turn180`, `_turn270`을 붙이고 다시 돌립니다.
- 넣은 뒤에는 캐시 버전(`www/sw.js`의 VERSION)을 올리고 시험(`npm test`, `npm run manager`)을 합니다.

## 5. 알아 둘 점

- AI 모델은 표정이 그림(텍스처)에 박혀 있어, 예전처럼 눈을 감거나 혀를 내미는 표정 변화는 없습니다. 몸 동작으로 기분을 보여 줍니다.
- 염색 색깔은 모델 색에 살짝 섞이는 정도로만 나옵니다.
- 마을 친구 8마리와 나머지 펫 11종은 아직 코드로 만든 모습입니다. 시작 5마리가 마음에 들면 같은 방법으로 이어서 만듭니다.
- 무료로 만든 모델을 쓰면 앱 정보(크레딧)에 "3D 모델 일부: Meshy로 생성 (CC BY 4.0)"을 적어야 합니다.
