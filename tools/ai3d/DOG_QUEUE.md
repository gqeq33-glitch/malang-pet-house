# AI 강아지 만들기 순서 (Meshy 무료 크레딧, 매일 예약 작업)

> **2027-01-01 다시 시작:** 방향은 "귀엽게 통일"로 정해졌다(예전 12-23 "멈춤"은 끝났다). 사용자가 나머지 강아지도 무료 크레딧으로 만들어 달라고 했다.
> **끝난 품종(자기 바탕 모델 있음) 9종:** bichon, poodle, pomeranian, corgi, golden, maltese, shiba, chihuahua, dachshund.
> **남은 품종:** samoyed, yorkie, collie, pug → 그다음 마을 친구. 01-01에 무료 그림 만들기 횟수가 끝나 기준 그림을 못 만들었다. 횟수가 돌아오면 이어서 한다. 결제 창이 뜨면 닫고 멈춘다.
> 01-01 기준 남은 것: 크레딧 96, 이번 달 무료 다운로드 5회. 무료 계정은 3D를 한 번에 하나씩만 만들 수 있다.

예약 작업 `malang-meshy-daily-character`가 위에서부터 하나씩 만든다. `tools/ai3d/cute_own.py`의 `OWN`(또는 `cute_dog.py`의 첫 네 품종)에 있으면 끝난 것이다.
한 마리에 약 23크레딧(그림 3 + 3D 10 + 색칠 10), Meshy 6 Lite만 무료 다운로드(월 10회).

| 순서 | 품종(파일 이름) | 게임 안 | 그림 설명(영어 문구에 넣을 것) |
|---|---|---|---|
| 1 | pomeranian | 펫 여우 → 포메라니안(노을이) | fluffy orange pomeranian, round fur ball, small pointy ears |
| 2 | golden | 펫 거북 → 골든 리트리버(느긋이) | golden retriever puppy, soft golden fur, floppy ears, gentle smile |
| 3 | maltese | 펫 토끼 → 말티즈 | white maltese puppy, long silky white fur, tiny pink bow |
| 4 | shiba | 펫 햄스터 → 시바 / 마을 친구 | shiba inu puppy, orange and cream fur, curled tail |
| 5 | chihuahua | 펫 고양이 → 장모 치와와(긴 털은 `long_fur.py`가 코드로 심음) | tiny fawn chihuahua puppy, big upright ears |
| 6 | dachshund | 펫 수달 → 닥스훈트 | brown dachshund puppy, long body, short legs, long floppy ears |
| 7 | samoyed | 펫 양 → 사모예드 | white fluffy samoyed puppy, smiling face |
| 8 | yorkie | 펫 다람쥐 → 요크셔테리어 | yorkshire terrier puppy, tan and steel blue fur, small top knot |
| 9 | collie | 펫 펭귄 → 콜리 | rough collie puppy, sable and white fur, white chest |
| 10 | pug | 마을 친구 | fawn pug puppy, black wrinkled face, curly tail |
| 11 | shihtzu | 마을 친구 | shih tzu puppy, white and gold long fur, top knot |
| 12 | schnauzer | 마을 친구 | grey miniature schnauzer puppy, bushy eyebrows and beard |
| 13 | cocker | 마을 친구 | golden cocker spaniel puppy, long wavy ears |
| 14 | basset | 마을 친구 | basset hound puppy, very long droopy ears, tricolor |
| 15 | jackrussell | 마을 친구 | jack russell terrier puppy, white with brown patches |
| 16 | sheepdog | 마을 친구 | old english sheepdog puppy, grey and white shaggy fur over eyes |

공룡 옷 4종(pugRex·frenchTri·beagleStego·schnauzerAnky)은 옷이 코드로 붙어 있어 만들지 않는다.

## 바탕 모델을 바꾸는 법 (2027-01-01부터)
1. Meshy 그림 생성으로 기준 그림을 만든다(Nano Banana, 1장 3크레딧). 두 마리를 한 장에 나란히 그려 잘라 쓰면 아낄 수 있다. 다른 강아지 사진을 참고로 넣으면 얼굴이 똑같아지니 글로만 설명한다. → `tools/ai3d/refs_full/dog_<품종>.png`
2. 모델 작업공간에서 **Meshy 6 Lite**를 골라 3D(10) + 텍스처(10). 새로 열 때마다 비싼 모델로 돌아가 있으니 꼭 확인한다.
3. GLB를 `tools/ai3d/inbox/dog_<품종>.glb`에 두고 `python tools/ai3d/slim_dog.py <품종>`.
4. 앞·옆 모습에서 잰 치수를 `tools/ai3d/cute_own.py`의 `OWN`에 적고 `python tools/ai3d/cute_dog.py <품종> --out 시험폴더`. 지금 모델보다 나을 때만 `www/models/dogs/`에 넣는다.
5. `www/index.html`의 `DOG_REAL`·`DOG_CUTE`·`DOG_GLASS`(모자·안경·목줄 자리), `aiCredit`, `docs/ASSETS.md`, `www/sw.js`의 VERSION을 고친다. 시작 화면에 나오는 강아지는 `shoot_cute.js`로 사진을 다시 찍는다. 사진이 12만 바이트를 넘으면 Pillow로 `save(optimize=True)` 해서 줄인다(화질은 그대로).
6. `npm test`가 통과해야 커밋한다.

## 게임에 없던 품종을 연결하는 법
1. `node tools/ai3d/import_all.js` → `www/models/dogs/<품종>.glb`
2. `www/index.html`의 `const DOG_GLB = {`에 `<품종>: 'models/dogs/<품종>.glb'`를 더한다 (시작 5마리 말고는 처음 보일 때 받음).
3. `www/sw.js`의 캐시 목록에 `'models/dogs/<품종>.glb',`를 더하고 VERSION 숫자를 1 올린다.
4. `www/index.html`의 `id="aiCredit"` 문구와 `docs/ASSETS.md` 표에 품종을 더한다.
5. `npm test`가 통과해야 커밋한다(시험이 DOG_GLB 파일·캐시 목록을 확인한다).
