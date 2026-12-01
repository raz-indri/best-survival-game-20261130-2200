// world.js — island generation, day/night cycle and weather for EMBERFALL.
import { CONFIG } from "./config.js";

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const W = CONFIG.worldWidth;
  const H = CONFIG.worldHeight;
  const cx = W / 2;
  const cy = H / 2;
  const world = {
    seed,
    cx,
    cy,
    radiusX: 1150,
    radiusY: 800,
    // Lagoon: a calm pool on the east side of the atoll.
    lagoon: { x: cx + 620, y: cy - 60, rx: 300, ry: 210 },
    palms: [],
    rocks: [],
    bushes: [],
    fishSpots: [],
    birds: [],
    rain: [],
    storm: false,
    stormTimer: 0,
    lightning: 0,
    lightningTimer: 6 + rand() * 8,
    timeOfDay: 0.08, // 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight
    day: 1,
    elapsed: 0,
  };

  function onLand(x, y) {
    const dx = (x - cx) / world.radiusX;
    const dy = (y - cy) / world.radiusY;
    return dx * dx + dy * dy < 0.86;
  }
  function inLagoon(x, y) {
    const dx = (x - world.lagoon.x) / world.lagoon.rx;
    const dy = (y - world.lagoon.y) / world.lagoon.ry;
    return dx * dx + dy * dy < 1;
  }
  function scatter(count, minDist, place) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 40) {
      tries++;
      const x = 120 + rand() * (W - 240);
      const y = 120 + rand() * (H - 240);
      if (!onLand(x, y) || inLagoon(x, y)) continue;
      if (Math.hypot(x - cx, y - cy) < 160) continue; // keep the landing beach clear
      place(x, y, rand);
      placed++;
    }
  }

  scatter(46, 0, (x, y, r) => {
    world.palms.push({ x, y, hp: 3, sway: r() * Math.PI * 2, size: 0.85 + r() * 0.4 });
  });
  scatter(26, 0, (x, y, r) => {
    world.rocks.push({ x, y, hp: 3, size: 0.8 + r() * 0.5 });
  });
  scatter(22, 0, (x, y, r) => {
    world.bushes.push({ x, y, berries: 3, regrow: 0 });
  });
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    world.fishSpots.push({
      x: world.lagoon.x + Math.cos(a) * world.lagoon.rx * 0.55,
      y: world.lagoon.y + Math.sin(a) * world.lagoon.ry * 0.55,
      fish: 2,
    });
  }
  for (let i = 0; i < 6; i++) {
    world.birds.push({
      x: rand() * W,
      y: rand() * H * 0.6,
      vx: 20 + rand() * 30,
      phase: rand() * Math.PI * 2,
    });
  }
  return world;
}

// 0..1 brightness of the sky; also tells render how dark the night overlay is.
export function daylight(world) {
  const t = world.timeOfDay;
  // Day from 0.0 to 0.5, night from 0.5 to 1.0 (wraps to dawn).
  if (t < 0.42) return 1;
  if (t < 0.55) return 1 - (t - 0.42) / 0.13;
  if (t < 0.9) return 0;
  return (t - 0.9) / 0.1;
}

export function isNight(world) {
  return world.timeOfDay >= 0.5 && world.timeOfDay < 0.95;
}

export function timeLabel(world) {
  const mins = Math.floor(world.timeOfDay * 24 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return hh + ":" + mm;
}

export function phaseLabel(world) {
  const t = world.timeOfDay;
  if (t < 0.12) return "Dawn";
  if (t < 0.42) return "Day";
  if (t < 0.55) return "Dusk";
  if (t < 0.75) return "Night";
  if (t < 0.92) return "Deep Night";
  return "Dawn";
}

export function updateWorld(world, dt, state) {
  world.elapsed += dt;
  const prev = world.timeOfDay;
  // Screenshot scenes freeze the clock so the light never drifts mid-shot.
  if (!state.freezeClock) {
    world.timeOfDay += dt / CONFIG.dayLengthSec;
    if (world.timeOfDay >= 1) {
      world.timeOfDay -= 1;
      world.day += 1;
    // A new day: maybe a storm rolls in, bushes regrow.
    world.storm = Math.random() < CONFIG.stormChancePerDay;
    world.stormTimer = world.storm ? 25 + Math.random() * 20 : 0;
    for (const b of world.bushes) b.berries = Math.min(3, b.berries + 1);
    for (const f of world.fishSpots) f.fish = Math.min(2, f.fish + 1);
    if (state.onDawn) state.onDawn(world.day);
    }
  }
  // Storms can also start mid-day.
  if (!world.storm && world.timeOfDay > 0.1 && world.timeOfDay < 0.45 && Math.random() < dt * 0.004) {
    world.storm = true;
    world.stormTimer = 18 + Math.random() * 15;
  }
  if (world.storm) {
    world.stormTimer -= dt;
    world.lightningTimer -= dt;
    if (world.lightningTimer <= 0) {
      world.lightning = 0.22;
      world.lightningTimer = 5 + Math.random() * 9;
      if (state.onLightning) state.onLightning();
    }
    if (world.stormTimer <= 0) world.storm = false;
    // Rain drops recycle across the view.
    if (world.rain.length < 130) {
      for (let i = 0; i < 6; i++) {
        world.rain.push({ x: Math.random() * 1400, y: -20, v: 520 + Math.random() * 260 });
      }
    }
  } else if (world.rain.length > 0) {
    world.rain.length = Math.max(0, world.rain.length - 4);
  }
  for (const r of world.rain) {
    r.y += r.v * dt;
    r.x -= r.v * 0.22 * dt;
    if (r.y > 760) {
      r.y = -20;
      r.x = Math.random() * 1400;
    }
  }
  if (world.lightning > 0) world.lightning = Math.max(0, world.lightning - dt * 1.4);
  // Birds drift by day only.
  if (!isNight(world)) {
    for (const b of world.birds) {
      b.x += b.vx * dt;
      b.phase += dt * 3;
      if (b.x > CONFIG.worldWidth + 40) b.x = -40;
    }
  }
  return prev;
}
