/* ============================================================
 * 01-core.js — 渲染器 / 摄影棚环境 / 相机 / 控制 / 工具 / 音频
 * ============================================================ */
'use strict';
const APP = {
  theme: 'dark',
  labelsOn: true,
  soundOn: true,
  spinning: true,
  explodeT: 0,        // 当前爆炸进度 0..1
  explodeTarget: 0,   // 目标进度
  power: true,
  brightness: 0.8,    // 0..1
  magIndex: 1,        // 0:4x 1:10x 2:40x 3:100x
  focusBase: 5.0,     // 粗调位置 mm (0..10)
  focusFine: 0.0,     // 微调 mm (-0.2..0.2)
  stageX: 0, stageY: 0, // mm
  iris: 0.8,          // 光阑开度 0..1
  diopter: 0,         // -0.5..0.5
  specimen: 'onion',
  eyepieceOpen: false,
  demoRunning: false,
  hoverPart: null,
  parts: {},          // id -> part registry
  partList: [],
  pickables: [],      // mesh 数组（raycast）
  interactives: {},   // mesh.uuid -> {type, ...}
};
const SPECIMENS = [
  { id: 'onion',     name: '洋葱表皮' },
  { id: 'oral',      name: '口腔上皮' },
  { id: 'spirogyra', name: '水绵' },
  { id: 'yeast',     name: '酵母菌' },
];
const OBJECTIVES = [
  { mag: 4,   na: 0.10, color: 0xe8c832, ring: '#e8c832', label: '4×/0.10',  len: 40, tipR: 5.0 },
  { mag: 10,  na: 0.25, color: 0x4caf50, ring: '#3f9b46', label: '10×/0.25', len: 42, tipR: 4.6 },
  { mag: 40,  na: 0.65, color: 0x3e6fd0, ring: '#3e6fd0', label: '40×/0.65', len: 46, tipR: 4.0 },
  { mag: 100, na: 1.25, color: 0xf2f2f2, ring: '#e9e9e9', label: '100×/1.25 oil', len: 52, tipR: 3.6 },
];
const FN_MM = 20; // 目镜场数 20mm
const DEG = Math.PI / 180;

/* ---------- 小工具 ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const seg01 = (t, t0, t1) => smooth((t - t0) / Math.max(1e-6, t1 - t0));
// 可复现随机数
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function canvasTexture(canvas, opts = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (opts.wrap) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  return tex;
}
// 高清中文文字纹理（用于铭牌）
function textTexture(text, { w = 512, h = 128, font = '600 64px "Segoe UI","Microsoft YaHei"', color = '#cfd8e6', bg = null, letterSpacing = 0 } = {}) {
  const c = makeCanvas(w, h), x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.fillStyle = color;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (letterSpacing) x.letterSpacing = letterSpacing + 'px';
  x.fillText(text, w / 2, h / 2 + 2);
  return c;
}

/* ---------- 程序化表面纹理 ---------- */
// 粉末涂层：细颗粒粗糙度贴图
function powderRoughness(size = 256, seed = 7) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  const rng = mulberry32(seed);
  x.fillStyle = '#9c9c9c'; x.fillRect(0, 0, size, size);
  for (let i = 0; i < 5200; i++) {
    const v = 150 + rng() * 90 | 0;
    x.fillStyle = `rgb(${v},${v},${v})`;
    const r = 0.6 + rng() * 1.4;
    x.beginPath(); x.arc(rng() * size, rng() * size, r, 0, 7); x.fill();
  }
  return canvasTexture(c, { linear: true, wrap: true });
}
// 滚花（直纹）
function knurlBump(size = 256, stripes = 36) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, size, size);
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    x.fillStyle = i % 2 ? '#b8b8b8' : '#484848';
    x.fillRect(i * sw, 0, sw / 2, size);
  }
  return canvasTexture(c, { linear: true, wrap: true });
}
// 橡胶细纹
function rubberBump(size = 128) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, size, size);
  const rng = mulberry32(31);
  for (let i = 0; i < 1400; i++) {
    const v = 110 + rng() * 60 | 0;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(rng() * size, rng() * size, 2, 1);
  }
  return canvasTexture(c, { linear: true, wrap: true });
}

/* ---------- 渲染器 / 场景 ---------- */
let renderer, scene, camera, camCtl, clock;
const canvasEl = document.getElementById('stage');

function initRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f17);
  scene.fog = new THREE.Fog(0x0b0f17, 900, 2400);
  camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 1, 4000);
  camera.position.set(430, 400, 580);
  clock = new THREE.Clock();
}

/* ---------- 自写轻量轨道控制（阻尼 + 自动旋转） ---------- */
const camState = {
  target: new THREE.Vector3(0, 185, 0),
  sph: new THREE.Spherical().setFromVector3(new THREE.Vector3(430, 400, 580).sub(new THREE.Vector3(0, 185, 0))),
  vTheta: 0, vPhi: 0, vR: 0,
  dragging: false, lastX: 0, lastY: 0, autoSpeed: 0.10,
};
function initCameraControl() {
  const activePtrs = new Map();  // 触摸双指缩放
  let pinchDist = 0;
  const pinchDistance = () => {
    const p = [...activePtrs.values()];
    return Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
  };
  canvasEl.addEventListener('pointerdown', e => {
    if (e.button === 2) return;
    activePtrs.set(e.pointerId, [e.clientX, e.clientY]);
    // 部件交互优先：命中可操作部件时不启动轨道旋转
    const hit = pickAt(e.clientX, e.clientY);
    if (hit && APP.interactives[hit.object.uuid]) return;
    if (activePtrs.size === 2) {           // 进入双指捏合，停止旋转
      camState.dragging = false;
      pinchDist = pinchDistance();
      return;
    }
    camState.dragging = true; camState.lastX = e.clientX; camState.lastY = e.clientY;
    try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件无活动指针 */ }
  });
  canvasEl.addEventListener('pointermove', e => {
    if (activePtrs.has(e.pointerId)) activePtrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (activePtrs.size === 2) {           // 捏合缩放
      const d = pinchDistance();
      camState.vR += (pinchDist - d) * 0.004;
      pinchDist = d;
      return;
    }
    if (!camState.dragging) return;
    const dx = e.clientX - camState.lastX, dy = e.clientY - camState.lastY;
    camState.lastX = e.clientX; camState.lastY = e.clientY;
    camState.vTheta -= dx * 0.0042; camState.vPhi -= dy * 0.0038;
  });
  const endDrag = e => {
    activePtrs.delete(e && e.pointerId);
    if (activePtrs.size === 1) {           // 捏合结束回到单指旋转
      const p = [...activePtrs.values()][0];
      camState.lastX = p[0]; camState.lastY = p[1];
      camState.dragging = true;
    } else if (activePtrs.size === 0) {
      camState.dragging = false;
    }
  };
  canvasEl.addEventListener('pointerup', endDrag);
  canvasEl.addEventListener('pointercancel', endDrag);
  canvasEl.addEventListener('wheel', e => {
    e.preventDefault();
    camState.vR += e.deltaY * 0.0016;
  }, { passive: false });
  canvasEl.addEventListener('contextmenu', e => e.preventDefault());
}
function updateCamera(dt) {
  const s = camState.sph;
  if (APP.spinning && !camState.dragging && !APP.demoRunning) s.theta += camState.autoSpeed * dt;
  s.theta += camState.vTheta; s.phi += camState.vPhi; s.radius *= (1 + camState.vR);
  camState.vTheta *= 0.82; camState.vPhi *= 0.82; camState.vR *= 0.80;
  s.phi = clamp(s.phi, 0.18, 1.52);
  s.radius = clamp(s.radius, 190, 1500);
  const pos = new THREE.Vector3().setFromSpherical(s).add(camState.target);
  camera.position.copy(pos);
  camera.lookAt(camState.target);
}

/* ---------- 摄影棚环境（PMREM 生成两套） ---------- */
const studioEnv = { dark: null, light: null };
function buildStudioEnv(mode) {
  const env = new THREE.Scene();
  const bgCol = mode === 'dark' ? new THREE.Color(0x10141c) : new THREE.Color(0xdfe5ee);
  // 渐变天穹
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 16),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide })
  );
  const grad = makeCanvas(256, 256), gx = grad.getContext('2d');
  const g = gx.createLinearGradient(0, 0, 0, 256);
  if (mode === 'dark') { g.addColorStop(0, '#1a2230'); g.addColorStop(0.55, '#0d1118'); g.addColorStop(1, '#05070b'); }
  else { g.addColorStop(0, '#f2f5fa'); g.addColorStop(0.55, '#dde3ec'); g.addColorStop(1, '#b8c2d1'); }
  gx.fillStyle = g; gx.fillRect(0, 0, 256, 256);
  sky.material.map = canvasTexture(grad);
  env.add(sky);
  // 三块柔光箱
  const mkSoftbox = (w, h, intensity, pos, lookAt, col = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.copy(pos); m.lookAt(lookAt);
    env.add(m);
    // 柔光箱边框（形成可见高光边界）
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.15, h * 1.15),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x000000), side: THREE.DoubleSide })
    );
    frame.position.copy(pos).multiplyScalar(1.001); frame.lookAt(lookAt);
    env.add(frame); env.add(m);
    return m;
  };
  const keyInt = mode === 'dark' ? 8 : 10;
  mkSoftbox(24, 18, keyInt, new THREE.Vector3(20, 32, 26), new THREE.Vector3(0, 6, 0), 0xffffff);
  mkSoftbox(16, 24, keyInt * 0.35, new THREE.Vector3(-30, 20, 8), new THREE.Vector3(0, 8, 0), 0xdfe8ff);
  mkSoftbox(30, 10, keyInt * 0.22, new THREE.Vector3(0, 14, -34), new THREE.Vector3(0, 10, 0), 0xffffff);
  if (mode === 'dark') mkSoftbox(18, 12, 2.4, new THREE.Vector3(8, 10, 36), new THREE.Vector3(0, 10, 0), 0xa8f0e0);
  return env;
}
let pmrem;
function initEnvironments() {
  pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  studioEnv.dark = pmrem.fromScene(buildStudioEnv('dark'), 0.04).texture;
  studioEnv.light = pmrem.fromScene(buildStudioEnv('light'), 0.04).texture;
  scene.environment = studioEnv.dark;
}

/* ---------- 灯光与地面 ---------- */
let keyLight, rimLight, hemi, illumSpot, illumGlow, floorMesh, shadowPlane;
const floorMat = { dark: null, light: null };
function initLights() {
  hemi = new THREE.HemisphereLight(0x8fa4c0, 0x1a1f2a, 0.5);
  scene.add(hemi);

  keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(260, 420, 300);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 50; keyLight.shadow.camera.far = 1400;
  const sc = keyLight.shadow.camera;
  sc.left = -320; sc.right = 320; sc.top = 380; sc.bottom = -140;
  keyLight.shadow.bias = -0.0004; keyLight.shadow.radius = 4;
  scene.add(keyLight);

  rimLight = new THREE.DirectionalLight(0xbfe6ff, 1.0);
  rimLight.position.set(-300, 180, -260);
  scene.add(rimLight);

  // 显微镜内部照明（可开关）
  illumSpot = new THREE.SpotLight(0xf8f4e8, 0, 260, 0.7, 0.6, 1.4);
  illumSpot.position.set(0, 52, 0);
  illumSpot.target.position.set(0, 140, 0);
  scene.add(illumSpot, illumSpot.target);
  illumGlow = new THREE.PointLight(0xf8f4e8, 0, 140, 2.0);
  illumGlow.position.set(0, 58, 0);
  scene.add(illumGlow);

  // 地面：摄影棚圆台
  const fg = makeCanvas(512, 512), fx = fg.getContext('2d');
  const fgd = fx.createRadialGradient(256, 256, 40, 256, 256, 250);
  fgd.addColorStop(0, '#1c2432'); fgd.addColorStop(0.55, '#111722'); fgd.addColorStop(1, '#080b11');
  fx.fillStyle = fgd; fx.fillRect(0, 0, 512, 512);
  // 细微颗粒
  const rng = mulberry32(88);
  for (let i = 0; i < 2600; i++) {
    const v = 30 + rng() * 26 | 0;
    fx.fillStyle = `rgba(${v},${v + 6},${v + 14},.5)`;
    fx.fillRect(rng() * 512, rng() * 512, 1.5, 1.5);
  }
  floorMat.dark = canvasTexture(fg);
  const fg2 = makeCanvas(512, 512), fx2 = fg2.getContext('2d');
  const fgl = fx2.createRadialGradient(256, 256, 40, 256, 256, 250);
  fgl.addColorStop(0, '#f0f3f8'); fgl.addColorStop(0.55, '#d9dfe8'); fgl.addColorStop(1, '#b6bfcc');
  fx2.fillStyle = fgl; fx2.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) {
    const v = 150 + Math.floor(mulberry32(88 + i)() * 40);
    fx2.fillStyle = `rgba(${v},${v},${v},.4)`;
    fx2.fillRect(mulberry32(i * 7 + 3)() * 512, mulberry32(i * 13 + 5)() * 512, 1.5, 1.5);
  }
  floorMat.light = canvasTexture(fg2);

  floorMesh = new THREE.Mesh(
    new THREE.CircleGeometry(760, 72),
    new THREE.MeshStandardMaterial({ map: floorMat.dark, roughness: 0.85, metalness: 0.05 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
}
function applyTheme(mode, animate = true) {
  APP.theme = mode;
  const dark = mode === 'dark';
  scene.environment = dark ? studioEnv.dark : studioEnv.light;
  const target = {
    bg: dark ? new THREE.Color(0x0b0f17) : new THREE.Color(0xe9edf3),
    floor: dark ? floorMat.dark : floorMat.light,
    hemi: dark ? 0.8 : 1.15,
    key: dark ? 2.9 : 2.9,
    rim: dark ? 1.15 : 0.75,
    exposure: dark ? 1.22 : 1.18,
  };
  document.documentElement.dataset.theme = mode;
  document.getElementById('btnTheme').textContent = dark ? '◐ 浅色' : '◑ 深色';
  if (!animate) { scene.background = target.bg; scene.fog.color.copy(target.bg); renderer.toneMappingExposure = target.exposure; return; }
  // 平滑过渡
  const from = { bg: scene.background.clone(), exposure: renderer.toneMappingExposure, hemi: hemi.intensity, key: keyLight.intensity, rim: rimLight.intensity };
  const fromMap = floorMesh.material.map;
  const t0 = performance.now();
  const tick = () => {
    const t = clamp((performance.now() - t0) / 700, 0, 1);
    const e = smooth(t);
    scene.background.copy(from.bg).lerp(target.bg, e);
    scene.fog.color.copy(scene.background);
    renderer.toneMappingExposure = lerp(from.exposure, target.exposure, e);
    hemi.intensity = lerp(from.hemi, target.hemi, e);
    keyLight.intensity = lerp(from.key, target.key, e);
    rimLight.intensity = lerp(from.rim, target.rim, e);
    if (t >= 1) { floorMesh.material.map = target.floor; floorMesh.material.needsUpdate = true; }
    else if (t > 0.5 && fromMap !== target.floor && floorMesh.material.map !== target.floor) { floorMesh.material.map = target.floor; floorMesh.material.needsUpdate = true; }
    else requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------- 音频（WebAudio 合成，无外部文件） ---------- */
const AUDIO = { ctx: null, master: null };
function audioInit() {
  if (AUDIO.ctx) return;
  try {
    AUDIO.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AUDIO.master = AUDIO.ctx.createGain();
    AUDIO.master.gain.value = 0.5;
    AUDIO.master.connect(AUDIO.ctx.destination);
  } catch (e) { /* 无音频环境 */ }
}
function _noiseBurst(dur, freq, q, gain, when = 0) {
  const ctx = AUDIO.ctx;
  const len = Math.max(1, ctx.sampleRate * dur | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(bp); bp.connect(g); g.connect(AUDIO.master);
  src.start(ctx.currentTime + when);
}
function _tone(freq, dur, gain, when = 0, type = 'sine') {
  const ctx = AUDIO.ctx;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
  o.connect(g); g.connect(AUDIO.master);
  o.start(ctx.currentTime + when); o.stop(ctx.currentTime + when + dur + 0.02);
}
function sfx(name) {
  if (!APP.soundOn || !AUDIO.ctx) return;
  switch (name) {
    case 'detent': _noiseBurst(0.035, 2600, 3, 0.55); _tone(190, 0.07, 0.30); break;
    case 'click': _noiseBurst(0.025, 3400, 4, 0.35); break;
    case 'thock': _noiseBurst(0.05, 900, 2.4, 0.5); _tone(120, 0.09, 0.22); break;
    case 'tick': _noiseBurst(0.018, 4200, 5, 0.22); break;
    case 'power': _noiseBurst(0.03, 1600, 3, 0.4); _tone(520, 0.05, 0.12); break;
    case 'open': _noiseBurst(0.06, 1200, 1.6, 0.3); break;
    case 'chime': _tone(880, 0.16, 0.16); _tone(1320, 0.20, 0.10, 0.06); break;
  }
}
document.addEventListener('pointerdown', audioInit, { once: false });
