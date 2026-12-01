// creatures.js — ember wolves (night threat), lagoon fish and gulls.
import { CONFIG } from "./config.js";

export function createWolf(x, y) {
  return {
    x,
    y,
    hp: 60,
    state: "stalk", // stalk | chase | flee | dead
    biteTimer: 0,
    howlTimer: 2 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    speed: CONFIG.wolfNightSpeed,
  };
}

function distToFire(wolf, buildings) {
  let best = Infinity;
  for (const b of buildings) {
    if (b.type === "campfire" && b.lit) {
      best = Math.min(best, Math.hypot(wolf.x - b.x, wolf.y - b.y));
    }
  }
  return best;
}

function blockedByPalisade(wolf, nx, ny, buildings) {
  for (const b of buildings) {
    if (b.type === "palisade" && Math.hypot(nx - b.x, ny - b.y) < 34) return true;
  }
  return false;
}

export function updateWolves(wolves, player, buildings, world, dt, state) {
  const night = world.timeOfDay >= 0.5 && world.timeOfDay < 0.95;
  for (const w of wolves) {
    if (w.state === "dead") continue;
    w.phase += dt * 6;
    w.biteTimer = Math.max(0, w.biteTimer - dt);
    w.howlTimer -= dt;
    if (w.howlTimer <= 0) {
      w.howlTimer = 6 + Math.random() * 8;
      if (state.onHowl) state.onHowl();
    }
    const dPlayer = Math.hypot(player.x - w.x, player.y - w.y);
    const dFire = distToFire(w, buildings);
    // Firelight repels: a wolf close to a lit campfire turns and flees.
    if (dFire < CONFIG.fireLightRadius * 0.75) {
      w.state = "flee";
    } else if (night && dPlayer < 520) {
      w.state = "chase";
    } else if (!night) {
      w.state = "flee";
    } else {
      w.state = "stalk";
    }

    let mx = 0;
    let my = 0;
    if (w.state === "chase") {
      mx = (player.x - w.x) / (dPlayer || 1);
      my = (player.y - w.y) / (dPlayer || 1);
    } else if (w.state === "flee") {
      // Run away from the player (or from the fire, whichever is nearer).
      const fx = dFire < 400 && buildings.length ? w.x - nearestFire(w, buildings).x : w.x - player.x;
      const fy = dFire < 400 && buildings.length ? w.y - nearestFire(w, buildings).y : w.y - player.y;
      const fl = Math.hypot(fx, fy) || 1;
      mx = fx / fl;
      my = fy / fl;
    } else {
      // Stalk: slow circle around the player at a distance.
      const ang = Math.atan2(w.y - player.y, w.x - player.x) + dt * 0.35;
      const tx = player.x + Math.cos(ang) * 300;
      const ty = player.y + Math.sin(ang) * 300;
      const dl = Math.hypot(tx - w.x, ty - w.y) || 1;
      mx = (tx - w.x) / dl;
      my = (ty - w.y) / dl;
    }
    const spd = w.state === "chase" ? w.speed : w.speed * 0.55;
    const nx = w.x + mx * spd * dt;
    const ny = w.y + my * spd * dt;
    if (!blockedByPalisade(w, nx, ny, buildings)) {
      w.x = nx;
      w.y = ny;
    }
    // Bite when close.
    if (dPlayer < 34 && w.biteTimer <= 0 && w.state === "chase") {
      w.biteTimer = CONFIG.wolfBiteCooldownSec;
      if (state.onWolfBite) state.onWolfBite(w);
    }
    // Wolves that fled far off despawn at dawn.
    if (!night && dPlayer > 700) w.state = "dead";
  }
  return wolves.filter((w) => w.state !== "dead");
}

function nearestFire(wolf, buildings) {
  let best = buildings.find((b) => b.type === "campfire") || { x: wolf.x, y: wolf.y };
  let bd = Infinity;
  for (const b of buildings) {
    if (b.type !== "campfire") continue;
    const d = Math.hypot(wolf.x - b.x, wolf.y - b.y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

export function hurtWolf(wolf, dmg, player, state) {
  wolf.hp -= dmg;
  if (wolf.hp <= 0) {
    wolf.state = "dead";
    if (state.addFloat) state.addFloat(wolf.x, wolf.y - 24, "Wolf driven off!", "#ffd76a");
    if (state.onWolfDriven) state.onWolfDriven();
  } else {
    // A wounded wolf backs off from the spear.
    wolf.state = "flee";
    if (state.addFloat) state.addFloat(wolf.x, wolf.y - 24, "-" + dmg, "#ff8a7a");
  }
}

// Spawn the night's pack at the island edge, outside the firelight.
export function spawnNightPack(world, player, day) {
  const count = Math.min(2 + Math.floor(day / 2), 5);
  const pack = [];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.random();
    const r = 560 + Math.random() * 160;
    pack.push(
      createWolf(
        Math.max(60, Math.min(CONFIG.worldWidth - 60, player.x + Math.cos(ang) * r)),
        Math.max(60, Math.min(CONFIG.worldHeight - 60, player.y + Math.sin(ang) * r)),
      ),
    );
  }
  return pack;
}
