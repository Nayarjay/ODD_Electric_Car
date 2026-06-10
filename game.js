/* ============================================================
   Electro Runner — game.js
   Endless runner vertical à 3 voies, 100 % JavaScript pur.
   Le joueur passe d'une voiture thermique à une électrique
   premium grâce aux crédits verts gagnés à chaque course.
   ============================================================ */

"use strict";

/* ============================================================
   1. CONSTANTES DE CONFIGURATION
   Tout l'équilibrage du jeu se règle ici.
   ============================================================ */

// Dimensions logiques du canvas (le CSS le redimensionne en responsive)
const GAME_W = 400;
const GAME_H = 640;

const LANE_COUNT = 3;
const LANE_W = GAME_W / LANE_COUNT;          // largeur d'une voie
const CAR_W = 56;
const CAR_H = 92;
const CAR_Y = GAME_H - CAR_H - 24;           // position verticale fixe de la voiture
const OBJ_SIZE = 46;                          // taille des objets qui tombent

// Les taux du brief (energyDrain, pollutionRate) sont exprimés "par frame".
// On cale la frame logique à 30 fps pour que les runs durent assez longtemps
// tout en conservant les ratios entre niveaux de voiture et upgrades.
const TICK = 30;

// Niveaux de voiture (valeurs imposées par le brief)
const CAR_LEVELS = [
  null, // index 0 inutilisé : les niveaux vont de 1 à 4
  {
    name: "Thermique",
    maxEnergy: 100, energyDrain: 0.18, pollutionRate: 0.25,
    speed: 5, ecoMultiplier: 1, boost: false,
    color: "#c44536", accent: "#ff9f43",
    message: "Tu démarres avec une voiture classique. Améliore-la pour réduire la pollution."
  },
  {
    name: "Hybride",
    maxEnergy: 120, energyDrain: 0.14, pollutionRate: 0.15,
    speed: 5.5, ecoMultiplier: 1.2, boost: false,
    color: "#7bd389", accent: "#a8e6b0",
    message: "Tu consommes moins et tu vas plus loin."
  },
  {
    name: "Électrique",
    maxEnergy: 150, energyDrain: 0.10, pollutionRate: 0.04,
    speed: 6, ecoMultiplier: 1.5, boost: false,
    color: "#38b6ff", accent: "#3ddc84",
    message: "La conduite électrique rend le run plus propre et plus efficace."
  },
  {
    name: "Électrique premium",
    maxEnergy: 200, energyDrain: 0.07, pollutionRate: 0.01,
    speed: 7, ecoMultiplier: 2, boost: true,
    color: "#7df9ff", accent: "#b388ff",
    message: "Ton véhicule est optimisé : propre, rapide et agréable."
  }
];

// Types d'objets : effet appliqué à la collecte/collision + apparence
// "weight" contrôle la fréquence d'apparition relative.
const OBJECT_TYPES = {
  obstacle: { emoji: "🚧", color: "#ff5e57", weight: 26 },
  battery:  { emoji: "🔋", color: "#3ddc84", weight: 15 },
  charger:  { emoji: "⚡", color: "#38b6ff", weight: 5 },  // plus rare que la batterie
  coin:     { emoji: "🪙", color: "#ffd166", weight: 20 },
  leaf:     { emoji: "🍃", color: "#7bd389", weight: 11 },
  fuel:     { emoji: "🛢️", color: "#b35900", weight: 13 },
  smoke:    { emoji: "💨", color: "#5c5c66", weight: 10 }
};

// Boutique : définition des upgrades (prix = prixInitial * (niveau + 1))
const UPGRADES = {
  battery: {
    name: "🔋 Batterie +",
    desc: "+20 d'énergie max par niveau.",
    basePrice: 30, maxLevel: 5
  },
  recharge: {
    name: "⚡ Recharge rapide",
    desc: "+15 % d'efficacité des batteries et bornes par niveau.",
    basePrice: 40, maxLevel: 4
  },
  eco: {
    name: "🌿 Éco-conduite",
    desc: "-10 % de consommation d'énergie par niveau.",
    basePrice: 45, maxLevel: 4
  },
  motor: {
    name: "🔧 Moteur propre",
    desc: "-15 % de pollution émise par niveau.",
    basePrice: 50, maxLevel: 4
  },
  conversion: {
    name: "🚗 Conversion électrique",
    desc: "Passe au niveau de voiture supérieur (jusqu'à l'électrique premium).",
    basePrice: 100, maxLevel: 3
  }
};

// Messages pédagogiques affichés aléatoirement (boutique et game over)
const PEDAGO_TIPS = [
  "Une meilleure autonomie réduit la peur de tomber en panne pendant le trajet.",
  "Recharger au bon moment permet d'aller plus loin.",
  "L'éco-conduite aide à consommer moins d'énergie.",
  "En passant à l'hybride, tu réduis la consommation dans le jeu.",
  "En passant à l'électrique, ta conduite devient plus propre à l'usage dans le gameplay.",
  "Éviter les objets polluants augmente ton score vert.",
  "Plus ton véhicule est électrique, plus il est efficace et agréable à jouer."
];

const SAVE_KEY = "electroRunnerSave";

/* ============================================================
   2. ÉTAT GLOBAL (progression sauvegardée + état du run)
   ============================================================ */

// Progression persistante (localStorage)
let save = {
  greenCoins: 0,
  carLevel: 1,
  upgrades: { battery: 0, recharge: 0, eco: 0, motor: 0, conversion: 0 }
};

// État du run en cours (réinitialisé à chaque course)
let run = null;

// Écran depuis lequel la boutique a été ouverte (pour le bouton Retour)
let shopReturnScreen = "screen-home";

let lastFrameTime = 0;   // pour le delta-time de la boucle de jeu
let animationId = null;  // id de requestAnimationFrame (pour pouvoir stopper)

/* ============================================================
   3. SAUVEGARDE / CHARGEMENT (localStorage)
   ============================================================ */

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    // Fusion prudente : on ne garde que les champs attendus
    save.greenCoins = Math.max(0, Number(data.greenCoins) || 0);
    save.carLevel = Math.min(4, Math.max(1, Number(data.carLevel) || 1));
    for (const key of Object.keys(save.upgrades)) {
      const lvl = Number(data.upgrades && data.upgrades[key]) || 0;
      save.upgrades[key] = Math.min(UPGRADES[key].maxLevel, Math.max(0, lvl));
    }
  } catch (e) {
    // Sauvegarde corrompue : on repart de zéro sans planter le jeu
    console.warn("Sauvegarde illisible, réinitialisation.", e);
  }
}

function persistSave() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
}

function resetSave() {
  save = {
    greenCoins: 0,
    carLevel: 1,
    upgrades: { battery: 0, recharge: 0, eco: 0, motor: 0, conversion: 0 }
  };
  persistSave();
}

/* ============================================================
   4. STATISTIQUES EFFECTIVES DU VÉHICULE
   Niveau de voiture + upgrades = stats réelles du run.
   ============================================================ */

function getCarStats() {
  const base = CAR_LEVELS[save.carLevel];
  return {
    name: base.name,
    color: base.color,
    accent: base.accent,
    boost: base.boost,
    speed: base.speed,
    ecoMultiplier: base.ecoMultiplier,
    // Batterie + : +20 maxEnergy par niveau
    maxEnergy: base.maxEnergy + 20 * save.upgrades.battery,
    // Recharge rapide : +15 % de rechargePower par niveau
    rechargePower: 1 + 0.15 * save.upgrades.recharge,
    // Éco-conduite : -10 % d'energyDrain par niveau (multiplicatif)
    energyDrain: base.energyDrain * Math.pow(0.9, save.upgrades.eco),
    // Moteur propre : -15 % de pollutionRate par niveau (multiplicatif)
    pollutionRate: base.pollutionRate * Math.pow(0.85, save.upgrades.motor)
  };
}

// Prix actuel d'un upgrade : prixInitial * (niveauActuel + 1)
function getUpgradePrice(key) {
  return UPGRADES[key].basePrice * (save.upgrades[key] + 1);
}

/* ============================================================
   5. GESTION DES ÉCRANS
   ============================================================ */

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function randomTip() {
  return PEDAGO_TIPS[Math.floor(Math.random() * PEDAGO_TIPS.length)];
}

function refreshHomeScreen() {
  document.getElementById("home-car-level").textContent = CAR_LEVELS[save.carLevel].name;
  document.getElementById("home-coins").textContent = save.greenCoins + " 🪙";
}

/* ============================================================
   6. BOUTIQUE
   ============================================================ */

function refreshShopScreen() {
  document.getElementById("shop-car-level").textContent = CAR_LEVELS[save.carLevel].name;
  document.getElementById("shop-coins").textContent = save.greenCoins + " 🪙";

  const list = document.getElementById("shop-list");
  list.innerHTML = "";

  for (const key of Object.keys(UPGRADES)) {
    const def = UPGRADES[key];
    const level = save.upgrades[key];
    const price = getUpgradePrice(key);
    const isMax = level >= def.maxLevel;
    const canBuy = !isMax && save.greenCoins >= price;

    const item = document.createElement("div");
    item.className = "shop-item";
    item.innerHTML = `
      <div class="shop-item-info">
        <div class="shop-item-name">${def.name}</div>
        <div class="shop-item-desc">${def.desc}</div>
        <div class="shop-item-level">Niveau ${level} / ${def.maxLevel}</div>
      </div>
      <button class="shop-buy" data-upgrade="${key}" ${canBuy ? "" : "disabled"}>
        ${isMax ? "MAX" : price + " 🪙"}
      </button>
    `;
    list.appendChild(item);
  }

  // Un seul listener par rafraîchissement, via la délégation des boutons générés
  list.querySelectorAll(".shop-buy").forEach(btn => {
    btn.addEventListener("click", () => buyUpgrade(btn.dataset.upgrade));
  });
}

function buyUpgrade(key) {
  const def = UPGRADES[key];
  const price = getUpgradePrice(key);
  if (save.upgrades[key] >= def.maxLevel || save.greenCoins < price) return;

  save.greenCoins -= price;
  save.upgrades[key]++;

  // La conversion électrique fait monter le niveau de voiture (max 4)
  if (key === "conversion") {
    save.carLevel = Math.min(4, save.carLevel + 1);
    document.getElementById("shop-message").textContent =
      CAR_LEVELS[save.carLevel].message;
  } else {
    document.getElementById("shop-message").textContent = randomTip();
  }

  persistSave();
  refreshShopScreen();
}

function openShop(fromScreenId) {
  shopReturnScreen = fromScreenId;
  document.getElementById("shop-message").textContent = randomTip();
  refreshShopScreen();
  showScreen("screen-shop");
}

/* ============================================================
   7. LOGIQUE DU RUN (course)
   ============================================================ */

function startRun() {
  const stats = getCarStats();

  run = {
    stats,
    distance: 0,
    energy: stats.maxEnergy,
    pollution: 0,
    runCoins: 0,          // crédits ramassés pendant le run
    bonusEco: 0,          // bonus écologique (feuilles vertes)
    lane: 1,              // voie actuelle (0, 1, 2) — départ au centre
    carX: laneCenterX(1), // position X animée (interpolation fluide)
    objects: [],          // objets en cours de chute
    spawnTimer: 0,        // compte à rebours avant le prochain objet
    roadOffset: 0,        // défilement des lignes de la route
    hitFlash: 0,          // flash rouge après une collision
    // Boost (niveau Électrique premium uniquement)
    boostTime: 0,         // temps de boost restant (secondes)
    boostCooldown: 0,     // délai avant de pouvoir re-booster
    over: false
  };

  // HUD initial
  document.getElementById("hud-car").textContent = stats.name;
  document.getElementById("boost-hint").classList.toggle("hidden", !stats.boost);

  showScreen("screen-game");
  resizeCanvas();

  lastFrameTime = performance.now();
  if (animationId) cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(gameLoop);
}

// Centre X d'une voie donnée
function laneCenterX(lane) {
  return lane * LANE_W + LANE_W / 2;
}

// Changement de voie (clavier ou tap)
function moveLane(dir) {
  if (!run || run.over) return;
  run.lane = Math.min(LANE_COUNT - 1, Math.max(0, run.lane + dir));
}

// Déclenche le boost si la voiture premium est débloquée
function tryBoost() {
  if (!run || run.over || !run.stats.boost) return;
  if (run.boostTime > 0 || run.boostCooldown > 0) return;
  run.boostTime = 1.6;     // durée du boost en secondes
  run.boostCooldown = 5;   // cooldown total
}

/* ---------- Apparition des objets ---------- */

function spawnObject() {
  // Tirage pondéré du type d'objet
  const entries = Object.entries(OBJECT_TYPES);
  const totalWeight = entries.reduce((sum, [, t]) => sum + t.weight, 0);
  let roll = Math.random() * totalWeight;
  let chosen = entries[0][0];
  for (const [type, def] of entries) {
    roll -= def.weight;
    if (roll <= 0) { chosen = type; break; }
  }

  run.objects.push({
    type: chosen,
    lane: Math.floor(Math.random() * LANE_COUNT),
    y: -OBJ_SIZE
  });
}

/* ---------- Effets de collecte / collision ---------- */

function applyObjectEffect(type) {
  const s = run.stats;
  switch (type) {
    case "obstacle":
      run.energy -= 25;
      run.hitFlash = 0.35;
      break;
    case "battery":
      run.energy = Math.min(s.maxEnergy, run.energy + 20 * s.rechargePower);
      break;
    case "charger":
      run.energy = Math.min(s.maxEnergy, run.energy + 45 * s.rechargePower);
      break;
    case "coin":
      run.runCoins += 1 + Math.floor(Math.random() * 5); // +1 à +5 crédits
      break;
    case "leaf":
      run.bonusEco += 5;
      run.pollution = Math.max(0, run.pollution - 5);
      break;
    case "fuel":
      run.pollution += 15;
      run.energy -= 5;
      run.hitFlash = 0.25;
      break;
    case "smoke":
      run.pollution += 20;
      break;
  }
}

/* ---------- Boucle principale ---------- */

function gameLoop(now) {
  // Delta-time en secondes, borné pour éviter les sauts (onglet en arrière-plan)
  const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  update(dt);
  render();

  if (run && !run.over) {
    animationId = requestAnimationFrame(gameLoop);
  }
}

function update(dt) {
  const s = run.stats;

  // Gestion du boost : vitesse augmentée pendant boostTime
  if (run.boostTime > 0) run.boostTime -= dt;
  if (run.boostCooldown > 0) run.boostCooldown -= dt;
  const boostFactor = run.boostTime > 0 ? 1.7 : 1;

  // La vitesse augmente légèrement avec la distance (difficulté progressive)
  const speed = (s.speed + run.distance / 2000) * boostFactor;

  // Avancement : distance, énergie, pollution
  run.distance += speed * dt * 6;                    // ~30 m/s à vitesse 5
  run.energy -= s.energyDrain * dt * TICK;
  run.pollution += s.pollutionRate * dt * TICK * 0.1; // pollution ambiante du moteur

  // Défilement visuel de la route
  run.roadOffset = (run.roadOffset + speed * 60 * dt) % 48;

  // Interpolation fluide de la voiture vers le centre de sa voie
  const targetX = laneCenterX(run.lane);
  run.carX += (targetX - run.carX) * Math.min(1, dt * 14);

  // Flash de collision qui s'estompe
  if (run.hitFlash > 0) run.hitFlash -= dt;

  // Apparition des objets : l'intervalle se resserre avec la distance
  run.spawnTimer -= dt;
  if (run.spawnTimer <= 0) {
    spawnObject();
    const interval = Math.max(0.35, 0.75 - run.distance / 8000);
    run.spawnTimer = interval;
  }

  // Déplacement des objets + collisions
  const fallSpeed = speed * 60 * dt;
  const carLeft = run.carX - CAR_W / 2;
  const carRight = run.carX + CAR_W / 2;

  for (let i = run.objects.length - 1; i >= 0; i--) {
    const obj = run.objects[i];
    obj.y += fallSpeed;

    // Objet sorti de l'écran : on le supprime
    if (obj.y > GAME_H + OBJ_SIZE) {
      run.objects.splice(i, 1);
      continue;
    }

    // Collision AABB entre l'objet et la voiture
    const objCx = laneCenterX(obj.lane);
    const overlapX = objCx + OBJ_SIZE / 2 > carLeft && objCx - OBJ_SIZE / 2 < carRight;
    const overlapY = obj.y + OBJ_SIZE / 2 > CAR_Y && obj.y - OBJ_SIZE / 2 < CAR_Y + CAR_H;

    if (overlapX && overlapY) {
      applyObjectEffect(obj.type);
      run.objects.splice(i, 1);
    }
  }

  // Bornes
  run.energy = Math.min(s.maxEnergy, run.energy);
  run.pollution = Math.max(0, run.pollution);

  // Mise à jour du HUD
  updateHud();

  // Game over si plus d'énergie
  if (run.energy <= 0) {
    run.energy = 0;
    endRun();
  }
}

function updateHud() {
  const s = run.stats;
  document.getElementById("hud-distance").textContent = Math.floor(run.distance) + " m";
  document.getElementById("hud-coins").textContent = run.runCoins + " 🪙";
  document.getElementById("bar-energy").style.width =
    Math.max(0, (run.energy / s.maxEnergy) * 100) + "%";
  // La barre de pollution est pleine à 100 points de pollution
  document.getElementById("bar-pollution").style.width =
    Math.min(100, run.pollution) + "%";
}

/* ---------- Fin de course et scoring ---------- */

function endRun() {
  run.over = true;
  if (animationId) cancelAnimationFrame(animationId);

  const s = run.stats;
  const distance = Math.floor(run.distance);
  const pollution = Math.floor(run.pollution);

  // Formules de scoring imposées par le brief
  let creditsGagnes = Math.floor(distance / 100) + run.runCoins + run.bonusEco
    - Math.floor(pollution / 20);
  if (creditsGagnes < 0) creditsGagnes = 0;

  let scoreFinal = Math.floor(distance * s.ecoMultiplier + run.bonusEco * 10 - pollution * 2);
  if (scoreFinal < 0) scoreFinal = 0;

  // Ajout à la progression persistante
  save.greenCoins += creditsGagnes;
  persistSave();

  // Affichage de l'écran de fin
  document.getElementById("go-distance").textContent = distance + " m";
  document.getElementById("go-score").textContent = scoreFinal;
  document.getElementById("go-credits").textContent = "+" + creditsGagnes + " 🪙";
  document.getElementById("go-pollution").textContent = pollution;
  document.getElementById("go-car").textContent = s.name;

  // Message pédagogique : celui du niveau de voiture + un conseil aléatoire
  document.getElementById("go-message").textContent =
    CAR_LEVELS[save.carLevel].message + " " + randomTip();

  showScreen("screen-gameover");
}

/* ============================================================
   8. RENDU CANVAS
   ============================================================ */

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

// Adapte la résolution du canvas à sa taille affichée (rendu net sur mobile)
function resizeCanvas() {
  const area = document.getElementById("game-area");
  const scale = Math.min(area.clientWidth / GAME_W, area.clientHeight / GAME_H);
  canvas.style.width = GAME_W * scale + "px";
  canvas.style.height = GAME_H * scale + "px";
}

function render() {
  // Route
  ctx.fillStyle = "#2b2b33";
  ctx.fillRect(0, 0, GAME_W, GAME_H);

  // Bas-côtés verts pour rappeler le thème écologique
  ctx.fillStyle = "#1d3b2a";
  ctx.fillRect(0, 0, 8, GAME_H);
  ctx.fillRect(GAME_W - 8, 0, 8, GAME_H);

  // Lignes pointillées entre les voies (qui défilent vers le bas)
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 4;
  ctx.setLineDash([24, 24]);
  ctx.lineDashOffset = -run.roadOffset;
  for (let i = 1; i < LANE_COUNT; i++) {
    ctx.beginPath();
    ctx.moveTo(i * LANE_W, 0);
    ctx.lineTo(i * LANE_W, GAME_H);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Objets (emoji centrés sur leur voie)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "34px sans-serif";
  for (const obj of run.objects) {
    ctx.fillText(OBJECT_TYPES[obj.type].emoji, laneCenterX(obj.lane), obj.y);
  }

  drawCar();

  // Flash rouge sur collision
  if (run.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 60, 50, ${run.hitFlash * 0.6})`;
    ctx.fillRect(0, 0, GAME_W, GAME_H);
  }

  // Halo de boost
  if (run.boostTime > 0) {
    ctx.fillStyle = "rgba(56, 182, 255, 0.12)";
    ctx.fillRect(0, 0, GAME_W, GAME_H);
  }
}

// Dessine la voiture du joueur : formes simples, couleur selon le niveau
function drawCar() {
  const s = run.stats;
  const x = run.carX - CAR_W / 2;
  const y = CAR_Y;

  ctx.save();

  // Effet lumineux pour l'électrique premium
  if (save.carLevel === 4) {
    ctx.shadowColor = s.accent;
    ctx.shadowBlur = 22;
  }

  // Carrosserie (rectangle arrondi)
  ctx.fillStyle = s.color;
  roundRect(x, y, CAR_W, CAR_H, 14);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Pare-brise et lunette arrière
  ctx.fillStyle = "rgba(13, 27, 42, 0.75)";
  roundRect(x + 8, y + 14, CAR_W - 16, 20, 6);
  ctx.fill();
  roundRect(x + 8, y + CAR_H - 30, CAR_W - 16, 16, 6);
  ctx.fill();

  // Bande d'accent au centre
  ctx.fillStyle = s.accent;
  ctx.fillRect(x + CAR_W / 2 - 3, y + 38, 6, CAR_H - 72);

  // Phares
  ctx.fillStyle = "#fff7cc";
  ctx.fillRect(x + 6, y + 2, 10, 5);
  ctx.fillRect(x + CAR_W - 16, y + 2, 10, 5);

  // Éclair sur le toit à partir du niveau électrique
  if (save.carLevel >= 3) {
    ctx.font = "18px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("⚡", run.carX, y + CAR_H / 2 + 4);
  }

  ctx.restore();
}

// Petit utilitaire : trace un rectangle aux coins arrondis
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ============================================================
   9. CONTRÔLES (clavier + tactile)
   ============================================================ */

document.addEventListener("keydown", (e) => {
  if (!run || run.over) return;
  if (e.key === "ArrowLeft") { e.preventDefault(); moveLane(-1); }
  else if (e.key === "ArrowRight") { e.preventDefault(); moveLane(1); }
  else if (e.key === " " || e.code === "Space") { e.preventDefault(); tryBoost(); }
});

// Mobile : tap sur la moitié gauche/droite du canvas pour changer de voie
canvas.addEventListener("pointerdown", (e) => {
  if (!run || run.over) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const isLeft = e.clientX < rect.left + rect.width / 2;
  moveLane(isLeft ? -1 : 1);
});

window.addEventListener("resize", () => {
  if (run && !run.over) resizeCanvas();
});

/* ============================================================
   10. NAVIGATION ENTRE LES ÉCRANS (boutons)
   ============================================================ */

// Accueil
document.getElementById("btn-play").addEventListener("click", startRun);
document.getElementById("btn-shop-home").addEventListener("click", () => openShop("screen-home"));
document.getElementById("btn-help").addEventListener("click", () => showScreen("screen-help"));
document.getElementById("btn-reset").addEventListener("click", () => {
  if (confirm("Réinitialiser toute la progression (crédits, voiture, améliorations) ?")) {
    resetSave();
    refreshHomeScreen();
  }
});

// Game over
document.getElementById("btn-replay").addEventListener("click", startRun);
document.getElementById("btn-shop-go").addEventListener("click", () => openShop("screen-gameover"));
document.getElementById("btn-home-go").addEventListener("click", () => {
  refreshHomeScreen();
  showScreen("screen-home");
});

// Boutique
document.getElementById("btn-play-shop").addEventListener("click", startRun);
document.getElementById("btn-back-shop").addEventListener("click", () => {
  if (shopReturnScreen === "screen-home") refreshHomeScreen();
  showScreen(shopReturnScreen);
});

// Aide
document.getElementById("btn-back-help").addEventListener("click", () => {
  refreshHomeScreen();
  showScreen("screen-home");
});

/* ============================================================
   11. INITIALISATION
   ============================================================ */

loadSave();
refreshHomeScreen();
