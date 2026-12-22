export const GRID_COLS = 32;
export const GRID_ROWS = 20;
export const TILE_SIZE = 48;
export const WORLD_W = GRID_COLS * TILE_SIZE; // 1536
export const WORLD_H = GRID_ROWS * TILE_SIZE; // 960

// Command Citadel occupies a 3x3 footprint near center
export const CORE_RECT = { x: 14, y: 8, w: 3, h: 3 };
export const CORE_CENTER = {
  x: (CORE_RECT.x + CORE_RECT.w / 2) * TILE_SIZE,
  y: (CORE_RECT.y + CORE_RECT.h / 2) * TILE_SIZE,
};

// Tile types
export const TILE = {
  GROUND: 0,
  ROCK: 1,
  CONCRETE: 2,
  ROAD: 3,
  SPAWN: 4,
  CORE: 5,
  BLOCKED: 6, // decorative crater / pillar edge
};

// 4 directional breach gates unlocked progressively as waves escalate
export const BREACH_GATES = [
  {
    id: 'east',
    name: 'ช่องทางตะวันออก',
    short: 'EAST',
    unlockWave: 1,
    tiles: [
      { x: 31, y: 9 },
      { x: 31, y: 10 },
    ],
    dir: { x: -1, y: 0 },
    edge: 'right',
    airEntry: { x: WORLD_W + 40, y: 10 * TILE_SIZE },
  },
  {
    id: 'north',
    name: 'ช่องทางเหนือ',
    short: 'NORTH',
    unlockWave: 4,
    tiles: [
      { x: 15, y: 0 },
      { x: 16, y: 0 },
    ],
    dir: { x: 0, y: 1 },
    edge: 'top',
    airEntry: { x: 16 * TILE_SIZE, y: -40 },
  },
  {
    id: 'south',
    name: 'ช่องทางใต้',
    short: 'SOUTH',
    unlockWave: 7,
    tiles: [
      { x: 15, y: 19 },
      { x: 16, y: 19 },
    ],
    dir: { x: 0, y: -1 },
    edge: 'bottom',
    airEntry: { x: 16 * TILE_SIZE, y: WORLD_H + 40 },
  },
  {
    id: 'west',
    name: 'ช่องทางตะวันตก',
    short: 'WEST',
    unlockWave: 10,
    tiles: [
      { x: 0, y: 9 },
      { x: 0, y: 10 },
    ],
    dir: { x: 1, y: 0 },
    edge: 'left',
    airEntry: { x: -40, y: 10 * TILE_SIZE },
  },
];

// Carefully balanced starting economy & citadel values
export const ECONOMY = {
  startScrap: 280,
  startEnergy: 100,
  maxEnergy: 100,
  energyRegen: 3.0, // per sec during wave
  energyPerKill: 1.4,
  sellRefundRatio: 0.72,
  coreMaxHp: 1000,
  coreWaveHeal: 35,
  prepTimeFirst: 14, // seconds before wave 1 auto-starts (player can hit send early)
  prepTimeBetween: 9,
  earlySendBonusBase: 20,
  earlySendBonusPerSec: 3,
  interestRate: 0.08,
  interestCap: 85,
};

// Palette tokens matching CSS variables
export const COLORS = {
  steelDark: '#1b2227',
  steelMid: '#2d3942',
  steelLight: '#4a5a66',
  olive: '#5c6b4d',
  amber: '#f0a500',
  amberBright: '#ffd166',
  ivory: '#f1ece1',
  cyan: '#38bdf8',
  frost: '#67e8f9',
  tesla: '#93c5fd',
  enemyHull: '#b83227',
  enemyAccent: '#ff6b4a',
  enemyDark: '#2a1d1b',
  shield: '#4cc9f0',
  valid: 'rgba(74, 222, 128, 0.32)',
  validStroke: '#4ade80',
  invalid: 'rgba(248, 113, 113, 0.38)',
  invalidStroke: '#f87171',
  sandBase: '#c6a477',
  sandDark: '#a88456',
  sandLight: '#dac099',
  concrete: '#7a7d78',
  concreteDark: '#5b5e59',
};

export const TARGET_MODES = [
  { id: 'first', label: 'ใกล้ฐาน' },
  { id: 'strong', label: 'อึดสุด' },
  { id: 'weak', label: 'อ่อนสุด' },
  { id: 'close', label: 'ใกล้ป้อม' },
];

/**
 * 7 Tactical Structures (1 Wall + 5 Combat Turrets + 1 Overdrive Relay)
 * Levels 0, 1, 2 correspond to Lv.1, Lv.2, Lv.3.
 */
export const STRUCTURES = {
  wall: {
    id: 'wall',
    hotkey: '1',
    name: 'กำแพงเหล็ก',
    enName: 'BASTION',
    role: 'เบี่ยงเส้นทางศัตรู',
    tip: 'วางบังคับให้ศัตรูเดินอ้อมเข้าโซนป้อมยิง และใช้ปิดมุมกันระเบิด',
    cost: 15,
    color: '#6b7780',
    accent: '#d9a441',
    canAttack: false,
    antiAir: false,
    levels: [
      { hp: 220, upgradeCost: 25, reflect: 0 },
      { hp: 480, upgradeCost: 50, reflect: 10 },
      { hp: 920, upgradeCost: 0, reflect: 22 },
    ],
  },
  autocannon: {
    id: 'autocannon',
    hotkey: '2',
    name: 'ปืนกลคู่',
    enName: 'AUTOCANNON',
    role: 'ยิงรัว • ต้านอากาศ',
    tip: 'ป้อมหลักราคาคุ้ม ยิงได้ทั้งภาคพื้นและโดรน อัปเลเวล 3 กลายเป็น Vulcan 4 ลำกล้อง',
    cost: 50,
    color: '#46545e',
    accent: '#f0a500',
    canAttack: true,
    antiAir: true,
    projectileType: 'bullet',
    levels: [
      { hp: 180, dmg: 16, fireRate: 3.1, range: 178, armorPierce: 0, burst: 1, upgradeCost: 55 },
      { hp: 290, dmg: 25, fireRate: 3.9, range: 196, armorPierce: 4, burst: 1, upgradeCost: 95 },
      { hp: 460, dmg: 35, fireRate: 5.5, range: 218, armorPierce: 8, burst: 2, upgradeCost: 0 },
    ],
  },
  cryo: {
    id: 'cryo',
    hotkey: '3',
    name: 'หอแช่แข็ง',
    enName: 'CRYO PYLON',
    role: 'ชะลอ + เปราะบาง',
    tip: 'ทำให้ศัตรูเดินช้าลงและโดนดาเมจจากทุกป้อมแรงขึ้น (+15% ถึง +30%) ยิ่งวางคู่ปืนครกยิ่งโหด',
    cost: 80,
    color: '#34525e',
    accent: '#67e8f9',
    canAttack: true,
    antiAir: true,
    projectileType: 'cryo',
    levels: [
      { hp: 200, dmg: 8, fireRate: 0.9, range: 158, slow: 0.34, slowDur: 2.3, brittle: 0.16, upgradeCost: 75 },
      { hp: 310, dmg: 15, fireRate: 1.08, range: 178, slow: 0.44, slowDur: 2.7, brittle: 0.23, upgradeCost: 125 },
      { hp: 470, dmg: 26, fireRate: 1.25, range: 202, slow: 0.54, slowDur: 3.2, brittle: 0.32, upgradeCost: 0 },
    ],
  },
  mortar: {
    id: 'mortar',
    hotkey: '4',
    name: 'ปืนครกหนัก',
    enName: 'HOWITZER',
    role: 'ระเบิดหมู่ AoE',
    tip: 'ยิงวิถีโค้งระยะไกล ระเบิดเป็นวงกว้างกวาดฝูงศัตรูได้ดีเยี่ยม (ยิงโดรนไม่ได้และมีระยะบอดใกล้ตัว)',
    cost: 115,
    color: '#4e5546',
    accent: '#f97316',
    canAttack: true,
    antiAir: false,
    projectileType: 'shell',
    minRange: 72,
    levels: [
      { hp: 210, dmg: 68, fireRate: 0.56, range: 285, splash: 66, armorPierce: 6, upgradeCost: 95 },
      { hp: 330, dmg: 118, fireRate: 0.66, range: 315, splash: 80, armorPierce: 12, upgradeCost: 165 },
      { hp: 500, dmg: 195, fireRate: 0.78, range: 350, splash: 98, armorPierce: 20, upgradeCost: 0 },
    ],
  },
  tesla: {
    id: 'tesla',
    hotkey: '5',
    name: 'เสาเทสลา',
    enName: 'ARC TESLA',
    role: 'ชิ่งไฟฟ้า • เจาะโล่',
    tip: 'สายฟ้าชิ่งหลายเป้าหมาย ทำดาเมจ 2 เท่าใส่โล่พลังงานและมีโอกาสทำให้ศัตรูชะงัก',
    cost: 105,
    color: '#344154',
    accent: '#60a5fa',
    canAttack: true,
    antiAir: true,
    projectileType: 'arc',
    levels: [
      { hp: 200, dmg: 32, fireRate: 1.05, range: 175, chains: 3, stun: 0.12, shieldMult: 2.0, upgradeCost: 95 },
      { hp: 320, dmg: 52, fireRate: 1.25, range: 195, chains: 4, stun: 0.18, shieldMult: 2.2, upgradeCost: 160 },
      { hp: 480, dmg: 86, fireRate: 1.5, range: 222, chains: 6, stun: 0.25, shieldMult: 2.5, upgradeCost: 0 },
    ],
  },
  railgun: {
    id: 'railgun',
    hotkey: '6',
    name: 'ปืนเรลกัน',
    enName: 'RAIL LANCE',
    role: 'ทะลุแนว • ล้มบอส',
    tip: 'ยิงลำแสงความเร็วสูงเจาะเกราะทะลุศัตรูทั้งแถว เหมาะมากสำหรับรถถังหนักและบอสยักษ์',
    cost: 155,
    color: '#363f47',
    accent: '#fde047',
    canAttack: true,
    antiAir: true,
    projectileType: 'rail',
    levels: [
      { hp: 230, dmg: 145, fireRate: 0.42, range: 355, armorPierce: 999, pierceCount: 4, beamWidth: 4, upgradeCost: 145 },
      { hp: 350, dmg: 255, fireRate: 0.50, range: 400, armorPierce: 999, pierceCount: 6, beamWidth: 6, upgradeCost: 235 },
      { hp: 520, dmg: 430, fireRate: 0.60, range: 455, armorPierce: 999, pierceCount: 9, beamWidth: 8, upgradeCost: 0 },
    ],
  },
  relay: {
    id: 'relay',
    hotkey: '7',
    name: 'รีเลย์เร่งระบบ',
    enName: 'OVERDRIVE',
    role: 'บัฟป้อม + หาทุน',
    tip: 'เร่งความเร็วยิงและระยะยิงให้ป้อมรอบข้าง พร้อมผลิต Scrap โบนัสทุกจบเวฟ',
    cost: 120,
    color: '#3d4c49',
    accent: '#4ade80',
    canAttack: false,
    antiAir: false,
    isSupport: true,
    levels: [
      { hp: 210, range: 148, rateBuff: 0.22, rangeBuff: 0.10, income: 22, upgradeCost: 110 },
      { hp: 340, range: 170, rateBuff: 0.34, rangeBuff: 0.16, income: 40, upgradeCost: 180 },
      { hp: 510, range: 196, rateBuff: 0.48, rangeBuff: 0.22, income: 68, upgradeCost: 0 },
    ],
  },
};

export const STRUCTURE_ORDER = [
  'wall',
  'autocannon',
  'cryo',
  'mortar',
  'tesla',
  'railgun',
  'relay',
];

/**
 * 3 Active Commander Abilities
 */
export const ABILITIES = {
  airstrike: {
    id: 'airstrike',
    hotkey: 'Q',
    name: 'ทิ้งระเบิด',
    enName: 'AIRSTRIKE',
    cost: 35,
    cooldown: 16,
    radius: 86,
    needsTarget: true,
    color: '#f97316',
    desc: 'เรียกเครื่องบินทิ้งระเบิด 5 ลูกเป็นแนวขวาง สร้างความเสียหายหนักมาก',
  },
  emp: {
    id: 'emp',
    hotkey: 'E',
    name: 'คลื่น EMP',
    enName: 'EMP PULSE',
    cost: 28,
    cooldown: 14,
    radius: 148,
    needsTarget: true,
    color: '#38bdf8',
    desc: 'ทำลายโล่พลังงานทั้งหมดและหยุดศัตรูในพื้นที่นาน 3.5 วินาที',
  },
  overcharge: {
    id: 'overcharge',
    hotkey: 'R',
    name: 'ซ่อม & เร่งฐาน',
    enName: 'SURGE',
    cost: 40,
    cooldown: 22,
    radius: 0,
    needsTarget: false,
    color: '#4ade80',
    desc: 'ฟื้นฟูพลังฐาน +150 HP และเร่งความเร็วยิงทุกป้อม +45% นาน 6 วินาที',
  },
};

export const ABILITY_ORDER = ['airstrike', 'emp', 'overcharge'];

/**
 * 8 Enemy Archetypes
 */
export const ENEMIES = {
  swarm: {
    id: 'swarm',
    name: 'ฝูงทหารจู่โจม',
    hp: 46,
    speed: 62,
    armor: 0,
    shield: 0,
    reward: 6,
    coreDmg: 18,
    radius: 8,
    threat: 1,
    flying: false,
    color: '#d9534f',
  },
  scout: {
    id: 'scout',
    name: 'รถลาดตระเวน',
    hp: 78,
    speed: 98,
    armor: 2,
    shield: 0,
    reward: 9,
    coreDmg: 26,
    radius: 11,
    threat: 1.8,
    flying: false,
    color: '#e67e22',
  },
  crawler: {
    id: 'crawler',
    name: 'รถถังเกราะเบา',
    hp: 190,
    speed: 48,
    armor: 10,
    shield: 0,
    reward: 15,
    coreDmg: 42,
    radius: 13,
    threat: 3.4,
    flying: false,
    color: '#c0392b',
  },
  vanguard: {
    id: 'vanguard',
    name: 'หน่วยโล่พลังงาน',
    hp: 145,
    speed: 55,
    armor: 5,
    shield: 115,
    reward: 18,
    coreDmg: 38,
    radius: 12,
    threat: 3.8,
    flying: false,
    color: '#3498db',
  },
  drone: {
    id: 'drone',
    name: 'โดรนโจมตี',
    hp: 105,
    speed: 78,
    armor: 2,
    shield: 25,
    reward: 16,
    coreDmg: 30,
    radius: 11,
    threat: 3.2,
    flying: true,
    color: '#e74c3c',
  },
  splitter: {
    id: 'splitter',
    name: 'หุ่นแยกส่วน',
    hp: 215,
    speed: 52,
    armor: 6,
    shield: 0,
    reward: 20,
    coreDmg: 40,
    radius: 14,
    threat: 4.5,
    flying: false,
    splitsInto: 'mini',
    splitCount: 3,
    color: '#b45309',
  },
  mini: {
    id: 'mini',
    name: 'โดรนย่อย',
    hp: 42,
    speed: 88,
    armor: 0,
    shield: 0,
    reward: 4,
    coreDmg: 12,
    radius: 7,
    threat: 0.6,
    flying: false,
    color: '#f59e0b',
  },
  juggernaut: {
    id: 'juggernaut',
    name: 'รถถังหนัก',
    hp: 560,
    speed: 34,
    armor: 22,
    shield: 0,
    reward: 38,
    coreDmg: 95,
    radius: 17,
    threat: 8.5,
    flying: false,
    color: '#8e241b',
  },
  boss: {
    id: 'boss',
    name: 'DREADNOUGHT',
    hp: 2200,
    speed: 26,
    armor: 26,
    shield: 620,
    reward: 180,
    coreDmg: 260,
    radius: 26,
    threat: 28,
    flying: false,
    isBoss: true,
    color: '#7f1d1d',
  },
};

export const WAVE_MODIFIERS = {
  normal: { id: 'normal', label: 'คลื่นปกติ', color: '#e5e7eb', hpMult: 1, spdMult: 1, armorAdd: 0, shieldMult: 1 },
  swarm: { id: 'swarm', label: 'คลื่นมหาชน', color: '#fb923c', hpMult: 0.82, spdMult: 1.08, armorAdd: 0, shieldMult: 1 },
  haste: { id: 'haste', label: 'เร่งความเร็ว', color: '#fde047', hpMult: 0.96, spdMult: 1.24, armorAdd: 0, shieldMult: 1 },
  armored: { id: 'armored', label: 'เกราะเสริม', color: '#cbd5e1', hpMult: 1.15, spdMult: 0.94, armorAdd: 8, shieldMult: 1 },
  shielded: { id: 'shielded', label: 'โล่พลังงาน', color: '#38bdf8', hpMult: 1.02, spdMult: 1, armorAdd: 2, shieldMult: 1.8 },
  airraid: { id: 'airraid', label: 'จู่โจมทางอากาศ', color: '#f87171', hpMult: 1.0, spdMult: 1.05, armorAdd: 0, shieldMult: 1 },
  boss: { id: 'boss', label: 'บอสบุก!', color: '#ef4444', hpMult: 1.05, spdMult: 1, armorAdd: 0, shieldMult: 1 },
};

/**
 * Endless wave stat scaling formulas
 */
export function getWaveHpScale(wave) {
  return 1 + 0.17 * (wave - 1) + 0.022 * Math.pow(Math.max(0, wave - 1), 1.62);
}

export function getWaveArmorBonus(wave) {
  if (wave < 3) return 0;
  return Math.floor((wave - 2) * 1.45);
}

export function getWaveRewardScale(wave) {
  return 1 + 0.06 * Math.min(wave - 1, 20);
}

/**
 * Generates an endless wave blueprint using active gates and escalating threat budget
 */
export function generateWave(wave) {
  const isBossWave = wave % 5 === 0;
  const activeGates = BREACH_GATES.filter((g) => g.unlockWave <= wave);

  // Determine wave modifier
  let modifier = WAVE_MODIFIERS.normal;
  if (isBossWave) {
    modifier = WAVE_MODIFIERS.boss;
  } else if (wave >= 6) {
    const roll = (wave * 7 + 3) % 5;
    if (roll === 0) modifier = WAVE_MODIFIERS.armored;
    else if (roll === 1) modifier = WAVE_MODIFIERS.haste;
    else if (roll === 2) modifier = WAVE_MODIFIERS.shielded;
    else if (roll === 3) modifier = WAVE_MODIFIERS.swarm;
    else modifier = WAVE_MODIFIERS.airraid;
  } else if (wave === 3) {
    modifier = WAVE_MODIFIERS.haste;
  } else if (wave === 4) {
    modifier = WAVE_MODIFIERS.swarm;
  }

  const spawns = [];
  const pushGroup = (type, count, interval, startDelay, gateIndex = null) => {
    for (let i = 0; i < count; i++) {
      const chosenGate =
        gateIndex !== null
          ? activeGates[gateIndex % activeGates.length]
          : activeGates[(i + wave) % activeGates.length];
      spawns.push({
        type,
        delay: startDelay + i * interval,
        gateId: chosenGate.id,
      });
    }
  };

  if (wave === 1) {
    pushGroup('swarm', 9, 0.92, 0.3, 0);
    pushGroup('scout', 3, 1.3, 7.2, 0);
  } else if (wave === 2) {
    pushGroup('swarm', 10, 0.78, 0.2, 0);
    pushGroup('scout', 5, 1.0, 5.5, 0);
    pushGroup('crawler', 2, 2.2, 9.5, 0);
  } else if (wave === 3) {
    pushGroup('scout', 8, 0.72, 0.2, 0);
    pushGroup('crawler', 4, 1.7, 3.6, 0);
    pushGroup('swarm', 12, 0.52, 8.0, 0);
  } else if (wave === 4) {
    // North breach opens!
    pushGroup('swarm', 14, 0.55, 0.2);
    pushGroup('vanguard', 4, 1.8, 3.5);
    pushGroup('crawler', 4, 1.7, 6.2);
  } else {
    // Procedural threat budget for Wave 5+ endless play
    const budget = Math.round(18 + wave * 9.5 + Math.pow(wave, 1.38) * 1.45);
    let remaining = budget;

    if (isBossWave) {
      const bossCount = wave >= 20 ? Math.min(3, Math.floor(wave / 10)) : 1;
      for (let b = 0; b < bossCount; b++) {
        spawns.push({
          type: 'boss',
          delay: 3.0 + b * 7.0,
          gateId: activeGates[b % activeGates.length].id,
        });
      }
      remaining = Math.max(18, Math.floor(remaining * 0.65));
    }

    const pool = ['swarm', 'scout', 'crawler'];
    if (wave >= 4) pool.push('vanguard');
    if (wave >= 5) pool.push('drone');
    if (wave >= 6) pool.push('splitter');
    if (wave >= 7) pool.push('juggernaut');

    let cursor = 0.2;
    let guard = 0;
    while (remaining > 0 && guard < 120) {
      guard++;
      let type = pool[Math.floor((Math.sin(wave * 13.7 + guard * 4.3) * 0.5 + 0.5) * pool.length)];
      if (modifier.id === 'swarm' && guard % 2 === 0) type = 'swarm';
      if (modifier.id === 'airraid' && guard % 2 === 0 && wave >= 5) type = 'drone';
      if (modifier.id === 'armored' && guard % 3 === 0) type = wave >= 7 ? 'juggernaut' : 'crawler';
      if (modifier.id === 'shielded' && guard % 2 === 0) type = 'vanguard';

      const def = ENEMIES[type];
      if (!def || def.threat > remaining + 2) {
        type = remaining >= 3 ? 'scout' : 'swarm';
      }
      const chosenDef = ENEMIES[type];
      const burstCount =
        type === 'swarm'
          ? Math.min(6, Math.max(3, Math.ceil(remaining / 3)))
          : type === 'scout' || type === 'drone'
          ? Math.min(4, Math.max(2, Math.floor(wave / 4)))
          : type === 'juggernaut'
          ? Math.min(2, Math.max(1, Math.floor(wave / 10)))
          : Math.min(3, Math.max(1, Math.floor(wave / 6)));

      const gap = Math.max(0.28, 0.78 - wave * 0.015);
      for (let i = 0; i < burstCount; i++) {
        spawns.push({
          type,
          delay: cursor,
          gateId: activeGates[(guard + i) % activeGates.length].id,
        });
        cursor += type === 'swarm' ? gap * 0.65 : gap;
        remaining -= chosenDef.threat;
        if (remaining <= 0) break;
      }
      cursor += Math.max(0.25, 0.9 - wave * 0.02);
    }
  }

  spawns.sort((a, b) => a.delay - b.delay);

  // Check if a new breach gate opens THIS wave
  const newlyOpened = BREACH_GATES.filter((g) => g.unlockWave === wave);

  return {
    wave,
    modifier,
    isBossWave,
    newlyOpened,
    spawns,
    totalCount: spawns.length,
    hpScale: getWaveHpScale(wave) * modifier.hpMult,
    spdScale: (1 + Math.min(0.28, (wave - 1) * 0.012)) * modifier.spdMult,
    armorBonus: getWaveArmorBonus(wave) + modifier.armorAdd,
    shieldScale: getWaveHpScale(wave) * 0.9 * modifier.shieldMult,
    rewardScale: getWaveRewardScale(wave),
  };
}
