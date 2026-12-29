/* ============================================================
 * 03-explode.js — 爆炸拆解编排 / 部件标签 / 悬停高亮
 * ============================================================ */

/* ---------- 拆解控制 ---------- */
let explodeAnim = null; // {from, to, t0, dur}
function setExplode(target, dur = 1.8) {
  APP.explodeTarget = clamp(target, 0, 1);
  explodeAnim = { from: APP.explodeT, to: APP.explodeTarget, t0: performance.now(), dur: dur * 1000 };
  syncExplodeSlider();
}
function updateExplodeAnim() {
  if (explodeAnim) {
    const k = clamp((performance.now() - explodeAnim.t0) / explodeAnim.dur, 0, 1);
    APP.explodeT = lerp(explodeAnim.from, explodeAnim.to, smooth(k));
    if (k >= 1) explodeAnim = null;
  } else {
    // 滑块直接拖动
    APP.explodeT = lerp(APP.explodeT, APP.explodeTarget, 0.35);
  }
  updateExplode(APP.explodeT);
  updatePhaseHint();
}
function phaseText(t) {
  if (t < 0.02) return '';
  if (t < 0.30) return '① 物镜移至侧面';
  if (t < 0.48) return '② 抬起并移开载玻片';
  if (t < 0.70) return '③ 抽出机械载物台';
  return '④ 释放内部透镜元件';
}
function updatePhaseHint() {
  const el = document.getElementById('phaseHint');
  el.textContent = phaseText(APP.explodeT);
  const badge = document.getElementById('modeBadge');
  if (APP.explodeT > 0.05) {
    badge.textContent = '拆解模式';
    badge.classList.remove('working');
  } else {
    badge.textContent = '工作模式';
    badge.classList.add('working');
  }
}
function syncExplodeSlider() {
  document.getElementById('rExplode').value = Math.round(APP.explodeTarget * 1000);
  document.getElementById('vExplode').textContent = Math.round(APP.explodeTarget * 100) + '%';
}

/* ---------- 部件标签 ---------- */
const LABEL_CORE = ['eyepieceR', 'nosepiece', 'obj1', 'stage', 'condenser', 'iris', 'knobCoarse', 'slide', 'base'];
const labelEls = new Map(); // partId -> {el, entry}
function buildLabels() {
  const layer = document.getElementById('labels');
  for (const entry of APP.partList) {
    if (entry.id === 'screws' || entry.id === 'clamp' || entry.id.startsWith('eyeLens') ||
        entry.id.startsWith('fieldLens') || entry.id === 'rack' ||
        entry.id === 'led' || entry.id === 'fieldLensI' || entry.id === 'diffuser' ||
        entry.id === 'condenserLens') continue;
    const el = document.createElement('div');
    el.className = 'part-label';
    el.textContent = entry.name;
    el.dataset.part = entry.id;
    layer.appendChild(el);
    labelEls.set(entry.id, { el, entry });
  }
  layer.addEventListener('pointerenter', e => {}, true);
}
const _projV = new THREE.Vector3();
let _labelKey = '';
function updateLabels() {
  const layer = document.getElementById('labels');
  // 脏检查：视角与状态未变化时跳过 DOM 写入
  const key = [
    camera.position.x.toFixed(1), camera.position.y.toFixed(1), camera.position.z.toFixed(1),
    APP.explodeT.toFixed(3), APP.hoverPart || '', APP.labelsOn,
    innerWidth, innerHeight,
    noseState.angle.toFixed(2), APP.stageX.toFixed(1), APP.stageY.toFixed(1), focusMM().toFixed(2),
  ].join('|');
  if (key === _labelKey) return;
  _labelKey = key;
  const showAll = APP.explodeT > 0.12;
  for (const [id, { el, entry }] of labelEls) {
    const show = APP.labelsOn && (showAll || LABEL_CORE.includes(id) || id === APP.hoverPart);
    if (!show) { el.style.display = 'none'; continue; }
    entry.anchor.updateWorldMatrix(true, false);
    _projV.copy(entry.labelOffset);
    entry.anchor.localToWorld(_projV);
    _projV.project(camera);
    if (_projV.z > 1 || _projV.z < -1) { el.style.display = 'none'; continue; }
    const x = (_projV.x * 0.5 + 0.5) * innerWidth;
    const y = (-_projV.y * 0.5 + 0.5) * innerHeight;
    if (x < -80 || x > innerWidth + 80 || y < -40 || y > innerHeight + 40) { el.style.display = 'none'; continue; }
    el.style.display = 'block';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.classList.toggle('hot', id === APP.hoverPart);
    el.classList.toggle('dim', !!(APP.hoverPart && id !== APP.hoverPart));
  }
}

/* ---------- 悬停拾取 ---------- */
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let hoverPart = null;
function pickAt(clientX, clientY) {
  pointerNDC.set((clientX / innerWidth) * 2 - 1, -(clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(APP.pickables, false);
  return hits.length ? hits[0] : null;
}
function updateHover(e) {
  if (APP.eyepieceOpen || dragState.active || camState.dragging) return;
  const hit = pickAt(e.clientX, e.clientY);
  let partId = null, inter = null;
  if (hit) {
    partId = hit.object.userData.partId || null;
    inter = APP.interactives[hit.object.uuid] || null;
  }
  if (partId !== hoverPart) {
    if (hoverPart) highlightPart(hoverPart, false);
    hoverPart = partId;
    if (hoverPart) highlightPart(hoverPart, true);
    APP.hoverPart = hoverPart;
    const info = document.getElementById('partInfo');
    if (hoverPart) {
      const entry = APP.parts[hoverPart];
      const act = inter ? interactiveHint(inter.type) : '';
      info.innerHTML = '<b>' + entry.name + '</b>' + (act ? ' · <span style="color:var(--acc2)">' + act + '</span>' : '') + '<br>' + entry.desc;
      canvasEl.style.cursor = inter ? 'grab' : 'help';
    } else {
      info.innerHTML = '将光标悬停在仪器部件上<br>查看名称与说明';
      canvasEl.style.cursor = 'default';
    }
  }
}
function interactiveHint(type) {
  switch (type) {
    case 'nosepiece': case 'objective': return '拖拽切换物镜';
    case 'knobCoarse': return '拖拽对焦';
    case 'knobFine': return '拖拽微调';
    case 'stage': case 'slide': return '拖拽扫描';
    case 'iris': return '拖拽调节光阑';
    case 'diopter': return '拖拽屈光度';
    case 'eyepiece': return '点击观察';
    case 'power': return '点击开关';
    case 'brightness': return '拖拽亮度';
  }
  return '';
}

/* ---------- 拖拽状态（供 04 使用） ---------- */
const dragState = {
  active: false, type: null, startX: 0, startY: 0, mesh: null,
  data: {}, moved: false,
};

function initExplodeUI() {
  buildLabels();
  const slider = document.getElementById('rExplode');
  slider.addEventListener('input', () => {
    explodeAnim = null;
    APP.explodeTarget = slider.value / 1000;
    document.getElementById('vExplode').textContent = Math.round(APP.explodeTarget * 100) + '%';
  });
  document.getElementById('btnAssemble').addEventListener('click', () => { setExplode(0); sfx('thock'); });
  document.getElementById('btnDisassemble').addEventListener('click', () => { setExplode(1); sfx('thock'); });

  // 标签悬停 → 高亮部件
  const layer = document.getElementById('labels');
  layer.addEventListener('pointerover', e => {
    const el = e.target.closest('.part-label');
    if (!el) return;
    const id = el.dataset.part;
    if (APP.hoverPart && APP.hoverPart !== id) highlightPart(APP.hoverPart, false);
    APP.hoverPart = id; hoverPart = id;
    highlightPart(id, true);
    const entry = APP.parts[id];
    document.getElementById('partInfo').innerHTML = '<b>' + entry.name + '</b><br>' + entry.desc;
  });
  layer.addEventListener('pointerout', e => {
    const el = e.target.closest('.part-label');
    if (!el) return;
    const id = el.dataset.part;
    if (APP.hoverPart === id) { highlightPart(id, false); APP.hoverPart = null; hoverPart = null; }
  });

  canvasEl.addEventListener('pointermove', updateHover);
}
