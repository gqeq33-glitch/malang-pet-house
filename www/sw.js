// 말랑 펫하우스 오프라인 캐시.
// 게임 파일을 바꿔 다시 올릴 때는 VERSION 숫자를 올려야 기존 설치본도 새 파일을 받는다.
const VERSION = 'malang-v120';
// 꼭 있어야 하는 파일: 하나라도 없으면 새 버전 설치를 멈추고 예전 버전을 계속 쓴다
const CORE = [
  './',
  'index.html',
  'privacy.html',
  'manifest.webmanifest',
  'fonts/Jua-Regular.woff2',
  'fonts/GowunDodum-Regular.woff2',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-192.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'vendor/three.min.js'
];
// 있으면 좋은 파일(새 3D 그래픽): 받지 못해도 설치는 계속되고, 게임은 예전 그래픽으로 켜진다
const OPTIONAL = [
  'vendor/GLTFLoader.js',
  'models/malang_bear.glb',
  'models/malang_plaza.glb',
  'models/tex/stucco.jpg',
  'models/tex/plaster.jpg',
  'models/tex/roof.jpg',
  'models/tex/roof2.jpg',
  'models/tex/floor.jpg',
  'models/tex/planks.jpg',
  'models/tex/grass.jpg',
  'models/tex/sand.jpg',
  'models/tex/pave.jpg',
  'models/tex/bark.jpg',
  'models/tex/rug.jpg',
  'models/tex/fabric.jpg',
  'models/tex/tile.jpg',
  'models/tex/grass_n.jpg',
  'models/tex/pave_n.jpg',
  'models/tex/roof_n.jpg',
  'models/tex/roof2_n.jpg',
  'models/tex/bark_n.jpg',
  'models/tex/rug_n.jpg',
  'models/tex/fabric_n.jpg',
  'models/tex/tile_n.jpg',
  'models/tex/plaster_n.jpg',
  'models/interior/Houseplant_1.glb',
  'models/interior/Houseplant_4.glb',
  'models/interior/NightStand_1.glb',
  'models/interior/Kitchen_2Drawers.glb',
  'models/interior/Drawer_1.glb',
  'models/dogs/bichon.glb',
  'models/dogs/poodle.glb',
  'models/dogs/pomeranian.glb',
  'models/dogs/golden.glb',
  'assets/audio/kpop_puppy.mp3',
  'models/dogs/corgi.glb', 'models/dogs/pugRex.glb', 'models/dogs/frenchTri.glb', 'models/dogs/beagleStego.glb', 'models/dogs/schnauzerAnky.glb', 'models/dogs/shiba.glb', 'models/dogs/dachshund.glb', 'models/dogs/collie.glb', 'models/dogs/jackrussell.glb', 'models/dogs/maltese.glb', 'models/dogs/yorkie.glb', 'models/dogs/samoyed.glb', 'models/dogs/chihuahua.glb', 'models/dogs/pug.glb', 'models/dogs/schnauzer.glb', 'models/dogs/shihtzu.glb', 'models/dogs/cocker.glb', 'models/dogs/basset.glb', 'models/dogs/sheepdog.glb',
  'assets/characters/list.json', 'assets/characters/dog_1.png', 'assets/characters/dog_1_happy.png', 'assets/characters/dog_1_sleep.png', 'assets/characters/dog_2.png', 'assets/characters/dog_2_happy.png', 'assets/characters/dog_2_sleep.png', 'assets/characters/dog_3.png', 'assets/characters/dog_3_happy.png', 'assets/characters/dog_3_sleep.png', 'assets/characters/dog_4.png', 'assets/characters/dog_4_happy.png', 'assets/characters/dog_4_sleep.png', 'assets/characters/dog_5.png', 'assets/characters/dog_5_happy.png', 'assets/characters/dog_5_sleep.png', 'assets/characters/dog_6.png', 'assets/characters/dog_6_happy.png', 'assets/characters/dog_6_sleep.png', 'assets/characters/dog_7.png', 'assets/characters/dog_7_happy.png', 'assets/characters/dog_7_sleep.png',
  'models/people/Textures/colormap.png',
  'models/people/character-female-b.glb',
  'models/people/character-female-c.glb',
  'models/people/character-male-a.glb',
  'models/people/character-male-e.glb',
  'models/people/hero-female-b.png',
  'models/people/hero-female-c.png',
  'models/people/hero-male-a.png',
  'models/people/hero-male-e.png'
];

// 설치할 때 쓴 게임 화면을 따로 남겨 둔다: 지금 열린 화면이 이 저장본과 같은 판인지 견주는 데 쓴다
const PAGE = 'installed-page', NEWER = 'page-is-newer';
// 브라우저가 잠깐 기억해 둔 옛 파일이 새 저장본에 섞이지 않게, 받을 때마다 서버에 바뀌었는지 물어본다
const direct = c => { const ask = f => new Request(f, { cache: 'no-cache' }); return { addAll: list => c.addAll(list.map(ask)), add: f => c.add(ask(f)) }; };

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(store => {
    const c = direct(store);
    return c.addAll(CORE).then(() => Promise.all(OPTIONAL.map(f => c.add(f).catch(() => {}))))
      .then(() => store.match('index.html')).then(r => r && store.put(PAGE, r));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => {
        const old = keys.filter(k => k !== VERSION);
        return Promise.all(old.map(k => caches.delete(k)))
          .then(() => self.clients.claim())
          // 예전 버전을 쓰던 화면: 보이는 화면에는 알려서 놀이가 끝난 뒤 다시 열게 하고, 뒤에 있는 화면은 바로 다시 연다
          .then(() => old.length ? self.clients.matchAll({ type: 'window' }) : [])
          // 다시 열기는 기다리지 않는다: 여기서 기다리면 '전환은 화면을, 화면은 전환을' 서로 기다려 게임이 몇 분 동안 안 열린다
          .then(list => { list.forEach(c => c.visibilityState === 'visible' ? c.postMessage({ type: 'malang-updated' }) : c.navigate(c.url).catch(() => {})); });
      })
  );
});

// 게임 화면은 네트워크 우선: 새 버전이 있으면 바로 받고, 인터넷이 없으면 저장본으로 켠다.
// 나머지 파일은 캐시 우선: 빠르게 켜진다. 캐시에 없으면 받아 와서 저장한다.
// 단, 받은 화면이 저장본보다 새 판이면 그림·모델도 새로 받는다 (새 게임에 예전 그림이 섞이지 않게).
const saved = (k, o) => caches.match(k, Object.assign({ cacheName: VERSION }, o));
let newer = null;   // 지금 열린 화면이 저장본보다 새 판인가 (Promise). 쉬다가 다시 켜지면 남겨 둔 표시를 읽는다
const isNewer = () => newer || (newer = saved(NEWER).then(r => !!r).catch(() => false));
async function checkPage(copy) {
  try {
    const mine = await saved(PAGE); if (!mine) return false;
    const diff = await copy.text() !== await mine.text(), c = await caches.open(VERSION);
    await (diff ? c.put(NEWER, new Response('1')) : c.delete(NEWER));
    return diff;
  } catch (e) { return false; }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    const game = /\/(index\.html)?$/.test(new URL(req.url).pathname);   // 개인정보처리방침 같은 다른 문서는 게임 화면 자리에 저장하지 않는다
    e.respondWith(fetch(req).then(res => {
      if (res.ok && game) { newer = checkPage(res.clone()); const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); }
      return res;
    }).catch(async () => {
      if (!game) return await saved(req, { ignoreSearch: true }) || Response.error();
      newer = Promise.resolve(false);   // 인터넷이 없으면 저장된 그림과 짝이 맞는 화면을 준다
      return await saved(PAGE) || saved('index.html');
    }));
    return;
  }
  const fromSaved = () => saved(req, { ignoreSearch: true });
  e.respondWith(isNewer().then(fresh => {
    if (fresh) return fetch(req, { cache: 'no-cache' }).then(res => res.ok ? res : fromSaved().then(hit => hit || res)).catch(() => fromSaved().then(hit => hit || Response.error()));
    return fromSaved().then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => Response.error()));
  }));
});
