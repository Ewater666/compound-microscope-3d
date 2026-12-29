/* ============================================================
 * 04-operate.js — 操作交互 / 标本 / 目镜仿真视图
 * ============================================================ */

/* ---------- 标本程序化纹理（可平铺，跨度 2500µm） ---------- */
const SPEC_SIZE = 2048;
const SPEC_SPAN_UM = 2500;
const SPEC_PX_PER_UM = SPEC_SIZE / SPEC_SPAN_UM;
const specCache = {};
function um2px(v) { return v * SPEC_PX_PER_UM; }

function getSpecimenCanvas(id) {
  if (specCache[id]) return specCache[id];
  const c = makeCanvas(SPEC_SIZE, SPEC_SIZE);
  const x = c.getContext('2d');
  const bg = { onion: '#f7eef0', oral: '#f2f4fb', spirogyra: '#eef6ea', yeast: '#f4eef8' }[id];
  x.fillStyle = bg; x.fillRect(0, 0, SPEC_SIZE, SPEC_SIZE);
  // 轻微照明不均
  const vig = x.createRadialGradient(SPEC_SIZE / 2, SPEC_SIZE / 2, SPEC_SIZE * 0.2, SPEC_SIZE / 2, SPEC_SIZE / 2, SPEC_SIZE * 0.75);
  vig.addColorStop(0, 'rgba(255,255,255,.06)');
  vig.addColorStop(1, 'rgba(120,110,120,.10)');
  x.fillStyle = vig; x.fillRect(0, 0, SPEC_SIZE, SPEC_SIZE);
  const rng = mulberry32(id === 'onion' ? 11 : id === 'oral' ? 23 : id === 'spirogyra' ? 37 : 51);
  if (id === 'onion') drawOnion(x, rng);
  else if (id === 'oral') drawOral(x, rng);
  else if (id === 'spirogyra') drawSpirogyra(x, rng);
  else drawYeast(x, rng);
  specCache[id] = c;
  return c;
}
// 平铺辅助：靠近边缘时补画环绕副本
function wrapDraw(x, px, py, margin, fn) {
  const S = SPEC_SIZE;
  const xs = [0]; if (px < margin) xs.push(S); if (px > S - margin) xs.push(-S);
  const ys = [0]; if (py < margin) ys.push(S); if (py > S - margin) ys.push(-S);
  for (const dx of xs) for (const dy of ys) fn(px + dx, py + dy);
}
/* 洋葱表皮：砖墙细胞 + 细胞核 */
function drawOnion(x, rng) {
  const cw = um2px(210), ch = um2px(88);           // 细胞尺寸
  const rows = Math.ceil(SPEC_SIZE / ch) + 2;
  for (let r = -1; r < rows; r++) {
    const offset = (r % 2) * cw * 0.45;
    for (let cI = -1; cI < Math.ceil(SPEC_SIZE / cw) + 2; cI++) {
      const jx = (rng() - 0.5) * um2px(14), jy = (rng() - 0.5) * um2px(8);
      const px = cI * cw + offset + jx, py = r * ch + jy;
      wrapDraw(x, px, py, cw, (X, Y) => {
        const w = cw - um2px(10), h = ch - um2px(10);
        // 细胞质
        x.fillStyle = `rgba(216,140,160,${0.13 + rng() * 0.1})`;
        roundRect(x, X - w / 2, Y - h / 2, w, h, um2px(14)); x.fill();
        // 波浪细胞壁
        x.strokeStyle = 'rgba(178,84,112,.85)';
        x.lineWidth = um2px(3.2);
        roundRect(x, X - w / 2, Y - h / 2, w, h, um2px(14)); x.stroke();
        x.strokeStyle = 'rgba(150,60,90,.4)';
        x.lineWidth = um2px(1.4);
        roundRect(x, X - w / 2 + um2px(4), Y - h / 2 + um2px(4), w - um2px(8), h - um2px(8), um2px(12)); x.stroke();
        // 细胞核
        if (rng() < 0.72) {
          const nx = X + (rng() - 0.5) * w * 0.5, ny = Y + (rng() - 0.5) * h * 0.4;
          x.fillStyle = 'rgba(120,52,110,.75)';
          x.beginPath(); x.ellipse(nx, ny, um2px(11), um2px(8), rng() * 3, 0, 7); x.fill();
          x.fillStyle = 'rgba(90,30,90,.5)';
          x.beginPath(); x.ellipse(nx + um2px(2), ny, um2px(4), um2px(3), 0, 0, 7); x.fill();
        }
        // 液泡纹理
        x.fillStyle = 'rgba(200,150,168,.28)';
        for (let g = 0; g < 5; g++) {
          x.beginPath(); x.arc(X + (rng() - 0.5) * w * 0.8, Y + (rng() - 0.5) * h * 0.7, um2px(3 + rng() * 5), 0, 7); x.fill();
        }
      });
    }
  }
}
/* 口腔上皮：散在多角细胞 + 蓝紫染色 */
function drawOral(x, rng) {
  const N = 260;
  for (let i = 0; i < N; i++) {
    const px = rng() * SPEC_SIZE, py = rng() * SPEC_SIZE;
    const r1 = um2px(28 + rng() * 16), r2 = r1 * (0.62 + rng() * 0.25);
    const rot = rng() * Math.PI;
    wrapDraw(x, px, py, um2px(70), (X, Y) => {
      x.save(); x.translate(X, Y); x.rotate(rot);
      // 细胞质（半透明蓝）
      const grd = x.createRadialGradient(0, 0, r2 * 0.2, 0, 0, r1);
      grd.addColorStop(0, 'rgba(110,128,210,.34)');
      grd.addColorStop(0.8, 'rgba(96,110,190,.30)');
      grd.addColorStop(1, 'rgba(80,92,170,.16)');
      x.fillStyle = grd;
      irregularEllipse(x, r1, r2, rng, 7);
      x.fill();
      // 边缘
      x.strokeStyle = 'rgba(70,84,160,.6)'; x.lineWidth = um2px(1.8);
      irregularEllipse(x, r1, r2, rng, 7); x.stroke();
      // 细胞核
      const nx = (rng() - 0.5) * r1 * 0.5, ny = (rng() - 0.5) * r2 * 0.5;
      x.fillStyle = 'rgba(40,52,120,.85)';
      x.beginPath(); x.ellipse(nx, ny, um2px(7), um2px(5.4), rng() * 3, 0, 7); x.fill();
      x.fillStyle = 'rgba(24,30,90,.6)';
      x.beginPath(); x.ellipse(nx + um2px(1.5), ny + um2px(1), um2px(2.6), um2px(2), 0, 0, 7); x.fill();
      x.restore();
    });
  }
}
function irregularEllipse(x, r1, r2, rng, lobes) {
  x.beginPath();
  for (let i = 0; i <= lobes * 6; i++) {
    const a = i / (lobes * 6) * Math.PI * 2;
    const jit = 1 + Math.sin(a * lobes + rng() * 6) * 0.08 + (rng() - 0.5) * 0.03;
    const px = Math.cos(a) * r1 * jit, py = Math.sin(a) * r2 * jit;
    if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
  }
  x.closePath();
}
/* 水绵：带螺旋叶绿体的丝状体 */
function drawSpirogyra(x, rng) {
  const filW = um2px(96);
  const filaments = 9;
  for (let f = 0; f < filaments; f++) {
    const fy = (f + 0.5) * SPEC_SIZE / filaments + (rng() - 0.5) * um2px(40);
    const ang = (rng() - 0.5) * 0.06;
    const cells = Math.ceil(SPEC_SIZE / um2px(185)) + 2;
    for (let cI = -1; cI < cells; cI++) {
      const cxp = cI * um2px(185) + (rng() - 0.5) * um2px(10);
      const cyc = fy + Math.tan(ang) * cxp;
      wrapDraw(x, cxp, cyc, um2px(200), (X, Y) => {
        const cw = um2px(185), chh = filW;
        // 细胞壁（双层）
        x.strokeStyle = 'rgba(60,110,60,.9)';
        x.lineWidth = um2px(3);
        roundRect(x, X - cw / 2, Y - chh / 2, cw, chh, um2px(6)); x.stroke();
        x.strokeStyle = 'rgba(120,180,110,.5)';
        x.lineWidth = um2px(1.4);
        roundRect(x, X - cw / 2 + um2px(4), Y - chh / 2 + um2px(4), cw - um2px(8), chh - um2px(8), um2px(5)); x.stroke();
        // 螺旋叶绿体带（两条正弦带）
        for (let band = 0; band < 2; band++) {
          x.strokeStyle = `rgba(58,148,72,${0.8 - band * 0.15})`;
          x.lineWidth = um2px(16);
          x.lineCap = 'round';
          x.beginPath();
          const phase = band * Math.PI + rng() * 0.2;
          for (let s = 0; s <= 40; s++) {
            const t = s / 40;
            const sx2 = X - cw / 2 + t * cw;
            const sy2 = Y + Math.sin(t * Math.PI * 2 + phase) * (chh / 2 - um2px(16));
            if (s === 0) x.moveTo(sx2, sy2); else x.lineTo(sx2, sy2);
          }
          x.stroke();
          // 蛋白核（沿带的小亮点）
          x.fillStyle = 'rgba(240,244,225,.9)';
          for (let pn = 0; pn < 5; pn++) {
            const t = pn / 4;
            const sx2 = X - cw / 2 + t * cw;
            const sy2 = Y + Math.sin(t * Math.PI * 2 + phase) * (chh / 2 - um2px(16));
            x.beginPath(); x.arc(sx2, sy2, um2px(3.4), 0, 7); x.fill();
          }
        }
        // 细胞质
        x.fillStyle = 'rgba(190,220,180,.18)';
        roundRect(x, X - cw / 2 + um2px(6), Y - chh / 2 + um2px(6), cw - um2px(12), chh - um2px(12), um2px(5)); x.fill();
      });
    }
  }
}
/* 酵母菌：出芽椭圆细胞 + 芽痕 */
function drawYeast(x, rng) {
  const N = 950;
  for (let i = 0; i < N; i++) {
    const px = rng() * SPEC_SIZE, py = rng() * SPEC_SIZE;
    const r = um2px(3.2 + rng() * 3.4);
    const rot = rng() * Math.PI;
    wrapDraw(x, px, py, um2px(16), (X, Y) => {
      x.save(); x.translate(X, Y); x.rotate(rot);
      const grd = x.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.15, 0, 0, r * 1.15);
      grd.addColorStop(0, 'rgba(150,120,200,.75)');
      grd.addColorStop(0.75, 'rgba(96,66,150,.72)');
      grd.addColorStop(1, 'rgba(58,36,100,.8)');
      x.fillStyle = grd;
      x.beginPath(); x.ellipse(0, 0, r * 1.18, r, 0, 0, 7); x.fill();
      x.strokeStyle = 'rgba(46,26,84,.75)'; x.lineWidth = um2px(0.7);
      x.beginPath(); x.ellipse(0, 0, r * 1.18, r, 0, 0, 7); x.stroke();
      // 液泡
      x.fillStyle = 'rgba(200,190,230,.5)';
      x.beginPath(); x.ellipse(-r * 0.25, -r * 0.15, r * 0.42, r * 0.34, 0, 0, 7); x.fill();
      // 出芽
      if (rng() < 0.42) {
        const ba = rng() * Math.PI * 2;
        const bd = r * 1.6, br = r * 0.52;
        x.fillStyle = 'rgba(110,84,170,.7)';
        x.beginPath(); x.arc(Math.cos(ba) * bd, Math.sin(ba) * bd, br, 0, 7); x.fill();
        x.strokeStyle = 'rgba(46,26,84,.7)'; x.lineWidth = um2px(0.6);
        x.beginPath(); x.arc(Math.cos(ba) * bd, Math.sin(ba) * bd, br, 0, 7); x.stroke();
        // 芽痕
        x.strokeStyle = 'rgba(230,224,246,.85)';
        x.lineWidth = um2px(1.1);
        x.beginPath(); x.arc(Math.cos(ba) * r * 0.95, Math.sin(ba) * r * 0.95, um2px(1.3), ba - 1.1, ba + 1.1); x.stroke();
      }
      // 颗粒
      x.fillStyle = 'rgba(60,40,110,.4)';
      for (let g = 0; g < 3; g++) {
        x.beginPath(); x.arc((rng() - 0.5) * r, (rng() - 0.5) * r, um2px(0.9), 0, 7); x.fill();
      }
      x.restore();
    });
  }
}
function roundRect(x, px, py, w, h, r) {
  x.beginPath();
  x.moveTo(px + r, py);
  x.arcTo(px + w, py, px + w, py + h, r);
  x.arcTo(px + w, py + h, px, py + h, r);
  x.arcTo(px, py + h, px, py, r);
  x.arcTo(px, py, px + w, py, r);
  x.closePath();
}

/* ---------- 载玻片贴图 ---------- */
function updateSlideTexture() {
  const full = getSpecimenCanvas(APP.specimen);
  const thumb = makeCanvas(256, 256);
  const tx = thumb.getContext('2d');
  tx.fillStyle = '#e9e4ea'; tx.fillRect(0, 0, 256, 256);
  tx.drawImage(full, SPEC_SIZE * 0.25, SPEC_SIZE * 0.25, SPEC_SIZE * 0.5, SPEC_SIZE * 0.5, 0, 0, 256, 256);
  if (slideSpecimenPlane.material.map) slideSpecimenPlane.material.map.dispose();
  slideSpecimenPlane.material.map = canvasTexture(thumb);
  slideSpecimenPlane.material.opacity = 0.88;
  slideSpecimenPlane.material.needsUpdate = true;
}

/* ---------- 物镜转换器（阻尼 + 定位） ---------- */
const noseState = { angle: 0, vel: 0, target: 0, dragging: false, lastDetent: 0, holdVel: 0 };
function noseDetentIndex(a) {
  const idx = Math.round(-a / (Math.PI / 2));
  return ((idx % 4) + 4) % 4;
}
function setMag(i, silent = false) {
  i = ((i % 4) + 4) % 4;
  APP.magIndex = i;
  noseState.target = -i * (Math.PI / 2);
  if (!silent) sfx('tick');
  syncMagUI();
}
function syncMagUI() {
  const o = OBJECTIVES[APP.magIndex];
  document.getElementById('vObj').textContent = o.mag + '×';
  document.querySelectorAll('#objSeg button').forEach((b, bi) => b.classList.toggle('on', bi === APP.magIndex));
}
function updateNosepiece(dt) {
  const s = noseState;
  if (!s.dragging) {
    // 阻尼弹簧趋近卡位
    const k = 42, c = 9.5;
    s.vel += ((s.target - s.angle) * k - s.vel * c) * dt;
    s.angle += s.vel * dt;
    if (Math.abs(s.target - s.angle) < 0.0006 && Math.abs(s.vel) < 0.0016) { s.angle = s.target; s.vel = 0; }
  }
  const idx = noseDetentIndex(s.angle);
  if (idx !== s.lastDetent) { s.lastDetent = idx; sfx('detent'); APP.magIndex = idx; syncMagUI(); }
  noseGroup.rotation.y = s.angle;
}

/* ---------- 对焦 / 载物台 / 光阑 / 屈光度 ---------- */
let knobCoarseAngle = 0, knobFineAngle = 0;
function focusMM() { return APP.focusBase + APP.focusFine; }
function defocusMM() { return focusMM() - 5 - APP.diopter * 0.3; }
function applyFocusVisual() {
  knobCoarseAngle = (APP.focusBase - 5) / 2 * Math.PI * 2;
  knobFineAngle = APP.focusFine / 0.2 * Math.PI * 2;
  knobCoarseGroup.rotation.x = knobCoarseAngle;
  knobFineGroup.rotation.x = knobFineAngle;
  pinionGroup.rotation.x = (focusMM() - 5) / 8.6;
  // UI
  document.getElementById('vCoarse').textContent = APP.focusBase.toFixed(2) + ' mm';
  document.getElementById('vFine').textContent = (APP.focusFine >= 0 ? '+' : '') + APP.focusFine.toFixed(3);
  document.getElementById('rCoarse').value = Math.round((APP.focusBase - 3.4) / 6.6 * 1000);
  document.getElementById('rFine').value = Math.round(APP.focusFine / 0.2 * 500);
}
function applyStageVisual() {
  document.getElementById('vStageX').textContent = APP.stageX.toFixed(1);
  document.getElementById('vStageY').textContent = APP.stageY.toFixed(1);
  document.getElementById('rStageX').value = Math.round(APP.stageX / 22 * 220);
  document.getElementById('rStageY').value = Math.round(APP.stageY / 14 * 140);
}
function applyIrisVisual() {
  updateIrisBlades(APP.iris);
  document.getElementById('vIris').textContent = Math.round(APP.iris * 100) + '%';
  document.getElementById('rIris').value = Math.round(APP.iris * 1000);
}
function applyDiopterVisual() {
  const dL = APP.parts.diopterL, dR = APP.parts.diopterR;
  if (dL) dL.group.rotation.y = APP.diopter * Math.PI * 3;
  if (dR) dR.group.rotation.y = -APP.diopter * Math.PI * 3;
  document.getElementById('vDiopter').textContent = (APP.diopter >= 0 ? '+' : '') + APP.diopter.toFixed(2);
  document.getElementById('rDiopter').value = Math.round(APP.diopter / 0.5 * 500);
}
function applyIllumVisual() {
  const on = APP.power;
  ledMesh.material.emissiveIntensity = on ? 0.4 + APP.brightness * 2.6 : 0.04;
  ledMesh.material.color.setHex(on ? 0xfff8e0 : 0x8a8878);
  illumSpot.intensity = on ? APP.brightness * 3.4 : 0;
  illumGlow.intensity = on ? APP.brightness * 1.1 : 0;
  powerLedMesh.material.emissive.setHex(on ? 0x36ff9a : 0x661111);
  powerLedMesh.material.emissiveIntensity = on ? 1.8 : 0.5;
  document.getElementById('vBright').textContent = Math.round(APP.brightness * 100) + '%';
  document.getElementById('rBright').value = Math.round(APP.brightness * 1000);
}
function togglePower() {
  APP.power = !APP.power;
  document.getElementById('swPower').classList.toggle('on', APP.power);
  applyIllumVisual();
  sfx('power');
  toast(APP.power ? '照明已开启' : '照明已关闭');
}

/* ---------- 目镜观察视图 ---------- */
const EP_W = 1024;
let epCtx, epDirty = true;
function initEyepieceView() {
  const cv = document.getElementById('epCanvas');
  epCtx = cv.getContext('2d');
  document.getElementById('btnEyepiece').addEventListener('click', () => toggleEyepiece());
  document.getElementById('epClose').addEventListener('click', () => toggleEyepiece(false));
  document.getElementById('epBackdrop').addEventListener('click', () => toggleEyepiece(false));
  document.getElementById('epCanvas').addEventListener('click', () => toggleEyepiece(false));
  document.getElementById('epScale').style.display = 'none';
}
function toggleEyepiece(force) {
  const want = force !== undefined ? force : !APP.eyepieceOpen;
  if (want === APP.eyepieceOpen) return;
  APP.eyepieceOpen = want;
  document.getElementById('eyepieceWrap').hidden = !want;
  document.getElementById('btnEyepiece').classList.toggle('on', want);
  if (want) { sfx('open'); epDirty = true; }
  else sfx('click');
}
const SCALE_STEPS = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10];
let _epKey = '';
function drawEyepiece() {
  if (!APP.eyepieceOpen) return;
  const ctx = epCtx;
  // 脏检查：参数未变化时跳过重绘
  const ekey = [APP.magIndex, APP.focusBase, APP.focusFine, APP.diopter, APP.stageX, APP.stageY,
    APP.iris, APP.specimen, APP.power, APP.brightness, innerWidth].join('|');
  if (ekey === _epKey) return;
  _epKey = ekey;
  const W = EP_W;
  const o = OBJECTIVES[APP.magIndex];
  const M = o.mag;
  const fovUm = FN_MM * 1000 / M;               // 视场直径 µm
  const spec = getSpecimenCanvas(APP.specimen);
  const powerOn = APP.power;

  ctx.clearRect(0, 0, W, W);
  ctx.save();

  // 光学倒像（180°）+ 载物台联动（图像反向移动）
  ctx.translate(W / 2, W / 2);
  ctx.rotate(Math.PI);
  ctx.translate(-W / 2, -W / 2);

  const S = SPEC_PX_PER_UM;
  const sw = fovUm * S;
  const cxTex = SPEC_SIZE / 2 + APP.stageX * 1000 * S;
  const cyTex = SPEC_SIZE / 2 - APP.stageY * 1000 * S;
  const sx = cxTex - sw / 2, sy = cyTex - sw / 2;

  // 失焦 / 光阑 → 滤镜
  const d = Math.abs(defocusMM());
  const blur = Math.min(56, d * (o.na * 22 + 2) * (M / 10 + 0.6));
  const irisN = clamp(APP.iris, 0, 1);
  const bright = powerOn ? (0.22 + 0.78 * Math.pow(irisN, 1.1)) * (0.35 + 0.65 * APP.brightness) : 0;
  const contrast = (1 + 0.28 * (1 - irisN)) / (1 + d * 0.5);
  ctx.filter = `blur(${blur.toFixed(1)}px) contrast(${contrast.toFixed(2)}) brightness(${Math.max(0.02, bright).toFixed(2)})`;

  if (powerOn) {
    drawImageWrapped(ctx, spec, sx, sy, sw, sw, 0, 0, W, W);
  } else {
    ctx.fillStyle = '#050505';
    ctx.fillRect(-W, -W, W * 3, W * 3);
  }
  ctx.filter = 'none';
  ctx.restore();

  if (powerOn) {
    // 聚光器孔径光斑（光阑收小 → 明亮区收缩）
    const rIn = W / 2 * (0.3 + 0.7 * irisN);
    const g1 = ctx.createRadialGradient(W / 2, W / 2, rIn * 0.72, W / 2, W / 2, Math.max(rIn * 1.15, rIn + 4));
    g1.addColorStop(0, 'rgba(0,0,0,0)');
    g1.addColorStop(1, `rgba(4,6,10,${(0.9 * Math.pow(1 - irisN, 0.7)).toFixed(2)})`);
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, W);
    // 边缘柔化 + 暗角
    const g2 = ctx.createRadialGradient(W / 2, W / 2, W * 0.34, W / 2, W / 2, W * 0.52);
    g2.addColorStop(0, 'rgba(0,0,0,0)');
    g2.addColorStop(0.75, 'rgba(2,4,8,.28)');
    g2.addColorStop(1, 'rgba(0,2,5,.62)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, W);

    // 自适应比例尺
    let um = SCALE_STEPS[0];
    for (const s of SCALE_STEPS) { if (s / fovUm * W <= W * 0.34) { um = s; break; } }
    const barPx = um / fovUm * W;
    const y0 = W * 0.82, x0 = W / 2 - barPx / 2;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    roundRect(ctx, x0, y0, barPx, W * 0.014, W * 0.007); ctx.fill();
    ctx.font = `600 ${Math.round(W * 0.032)}px "Segoe UI",Consolas`;
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.textAlign = 'center';
    ctx.fillText(um >= 1000 ? (um / 1000) + ' mm' : um + ' µm', W / 2, y0 - W * 0.016);
    ctx.textAlign = 'left';
  } else {
    ctx.fillStyle = 'rgba(210,220,235,.5)';
    ctx.font = `500 ${Math.round(W * 0.042)}px "Segoe UI","Microsoft YaHei"`;
    ctx.textAlign = 'center';
    ctx.fillText('照明电源未开启', W / 2, W / 2);
    ctx.textAlign = 'left';
  }

  // 徽标
  const name = SPECIMENS.find(s => s.id === APP.specimen).name;
  document.getElementById('epMag').textContent = name + ' · ' + M + '× · NA ' + o.na.toFixed(2);
  const dAbs = Math.abs(defocusMM());
  const fEl = document.getElementById('epFocus');
  if (dAbs < 0.04) { fEl.textContent = '● 对焦清晰'; fEl.style.color = 'var(--ok)'; }
  else if (dAbs < 0.38) { fEl.textContent = '● 轻微失焦'; fEl.style.color = 'var(--warn)'; }
  else { fEl.textContent = '● 失焦'; fEl.style.color = 'var(--bad)'; }
}
function drawImageWrapped(ctx, img, sx, sy, sw, sh, dx, dy, dw, dh) {
  const size = SPEC_SIZE;
  const startX = ((sx % size) + size) % size;
  const startY = ((sy % size) + size) % size;
  const scale = dw / sw;
  let remainingW = sw;
  let curSx = startX, curDx = dx;
  let guard = 0;
  while (remainingW > 1e-6 && guard++ < 6) {
    const w1 = Math.min(remainingW, size - curSx);
    let remainingH = sh;
    let curSy = startY, curDy = dy;
    let guard2 = 0;
    while (remainingH > 1e-6 && guard2++ < 6) {
      const h1 = Math.min(remainingH, size - curSy);
      ctx.drawImage(img, curSx, curSy, w1, h1, curDx, curDy, w1 * scale, h1 * scale);
      remainingH -= h1; curSy = 0; curDy += h1 * scale;
    }
    remainingW -= w1; curSx = 0; curDx += w1 * scale;
  }
}

/* ---------- 指针交互（拖拽操作） ---------- */
function initOperateInteraction() {
  canvasEl.addEventListener('pointerdown', e => {
    if (e.button !== 0 || APP.eyepieceOpen) return;
    const hit = pickAt(e.clientX, e.clientY);
    if (!hit) return;
    const inter = APP.interactives[hit.object.uuid];
    if (!inter) return;
    // 拆解模式下仅允许电源/亮度
    const opsAlways = ['power', 'brightness'];
    if (!opsAlways.includes(inter.type) && APP.explodeT > 0.05) {
      toast('拆解模式下无法操作 · 请先组装');
      return;
    }
    dragState.active = true;
    dragState.type = inter.type;
    dragState.data = { ...inter };
    dragState.startX = e.clientX; dragState.startY = e.clientY;
    dragState.lastX = e.clientX; dragState.lastY = e.clientY;
    dragState.moved = false;
    dragState.data.acc = 0;
    try { canvasEl.setPointerCapture(e.pointerId); } catch (err) { /* 合成事件无活动指针 */ }
    if (inter.type === 'nosepiece' || inter.type === 'objective') {
      noseState.dragging = true; noseState.holdVel = 0;
    }
    canvasEl.style.cursor = 'grabbing';
    e.stopPropagation();
  });
  canvasEl.addEventListener('pointermove', e => {
    if (!dragState.active) return;
    const dx = e.clientX - dragState.lastX;
    const dy = e.clientY - dragState.lastY;
    dragState.lastX = e.clientX; dragState.lastY = e.clientY;
    if (Math.abs(e.clientX - dragState.startX) + Math.abs(e.clientY - dragState.startY) > 4) dragState.moved = true;
    const t = dragState.type;
    if (t === 'nosepiece' || t === 'objective') {
      noseState.angle += dx * 0.0072;
      noseState.holdVel = dx * 0.0072 * 60;
      noseState.target = noseState.angle; // 跟随
    } else if (t === 'knobCoarse' || t === 'knobFine') {
      const fine = t === 'knobFine' || e.shiftKey;
      const step = fine ? dy * 0.0016 : dy * 0.011;
      if (fine) APP.focusFine = clamp(APP.focusFine + step, -0.2, 0.2);
      else APP.focusBase = clamp(APP.focusBase + step, 3.4, 10);
      applyFocusVisual();
    } else if (t === 'stage' || t === 'slide') {
      APP.stageX = clamp(APP.stageX + dx * 0.13, -22, 22);
      APP.stageY = clamp(APP.stageY + dy * 0.13, -14, 14);
      applyStageVisual();
    } else if (t === 'iris') {
      APP.iris = clamp(APP.iris - dx * 0.006 - dy * 0.004, 0, 1);
      applyIrisVisual();
    } else if (t === 'diopter') {
      APP.diopter = clamp(APP.diopter - dy * 0.0035, -0.5, 0.5);
      applyDiopterVisual();
    } else if (t === 'brightness') {
      APP.brightness = clamp(APP.brightness - dy * 0.008, 0.1, 1);
      applyIllumVisual();
    }
  });
  const endDrag = e => {
    if (!dragState.active) return;
    const t = dragState.type;
    if (t === 'nosepiece' || t === 'objective') {
      noseState.dragging = false;
      // 惯性 + 最近卡位
      noseState.vel = clamp(noseState.holdVel * 0.02, -2.2, 2.2);
      const nearest = Math.round(-noseState.angle / (Math.PI / 2)) * (Math.PI / 2);
      noseState.target = nearest;
    }
    if (!dragState.moved) {
      // 点击类交互
      if (t === 'eyepiece') toggleEyepiece(true);
      else if (t === 'power') togglePower();
    }
    dragState.active = false;
    canvasEl.style.cursor = 'default';
  };
  canvasEl.addEventListener('pointerup', endDrag);
  canvasEl.addEventListener('pointercancel', endDrag);
  // 兜底：指针捕获失败时在 window 上结束拖拽（幂等）
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}
