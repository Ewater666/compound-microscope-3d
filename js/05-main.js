/* ============================================================
 * 05-main.js — UI 绑定 / 键盘 / 自动演示 / 主循环 / 启动
 * ============================================================ */

/* ---------- 标本切换 ---------- */
function setSpecimen(id, silent = false) {
  APP.specimen = id;
  document.querySelectorAll('#specChips .chip').forEach(c => c.classList.toggle('on', c.dataset.s === id));
  updateSlideTexture();
  if (!silent) sfx('tick');
}

/* ---------- UI 绑定 ---------- */
function bindUI() {
  // 物镜分段按钮
  document.querySelectorAll('#objSeg button').forEach(b => {
    b.addEventListener('click', () => setMag(parseInt(b.dataset.i)));
  });
  const bindRange = (id, fn) => {
    document.getElementById(id).addEventListener('input', e => fn(parseFloat(e.target.value)));
  };
  bindRange('rCoarse', v => { APP.focusBase = 3.4 + v / 1000 * 6.6; applyFocusVisual(); });
  bindRange('rFine', v => { APP.focusFine = v / 500 * 0.2; applyFocusVisual(); });
  bindRange('rStageX', v => { APP.stageX = v / 220 * 22; applyStageVisual(); });
  bindRange('rStageY', v => { APP.stageY = v / 140 * 14; applyStageVisual(); });
  bindRange('rIris', v => { APP.iris = v / 1000; applyIrisVisual(); });
  bindRange('rDiopter', v => { APP.diopter = v / 500 * 0.5; applyDiopterVisual(); });
  bindRange('rBright', v => { APP.brightness = v / 1000; applyIllumVisual(); });

  document.getElementById('swPower').addEventListener('click', togglePower);
  document.querySelectorAll('#specChips .chip').forEach(c => {
    c.addEventListener('click', () => setSpecimen(c.dataset.s));
  });

  // 顶栏
  document.getElementById('btnTheme').addEventListener('click', () => {
    applyTheme(APP.theme === 'dark' ? 'light' : 'dark');
    sfx('click');
  });
  document.getElementById('btnLabels').addEventListener('click', e => {
    APP.labelsOn = !APP.labelsOn;
    e.currentTarget.classList.toggle('on', APP.labelsOn);
    sfx('click');
  });
  document.getElementById('btnSound').addEventListener('click', e => {
    APP.soundOn = !APP.soundOn;
    e.currentTarget.textContent = APP.soundOn ? '🔊' : '🔇';
    e.currentTarget.classList.toggle('on', APP.soundOn);
  });
  document.getElementById('btnSpin').addEventListener('click', e => {
    APP.spinning = !APP.spinning;
    e.currentTarget.textContent = APP.spinning ? '⏸' : '▶';
    e.currentTarget.classList.toggle('on', APP.spinning);
    sfx('click');
  });
  document.getElementById('btnHelp').addEventListener('click', () => {
    document.getElementById('help').hidden = false;
    sfx('click');
  });
  document.getElementById('helpClose').addEventListener('click', () => {
    document.getElementById('help').hidden = true;
  });
  document.getElementById('help').addEventListener('click', e => {
    if (e.target.id === 'help') e.currentTarget.hidden = true;
  });
  document.getElementById('btnDemo').addEventListener('click', () => runDemo());
}

/* ---------- 键盘控制 ---------- */
function bindKeyboard() {
  window.addEventListener('keydown', e => {
    if (e.repeat && ['KeyV', 'KeyT', 'KeyL', 'KeyP', 'KeyG'].includes(e.code)) return;
    const stepC = e.shiftKey ? 0.02 : 0.14;   // 粗调
    const stepF = 0.015;                       // 微调
    let handled = true;
    switch (e.code) {
      case 'ArrowUp': APP.focusBase = clamp(APP.focusBase + stepC, 3.4, 10); applyFocusVisual(); break;
      case 'ArrowDown': APP.focusBase = clamp(APP.focusBase - stepC, 3.4, 10); applyFocusVisual(); break;
      case 'ArrowRight': APP.focusFine = clamp(APP.focusFine + stepF, -0.2, 0.2); applyFocusVisual(); break;
      case 'ArrowLeft': APP.focusFine = clamp(APP.focusFine - stepF, -0.2, 0.2); applyFocusVisual(); break;
      case 'BracketRight': APP.iris = clamp(APP.iris + 0.08, 0, 1); applyIrisVisual(); break;
      case 'BracketLeft': APP.iris = clamp(APP.iris - 0.08, 0, 1); applyIrisVisual(); break;
      case 'Digit1': setSpecimen('onion'); break;
      case 'Digit2': setSpecimen('oral'); break;
      case 'Digit3': setSpecimen('spirogyra'); break;
      case 'Digit4': setSpecimen('yeast'); break;
      case 'KeyV': case 'KeyE': toggleEyepiece(); break;
      case 'KeyW': APP.stageY = clamp(APP.stageY - 1, -14, 14); applyStageVisual(); break;
      case 'KeyS': APP.stageY = clamp(APP.stageY + 1, -14, 14); applyStageVisual(); break;
      case 'KeyA': APP.stageX = clamp(APP.stageX - 1, -22, 22); applyStageVisual(); break;
      case 'KeyD': APP.stageX = clamp(APP.stageX + 1, -22, 22); applyStageVisual(); break;
      case 'KeyP': togglePower(); break;
      case 'Minus': APP.brightness = clamp(APP.brightness - 0.08, 0.1, 1); applyIllumVisual(); break;
      case 'Equal': APP.brightness = clamp(APP.brightness + 0.08, 0.1, 1); applyIllumVisual(); break;
      case 'Space': APP.spinning = !APP.spinning;
        document.getElementById('btnSpin').textContent = APP.spinning ? '⏸' : '▶';
        document.getElementById('btnSpin').classList.toggle('on', APP.spinning); break;
      case 'KeyG': runDemo(); break;
      case 'KeyT': applyTheme(APP.theme === 'dark' ? 'light' : 'dark'); sfx('click'); break;
      case 'KeyL': APP.labelsOn = !APP.labelsOn;
        document.getElementById('btnLabels').classList.toggle('on', APP.labelsOn); break;
      case 'KeyM': APP.soundOn = !APP.soundOn;
        document.getElementById('btnSound').textContent = APP.soundOn ? '🔊' : '🔇';
        document.getElementById('btnSound').classList.toggle('on', APP.soundOn); break;
      case 'Escape':
        if (APP.eyepieceOpen) toggleEyepiece(false);
        else document.getElementById('help').hidden = true;
        break;
      case 'Digit0': setExplode(0); break;
      case 'Digit9': setExplode(1); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });
}

/* ---------- 自动演示 ---------- */
let demoToken = 0;
async function runDemo() {
  const btn = document.getElementById('btnDemo');
  if (APP.demoRunning) {
    APP.demoRunning = false; demoToken++;
    btn.textContent = '▶ 自动演示'; btn.classList.remove('on');
    toast('演示已停止');
    return;
  }
  APP.demoRunning = true;
  const my = ++demoToken;
  btn.textContent = '■ 停止演示'; btn.classList.add('on');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const alive = () => APP.demoRunning && my === demoToken;
  toast('自动演示 · 开始');
  try {
    setExplode(0, 1.8); await wait(2000); if (!alive()) return;
    APP.power = true; document.getElementById('swPower').classList.add('on');
    APP.brightness = 0.85; applyIllumVisual();
    setSpecimen('onion', true);
    setMag(1); await wait(1500); if (!alive()) return;
    toggleEyepiece(true); await wait(900); if (!alive()) return;
    APP.focusBase = 5.9; applyFocusVisual(); await wait(1100); if (!alive()) return;
    APP.focusBase = 5; APP.focusFine = 0; applyFocusVisual(); await wait(1000); if (!alive()) return;
    APP.iris = 0.22; applyIrisVisual(); await wait(1200); if (!alive()) return;
    APP.iris = 0.85; applyIrisVisual(); await wait(800); if (!alive()) return;
    APP.stageX = 9; applyStageVisual(); await wait(450);
    APP.stageY = 6; applyStageVisual(); await wait(450);
    APP.stageX = -8; applyStageVisual(); await wait(450);
    APP.stageX = 0; APP.stageY = 0; applyStageVisual(); await wait(500); if (!alive()) return;
    setSpecimen('spirogyra'); await wait(800); if (!alive()) return;
    setMag(2); await wait(1400); if (!alive()) return;
    setMag(0); await wait(1100); if (!alive()) return;
    toggleEyepiece(false); await wait(500); if (!alive()) return;
    setExplode(1, 3.4); await wait(4400); if (!alive()) return;
    setExplode(0, 2.6); await wait(2900); if (!alive()) return;
    toast('自动演示结束');
  } finally {
    APP.demoRunning = false;
    btn.textContent = '▶ 自动演示'; btn.classList.remove('on');
  }
}

/* ---------- 主循环 ---------- */
function animateLoop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateCamera(dt);
  updateExplodeAnim();
  updateNosepiece(dt);
  updateLabels();
  drawEyepiece();
  renderer.render(scene, camera);
}

/* ---------- 启动 ---------- */
window.addEventListener('error', e => {
  const d = document.createElement('div');
  d.id = 'bootError';
  const st = (e.error && e.error.stack ? e.error.stack.split('\n').slice(0, 4).join(' | ') : '');
  d.textContent = 'Uncaught: ' + e.message + ' @line ' + (e.lineno || '?') + ' ' + st;
  d.style.cssText = 'position:fixed;top:0;left:0;z-index:9999;background:#a00;color:#fff;font-size:11px;padding:4px;max-width:60vw;';
  document.body.appendChild(d);
});
function boot() {
  initTextures();
  initMaterials();
  initRenderer();
  initEnvironments();
  initLights();
  initCameraControl();
  buildMicroscope();
  initExplodeUI();
  initOperateInteraction();
  initEyepieceView();
  bindUI();
  bindKeyboard();

  // 初始状态
  applyTheme('dark', false);
  applyFocusVisual();
  applyStageVisual();
  applyIrisVisual();
  applyDiopterVisual();
  applyIllumVisual();
  updateSlideTexture();
  noseState.angle = 0;
  setMag(1, true);
  syncMagUI();

  // URL 参数钩子（用于验证与分享特定状态）
  try {
    const h = new URLSearchParams(location.hash.slice(1));
    if (h.get('theme')) applyTheme(h.get('theme') === 'light' ? 'light' : 'dark', false);
    if (h.get('spin') === '0') { APP.spinning = false; document.getElementById('btnSpin').textContent = '▶'; document.getElementById('btnSpin').classList.remove('on'); }
    if (h.get('labels') === '0') { APP.labelsOn = false; document.getElementById('btnLabels').classList.remove('on'); }
    if (h.get('mag')) setMag(parseInt(h.get('mag'), 10) || 0, true);
    if (h.get('spec')) setSpecimen(h.get('spec'), true);
    if (h.get('focus')) { APP.focusBase = clamp(parseFloat(h.get('focus')) || 5, 3.4, 10); applyFocusVisual(); }
    if (h.get('iris')) { APP.iris = clamp(parseFloat(h.get('iris')) || 0.8, 0, 1); applyIrisVisual(); }
    if (h.get('stage')) { APP.stageX = clamp(parseFloat(h.get('stage')) || 0, -22, 22); applyStageVisual(); }
    if (h.get('sy')) { APP.stageY = clamp(parseFloat(h.get('sy')) || 0, -14, 14); applyStageVisual(); }
    if (h.get('explode')) setExplode(clamp(parseFloat(h.get('explode')) || 0, 0, 1), 1.2);
    if (h.get('eyepiece') === '1') toggleEyepiece(true);
    if (h.get('snap') === '1') { noseState.angle = noseState.target; noseState.vel = 0; }
    if (h.get('autotest')) {
      // 页面内合成指针事件：验证 拾取→拖拽→状态→UI 全链路
      (() => {
        camera.position.setFromSpherical(camState.sph).add(camState.target);
        camera.lookAt(camState.target);
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        const log = [];
        const fire = (type, x, y) => canvasEl.dispatchEvent(new PointerEvent(type, {
          bubbles: true, cancelable: true, clientX: x, clientY: y,
          pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true,
        }));
        const proj = v3 => { const p = v3.clone().project(camera); return [(p.x * 0.5 + 0.5) * innerWidth, (-p.y * 0.5 + 0.5) * innerHeight]; };
        const W = new THREE.Vector3();
        const drag = (from, dx, dy, steps = 6) => {
          fire('pointerdown', from[0], from[1]);
          for (let i = 1; i <= steps; i++) fire('pointermove', from[0] + dx * i / steps, from[1] + dy * i / steps);
          fire('pointerup', from[0] + dx, from[1] + dy);
        };
        const flushLog = () => {
          const d = document.createElement('div');
          d.id = 'probeOut2';
          d.textContent = log.join(' || ');
          d.style.cssText = 'position:fixed;top:0;left:0;z-index:9999;background:#020;color:#fff;font-size:12px;padding:4px;max-width:90vw;';
          document.body.appendChild(d);
        };
        try {
          log.push('step0 ready');
          if (h.get('at') === 'base') {
            // 底座专项：悬停扫过 → 单击 → 拖拽（轨道）
            const desc = p => { const hit2 = pickAt(p[0], p[1]); return hit2 ? (APP.interactives[hit2.object.uuid] ? APP.interactives[hit2.object.uuid].type : hit2.object.userData.partId) : 'NONE'; };
            const bp = new THREE.Vector3(-40, 34, 80);
            const p1 = proj(bp);
            console.log('[BT] projected');
            log.push('base probe hit: ' + desc(p1) + ' screen=' + p1.map(v => v.toFixed(0)).join(','));
            console.log('[BT] probe logged');
            for (let i = 0; i < 5; i++) fire('pointermove', p1[0] + i * 10, p1[1] + i * 4);   // 悬停扫过
            console.log('[BT] hover sweep done');
            log.push('hover done, hoverPart=' + (APP.hoverPart || 'null'));
            log.push('step3 hover ok');
            fire('pointerdown', p1[0], p1[1]);
            console.log('[BT] down done');
            fire('pointerup', p1[0], p1[1]);                                                   // 单击
            console.log('[BT] up done');
            log.push('click done');
            log.push('step4 click ok');
            console.log('[BT] drag start');
            drag(p1, 120, 40);                                                                  // 拖拽=轨道旋转
            console.log('[BT] drag done');
            log.push('orbit drag done, dragging=' + camState.dragging + ' theta=' + camState.sph.theta.toFixed(2));
            flushLog();   // 跳过后续部件测试（先输出日志再返回）
            return;
          }
          // 1) 拖拽转换器（水平）
          const np = noseGroup.getWorldPosition(W).add(new THREE.Vector3(22, -6, 18));
          const a0 = noseState.angle;
          drag(proj(np), 130, 0);
          log.push('nose drag: angle ' + a0.toFixed(2) + '->' + noseState.angle.toFixed(2) + ' target=' + noseState.target.toFixed(2) + ' mag=' + APP.magIndex);
          // 2) 拖拽粗调钮（垂直）
          const kp = knobCoarseGroup.getWorldPosition(W).add(new THREE.Vector3(26, 0, 0));
          const f0 = APP.focusBase;
          drag(proj(kp), 0, 150);
          log.push('focus drag: ' + f0.toFixed(2) + '->' + APP.focusBase.toFixed(2));
          // 3) 拖拽载物台
          const sp = stageAssembly.getWorldPosition(W).add(new THREE.Vector3(-50, 6, 20));
          const s0 = [APP.stageX, APP.stageY];
          drag(proj(sp), 90, -60);
          log.push('stage drag: [' + s0 + '] -> [' + APP.stageX.toFixed(1) + ',' + APP.stageY.toFixed(1) + ']');
          // 4) 拖拽光阑杆（水平左）
          const ip = irisGroup.getWorldPosition(W).add(new THREE.Vector3(24, 0, 0));
          const i0 = APP.iris;
          drag(proj(ip), -110, 0);
          log.push('iris drag: ' + i0.toFixed(2) + '->' + APP.iris.toFixed(2));
          // 5) 拖拽屈光度环（取环面朝向相机的侧表面点）
          const dg = APP.parts.diopterR.group;
          const dCenter = dg.getWorldPosition(new THREE.Vector3());
          const dAxis = new THREE.Vector3(0, 1, 0).applyQuaternion(dg.getWorldQuaternion(new THREE.Quaternion()));
          const dToCam = camera.position.clone().sub(dCenter);
          const dPerp = dToCam.clone().sub(dAxis.clone().multiplyScalar(dToCam.dot(dAxis))).normalize();
          const dp = dCenter.clone().add(dPerp.multiplyScalar(14.0));
          const d0 = APP.diopter;
          const dpc = proj(dp);
          const dhit = pickAt(dpc[0], dpc[1]);
          log.push('diopter probe hit: ' + (dhit ? (APP.interactives[dhit.object.uuid] ? APP.interactives[dhit.object.uuid].type : dhit.object.userData.partId || dhit.object.type) : 'NONE') + ' screen=' + dpc.map(v => v.toFixed(0)).join(','));
          drag(dpc, 0, 70);
          log.push('diopter drag: ' + d0.toFixed(2) + '->' + APP.diopter.toFixed(2));
          // 6) 键盘：标本 3、光阑 ]、微调 →
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit3', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'BracketRight', bubbles: true }));
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true }));
          log.push('keys: spec=' + APP.specimen + ' iris=' + APP.iris.toFixed(2) + ' fine=' + APP.focusFine.toFixed(3));
          // 7) 点击右目镜 → 打开目镜视图
          const ep = APP.parts.eyepieceR.group.getWorldPosition(W).add(new THREE.Vector3(0, 16, 0));
          const pc = proj(ep);
          fire('pointerdown', pc[0], pc[1]);
          fire('pointerup', pc[0], pc[1]);
          log.push('eyepiece open=' + APP.eyepieceOpen);
        } catch (err) {
          log.push('AUTOTEST ERROR: ' + err.message);
        }
        flushLog();
      })();
    }
    if (h.get('dist') || h.get('phi') || h.get('theta')) {
      if (h.get('dist')) camState.sph.radius = parseFloat(h.get('dist'));
      if (h.get('phi')) camState.sph.phi = parseFloat(h.get('phi'));
      if (h.get('theta')) camState.sph.theta = parseFloat(h.get('theta'));
    }
    if (h.get('probe')) {
      const V = () => new THREE.Vector3();
      const f = v => v.toArray().map(x => x.toFixed(1)).join(',');
      const info = [];
      info.push('slide pos=' + f(slideGroup.position) + ' world=' + f(slideGroup.getWorldPosition(V())));
      info.push('slide vis=' + slideGroup.visible + ' kids=' + slideGroup.children.length);
      info.push('specmap=' + (slideSpecimenPlane.material.map ? 'yes' : 'no') + ' op=' + slideSpecimenPlane.material.opacity.toFixed(2));
      info.push('nose angle=' + noseState.angle.toFixed(3) + ' target=' + noseState.target.toFixed(3));
      info.push('objs=' + objectiveWraps.map(o => o.wrap.getWorldPosition(V()).toArray().map(x => x.toFixed(0)).join('/')).join(' | '));
      info.push('activeTip=' + f(objectiveWraps[APP.magIndex].wrap.localToWorld(V().set(0, -OBJECTIVES[APP.magIndex].len, 0))));
      info.push('noseMount=' + f(noseMount.position));
      const d = document.createElement('div');
      d.id = 'probeOut';
      d.textContent = info.join(' ;; ');
      d.style.cssText = 'position:fixed;top:0;left:0;z-index:9999;background:#020;color:#fff;font-size:12px;padding:4px;max-width:90vw;white-space:pre-wrap;';
      document.body.appendChild(d);
    }
  } catch (e) { /* 忽略参数错误 */ }

  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });
  window.addEventListener('blur', () => { dragState.active = false; noseState.dragging = false; });

  renderer.setAnimationLoop(animateLoop);
}
boot();
