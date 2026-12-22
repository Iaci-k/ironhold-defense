import {
  GRID_COLS,
  GRID_ROWS,
  TILE_SIZE,
  WORLD_W,
  WORLD_H,
  CORE_CENTER,
  BREACH_GATES,
  TILE,
  ECONOMY,
  STRUCTURES,
  ABILITIES,
  ENEMIES,
  TARGET_MODES,
  generateWave,
} from './config.js';
import {
  inBounds,
  tileIndex,
  computeFlowField,
  allGatesReachable,
  traceGatePath,
  sampleFlowVector,
} from './pathfinding.js';
import { createMapData, bakeTerrainCanvas, createDecalCanvas, stampCrater } from './map.js';
import { sound } from './audio.js';
import { createRtsUnits, updateRtsUnits, handleRtsClick, recruitRtsSquad, selectAllRtsUnits } from './rts.js';
import { isoDeltaToWorld, screenDeltaToWorld, worldToIso } from './isometric.js';

let pixelVfxModule = null;
let pixelVfxLoading = false;

const BEST_WAVE_KEY = 'ironhold_best_wave_v1';

function readBestWave() {
  try {
    return Number(localStorage.getItem(BEST_WAVE_KEY) || 0);
  } catch {
    return 0;
  }
}

function saveBestWave(wave) {
  try {
    localStorage.setItem(BEST_WAVE_KEY, String(wave));
  } catch {
    // Ignore storage quota/privacy errors on iOS/iPadOS
  }
}

export class Game {
  constructor(onUiEvent = () => {}) {
    this.onUiEvent = onUiEvent;
    this.mapData = createMapData();
    this.terrainCanvas = bakeTerrainCanvas(this.mapData);
    this.decalCanvas = createDecalCanvas();

    this.camera = {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      zoom: 1,
      minZoom: 0.68,
      maxZoom: 2.15,
      shake: 0,
      shakeX: 0,
      shakeY: 0,
    };
    this.viewport = { w: 1280, h: 720 };

    // Input state
    this.keys = new Set();
    this.pointerScreen = { x: 0, y: 0 };
    this.pointerWorld = { x: WORLD_W / 2, y: WORLD_H / 2 };
    this.hoverTile = { x: -1, y: -1 };
    this.isPanning = false;
    this.panStart = { x: 0, y: 0, camX: 0, camY: 0 };

    this.bestWave = readBestWave();
    this.time = 0;
    this.ambientDust = this._createAmbientDust(65);
    this.reset('title');
  }

  _createAmbientDust(count) {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: 14 + Math.random() * 22,
        vy: -3 + Math.random() * 6,
        r: 1.2 + Math.random() * 2.2,
        a: 0.14 + Math.random() * 0.24,
      });
    }
    return arr;
  }

  reset(initialMode = 'playing') {
    this.mode = initialMode; // 'title' | 'playing' | 'gameover'
    this.speed = 1;
    this.paused = false;
    this.autoWave = true;

    this.scrap = ECONOMY.startScrap;
    this.energy = ECONOMY.startEnergy;
    this.coreHp = ECONOMY.coreMaxHp;
    this.coreMaxHp = ECONOMY.coreMaxHp;
    this.coreHitFlash = 0;

    this.wave = 0;
    this.waveActive = false;
    this.currentWaveData = null;
    this.nextWaveData = generateWave(1);
    this.waveElapsed = 0;
    this.spawnCursor = 0;
    this.prepTimer = ECONOMY.prepTimeFirst;

    this.kills = 0;
    this.totalDamage = 0;
    this.totalIncome = ECONOMY.startScrap;

    this.nextId = 1;
    createRtsUnits(this);
    this.structures = new Map(); // key "tx,ty" -> structure object
    this.structureList = [];
    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.arcs = [];
    this.rings = [];
    this.particles = [];
    this.floatTexts = [];
    this.airstrikes = [];
    this.pixelEffects = [];

    this.selectedBuild = null; // structure id string
    this.selectedAbility = null; // ability id string
    this.selectedStructure = null; // placed structure ref
    this.selectedUnits = this.selectedUnits || [];

    this.abilityCooldowns = { airstrike: 0, emp: 0, overcharge: 0 };
    this.overchargeTimer = 0;
    this.bannerTimer = 0;
    this.bannerText = '';
    this.bannerSub = '';
    this.bannerColor = '#f0a500';

    // Clear persistent blast decals
    const dctx = this.decalCanvas.getContext('2d');
    dctx.clearRect(0, 0, WORLD_W, WORLD_H);

    // Build initial flow field & preview paths
    this.flowField = computeFlowField(this.mapData.tiles, this.structures);
    this.gatePaths = this._computeGatePaths(this.flowField);
    this.hoverValidation = null;
    this.lastHoverKey = '';

    // Add 2 tasteful starter Autocannon turrets on the east flank? No — give players full freedom
    // with generous starting Scrap so building feels immediately empowering!
    this.fitCameraToViewport();
    this.onUiEvent('state');
  }

  startGame() {
    sound.unlock();
    this.reset('playing');
    this.showBanner('WAVE 1 กำลังมา', 'แตะเลือกหน่วยรบ แล้วแตะพื้นเพื่อเคลื่อนที่ หรือแตะศัตรูเพื่อโจมตี', '#f0a500', 3.4);
  }

  recruitSquad() {
    const ok = recruitRtsSquad(this);
    if (!ok) sound.playError();
    return ok;
  }

  selectAllSquads() {
    selectAllRtsUnits(this);
  }

  fitCameraToViewport() {
    // Fit the complete diamond-shaped battlefield, not the old rectangular map.
    const isoWidth = (WORLD_W + WORLD_H) * Math.SQRT1_2;
    const isoHeight = (WORLD_W + WORLD_H) * (Math.SQRT1_2 * 0.5);
    const fit = Math.max(0.34, Math.min(1.18, Math.min(
      this.viewport.w / (isoWidth * 1.06),
      this.viewport.h / (isoHeight * 1.16)
    )));
    this.camera.minZoom = Math.max(0.32, fit * 0.78);
    this.camera.zoom = fit;
    this.camera.x = WORLD_W / 2;
    this.camera.y = WORLD_H / 2;
    this.clampCamera();
  }

  setViewport(w, h) {
    this.viewport.w = Math.max(320, w);
    this.viewport.h = Math.max(240, h);
    if (this.mode === 'title') {
      this.fitCameraToViewport();
    } else {
      const isoWidth = (WORLD_W + WORLD_H) * Math.SQRT1_2;
      const isoHeight = (WORLD_W + WORLD_H) * (Math.SQRT1_2 * 0.5);
      const fit = Math.min(this.viewport.w / (isoWidth * 1.06), this.viewport.h / (isoHeight * 1.16));
      this.camera.minZoom = Math.max(0.32, fit * 0.78);
      this.clampCamera();
    }
  }

  clampCamera() {
    // Keep a generous pan margin; the diamond projection changes the visible world bounds.
    const margin = 190;
    this.camera.x = Math.max(-margin, Math.min(WORLD_W + margin, this.camera.x));
    this.camera.y = Math.max(-margin, Math.min(WORLD_H + margin, this.camera.y));
  }

  screenToWorld(sx, sy) {
    const worldOffset = isoDeltaToWorld(
      (sx - this.viewport.w / 2) / this.camera.zoom,
      (sy - this.viewport.h / 2) / this.camera.zoom
    );
    return { x: this.camera.x + worldOffset.x, y: this.camera.y + worldOffset.y };
  }

  _computeGatePaths(dist) {
    const map = {};
    for (const gate of BREACH_GATES) {
      map[gate.id] = traceGatePath(dist, gate);
    }
    return map;
  }

  _recomputeBuffs() {
    for (const s of this.structureList) {
      s.rateMult = 1;
      s.rangeMult = 1;
      s.linkedRelays = [];
    }
    for (const relay of this.structureList) {
      if (relay.type !== 'relay') continue;
      const spec = STRUCTURES.relay.levels[relay.level];
      for (const target of this.structureList) {
        if (target === relay || target.type === 'relay' || target.type === 'wall') continue;
        const d = Math.hypot(target.x - relay.x, target.y - relay.y);
        if (d <= spec.range) {
          target.rateMult += spec.rateBuff;
          target.rangeMult = Math.max(target.rangeMult, 1 + spec.rangeBuff);
          target.linkedRelays.push(relay);
        }
      }
    }
  }

  showBanner(text, sub = '', color = '#f0a500', duration = 3.0) {
    this.bannerText = text;
    this.bannerSub = sub;
    this.bannerColor = color;
    this.bannerTimer = duration;
    this.onUiEvent('banner');
  }

  // ---------------- Player Actions ----------------

  selectBuild(typeId) {
    sound.unlock();
    if (this.mode !== 'playing') return;
    if (this.selectedBuild === typeId) {
      this.selectedBuild = null;
    } else {
      this.selectedBuild = typeId;
      this.selectedAbility = null;
      this.selectedStructure = null;
      this.selectedUnits = [];
      for (const unit of this.units || []) unit.selected = false;
    }
    this.lastHoverKey = '';
    this.onUiEvent('selection');
  }

  selectAbility(abilityId) {
    sound.unlock();
    if (this.mode !== 'playing') return;
    const spec = ABILITIES[abilityId];
    if (!spec) return;
    if (this.abilityCooldowns[abilityId] > 0 || this.energy < spec.cost) {
      sound.playError();
      return;
    }
    if (!spec.needsTarget) {
      this._castOvercharge();
      return;
    }
    if (this.selectedAbility === abilityId) {
      this.selectedAbility = null;
    } else {
      this.selectedAbility = abilityId;
      this.selectedBuild = null;
      this.selectedStructure = null;
      this.selectedUnits = [];
      for (const unit of this.units || []) unit.selected = false;
    }
    this.onUiEvent('selection');
  }

  cancelSelection() {
    this.selectedBuild = null;
    this.selectedAbility = null;
    this.selectedStructure = null;
    this.selectedUnits = [];
    for (const unit of this.units || []) unit.selected = false;
    this.hoverValidation = null;
    this.onUiEvent('selection');
  }

  setSpeed(spd) {
    this.paused = spd === 0;
    if (spd > 0) this.speed = spd;
    this.onUiEvent('state');
  }

  togglePause() {
    this.paused = !this.paused;
    this.onUiEvent('state');
  }

  toggleAutoWave() {
    this.autoWave = !this.autoWave;
    this.onUiEvent('state');
  }

  sendWaveEarly() {
    sound.unlock();
    if (this.mode !== 'playing') return;
    if (this.waveActive) return;
    if (this.wave >= 1) {
      const bonus = Math.round(
        ECONOMY.earlySendBonusBase + Math.max(0, this.prepTimer) * ECONOMY.earlySendBonusPerSec
      );
      this.scrap += bonus;
      this.totalIncome += bonus;
      this._addFloatText(CORE_CENTER.x, CORE_CENTER.y - 52, `+${bonus} ส่งเร็ว`, '#ffd166', 1.15);
    }
    this._startNextWave();
  }

  validatePlacement(tx, ty, typeId) {
    if (!typeId || !STRUCTURES[typeId]) return { valid: false, reason: '' };
    const spec = STRUCTURES[typeId];
    if (!inBounds(tx, ty)) return { valid: false, reason: 'นอกพื้นที่' };
    const t = this.mapData.tiles[tileIndex(tx, ty)];
    if (t === TILE.ROCK || t === TILE.BLOCKED) return { valid: false, reason: 'หน้าผาหิน' };
    if (t === TILE.CORE) return { valid: false, reason: 'ฐานบัญชาการ' };
    if (t === TILE.SPAWN) return { valid: false, reason: 'จุดเกิดศัตรู' };

    const key = `${tx},${ty}`;
    if (this.structures.has(key)) return { valid: false, reason: 'มีสิ่งปลูกสร้างแล้ว' };

    if (this.scrap < spec.cost) return { valid: false, reason: 'Scrap ไม่พอ' };

    // Prevent placing directly on top of ground enemies
    const cx = (tx + 0.5) * TILE_SIZE;
    const cy = (ty + 0.5) * TILE_SIZE;
    for (const e of this.enemies) {
      if (e.flying) continue;
      if (Math.abs(e.x - cx) < TILE_SIZE * 0.55 && Math.abs(e.y - cy) < TILE_SIZE * 0.55) {
        return { valid: false, reason: 'มีศัตรูอยู่ในช่องนี้' };
      }
    }

    // BFS anti-block guarantee (cannot seal off ANY breach gate!)
    const testField = computeFlowField(this.mapData.tiles, this.structures, key);
    if (!allGatesReachable(testField)) {
      return { valid: false, reason: 'ปิดเส้นทางศัตรูไม่ได้!' };
    }

    return { valid: true, reason: '', previewField: testField };
  }

  placeStructure(tx, ty, typeId) {
    const check = this.validatePlacement(tx, ty, typeId);
    if (!check.valid) {
      sound.playError();
      if (check.reason) {
        this._addFloatText((tx + 0.5) * TILE_SIZE, ty * TILE_SIZE, check.reason, '#f87171', 0.95);
      }
      return false;
    }

    const spec = STRUCTURES[typeId];
    const lvl0 = spec.levels[0];
    this.scrap -= spec.cost;

    const structure = {
      id: this.nextId++,
      type: typeId,
      tx,
      ty,
      x: (tx + 0.5) * TILE_SIZE,
      y: (ty + 0.5) * TILE_SIZE,
      level: 0,
      hp: lvl0.hp,
      maxHp: lvl0.hp,
      angle: 0,
      targetMode: 'first',
      cooldown: 0,
      recoil: 0,
      spin: 0,
      pulse: 0,
      kills: 0,
      totalDamage: 0,
      invested: spec.cost,
      rateMult: 1,
      rangeMult: 1,
      linkedRelays: [],
      buildPop: 1.0,
    };

    const key = `${tx},${ty}`;
    this.structures.set(key, structure);
    this.structureList.push(structure);

    // Apply updated flow field & buff network
    this.flowField = check.previewField || computeFlowField(this.mapData.tiles, this.structures);
    this.gatePaths = this._computeGatePaths(this.flowField);
    this._recomputeBuffs();
    this.lastHoverKey = '';

    sound.playBuild();
    this._spawnDustBurst(structure.x, structure.y, 10, '#e5d4b3');
    this.onUiEvent('state');
    return true;
  }

  upgradeSelected() {
    const s = this.selectedStructure;
    if (!s || this.mode !== 'playing') return false;
    const spec = STRUCTURES[s.type];
    const curLvl = spec.levels[s.level];
    if (!curLvl || s.level >= spec.levels.length - 1) return false;
    if (this.scrap < curLvl.upgradeCost) {
      sound.playError();
      return false;
    }
    this.scrap -= curLvl.upgradeCost;
    s.invested += curLvl.upgradeCost;
    s.level += 1;
    const nextLvl = spec.levels[s.level];
    s.maxHp = nextLvl.hp;
    s.hp = nextLvl.hp;
    s.buildPop = 1.0;

    this._recomputeBuffs();
    sound.playUpgrade();
    this.rings.push({ x: s.x, y: s.y, r: 8, maxR: 46, color: '#ffd166', life: 0.4, maxLife: 0.4, width: 3 });
    this._addFloatText(s.x, s.y - 24, `LV.${s.level + 1}`, '#ffd166', 1.15);
    this.onUiEvent('selection');
    return true;
  }

  sellSelected() {
    const s = this.selectedStructure;
    if (!s || this.mode !== 'playing') return false;
    const refund = Math.round(s.invested * ECONOMY.sellRefundRatio);
    this.scrap += refund;
    const key = `${s.tx},${s.ty}`;
    this.structures.delete(key);
    this.structureList = this.structureList.filter((item) => item !== s);
    this.selectedStructure = null;

    this.flowField = computeFlowField(this.mapData.tiles, this.structures);
    this.gatePaths = this._computeGatePaths(this.flowField);
    this._recomputeBuffs();
    this.lastHoverKey = '';

    sound.playSell();
    this._spawnDustBurst(s.x, s.y, 12, '#cbd5e1');
    this._addFloatText(s.x, s.y - 14, `+${refund}`, '#4ade80', 1.1);
    this.onUiEvent('selection');
    return true;
  }

  cycleTargetMode(modeId = null) {
    const s = this.selectedStructure;
    if (!s || !STRUCTURES[s.type].canAttack) return;
    if (modeId) {
      s.targetMode = modeId;
    } else {
      const idx = TARGET_MODES.findIndex((m) => m.id === s.targetMode);
      s.targetMode = TARGET_MODES[(idx + 1) % TARGET_MODES.length].id;
    }
    this.onUiEvent('selection');
  }

  handleCanvasClick(sx, sy, button) {
    sound.unlock();
    if (this.mode !== 'playing') return;
    const world = this.screenToWorld(sx, sy);
    const tx = Math.floor(world.x / TILE_SIZE);
    const ty = Math.floor(world.y / TILE_SIZE);

    if (button === 2) {
      this.cancelSelection();
      return;
    }

    if (this.selectedAbility) {
      this._castTargetedAbility(this.selectedAbility, world.x, world.y);
      return;
    }

    if (this.selectedBuild) {
      this.placeStructure(tx, ty, this.selectedBuild);
      return;
    }

    if (handleRtsClick(this, world)) return;

    // Select placed structure
    if (inBounds(tx, ty)) {
      const key = `${tx},${ty}`;
      const existing = this.structures.get(key) || null;
      this.selectedStructure = existing;
      this.selectedUnits = [];
      for (const unit of this.units || []) unit.selected = false;
      this.onUiEvent('selection');
    } else {
      this.selectedStructure = null;
      this.onUiEvent('selection');
    }
  }

  _castTargetedAbility(abilityId, wx, wy) {
    const spec = ABILITIES[abilityId];
    if (!spec || this.abilityCooldowns[abilityId] > 0 || this.energy < spec.cost) {
      sound.playError();
      return;
    }
    this.energy -= spec.cost;
    this.abilityCooldowns[abilityId] = spec.cooldown;
    this.selectedAbility = null;

    if (abilityId === 'airstrike') {
      const waveScale = 1 + Math.max(0, this.wave - 1) * 0.24;
      const bombDmg = Math.round(230 * waveScale);
      const startX = wx - 115;
      const startY = wy + 34;
      const endX = wx + 115;
      const endY = wy - 34;
      this.airstrikes.push({
        jetX: -140,
        jetY: wy + 70,
        targetX: wx,
        targetY: wy,
        vx: 760,
        vy: -140,
        dropped: 0,
        bombs: Array.from({ length: 5 }, (_, i) => {
          const t = i / 4;
          return {
            x: startX + (endX - startX) * t,
            y: startY + (endY - startY) * t,
            delay: 0.42 + i * 0.14,
            dmg: bombDmg,
            exploded: false,
          };
        }),
        elapsed: 0,
      });
      this.showBanner('AIRSTRIKE INBOUND', 'เครื่องบินทิ้งระเบิดกำลังเข้าพื้นที่', '#f97316', 1.8);
    } else if (abilityId === 'emp') {
      sound.playEmp();
      this.camera.shake = Math.max(this.camera.shake, 7);
      this.rings.push({
        x: wx,
        y: wy,
        r: 14,
        maxR: spec.radius,
        color: '#38bdf8',
        life: 0.6,
        maxLife: 0.6,
        width: 5,
      });
      this.rings.push({
        x: wx,
        y: wy,
        r: 4,
        maxR: spec.radius * 0.72,
        color: '#e0f2fe',
        life: 0.45,
        maxLife: 0.45,
        width: 3,
      });
      let hit = 0;
      for (const e of this.enemies) {
        if (Math.hypot(e.x - wx, e.y - wy) <= spec.radius) {
          e.shield = 0;
          e.shieldRegenDelay = 5.0;
          e.stunTimer = Math.max(e.stunTimer, e.isBoss ? 1.8 : 3.5);
          this._spawnPixelEffect('zapHit', e.x, e.y, {
            angle: Math.atan2(e.y - wy, e.x - wx),
            palette: ['#10243f', '#2457a6', '#38bdf8', '#7dd3fc', '#dff7ff', '#ffffff'],
            seed: e.id + this.wave * 100,
          });
          this._dealDamage(e, 45 + this.wave * 10, null, 999, 1);
          hit++;
        }
      }
      this._addFloatText(wx, wy - 20, `EMP x${hit}`, '#67e8f9', 1.2);
    }
    this.onUiEvent('selection');
  }

  _castOvercharge() {
    const spec = ABILITIES.overcharge;
    this.energy -= spec.cost;
    this.abilityCooldowns.overcharge = spec.cooldown;
    this.overchargeTimer = 6.0;
    const heal = Math.min(this.coreMaxHp - this.coreHp, 150);
    this.coreHp = Math.min(this.coreMaxHp, this.coreHp + 150);

    for (const s of this.structureList) {
      s.hp = Math.min(s.maxHp, s.hp + s.maxHp * 0.45);
    }
    sound.playUpgrade();
    this.rings.push({
      x: CORE_CENTER.x,
      y: CORE_CENTER.y,
      r: 30,
      maxR: 420,
      color: '#4ade80',
      life: 0.85,
      maxLife: 0.85,
      width: 4,
    });
    this._addFloatText(CORE_CENTER.x, CORE_CENTER.y - 45, `+${Math.round(heal)} HP • SURGE!`, '#4ade80', 1.3);
    this.showBanner('REPAIR SURGE', 'เร่งความเร็วยิงทุกป้อม +45% (6 วิ)', '#4ade80', 2.4);
    this.onUiEvent('state');
  }

  // ---------------- Wave Director ----------------

  _startNextWave() {
    this.wave += 1;
    this.currentWaveData = generateWave(this.wave);
    this.nextWaveData = generateWave(this.wave + 1);
    this.waveActive = true;
    this.waveElapsed = 0;
    this.spawnCursor = 0;

    const w = this.currentWaveData;
    sound.playWaveHorn(w.isBossWave);

    if (w.newlyOpened.length > 0) {
      const names = w.newlyOpened.map((g) => g.name).join(', ');
      this.showBanner(
        `เตือนภัย! เปิด${names}`,
        `WAVE ${this.wave} • ${w.modifier.label}`,
        '#ef4444',
        4.0
      );
    } else if (w.isBossWave) {
      this.showBanner(`BOSS WAVE ${this.wave}`, 'DREADNOUGHT กำลังบุกโจมตี!', '#ef4444', 4.0);
    } else {
      this.showBanner(`WAVE ${this.wave}`, w.modifier.label, w.modifier.color, 2.8);
    }

    this.onUiEvent('state');
  }

  _finishWave() {
    this.waveActive = false;
    this.prepTimer = ECONOMY.prepTimeBetween;

    if (this.wave > this.bestWave) {
      this.bestWave = this.wave;
      saveBestWave(this.bestWave);
    }

    // Calculate wave clear bonus + bank interest + Overdrive Relay income + minor core patch
    const waveReward = 45 + this.wave * 18;
    const interest = Math.min(ECONOMY.interestCap, Math.floor(this.scrap * ECONOMY.interestRate));
    let relayIncome = 0;
    for (const s of this.structureList) {
      if (s.type === 'relay') {
        relayIncome += STRUCTURES.relay.levels[s.level].income;
      }
    }
    const total = waveReward + interest + relayIncome;
    this.scrap += total;
    this.totalIncome += total;
    this.coreHp = Math.min(this.coreMaxHp, this.coreHp + ECONOMY.coreWaveHeal);
    this.energy = Math.min(ECONOMY.maxEnergy, this.energy + 18);

    const detail = relayIncome > 0
      ? `โบนัส +${waveReward} • ดอกเบี้ย +${interest} • รีเลย์ +${relayIncome}`
      : `โบนัส +${waveReward} • ดอกเบี้ย +${interest}`;
    this.showBanner(`ผ่าน WAVE ${this.wave}! (+${total})`, detail, '#4ade80', 3.4);
    sound.playUpgrade();
    this.onUiEvent('state');
  }

  _spawnEnemy(type, gateId, customPos = null) {
    const def = ENEMIES[type];
    const wd = this.currentWaveData || generateWave(Math.max(1, this.wave));
    const gate = BREACH_GATES.find((g) => g.id === gateId) || BREACH_GATES[0];

    let x, y;
    if (customPos) {
      x = customPos.x;
      y = customPos.y;
    } else if (def.flying) {
      const spread = (Math.random() - 0.5) * 140;
      x = gate.airEntry.x + (gate.edge === 'top' || gate.edge === 'bottom' ? spread : 0);
      y = gate.airEntry.y + (gate.edge === 'left' || gate.edge === 'right' ? spread : 0);
    } else {
      const spawnTile = gate.tiles[Math.floor(Math.random() * gate.tiles.length)];
      x = (spawnTile.x + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 14;
      y = (spawnTile.y + 0.5) * TILE_SIZE + (Math.random() - 0.5) * 14;
    }

    const hp = Math.round(def.hp * wd.hpScale);
    const shield = def.shield > 0 ? Math.round(def.shield * wd.shieldScale) : 0;
    const reward = Math.max(3, Math.round(def.reward * wd.rewardScale));

    this.enemies.push({
      id: this.nextId++,
      type,
      name: def.name,
      x,
      y,
      vx: 0,
      vy: 0,
      angle: Math.atan2(CORE_CENTER.y - y, CORE_CENTER.x - x),
      hp,
      maxHp: hp,
      shield,
      maxShield: shield,
      shieldRegenDelay: 0,
      armor: def.armor + (def.flying ? Math.floor(wd.armorBonus * 0.4) : wd.armorBonus),
      speed: def.speed * wd.spdScale,
      radius: def.radius,
      reward,
      coreDmg: def.coreDmg,
      flying: !!def.flying,
      isBoss: !!def.isBoss,
      splitsInto: def.splitsInto || null,
      splitCount: def.splitCount || 0,
      color: def.color,
      slowFactor: 0,
      slowTimer: 0,
      brittle: 0,
      stunTimer: 0,
      hitFlash: 0,
      bobPhase: Math.random() * Math.PI * 2,
      distToCore: Math.hypot(CORE_CENTER.x - x, CORE_CENTER.y - y),
    });
  }

  // ---------------- Core Simulation Loop ----------------

  update(rawDt) {
    const dtReal = Math.min(0.05, rawDt);
    this.time += dtReal;

    // Update ambient dust even on title/pause
    for (const d of this.ambientDust) {
      d.x += d.vx * dtReal;
      d.y += d.vy * dtReal;
      if (d.x > WORLD_W + 20) d.x = -20;
      if (d.y < -20) d.y = WORLD_H + 20;
      if (d.y > WORLD_H + 20) d.y = -20;
    }

    // Gentle camera orbit on title screen
    if (this.mode === 'title') {
      this.camera.x = WORLD_W / 2 + Math.sin(this.time * 0.18) * 110;
      this.camera.y = WORLD_H / 2 + Math.cos(this.time * 0.13) * 45;
      return;
    }

    this._updateCameraControls(dtReal);

    // Update screen shake decay
    if (this.camera.shake > 0.1) {
      this.camera.shakeX = (Math.random() - 0.5) * this.camera.shake * 2;
      this.camera.shakeY = (Math.random() - 0.5) * this.camera.shake * 2;
      this.camera.shake *= Math.pow(0.008, dtReal);
    } else {
      this.camera.shake = 0;
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
    }

    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dtReal);
    if (this.coreHitFlash > 0) this.coreHitFlash = Math.max(0, this.coreHitFlash - dtReal * 3);

    if (this.mode !== 'playing' || this.paused) return;

    const dt = dtReal * this.speed;

    // Ability cooldowns & Overcharge buff
    for (const key of Object.keys(this.abilityCooldowns)) {
      if (this.abilityCooldowns[key] > 0) {
        this.abilityCooldowns[key] = Math.max(0, this.abilityCooldowns[key] - dt);
      }
    }
    if (this.overchargeTimer > 0) {
      this.overchargeTimer = Math.max(0, this.overchargeTimer - dt);
    }

    // Wave flow
    if (this.waveActive) {
      this.energy = Math.min(ECONOMY.maxEnergy, this.energy + ECONOMY.energyRegen * dt);
      this.waveElapsed += dt;
      const spawns = this.currentWaveData.spawns;
      while (this.spawnCursor < spawns.length && spawns[this.spawnCursor].delay <= this.waveElapsed) {
        const entry = spawns[this.spawnCursor++];
        this._spawnEnemy(entry.type, entry.gateId);
      }
      if (this.spawnCursor >= spawns.length && this.enemies.length === 0) {
        this._finishWave();
      }
    } else {
      if (this.autoWave) {
        this.prepTimer -= dt;
        if (this.prepTimer <= 0) {
          this._startNextWave();
        }
      }
    }

    this._updateAirstrikes(dt);
    this._updateStructures(dt);
    updateRtsUnits(this, dt);
    this._updateEnemies(dt);
    this._updateProjectiles(dt);
    this._updateVfx(dt);
    if (pixelVfxModule) pixelVfxModule.updatePixelFx(this, dt);
  }

  _updateCameraControls(dt) {
    const panSpeed = 520 / this.camera.zoom;
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.camera.x += (dx / len) * panSpeed * dt;
      this.camera.y += (dy / len) * panSpeed * dt;
      this.clampCamera();
    }

    this.pointerWorld = this.screenToWorld(this.pointerScreen.x, this.pointerScreen.y);
    const tx = Math.floor(this.pointerWorld.x / TILE_SIZE);
    const ty = Math.floor(this.pointerWorld.y / TILE_SIZE);
    this.hoverTile.x = tx;
    this.hoverTile.y = ty;

    if (this.selectedBuild) {
      const key = `${tx},${ty},${this.selectedBuild},${this.scrap}`;
      if (key !== this.lastHoverKey) {
        this.lastHoverKey = key;
        this.hoverValidation = this.validatePlacement(tx, ty, this.selectedBuild);
      }
    } else {
      this.hoverValidation = null;
    }
  }

  _updateAirstrikes(dt) {
    for (let i = this.airstrikes.length - 1; i >= 0; i--) {
      const strike = this.airstrikes[i];
      strike.elapsed += dt;
      strike.jetX += strike.vx * dt;
      strike.jetY += strike.vy * dt;

      for (const b of strike.bombs) {
        if (!b.exploded && strike.elapsed >= b.delay) {
          b.exploded = true;
          sound.playExplosion('large');
          this._spawnPixelEffect('groundSlam', b.x, b.y, { seed: Math.floor(this.time * 1000) + this.wave });
          this.camera.shake = Math.max(this.camera.shake, 9);
          stampCrater(this.decalCanvas, b.x, b.y, 44, 0.58);
          this.rings.push({
            x: b.x,
            y: b.y,
            r: 10,
            maxR: 92,
            color: '#fb923c',
            life: 0.45,
            maxLife: 0.45,
            width: 4,
          });
          this._spawnExplosionParticles(b.x, b.y, 26, '#ff9f43');

          for (const e of this.enemies) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d <= 92) {
              const falloff = 1 - (d / 92) * 0.45;
              this._dealDamage(e, b.dmg * falloff, null, 24, 1);
            }
          }
        }
      }

      if (strike.elapsed > 2.4 && strike.bombs.every((b) => b.exploded)) {
        this.airstrikes.splice(i, 1);
      }
    }
  }

  _updateStructures(dt) {
    const surgeMult = this.overchargeTimer > 0 ? 1.45 : 1.0;

    for (const s of this.structureList) {
      if (s.buildPop > 0) s.buildPop = Math.max(0, s.buildPop - dt * 4.5);
      if (s.recoil > 0) s.recoil = Math.max(0, s.recoil - dt * 8);
      if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 2.5);
      if (s.cooldown > 0) s.cooldown -= dt;

      const spec = STRUCTURES[s.type];
      if (!spec.canAttack) continue;

      const lvl = spec.levels[s.level];
      const effRange = lvl.range * s.rangeMult;
      const effRate = lvl.fireRate * s.rateMult * surgeMult;

      const target = this._acquireTarget(s, spec, lvl, effRange);
      if (target) {
        // Lead target slightly for mortars & autocannons
        const desiredAngle = Math.atan2(target.y - s.y, target.x - s.x);
        const diff = normalizeAngle(desiredAngle - s.angle);
        const turnSpeed = s.type === 'railgun' ? 5.2 : 11;
        s.angle += Math.max(-turnSpeed * dt, Math.min(turnSpeed * dt, diff));

        if (s.cooldown <= 0 && (Math.abs(diff) < 0.42 || s.type === 'cryo' || s.type === 'tesla')) {
          s.cooldown = 1 / effRate;
          this._fireStructure(s, spec, lvl, target, effRange);
        }
      }
    }
  }

  _acquireTarget(s, spec, lvl, effRange) {
    const minR = spec.minRange || 0;
    let best = null;
    let bestScore = -Infinity;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0) continue;
      if (e.flying && !spec.antiAir) continue;
      const d = Math.hypot(e.x - s.x, e.y - s.y);
      if (d > effRange || d < minR) continue;

      let score = 0;
      if (s.targetMode === 'first') score = -e.distToCore;
      else if (s.targetMode === 'strong') score = e.hp + e.shield;
      else if (s.targetMode === 'weak') score = -(e.hp + e.shield);
      else score = -d;

      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  _fireStructure(s, spec, lvl, target, effRange) {
    if (s.type === 'autocannon') {
      sound.playShot('bullet');
      s.recoil = 1;
      const shots = lvl.burst || 1;
      for (let i = 0; i < shots; i++) {
        const spread = (Math.random() - 0.5) * 0.06;
        const sideOffset = (i % 2 === 0 ? -1 : 1) * (s.level >= 2 ? 7 : 5);
        const perpX = -Math.sin(s.angle) * sideOffset;
        const perpY = Math.cos(s.angle) * sideOffset;
        const muzzleX = s.x + Math.cos(s.angle) * 21 + perpX;
        const muzzleY = s.y + Math.sin(s.angle) * 21 + perpY;

        this.projectiles.push({
          type: 'bullet',
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(s.angle + spread) * 690,
          vy: Math.sin(s.angle + spread) * 690,
          dmg: lvl.dmg,
          armorPierce: lvl.armorPierce,
          source: s,
          targetId: target.id,
          life: 0.75,
        });
      }
      // Muzzle flash & brass shell casing particle
      const mx = s.x + Math.cos(s.angle) * 22;
      const my = s.y + Math.sin(s.angle) * 22;
      this.particles.push({
        x: mx,
        y: my,
        vx: 0,
        vy: 0,
        r: 7 + s.level * 1.5,
        color: '#ffe899',
        life: 0.06,
        maxLife: 0.06,
        glow: true,
      });
      this.particles.push({
        x: s.x,
        y: s.y,
        vx: -Math.sin(s.angle) * (40 + Math.random() * 25),
        vy: Math.cos(s.angle) * (40 + Math.random() * 25),
        r: 2,
        color: '#d4a64a',
        life: 0.35,
        maxLife: 0.35,
      });
    } else if (s.type === 'cryo') {
      sound.playShot('cryo');
      s.pulse = 1;
      this._spawnPixelEffect('iceSpikes', s.x, s.y, {
        angle: s.angle,
        reach: Math.min(104, effRange * 0.55),
        seed: s.id + Math.floor(this.time * 30),
      });
      this.rings.push({
        x: s.x,
        y: s.y,
        r: 12,
        maxR: effRange,
        color: '#67e8f9',
        life: 0.42,
        maxLife: 0.42,
        width: 3.5,
      });
      for (const e of this.enemies) {
        if (Math.hypot(e.x - s.x, e.y - s.y) <= effRange) {
          e.slowFactor = Math.max(e.slowFactor, lvl.slow);
          e.slowTimer = Math.max(e.slowTimer, lvl.slowDur);
          e.brittle = Math.max(e.brittle, lvl.brittle);
          this._dealDamage(e, lvl.dmg, s, 99, 1);
          this._spawnFrostSparks(e.x, e.y, 4);
        }
      }
    } else if (s.type === 'mortar') {
      sound.playShot('shell');
      s.recoil = 1.2;
      const flightTime = Math.max(0.55, Math.min(1.05, Math.hypot(target.x - s.x, target.y - s.y) / 310));
      const leadX = target.x + target.vx * flightTime * 0.65;
      const leadY = target.y + target.vy * flightTime * 0.65;
      const tx = Math.max(40, Math.min(WORLD_W - 40, leadX));
      const ty = Math.max(40, Math.min(WORLD_H - 40, leadY));

      this.projectiles.push({
        type: 'shell',
        startX: s.x + Math.cos(s.angle) * 18,
        startY: s.y + Math.sin(s.angle) * 18,
        x: s.x,
        y: s.y,
        targetX: tx,
        targetY: ty,
        elapsed: 0,
        duration: flightTime,
        dmg: lvl.dmg,
        splash: lvl.splash,
        armorPierce: lvl.armorPierce,
        source: s,
      });
      // Cannon smoke puff
      this._spawnDustBurst(s.x + Math.cos(s.angle) * 20, s.y + Math.sin(s.angle) * 20, 6, '#d6d3d1');
    } else if (s.type === 'tesla') {
      sound.playShot('arc');
      s.pulse = 1;
      const hitSet = new Set();
      let curr = target;
      let prevX = s.x;
      let prevY = s.y - 6;

      for (let chain = 0; chain < lvl.chains && curr; chain++) {
        hitSet.add(curr.id);
        this.arcs.push({
          x1: prevX,
          y1: prevY,
          x2: curr.x,
          y2: curr.y,
          life: 0.16,
          maxLife: 0.16,
          width: chain === 0 ? 2.8 : 2.0,
        });
        const falloff = Math.pow(0.84, chain);
        this._dealDamage(curr, lvl.dmg * falloff, s, 12, lvl.shieldMult);
        if (Math.random() < (curr.isBoss ? 0.15 : 0.45)) {
          curr.stunTimer = Math.max(curr.stunTimer, lvl.stun);
        }
        prevX = curr.x;
        prevY = curr.y;

        // Find next closest unhit enemy within chain jump radius
        let next = null;
        let bestD = 128;
        for (const e of this.enemies) {
          if (hitSet.has(e.id) || e.hp <= 0) continue;
          const d = Math.hypot(e.x - curr.x, e.y - curr.y);
          if (d < bestD) {
            bestD = d;
            next = e;
          }
        }
        curr = next;
      }
    } else if (s.type === 'railgun') {
      sound.playShot('rail');
      s.recoil = 1.4;
      this.camera.shake = Math.max(this.camera.shake, 3.2 + s.level * 1.1);

      const dirX = Math.cos(s.angle);
      const dirY = Math.sin(s.angle);
      const beamLen = effRange + 65;
      const ex = s.x + dirX * beamLen;
      const ey = s.y + dirY * beamLen;

      this.beams.push({
        x1: s.x + dirX * 24,
        y1: s.y + dirY * 24,
        x2: ex,
        y2: ey,
        color: s.level >= 2 ? '#fef08a' : '#fde047',
        width: lvl.beamWidth,
        life: 0.24,
        maxLife: 0.24,
      });

      // Collect enemies along the piercing rail corridor
      const hits = [];
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const proj = (e.x - s.x) * dirX + (e.y - s.y) * dirY;
        if (proj < 0 || proj > beamLen) continue;
        const perp = Math.abs((e.x - s.x) * -dirY + (e.y - s.y) * dirX);
        if (perp <= e.radius + 11) {
          hits.push({ e, proj });
        }
      }
      hits.sort((a, b) => a.proj - b.proj);
      const maxHits = lvl.pierceCount;
      for (let i = 0; i < Math.min(maxHits, hits.length); i++) {
        const falloff = Math.pow(0.92, i);
        this._dealDamage(hits[i].e, lvl.dmg * falloff, s, lvl.armorPierce, 1.25);
        this._spawnExplosionParticles(hits[i].e.x, hits[i].e.y, 6, '#fde047');
      }
    }
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.type === 'bullet') {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        let hit = false;
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 6) {
            this._dealDamage(e, p.dmg, p.source, p.armorPierce, 1);
            this.particles.push({
              x: p.x,
              y: p.y,
              vx: (Math.random() - 0.5) * 90,
              vy: (Math.random() - 0.5) * 90,
              r: 2.5,
              color: '#ffe066',
              life: 0.14,
              maxLife: 0.14,
              glow: true,
            });
            hit = true;
            break;
          }
        }
        if (hit || p.life <= 0) {
          this.projectiles.splice(i, 1);
        }
      } else if (p.type === 'shell') {
        p.elapsed += dt;
        const t = Math.min(1, p.elapsed / p.duration);
        p.x = p.startX + (p.targetX - p.startX) * t;
        p.y = p.startY + (p.targetY - p.startY) * t;

        if (t >= 1) {
          sound.playExplosion('small');
          this.camera.shake = Math.max(this.camera.shake, 3.8);
          stampCrater(this.decalCanvas, p.targetX, p.targetY, p.splash * 0.42, 0.34);
          this.rings.push({
            x: p.targetX,
            y: p.targetY,
            r: 8,
            maxR: p.splash,
            color: '#f97316',
            life: 0.34,
            maxLife: 0.34,
            width: 3,
          });
          this._spawnExplosionParticles(p.targetX, p.targetY, 15, '#ff8b3d');

          for (const e of this.enemies) {
            if (e.flying || e.hp <= 0) continue;
            const d = Math.hypot(e.x - p.targetX, e.y - p.targetY);
            if (d <= p.splash + e.radius * 0.4) {
              const falloff = 1 - Math.min(1, d / (p.splash + 12)) * 0.5;
              this._dealDamage(e, p.dmg * falloff, p.source, p.armorPierce, 1);
            }
          }
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  _dealDamage(enemy, rawDmg, source, armorPierce = 0, shieldMult = 1) {
    if (enemy.hp <= 0) return;

    // Brittle synergy multiplier from Cryo Pylon
    const brittleMult = 1 + (enemy.slowTimer > 0 ? enemy.brittle : 0);
    let dmg = rawDmg * brittleMult;

    if (enemy.shield > 0) {
      const sDmg = dmg * shieldMult;
      if (enemy.shield >= sDmg) {
        enemy.shield -= sDmg;
        enemy.shieldRegenDelay = 3.6;
        enemy.hitFlash = 1;
        this.totalDamage += sDmg;
        if (source) source.totalDamage += sDmg;
        if (source && Number.isFinite(source.x) && Number.isFinite(source.y)) {
          this._spawnPixelEffect('bulletImpact', enemy.x, enemy.y, {
            angle: Math.atan2(enemy.y - source.y, enemy.x - source.x),
            seed: enemy.id + Math.floor(this.time * 30),
          });
        }
        return;
      } else {
        const leftoverRatio = (sDmg - enemy.shield) / sDmg;
        this.totalDamage += enemy.shield;
        if (source) source.totalDamage += enemy.shield;
        enemy.shield = 0;
        enemy.shieldRegenDelay = 4.2;
        dmg = dmg * leftoverRatio;
      }
    }

    const effArmor = Math.max(0, enemy.armor - armorPierce);
    const finalDmg = Math.max(dmg * 0.22, dmg - effArmor);
    enemy.hp -= finalDmg;
    enemy.hitFlash = 1;
    this.totalDamage += finalDmg;
    if (source) source.totalDamage += finalDmg;
    if (source && Number.isFinite(source.x) && Number.isFinite(source.y)) {
      this._spawnPixelEffect('bulletImpact', enemy.x, enemy.y, {
        angle: Math.atan2(enemy.y - source.y, enemy.x - source.x),
        seed: enemy.id + Math.floor(this.time * 30),
      });
    }

    if (enemy.hp <= 0) {
      this._killEnemy(enemy, source);
    }
  }

  _killEnemy(e, source) {
    this.kills += 1;
    this.scrap += e.reward;
    this.totalIncome += e.reward;
    this.energy = Math.min(ECONOMY.maxEnergy, this.energy + (e.isBoss ? 25 : ECONOMY.energyPerKill));
    if (source) source.kills += 1;

    if (e.isBoss) {
      sound.playExplosion('boss');
      this._spawnPixelEffect('bigExplosion', e.x, e.y, { seed: e.id + this.wave * 100 });
      this.camera.shake = Math.max(this.camera.shake, 16);
      stampCrater(this.decalCanvas, e.x, e.y, 58, 0.72);
      this.rings.push({ x: e.x, y: e.y, r: 16, maxR: 155, color: '#ff6b4a', life: 0.72, maxLife: 0.72, width: 6 });
      this._spawnExplosionParticles(e.x, e.y, 48, '#ff7b3b');
      this._addFloatText(e.x, e.y - 24, `BOSS DESTROYED +${e.reward}`, '#ffd166', 1.45);
    } else {
      sound.playExplosion(e.radius >= 16 ? 'large' : 'small');
      this._spawnPixelEffect('smallExplosion', e.x, e.y, { seed: e.id + this.wave * 100 });
      if (e.radius >= 13) {
        stampCrater(this.decalCanvas, e.x, e.y, e.radius * 1.45, 0.36);
      }
      this._spawnExplosionParticles(e.x, e.y, e.radius >= 14 ? 14 : 8, e.color);
      this._addFloatText(e.x, e.y - 10, `+${e.reward}`, '#facc15', 0.85);
    }

    // Splitter spawns mini-drones on death
    if (e.splitsInto) {
      for (let i = 0; i < e.splitCount; i++) {
        const ang = (Math.PI * 2 * i) / e.splitCount + Math.random() * 0.5;
        this._spawnEnemy(e.splitsInto, 'east', {
          x: e.x + Math.cos(ang) * 14,
          y: e.y + Math.sin(ang) * 14,
        });
      }
    }
  }

  _updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      e.bobPhase += dt * 7;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);

      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) {
          e.slowFactor = 0;
          e.brittle = 0;
        }
      }

      if (e.maxShield > 0 && e.shield < e.maxShield) {
        if (e.shieldRegenDelay > 0) {
          e.shieldRegenDelay -= dt;
        } else {
          e.shield = Math.min(e.maxShield, e.shield + e.maxShield * 0.08 * dt);
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.vx = 0;
        e.vy = 0;
        continue;
      }

      const speed = e.speed * (1 - e.slowFactor);
      let dirX = 0;
      let dirY = 0;

      if (e.flying) {
        const dx = CORE_CENTER.x - e.x;
        const dy = CORE_CENTER.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        dirX = dx / d;
        dirY = dy / d;
      } else {
        const tx = Math.floor(e.x / TILE_SIZE);
        const ty = Math.floor(e.y / TILE_SIZE);
        const flow = sampleFlowVector(this.flowField, tx, ty);
        dirX = flow.x;
        dirY = flow.y;

        // Gentle centering pull when inside a tile so units don't snag on turret corners
        const tileCx = (tx + 0.5) * TILE_SIZE;
        const tileCy = (ty + 0.5) * TILE_SIZE;
        if (Math.abs(dirX) > 0.5) {
          dirY += Math.max(-0.35, Math.min(0.35, (tileCy - e.y) / 28));
        } else if (Math.abs(dirY) > 0.5) {
          dirX += Math.max(-0.35, Math.min(0.35, (tileCx - e.x) / 28));
        }

        // Fallback direct pull toward Citadel if ever stranded
        if (dirX === 0 && dirY === 0) {
          const dx = CORE_CENTER.x - e.x;
          const dy = CORE_CENTER.y - e.y;
          const d = Math.hypot(dx, dy) || 1;
          dirX = dx / d;
          dirY = dy / d;
        }
        const len = Math.hypot(dirX, dirY) || 1;
        dirX /= len;
        dirY /= len;
      }

      // Soft separation between nearby enemies for organic RTS swarm formations
      let sepX = 0;
      let sepY = 0;
      for (let j = Math.max(0, i - 14); j < Math.min(this.enemies.length, i + 14); j++) {
        if (i === j) continue;
        const o = this.enemies[j];
        if (o.flying !== e.flying) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const minDist = e.radius + o.radius + 2;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.1 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const push = (minDist - d) / minDist;
          sepX += (dx / d) * push * 0.65;
          sepY += (dy / d) * push * 0.65;
        }
      }

      const mx = dirX + sepX;
      const my = dirY + sepY;
      const mlen = Math.hypot(mx, my) || 1;
      e.vx = (mx / mlen) * speed;
      e.vy = (my / mlen) * speed;

      const nx = e.x + e.vx * dt;
      const ny = e.y + e.vy * dt;

      if (!e.flying) {
        // Prevent sliding inside rocks or placed structures
        if (!this._isBlockedForGround(nx, e.y)) e.x = nx;
        if (!this._isBlockedForGround(e.x, ny)) e.y = ny;
      } else {
        e.x = nx;
        e.y = ny;
      }

      e.angle = Math.atan2(e.vy, e.vx);
      e.distToCore = Math.hypot(CORE_CENTER.x - e.x, CORE_CENTER.y - e.y);

      // Smoke trail when heavy/boss units drop below 40% HP
      if (e.radius >= 16 && e.hp < e.maxHp * 0.45 && Math.random() < dt * 8) {
        this.particles.push({
          x: e.x + (Math.random() - 0.5) * 10,
          y: e.y + (Math.random() - 0.5) * 10,
          vx: 10 + Math.random() * 12,
          vy: -14 - Math.random() * 12,
          r: 5 + Math.random() * 4,
          color: '#3f3f46',
          life: 0.65,
          maxLife: 0.65,
        });
      }

      // Check Citadel impact!
      if (e.distToCore <= 64 + e.radius * 0.5) {
        this.coreHp = Math.max(0, this.coreHp - e.coreDmg);
        this.coreHitFlash = 1;
        this.camera.shake = Math.max(this.camera.shake, e.isBoss ? 18 : 7);
        sound.playCoreHit();
        this._spawnExplosionParticles(e.x, e.y, e.isBoss ? 36 : 14, '#ef4444');
        this._addFloatText(CORE_CENTER.x, CORE_CENTER.y - 36, `-${e.coreDmg}`, '#ff5c5c', 1.25);
        this.enemies.splice(i, 1);

        if (this.coreHp <= 0) {
          this.mode = 'gameover';
          if (this.wave > this.bestWave) {
            this.bestWave = this.wave;
            saveBestWave(this.bestWave);
          }
          sound.playExplosion('boss');
          this.onUiEvent('gameover');
        } else {
          this.onUiEvent('state');
        }
      }
    }
  }

  _isBlockedForGround(x, y) {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    if (!inBounds(tx, ty)) return true;
    const t = this.mapData.tiles[tileIndex(tx, ty)];
    if (t === TILE.ROCK || t === TILE.BLOCKED) return true;
    return this.structures.has(`${tx},${ty}`);
  }

  _spawnPixelEffect(id, x, y, options = {}) {
    // Load optional visual effects only after gameplay begins; a CDN failure must never block startup.
    if (pixelVfxModule) {
      pixelVfxModule.spawnPixelFx(this, id, x, y, options);
      return;
    }
    if (pixelVfxLoading) return;
    pixelVfxLoading = true;
    import('./pixel-vfx.js')
      .then((module) => {
        pixelVfxModule = module;
        pixelVfxModule.spawnPixelFx(this, id, x, y, options);
      })
      .catch((error) => {
        console.warn('Pixel effects unavailable; continuing with built-in effects.', error);
      })
      .finally(() => {
        pixelVfxLoading = false;
      });
  }

  renderPixelEffects(ctx) {
    if (pixelVfxModule) pixelVfxModule.renderPixelFx(ctx, this);
  }

  _updateVfx(dt) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const p = 1 - Math.max(0, r.life / r.maxLife);
      r.r = r.maxR * (0.15 + 0.85 * (1 - Math.pow(1 - p, 2)));
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.25, dt);
      pt.vy *= Math.pow(0.25, dt);
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.life -= dt;
      ft.y -= 28 * dt;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
  }

  _spawnExplosionParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 175;
      const isSmoke = i % 3 === 0;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd * (isSmoke ? 0.45 : 1),
        vy: Math.sin(a) * spd * (isSmoke ? 0.45 : 1) - (isSmoke ? 18 : 0),
        r: isSmoke ? 6 + Math.random() * 6 : 2.5 + Math.random() * 3.5,
        color: isSmoke ? '#3a322d' : i % 2 === 0 ? '#ffd166' : color,
        life: isSmoke ? 0.45 + Math.random() * 0.35 : 0.22 + Math.random() * 0.22,
        maxLife: isSmoke ? 0.8 : 0.44,
        glow: !isSmoke,
      });
    }
  }

  _spawnDustBurst(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 60;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 4 + Math.random() * 4,
        color,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
      });
    }
  }

  _spawnFrostSparks(x, y, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 20 + Math.random() * 55;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 2.2 + Math.random() * 2,
        color: '#a5f3fc',
        life: 0.28,
        maxLife: 0.28,
        glow: true,
      });
    }
  }

  _addFloatText(x, y, text, color, scale = 1) {
    this.floatTexts.push({ x, y, text, color, scale, life: 0.95, maxLife: 0.95 });
  }

  getActiveBoss() {
    let boss = null;
    for (const e of this.enemies) {
      if (e.isBoss && (!boss || e.hp > boss.hp)) boss = e;
    }
    return boss;
  }

  getEnemiesRemaining() {
    const queued = this.waveActive && this.currentWaveData
      ? Math.max(0, this.currentWaveData.spawns.length - this.spawnCursor)
      : 0;
    return this.enemies.length + queued;
  }
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
