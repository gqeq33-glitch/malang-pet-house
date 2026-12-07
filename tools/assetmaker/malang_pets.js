/* 말랑 펫 11종 (말랑 베어와 같은 화풍). malang_assets.js의 makeKit·drawEye·drawMouth·heartShape·starShape를 함께 쓴다.
   노드 이름: PET_<종>(뿌리) 아래 <종>_body, <종>_head, <종>_skull, <종>_armL/R, <종>_legL/R, <종>_earL/R, <종>_tail, <종>_eyeL/R, <종>_mouth
   얼굴 그림(눈·입·볼)은 게임에서 그려 넣으므로 game 모드에서는 GLB에 그림을 넣지 않는다(파일이 가볍다).
   뿌리 노드의 extras: { iris, mouth } = 게임이 그릴 눈동자 색과 기본 입 모양 */
const PETS = {
  kitten:   { body: '#FFCF93', accent: '#FF9FB2', cream: '#FFF6E9', foot: '#FFF6E9', iris: '#B9792A', mouth: 'w', muzzle: true, nose: '#FF8FA3' },
  puppy:    { body: '#FFE7C4', accent: '#C98F5A', cream: '#FFFBF3', foot: '#F2D3A8', iris: '#6E4330', mouth: 'smile', muzzle: true, nose: '#3A2230' },
  otter:    { body: '#B98A62', accent: '#FFB6C6', cream: '#FFF0DC', foot: '#8F6545', iris: '#5A3A28', mouth: 'w', muzzle: true, nose: '#3A2230', head: [1.18, .88, 1] },
  bunny:    { body: '#F7FCFF', accent: '#C9B6FF', cream: '#FFFFFF', foot: '#FFC9DF', iris: '#6B4FD0', mouth: 'teeth' },
  hamster:  { body: '#FFD9A0', accent: '#FFB0BE', cream: '#FFF8EA', foot: '#FFE9CF', iris: '#5A3A28', mouth: 'teeth', head: [1.16, .95, 1] },
  penguin:  { body: '#7FDCC8', accent: '#FFB35C', cream: '#F4FFFC', foot: '#FFB35C', iris: '#2F5A7A', mouth: 'smile' },
  dragon:   { body: '#86E3C4', accent: '#BDA6F6', cream: '#F2FFF9', foot: '#6FD3B0', iris: '#E39A27', mouth: 'fang' },
  squirrel: { body: '#E9A766', accent: '#C97F45', cream: '#FFF0DD', foot: '#D98F55', iris: '#5A3A28', mouth: 'teeth' },
  fox:      { body: '#FF9E5E', accent: '#5B3426', cream: '#FFF4E8', foot: '#5B3426', iris: '#3DAE6C', mouth: 'smirk', muzzle: true, nose: '#3A2230', head: [1.14, .92, 1] },
  sheep:    { body: '#F7CFB4', accent: '#FFFFFF', cream: '#FFF3EA', foot: '#8E7A85', iris: '#5A4A6A', mouth: 'smile' },
  turtle:   { body: '#A8E08A', accent: '#5FA352', cream: '#F6F4C8', foot: '#8FCB72', iris: '#3F6B2E', mouth: 'smile' }
};
function drawMouthPet(kind) {   // 펫 전용 입 모양 (drawMouth에 없는 것)
  if (!['teeth', 'fang', 'smirk', 'smile'].includes(kind)) return drawMouth(kind);
  return canvas(160, 120, (g) => {
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INKP; g.lineWidth = 9;
    if (kind === 'smile') { g.beginPath(); g.moveTo(48, 46); g.quadraticCurveTo(80, 84, 112, 46); g.stroke(); }
    if (kind === 'teeth') { g.beginPath(); g.moveTo(44, 40); g.quadraticCurveTo(80, 80, 116, 40); g.stroke(); g.fillStyle = '#fff'; g.lineWidth = 5; for (const x of [66, 81]) { g.beginPath(); g.rect(x, 58, 14, 20); g.fill(); g.stroke(); } }
    if (kind === 'fang') { g.beginPath(); g.moveTo(44, 42); g.quadraticCurveTo(80, 84, 116, 42); g.stroke(); g.fillStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(92, 60); g.lineTo(104, 56); g.lineTo(99, 74); g.closePath(); g.fill(); g.stroke(); }
    if (kind === 'smirk') { g.beginPath(); g.moveTo(46, 58); g.quadraticCurveTo(84, 78, 118, 38); g.stroke(); }
  });
}
function buildCritter(id, K, game) {
  const d = PETS[id], { G, M, mesh, grp, patch } = K, P = id + '_';
  const root = new THREE.Group(); root.name = 'PET_' + id; root.userData = { iris: d.iris, mouth: d.mouth };
  const body = grp(root, P + 'body');
  const mb = M(d.body), ma = M(d.accent), mc = M(d.cream), mf = M(d.foot);
  mb.name = 'fur_' + d.body.slice(1);   // 게임에서 염색할 털
  const faceMat = (cv, name, gloss = .6) => { const m = new THREE.MeshPhysicalMaterial({ transparent: true, depthWrite: false, roughness: .3, clearcoat: gloss, clearcoatRoughness: .15, polygonOffset: true, polygonOffsetFactor: -2 }); if (!game) m.map = K.tex(cv); m.name = name; return m; };
  const penguin = id === 'penguin', turtle = id === 'turtle';
  // 몸통·배
  mesh(body, G.s, mb, 0, .7, 0, penguin ? .66 : .6, penguin ? .66 : .6, .56, P + 'torso');
  mesh(body, G.s, mc, 0, .66, .26, penguin ? .48 : .4, penguin ? .5 : .44, .34);
  // 다리·팔
  for (const sd of [-1, 1]) {
    const leg = grp(body, P + (sd < 0 ? 'legL' : 'legR'), sd * .27, .3, .02);
    mesh(leg, G.s, mf, 0, -.15, .07, .21, .15, .27);
    const arm = grp(body, P + (sd < 0 ? 'armL' : 'armR'), sd * (penguin ? .58 : .5), 1.0, .02);
    if (penguin) mesh(arm, G.s, mb, 0, -.26, 0, .11, .34, .2);
    else { mesh(arm, G.s, mb, 0, -.2, 0, .16, .25, .17); mesh(arm, G.ss, mf, 0, -.38, .04, .13, .11, .13); }
  }
  // 머리
  const head = grp(body, P + 'head', 0, penguin ? 1.62 : 1.74, 0), hs = d.head || [1.08, .97, 1.02];
  const H = mesh(head, G.s, mb, 0, 0, 0, .84 * hs[0], .84 * hs[1], .84 * hs[2], P + 'skull');
  const eyeL = faceMat(drawEye('open', d.iris), P + 'eyeL_mat', 1), eyeR = faceMat(drawEye('open', d.iris), P + 'eyeR_mat', 1);
  const ex = id === 'otter' || id === 'hamster' ? .34 : .36;
  patch(H, eyeL, -ex, -.1, .48, .62, P + 'eyeL'); patch(H, eyeR, ex, -.1, .48, .62, P + 'eyeR');
  const blush = faceMat(drawBlush(), P + 'blush_mat', 0); patch(H, blush, -.7, -.38, .46, .32, P + 'blushL'); patch(H, blush, .7, -.38, .46, .32, P + 'blushR');
  const mouth = faceMat(drawMouthPet(d.mouth), P + 'mouth_mat', .2);
  if (d.muzzle) {
    const mz = mesh(head, G.s, mc, 0, -.36, .63, .3, .21, .21, P + 'muzzle'); patch(mz, mouth, 0, -.4, 1, .8, P + 'mouth', 1.02);
    mesh(head, G.ss, M(d.nose, { clearcoat: 1, roughness: .2 }), 0, -.25, .83, .085, .065, .06, P + 'nose');
  } else if (penguin) {
    mesh(head, G.s, mc, 0, -.15, .38, .6, .55, .5);   // 하얀 얼굴
    const bk = mesh(head, G.cone, M(d.accent, { roughness: .4 }), 0, -.24, .86, .12, .2, .12, P + 'beak'); bk.rotation.x = Math.PI / 2;
    patch(H, mouth, 0, -.5, .36, .24, P + 'mouth');
  } else patch(H, mouth, 0, -.42, .42, .3, P + 'mouth');
  const ear = (sd, build) => { const e = grp(head, P + (sd < 0 ? 'earL' : 'earR')); build(e); return e; };
  const tail = grp(body, P + 'tail', 0, .52, -.5);
  // ---------- 종마다 다른 모습 ----------
  if (id === 'kitten') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .46, .6, -.05); e.rotation.z = -sd * .25; mesh(e, G.cone, mb, 0, .2, 0, .25, .44, .14); mesh(e, G.cone, ma, 0, .17, .06, .14, .3, .06); });
    for (const [x, r] of [[0, 0], [-.17, .2], [.17, -.2]]) { const s = mesh(head, G.ss, M('#F2A55A'), x, .7, .3, .05, .14, .04); s.rotation.z = r; s.rotation.x = -.4; }
    for (const sd of [-1, 1]) for (const k of [0, 1]) { const w = mesh(head, G.c, M('#7A6070'), sd * .58, -.3 - k * .07, .45, .008, .32, .008); w.rotation.z = sd * (Math.PI / 2 + (k ? -.15 : .15)); }
    mesh(tail, G.c, mb, .12, .18, -.05, .07, .42, .07).rotation.z = -.7; mesh(tail, G.s, mc, .3, .38, -.06, .1, .1, .1);
  }
  if (id === 'puppy') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .62, .38, .02); e.rotation.z = sd * .15; mesh(e, G.s, ma, 0, -.32, 0, .2, .4, .12); });
    mesh(head, G.s, M('#E8B77E'), .3, .14, .52, .2, .2, .1);   // 눈 무늬
    for (const [x, y, r] of [[-.08, .02, .08], [.06, .05, .09], [0, .1, .07]]) mesh(head, G.ss, M('#FFF3DF'), x, .78 + y, .1, r, r, r);
    mesh(tail, G.s, mb, 0, .1, -.08, .12, .18, .12); mesh(tail, G.s, mc, 0, .26, -.14, .09, .09, .09);
  }
  if (id === 'otter') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .74, .3, -.05); mesh(e, G.s, mb, 0, 0, 0, .12, .12, .08); mesh(e, G.ss, M('#7A5638'), 0, 0, .05, .07, .07, .03); });
    for (const sd of [-1, 1]) mesh(head, G.s, mc, sd * .3, -.28, .5, .3, .24, .26);
    for (const sd of [-1, 1]) for (const k of [0, 1]) { const w = mesh(head, G.c, M('#5A4030'), sd * .62, -.32 - k * .07, .45, .008, .36, .008); w.rotation.z = sd * (Math.PI / 2 + (k ? -.12 : .12)); }
    const sh = mesh(body, G.s, M(d.accent, { roughness: .35 }), 0, .62, .52, .18, .15, .06, P + 'shell');
    for (const k of [-1, 0, 1]) mesh(body, G.c, M('#E88AA0'), k * .05, .62, .58, .008, .2, .008).rotation.z = k * .35;
    mesh(tail, G.s, M('#A0754F'), 0, -.2, -.2, .16, .08, .34);
  }
  if (id === 'bunny') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .27, .6, -.06); e.rotation.z = -sd * .14; mesh(e, G.s, mb, 0, .4, 0, .18, .46, .12); mesh(e, G.s, ma, 0, .42, .07, .1, .34, .06); mesh(e, G.s, M('#9EE6D4'), 0, .82, 0, .14, .13, .1); });
    for (const [x, y, z, r] of [[-.18, .66, .3, .15], [.02, .74, .34, .14], [.2, .66, .32, .13], [-.5, .1, -.1, .2], [.5, .1, -.1, .2]]) mesh(head, G.s, mb, x, y, z, r, r * .9, r);   // 구름 털
    mesh(tail, G.s, M('#FFFFFF', { roughness: .9, clearcoat: 0 }), 0, .02, -.05, .2, .2, .2);
  }
  if (id === 'hamster') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .44, .62, -.06); mesh(e, G.s, mb, 0, 0, 0, .16, .16, .1); mesh(e, G.ss, ma, 0, 0, .07, .1, .1, .04); });
    for (const sd of [-1, 1]) mesh(head, G.s, mc, sd * .55, -.3, .3, .3, .27, .27);   // 볼주머니
    for (const [x, r] of [[-.14, -.4], [0, 0], [.14, .4]]) { const s = mesh(head, G.ss, M('#B88A6A'), x, .76, .1, .06, .04, .05); s.rotation.y = r; }
    mesh(head, G.ss, M('#FF9EB0'), 0, -.2, .8, .06, .045, .04, P + 'nose');
    mesh(tail, G.s, mb, 0, 0, 0, .09, .09, .09);
  }
  if (penguin) {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .2, .7, 0); });   // 귀 없음(관절 자리만)
    const tf = mesh(head, G.cone, mb, .04, .84, 0, .08, .2, .08); tf.rotation.z = .35;
    mesh(tail, G.cone, mb, 0, -.15, -.05, .12, .18, .06).rotation.x = -1.2;
  }
  if (id === 'dragon') {
    for (let i = 0; i < 3; i++) mesh(body, G.ss, mc, 0, .5 + i * .16, .55 - Math.abs(i - 1) * .02, .3 - Math.abs(i - 1) * .04, .035, .06);
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .32, .62, -.02); e.rotation.z = -sd * .3; mesh(e, G.s, M('#FFD36E', { metalness: .25, roughness: .3 }), 0, 0, 0, .1, .17, .1); });
    for (let i = 0; i < 4; i++) mesh(head, G.ss, M('#FFD36E', { metalness: .2 }), 0, .72 - i * .2, -.3 - i * .14, .08 - i * .01, .1 - i * .01, .08);
    const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.bezierCurveTo(.3, .5, .9, .7, 1.1, .45); ws.quadraticCurveTo(.95, .3, .82, .32); ws.quadraticCurveTo(.78, .12, .6, .14); ws.quadraticCurveTo(.52, -.04, .34, 0); ws.quadraticCurveTo(.2, -.1, 0, 0);
    const wg = new THREE.ExtrudeGeometry(ws, { depth: .03, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 2 }), wm = M(d.accent, { roughness: .3 });
    for (const sd of [-1, 1]) { const w = grp(body, P + (sd < 0 ? 'wingL' : 'wingR'), sd * .2, 1.1, -.42); w.rotation.y = sd * -.5; mesh(w, wg, wm, 0, 0, 0, sd * .62, .62, .62); }
    [[.27, 0, 0, 0], [.22, .02, .1, -.3], [.17, .06, .2, -.52]].forEach(([r, x, y, z]) => mesh(tail, G.s, mb, x, y, z, r, r, r));
    mesh(tail, K.STAR, M('#FFE27A', { emissive: '#FFB800', emissiveIntensity: .5, roughness: .3 }), .1, .34, -.74, .12, .12, .12);
  }
  if (id === 'squirrel') {
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .34, .64, 0); e.rotation.z = -sd * .25; mesh(e, G.s, mb, 0, .1, 0, .11, .19, .08); mesh(e, G.ss, M('#E9A066'), 0, .27, 0, .05, .08, .04); });
    mesh(head, G.s, M('#A86E43', { roughness: .6 }), 0, .4, -.02, .76, .4, .76);   // 도토리 모자
    mesh(head, G.c, M('#8A5530'), 0, .84, -.02, .04, .14, .04);
    [[.24, 0, 0, 0], [.32, .1, .3, -.25], [.36, .15, .66, -.36], [.3, .1, 1.0, -.28]].forEach(([r, x, y, z], i) => mesh(tail, G.s, i === 3 ? mc : ma, x, y, z, r, r, r * .9));
  }
  if (id === 'fox') {
    for (const sd of [-1, 1]) mesh(head, G.s, mc, sd * .3, -.26, .46, .36, .28, .32);
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .44, .58, -.04); e.rotation.z = -sd * .28; mesh(e, G.cone, mb, 0, .26, 0, .27, .58, .14); mesh(e, G.cone, mc, 0, .22, .06, .16, .4, .06); mesh(e, G.cone, ma, 0, .47, 0, .12, .18, .09); });
    const hm = M('#7FE0C2', { roughness: .35 });
    mesh(head, new THREE.TorusGeometry(.86, .05, 8, 24, Math.PI), hm, 0, .05, 0);
    for (const sd of [-1, 1]) { const cup = mesh(head, G.c, hm, sd * .86, 0, 0, .16, .14, .16); cup.rotation.z = Math.PI / 2; }
    [[.26, 0, 0, -.1], [.36, .1, .25, -.4], [.42, .2, .6, -.6], [.34, .26, .95, -.62]].forEach(([r, x, y, z], i) => mesh(tail, G.s, i === 3 ? mc : mb, x, y, z, r, r * 1.05, r));
  }
  if (id === 'sheep') {
    const wool = M('#FFFFFF', { roughness: .9, clearcoat: 0 });
    for (const [x, y, z, r] of [[-.5, .3, -.1, .3], [.5, .3, -.1, .3], [-.3, .62, -.06, .3], [.3, .62, -.06, .3], [0, .74, -.02, .32], [0, .4, -.42, .4]]) mesh(head, G.s, wool, x, y, z, r, r * .92, r);
    for (const [x, y, z, r] of [[0, .78, -.1, .42], [-.4, .7, .05, .26], [.4, .7, .05, .26], [-.3, .45, .2, .22], [.3, .45, .2, .22], [0, .95, .05, .24]]) mesh(body, G.s, wool, x, y, z, r, r * .92, r);
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .66, .05, .1); e.rotation.z = sd * .4; mesh(e, G.s, mb, sd * .12, 0, 0, .17, .08, .1); });
    for (const sd of [-1, 1]) { const h = mesh(head, new THREE.TorusGeometry(.11, .045, 8, 16, Math.PI * 1.5), M('#FFF1C9'), sd * .5, .48, .1); h.rotation.y = sd * 1.2; }
    mesh(tail, G.s, wool, 0, 0, 0, .14, .14, .14);
  }
  if (turtle) {
    mesh(body, G.s, ma, 0, .78, -.22, .64, .56, .5, P + 'shell');
    for (const [x, y] of [[0, 1.14], [-.32, .96], [.32, .96], [-.44, .64], [.44, .64], [0, .76]]) mesh(body, G.s, M('#4A8A42', { roughness: .5 }), x, y, -.66 + Math.abs(x) * .3, .14, .13, .05);
    for (const sd of [-1, 1]) ear(sd, e => { e.position.set(sd * .4, .55, 0); });   // 귀 없음
    mesh(head, G.ss, M('#7CC860'), 0, .78, .1, .1, .05, .1);   // 새싹 같은 정수리
    mesh(tail, G.cone, mb, 0, -.15, -.1, .08, .16, .08).rotation.x = -1.2;
  }
  root.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  return root;
}
// 그림용(render) 펫에 표정 넣기
function critterFace(root, id, eye, mouth, K) {
  const d = PETS[id], f = n => root.getObjectByName(id + '_' + n);
  f('eyeL').material.map = K.tex(drawEye(eye, d.iris)); f('eyeR').material.map = K.tex(drawEye(eye, d.iris)); f('mouth').material.map = K.tex(drawMouthPet(mouth || d.mouth));
  for (const n of ['eyeL', 'eyeR', 'mouth']) f(n).material.needsUpdate = true;
}
