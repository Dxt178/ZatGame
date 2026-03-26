const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const LANES = 6;
const laneTop = 120;
const laneGap = 62;
const ITEM_SPAWN_MARGIN = 40;
const ITEM_MIN_SPACING = 120;
const laneY = Array.from({ length: LANES }, (_, i) => laneTop + i * laneGap);
const foodPalette = [
  {
    name: "Burger",
    colors: { B: "#8a4f2a", C: "#f1d66e", L: "#6ecb62", M: "#9e2f2f" },
    sprites: [
      ["...CCC...", "..BBBBB..", ".LMMMMML.", ".BBBBBBB.", "..BBBBB..", "...CCC..."],
      ["..CCCCC..", ".BBBBBBB.", ".LMMMMML.", ".BBBBBBB.", "...BBB...", "...CCC..."],
    ],
  },
  {
    name: "Chicken",
    colors: { M: "#fff2ce", O: "#f3a95a", B: "#c07a3e" },
    sprites: [
      ["...MM....", "..MMMM...", ".MMMMMM..", ".MMMMMMO.", "..MMMMOO.", "...BBO..."],
      ["....MM...", "...MMMM..", "..MMMMMM.", ".OMMMMMM.", ".OOMMMM..", "...OBB..."],
    ],
  },
  {
    name: "Pizza",
    colors: { C: "#f5d884", R: "#c63b3b", K: "#d2934b" },
    sprites: [
      ["....K....", "...KKK...", "..KKKKK..", ".KCRRCRK.", "..KRRRK..", "...KKK..."],
      ["...KK....", "..KKKK...", ".KKKKKK..", ".KCRCRRK.", "..KRRRK..", "...KKK..."],
    ],
  },
  {
    name: "Cake",
    colors: { P: "#f47bc7", W: "#ffeef7", R: "#d04564" },
    sprites: [
      ["...RRR...", "..WWWWW..", ".PPPPPPP.", ".PPPPPPP.", ".WWWWWWW.", "..PPPPP.."],
      ["..RRRRR..", "..WWWWW..", ".PPPPPPP.", ".PPPPPPP.", "..WWWWW..", ".PPPPPPP."],
    ],
  },
  {
    name: "Donut",
    colors: { D: "#caa16d", I: "#a7774a", S: "#ff9fe2" },
    sprites: [
      ["..DDDDD..", ".DDSSSDD.", ".DSIIISD.", ".DSIIISD.", ".DDSSSDD.", "..DDDDD.."],
      ["...DDD...", ".DDSSSDD.", ".DSIIISD.", ".DSIIISD.", ".DDSSSDD.", "...DDD..."],
    ],
  },
];

const tornadoSprite = {
  colors: { Y: "#f4da59", G: "#e4bf2e", B: "#a77722", E: "#3a2a16" },
  sprites: [
    ["....YY....", "...YYYY...", "..YGGGGY..", "...GBBG...", "..YGBBGY..", "...YGGY...", "....YY...."],
    ["...YYYY...", "..YGGGGY..", "...GBBG...", "..YGBBGY..", "...YGGY...", "..YYYYYY..", "...YEEY..."],
  ],
};

const state = {
  running: true,
  elapsed: 0,
  score: 0,
  stage: 1,
  health: 3,
  stageTarget: 12,
  foodsCollected: 0,
  foodTypeIndex: 0,
  keys: {},
  keyLock: { up: false, down: false },
  items: [],
  lastTime: performance.now(),
  player: {
    lane: 2,
    x: canvas.width / 2,
    r: 21,
    speed: 320,
    targetY: laneY[2],
    y: laneY[2],
    hitFlashUntil: 0,
  },
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function shuffleInPlace(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

function laneDirection(lane) {
  return lane % 2 === 0 ? 1 : -1;
}

function laneItemSpeed() {
  return 95 + (state.stage - 1) * 10;
}

function computeSpawnX(lane, dir, ignoreItem = null) {
  const laneItems = state.items.filter((item) => item.lane === lane && item !== ignoreItem);
  const spacing = rand(ITEM_MIN_SPACING * 0.85, ITEM_MIN_SPACING * 1.35);
  if (laneItems.length === 0) {
    return dir > 0 ? -ITEM_SPAWN_MARGIN : canvas.width + ITEM_SPAWN_MARGIN;
  }

  if (dir > 0) {
    let leftMost = laneItems[0].x;
    for (const item of laneItems) leftMost = Math.min(leftMost, item.x);
    return Math.min(-ITEM_SPAWN_MARGIN, leftMost - spacing);
  }

  let rightMost = laneItems[0].x;
  for (const item of laneItems) rightMost = Math.max(rightMost, item.x);
  return Math.max(canvas.width + ITEM_SPAWN_MARGIN, rightMost + spacing);
}

function addRowItem(kind, lane, speedScale = 1) {
  const dir = laneDirection(lane);
  const spawnX = computeSpawnX(lane, dir);
  const base = laneItemSpeed();
  state.items.push({
    kind,
    lane,
    x: spawnX,
    y: laneY[lane],
    r: kind === "food" ? 12 : 13,
    vx: dir * base * speedScale,
  });
}

function seedStageItems() {
  state.items = [];
  const stageDensity = Math.min(2 + Math.floor(state.stage / 2), 5);
  for (let lane = 0; lane < LANES; lane++) {
    const foodCount = 2;
    const laneKinds = [];
    for (let i = 0; i < foodCount; i++) laneKinds.push("food");
    for (let i = 0; i < stageDensity; i++) laneKinds.push("dynamite");
    shuffleInPlace(laneKinds);
    for (const kind of laneKinds) addRowItem(kind, lane, 1);
  }
}

function chooseRespawnKind(lane, currentItem) {
  const otherLaneItems = state.items.filter((item) => item.lane === lane && item !== currentItem);
  const laneHasFood = otherLaneItems.some((item) => item.kind === "food");
  if (!laneHasFood) return "food";

  const foodChance = clamp(0.36 - (state.stage - 1) * 0.02, 0.2, 0.36);
  return Math.random() < foodChance ? "food" : "dynamite";
}

function resetGame() {
  state.running = true;
  state.elapsed = 0;
  state.score = 0;
  state.stage = 1;
  state.health = 3;
  state.stageTarget = 12;
  state.foodsCollected = 0;
  state.foodTypeIndex = 0;
  state.player.lane = 2;
  state.player.x = canvas.width / 2;
  state.player.y = laneY[2];
  state.player.targetY = laneY[2];
  state.player.hitFlashUntil = 0;
  state.lastTime = performance.now();
  seedStageItems();
}

function advanceStage() {
  state.stage += 1;
  state.foodsCollected = 0;
  state.stageTarget = 12 + (state.stage - 1) * 2;
  state.foodTypeIndex = (state.foodTypeIndex + 1) % foodPalette.length;
  seedStageItems();
}

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  state.keys[key] = true;
  if (key === "r" && !state.running) resetGame();
});

window.addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  state.keys[key] = false;
});

function updatePlayerLaneInput() {
  const up = state.keys.arrowup || state.keys.w;
  const down = state.keys.arrowdown || state.keys.s;

  if (up && !state.keyLock.up) {
    state.player.lane = Math.max(0, state.player.lane - 1);
    state.player.targetY = laneY[state.player.lane];
    state.keyLock.up = true;
  }
  if (!up) state.keyLock.up = false;

  if (down && !state.keyLock.down) {
    state.player.lane = Math.min(LANES - 1, state.player.lane + 1);
    state.player.targetY = laneY[state.player.lane];
    state.keyLock.down = true;
  }
  if (!down) state.keyLock.down = false;
}

function movePlayer(dt) {
  const p = state.player;
  let mx = 0;
  if (state.keys.arrowleft || state.keys.a) mx -= 1;
  if (state.keys.arrowright || state.keys.d) mx += 1;
  p.x = clamp(p.x + mx * p.speed * dt, p.r + 10, canvas.width - (p.r + 10));

  const dy = p.targetY - p.y;
  p.y += dy * Math.min(1, 20 * dt);
}

function circleHit(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
}

function respawnItem(item) {
  const dir = laneDirection(item.lane);
  item.kind = chooseRespawnKind(item.lane, item);
  item.r = item.kind === "food" ? 12 : 13;
  item.x = computeSpawnX(item.lane, dir, item);
  item.vx = dir * laneItemSpeed();
}

function updateItems(dt) {
  const p = state.player;
  for (const item of state.items) {
    item.x += item.vx * dt;

    if (item.vx > 0 && item.x - item.r > canvas.width + ITEM_SPAWN_MARGIN) respawnItem(item);
    if (item.vx < 0 && item.x + item.r < -ITEM_SPAWN_MARGIN) respawnItem(item);

    if (!circleHit(p, item)) continue;

    if (item.kind === "dynamite") {
      state.health -= 1;
      p.hitFlashUntil = state.elapsed + 0.2;
      respawnItem(item);
      if (state.health <= 0) {
        state.running = false;
        return;
      }
      continue;
    }

    state.foodsCollected += 1;
    state.score += 40 + state.stage * 4;
    respawnItem(item);

    if (state.foodsCollected >= state.stageTarget) {
      advanceStage();
      return;
    }
  }
}

function update(dt) {
  if (!state.running) return;
  state.elapsed += dt;
  state.score += dt * 3;
  updatePlayerLaneInput();
  movePlayer(dt);
  updateItems(dt);
}

function drawLaneGuides() {
  ctx.strokeStyle = "rgba(160, 184, 255, 0.22)";
  ctx.lineWidth = 2;
  for (const y of laneY) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(canvas.width - 16, y);
    ctx.stroke();
  }
}

function drawFood(item) {
  const food = foodPalette[state.foodTypeIndex];
  const frame = Math.floor(state.elapsed * 6) % 2;
  drawPixelSprite(food.sprites[frame], food.colors, item.x, item.y, 4);
}

function drawDynamite(item) {
  ctx.fillStyle = "#db3e3e";
  ctx.fillRect(item.x - 11, item.y - 8, 22, 16);
  ctx.fillStyle = "#f7e27d";
  ctx.fillRect(item.x + 7, item.y - 12, 3, 5);
}

function drawPlayer() {
  const p = state.player;
  const hitFlash = state.elapsed < p.hitFlashUntil;
  const moving = state.keys.arrowleft || state.keys.a || state.keys.arrowright || state.keys.d;
  const frame = moving ? Math.floor(state.elapsed * 8) % 2 : 0;
  drawPixelSprite(tornadoSprite.sprites[frame], tornadoSprite.colors, p.x, p.y, 5);

  if (hitFlash) {
    ctx.strokeStyle = "#ff6b6b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPixelSprite(sprite, colors, centerX, centerY, pixelSize) {
  const rows = sprite.length;
  const cols = sprite[0].length;
  const startX = Math.round(centerX - (cols * pixelSize) / 2);
  const startY = Math.round(centerY - (rows * pixelSize) / 2);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = sprite[y][x];
      if (px === ".") continue;
      const color = colors[px];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(startX + x * pixelSize, startY + y * pixelSize, pixelSize, pixelSize);
    }
  }
}

function drawHud() {
  const food = foodPalette[state.foodTypeIndex];
  ctx.fillStyle = "#dce6ff";
  ctx.font = "20px Arial";
  ctx.fillText(`Score: ${Math.floor(state.score)}`, 18, 32);
  ctx.fillText(`Health: ${state.health}`, 18, 58);
  ctx.fillText(`Stage: ${state.stage}`, 18, 84);
  ctx.fillStyle = "#ffe38a";
  ctx.fillText(`Food: ${food.name}`, 18, 110);
  ctx.fillStyle = "#dce6ff";
  ctx.fillText(`Stage Goal: ${state.foodsCollected}/${state.stageTarget}`, 18, 136);
}

function drawGameOver() {
  if (state.running) return;
  ctx.fillStyle = "rgba(6, 10, 20, 0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "48px Arial";
  ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 20);
  ctx.font = "24px Arial";
  ctx.fillText(`Final Score: ${Math.floor(state.score)}`, canvas.width / 2, canvas.height / 2 + 20);
  ctx.fillText("Press R to Restart", canvas.width / 2, canvas.height / 2 + 60);
  ctx.textAlign = "left";
}

function drawWorld() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#0f1630";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawLaneGuides();

  for (const item of state.items) {
    if (item.kind === "food") drawFood(item);
    else drawDynamite(item);
  }

  drawPlayer();
  drawHud();
  drawGameOver();
}

function loop(now) {
  const dt = Math.min(0.033, (now - state.lastTime) / 1000);
  state.lastTime = now;
  update(dt);
  drawWorld();
  requestAnimationFrame(loop);
}

resetGame();
requestAnimationFrame(loop);
