### `jogo.js`
```javascript
/**
 * GeoHunter - Diep.io x Monster Hunter
 * Engine 2D Vanilla em Canvas HTML5
 */

// --- CONFIGURAÇÃO E CONSTANTES GLOBAIS ---
const WORLD_SIZE = 3800;
const CAMP_BOUNDS = { x: 120, y: 120, w: 600, h: 600 };
const GRID_SIZE = 42;

const CANVAS = document.getElementById('gameCanvas');
const CTX = CANVAS.getContext('2d');
const MINIMAP_CANVAS = document.getElementById('minimapCanvas');
const MINIMAP_CTX = MINIMAP_CANVAS.getContext('2d');

let viewWidth = window.innerWidth;
let viewHeight = window.innerHeight;

function resizeCanvas() {
  viewWidth = window.innerWidth;
  viewHeight = window.innerHeight;
  CANVAS.width = viewWidth;
  CANVAS.height = viewHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// --- ESTADO DO JOGO ---
const state = {
  camera: { x: 400, y: 400, shake: 0 },
  mouse: { worldX: 0, worldY: 0, screenX: 0, screenY: 0, downLMB: false, downRMB: false },
  keys: {},
  lastTime: performance.now(),
  activeBossIndex: 0,
  inCamp: true,
  toasts: []
};

// Inventario de Coleta
const inventory = {
  "Escama Básica": 10,
  "Minério de Ferro": 8,
  "Osso Geométrico": 6,
  "Escama Ígnea": 0,
  "Chifre de Pyrogon": 0,
  "Cauda de Pyrogon": 0,
  "Asa de Vortex": 0,
  "Ferrão Roxo": 0,
  "Placa de Aegis": 0,
  "Coroa Dourada": 0
};

// Definições de Armas
const WEAPONS = {
  GS: {
    id: "GS",
    name: "Espadão",
    type: "melee",
    desc: "Golpes devastadores carregados. Segure LMB até 3 níveis.",
    chargeSpeed: 1.0,
    sharpCost: 1.5
  },
  DB: {
    id: "DB",
    name: "Lâminas Duplas",
    type: "dual",
    desc: "Ataques giratórios ultrarrápidos e alta mobilidade.",
    sharpCost: 0.8
  },
  BOWGUN: {
    id: "BOWGUN",
    name: "Balestra Diep",
    type: "ranged",
    desc: "Atirador versátil. Alterne munições (Normal, Spread, Pierce) com [Q].",
    sharpCost: 0
  },
  LANCE: {
    id: "LANCE",
    name: "Lança-Escudo",
    type: "lance",
    desc: "Defesa impenetrável no RMB e estocadas longas precisas.",
    sharpCost: 1.0
  }
};

// Dados de Armaduras Craftáveis
const ARMORS = [
  { id: "ARMOR_HUNTER", name: "Traje do Recruta", hpBonus: 0, defBonus: 0, cost: {}, owned: true },
  { id: "ARMOR_SCALE", name: "Cota de Escamas", hpBonus: 40, defBonus: 0.15, cost: { "Escama Básica": 6, "Minério de Ferro": 4 }, owned: false },
  { id: "ARMOR_PYRO", name: "Armadura de Pyrogon", hpBonus: 80, defBonus: 0.25, cost: { "Escama Ígnea": 4, "Chifre de Pyrogon": 1 }, owned: false },
  { id: "ARMOR_AEGIS", name: "Baluarte Dourado", hpBonus: 120, defBonus: 0.35, cost: { "Placa de Aegis": 4, "Coroa Dourada": 1 }, owned: false }
];
let activeArmor = ARMORS[0];

// Jogador
const player = {
  x: 420,
  y: 420,
  radius: 24,
  angle: 0,
  vx: 0,
  vy: 0,
  speed: 260,
  hp: 150,
  maxHp: 150,
  stamina: 100,
  maxStamina: 100,
  sharpness: 100,
  maxSharpness: 100,
  potions: 5,
  maxPotions: 5,
  weapon: WEAPONS.GS,
  isDodging: false,
  dodgeTimer: 0,
  dodgeCooldown: 0,
  iFrames: false,
  isGuarding: false,
  isSharpening: false,
  sharpenTimer: 0,
  // GS Carregamento
  chargeTime: 0,
  chargeLevel: 0,
  // DB ataque
  dbAttackTimer: 0,
  // Lance estocada
  thrustTimer: 0,
  lanceExtend: 0,
  // Bowgun
  ammoTypes: ["Normal", "Espalhamento", "Perfurante"],
  ammoIndex: 0,
  shootCooldown: 0
};

// Coleções de Entidades do Mundo
let dropItems = [];
let particles = [];
let damageNumbers = [];
let projectiles = [];
let telegraphZones = [];
let smallMonsters = [];
let bosses = [];

// --- DEFINIÇÃO DOS CHEFES (MONSTER HUNTER STYLE) ---
function createBosses() {
  return [
    // 1. Pyrogon (Octógono de Fogo)
    {
      id: "pyrogon",
      name: "Pyrogon",
      title: "O Octógono Vulcânico",
      color: "#E03E3E",
      accent: "#B72828",
      sides: 8,
      radius: 65,
      x: 2300,
      y: 1100,
      restX: 2300,
      restY: 1100,
      hp: 1800,
      maxHp: 1800,
      speed: 130,
      angle: 0,
      state: "patrol", // patrol, alert, telegraph, attack, toppled, flee
      stateTimer: 0,
      patrolTimer: 0,
      parts: [
        { id: "horn", name: "Chifre Vulcânico", relAngle: 0, dist: 65, radius: 24, shape: "triangle", hp: 280, maxHp: 280, broken: false, drop: "Chifre de Pyrogon" },
        { id: "tail", name: "Cauda Pesada", relAngle: Math.PI, dist: 70, radius: 22, shape: "rect", hp: 320, maxHp: 320, broken: false, drop: "Cauda de Pyrogon" }
      ],
      ai: {
        attackCooldown: 2.2,
        currentAttack: null
      }
    },
    // 2. Vortexor (Triângulo Ágil)
    {
      id: "vortexor",
      name: "Vortexor",
      title: "O Vórtice Alado",
      color: "#9B51E0",
      accent: "#7633B5",
      sides: 3,
      radius: 60,
      x: 1200,
      y: 2800,
      restX: 1200,
      restY: 2800,
      hp: 1500,
      maxHp: 1500,
      speed: 180,
      angle: 0,
      state: "patrol",
      stateTimer: 0,
      patrolTimer: 0,
      parts: [
        { id: "wingL", name: "Asa Esquerda", relAngle: 2.1, dist: 55, radius: 20, shape: "trapezoid", hp: 220, maxHp: 220, broken: false, drop: "Asa de Vortex" },
        { id: "wingR", name: "Asa Direita", relAngle: -2.1, dist: 55, radius: 20, shape: "trapezoid", hp: 220, maxHp: 220, broken: false, drop: "Asa de Vortex" },
        { id: "stinger", name: "Ferrão Caudal", relAngle: Math.PI, dist: 65, radius: 18, shape: "triangle", hp: 260, maxHp: 260, broken: false, drop: "Ferrão Roxo" }
      ],
      ai: {
        attackCooldown: 1.8,
        currentAttack: null
      }
    },
    // 3. Aegisaur (Hexágono Blindado)
    {
      id: "aegisaur",
      name: "Aegisaur",
      title: "A Fortaleza Hexagonal",
      color: "#F2C94C",
      accent: "#C29B27",
      sides: 6,
      radius: 72,
      x: 2900,
      y: 2900,
      restX: 2900,
      restY: 2900,
      hp: 2400,
      maxHp: 2400,
      speed: 105,
      angle: 0,
      state: "patrol",
      stateTimer: 0,
      patrolTimer: 0,
      parts: [
        { id: "crown", name: "Coroa Frontal", relAngle: 0, dist: 75, radius: 25, shape: "triangle", hp: 350, maxHp: 350, broken: false, drop: "Coroa Dourada" },
        { id: "shieldL", name: "Escudo Lateral E", relAngle: 1.2, dist: 68, radius: 24, shape: "rect", hp: 380, maxHp: 380, broken: false, drop: "Placa de Aegis" },
        { id: "shieldR", name: "Escudo Lateral D", relAngle: -1.2, dist: 68, radius: 24, shape: "rect", hp: 380, maxHp: 380, broken: false, drop: "Placa de Aegis" }
      ],
      ai: {
        attackCooldown: 2.5,
        currentAttack: null
      }
    }
  ];
}

// Inicializar Monstros Pequenos espalhados pelo mapa
function initSmallMonsters() {
  smallMonsters = [];
  const types = [
    { type: "square", sides: 4, radius: 16, color: "#FFE869", hp: 45, drop: "Minério de Ferro" },
    { type: "triangle", sides: 3, radius: 18, color: "#FC7677", hp: 60, drop: "Escama Básica" },
    { type: "pentagon", sides: 5, radius: 22, color: "#768DFC", hp: 100, drop: "Osso Geométrico" }
  ];

  for (let i = 0; i < 40; i++) {
    const t = types[Math.floor(Math.random() * types.length)];
    let rx = 700 + Math.random() * (WORLD_SIZE - 900);
    let ry = 700 + Math.random() * (WORLD_SIZE - 900);
    smallMonsters.push({
      x: rx,
      y: ry,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2,
      ...t,
      maxHp: t.hp,
      patrolTimer: Math.random() * 5
    });
  }
}

// Inicialização Geral
bosses = createBosses();
initSmallMonsters();

// --- CONTROLES E INPUTS ---
window.addEventListener('keydown', (e) => {
  state.keys[e.key.toLowerCase()] = true;
  state.keys[e.code] = true;

  if (e.code === 'KeyC') toggleForge();
  if (e.code === 'KeyM') toggleQuests();
  if (e.code === 'KeyE') usePotion();
  if (e.code === 'KeyR') startSharpenOrReload();
  if (e.code === 'KeyQ') cycleAmmo();
  if (e.code === 'Space') performDodge();
});

window.addEventListener('keyup', (e) => {
  state.keys[e.key.toLowerCase()] = false;
  state.keys[e.code] = false;
});

window.addEventListener('mousemove', (e) => {
  state.mouse.screenX = e.clientX;
  state.mouse.screenY = e.clientY;
});

window.addEventListener('mousedown', (e) => {
  if (e.button === 0) state.mouse.downLMB = true;
  if (e.button === 2) state.mouse.downRMB = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) {
    state.mouse.downLMB = false;
    if (player.weapon.id === "GS" && player.chargeLevel > 0) {
      releaseGreatSwordCharge();
    }
  }
  if (e.button === 2) state.mouse.downRMB = false;
});

window.addEventListener('contextmenu', e => e.preventDefault());

// --- SISTEMA DE TOAST E FEEDBACK ---
function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerText = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function triggerScreenShake(amount) {
  state.camera.shake = Math.min(state.camera.shake + amount, 28);
}

function spawnFloatingText(text, x, y, color = "#FFFFFF", scale = 1.0) {
  damageNumbers.push({
    text: text,
    x: x + (Math.random() - 0.5) * 16,
    y: y - 10,
    vx: (Math.random() - 0.5) * 40,
    vy: -60 - Math.random() * 30,
    color: color,
    scale: scale,
    alpha: 1.0,
    life: 0.85
  });
}

function spawnSparks(x, y, color, count = 8, speed = 120) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x, y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 3 + Math.random() * 3,
      color: color,
      alpha: 1.0,
      life: 0.4 + Math.random() * 0.3
    });
  }
}

function spawnLoot(x, y, itemName) {
  dropItems.push({
    x, y,
    name: itemName,
    radius: 12,
    angle: Math.random() * Math.PI * 2,
    vx: (Math.random() - 0.5) * 80,
    vy: (Math.random() - 0.5) * 80,
    color: itemName.includes("Chifre") || itemName.includes("Ígnea") ? "#FC7677" :
           itemName.includes("Vortex") || itemName.includes("Roxo") ? "#BE3EE0" :
           itemName.includes("Aegis") || itemName.includes("Dourada") ? "#FFE869" : "#768DFC"
  });
}

// --- MECÂNICAS DO JOGADOR ---
function performDodge() {
  if (player.isDodging || player.stamina < 25) return;
  player.stamina -= 25;
  player.isDodging = true;
  player.iFrames = true;
  player.dodgeTimer = 0.28;
  player.dodgeCooldown = 0.45;

  let moveX = 0, moveY = 0;
  if (state.keys['KeyW'] || state.keys['w']) moveY -= 1;
  if (state.keys['KeyS'] || state.keys['s']) moveY += 1;
  if (state.keys['KeyA'] || state.keys['a']) moveX -= 1;
  if (state.keys['KeyD'] || state.keys['d']) moveX += 1;

  let ang = player.angle;
  if (moveX !== 0 || moveY !== 0) {
    ang = Math.atan2(moveY, moveX);
  }
  const dashSpeed = 580;
  player.vx = Math.cos(ang) * dashSpeed;
  player.vy = Math.sin(ang) * dashSpeed;

  spawnSparks(player.x, player.y, "#FFFFFF", 6, 80);
}

function usePotion() {
  if (player.potions <= 0 || player.hp >= player.maxHp) return;
  player.potions--;
  player.hp = Math.min(player.maxHp, player.hp + 50);
  spawnFloatingText("+50 HP", player.x, player.y - 30, "#85E37D", 1.2);
  spawnSparks(player.x, player.y, "#85E37D", 12, 100);
  updatePotionHud();
}

function startSharpenOrReload() {
  if (player.weapon.id === "BOWGUN") {
    showToast("Munição Recarregada!");
    spawnSparks(player.x, player.y, "#FFA726", 8, 90);
    return;
  }
  if (player.sharpness >= player.maxSharpness || player.isSharpening) return;
  player.isSharpening = true;
  player.sharpenTimer = 1.2;
  showToast("Afiando lâmina...");
}

function cycleAmmo() {
  if (player.weapon.id !== "BOWGUN") return;
  player.ammoIndex = (player.ammoIndex + 1) % player.ammoTypes.length;
  const current = player.ammoTypes[player.ammoIndex];
  document.getElementById('ammoType').innerText = current;
  showToast(`Munição: ${current}`);
}

function getSharpnessMultiplier() {
  if (player.weapon.id === "BOWGUN") return 1.0;
  if (player.sharpness > 50) return 1.2;     // Verde
  if (player.sharpness > 20) return 1.0;     // Amarelo
  return 0.65;                              // Vermelho
}

function consumeSharpness(amount) {
  if (player.weapon.id === "BOWGUN") return;
  player.sharpness = Math.max(0, player.sharpness - amount);
  updateSharpnessHud();
}

function releaseGreatSwordCharge() {
  const lvl = player.chargeLevel;
  const baseDmg = [0, 85, 175, 340][lvl];
  const mult = getSharpnessMultiplier();
  const finalDamage = Math.round(baseDmg * mult);

  triggerScreenShake(lvl * 5);
  spawnSparks(player.x + Math.cos(player.angle) * 45, player.y + Math.sin(player.angle) * 45, "#FFF", lvl * 8, 160);

  // Hitbox de arco na frente do jogador
  performArcMeleeAttack(player.angle, 95, 1.2, finalDamage, true);

  consumeSharpness(player.weapon.sharpCost * (lvl * 0.8));
  player.chargeLevel = 0;
  player.chargeTime = 0;
}

function performArcMeleeAttack(angle, range, arcSpread, damage, canBreakParts = false) {
  const currentBoss = bosses[state.activeBossIndex];
  // Teste de acerto em partes do chefe primeiro
  let hitSomething = false;

  if (currentBoss && currentBoss.hp > 0) {
    for (let part of currentBoss.parts) {
      if (part.broken) continue;
      const partPos = getPartWorldPosition(currentBoss, part);
      const dist = Math.hypot(partPos.x - player.x, partPos.y - player.y);
      const angleToPart = Math.atan2(partPos.y - player.y, partPos.x - player.x);
      const diffAngle = Math.abs(normalizeAngle(angleToPart - angle));

      if (dist <= range + part.radius && diffAngle <= arcSpread / 2) {
        // Acerto no Ponto Fraco / Parte
        damagePart(currentBoss, part, damage);
        hitSomething = true;
        break;
      }
    }

    if (!hitSomething) {
      const bossDist = Math.hypot(currentBoss.x - player.x, currentBoss.y - player.y);
      const bossAngle = Math.atan2(currentBoss.y - player.y, currentBoss.x - player.x);
      const diffAngle = Math.abs(normalizeAngle(bossAngle - angle));

      if (bossDist <= range + currentBoss.radius && diffAngle <= arcSpread / 2) {
        damageBossBody(currentBoss, damage);
        hitSomething = true;
      }
    }
  }

  // Acerto em monstros menores
  for (let mob of smallMonsters) {
    if (mob.hp <= 0) continue;
    const dist = Math.hypot(mob.x - player.x, mob.y - player.y);
    const ang = Math.atan2(mob.y - player.y, mob.x - player.x);
    if (dist <= range + mob.radius && Math.abs(normalizeAngle(ang - angle)) <= arcSpread / 2) {
      mob.hp -= damage;
      spawnFloatingText(damage, mob.x, mob.y, "#FFFFFF");
      spawnSparks(mob.x, mob.y, mob.color, 4, 80);
      if (mob.hp <= 0) {
        spawnLoot(mob.x, mob.y, mob.drop);
      }
    }
  }
}

function shootBowgunBullet() {
  const ammo = player.ammoTypes[player.ammoIndex];
  const speed = 640;

  if (ammo === "Normal") {
    projectiles.push({
      x: player.x + Math.cos(player.angle) * 35,
      y: player.y + Math.sin(player.angle) * 35,
      vx: Math.cos(player.angle) * speed,
      vy: Math.sin(player.angle) * speed,
      radius: 6,
      damage: 42,
      pierce: 1,
      color: "#00B2E1",
      fromPlayer: true,
      life: 1.4
    });
  } else if (ammo === "Espalhamento") {
    for (let i = -2; i <= 2; i++) {
      const spreadAng = player.angle + i * 0.12;
      projectiles.push({
        x: player.x + Math.cos(spreadAng) * 30,
        y: player.y + Math.sin(spreadAng) * 30,
        vx: Math.cos(spreadAng) * (speed * 0.9),
        vy: Math.sin(spreadAng) * (speed * 0.9),
        radius: 4.5,
        damage: 22,
        pierce: 1,
        color: "#FFA726",
        fromPlayer: true,
        life: 0.55
      });
    }
  } else if (ammo === "Perfurante") {
    projectiles.push({
      x: player.x + Math.cos(player.angle) * 35,
      y: player.y + Math.sin(player.angle) * 35,
      vx: Math.cos(player.angle) * (speed * 0.75),
      vy: Math.sin(player.angle) * (speed * 0.75),
      radius: 8,
      damage: 28,
      pierce: 5,
      color: "#BE3EE0",
      fromPlayer: true,
      life: 2.0
    });
  }
}

// --- DANO E SISTEMA DE PARTES DOS CHEFES ---
function getPartWorldPosition(boss, part) {
  const totalAngle = boss.angle + part.relAngle;
  return {
    x: boss.x + Math.cos(totalAngle) * part.dist,
    y: boss.y + Math.sin(totalAngle) * part.dist
  };
}

function damagePart(boss, part, rawDamage) {
  const dmg = Math.round(rawDamage * 1.25); // Ponto fraco recebe +25%
  part.hp -= dmg;
  boss.hp -= dmg;

  spawnFloatingText(dmg, part.radius ? getPartWorldPosition(boss, part).x : boss.x,
                    part.radius ? getPartWorldPosition(boss, part).y : boss.y, "#FFE869", 1.25);
  spawnSparks(boss.x, boss.y, "#FFE869", 8, 140);
  triggerScreenShake(3);

  if (part.hp <= 0 && !part.broken) {
    breakBossPart(boss, part);
  }
  checkBossHealthState(boss);
}

function damageBossBody(boss, dmg) {
  boss.hp -= dmg;
  spawnFloatingText(dmg, boss.x, boss.y, "#FFFFFF", 1.0);
  spawnSparks(boss.x, boss.y, boss.color, 5, 100);
  checkBossHealthState(boss);
}

function breakBossPart(boss, part) {
  part.broken = true;
  triggerScreenShake(14);
  showToast(`PARTE QUEBRADA: ${part.name.toUpperCase()}!`);
  spawnFloatingText("QUEBROU!", boss.x, boss.y - 45, "#E03E3E", 1.5);

  // Derrubada (Topple) do Monstro
  boss.state = "toppled";
  boss.stateTimer = 4.5;
  telegraphZones = telegraphZones.filter(z => z.owner !== boss);

  // Drop de recompensas
  const pos = getPartWorldPosition(boss, part);
  spawnLoot(pos.x, pos.y, part.drop);
  spawnLoot(pos.x + 10, pos.y + 10, "Escama Básica");

  renderBossPartsHud(boss);
}

function checkBossHealthState(boss) {
  if (boss.hp <= 0) {
    boss.hp = 0;
    defeatBoss(boss);
    return;
  }
  // Monstro com pouca vida tenta fugir para descansar
  if (boss.hp < boss.maxHp * 0.22 && boss.state !== "flee" && boss.state !== "toppled") {
    boss.state = "flee";
    boss.stateTimer = 10;
    showToast(`${boss.name} está mancando e tentando fugir!`);
  }
}

function defeatBoss(boss) {
  showToast(`ALVO DERROTADO: ${boss.name.toUpperCase()}!`);
  triggerScreenShake(20);

  // Carva / Drops finais
  for (let i = 0; i < 5; i++) {
    spawnLoot(boss.x + (Math.random() - 0.5) * 80, boss.y + (Math.random() - 0.5) * 80, boss.parts[0].drop);
  }
  spawnLoot(boss.x, boss.y, "Osso Geométrico");

  boss.x = -9999; // Retira temporariamente do mapa ativo
  renderBossHud();
}

// --- INTELIGÊNCIA ARTIFICIAL DOS MONSTROS ---
function updateBossAI(boss, dt) {
  if (boss.hp <= 0 || boss.x < 0) return;

  const distToPlayer = Math.hypot(player.x - boss.x, player.y - boss.y);
  const angleToPlayer = Math.atan2(player.y - boss.y, player.x - boss.x);

  // Se o jogador estiver no acampamento seguro, o chefe desengaja
  if (state.inCamp) {
    if (boss.state !== "patrol") {
      boss.state = "patrol";
    }
  }

  // Máquina de Estados do Chefe
  switch (boss.state) {
    case "patrol":
      boss.patrolTimer -= dt;
      if (boss.patrolTimer <= 0) {
        boss.patrolAngle = Math.random() * Math.PI * 2;
        boss.patrolTimer = 3 + Math.random() * 4;
      }
      boss.angle = lerpAngle(boss.angle, boss.patrolAngle, dt * 2);
      boss.x += Math.cos(boss.angle) * (boss.speed * 0.45) * dt;
      boss.y += Math.sin(boss.angle) * (boss.speed * 0.45) * dt;

      if (!state.inCamp && distToPlayer < 650) {
        boss.state = "alert";
        boss.stateTimer = 1.0;
        showToast(`${boss.name} avistou você!`);
      }
      break;

    case "alert":
      boss.angle = lerpAngle(boss.angle, angleToPlayer, dt * 5);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.state = "combat";
        boss.ai.attackCooldown = 1.2;
      }
      break;

    case "combat":
      boss.angle = lerpAngle(boss.angle, angleToPlayer, dt * 3.5);

      // Movimentação em direção ao caçador
      if (distToPlayer > 180) {
        boss.x += Math.cos(boss.angle) * boss.speed * dt;
        boss.y += Math.sin(boss.angle) * boss.speed * dt;
      }

      boss.ai.attackCooldown -= dt;
      if (boss.ai.attackCooldown <= 0) {
        prepareBossAttack(boss, distToPlayer, angleToPlayer);
      }
      break;

    case "telegraph":
      // Monstro travado carregando o golpe telegrafado
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        executeBossAttack(boss);
      }
      break;

    case "toppled":
      // Derrubado no chão após quebra de parte
      boss.stateTimer -= dt;
      boss.angle += Math.sin(performance.now() * 0.02) * 0.05; // Tremor no chão
      if (boss.stateTimer <= 0) {
        boss.state = "combat";
        boss.ai.attackCooldown = 2.0;
        showToast(`${boss.name} se recuperou da queda!`);
      }
      break;

    case "flee":
      // Fuga em direção ao ponto de descanso
      const angleToRest = Math.atan2(boss.restY - boss.y, boss.restX - boss.x);
      boss.angle = lerpAngle(boss.angle, angleToRest, dt * 4);
      boss.x += Math.cos(boss.angle) * (boss.speed * 1.3) * dt;
      boss.y += Math.sin(boss.angle) * (boss.speed * 1.3) * dt;

      const distToRest = Math.hypot(boss.restX - boss.x, boss.restY - boss.y);
      if (distToRest < 100) {
        boss.state = "patrol";
        boss.hp = Math.min(boss.maxHp * 0.45, boss.hp + 200); // Descansa e cura um pouco
        showToast(`${boss.name} descansou e recuperou forças!`);
      }
      break;
  }
}

function prepareBossAttack(boss, distToPlayer, angleToPlayer) {
  boss.state = "telegraph";

  if (boss.id === "pyrogon") {
    // Alterna entre Bola Explosiva ou Sopro em Cone
    if (Math.random() > 0.5) {
      boss.ai.currentAttack = "fireball";
      boss.stateTimer = 1.1;
      telegraphZones.push({
        owner: boss,
        type: "circle",
        x: player.x,
        y: player.y,
        radius: 95,
        duration: 1.1,
        timer: 1.1
      });
    } else {
      boss.ai.currentAttack = "coneBreath";
      boss.stateTimer = 1.3;
      telegraphZones.push({
        owner: boss,
        type: "cone",
        x: boss.x,
        y: boss.y,
        angle: angleToPlayer,
        spread: 0.9,
        range: 280,
        duration: 1.3,
        timer: 1.3
      });
    }
  } else if (boss.id === "vortexor") {
    // Super Investida Reta Rápida
    boss.ai.currentAttack = "superDash";
    boss.stateTimer = 0.9;
    boss.chargeAngle = angleToPlayer;
    telegraphZones.push({
      owner: boss,
      type: "lane",
      x: boss.x,
      y: boss.y,
      angle: angleToPlayer,
      length: 420,
      width: 70,
      duration: 0.9,
      timer: 0.9
    });
  } else if (boss.id === "aegisaur") {
    // Esmagamento de Solo com Onda de Choque
    boss.ai.currentAttack = "groundSlam";
    boss.stateTimer = 1.4;
    telegraphZones.push({
      owner: boss,
      type: "circle",
      x: boss.x,
      y: boss.y,
      radius: 170,
      duration: 1.4,
      timer: 1.4
    });
  }
}

function executeBossAttack(boss) {
  boss.state = "combat";
  boss.ai.attackCooldown = 2.4;

  if (boss.id === "pyrogon") {
    if (boss.ai.currentAttack === "fireball") {
      triggerScreenShake(7);
      // Dispara projétil explosivo até o local marcado
      projectiles.push({
        x: boss.x,
        y: boss.y,
        vx: Math.cos(boss.angle) * 350,
        vy: Math.sin(boss.angle) * 350,
        radius: 18,
        damage: 40,
        color: "#E03E3E",
        fromPlayer: false,
        life: 1.8
      });
    } else if (boss.ai.currentAttack === "coneBreath") {
      triggerScreenShake(10);
      for (let i = -3; i <= 3; i++) {
        const ang = boss.angle + i * 0.15;
        projectiles.push({
          x: boss.x + Math.cos(ang) * 40,
          y: boss.y + Math.sin(ang) * 40,
          vx: Math.cos(ang) * 320,
          vy: Math.sin(ang) * 320,
          radius: 10,
          damage: 28,
          color: "#FC7677",
          fromPlayer: false,
          life: 0.9
        });
      }
    }
  } else if (boss.id === "vortexor") {
    triggerScreenShake(12);
    // Arrancada violenta
    boss.x += Math.cos(boss.chargeAngle) * 380;
    boss.y += Math.sin(boss.chargeAngle) * 380;
    // Checa colisão com o jogador durante o dash
    const d = Math.hypot(player.x - boss.x, player.y - boss.y);
    if (d < boss.radius + player.radius + 35) {
      receivePlayerDamage(48, boss.angle);
    }
  } else if (boss.id === "aegisaur") {
    triggerScreenShake(15);
    spawnSparks(boss.x, boss.y, "#F2C94C", 24, 180);
    const d = Math.hypot(player.x - boss.x, player.y - boss.y);
    if (d < 170) {
      receivePlayerDamage(55, Math.atan2(player.y - boss.y, player.x - boss.x));
    }
  }
}

function receivePlayerDamage(rawDamage, attackAngle) {
  if (player.iFrames || player.isDodging) return;

  // Mecânica de Bloqueio com Lança-Escudo
  if (player.isGuarding && player.weapon.id === "LANCE") {
    const facingAngle = player.angle;
    const diff = Math.abs(normalizeAngle(attackAngle - facingAngle - Math.PI));
    if (diff < 1.2 && player.stamina >= 20) {
      player.stamina -= 22;
      triggerScreenShake(4);
      spawnFloatingText("BLOQUEADO!", player.x, player.y - 25, "#00B2E1", 1.2);
      spawnSparks(player.x + Math.cos(facingAngle) * 25, player.y + Math.sin(facingAngle) * 25, "#00B2E1", 8, 120);
      return;
    }
  }

  const defReduction = activeArmor.defBonus;
  const finalDamage = Math.max(5, Math.round(rawDamage * (1 - defReduction)));

  player.hp -= finalDamage;
  triggerScreenShake(10);
  spawnFloatingText(`-${finalDamage}`, player.x, player.y - 20, "#FC7677", 1.2);
  spawnSparks(player.x, player.y, "#FC7677", 10, 140);

  if (player.hp <= 0) {
    playerRespawnCamp();
  }
}

function playerRespawnCamp() {
  showToast("Você desmaiou e foi levado de volta ao Acampamento!");
  player.x = CAMP_BOUNDS.x + CAMP_BOUNDS.w / 2;
  player.y = CAMP_BOUNDS.y + CAMP_BOUNDS.h / 2;
  player.hp = player.maxHp;
  player.stamina = player.maxStamina;
  player.potions = player.maxPotions;
  player.sharpness = player.maxSharpness;
  updatePotionHud();
  updateSharpnessHud();
}

// --- LOOP PRINCIPAL E FÍSICA ---
function update(dt) {
  // Atualiza Screenshake
  if (state.camera.shake > 0) {
    state.camera.shake = Math.max(0, state.camera.shake - dt * 25);
  }

  // Checa Presença no Acampamento
  state.inCamp = (
    player.x >= CAMP_BOUNDS.x &&
    player.x <= CAMP_BOUNDS.x + CAMP_BOUNDS.w &&
    player.y >= CAMP_BOUNDS.y &&
    player.y <= CAMP_BOUNDS.y + CAMP_BOUNDS.h
  );

  const campNotice = document.getElementById('campNotice');
  if (state.inCamp) {
    campNotice.classList.remove('hidden');
    // Cura passiva rápida na base
    player.hp = Math.min(player.maxHp, player.hp + dt * 25);
    player.stamina = Math.min(player.maxStamina, player.stamina + dt * 45);
    player.potions = player.maxPotions;
    updatePotionHud();
  } else {
    campNotice.classList.add('hidden');
    // Regeneração normal de stamina
    if (!player.isGuarding) {
      player.stamina = Math.min(player.maxStamina, player.stamina + dt * 28);
    }
  }

  // Afiação em andamento
  if (player.isSharpening) {
    player.sharpenTimer -= dt;
    spawnSparks(player.x, player.y, "#85E37D", 1, 40);
    if (player.sharpenTimer <= 0) {
      player.isSharpening = false;
      player.sharpness = player.maxSharpness;
      updateSharpnessHud();
      showToast("Arma Perfeitamente Afiada!");
    }
  }

  // Ângulo do Jogador em Direção ao Mouse
  state.mouse.worldX = state.camera.x + (state.mouse.screenX - viewWidth / 2);
  state.mouse.worldY = state.camera.y + (state.mouse.screenY - viewHeight / 2);
  player.angle = Math.atan2(state.mouse.worldY - player.y, state.mouse.worldX - player.x);

  // Bloqueio com Lança
  player.isGuarding = (player.weapon.id === "LANCE" && state.mouse.downRMB);

  // Movimentação do Jogador
  if (!player.isSharpening && (!player.isGuarding || player.weapon.id !== "LANCE")) {
    let mx = 0, my = 0;
    if (state.keys['KeyW'] || state.keys['w']) my -= 1;
    if (state.keys['KeyS'] || state.keys['s']) my += 1;
    if (state.keys['KeyA'] || state.keys['a']) my -= 1;
    if (state.keys['KeyD'] || state.keys['d']) my += 1;

    let moveSpeed = player.speed;
    if (player.weapon.id === "DB") moveSpeed *= 1.25; // DB é ágil
    if (player.weapon.id === "GS" && player.chargeLevel > 0) moveSpeed *= 0.45; // GS lenta carregando

    if (mx !== 0 && my !== 0) {
      mx *= 0.7071;
      my *= 0.7071;
    }

    if (!player.isDodging) {
      player.vx = lerp(player.vx, mx * moveSpeed, dt * 10);
      player.vy = lerp(player.vy, my * moveSpeed, dt * 10);
    }
  } else if (player.isGuarding) {
    // Movimento lento com escudo levantado
    player.vx *= 0.7;
    player.vy *= 0.7;
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  // Atualiza Esquiva (Dash)
  if (player.isDodging) {
    player.dodgeTimer -= dt;
    if (player.dodgeTimer <= 0) {
      player.isDodging = false;
      player.iFrames = false;
    }
  }

  player.x = Math.max(player.radius, Math.min(WORLD_SIZE - player.radius, player.x + player.vx * dt));
  player.y = Math.max(player.radius, Math.min(WORLD_SIZE - player.radius, player.y + player.vy * dt));

  // Ataques com LMB Conforme a Arma
  handleWeaponAttacks(dt);

  // Atualiza Áreas Telegrafadas dos Chefes
  for (let i = telegraphZones.length - 1; i >= 0; i--) {
    let zone = telegraphZones[i];
    zone.timer -= dt;
    if (zone.timer <= 0) {
      telegraphZones.splice(i, 1);
    }
  }

  // Atualiza Chefe Ativo
  const activeBoss = bosses[state.activeBossIndex];
  if (activeBoss) {
    updateBossAI(activeBoss, dt);
  }

  // Atualiza Monstros Pequenos
  for (let mob of smallMonsters) {
    if (mob.hp <= 0) continue;
    mob.patrolTimer -= dt;
    if (mob.patrolTimer <= 0) {
      mob.angle = Math.random() * Math.PI * 2;
      mob.patrolTimer = 2 + Math.random() * 3;
    }
    mob.x += Math.cos(mob.angle) * 35 * dt;
    mob.y += Math.sin(mob.angle) * 35 * dt;
  }

  // Atualiza Projéteis
  for (let i = projectiles.length - 1; i >= 0; i--) {
    let p = projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    if (p.fromPlayer) {
      // Colisão Projétil Jogador -> Chefe
      if (activeBoss && activeBoss.hp > 0) {
        let hit = false;
        // Checa partes
        for (let part of activeBoss.parts) {
          if (part.broken) continue;
          let pPos = getPartWorldPosition(activeBoss, part);
          if (Math.hypot(p.x - pPos.x, p.y - pPos.y) < p.radius + part.radius) {
            damagePart(activeBoss, part, p.damage);
            hit = true;
            break;
          }
        }
        if (!hit && Math.hypot(p.x - activeBoss.x, p.y - activeBoss.y) < p.radius + activeBoss.radius) {
          damageBossBody(activeBoss, p.damage);
          hit = true;
        }

        if (hit) {
          p.pierce--;
          if (p.pierce <= 0) {
            projectiles.splice(i, 1);
            continue;
          }
        }
      }
    } else {
      // Colisão Projétil Chefe -> Jogador
      if (Math.hypot(p.x - player.x, p.y - player.y) < p.radius + player.radius) {
        receivePlayerDamage(p.damage, Math.atan2(p.y - player.y, p.x - player.x));
        projectiles.splice(i, 1);
        continue;
      }
    }

    if (p.life <= 0) {
      projectiles.splice(i, 1);
    }
  }

  // Atualiza e Coleta Drops no Chão
  for (let i = dropItems.length - 1; i >= 0; i--) {
    let drop = dropItems[i];
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.vx *= 0.92;
    drop.vy *= 0.92;

    const distToPl = Math.hypot(player.x - drop.x, player.y - drop.y);
    // Atração Magnética
    if (distToPl < 140) {
      const a = Math.atan2(player.y - drop.y, player.x - drop.x);
      drop.x += Math.cos(a) * 220 * dt;
      drop.y += Math.sin(a) * 220 * dt;
    }

    if (distToPl < player.radius + drop.radius) {
      inventory[drop.name] = (inventory[drop.name] || 0) + 1;
      showToast(`+1 ${drop.name}`);
      spawnFloatingText(`+${drop.name}`, player.x, player.y - 25, drop.color, 0.9);
      dropItems.splice(i, 1);
    }
  }

  // Partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    let part = particles[i];
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.life -= dt;
    part.alpha = Math.max(0, part.life / 0.5);
    if (part.life <= 0) particles.splice(i, 1);
  }

  // Números de Dano Flutuantes
  for (let i = damageNumbers.length - 1; i >= 0; i--) {
    let dn = damageNumbers[i];
    dn.x += dn.vx * dt;
    dn.y += dn.vy * dt;
    dn.life -= dt;
    dn.alpha = Math.max(0, dn.life / 0.85);
    if (dn.life <= 0) damageNumbers.splice(i, 1);
  }

  // Câmera Suave seguindo o Jogador
  state.camera.x = lerp(state.camera.x, player.x, dt * 7);
  state.camera.y = lerp(state.camera.y, player.y, dt * 7);

  renderBossHud();
}

function handleWeaponAttacks(dt) {
  if (player.isSharpening) return;

  const w = player.weapon;

  // 1. ESPADÃO (GREAT SWORD)
  if (w.id === "GS") {
    if (state.mouse.downLMB) {
      player.chargeTime += dt * w.chargeSpeed;
      if (player.chargeTime >= 2.4) player.chargeLevel = 3;
      else if (player.chargeTime >= 1.4) player.chargeLevel = 2;
      else if (player.chargeTime >= 0.5) player.chargeLevel = 1;
      else player.chargeLevel = 0;

      // Efeito visual de carga
      if (Math.random() < 0.25) {
        spawnSparks(player.x, player.y, player.chargeLevel === 3 ? "#E03E3E" : "#FFE869", 2, 60);
      }
    }
  }

  // 2. LÂMINAS DUPLAS (DUAL BLADES)
  if (w.id === "DB") {
    if (player.dbAttackTimer > 0) player.dbAttackTimer -= dt;
    if (state.mouse.downLMB && player.dbAttackTimer <= 0) {
      player.dbAttackTimer = 0.14; // Ataques muito rápidos
      const mult = getSharpnessMultiplier();
      const dmg = Math.round(22 * mult);
      performArcMeleeAttack(player.angle, 75, 1.6, dmg);
      consumeSharpness(w.sharpCost);
      triggerScreenShake(1.5);
    }
  }

  // 3. BALESTRA (BOWGUN)
  if (w.id === "BOWGUN") {
    if (player.shootCooldown > 0) player.shootCooldown -= dt;
    if (state.mouse.downLMB && player.shootCooldown <= 0) {
      player.shootCooldown = (player.ammoTypes[player.ammoIndex] === "Espalhamento") ? 0.45 : 0.22;
      shootBowgunBullet();
      triggerScreenShake(2);
    }
  }

  // 4. LANÇA-ESCUDO (LANCE)
  if (w.id === "LANCE") {
    if (player.thrustTimer > 0) {
      player.thrustTimer -= dt;
      player.lanceExtend = Math.sin((1 - player.thrustTimer / 0.25) * Math.PI) * 45;
    } else {
      player.lanceExtend = 0;
    }

    if (state.mouse.downLMB && player.thrustTimer <= 0 && !player.isGuarding) {
      player.thrustTimer = 0.28;
      const mult = getSharpnessMultiplier();
      const dmg = Math.round(52 * mult);
      // Estocada reta precisa
      performArcMeleeAttack(player.angle, 115, 0.4, dmg, true);
      consumeSharpness(w.sharpCost);
      triggerScreenShake(3);
    }
  }
}

// --- RENDERIZAÇÃO CANVAS ---
function render() {
  CTX.clearRect(0, 0, viewWidth, viewHeight);

  // Aplicação da Câmera e Tremor de Tela (Screen Shake)
  CTX.save();
  const shakeX = (Math.random() - 0.5) * state.camera.shake;
  const shakeY = (Math.random() - 0.5) * state.camera.shake;
  CTX.translate(viewWidth / 2 - state.camera.x + shakeX, viewHeight / 2 - state.camera.y + shakeY);

  // 1. Grade de Fundo Estilo Diep.io
  drawGrid();

  // 2. Zona Segura do Acampamento
  drawBaseCamp();

  // 3. Áreas de Ataque Telegrafadas
  drawTelegraphZones();

  // 4. Drops no Chão
  drawDropItems();

  // 5. Monstros Pequenos
  for (let mob of smallMonsters) {
    if (mob.hp > 0) drawSmallMonster(mob);
  }

  // 6. Chefes
  for (let boss of bosses) {
    if (boss.hp > 0 && boss.x > 0) drawBoss(boss);
  }

  // 7. Jogador com Armamento
  drawPlayer();

  // 8. Projéteis
  drawProjectiles();

  // 9. Partículas de Impacto
  drawParticles();

  // 10. Números de Dano Flutuantes
  drawDamageNumbers();

  CTX.restore();

  // 11. Renderização do Minimapa
  renderMinimap();
}

function drawGrid() {
  CTX.strokeStyle = "#C2C2C2";
  CTX.lineWidth = 1.5;

  const startX = Math.floor((state.camera.x - viewWidth / 2) / GRID_SIZE) * GRID_SIZE;
  const endX = startX + viewWidth + GRID_SIZE * 2;
  const startY = Math.floor((state.camera.y - viewHeight / 2) / GRID_SIZE) * GRID_SIZE;
  const endY = startY + viewHeight + GRID_SIZE * 2;

  CTX.beginPath();
  for (let x = startX; x <= endX; x += GRID_SIZE) {
    if (x < 0 || x > WORLD_SIZE) continue;
    CTX.moveTo(x, Math.max(0, startY));
    CTX.lineTo(x, Math.min(WORLD_SIZE, endY));
  }
  for (let y = startY; y <= endY; y += GRID_SIZE) {
    if (y < 0 || y > WORLD_SIZE) continue;
    CTX.moveTo(Math.max(0, startX), y);
    CTX.lineTo(Math.min(WORLD_SIZE, endX), y);
  }
  CTX.stroke();

  // Borda do Mundo
  CTX.strokeStyle = "#555555";
  CTX.lineWidth = 6;
  CTX.strokeRect(0, 0, WORLD_SIZE, WORLD_SIZE);
}

function drawBaseCamp() {
  CTX.save();
  CTX.fillStyle = "rgba(0, 178, 225, 0.12)";
  CTX.strokeStyle = "#00B2E1";
  CTX.lineWidth = 4;
  CTX.setLineDash([12, 8]);
  CTX.fillRect(CAMP_BOUNDS.x, CAMP_BOUNDS.y, CAMP_BOUNDS.w, CAMP_BOUNDS.h);
  CTX.strokeRect(CAMP_BOUNDS.x, CAMP_BOUNDS.y, CAMP_BOUNDS.w, CAMP_BOUNDS.h);
  CTX.setLineDash([]);

  CTX.fillStyle = "#00B2E1";
  CTX.font = "bold 20px Ubuntu, sans-serif";
  CTX.fillText("🏕️ ACAMPAMENTO BASE", CAMP_BOUNDS.x + 20, CAMP_BOUNDS.y + 40);
  CTX.restore();
}

function drawTelegraphZones() {
  for (let zone of telegraphZones) {
    CTX.save();
    CTX.fillStyle = "rgba(224, 62, 62, 0.25)";
    CTX.strokeStyle = "rgba(224, 62, 62, 0.85)";
    CTX.lineWidth = 3;

    if (zone.type === "circle") {
      CTX.beginPath();
      CTX.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
      CTX.fill();
      CTX.stroke();
    } else if (zone.type === "cone") {
      CTX.beginPath();
      CTX.moveTo(zone.x, zone.y);
      CTX.arc(zone.x, zone.y, zone.range, zone.angle - zone.spread / 2, zone.angle + zone.spread / 2);
      CTX.closePath();
      CTX.fill();
      CTX.stroke();
    } else if (zone.type === "lane") {
      CTX.translate(zone.x, zone.y);
      CTX.rotate(zone.angle);
      CTX.fillRect(0, -zone.width / 2, zone.length, zone.width);
      CTX.strokeRect(0, -zone.width / 2, zone.length, zone.width);
    }
    CTX.restore();
  }
}

function drawPlayer() {
  CTX.save();
  CTX.translate(player.x, player.y);

  // Anexos Geométricos de Arma
  drawPlayerWeaponAttachments();

  // Corpo Redondo Principal (Estilo Diep.io)
  CTX.rotate(player.angle);
  CTX.beginPath();
  CTX.arc(0, 0, player.radius, 0, Math.PI * 2);
  CTX.fillStyle = player.iFrames ? "#8EE2FA" : "#00B2E1";
  CTX.fill();
  CTX.lineWidth = 4;
  CTX.strokeStyle = "#555555";
  CTX.stroke();

  CTX.restore();

  // Barras Flutuantes Sobre o Jogador (Vida e Stamina)
  drawFloatingBar(player.x, player.y + player.radius + 14, player.hp, player.maxHp, "#85E37D", 48, 6);
  drawFloatingBar(player.x, player.y + player.radius + 22, player.stamina, player.maxStamina, "#FFE869", 48, 4);
}

function drawPlayerWeaponAttachments() {
  CTX.save();
  CTX.rotate(player.angle);

  CTX.fillStyle = "#999999";
  CTX.strokeStyle = "#555555";
  CTX.lineWidth = 4;

  const w = player.weapon.id;

  if (w === "GS") {
    // Espadão: Grande retângulo largo
    const chargeOffset = player.chargeLevel * 4;
    CTX.fillStyle = player.chargeLevel === 3 ? "#FC7677" : (player.chargeLevel > 0 ? "#FFE869" : "#999999");
    CTX.fillRect(18, -12 - chargeOffset / 2, 42 + chargeOffset, 24 + chargeOffset);
    CTX.strokeRect(18, -12 - chargeOffset / 2, 42 + chargeOffset, 24 + chargeOffset);
  } else if (w === "DB") {
    // Duas lâminas triangulares laterais
    CTX.beginPath();
    CTX.moveTo(15, -18); CTX.lineTo(38, -12); CTX.lineTo(15, -6); CTX.closePath();
    CTX.fill(); CTX.stroke();

    CTX.beginPath();
    CTX.moveTo(15, 6); CTX.lineTo(38, 12); CTX.lineTo(15, 18); CTX.closePath();
    CTX.fill(); CTX.stroke();
  } else if (w === "BOWGUN") {
    // Cano longo de tanque Diep.io
    CTX.fillRect(12, -7, 36, 14);
    CTX.strokeRect(12, -7, 36, 14);
  } else if (w === "LANCE") {
    // Escudo Frontal e Lança Esticável
    CTX.fillRect(16 + player.lanceExtend, -4, 48, 8);
    CTX.strokeRect(16 + player.lanceExtend, -4, 48, 8);

    // Escudo Retangular
    CTX.fillStyle = player.isGuarding ? "#00B2E1" : "#777777";
    CTX.fillRect(20, -18, 8, 36);
    CTX.strokeRect(20, -18, 8, 36);
  }

  CTX.restore();
}

function drawBoss(boss) {
  CTX.save();
  CTX.translate(boss.x, boss.y);
  CTX.rotate(boss.angle);

  // Renderizar Partes Acopladas
  for (let part of boss.parts) {
    if (part.broken) continue;
    drawBossPartShape(part, boss);
  }

  // Corpo Poligonal Principal
  CTX.beginPath();
  drawRegularPolygon(0, 0, boss.radius, boss.sides);
  CTX.fillStyle = boss.color;
  CTX.fill();
  CTX.lineWidth = 5;
  CTX.strokeStyle = "#555555";
  CTX.stroke();

  // Miolo Interno Geométrico
  CTX.beginPath();
  drawRegularPolygon(0, 0, boss.radius * 0.45, boss.sides);
  CTX.fillStyle = boss.accent;
  CTX.fill();

  CTX.restore();

  // Barra de Vida Acima do Chefe
  drawFloatingBar(boss.x, boss.y - boss.radius - 18, boss.hp, boss.maxHp, "#E03E3E", 90, 8);
}

function drawBossPartShape(part, boss) {
  CTX.save();
  const px = Math.cos(part.relAngle) * part.dist;
  const py = Math.sin(part.relAngle) * part.dist;
  CTX.translate(px, py);
  CTX.rotate(part.relAngle);

  CTX.fillStyle = "#B26A00";
  CTX.strokeStyle = "#555555";
  CTX.lineWidth = 3.5;

  if (part.shape === "triangle") {
    CTX.beginPath();
    CTX.moveTo(part.radius, 0);
    CTX.lineTo(-part.radius, -part.radius * 0.7);
    CTX.lineTo(-part.radius, part.radius * 0.7);
    CTX.closePath();
    CTX.fill(); CTX.stroke();
  } else if (part.shape === "rect") {
    CTX.fillRect(-part.radius, -part.radius * 0.6, part.radius * 2, part.radius * 1.2);
    CTX.strokeRect(-part.radius, -part.radius * 0.6, part.radius * 2, part.radius * 1.2);
  } else {
    CTX.beginPath();
    drawRegularPolygon(0, 0, part.radius, 4);
    CTX.fill(); CTX.stroke();
  }

  CTX.restore();
}

function drawSmallMonster(mob) {
  CTX.save();
  CTX.translate(mob.x, mob.y);
  CTX.rotate(mob.angle);

  CTX.beginPath();
  drawRegularPolygon(0, 0, mob.radius, mob.sides);
  CTX.fillStyle = mob.color;
  CTX.fill();
  CTX.lineWidth = 3;
  CTX.strokeStyle = "#555555";
  CTX.stroke();

  CTX.restore();

  drawFloatingBar(mob.x, mob.y - mob.radius - 10, mob.hp, mob.maxHp, "#85E37D", 32, 4);
}

function drawRegularPolygon(x, y, radius, sides) {
  const step = (Math.PI * 2) / sides;
  CTX.moveTo(x + radius, y);
  for (let i = 1; i < sides; i++) {
    CTX.lineTo(x + radius * Math.cos(step * i), y + radius * Math.sin(step * i));
  }
  CTX.closePath();
}

function drawFloatingBar(x, y, current, max, fillColor, width, height) {
  const pct = Math.max(0, Math.min(1, current / max));
  CTX.save();
  CTX.fillStyle = "#333333";
  CTX.strokeStyle = "#555555";
  CTX.lineWidth = 2;
  CTX.fillRect(x - width / 2, y, width, height);
  CTX.strokeRect(x - width / 2, y, width, height);

  CTX.fillStyle = fillColor;
  CTX.fillRect(x - width / 2, y, width * pct, height);
  CTX.restore();
}

function drawProjectiles() {
  for (let p of projectiles) {
    CTX.save();
    CTX.beginPath();
    CTX.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    CTX.fillStyle = p.color;
    CTX.fill();
    CTX.lineWidth = 2.5;
    CTX.strokeStyle = "#555555";
    CTX.stroke();
    CTX.restore();
  }
}

function drawDropItems() {
  for (let d of dropItems) {
    CTX.save();
    CTX.translate(d.x, d.y);
    CTX.rotate(d.angle);

    CTX.beginPath();
    drawRegularPolygon(0, 0, d.radius, 3); // Pequenos triângulos dropados
    CTX.fillStyle = d.color;
    CTX.fill();
    CTX.lineWidth = 2;
    CTX.strokeStyle = "#555555";
    CTX.stroke();

    CTX.restore();
  }
}

function drawParticles() {
  for (let part of particles) {
    CTX.save();
    CTX.globalAlpha = part.alpha;
    CTX.beginPath();
    CTX.arc(part.x, part.y, part.radius, 0, Math.PI * 2);
    CTX.fillStyle = part.color;
    CTX.fill();
    CTX.restore();
  }
}

function drawDamageNumbers() {
  for (let dn of damageNumbers) {
    CTX.save();
    CTX.globalAlpha = dn.alpha;
    CTX.font = `bold ${Math.round(18 * dn.scale)}px Ubuntu, sans-serif`;
    CTX.fillStyle = dn.color;
    CTX.lineWidth = 3;
    CTX.strokeStyle = "#222222";
    CTX.strokeText(dn.text, dn.x, dn.y);
    CTX.fillText(dn.text, dn.x, dn.y);
    CTX.restore();
  }
}

// --- MINIMAPA ---
function renderMinimap() {
  MINIMAP_CTX.clearRect(0, 0, 160, 160);

  const scale = 160 / WORLD_SIZE;

  // Zona Segura
  MINIMAP_CTX.fillStyle = "rgba(0, 178, 225, 0.4)";
  MINIMAP_CTX.fillRect(CAMP_BOUNDS.x * scale, CAMP_BOUNDS.y * scale, CAMP_BOUNDS.w * scale, CAMP_BOUNDS.h * scale);

  // Jogador
  MINIMAP_CTX.fillStyle = "#00B2E1";
  MINIMAP_CTX.beginPath();
  MINIMAP_CTX.arc(player.x * scale, player.y * scale, 4, 0, Math.PI * 2);
  MINIMAP_CTX.fill();

  // Chefe Ativo
  const activeBoss = bosses[state.activeBossIndex];
  if (activeBoss && activeBoss.hp > 0 && activeBoss.x > 0) {
    MINIMAP_CTX.fillStyle = activeBoss.color;
    MINIMAP_CTX.beginPath();
    MINIMAP_CTX.arc(activeBoss.x * scale, activeBoss.y * scale, 5.5, 0, Math.PI * 2);
    MINIMAP_CTX.fill();
  }
}

// --- INTERFACE (HUD, FORJA E MISSÕES) ---
function renderBossHud() {
  const bossHud = document.getElementById('bossHud');
  const boss = bosses[state.activeBossIndex];

  if (!boss || boss.hp <= 0 || boss.x < 0) {
    bossHud.classList.add('hidden');
    return;
  }

  bossHud.classList.remove('hidden');
  document.getElementById('bossName').innerText = `${boss.name.toUpperCase()} - ${boss.title.toUpperCase()}`;
  document.getElementById('bossStatusText').innerText = boss.state === "toppled" ? "[DERRUBADO]" :
                                                         boss.state === "flee" ? "[FUGINDO]" : "[EM COMBATE]";

  const fill = document.getElementById('bossHpFill');
  fill.style.width = `${(boss.hp / boss.maxHp) * 100}%`;
  fill.style.background = boss.color;

  renderBossPartsHud(boss);
}

function renderBossPartsHud(boss) {
  const container = document.getElementById('bossPartsContainer');
  container.innerHTML = '';
  for (let part of boss.parts) {
    const badge = document.createElement('div');
    badge.className = `part-badge ${part.broken ? 'broken' : ''}`;
    badge.innerText = `${part.name} ${part.broken ? '✖ QUEBRADO' : '● INTACTO'}`;
    container.appendChild(badge);
  }
}

function updateSharpnessHud() {
  const fill = document.getElementById('sharpnessFill');
  const text = document.getElementById('sharpnessText');

  fill.style.width = `${player.sharpness}%`;

  if (player.sharpness > 50) {
    fill.style.background = "#85E37D";
    text.innerText = "Verde (1.2x)";
    text.style.color = "#85E37D";
  } else if (player.sharpness > 20) {
    fill.style.background = "#FFE869";
    text.innerText = "Amarelo (1.0x)";
    text.style.color = "#FFE869";
  } else {
    fill.style.background = "#E03E3E";
    text.innerText = "Vermelho (0.6x)";
    text.style.color = "#E03E3E";
  }
}

function updatePotionHud() {
  document.getElementById('potionCount').innerText = `${player.potions} / ${player.maxPotions}`;
}

function toggleForge() {
  const modal = document.getElementById('forgeModal');
  modal.classList.toggle('hidden');
  if (!modal.classList.contains('hidden')) {
    populateForge();
  }
}

function toggleQuests() {
  const modal = document.getElementById('questModal');
  modal.classList.toggle('hidden');
  if (!modal.classList.contains('hidden')) {
    populateQuests();
  }
}

document.getElementById('btnForge').addEventListener('click', toggleForge);
document.getElementById('btnCloseForge').addEventListener('click', toggleForge);
document.getElementById('btnQuests').addEventListener('click', toggleQuests);
document.getElementById('btnCloseQuests').addEventListener('click', toggleQuests);

function populateForge() {
  // Materiais
  const matContainer = document.getElementById('materialsList');
  matContainer.innerHTML = '';
  for (let [item, qtd] of Object.entries(inventory)) {
    if (qtd > 0) {
      const tag = document.createElement('div');
      tag.className = 'mat-tag';
      tag.innerText = `${item}: ${qtd}`;
      matContainer.appendChild(tag);
    }
  }

  // Lista de Armas
  const weaponList = document.getElementById('weaponForgeList');
  weaponList.innerHTML = '';
  for (let key in WEAPONS) {
    const w = WEAPONS[key];
    const card = document.createElement('div');
    card.className = 'craft-card';
    card.innerHTML = `
      <div>
        <div class="card-title">${w.name}</div>
        <div class="card-desc">${w.desc}</div>
      </div>
      <button class="diep-btn" onclick="equipWeapon('${w.id}')">${player.weapon.id === w.id ? 'EQUIPADO' : 'EQUIPAR'}</button>
    `;
    weaponList.appendChild(card);
  }

  // Lista de Armaduras
  const armorList = document.getElementById('armorForgeList');
  armorList.innerHTML = '';
  for (let arm of ARMORS) {
    const card = document.createElement('div');
    card.className = 'craft-card';
    const reqText = Object.entries(arm.cost).map(([m, q]) => `${m}: ${q}`).join(', ') || 'Inicial';

    card.innerHTML = `
      <div>
        <div class="card-title">${arm.name} ${arm.owned ? '(Adquirido)' : ''}</div>
        <div class="card-desc">+${arm.hpBonus} HP Máx | +${Math.round(arm.defBonus * 100)}% Defesa</div>
        <div class="card-reqs">Custo: ${reqText}</div>
      </div>
      <button class="diep-btn" onclick="craftOrEquipArmor('${arm.id}')">${activeArmor.id === arm.id ? 'EQUIPADO' : (arm.owned ? 'EQUIPAR' : 'FORJAR')}</button>
    `;
    armorList.appendChild(card);
  }
}

window.equipWeapon = function(weaponId) {
  player.weapon = WEAPONS[weaponId];
  document.getElementById('activeWeaponName').innerText = player.weapon.name;

  const ammoBox = document.getElementById('ammoBox');
  if (player.weapon.id === "BOWGUN") {
    ammoBox.classList.remove('hidden');
  } else {
    ammoBox.classList.add('hidden');
  }

  showToast(`Arma equipada: ${player.weapon.name}`);
  populateForge();
};

window.craftOrEquipArmor = function(armorId) {
  const arm = ARMORS.find(a => a.id === armorId);
  if (!arm) return;

  if (arm.owned) {
    activeArmor = arm;
    player.maxHp = 150 + arm.hpBonus;
    player.hp = Math.min(player.hp, player.maxHp);
    showToast(`Armadura vestida: ${arm.name}`);
  } else {
    // Checa custos
    let canCraft = true;
    for (let [mat, qtd] of Object.entries(arm.cost)) {
      if ((inventory[mat] || 0) < qtd) {
        canCraft = false;
        break;
      }
    }

    if (!canCraft) {
      showToast("Materiais insuficientes para forjar esta armadura!");
      return;
    }

    // Consome materiais
    for (let [mat, qtd] of Object.entries(arm.cost)) {
      inventory[mat] -= qtd;
    }
    arm.owned = true;
    activeArmor = arm;
    player.maxHp = 150 + arm.hpBonus;
    player.hp = player.maxHp;
    showToast(`Forjado e Equipado: ${arm.name}!`);
  }
  populateForge();
};

function populateQuests() {
  const container = document.getElementById('questList');
  container.innerHTML = '';

  bosses.forEach((boss, idx) => {
    const card = document.createElement('div');
    card.className = 'quest-card';
    card.innerHTML = `
      <div>
        <div class="card-title" style="color: ${boss.color}">${boss.name} - ${boss.title}</div>
        <div class="card-desc">HP: ${boss.maxHp} | Partes Quebráveis: ${boss.parts.length}</div>
        <div class="card-reqs">Drops: ${boss.parts.map(p => p.drop).join(', ')}</div>
      </div>
      <button class="diep-btn" onclick="selectQuest(${idx})">${state.activeBossIndex === idx ? 'RASTREANDO' : 'CAÇAR'}</button>
    `;
    container.appendChild(card);
  });
}

window.selectQuest = function(idx) {
  state.activeBossIndex = idx;
  const boss = bosses[idx];
  // Se o monstro estiver morto, renasce para nova caçada
  if (boss.hp <= 0 || boss.x < 0) {
    boss.hp = boss.maxHp;
    boss.x = boss.restX;
    boss.y = boss.restY;
    boss.state = "patrol";
    boss.parts.forEach(p => { p.hp = p.maxHp; p.broken = false; });
  }
  showToast(`Nova Caçada Ativa: Alvo ${boss.name}!`);
  toggleQuests();
};

// Funções Auxiliares Matemáticas
function lerp(a, b, t) {
  return a + (b - a) * Math.min(1, t);
}

function normalizeAngle(ang) {
  while (ang > Math.PI) ang -= Math.PI * 2;
  while (ang < -Math.PI) ang += Math.PI * 2;
  return ang;
}

function lerpAngle(a, b, t) {
  const diff = normalizeAngle(b - a);
  return a + diff * Math.min(1, t);
}

// --- GAMELOOP PRINCIPAL ---
function gameLoop(now) {
  const dt = Math.min((now - state.lastTime) / 1000, 0.1);
  state.lastTime = now;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Inicialização da HUD e Início do Loop
updateSharpnessHud();
updatePotionHud();
requestAnimationFrame(gameLoop);