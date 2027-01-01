# 말랑 월드 3D 에셋

## 들어 있는 파일

| 파일 | 내용 | 크기 | 삼각형 |
|---|---|---|---|
| `www/models/malang_bear.glb` | 말랑 베어. 관절 노드(머리·팔·다리·귀·꼬리), 얼굴 그림(눈·입·볼), 애니메이션 10개(idle, walk, run, jump, wave, dance, happy, sad, surprised, sleep) | 약 514KB | 약 10,800 |
| `www/models/malang_plaza.glb` | 마을 광장: 분수대, 꽃밭, 덤불, 가로등 3, 벤치 2, 디딤돌 고리 + 첫 모험 소품(말랑별과 조각 자리 5, 별빛 상자, 열쇠 3, 게시판, 별빛 포털). 같은 재질끼리 합쳐 메시 40개. 장식 충돌 정보 14곳(`PZ_root`의 extras.colliders) | 약 374KB | 약 15,200 |
| `www/vendor/GLTFLoader.js` | three.js r128의 GLB 불러오기 도구 (MIT 라이선스, three.js와 같은 저작권) | 약 95KB | - |

## 만든 방법과 라이선스

- 외부 AI 서비스(Firefly, Leonardo, Meshy, Tripo)나 남의 에셋을 쓰지 않았습니다. 이 프로젝트에서 three.js 코드로 직접 설계하고 GLB로 내보냈습니다.
- 그래서 출처 표시 의무나 사용료가 없고 프로젝트 소유입니다.
- 다시 만들기: `tools/assetmaker/`에서 `python save_server.py 저장폴더` 를 실행하고 브라우저로 `http://127.0.0.1:8808/` 을 열면 GLB와 그림(PNG)을 저장 폴더에 다시 만듭니다. 이 도구는 three.js r128과 내보내기 도구를 인터넷(CDN)에서 불러옵니다.
- 디자인 그림(PNG)은 `Documents\malang_world_assets\`에 있습니다(게임 저장소 밖).

## 게임 연결 방식

- 펫이 곰이고 설정의 "새 그래픽"이 켜져 있으면 `malang_bear.glb`로 펫을 만들고, 기존 걷기·점프·동작 코드가 GLB의 관절을 움직입니다. 표정은 눈·입 그림을 바꿔 보여 줍니다.
- 저장 데이터의 종족 이름(`bear`), 레벨, 모자, 옷, 염색은 그대로 쓰입니다.
- 모델을 못 불러오면(오래된 기기, 파일을 직접 여는 실행 등) 예전 곰과 예전 분수가 그대로 나옵니다.
- 보안 설정(CSP)의 `connect-src`에 `blob:`을 더했습니다. GLB 안의 그림을 기기 메모리에서 읽기 위한 것이고, 외부 서버 연결은 여전히 막혀 있습니다.

## 첫 모험 소품 (MALANG WORLD 4.0 STEP 4)

- 움직이거나 빛이 바뀌는 것만 이름 붙은 노드로 따로 둡니다: `PZ_mstar`(`PZ_mstarCore`, `PZ_shard0~4`), `PZ_chest`(`PZ_chestLid`, `PZ_chestLock`), `PZ_key_red/blue/yellow`, `PZ_portal`(`PZ_portalDisc`).
- 게시판·포털 틀·열쇠 받침은 움직이지 않아 광장 장식과 합쳤고, `PZ_board`·`PZ_portal`은 자리만 알려 주는 빈 노드입니다. 게임은 그 자리에 보이지 않는 누름 상자를 붙입니다.
- 게임 쪽 연결: `advSetup`(노드 잡기), `advTick`(움직임·상자 연출), `aqState`(저장 단계에 맞춰 모습 복원), `aqShards`(조각 수만큼 말랑별·분수·조명이 밝아짐).
- **임시 표시**: 모험 화면의 아이콘(열쇠·별·스피커·메달·책)은 코드로 그린 임시 SVG입니다. 정식 아이콘으로 바꿀 자리는 `ADV_ICON` 하나입니다.

## 확인하지 못한 것

- 실제 저사양 휴대폰에서의 프레임은 재지 않았습니다. 저사양 기기(코어 4개 이하 또는 메모리 3GB 이하)는 코팅 광택 없는 가벼운 재질을 씁니다.
- 곰은 펫 하나만 가까이 보이므로 멀리용 모델(LOD)은 만들지 않았습니다. 필요하면 제작기에서 분할 수를 더 줄인 모델을 내보내면 됩니다.

## AI로 만든 강아지 모델 (2026-12-17)

| 파일 | 품종 | 만든 방법 |
|---|---|---|

- 라이선스: Meshy 무료 요금제 결과물이라 **CC BY 4.0**(출처 표시하면 상업 사용 가능). 게임 보호자 메뉴(개인정보처리방침 버튼 아래)와 이 문서에 "Meshy AI로 만듦"을 적었습니다. 스토어 설명에도 같은 문구를 넣어야 합니다.
- 전신 기준 그림: `tools/ai3d/refs_full/` (Meshy 그림 생성, 같은 라이선스).
- 받은 GLB는 `tools/ai3d/fit_dog.py`가 16,000 삼각형으로 줄이고 뼈대·동작 8개를 붙여 내보냅니다(`node tools/ai3d/import_all.js`).
- 2026-12-23(v88)에 이 방식의 모델은 모두 아래 실사 모델로 바뀌었습니다. 지금 게임에는 Meshy 모델이 없습니다.
- 2026-12-28(v95): 포근이(비숑)만 다시 Meshy 모델을 바탕으로 만들었습니다. 원본 `tools/ai3d/cute/bichon_src.glb`(위 12-17 모델, **CC BY 4.0**, 출처 표시 필요) → `tools/ai3d/cute_dog.py`가 다리 길이·털 무늬·뼈대·동작 11개·표정 판 7개를 새로 만듭니다. 시작 화면 사진은 `tools/ai3d/shoot_cute.js`로 찍습니다.
- 2026-12-28(v96): 꼬미(푸들)·노을이(포메라니안)·멍실이(코기)도 같은 방법으로 만들었습니다. 원본은 `tools/ai3d/cute/{poodle,pomeranian,corgi}_src.glb`(12-17~12-23 Meshy 모델, **CC BY 4.0**)입니다. 몽글이(말티즈)는 푸들 원본, 나비(치와와)는 코기 원본의 모양과 색을 바꿔 만들었습니다. 실행: `python tools/ai3d/cute_dog.py <품종>`.
- 2026-12-29(v98): 나머지 강아지 17마리(느긋이·콩떡이·방울이·도토·뭉실이·퐁당이·공룡 옷 4마리·마을 친구 7종)도 같은 원본 4개를 바탕으로 만들었습니다. `tools/ai3d/cute_more.py`가 귀·몸길이·주둥이·꼬리 모양을 바꾸고 털색을 새로 칠하며, 공룡 옷의 뿔·등판·꼬리는 코드로 만든 도형입니다. 이제 게임의 강아지 23마리는 모두 Meshy 바탕(**CC BY 4.0**, 출처 표시)이고, 아래 실사 모델은 더 이상 쓰지 않습니다(출처 표시는 남겨 둠).
- 2026-12-30(v101): 앱 아이콘과 시작 화면 그림도 토끼에서 강아지 멍실이(코기)로 바꿨습니다. 게임 모델을 `tools/shoot_icon.js`로 찍고 `tools/make_icons.py`로 크기별로 만듭니다. 바탕 모델은 위와 같은 Meshy AI, **CC BY 4.0**입니다.
- 2027-01-01(v111): 느긋이(골든리트리버)·몽글이(말티즈)·콩떡이(시바)·나비(치와와)·퐁당이(닥스훈트)에게 품종별 바탕 모델을 따로 만들어 바꿨습니다. Meshy 그림 생성으로 기준 그림(`tools/ai3d/refs_full/`)을 만들고 Meshy 6 Lite로 3D로 바꿨습니다(무료 크레딧, **CC BY 4.0**, 출처 표시 필요). `tools/ai3d/slim_dog.py`가 면을 14,000개로 줄여 `tools/ai3d/cute/<품종>_src.glb`에 두고, `tools/ai3d/cute_own.py`의 치수로 `cute_dog.py`가 뼈대·동작·표정 판을 붙입니다. 시작 화면 사진 dog_3·dog_4·dog_7도 새로 찍었습니다. 바탕이 따로 있는 품종은 이제 9개입니다.
- 2027-01-01(v113): 나비를 **장모 치와와**로 바꿨습니다. 바탕은 v111의 `chihuahua_src.glb`(Meshy, **CC BY 4.0**) 그대로이고, `tools/ai3d/long_fur.py`가 몸 표면을 부풀리고 털 결을 새겨 가슴 갈기·몸 옆·다리 뒤·귀의 긴 털을 만들고, 깃털 꼬리는 새로 만들어 답니다(v114에서 조각을 붙이던 방식을 바꿈). v117부터는 털 가닥을 모양에 새기지 않고 둥근 부피만 만들며 가닥은 색으로만 그립니다. 바탕 모델의 거친 귀 테두리는 머리 면으로 눕히고 귀 두 짝을 깨끗한 곡면으로 새로 만듭니다. v118부터 귀 끝은 조금 뾰족하고, 모든 강아지의 눈꺼풀 판은 가장자리가 서서히 사라지며 위에서 내려오듯 감깁니다. 새로 받은 자료는 없습니다. 시작 화면 사진 dog_4도 새로 찍었습니다.

**지금 게임에 있는 `www/models/dogs/*.glb` 23개의 바탕 (모두 Meshy AI, CC BY 4.0, meshy.ai)**

| 바탕 | 파일 |
|---|---|
| 자기 바탕 9개 | `bichon` `poodle` `pomeranian` `corgi` `golden` `maltese` `shiba` `chihuahua` `dachshund` |
| 위 바탕을 고쳐 씀 (`cute_more.py`의 `src`) | 나머지 14개: `jackrussell`(poodle), `collie`(corgi), `yorkie`(poodle), `samoyed`(pomeranian), `shihtzu`(bichon), `cocker`(poodle), `basset`(poodle), `sheepdog`(bichon), `pug`(poodle), `schnauzer`(poodle), `pugRex`(poodle), `frenchTri`(corgi), `beagleStego`(poodle), `schnauzerAnky`(poodle) |

## 예전 실제 개 비율 강아지 모델 (2026-12-23, v87·v88 · 지금은 쓰지 않음)

> 아래 표는 v87~v94에 쓰던 모델의 출처 기록입니다. 파일 이름은 같지만 지금 파일은 모두 위의 Meshy 바탕으로 바뀌었습니다.

Sketchfab에서 받은 **CC BY 4.0** 모델을 `tools/ai3d/fit_real.py`로 고쳐 썼습니다(삼각형 약 1.3만 개로 줄임, 그림 1024, 관절 뼈대와 동작 8개를 새로 만듦). 원본은 `tools/ai3d/inbox/real/`(Git 제외)에 있습니다. 출처는 게임 보호자 메뉴(`aiCredit`)에도 적었고, 스토어 설명에도 넣어야 합니다.

| 파일 | 게임 안 | 원본 · 만든 사람 |
|---|---|---|
| `corgi.glb` | 웰시코기(멍실이) | [corgi dog](https://sketchfab.com/3d-models/corgi-dog-7afb2c8ef92c40819abc690584e6772a) · leijiaoshou |
| `shiba.glb` | 시바, 마을 친구 루루 | [Animated Dog, Shiba Inu](https://sketchfab.com/3d-models/animated-dog-shiba-inu-9abfce885a834399b2c3ccaed51cd474) · quander |
| `golden.glb` | 래브라도 리트리버(느긋이) | [Labrador Dog](https://sketchfab.com/3d-models/labrador-dog-1f56cfbab07e4fe49b5d9e521c82073a) · kenchoo (원작 "Dog" · all of life) |
| `jackrussell.glb` | 마을 친구 반짝 | [Jack Russell](https://sketchfab.com/3d-models/jack-russell-45f1bbf15b67488fba6bea6822d8a7c3) · FainoDS |
| `collie.glb` | 보더콜리(방울이) | 위 Jack Russell 모양에 검정·흰색 무늬를 새로 칠함 |
| `dachshund.glb` | 닥스훈트 | [Dog Dachshund - Tacskó](https://sketchfab.com/3d-models/dog-dachshund-tacsko-046f4d21810e4bf68feabe393a6b83cf) · PAndras (눈동자를 덧붙임) |
| `pomeranian.glb` | 포메라니안(노을이) | [pomeranian](https://sketchfab.com/3d-models/pomeranian-391105fb0af940d493c1aa0fe3fcab55) · vicente betoret ferrero |
| `samoyed.glb` | 사모예드(뭉실이) | 위 포메라니안 모양에 흰 털을 새로 칠함 |
| `shihtzu.glb` | 마을 친구 포롱 | [Shih Tzu](https://sketchfab.com/3d-models/shih-tzu-290a77b52f28467fa08202deb2c60ff1) · vicente betoret ferrero |
| `maltese.glb` `bichon.glb` `yorkie.glb` `sheepdog.glb` | 말티즈, 비숑, 요크셔테리어, 마을 친구 몽실(쉽독) | 위 시추 모양을 고치고(다리 길이, 둥근 머리, 곱슬털) 털색을 새로 칠함 |
| `poodle.glb` `cocker.glb` | 말티푸(꼬미), 마을 친구 솜솜(코커) | [Shih Tzu Model](https://sketchfab.com/3d-models/shih-tzu-model-55d9e450ac9a4248831cdaf9dc2a6b5a) · GerardoA400 (곱슬털·털색을 새로 만듦) |
| `chihuahua.glb` | 치와와(나비) | [Chihuahua](https://sketchfab.com/3d-models/chihuahua-63d89ce1b00f445b926668d19f559a76) · kenchoo (원작 "Dog" · Stephengury, 털색을 새로 칠함) |
| `pug.glb` | 마을 친구 토실 | [Pug 3d model](https://sketchfab.com/3d-models/pug-3d-model-4b66f304f45b4c8a8ad2d450baaf112e) · iRahulRajput (배 밑을 매끈하게) |
| `schnauzer.glb` | 마을 친구 꼬깔 | [Perro Schnauzer scan model por Juan Leoro](https://sketchfab.com/3d-models/perro-schnauzer-scan-model-por-juan-leoro-0b8bdd21378348818a2d2026210bbca8) · Juan Fernando Leoro (조각상 스캔) |
| `basset.glb` | 마을 친구 느릿 | 위 닥스훈트 모양에 귀를 늘리고 세 가지 털색을 새로 칠함 |

- `pugRex.glb` `frenchTri.glb` `beagleStego.glb` `schnauzerAnky.glb`(공룡 옷 4종, 2026-12-24 v92): 위 퍼그·퍼그·잭러셀·슈나우저 모양에 털색을 새로 칠하고, 공룡 옷(천·등판·뿔·꼬리)은 `real_coat.py`의 `suit`가 코드로 만듭니다. 출처는 각 원본과 같습니다. 프렌치불독은 퍼그 모양을 빌린 것이라 얼굴이 퍼그와 비슷합니다.
- 받은 "border collie dog(mesh hair)"(imdjs)는 털을 빼면 만든 사람의 워터마크가 드러나고, 털까지 넣으면 휴대폰에 무거워 쓰지 않았습니다.
- 시작 화면 강아지 사진 `www/assets/characters/dog_1~5*.png`는 이 모델을 `tools/ai3d/shoot_real.py`로 찍은 것이라 출처가 같습니다.
- 털색 칠하기와 모양 다듬기는 `tools/ai3d/real_coat.py`에 있습니다.
- 이 강아지들은 `import_all.js`가 덮어쓰지 않습니다.

## 마을·집 안 새 그래픽 (2026-12-23, v84)

스톰 아일랜드(`Documents/STORM_ISLE`)의 배경에 쓰던 무료 자료를 밝은 만화 색에 맞게 바꿔 썼습니다.

| 파일 | 원본 | 라이선스 |
|---|---|---|
| `www/models/tex/*.jpg` 1장(`sand` 모래) | Poly Haven: coast_sand_01 | CC0 |
| `www/models/tex/*.jpg` 12장 + 올록볼록 정보 `*_n.jpg` 9장 (2027-01-01) | ambientCG: Grass005(grass), PavingStones146(pave), RoofingTiles012A(roof, 줄을 어긋나게 쌓은 roof2), Bark012(bark), WoodFloor051(floor), WoodFloor062(planks), Carpet016(rug), Fabric086(fabric), Tiles107(tile), PaintedPlaster017(plaster, 바깥벽 stucco) | CC0 (docs.ambientcg.com/license) |
| `www/models/interior/*.glb` 5개(화분 2·협탁·서랍장·부엌 서랍) | Quaternius Ultimate House Interior Pack | CC0 |

- 질감은 512px 밝은 흑백 무늬로 바꿔 두고, 색은 게임 코드(`texToon`)가 입힙니다. 못 불러오면 무늬 없는 단색으로 보입니다. ambientCG 재질은 `python tools/make_textures.py <원본 폴더>`로 다시 만들 수 있습니다. 느린 기기와 '예전 그래픽'에서는 `*_n.jpg`와 반짝임을 쓰지 않습니다.
- 건물(`house3D`), 둥근 가구(`rb`), 나무(`tree`), 벤치(`bench`)는 코드로 만듭니다.
- 움직이지 않는 물체는 `bakeOn` 상태에서 만들고 `bake()`가 재질별 한 덩어리로 합칩니다. **나중에 움직이거나 색이 바뀌거나 숨겨야 하는 물체는 `bakeOn = false`로 두고 만들어야 합니다.**
- 한 화면 그리기 횟수(1280×800, 컴퓨터에서 잰 값): 집 203 → 115, 마을 904 → 871. 실제 휴대폰 속도는 재지 않았습니다.

### 이어서 다듬은 곳 (v85)

- 꾸미기 소품, 텃밭·채소 가게, 내 땅 물건 10종·오두막 옆방·차고·마을회관·중앙광장, 점프 코스 발판·하늘 섬, 말랑 달리기 배경, 탈것. 새로 받은 파일은 없고 위 질감과 코드만 씁니다.
- 점프 코스 발판은 겉모습만 바꿨습니다. 윗면 높이와 밟히는 크기(`w`·`d`·`y`)는 그대로입니다.
- 캔버스 게임(별똥별 받기·오락실)은 2D 게임이라 화면은 평면이고, 펫 그림만 3D 초상(`gamePet`)으로 바꿨습니다.

## 댄스곡 (2027-01-01)

- `www/assets/audio/kpop_puppy.mp3`: 「꼬리 살랑 우리 강아지」. 사용자의 제미나이 계정(무료 한도)에서 음악 만들기로 새로 지은 곡의 앞 66초입니다. 실제 가수를 흉내 내 달라고 하지 않았고, AI가 만든 곡이라는 표식(SynthID)이 들어 있습니다.
- **스토어 출시나 판매 전에 구글 약관의 상업적 이용 조건을 다시 확인하세요.**
