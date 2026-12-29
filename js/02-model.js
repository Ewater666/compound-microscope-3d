/* ============================================================
 * 02-model.js — 显微镜建模：材质 / 几何 / 部件注册
 * 尺寸单位 mm，光轴 = 过原点竖直线 (x=0,z=0)
 * 拆解走廊经过碰撞校核：物镜扇形外摆(r≥24)、载玻片窄边抬起、
 * 载物台前抽、聚光器/照明器分道释放
 * ============================================================ */

/* ---------- 共享材质 ---------- */
const TEX = {};
function initTextures() {
  TEX.powder = powderRoughness(256, 7);
  TEX.powder2 = powderRoughness(256, 19);
  TEX.knurl = knurlBump(256, 34);
  TEX.knurlFine = knurlBump(128, 52);
  TEX.rubber = rubberBump(128);
}
const MAT = {};
function initMaterials() {
  MAT.body = new THREE.MeshStandardMaterial({
    color: 0x39414f, roughness: 0.52, metalness: 0.55,
    roughnessMap: TEX.powder, bumpMap: TEX.powder, bumpScale: 0.12,
  });
  MAT.bodyDark = new THREE.MeshStandardMaterial({
    color: 0x1a1e26, roughness: 0.5, metalness: 0.5,
    roughnessMap: TEX.powder2, bumpMap: TEX.powder2, bumpScale: 0.1,
  });
  MAT.stageCoat = new THREE.MeshStandardMaterial({
    color: 0x121419, roughness: 0.42, metalness: 0.45,
    roughnessMap: TEX.powder2, bumpMap: TEX.powder2, bumpScale: 0.08,
  });
  MAT.chrome = new THREE.MeshStandardMaterial({ color: 0xd9dee4, roughness: 0.13, metalness: 1.0 });
  MAT.chromeDark = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.22, metalness: 1.0 });
  MAT.steel = new THREE.MeshStandardMaterial({ color: 0x99a1a9, roughness: 0.3, metalness: 1.0 });
  MAT.steelDark = new THREE.MeshStandardMaterial({ color: 0x565d66, roughness: 0.42, metalness: 0.9 });
  MAT.brass = new THREE.MeshStandardMaterial({ color: 0xb28a3d, roughness: 0.34, metalness: 1.0 });
  MAT.brassBright = new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.26, metalness: 1.0 });
  MAT.rubber = new THREE.MeshStandardMaterial({
    color: 0x131418, roughness: 0.94, metalness: 0.05,
    bumpMap: TEX.rubber, bumpScale: 0.25,
  });
  MAT.glass = new THREE.MeshPhysicalMaterial({
    color: 0xf2fbf4, transmission: 0.92, thickness: 2.5, roughness: 0.05, metalness: 0,
    ior: 1.52, iridescence: 0.35, iridescenceIOR: 1.3, envMapIntensity: 1.25,
    transparent: true, opacity: 0.96, clearcoat: 0.6, clearcoatRoughness: 0.1,
  });
  MAT.glassFlat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8f6, transmission: 0.85, thickness: 1.2, roughness: 0.08, metalness: 0,
    ior: 1.5, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
  });
  MAT.prismGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd9f2e2, transmission: 0.85, thickness: 4, roughness: 0.04,
    ior: 1.55, iridescence: 0.5, envMapIntensity: 1.3, transparent: true, opacity: 0.95,
    clearcoat: 0.8, clearcoatRoughness: 0.05, side: THREE.DoubleSide,
  });
  MAT.slideGlass = new THREE.MeshPhysicalMaterial({
    color: 0xf6f9f7, transmission: 0.9, thickness: 1.0, roughness: 0.03, metalness: 0,
    ior: 1.5, transparent: true, opacity: 0.92,
  });
  MAT.panel = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.38, metalness: 0.4 });
  MAT.seam = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.6, metalness: 0.4 });
}

/* ---------- 几何小工具 ---------- */
function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function roundedBoxGeo(w, h, d, r, bevel = 1.2) {
  const rr = Math.min(r, w / 2 - 1, h / 2 - 1);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w - bevel * 2, h - bevel * 2, Math.max(1, rr)), {
    depth: Math.max(1, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 10,
  });
  geo.translate(0, 0, -d / 2 + bevel);
  return geo;
}
function gearGeo(radius, teeth, thickness, inner = 0) {
  const shape = new THREE.Shape();
  const rOut = radius, rIn = radius * 0.86;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = a0 + (Math.PI * 2 / teeth) * 0.38;
    const a2 = a0 + (Math.PI * 2 / teeth) * 0.5;
    const a3 = a0 + (Math.PI * 2 / teeth) * 0.88;
    if (i === 0) shape.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
    shape.lineTo(Math.cos(a0) * rOut, Math.sin(a0) * rOut);
    shape.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
    shape.lineTo(Math.cos(a2) * rIn, Math.sin(a2) * rIn);
    shape.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
  }
  shape.closePath();
  if (inner > 0) {
    const hole = new THREE.Path(); hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}
function screwMesh(scale = 1) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.7, 16), MAT.steelDark);
  head.rotation.x = Math.PI / 2;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.55), MAT.seam);
  slot.position.z = 0.9;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.2, 10), MAT.steelDark);
  shaft.rotation.x = Math.PI / 2; shaft.position.z = -1.6;
  g.add(head, slot, shaft);
  g.scale.setScalar(scale);
  return g;
}
function springMesh(coils = 7, radius = 2.6, height = 12, wireR = 0.55) {
  const pts = [];
  for (let i = 0; i <= coils * 12; i++) {
    const t = i / (coils * 12);
    const a = t * coils * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.Mesh(new THREE.TubeGeometry(curve, coils * 14, wireR, 6, false), MAT.steel);
}

/* ---------- 部件注册 ---------- */
const scopeRoot = new THREE.Group();
function registerPart(id, name, desc, group, opts = {}) {
  group.updateMatrixWorld(true);
  const entry = {
    id, name, desc, group,
    homePos: group.position.clone(),
    homeQuat: group.quaternion.clone(),
    ex: opts.ex || null,
    anchor: opts.anchor || group,
    labelOffset: opts.labelOffset || new THREE.Vector3(0, 0, 0),
    interactive: opts.interactive || null,
    descShown: true,
  };
  APP.parts[id] = entry;
  APP.partList.push(entry);
  if (opts.pickable !== false) {
    group.traverse(o => {
      if (o.isMesh) {
        o.userData.partId = id;
        APP.pickables.push(o);
        if (entry.interactive) APP.interactives[o.uuid] = { ...entry.interactive, partId: id, mesh: o };
      }
    });
  }
  return entry;
}
const _origMatStore = new Map();
function highlightPart(partId, on) {
  const entry = APP.parts[partId];
  if (!entry) return;
  entry.group.traverse(o => {
    if (!o.isMesh) return;
    if (on) {
      if (!_origMatStore.has(o)) {
        const m = o.material.clone();
        // 仅对支持 emissive 的材质（Lambert/Phong/Standard/Physical/Toon）加自发光；
        // MeshBasicMaterial 等的着色器没有 emissive uniform，写入会让 three 的
        // refreshUniformsCommon 每帧抛 TypeError（r.emissive 存在但 uniform 缺失）
        if (m.emissive && m.emissive.isColor) {
          m.emissive = new THREE.Color(0x2fb59f);
          if (m.emissiveIntensity !== undefined) m.emissiveIntensity = 0.35;
        } else if (m.color && m.color.isColor) {
          m.color = m.color.clone().lerp(new THREE.Color(0x2fb59f), 0.4);
        }
        _origMatStore.set(o, o.material);
        o.userData._hl = m;
      }
      o.material = o.userData._hl;
    } else if (_origMatStore.has(o)) {
      o.material = _origMatStore.get(o);
    }
  });
}
function clearAllHighlights() {
  for (const [o, m] of _origMatStore) o.material = m;
}

/* ============================================================
 * 建模主流程
 * ============================================================ */
let stageAssembly, slideGroup, noseMount, noseGroup, condenserGroup, irisGroup, headGroup;
let knobCoarseGroup, knobFineGroup, pinionGroup;
let illumGroup;
let eyeWrapL, eyeWrapR;
let objectiveWraps = [];
let ledMesh, powerLedMesh, slideSpecimenPlane, brightnessKnobGroup, slideGlassMesh;
const OBJ_I = { noseY: 178, r: 30, h0: 7, tilt: 16 * DEG };

function buildMicroscope() {
  scene.add(scopeRoot);
  buildBaseAndArm();
  buildHead();
  registerEyepieces();
  buildNosepiece();
  buildStageAndSlide();
  buildCondenser();
  buildIlluminator();
  buildScrewsAndDetails();
  captureHomes();
}

/* ---------- 底座 + 镜臂 + 调焦机构 ---------- */
function buildBaseAndArm() {
  const base = new THREE.Group();
  const baseBody = new THREE.Mesh(roundedBoxGeo(196, 40, 316, 26), MAT.body);
  baseBody.position.set(0, 22, 6);
  baseBody.castShadow = baseBody.receiveShadow = true;
  const slope = new THREE.Mesh(roundedBoxGeo(150, 14, 96, 8), MAT.bodyDark);
  slope.position.set(0, 38, 112);
  slope.rotation.x = -0.42;
  slope.castShadow = true;
  base.add(baseBody, slope);

  // 电源控制面板
  const panel = new THREE.Group();
  const plate = new THREE.Mesh(roundedBoxGeo(118, 9, 64, 5), MAT.panel);
  plate.rotation.x = -0.42;
  const illText = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 14),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(textTexture('ILLUMINATOR', { w: 512, h: 128, font: '600 52px "Segoe UI"', color: '#93a9c0' })),
      transparent: true,
    })
  );
  illText.rotation.x = -0.42;
  illText.position.set(-24, 5.6, -12);
  panel.add(plate, illText);

  // 电源按钮（可点击）
  const powerBtn = new THREE.Group();
  const pRing = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 2.2, 24), MAT.steelDark);
  pRing.rotation.x = -0.42;
  const pCap = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 2.8, 24), MAT.bodyDark.clone());
  pCap.rotation.x = -0.42;
  pCap.position.y = 1.6;
  powerLedMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x113322, emissive: 0x36ff9a, emissiveIntensity: 1.8, roughness: 0.4 })
  );
  powerLedMesh.position.set(0, 3.4, 0);
  powerBtn.add(pRing, pCap, powerLedMesh);
  powerBtn.position.set(32, 4.4, 8);
  panel.add(powerBtn);
  powerBtn.traverse(o => {
    if (o.isMesh) { o.userData.partId = 'panel'; APP.pickables.push(o); APP.interactives[o.uuid] = { type: 'power', partId: 'panel', mesh: o }; }
  });

  // 亮度旋钮（可拖拽）
  brightnessKnobGroup = new THREE.Group();
  const bKnob = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 5.5, 24), MAT.bodyDark.clone());
  bKnob.material.bumpMap = TEX.knurlFine; bKnob.material.bumpScale = 0.3;
  bKnob.rotation.x = -0.42;
  const bMark = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 8.5), MAT.chrome);
  bMark.position.set(0, 2.6, 2.5); bMark.rotation.x = -0.42;
  brightnessKnobGroup.add(bKnob, bMark);
  brightnessKnobGroup.position.set(0, 4.4, 26);
  panel.add(brightnessKnobGroup);
  brightnessKnobGroup.traverse(o => {
    if (o.isMesh) { o.userData.partId = 'panel'; APP.pickables.push(o); APP.interactives[o.uuid] = { type: 'brightness', partId: 'panel', mesh: o }; }
  });

  panel.position.set(0, 41, 128);
  base.add(panel);

  // 防滑脚垫 ×4
  [[-78, -122], [78, -122], [-78, 130], [78, 130]].forEach(([x, z]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 7, 20), MAT.rubber);
    foot.position.set(x, 3.5, z);
    base.add(foot);
  });
  scopeRoot.add(base);
  registerPart('base', '配重底座', '铸铁配重底盘 · 防滑橡胶脚垫', base, { ex: null });
  registerPart('panel', '电源面板', '照明开关 · 亮度旋钮 · 指示灯', panel, { ex: null });

  // 镜臂
  const arm = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 30, -92),
    new THREE.Vector3(0, 120, -108),
    new THREE.Vector3(0, 230, -86),
    new THREE.Vector3(0, 302, -52),
    new THREE.Vector3(0, 318, -38),
  ]);
  const armTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 19, 18, false), MAT.body);
  armTube.scale.z = 0.82;
  armTube.castShadow = true;
  const spine = new THREE.Mesh(roundedBoxGeo(34, 320, 30, 10), MAT.body);
  spine.position.set(0, 172, -98);
  spine.castShadow = true;
  arm.add(armTube, spine);
  const seam1 = new THREE.Mesh(new THREE.TorusGeometry(19.4, 0.8, 8, 40), MAT.seam);
  seam1.rotation.y = Math.PI / 2; seam1.scale.z = 0.82; seam1.position.set(0, 180, -98);
  const seam2 = new THREE.Mesh(new THREE.TorusGeometry(19.4, 0.8, 8, 40), MAT.seam);
  seam2.rotation.y = Math.PI / 2; seam2.scale.z = 0.82; seam2.position.set(0, 120, -88);
  arm.add(seam1, seam2);
  scopeRoot.add(arm);
  registerPart('arm', '镜臂', '承载光学系统与调焦机构', arm, { ex: null });

  /* 同轴粗/微调焦钮 */
  const KY = 168, KZ = -84;
  knobCoarseGroup = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 26, 20), MAT.chromeDark);
  shaft.rotation.z = Math.PI / 2; shaft.position.x = 6;
  const coarseDisc = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 13, 40), MAT.body.clone());
  coarseDisc.rotation.z = Math.PI / 2; coarseDisc.position.x = 25;
  coarseDisc.castShadow = true;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(31.5, 31.5, 7, 40), MAT.rubber.clone());
  grip.material.bumpMap = TEX.knurl; grip.material.bumpScale = 0.5;
  grip.rotation.z = Math.PI / 2; grip.position.x = 25;
  const capC = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 2.4, 32), MAT.chromeDark);
  capC.rotation.z = Math.PI / 2; capC.position.x = 32.6;
  knobCoarseGroup.add(shaft, coarseDisc, grip, capC);
  knobCoarseGroup.position.set(24, KY, KZ);
  scopeRoot.add(knobCoarseGroup);
  registerPart('knobCoarse', '粗调焦钮', '同轴粗调 · 橡胶握持圈', knobCoarseGroup, {
    interactive: { type: 'knobCoarse' },
    ex: { t0: 0.86, t1: 0.97, dir: new THREE.Vector3(1, 0, 0), dist: 55 },
  });

  knobFineGroup = new THREE.Group();
  const fineDisc = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 11, 32), MAT.bodyDark.clone());
  fineDisc.rotation.z = Math.PI / 2; fineDisc.position.x = 13;
  const fineGrip = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 6, 32), MAT.rubber.clone());
  fineGrip.material.bumpMap = TEX.knurlFine; fineGrip.material.bumpScale = 0.4;
  fineGrip.rotation.z = Math.PI / 2; fineGrip.position.x = 13;
  const capF = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 2.2, 24), MAT.chromeDark);
  capF.rotation.z = Math.PI / 2; capF.position.x = 19.6;
  knobFineGroup.add(fineDisc, fineGrip, capF);
  knobFineGroup.position.set(24, KY, KZ);
  scopeRoot.add(knobFineGroup);
  registerPart('knobFine', '微调焦钮', '同轴微调 · 黄铜齿轮驱动', knobFineGroup, {
    interactive: { type: 'knobFine' },
    ex: { t0: 0.88, t1: 0.99, dir: new THREE.Vector3(1, 0, 0), dist: 74 },
  });

  // 黄铜齿轴
  pinionGroup = new THREE.Group();
  const pinion = new THREE.Mesh(gearGeo(10, 16, 7, 3), MAT.brassBright);
  pinion.rotation.z = Math.PI / 2;
  pinion.castShadow = true;
  const pinHub = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 10, 12), MAT.steelDark);
  pinHub.rotation.z = Math.PI / 2;
  pinionGroup.add(pinion, pinHub);
  pinionGroup.position.set(44, KY, -84);
  scopeRoot.add(pinionGroup);
  registerPart('pinion', '调焦齿轮', '黄铜齿轴 · 与齿条啮合', pinionGroup, {
    ex: { t0: 0.84, t1: 0.94, dir: new THREE.Vector3(1, 0.12, -0.05), dist: 46 },
  });
}

/* ---------- 双目镜筒头部 ---------- */
function buildHead() {
  headGroup = new THREE.Group();
  const shell = new THREE.Mesh(roundedBoxGeo(84, 46, 66, 14), MAT.bodyDark);
  shell.castShadow = true;
  const topCap = new THREE.Mesh(roundedBoxGeo(76, 10, 58, 10), MAT.body);
  topCap.position.y = 25;
  const seamH = new THREE.Mesh(new THREE.BoxGeometry(85, 1, 67), MAT.seam);
  seamH.position.y = 0.4;
  headGroup.add(shell, topCap, seamH);
  headGroup.position.set(0, 318, -38);

  // 中央竖直镜筒（连接转换器）
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 14.5, 120, 28), MAT.bodyDark);
  tube.position.set(0, -76, -24);
  tube.rotation.x = 0.18;
  tube.castShadow = true;
  headGroup.add(tube);
  scopeRoot.add(headGroup);
  registerPart('head', '双目镜筒', '30° 倾斜双目观察头', headGroup, { ex: null });

  // 双目棱镜（独立部件，拆解时向后滑出）
  const prism = new THREE.Group();
  const prismHousing = new THREE.Mesh(roundedBoxGeo(46, 30, 36, 6), MAT.steelDark);
  const triShape = new THREE.Shape();
  triShape.moveTo(-11, -9); triShape.lineTo(11, -9); triShape.lineTo(0, 10); triShape.closePath();
  const prismGeo = new THREE.ExtrudeGeometry(triShape, { depth: 22, bevelEnabled: false });
  prismGeo.translate(0, 0, -11);
  const p1 = new THREE.Mesh(prismGeo, MAT.prismGlass);
  p1.position.set(-9, 2, 0);
  const p2 = new THREE.Mesh(prismGeo, MAT.prismGlass);
  p2.position.set(9, 2, 0);
  prism.add(prismHousing, p1, p2);
  prism.position.set(0, 324, -46);
  prism.rotation.z = 0.5;
  scopeRoot.add(prism);
  registerPart('prism', '双目棱镜', '分光棱镜 · 单路光分为双目', prism, {
    ex: { t0: 0.80, t1: 0.92, dir: new THREE.Vector3(0, 0.32, -1), dist: 120 },
  });

  // 筒镜（内部透镜组）
  const tubeLens = new THREE.Group();
  const lensSleeve = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 26, 24), MAT.chromeDark);
  const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 2.4, 24), MAT.glass);
  lensGlass.position.y = 6;
  tubeLens.add(lensSleeve, lensGlass);
  tubeLens.position.set(0, 268, -18);
  scopeRoot.add(tubeLens);
  registerPart('tubeLens', '筒镜透镜', '无限远校正筒镜', tubeLens, {
    ex: { t0: 0.70, t1: 0.80, dir: new THREE.Vector3(0, 1, 0), dist: 150 },
  });

  eyeWrapL = buildEyepieceAssembly(-1);
  eyeWrapR = buildEyepieceAssembly(1);
}
function buildEyepieceAssembly(side) {
  const tilt = 32 * DEG;
  const wrap = new THREE.Group();
  wrap.position.set(side * 27, 352, -46);
  wrap.rotation.x = -tilt;

  // 外壳 + 橡胶眼罩 + 屈光度环
  const holder = new THREE.Group();
  const shell = new THREE.Group();
  const tubeOuter = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.5, 30, 26), MAT.bodyDark);
  const eyeCup = new THREE.Mesh(
    (() => {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        pts.push(new THREE.Vector2(13 + t * 4.5, t * 13));
      }
      pts.push(new THREE.Vector2(18.2, 13.8));
      return new THREE.LatheGeometry(pts, 26);
    })(),
    MAT.rubber
  );
  const ringSeam = new THREE.Mesh(new THREE.TorusGeometry(13.6, 0.7, 8, 30), MAT.seam);
  ringSeam.rotation.x = Math.PI / 2;
  shell.add(tubeOuter, eyeCup, ringSeam);
  shell.position.y = 12;
  eyeCup.position.y = 21;

  const diopter = new THREE.Group();
  const dRing = new THREE.Mesh(new THREE.CylinderGeometry(14.6, 14.6, 9, 30), MAT.bodyDark.clone());
  dRing.material.bumpMap = TEX.knurlFine; dRing.material.bumpScale = 0.45;
  dRing.material.roughnessMap = TEX.knurlFine;
  const dMark = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 10.5), MAT.chrome);
  dMark.position.set(0, 0, 6.5);
  diopter.add(dRing, dMark);
  diopter.position.y = 3;

  holder.add(shell, diopter);

  // 内部透镜（wrap 直属，独立爆炸位移）
  const eyeLens = new THREE.Group();
  const elGlass = new THREE.Mesh(new THREE.SphereGeometry(9, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2.4), MAT.glass);
  elGlass.rotation.x = Math.PI; elGlass.scale.set(1, -0.5, 1);
  const elSeat = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 4, 22), MAT.chromeDark);
  elSeat.position.y = 2.6;
  eyeLens.add(elGlass, elSeat);
  eyeLens.position.y = 30;

  const fieldLens = new THREE.Group();
  const flGlass = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.5, 2.6, 24), MAT.glass);
  const flSeat = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 4, 22), MAT.chromeDark);
  flSeat.position.y = -3.2;
  fieldLens.add(flGlass, flSeat);
  fieldLens.position.y = 8;

  wrap.add(holder, eyeLens, fieldLens);
  scopeRoot.add(wrap);
  return { wrap, shell, diopter, eyeLens, fieldLens };
}
function registerEyepieces() {
  [[eyeWrapL, 'L'], [eyeWrapR, 'R']].forEach(([parts, s]) => {
    const { wrap, shell, diopter, eyeLens, fieldLens } = parts;
    const dir = new THREE.Vector3(0, 1, 0).applyQuaternion(wrap.quaternion);
    registerPart('eyepiece' + s, '目镜 ' + (s === 'L' ? '左' : '右'), 'WH 10× 广角 · 橡胶眼罩', shell, {
      anchor: shell, labelOffset: new THREE.Vector3(0, 20, 0),
      interactive: { type: 'eyepiece' },
      ex: { t0: 0.76, t1: 0.88, dir, dist: 215 },
    });
    registerPart('eyeLens' + s, '接目镜', '目镜前组透镜', eyeLens, {
      ex: { t0: 0.68, t1: 0.78, dir, dist: 120 },
    });
    registerPart('fieldLens' + s, '场镜', '目镜视场透镜', fieldLens, {
      ex: { t0: 0.72, t1: 0.82, dir, dist: 88 },
    });
    registerPart('diopter' + s, '屈光度环', '转动补偿双眼视力差', diopter, {
      interactive: { type: 'diopter', side: s },
    });
  });
}

/* ---------- 物镜转换器（精确光轴对齐） ---------- */
function buildNosepiece() {
  noseMount = new THREE.Group();
  const qM = new THREE.Quaternion().setFromEuler(new THREE.Euler(-OBJ_I.tilt, 0, 0));
  // 关键数学：使任意卡位转到工作位时，物镜轴线严格落在光轴上
  // noseMount.position = -(qM·p0)(xz)，y 补偿到 noseY
  const p0 = new THREE.Vector3(0, OBJ_I.h0, OBJ_I.r);
  const p0w = p0.clone().applyQuaternion(qM);
  noseMount.position.set(-p0w.x, OBJ_I.noseY - p0w.y, -p0w.z);
  noseMount.quaternion.copy(qM);

  noseGroup = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(38, 34, 11, 44), MAT.bodyDark.clone());
  disc.castShadow = true;
  const discEdge = new THREE.Mesh(new THREE.TorusGeometry(36.2, 2.0, 10, 48), MAT.body.clone());
  discEdge.rotation.x = Math.PI / 2; discEdge.position.y = -3;
  const hubCone = new THREE.Mesh(new THREE.CylinderGeometry(12, 19, 12, 30), MAT.bodyDark.clone());
  hubCone.position.y = 10;
  const hubTop = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 6, 24), MAT.chromeDark);
  hubTop.position.y = 18;
  noseGroup.add(disc, discEdge, hubCone, hubTop);

  // 定位钢珠 + 弹簧（内部机构）
  const detent = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), MAT.chrome);
  ball.position.y = -7;
  const spring = springMesh(6, 2.0, 10, 0.5);
  spring.position.y = -14;
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 4, 12), MAT.steelDark);
  seat.position.y = -20;
  detent.add(ball, spring, seat);
  detent.position.set(0, 4, 24);
  noseGroup.add(detent);

  noseMount.add(noseGroup);
  scopeRoot.add(noseMount);

  registerPart('nosepiece', '物镜转换器', '四孔转换盘 · 钢珠定位', noseGroup, {
    anchor: noseGroup, interactive: { type: 'nosepiece' },
    ex: { t0: 0.90, t1: 1.0, dir: new THREE.Vector3(0, -0.85, 0.52), dist: 70 },
  });

  // 光轴方向（挂载局部系）
  const A_local = new THREE.Vector3(0, -1, 0).applyQuaternion(qM.clone().invert());
  objectiveWraps = [];
  for (let i = 0; i < 4; i++) {
    const th = i * 90 * DEG;
    const pos = p0.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), th);
    const dir = A_local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), th);
    const wrap = new THREE.Group();
    wrap.position.copy(pos);
    wrap.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
    wrap.userData.homePos = pos.clone();
    wrap.userData.homeQuat = wrap.quaternion.clone();
    buildObjective(wrap, i);
    noseGroup.add(wrap);
    objectiveWraps.push({ wrap, index: i, azimuth: th });
    registerPart('obj' + i, OBJECTIVES[i].mag + '× 物镜', 'NA ' + OBJECTIVES[i].na.toFixed(2) + ' 平场消色差', wrap, {
      anchor: wrap, labelOffset: new THREE.Vector3(0, -OBJECTIVES[i].len * 0.6, 0),
      interactive: { type: 'objective', index: i },
    });
  }
  registerPart('detent', '定位钢珠', '卡位钢珠与压缩弹簧', detent, {
    ex: { t0: 0.93, t1: 1.0, dir: new THREE.Vector3(0, -1, 0.3), dist: 42 },
  });
}
function buildObjective(parent, i) {
  const o = OBJECTIVES[i];
  const g = new THREE.Group();
  const taper = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 6.4, 6, 22), MAT.chromeDark);
  taper.position.y = -3;
  const knurl = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.6, 5, 26), MAT.chrome.clone());
  knurl.material.bumpMap = TEX.knurlFine; knurl.material.bumpScale = 0.4;
  knurl.position.y = -8.2;
  const barrelLen = o.len - 26;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.6, barrelLen, 24), MAT.chrome);
  barrel.position.y = -10.8 - barrelLen / 2;
  barrel.castShadow = true;
  // 印刷标记环（环绕文字 + 色点）
  const labelCanvas = makeCanvas(512, 96);
  const lx = labelCanvas.getContext('2d');
  lx.fillStyle = '#14161b'; lx.fillRect(0, 0, 512, 96);
  lx.font = '600 44px "Segoe UI"';
  lx.fillStyle = '#e8edf4';
  lx.textBaseline = 'middle';
  lx.fillText(o.label, 118, 50);
  lx.fillStyle = o.ring;
  lx.beginPath(); lx.arc(58, 48, 17, 0, 7); lx.fill();
  lx.fillStyle = '#8a94a3';
  lx.font = '400 26px "Segoe UI"';
  lx.fillText('160/-', 320, 50);
  const labelRing = new THREE.Mesh(
    new THREE.CylinderGeometry(6.25, 6.25, 9, 28, 1, true),
    new THREE.MeshStandardMaterial({ map: canvasTexture(labelCanvas), roughness: 0.5, metalness: 0.35 })
  );
  labelRing.position.y = -12 - barrelLen * 0.45;
  // 倍率色环
  const colorRing = new THREE.Mesh(
    new THREE.CylinderGeometry(6.0, 6.0, 3.4, 26),
    new THREE.MeshStandardMaterial({ color: o.color, roughness: 0.4, metalness: 0.3 })
  );
  colorRing.position.y = -12 - barrelLen - 1.8;
  const tipLen = 7;
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(5.2, o.tipR, tipLen, 22), MAT.chromeDark);
  tip.position.y = -12 - barrelLen - 3.4 - tipLen / 2;
  const frontLens = new THREE.Mesh(new THREE.CylinderGeometry(o.tipR - 1.2, o.tipR - 1.8, 1.4, 20), MAT.glass);
  frontLens.position.y = -12 - barrelLen - 3.4 - tipLen - 0.6;
  g.add(taper, knurl, barrel, labelRing, colorRing, tip, frontLens);
  parent.add(g);
  return g;
}

/* ---------- 机械载物台 + 载玻片 ---------- */
function buildStageAndSlide() {
  stageAssembly = new THREE.Group();
  const plate = new THREE.Mesh(roundedBoxGeo(148, 10, 134, 8), MAT.stageCoat);
  plate.castShadow = plate.receiveShadow = true;
  const apertureRing = new THREE.Mesh(new THREE.TorusGeometry(24, 2.2, 10, 40), MAT.seam);
  apertureRing.rotation.x = Math.PI / 2;
  apertureRing.position.y = 5.2;
  plate.add(apertureRing);

  // 顶面刻度
  const sg = makeCanvas(512, 512), sx = sg.getContext('2d');
  sx.fillStyle = '#15171d'; sx.fillRect(0, 0, 512, 512);
  sx.strokeStyle = 'rgba(215,226,238,.72)'; sx.fillStyle = 'rgba(215,226,238,.72)';
  sx.lineWidth = 2;
  for (let i = 0; i <= 20; i++) {
    const p = 40 + i * 21.5;
    sx.beginPath(); sx.moveTo(p, 500); sx.lineTo(p, i % 5 === 0 ? 468 : 484); sx.stroke();
    sx.beginPath(); sx.moveTo(12, p); sx.lineTo(i % 5 === 0 ? 44 : 28, p); sx.stroke();
  }
  sx.font = '500 20px Consolas';
  sx.fillText('10', 30, 460); sx.fillText('20', 137, 460); sx.fillText('30', 243, 460); sx.fillText('40', 349, 460);
  sx.save(); sx.translate(74, 262); sx.rotate(-Math.PI / 2);
  sx.fillText('Y / mm', 0, 0); sx.restore();
  const scalePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(138, 132),
    new THREE.MeshStandardMaterial({ map: canvasTexture(sg), roughness: 0.5, metalness: 0.35 })
  );
  scalePlane.rotation.x = -Math.PI / 2;
  scalePlane.position.y = 5.16;
  plate.add(scalePlane);
  stageAssembly.add(plate);

  // 燕尾导轨座 + 齿条
  const dove = new THREE.Mesh(roundedBoxGeo(24, 34, 120, 4), MAT.bodyDark);
  dove.position.set(40, -20, -8);
  stageAssembly.add(dove);
  const rack = new THREE.Group();
  const rackBar = new THREE.Mesh(new THREE.BoxGeometry(7, 92, 9), MAT.steelDark);
  rack.add(rackBar);
  for (let i = 0; i < 22; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(7, 3.0, 2.2), MAT.brass);
    tooth.position.set(0, -44 + i * 4.2, -5.2);
    rack.add(tooth);
  }
  rack.position.set(40, -60, -48);
  stageAssembly.add(rack);

  stageAssembly.position.set(0, 118, 0);
  scopeRoot.add(stageAssembly);
  registerPart('stage', '机械载物台', 'X-Y 移动台面 · 游标刻度', stageAssembly, {
    interactive: { type: 'stage' },
    ex: { t0: 0.48, t1: 0.66, dir: new THREE.Vector3(0, -0.09, 1), dist: 255 },
  });
  registerPart('rack', '齿条', '与齿轴啮合实现升降', rack, { pickable: false });

  /* 载玻片 + 压片夹 */
  slideGroup = new THREE.Group();
  slideGlassMesh = new THREE.Mesh(new THREE.BoxGeometry(26, 1.1, 76), MAT.slideGlass);
  slideGlassMesh.castShadow = true;
  slideSpecimenPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 64),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.0 })
  );
  slideSpecimenPlane.rotation.x = -Math.PI / 2;
  slideSpecimenPlane.position.y = 0.58;
  const edge = new THREE.Mesh(
    new THREE.BoxGeometry(26.4, 1.15, 76.4),
    new THREE.MeshStandardMaterial({ color: 0xcfe8dd, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.14 })
  );
  slideGroup.add(slideGlassMesh, slideSpecimenPlane, edge);

  const clamp = new THREE.Group();
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 26), MAT.steel);
  c1.position.set(0, 1.6, -28);
  const c1b = new THREE.Mesh(new THREE.BoxGeometry(9, 1.2, 12), MAT.steel);
  c1b.position.set(0, 2.4, -40); c1b.rotation.x = -0.28;
  const c2 = c1.clone(); c2.position.z = 30;
  const c2b = c1b.clone(); c2b.position.z = 42; c2b.rotation.x = 0.28;
  clamp.add(c1, c1b, c2, c2b);
  slideGroup.add(clamp);

  slideGroup.position.set(0, 124, 0);
  // 长边(76)本就沿局部 Z（世界 Z）—— 与拆解走廊兼容
  scopeRoot.add(slideGroup);
  registerPart('slide', '载玻片', '标准玻璃载片 · 生物标本', slideGroup, {
    interactive: { type: 'slide' },
    ex: { path: slideExplodePath },
  });
  registerPart('clamp', '载玻片夹', '弹簧压片固定标本', clamp, {});
}
function slideExplodePath(lt, part) {
  const a = seg01(lt, 0, 0.52);
  const b = seg01(lt, 0.46, 1.0);
  const x = 30 * seg01(lt, 0.1, 0.6);
  const y = 118 * a + 195 * b;
  const z = 218 * b;
  part.group.position.copy(part.homePos).add(dynStageOffset()).add(new THREE.Vector3(x, y, z));
}

/* ---------- 阿贝聚光器 + 虹膜光阑 ---------- */
function buildCondenser() {
  condenserGroup = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(21, 17.5, 34, 30), MAT.bodyDark.clone());
  housing.castShadow = true;
  housing.position.y = 2;
  const topRing = new THREE.Mesh(new THREE.CylinderGeometry(19, 21, 6, 30), MAT.chromeDark);
  topRing.position.y = 21;
  const seamC = new THREE.Mesh(new THREE.TorusGeometry(20.6, 0.7, 8, 36), MAT.seam);
  seamC.rotation.x = Math.PI / 2;
  condenserGroup.add(housing, topRing, seamC);
  condenserGroup.position.set(0, 84, 0);
  scopeRoot.add(condenserGroup);
  registerPart('condenser', '阿贝聚光器', '两片式聚光镜 · NA 0.9', condenserGroup, {
    ex: { t0: 0.74, t1: 0.86, dir: new THREE.Vector3(0, -0.4, 1), dist: 92 },
  });

  // 顶部聚光镜片（独立释放）
  const topLens = new THREE.Group();
  const tlGlass = new THREE.Mesh(new THREE.SphereGeometry(14, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2.6), MAT.glass);
  tlGlass.scale.y = 0.3;
  const tlSeat = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 15.5, 3.4, 26), MAT.chromeDark);
  tlSeat.position.y = -1.6;
  topLens.add(tlGlass, tlSeat);
  topLens.position.set(0, 107, 0);
  scopeRoot.add(topLens);
  registerPart('condenserLens', '聚光镜组', '大孔径顶部聚光镜片', topLens, {
    ex: { t0: 0.78, t1: 0.90, dir: new THREE.Vector3(0, -0.28, 1), dist: 128 },
  });

  /* 八叶虹膜光阑 */
  irisGroup = new THREE.Group();
  const irisRing = new THREE.Mesh(new THREE.TorusGeometry(15.5, 2.0, 10, 40), MAT.steelDark);
  irisRing.rotation.x = Math.PI / 2;
  const blades = new THREE.Group();
  irisGroup.add(irisRing, blades);
  // 叶片：扁平叶形，绕销钉（垂直板面）旋转
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -3.4);
  leafShape.quadraticCurveTo(-9, -3.8, -15, -1.3);
  leafShape.quadraticCurveTo(-16.6, 0, -15, 1.3);
  leafShape.quadraticCurveTo(-9, 3.8, 0, 3.4);
  leafShape.closePath();
  const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
  irisGroup.userData.blades = [];
  const RP = 15.2;
  for (let i = 0; i < 8; i++) {
    const phi = i * 45 * DEG;
    const pivot = new THREE.Group();
    const blade = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({
      color: 0x2a2e36, roughness: 0.32, metalness: 0.85, side: THREE.DoubleSide,
    }));
    blade.rotation.x = -Math.PI / 2;
    blade.position.y = -2 + i * 0.14;
    pivot.add(blade);
    pivot.position.set(Math.cos(phi) * RP, 0, Math.sin(phi) * RP);
    pivot.rotation.y = -phi;
    blades.add(pivot);
    irisGroup.userData.blades.push(pivot);
  }
  // 调节杆
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 14, 10), MAT.chromeDark);
  lever.rotation.z = Math.PI / 2;
  lever.position.set(20, 0, 0);
  const leverTip = new THREE.Mesh(new THREE.SphereGeometry(2.4, 10, 8), MAT.chrome);
  leverTip.position.x = 7.4;
  lever.add(leverTip);
  irisGroup.add(lever);
  irisGroup.position.set(0, 58, 0);
  scopeRoot.add(irisGroup);
  registerPart('iris', '虹膜光阑', '八叶片可调孔径光阑', irisGroup, {
    interactive: { type: 'iris' },
    ex: { t0: 0.82, t1: 0.94, dir: new THREE.Vector3(0, -0.22, 1), dist: 148 },
  });
  updateIrisBlades(APP.iris);
}
function updateIrisBlades(open) {
  const pivots = irisGroup.userData.blades;
  if (!pivots) return;
  const spin = lerp(8 * DEG, 64 * DEG, clamp(open, 0, 1));
  pivots.forEach((p, i) => {
    const phi = i * 45 * DEG;
    p.rotation.y = -phi + spin;
  });
}

/* ---------- 照明器 ---------- */
function buildIlluminator() {
  illumGroup = new THREE.Group();
  const dishPts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    dishPts.push(new THREE.Vector2(6 + t * 15, t * 11));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 30), MAT.chrome.clone());
  dish.material.side = THREE.DoubleSide;
  ledMesh = new THREE.Mesh(
    new THREE.BoxGeometry(5, 1.2, 5),
    new THREE.MeshStandardMaterial({ color: 0xfff8e0, emissive: 0xfff2c8, emissiveIntensity: 2.2, roughness: 0.3 })
  );
  ledMesh.position.y = 2;
  const fieldLens = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 2.2, 26), MAT.glassFlat);
  fieldLens.position.y = 15;
  const diffuser = new THREE.Mesh(
    new THREE.CylinderGeometry(17.5, 17.5, 1.2, 26),
    new THREE.MeshPhysicalMaterial({ color: 0xf0f2f0, transmission: 0.55, thickness: 1, roughness: 0.65, transparent: true, opacity: 0.7 })
  );
  diffuser.position.y = 19;
  illumGroup.add(dish, ledMesh, fieldLens, diffuser);
  illumGroup.position.set(0, 34, 0);
  scopeRoot.add(illumGroup);

  registerPart('reflector', 'LED 反射器', '抛光反射碗 · 聚束照明', dish, {
    ex: { t0: 0.88, t1: 0.98, dir: new THREE.Vector3(0, 1, 0.1), dist: 165 },
  });
  registerPart('led', 'LED 光源', '3W 高显色 LED 芯片', ledMesh, {
    ex: { t0: 0.86, t1: 0.95, dir: new THREE.Vector3(0, 1, -0.08), dist: 92 },
  });
  registerPart('fieldLensI', '聚光场镜', '照明光路场镜', fieldLens, {
    ex: { t0: 0.84, t1: 0.93, dir: new THREE.Vector3(0, 1, 0.16), dist: 122 },
  });
  registerPart('diffuser', '毛玻璃', '匀光扩散片', diffuser, {
    ex: { t0: 0.90, t1: 1.0, dir: new THREE.Vector3(0, 1, 0.05), dist: 58 },
  });
}

/* ---------- 螺丝与细节 ---------- */
function buildScrewsAndDetails() {
  const screws = new THREE.Group();
  const spots = [
    [80, 34, 60, 1], [-80, 34, 60, 1], [80, 34, -80, 1], [-80, 34, -80, 1],
    [18, 210, -82, 0.9], [-18, 260, -76, 0.9],
    [0, 302, -72, 0.9], [58, 152, -90, 0.8],
  ];
  spots.forEach(([x, y, z, s]) => {
    const sc = screwMesh(s);
    sc.position.set(x, y, z);
    if (Math.abs(x) < 20) sc.rotation.y = Math.PI / 2;
    screws.add(sc);
  });
  scopeRoot.add(screws);
  registerPart('screws', '紧固螺丝', '十字槽沉头螺丝', screws, { ex: null });
}

function captureHomes() {
  scopeRoot.updateMatrixWorld(true);
  APP.partList.forEach(p => {
    p.homePos = p.group.position.clone();
    p.homeQuat = p.group.quaternion.clone();
  });
}

/* ---------- 爆炸更新（每帧） ---------- */
function updateExplode(t) {
  for (const p of APP.partList) {
    if (!p.ex) continue;
    const lt = seg01(t, p.ex.t0, p.ex.t1);
    if (p.ex.path) { p.ex.path(lt, p); continue; }
    p.group.position.copy(p.homePos).addScaledVector(p.ex.dir, p.ex.dist * lt);
    // 载物台叠加运行时偏移（对焦升降 + X/Y 扫描）
    if (p.id === 'stage') p.group.position.add(dynStageOffset());
  }
  // 相位1：物镜径向外摆（60°扇形 + 上抬）
  const fanT = seg01(t, 0.02, 0.30);
  objectiveWraps.forEach(({ wrap, index }) => {
    const lt = clamp(fanT * 1.3 - index * 0.07, 0, 1);
    const e = smooth(lt);
    const hp = wrap.userData.homePos;
    const radial = new THREE.Vector3(hp.x, 0, hp.z).normalize();
    const axis = new THREE.Vector3(0, 1, 0).cross(radial);
    const swung = new THREE.Vector3(0, -1, 0).applyAxisAngle(axis, 60 * DEG);
    const sign = swung.dot(radial) > 0 ? 1 : -1;
    const q = new THREE.Quaternion().setFromAxisAngle(axis, sign * 60 * DEG * e);
    wrap.quaternion.copy(wrap.userData.homeQuat).premultiply(q);
    wrap.position.copy(hp).add(new THREE.Vector3(0, 24 * e, 0));
  });
}
function dynStageOffset() {
  return new THREE.Vector3(APP.stageX, focusMM() - 5, APP.stageY);
}
