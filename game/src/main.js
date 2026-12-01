// main.js — EMBERFALL game loop, state, scoring and screenshot scenes.
import { CONFIG, RECIPES } from "./config.js";
import { createWorld, updateWorld, isNight } from "./world.js";
import { createPlayer, updatePlayer, damagePlayer, eatFood } from "./player.js";
import { updateWolves, spawnNightPack, hurtWolf } from "./creatures.js";
import { createInventory, gather, craft, cookAtFire, nearestFireDistance, isSheltered, nearestGatherable } from "./items.js";
import { drawWorld, createCamera } from "./render.js";
import { createAudio, startAudio, updateAmbient, sfx } from "./audio.js";
import { createInput, consumePress, endFrame } from "./input.js";
import { buildHud, updateHud, showMessage, renderCraftMenu, showEndScreen, hideEndScreen } from "./ui.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = CONFIG.viewWidth;
canvas.height = CONFIG.viewHeight;

const world = createWorld(20261130);
const player = createPlayer(world);
const inv = createInventory();
const input = createInput(canvas);
const audio = createAudio();
const ui = buildHud();

const state = {
  world,
  player,
  inv,
  input,
  audio,
  ui,
  camera: createCamera(),
  buildings: [],
  wolves: [],
  floats: [],
  score: 0,
  wolvesDriven: 0,
  firesBuilt: 0,
  nightsSurvived: 0,
  craftOpen: false,
  over: false,
  won: false,
  nearFire: false,
  nightSpawned: false,
  freezeClock: false, // screenshot scenes freeze the day clock
  lastDay: 1,
  addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color || "#fff", life: 1.2 });
  },
  onHurt(amount) {
    sfx.hurt(audio);
    showMessage(ui, "Bitten! -" + amount + " HP — get to the fire!", 1800);
  },
  onDeath() {
    state.over = true;
    state.won = false;
    sfx.lose(audio);
    showEndScreen(ui, false, state);
  },
  onDawn(day) {
    if (day > 1) {
      state.nightsSurvived = day - 1;
      state.score += 100;
      showMessage(ui, "☀️ Dawn of day " + day + " — you survived the night! +100", 3200);
      if (day > CONFIG.totalNights) {
        state.over = true;
        state.won = true;
        sfx.win(audio);
        showEndScreen(ui, true, state);
      }
    }
  },
  onLightning() {
    sfx.thunder(audio);
  },
  onHowl() {
    sfx.howl(audio);
    showMessage(ui, "🐺 A howl rolls across the atoll…", 2000);
  },
  onWolfBite(wolf) {
    damagePlayer(player, CONFIG.wolfBiteDamage, state);
  },
  onWolfDriven() {
    state.wolvesDriven += 1;
    state.score += 25;
  },
  onChop() {
    sfx.chop(audio);
    state.score += 2;
  },
  onPickup() {
    sfx.pickup(audio);
    state.score += 2;
  },
  onFell() {
    state.score += 10;
  },
  onEat(kind) {
    sfx.eat(audio);
    showMessage(ui, "Ate " + kind + ". Hunger restored.", 1600);
  },
  onCraft(msg) {
    sfx.craft(audio);
    showMessage(ui, msg, 2200);
    state.score += 15;
  },
  onRecipe(id) {
    handleRecipe(id);
  },
};

function handleRecipe(id) {
  if (id === "cook") {
    showMessage(ui, cookAtFire(player, inv, state.buildings, state), 2200);
    return;
  }
  if (id === "eat-berry") {
    if (!eatFood(player, inv, "berry", state)) showMessage(ui, "No berries to eat.", 1600);
    return;
  }
  if (id === "eat-cooked") {
    if (!eatFood(player, inv, "cooked", state)) showMessage(ui, "No cooked fish to eat.", 1600);
    return;
  }
  const before = state.buildings.length;
  const msg = craft(player, inv, state.buildings, id, state);
  if (state.buildings.length > before && id === "campfire") state.firesBuilt += 1;
  showMessage(ui, msg, 2200);
  renderCraftMenu(ui, state);
}

// Attack with the spear (or a bare-handed shove) toward the mouse / facing.
function attack() {
  if (state.over) return;
  player.swing = 0.4;
  player.swingKind = "attack";
  const range = CONFIG.attackRange + 30;
  let hit = false;
  for (const w of state.wolves) {
    if (w.state === "dead") continue;
    if (Math.hypot(w.x - player.x, w.y - player.y) < range) {
      hurtWolf(w, player.hasSpear ? CONFIG.spearDamage : 12, player, state);
      hit = true;
    }
  }
  if (hit) sfx.chop(audio);
  else {
    const msg = gather(player, inv, world, state);
    if (msg) showMessage(ui, msg, 1400);
  }
}

// Deterministic scenes for the four screenshots (URL ?shot=cover|day|storm|craft).
function applyShot(shot) {
  const place = (x, y) => {
    player.x = x;
    player.y = y;
  };
  if (shot === "cover") {
    world.timeOfDay = 0.47; // dusk: orange light, wolves at the fire's edge
    world.day = 2;
    inv.wood = 12;
    inv.stone = 8;
    inv.berry = 6;
    inv.fish = 3;
    inv.cooked = 1;
    inv.spear = 1;
    player.hasSpear = true;
    player.hp = 78;
    player.hunger = 64;
    place(world.cx - 30, world.cy + 110);
    state.buildings.push({ type: "campfire", x: player.x + 70, y: player.y - 10, lit: true, hp: 100 });
    state.buildings.push({ type: "palisade", x: player.x - 90, y: player.y + 40, lit: false, hp: 100 });
    state.wolves.push(
      { x: player.x + 230, y: player.y - 60, hp: 60, state: "stalk", biteTimer: 0, howlTimer: 5, phase: 0, speed: 160 },
      { x: player.x + 250, y: player.y + 80, hp: 60, state: "stalk", biteTimer: 0, howlTimer: 5, phase: 1, speed: 160 },
    );
    state.score = 145;
    state.wolvesDriven = 1;
  } else if (shot === "day") {
    world.timeOfDay = 0.25; // bright noon
    world.day = 1;
    inv.wood = 7;
    inv.stone = 4;
    inv.berry = 5;
    inv.fish = 1;
    player.hp = 96;
    player.hunger = 82;
    const palm = world.palms
      .filter((p) => p.hp > 0)
      .sort(
        (a, b) =>
          Math.hypot(a.x - world.lagoon.x, a.y - world.lagoon.y) -
          Math.hypot(b.x - world.lagoon.x, b.y - world.lagoon.y),
      )[0]; // palm nearest the lagoon, so water + palms both show
    if (palm) place(palm.x - 60, palm.y + 10);
    state.score = 48;
  } else if (shot === "storm") {
    world.timeOfDay = 0.72; // deep night
    world.day = 3;
    world.storm = true;
    world.stormTimer = 30;
    inv.wood = 3;
    inv.stone = 1;
    inv.berry = 1;
    inv.fish = 0;
    player.hp = 32;
    player.hunger = 28;
    place(world.cx - 30, world.cy + 110);
    state.buildings.push({ type: "campfire", x: player.x + 60, y: player.y - 20, lit: true, hp: 100 });
    state.wolves.push(
      { x: player.x + 150, y: player.y - 40, hp: 60, state: "chase", biteTimer: 0, howlTimer: 5, phase: 0, speed: 175 },
      { x: player.x + 190, y: player.y + 70, hp: 45, state: "chase", biteTimer: 0, howlTimer: 5, phase: 2, speed: 175 },
    );
    state.score = 210;
    state.wolvesDriven = 3;
    state.nightsSurvived = 2;
  } else if (shot === "craft") {
    world.timeOfDay = 0.3;
    world.day = 2;
    inv.wood = 14;
    inv.stone = 9;
    inv.berry = 4;
    inv.fish = 2;
    inv.cooked = 2;
    player.hp = 88;
    player.hunger = 74;
    place(world.cx - 30, world.cy + 110);
    state.buildings.push({ type: "shelter", x: player.x - 130, y: player.y - 60, lit: false, hp: 100 });
    state.buildings.push({ type: "campfire", x: player.x + 80, y: player.y + 30, lit: true, hp: 100 });
    state.craftOpen = true;
    state.score = 120;
    state.nightsSurvived = 1;
  }
  updateHud(ui, state);
  renderCraftMenu(ui, state);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) {
  state.freezeClock = true;
  applyShot(shot);
}

// Expose a tiny debug handle for playtesting (not a network call).
window.__EMBERFALL__ = state;

let last = performance.now();
let fpsTimer = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fpsTimer += dt;

  if (!state.over) {
    // Edge-triggered keys.
    if (consumePress(input, "KeyC")) {
      state.craftOpen = !state.craftOpen;
      renderCraftMenu(ui, state);
      startAudio(audio);
    }
    if (consumePress(input, "KeyE")) {
      const msg = gather(player, inv, world, state);
      if (msg) showMessage(ui, msg, 1400);
      else showMessage(ui, "Nothing to gather here — find a palm, rock, bush or the lagoon.", 1600);
      startAudio(audio);
    }
    if (consumePress(input, "Space")) attack();
    if (consumePress(input, "KeyF")) {
      showMessage(ui, cookAtFire(player, inv, state.buildings, state), 2000);
    }
    for (let i = 0; i < 5; i++) {
      if (consumePress(input, "Digit" + (i + 1))) {
        player.selectedSlot = i;
        if (state.craftOpen) {
          const recipe = RECIPES[i];
          if (recipe) handleRecipe(recipe.id);
        }
      }
    }
    if (consumePress(input, "Digit6")) eatFood(player, inv, "berry", state);
    if (consumePress(input, "Digit7")) eatFood(player, inv, "cooked", state);
    if (input.mouse.clicked) {
      startAudio(audio);
      attack();
    }
    if (input.keys.has("KeyM")) {
      audio.muted = !audio.muted;
      input.keys.delete("KeyM");
    }

    updateWorld(world, dt, state);
    state.nearFire = nearestFireDistance(player, state.buildings) < CONFIG.fireLightRadius;
    player.sheltered = isSheltered(player, state.buildings);
    updatePlayer(player, input, world, dt, state);
    // Night pack spawns once per nightfall (not in frozen screenshot scenes).
    if (!shot && isNight(world) && !state.nightSpawned) {
      state.nightSpawned = true;
      const pack = spawnNightPack(world, player, world.day);
      state.wolves.push(...pack);
      showMessage(ui, "🌙 Night falls — ember wolves are coming. Stay near the fire!", 3200);
      sfx.howl(audio);
    }
    if (!isNight(world)) state.nightSpawned = false;
    if (!shot) state.wolves = updateWolves(state.wolves, player, state.buildings, world, dt, state);
    // Floating "+1" texts drift up and fade.
    for (const f of state.floats) {
      f.y -= 26 * dt;
      f.life -= dt;
    }
    state.floats = state.floats.filter((f) => f.life > 0);
    updateAmbient(audio, world, dt);
    // HUD refresh ~10x/sec is enough.
    if (fpsTimer > 0.1) {
      fpsTimer = 0;
      updateHud(ui, state);
      const target = nearestGatherable(player, world);
      if (target && !state.craftOpen) {
        const names = { palm: "palm (E to chop)", rock: "rock (E to mine)", bush: "berry bush (E to pick)", fish: "lagoon (E to fish)" };
        showMessage(ui, "Near " + names[target.kind] + " — press E", 900);
      }
    }
  } else if (consumePress(input, "KeyR")) {
    window.location.reload();
  }

  drawWorld(ctx, state);
  endFrame(input);
  requestAnimationFrame(frame);
}

updateHud(ui, state);
if (!shot) showMessage(ui, "Shipwrecked on the Ashen Atoll. Gather wood and stone before nightfall — press C to craft.", 4200);
requestAnimationFrame(frame);
