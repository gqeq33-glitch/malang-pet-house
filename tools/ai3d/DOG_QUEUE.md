# AI 강아지 만들기 순서 (Meshy 무료 크레딧, 매일 예약 작업)

> **2026-12-23 멈춤:** 사용자가 "캐릭터 실제처럼 바꿔라"라고 해서 실제 개 비율 모델로 바꾸는 중이다. 새 인형풍(chibi) 강아지는 만들지 말고 **매일 체크인만 하고 크레딧을 모아 둔다.** 사용자가 방향을 정하면 이 줄을 지운다.
> 실사로 끝난 품종: 19종 전부(펫 12종 + 마을 친구 8마리). 공룡 옷 4종도 2026-12-24에 실제 개 모델로 바꿨다. (`tools/ai3d/fit_real.py`, `real_coat.py`)

예약 작업 `malang-meshy-daily-character`가 위에서부터 하나씩 만든다. `www/models/dogs/<품종>.glb`의 재질 이름이 `ai_`로 시작하면 끝난 것이다.
한 마리에 약 23크레딧(그림 3 + 3D 10 + 색칠 10), Meshy 6 Lite만 무료 다운로드(월 10회).

| 순서 | 품종(파일 이름) | 게임 안 | 그림 설명(영어 문구에 넣을 것) |
|---|---|---|---|
| 1 | pomeranian | 펫 여우 → 포메라니안(노을이) | fluffy orange pomeranian, round fur ball, small pointy ears |
| 2 | golden | 펫 거북 → 골든 리트리버(느긋이) | golden retriever puppy, soft golden fur, floppy ears, gentle smile |
| 3 | maltese | 펫 토끼 → 말티즈 | white maltese puppy, long silky white fur, tiny pink bow |
| 4 | shiba | 펫 햄스터 → 시바 / 마을 친구 | shiba inu puppy, orange and cream fur, curled tail |
| 5 | chihuahua | 펫 고양이 → 치와와 | tiny fawn chihuahua puppy, big upright ears |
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

## 새 품종을 게임에 연결하는 법 (1~2번은 이미 연결됨)
1. `node tools/ai3d/import_all.js` → `www/models/dogs/<품종>.glb`
2. `www/index.html`의 `const DOG_GLB = {`에 `<품종>: 'models/dogs/<품종>.glb'`를 더한다 (시작 5마리 말고는 처음 보일 때 받음).
3. `www/sw.js`의 캐시 목록에 `'models/dogs/<품종>.glb',`를 더하고 VERSION 숫자를 1 올린다.
4. `www/index.html`의 `id="aiCredit"` 문구와 `docs/ASSETS.md` 표에 품종을 더한다.
5. `npm test`가 통과해야 커밋한다(시험이 DOG_GLB 파일·캐시 목록을 확인한다).
