import {
  STRUCTURE_ORDER,
  STRUCTURES,
  ABILITY_ORDER,
  ABILITIES,
  ECONOMY,
  WORLD_W,
  WORLD_H,
} from './config.js';
import { Game } from './game.js';
import { renderGame, renderMinimap, renderStructureIcon } from './renderer.js';
import { sound } from './audio.js';
import { screenDeltaToWorld } from './isometric.js';

const ABILITY_GLYPHS = {
  airstrike: '✈',
  emp: '⚡',
  overcharge: '✚',
};

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const miniCanvas = document.getElementById('minimap-canvas');
const miniCtx = miniCanvas.getContext('2d');

// Screens & HUD references
const titleScreen = document.getElementById('title-screen');
const titleBestWave = document.getElementById('title-best-wave');
const hud = document.getElementById('hud');
const gameoverScreen = document.getElementById('gameover-screen');

const hudWave = document.getElementById('hud-wave');
const hudWaveStatus = document.getElementById('hud-wave-status');
const hudModifier = document.getElementById('hud-modifier');
const hudCoreHp = document.getElementById('hud-core-hp');
const hudCoreBar = document.getElementById('hud-core-bar');
const hudScrap = document.getElementById('hud-scrap');
const hudEnergy = document.getElementById('hud-energy');
const hudKills = document.getElementById('hud-kills');

const bossWrap = document.getElementById('boss-bar-wrap');
const bossName = document.getElementById('boss-name');
const bossHpText = document.getElementById('boss-hp-text');
const bossHpFill = document.getElementById('boss-hp-fill');
const bossShieldFill = document.getElementById('boss-shield-fill');

const alertBanner = document.getElementById('alert-banner');
const alertTitle = document.getElementById('alert-title');
const alertSub = document.getElementById('alert-sub');

const btnSendWave = document.getElementById('btn-send-wave');
const btnPause = document.getElementById('btn-pause');
const btnAutoWave = document.getElementById('btn-auto-wave');
const btnResetCam = document.getElementById('btn-reset-cam');
const btnMute = document.getElementById('btn-mute');
const speedButtons = Array.from(document.querySelectorAll('[data-speed]'));

const inspPanel = document.getElementById('inspector-panel');
const inspName = document.getElementById('insp-name');
const inspLevel = document.getElementById('insp-level');
const inspStats = document.getElementById('insp-stats');
const inspKills = document.getElementById('insp-kills');
const inspDmg = document.getElementById('insp-dmg');
const inspBuff = document.getElementById('insp-buff');
const inspTargets = document.getElementById('insp-targets');
const btnUpgrade = document.getElementById('btn-upgrade');
const btnSell = document.getElementById('btn-sell');
const modeButtons = Array.from(document.querySelectorAll('.btn-mode'));

const buildDock = document.getElementById('build-dock');
const abilityDock = document.getElementById('ability-dock');
const tooltip = document.getElementById('tooltip');

const buildCardEls = new Map();
const abilityCardEls = new Map();
let uiReady = false;

const game = new Game((evt) => {
  if (!uiReady) return;
  if (evt === 'gameover') showGameOver();
  if (evt === 'banner') syncBanner();
  if (evt === 'selection') syncSelectionUi();
  if (evt === 'state') syncHud();
});

function buildDocks() {
  buildDock.innerHTML = '';
  for (const id of STRUCTURE_ORDER) {
    const spec = STRUCTURES[id];
    const btn = document.createElement('button');
    btn.className = 'build-card';
    btn.dataset.id = id;
    btn.innerHTML = `
      <span class="hotkey-badge">${spec.hotkey}</span>
      <canvas class="build-icon" width="52" height="52"></canvas>
      <span class="card-name">${spec.name}</span>
      <span class="card-cost">${spec.cost}</span>
    `;
    renderStructureIcon(btn.querySelector('canvas'), id);
    btn.addEventListener('click', () => game.selectBuild(id));
    btn.addEventListener('mouseenter', (e) => showStructureTooltip(e.currentTarget, spec));
    btn.addEventListener('mouseleave', hideTooltip);
    buildDock.appendChild(btn);
    buildCardEls.set(id, btn);
  }

  abilityDock.innerHTML = '';
  for (const id of ABILITY_ORDER) {
    const ab = ABILITIES[id];
    const btn = document.createElement('button');
    btn.className = 'ability-card';
    btn.dataset.id = id;
    btn.innerHTML = `
      <span class="hotkey-badge">${ab.hotkey}</span>
      <span class="ab-glyph" style="color:${ab.color}">${ABILITY_GLYPHS[id]}</span>
      <span class="card-name">${ab.name}</span>
      <span class="ab-cost">${ab.cost} EN</span>
      <div class="cd-overlay hidden"></div>
    `;
    btn.addEventListener('click', () => game.selectAbility(id));
    btn.addEventListener('mouseenter', (e) => showAbilityTooltip(e.currentTarget, ab));
    btn.addEventListener('mouseleave', hideTooltip);
    abilityDock.appendChild(btn);
    abilityCardEls.set(id, btn);
  }
}

function showStructureTooltip(el, spec) {
  const lvl0 = spec.levels[0];
  let statLine = `HP ${lvl0.hp}`;
  if (lvl0.dmg) statLine += ` • DMG ${lvl0.dmg} • RATE ${lvl0.fireRate}/s`;
  if (lvl0.range) statLine += ` • RNG ${lvl0.range}`;
  if (lvl0.rateBuff) statLine += ` • BUFF +${Math.round(lvl0.rateBuff * 100)}% • +${lvl0.income}/wave`;
  tooltip.innerHTML = `
    <strong>${spec.name} (${spec.enName}) — ${spec.cost} Scrap</strong>
    <div class="tt-role">${spec.role}</div>
    <div class="tt-stats">${statLine}</div>
    <div>${spec.tip}</div>
  `;
  positionTooltip(el);
}

function showAbilityTooltip(el, ab) {
  tooltip.innerHTML = `
    <strong>${ab.name} (${ab.enName}) — ${ab.cost} EN</strong>
    <div class="tt-stats">คูลดาวน์ ${ab.cooldown}s ${ab.needsTarget ? '• คลิกบนแผนที่เพื่อใช้' : '• กดใช้ทันที'}</div>
    <div>${ab.desc}</div>
  `;
  positionTooltip(el);
}

function positionTooltip(anchor) {
  const r = anchor.getBoundingClientRect();
  tooltip.classList.remove('hidden');
  const tw = tooltip.offsetWidth || 240;
  const left = Math.max(12, Math.min(window.innerWidth - tw - 12, r.left + r.width / 2 - tw / 2));
  tooltip.style.left = `${left}px`;
  tooltip.style.bottom = `${window.innerHeight - r.top + 10}px`;
}

function hideTooltip() {
  tooltip.classList.add('hidden');
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.setViewport(w, h);
}

function syncBanner() {
  if (game.bannerTimer > 0 && game.mode === 'playing') {
    alertBanner.classList.remove('hidden');
    alertTitle.textContent = game.bannerText;
    alertTitle.style.color = game.bannerColor;
    alertSub.textContent = game.bannerSub;
  } else {
    alertBanner.classList.add('hidden');
  }
}

function syncSelectionUi() {
  for (const [id, el] of buildCardEls) {
    el.classList.toggle('selected', game.selectedBuild === id);
    el.classList.toggle('cant-afford', game.scrap < STRUCTURES[id].cost);
  }
  for (const [id, el] of abilityCardEls) {
    el.classList.toggle('selected', game.selectedAbility === id);
  }

  const s = game.selectedStructure;
  if (!s || game.mode !== 'playing') {
    inspPanel.classList.add('hidden');
    return;
  }
  const spec = STRUCTURES[s.type];
  const lvl = spec.levels[s.level];
  inspPanel.classList.remove('hidden');
  inspName.textContent = spec.name;
  inspLevel.textContent = `LV.${s.level + 1}`;
  inspKills.textContent = `กำจัด: ${s.kills}`;
  inspDmg.textContent = `ดาเมจ: ${Math.round(s.totalDamage)}`;

  if (s.type === 'wall') {
    inspStats.textContent = `HP ${Math.round(s.hp)}/${lvl.hp} • เบี่ยงเส้นทางศัตรู`;
  } else if (s.type === 'relay') {
    inspStats.textContent = `เร่งยิง +${Math.round(lvl.rateBuff * 100)}% • +${lvl.income} Scrap/Wave`;
  } else {
    const effRate = (lvl.fireRate * s.rateMult).toFixed(2);
    const effRng = Math.round(lvl.range * s.rangeMult);
    inspStats.textContent = `DMG ${lvl.dmg} • ${effRate}/s • RNG ${effRng}`;
  }

  if (s.rateMult > 1.01) {
    inspBuff.classList.remove('hidden');
    inspBuff.textContent = `OVERDRIVE +${Math.round((s.rateMult - 1) * 100)}%`;
  } else {
    inspBuff.classList.add('hidden');
  }

  if (spec.canAttack) {
    inspTargets.classList.remove('hidden');
    for (const mb of modeButtons) {
      mb.classList.toggle('active', mb.dataset.mode === s.targetMode);
    }
  } else {
    inspTargets.classList.add('hidden');
  }

  if (s.level < spec.levels.length - 1) {
    btnUpgrade.disabled = game.scrap < lvl.upgradeCost;
    btnUpgrade.textContent = `อัปเกรด ${lvl.upgradeCost} (U)`;
  } else {
    btnUpgrade.disabled = true;
    btnUpgrade.textContent = 'เลเวลสูงสุด';
  }
  const refund = Math.round(s.invested * ECONOMY.sellRefundRatio);
  btnSell.textContent = `ขาย +${refund} (X)`;
}

function syncHud() {
  hudWave.textContent = String(game.wave);
  hudScrap.textContent = String(Math.floor(game.scrap));
  hudEnergy.textContent = String(Math.floor(game.energy));
  hudKills.textContent = String(game.kills);
  const unitCount = document.getElementById('hud-unit-count');
  if (unitCount) unitCount.textContent = String(game.units.filter((unit) => unit.hp > 0).length);

  const hp = Math.round(game.coreHp);
  hudCoreHp.textContent = `${hp} / ${game.coreMaxHp}`;
  const hpPct = Math.max(0, Math.min(100, (game.coreHp / game.coreMaxHp) * 100));
  hudCoreBar.style.width = `${hpPct}%`;
  hudCoreBar.style.background =
    hpPct > 50
      ? 'linear-gradient(90deg, #0ea5e9, #38bdf8)'
      : hpPct > 28
      ? 'linear-gradient(90deg, #d97706, #facc15)'
      : 'linear-gradient(90deg, #b91c1c, #ef4444)';

  if (game.waveActive) {
    const rem = game.getEnemiesRemaining();
    hudWaveStatus.textContent = `ศัตรูเหลือ ${rem} ตัว`;
    hudModifier.textContent = game.currentWaveData.modifier.label;
    hudModifier.style.color = game.currentWaveData.modifier.color;
    btnSendWave.disabled = true;
    btnSendWave.textContent = 'กำลังต่อสู้...';
  } else {
    const nextW = game.wave + 1;
    const sec = Math.max(0, Math.ceil(game.prepTimer));
    hudWaveStatus.textContent = game.autoWave ? `เวฟ ${nextW} ใน ${sec} วิ` : `รอสั่งปล่อยเวฟ ${nextW}`;
    hudModifier.textContent = game.nextWaveData.modifier.label;
    hudModifier.style.color = game.nextWaveData.modifier.color;
    btnSendWave.disabled = false;
    if (game.wave >= 1) {
      const bonus = Math.round(ECONOMY.earlySendBonusBase + Math.max(0, game.prepTimer) * ECONOMY.earlySendBonusPerSec);
      btnSendWave.textContent = `ส่งเวฟ ${nextW} (+${bonus})`;
    } else {
      btnSendWave.textContent = 'เริ่ม WAVE 1';
    }
  }

  btnPause.classList.toggle('active', game.paused);
  btnAutoWave.classList.toggle('active', game.autoWave);
  btnMute.textContent = sound.muted ? '🔇' : '🔊';
  for (const sb of speedButtons) {
    sb.classList.toggle('active', !game.paused && Number(sb.dataset.speed) === game.speed);
  }

  // Boss bar
  const boss = game.getActiveBoss();
  if (boss && game.mode === 'playing') {
    bossWrap.classList.remove('hidden');
    bossName.textContent = `${boss.name} (WAVE ${game.wave})`;
    bossHpText.textContent = `${Math.max(0, Math.round(boss.hp))} / ${boss.maxHp}`;
    bossHpFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
    bossShieldFill.style.width = boss.maxShield > 0 ? `${Math.max(0, (boss.shield / boss.maxShield) * 100)}%` : '0%';
  } else {
    bossWrap.classList.add('hidden');
  }

  // Update build affordability & ability cooldown overlays
  for (const [id, el] of buildCardEls) {
    el.classList.toggle('cant-afford', game.scrap < STRUCTURES[id].cost);
  }
  for (const [id, el] of abilityCardEls) {
    const ab = ABILITIES[id];
    const cd = game.abilityCooldowns[id];
    const cdEl = el.querySelector('.cd-overlay');
    const unavailable = cd > 0 || game.energy < ab.cost;
    el.classList.toggle('disabled', unavailable);
    if (cd > 0) {
      cdEl.classList.remove('hidden');
      cdEl.textContent = `${Math.ceil(cd)}s`;
    } else {
      cdEl.classList.add('hidden');
    }
  }

  if (game.selectedStructure) {
    // Keep live kills/damage/upgrade affordance updated
    const s = game.selectedStructure;
    const spec = STRUCTURES[s.type];
    const lvl = spec.levels[s.level];
    inspKills.textContent = `กำจัด: ${s.kills}`;
    inspDmg.textContent = `ดาเมจ: ${Math.round(s.totalDamage)}`;
    if (s.level < spec.levels.length - 1) {
      btnUpgrade.disabled = game.scrap < lvl.upgradeCost;
    }
  }

  syncBanner();
}

function showGameOver() {
  hud.classList.add('hidden');
  gameoverScreen.classList.remove('hidden');
  document.getElementById('go-wave').textContent = String(game.wave);
  document.getElementById('go-best').textContent = String(game.bestWave);
  document.getElementById('go-kills').textContent = String(game.kills);
  document.getElementById('go-dmg').textContent = Math.round(game.totalDamage).toLocaleString();
}

function startRun() {
  titleScreen.classList.add('hidden');
  gameoverScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  game.startGame();
  syncSelectionUi();
  syncHud();
}

// ---------------- Event Bindings ----------------
document.getElementById('btn-deploy').addEventListener('click', startRun);
document.getElementById('btn-redeploy').addEventListener('click', startRun);
btnSendWave.addEventListener('click', () => game.sendWaveEarly());
btnPause.addEventListener('click', () => game.togglePause());
btnAutoWave.addEventListener('click', () => game.toggleAutoWave());
btnResetCam.addEventListener('click', () => game.fitCameraToViewport());
document.getElementById('btn-select-all-units').addEventListener('click', () => game.selectAllSquads());
document.getElementById('btn-train-squad').addEventListener('click', () => {
  game.recruitSquad();
  syncHud();
});
btnMute.addEventListener('click', () => {
  sound.toggleMute();
  syncHud();
});
for (const sb of speedButtons) {
  sb.addEventListener('click', () => game.setSpeed(Number(sb.dataset.speed)));
}

document.getElementById('btn-insp-close').addEventListener('click', () => game.cancelSelection());
btnUpgrade.addEventListener('click', () => game.upgradeSelected());
btnSell.addEventListener('click', () => game.sellSelected());
for (const mb of modeButtons) {
  mb.addEventListener('click', () => game.cycleTargetMode(mb.dataset.mode));
}

// Canvas mouse / iPad touch pan / pinch-zoom controls
let dragMoved = false;
const activeTouches = new Map();
let pinchState = null;
let touchPanStart = null;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 1) {
      touchPanStart = { x: e.clientX, y: e.clientY, camX: game.camera.x, camY: game.camera.y };
    }
    if (activeTouches.size === 2) {
      const pts = Array.from(activeTouches.values());
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      pinchState = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1,
        zoom: game.camera.zoom,
        cx,
        cy,
        camX: game.camera.x,
        camY: game.camera.y,
        anchorWorld: game.screenToWorld(cx, cy),
      };
      return;
    }
    if (activeTouches.size === 1) {
      dragMoved = false;
      game.pointerScreen.x = e.clientX;
      game.pointerScreen.y = e.clientY;
    }
    return;
  }

  dragMoved = false;
  if (e.button === 1 || e.button === 2) {
    game.isPanning = true;
    game.panStart = {
      x: e.clientX,
      y: e.clientY,
      camX: game.camera.x,
      camY: game.camera.y,
    };
    return;
  }
  if (e.button === 0) {
    game.pointerScreen.x = e.clientX;
    game.pointerScreen.y = e.clientY;
    game.handleCanvasClick(e.clientX, e.clientY, 0);
  }
});

window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size === 2 && pinchState) {
      const pts = Array.from(activeTouches.values());
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const nextZoom = Math.max(
        game.camera.minZoom,
        Math.min(game.camera.maxZoom, pinchState.zoom * (dist / pinchState.dist))
      );
      game.camera.zoom = nextZoom;
      const offset = screenDeltaToWorld(cx - game.viewport.w / 2, cy - game.viewport.h / 2, nextZoom);
      game.camera.x = pinchState.anchorWorld.x - offset.x;
      game.camera.y = pinchState.anchorWorld.y - offset.y;
      game.clampCamera();
      dragMoved = true;
      return;
    }
    if (activeTouches.size === 1 && touchPanStart) {
      const dx = e.clientX - touchPanStart.x;
      const dy = e.clientY - touchPanStart.y;
      if (Math.hypot(dx, dy) > 8) dragMoved = true;
      if (dragMoved) {
        const shift = screenDeltaToWorld(dx, dy, game.camera.zoom);
        game.camera.x = touchPanStart.camX - shift.x;
        game.camera.y = touchPanStart.camY - shift.y;
        game.clampCamera();
      }
    }
  }

  game.pointerScreen.x = e.clientX;
  game.pointerScreen.y = e.clientY;
  if (game.isPanning) {
    const dx = e.clientX - game.panStart.x;
    const dy = e.clientY - game.panStart.y;
    if (Math.hypot(dx, dy) > 5) dragMoved = true;
    const shift = screenDeltaToWorld(dx, dy, game.camera.zoom);
    game.camera.x = game.panStart.camX - shift.x;
    game.camera.y = game.panStart.camY - shift.y;
    game.clampCamera();
  }
});

function handlePointerEnd(e) {
  if (e.pointerType === 'touch') {
    const wasSingle = activeTouches.size === 1 && activeTouches.has(e.pointerId) && !pinchState;
    activeTouches.delete(e.pointerId);
    if (activeTouches.size < 2) pinchState = null;
    if (activeTouches.size === 1) {
      const remaining = activeTouches.values().next().value;
      touchPanStart = { x: remaining.x, y: remaining.y, camX: game.camera.x, camY: game.camera.y };
      dragMoved = true;
    }
    if (activeTouches.size === 0) touchPanStart = null;
    if (wasSingle && !dragMoved && e.type === 'pointerup' && game.mode === 'playing') {
      game.pointerScreen.x = e.clientX;
      game.pointerScreen.y = e.clientY;
      game.handleCanvasClick(e.clientX, e.clientY, 0);
    }
    if (activeTouches.size === 0) dragMoved = false;
    return;
  }

  if (e.button === 2 && !dragMoved && e.type === 'pointerup' && game.mode === 'playing') {
    game.cancelSelection();
  }
  if (e.button === 1 || e.button === 2) {
    game.isPanning = false;
  }
}

window.addEventListener('pointerup', handlePointerEnd);
window.addEventListener('pointercancel', handlePointerEnd);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const before = game.screenToWorld(e.clientX, e.clientY);
    const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
    game.camera.zoom = Math.max(
      game.camera.minZoom,
      Math.min(game.camera.maxZoom, game.camera.zoom * zoomFactor)
    );
    const after = game.screenToWorld(e.clientX, e.clientY);
    game.camera.x += before.x - after.x;
    game.camera.y += before.y - after.y;
    game.clampCamera();
  },
  { passive: false }
);

// Interactive minimap pan
let miniDragging = false;
function moveCamFromMinimap(e) {
  const r = miniCanvas.getBoundingClientRect();
  const rx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  const ry = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
  game.camera.x = rx * WORLD_W;
  game.camera.y = ry * WORLD_H;
  game.clampCamera();
}
miniCanvas.addEventListener('pointerdown', (e) => {
  miniDragging = true;
  moveCamFromMinimap(e);
});
window.addEventListener('pointermove', (e) => {
  if (miniDragging) moveCamFromMinimap(e);
});
window.addEventListener('pointerup', () => {
  miniDragging = false;
});
window.addEventListener('pointercancel', () => {
  miniDragging = false;
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  game.keys.add(e.code);

  if (game.mode !== 'playing') {
    if (e.code === 'Enter') startRun();
    return;
  }

  if (e.key >= '1' && e.key <= '7') {
    const idx = Number(e.key) - 1;
    if (STRUCTURE_ORDER[idx]) game.selectBuild(STRUCTURE_ORDER[idx]);
  } else if (e.code === 'KeyQ') {
    game.selectAbility('airstrike');
  } else if (e.code === 'KeyE') {
    game.selectAbility('emp');
  } else if (e.code === 'KeyR') {
    game.selectAbility('overcharge');
  } else if (e.code === 'KeyP') {
    game.togglePause();
  } else if (e.code === 'KeyF') {
    game.sendWaveEarly();
  } else if (e.code === 'KeyU') {
    game.upgradeSelected();
  } else if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') {
    if (game.selectedStructure) game.sellSelected();
  } else if (e.code === 'KeyM') {
    sound.toggleMute();
    syncHud();
  } else if (e.code === 'Space') {
    game.fitCameraToViewport();
  } else if (e.code === 'Escape') {
    game.cancelSelection();
  }
});

window.addEventListener('keyup', (e) => {
  game.keys.delete(e.code);
});

window.addEventListener('resize', resize);

// Bootstrap & main animation loop
buildDocks();
resize();
uiReady = true;
syncHud();
if (game.bestWave > 0) {
  titleBestWave.textContent = `สถิติสูงสุด: Wave ${game.bestWave}`;
}

let lastTime = performance.now();
let uiAccum = 0;

function frame(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  game.update(dt);
  renderGame(ctx, game, game.viewport.w, game.viewport.h);

  if (game.mode === 'playing') {
    renderMinimap(miniCtx, game, miniCanvas.width, miniCanvas.height);
    uiAccum += dt;
    if (uiAccum >= 0.1) {
      uiAccum = 0;
      syncHud();
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
