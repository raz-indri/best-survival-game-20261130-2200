// player.js — movement, hunger/health and interaction for the cartographer.
import { CONFIG } from "./config.js";

export function createPlayer(world) {
  return {
    x: world.cx - 40,
    y: world.cy + 120,
    vx: 0,
    vy: 0,
    facing: 1, // 1 right, -1 left
    hp: 100,
    hunger: 100,
    moving: false,
    swing: 0, // attack/gather swing animation timer
    swingKind: "",
    hurtFlash: 0,
    hasSpear: false,
    selectedSlot: 0,
    sheltered: false,
  };
}

export function updatePlayer(player, input, world, dt, state) {
  let mx = 0;
  let my = 0;
  if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) my -= 1;
  if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) my += 1;
  if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) mx -= 1;
  if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) mx += 1;
  const len = Math.hypot(mx, my) || 1;
  const speed = CONFIG.playerSpeed * (player.sheltered ? 0 : 1);
  player.vx = (mx / len) * speed;
  player.vy = (my / len) * speed;
  player.moving = mx !== 0 || my !== 0;
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;

  let nx = player.x + player.vx * dt;
  let ny = player.y + player.vy * dt;
  // Stay on the atoll: soft island edge + out of the deep lagoon centre.
  const dx = (nx - world.cx) / world.radiusX;
  const dy = (ny - world.cy) / world.radiusY;
  if (dx * dx + dy * dy < 0.97) player.x = nx;
  const dx2 = (ny - world.cy) / world.radiusY;
  if (dx * dx + dx2 * dx2 < 0.97) player.y = ny;
  // Wading the lagoon slows you down but is allowed at its edge.
  const ldx = (player.x - world.lagoon.x) / world.lagoon.rx;
  const ldy = (player.y - world.lagoon.y) / world.lagoon.ry;
  const inLagoon = ldx * ldx + ldy * ldy < 0.55;
  if (inLagoon) {
    player.x -= player.vx * dt * 0.6;
    player.y -= player.vy * dt * 0.6;
  }

  // Hunger drains; faster at night, slower inside a shelter.
  const night = world.timeOfDay >= 0.5 && world.timeOfDay < 0.95;
  let drain = night ? CONFIG.hungerPerSecNight : CONFIG.hungerPerSec;
  if (player.sheltered) drain *= 0.55;
  if (world.storm) drain *= 1.25;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - 2.5 * dt);
  }
  // Warmth heals: standing by a lit campfire slowly restores health.
  if (state.nearFire) {
    player.hp = Math.min(CONFIG.maxHp, player.hp + CONFIG.hpRegenNearFire * dt);
  }
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
}

export function damagePlayer(player, amount, state) {
  if (player.hp <= 0) return;
  player.hp = Math.max(0, player.hp - amount);
  player.hurtFlash = 0.35;
  if (state.onHurt) state.onHurt(amount);
  if (player.hp <= 0 && state.onDeath) state.onDeath();
}

export function eatFood(player, inv, kind, state) {
  if (kind === "berry" && inv.berry > 0) {
    inv.berry -= 1;
    player.hunger = Math.min(100, player.hunger + 14);
    player.hp = Math.min(100, player.hp + 2);
    if (state.addFloat) state.addFloat(player.x, player.y - 30, "+14 food", "#7ddc7d");
    if (state.onEat) state.onEat("berry");
    return true;
  }
  if (kind === "cooked" && inv.cooked > 0) {
    inv.cooked -= 1;
    player.hunger = Math.min(100, player.hunger + 38);
    player.hp = Math.min(100, player.hp + 10);
    if (state.addFloat) state.addFloat(player.x, player.y - 30, "+38 food", "#ffb347");
    if (state.onEat) state.onEat("cooked fish");
    return true;
  }
  if (kind === "fish" && inv.fish > 0) {
    inv.fish -= 1;
    player.hunger = Math.min(100, player.hunger + 8);
    if (state.addFloat) state.addFloat(player.x, player.y - 30, "+8 food (raw)", "#7ddc7d");
    return true;
  }
  return false;
}
