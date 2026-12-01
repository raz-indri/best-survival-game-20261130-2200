// render.js — draws the atoll, the cartographer, firelight and storms.
import { CONFIG } from "./config.js";
import { daylight, isNight } from "./world.js";

export function createCamera() {
  return { x: 0, y: 0 };
}

function clampCamera(cam, player, w, h) {
  cam.x = Math.max(0, Math.min(CONFIG.worldWidth - w, player.x - w / 2));
  cam.y = Math.max(0, Math.min(CONFIG.worldHeight - h, player.y - h / 2));
}

export function drawWorld(ctx, state) {
  const { world, player, wolves, buildings, camera, floats } = state;
  const w = CONFIG.viewWidth;
  const h = CONFIG.viewHeight;
  clampCamera(camera, player, w, h);
  const light = daylight(world);
  const night = isNight(world);

  // Sky-tinted ground: sand ring, grassy heart, dark sea beyond the shore.
  ctx.fillStyle = night ? "#0d2438" : "#2e6f8e";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  // Beach sand.
  ctx.fillStyle = night ? "#6b5a3e" : "#e0c078";
  ctx.beginPath();
  ctx.ellipse(world.cx, world.cy, world.radiusX, world.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grassy interior.
  ctx.fillStyle = night ? "#2c4a26" : "#69a84f";
  ctx.beginPath();
  ctx.ellipse(world.cx, world.cy, world.radiusX * 0.82, world.radiusY * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lagoon.
  const lag = world.lagoon;
  const wave = Math.sin(world.elapsed * 1.4) * 4;
  ctx.fillStyle = night ? "#123a4d" : "#3fa7c4";
  ctx.beginPath();
  ctx.ellipse(lag.x, lag.y, lag.rx + wave, lag.ry + wave * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(lag.x, lag.y, lag.rx * 0.8, lag.ry * 0.75, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Fish ripples.
  for (const f of world.fishSpots) {
    if (f.fish <= 0) continue;
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 10 + Math.sin(world.elapsed * 3 + f.x) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#1c5f7a";
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, 8, 4, Math.sin(world.elapsed * 2 + f.x), 0, Math.PI * 2);
    ctx.fill();
  }
  // Bushes with berries.
  for (const b of world.bushes) {
    ctx.fillStyle = night ? "#1e3d1e" : "#2f7a2f";
    ctx.beginPath();
    ctx.arc(b.x, b.y, 18, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = "#e5484d";
      for (let i = 0; i < b.berries; i++) {
        ctx.beginPath();
        ctx.arc(b.x - 8 + i * 8, b.y - 4 + (i % 2) * 8, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Rocks.
  for (const r of world.rocks) {
    if (r.hp <= 0) continue;
    ctx.fillStyle = night ? "#4a4a52" : "#9a9aa2";
    ctx.beginPath();
    ctx.arc(r.x, r.y, 20 * r.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.beginPath();
    ctx.arc(r.x - 6 * r.size, r.y - 6 * r.size, 8 * r.size, 0, Math.PI * 2);
    ctx.fill();
    if (r.hp < 3) {
      ctx.strokeStyle = "#333";
      ctx.beginPath();
      ctx.moveTo(r.x - 10, r.y - 8);
      ctx.lineTo(r.x + 4, r.y + 8);
      ctx.stroke();
    }
  }
  // Palms (drawn sorted with everything else below by y in the main pass).
  drawBuildings(ctx, state);
  drawWolves(ctx, state);
  drawPlayer(ctx, state);
  drawPalms(ctx, state);
  drawBirds(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();

  // Dusk tint, then night darkness with holes of warm light.
  const dusk = light < 1 && !night ? (1 - light) * 0.45 : 0;
  if (dusk > 0) {
    ctx.fillStyle = `rgba(255,110,40,${dusk})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (night || light < 0.6) {
    const darkness = night ? 0.72 : (1 - light) * 0.55;
    // Paint darkness on an offscreen layer, punch light-holes in THAT layer,
    // then composite it — punching holes on the main canvas would erase the world.
    const dark = document.createElement("canvas");
    dark.width = w;
    dark.height = h;
    const dctx = dark.getContext("2d");
    dctx.fillStyle = `rgba(6,10,28,${darkness})`;
    dctx.fillRect(0, 0, w, h);
    dctx.globalCompositeOperation = "destination-out";
    const holes = [];
    for (const b of buildings) {
      if (b.type === "campfire" && b.lit) {
        holes.push({ x: b.x - camera.x, y: b.y - camera.y, r: CONFIG.fireLightRadius + Math.sin(world.elapsed * 7) * 14 });
      }
    }
    holes.push({ x: player.x - camera.x, y: player.y - camera.y, r: CONFIG.torchLightRadius });
    for (const hole of holes) {
      const g = dctx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      dctx.fill();
    }
    ctx.drawImage(dark, 0, 0);
    // Warm glow re-added over the fire holes.
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of buildings) {
      if (b.type !== "campfire" || !b.lit) continue;
      const fx = b.x - camera.x;
      const fy = b.y - camera.y;
      const flick = 0.5 + Math.sin(world.elapsed * 9 + b.x) * 0.12;
      const g = ctx.createRadialGradient(fx, fy, 6, fx, fy, 150);
      g.addColorStop(0, `rgba(255,170,60,${0.4 * flick})`);
      g.addColorStop(1, "rgba(255,120,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, 150, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Lightning flash.
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(220,230,255,${world.lightning})`;
    ctx.fillRect(0, 0, w, h);
  }
  // Rain streaks over the whole view.
  if (world.storm) {
    ctx.strokeStyle = "rgba(180,200,230,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const r of world.rain) {
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 8, r.y + 18);
    }
    ctx.stroke();
  }
  // Hurt vignette.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${player.hurtFlash * 0.5})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawPalms(ctx, state) {
  const { world, camera } = state;
  for (const p of world.palms) {
    if (p.hp <= 0) {
      // Fallen trunk.
      ctx.strokeStyle = "#7a4a22";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + 34, p.y + 10);
      ctx.stroke();
      continue;
    }
    const sway = Math.sin(world.elapsed * 1.2 + p.sway) * 4;
    ctx.strokeStyle = "#7a4a22";
    ctx.lineWidth = 7 * p.size;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + sway, p.y - 52 * p.size);
    ctx.stroke();
    ctx.fillStyle = "#2f8f3a";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + p.sway;
      ctx.beginPath();
      ctx.ellipse(p.x + sway + Math.cos(a) * 20, p.y - 52 * p.size + Math.sin(a) * 10, 22, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath();
    ctx.arc(p.x + sway, p.y - 52 * p.size, 6, 0, Math.PI * 2);
    ctx.fill();
    if (p.hp < 3) {
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("x" + p.hp, p.x + 12, p.y - 30);
    }
  }
}

function drawBuildings(ctx, state) {
  const { buildings, world } = state;
  for (const b of buildings) {
    if (b.type === "campfire") {
      ctx.fillStyle = "#5a5a60";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a5a2b";
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(b.x - Math.cos(a) * 16, b.y - Math.sin(a) * 8);
        ctx.lineTo(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 8);
        ctx.stroke();
      }
      const fl = 1 + Math.sin(world.elapsed * 9 + b.x) * 0.18;
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 34 * fl);
      ctx.quadraticCurveTo(b.x + 14, b.y - 8, b.x, b.y + 4);
      ctx.quadraticCurveTo(b.x - 14, b.y - 8, b.x, b.y - 34 * fl);
      ctx.fill();
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - 20 * fl);
      ctx.quadraticCurveTo(b.x + 8, b.y - 4, b.x, b.y + 4);
      ctx.quadraticCurveTo(b.x - 8, b.y - 4, b.x, b.y - 20 * fl);
      ctx.fill();
    } else if (b.type === "palisade") {
      ctx.fillStyle = "#8a5a2b";
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(b.x + i * 14 - 6, b.y + 12);
        ctx.lineTo(b.x + i * 14, b.y - 26);
        ctx.lineTo(b.x + i * 14 + 6, b.y + 12);
        ctx.closePath();
        ctx.fill();
      }
    } else if (b.type === "shelter") {
      ctx.fillStyle = "#a8763e";
      ctx.beginPath();
      ctx.moveTo(b.x - 46, b.y + 16);
      ctx.lineTo(b.x, b.y - 40);
      ctx.lineTo(b.x + 46, b.y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#7a4a22";
      ctx.fillRect(b.x - 46, b.y + 12, 92, 6);
      ctx.fillStyle = "#3a2a18";
      ctx.fillRect(b.x - 14, b.y - 4, 28, 20);
    }
  }
}

function drawWolves(ctx, state) {
  const { wolves, world } = state;
  for (const w of wolves) {
    const bob = Math.sin(w.phase) * 2;
    ctx.fillStyle = "#6f6f78";
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + bob, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w.x - 20, w.y - 10 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(w.x - 28, w.y - 16 + bob);
    ctx.lineTo(w.x - 24, w.y - 28 + bob);
    ctx.lineTo(w.x - 18, w.y - 16 + bob);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.strokeStyle = "#6f6f78";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w.x + 22, w.y - 4 + bob);
    ctx.lineTo(w.x + 34, w.y - 14 + bob);
    ctx.stroke();
    // Ember eyes.
    ctx.fillStyle = w.state === "chase" ? "#ff5a1a" : "#ffb347";
    ctx.beginPath();
    ctx.arc(w.x - 23, w.y - 12 + bob, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (w.state === "flee") {
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText("!", w.x - 4, w.y - 26);
    }
    if (w.hp < 60) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
      ctx.fillStyle = "#e5484d";
      ctx.fillRect(w.x - 18, w.y - 34, 36 * (w.hp / 60), 5);
    }
  }
}

function drawPlayer(ctx, state) {
  const { player, world } = state;
  const bob = player.moving ? Math.sin(world.elapsed * 10) * 3 : Math.sin(world.elapsed * 2) * 1;
  const x = player.x;
  const y = player.y + bob * 0.4;
  // Shadow.
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x, player.y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = "#3a2f28";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 2);
  ctx.lineTo(x - 7, y + 16);
  ctx.moveTo(x + 5, y + 2);
  ctx.lineTo(x + 7, y + 16);
  ctx.stroke();
  // Body: khaki shirt, backpack.
  ctx.fillStyle = "#c9a86a";
  ctx.beginPath();
  ctx.arc(x, y - 6, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7a4a22";
  ctx.fillRect(x - (player.facing > 0 ? 16 : 4), y - 14, 10, 16);
  // Head + wide-brim hat.
  ctx.fillStyle = "#e8b98a";
  ctx.beginPath();
  ctx.arc(x, y - 24, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#8a6a2f";
  ctx.beginPath();
  ctx.ellipse(x, y - 30, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 8, y - 40, 16, 10);
  // Torch in hand.
  ctx.strokeStyle = "#6b4423";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + player.facing * 12, y - 8);
  ctx.lineTo(x + player.facing * 20, y - 22);
  ctx.stroke();
  ctx.fillStyle = "#ffb347";
  ctx.beginPath();
  ctx.arc(x + player.facing * 20, y - 26, 5 + Math.sin(world.elapsed * 9) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  // Spear thrust swing.
  if (player.swing > 0 && player.hasSpear) {
    const a = (0.4 - player.swing) / 0.4;
    ctx.strokeStyle = "#d8c58a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + player.facing * 10, y - 10);
    ctx.lineTo(x + player.facing * (10 + a * 46), y - 16);
    ctx.stroke();
  }
  // Gather swing (axe arc).
  if (player.swing > 0 && !player.hasSpear) {
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 10, 26, -0.6 + (0.4 - player.swing) * 3, 0.4 + (0.4 - player.swing) * 3);
    ctx.stroke();
  }
}

function drawBirds(ctx, state) {
  const { world } = state;
  ctx.strokeStyle = "rgba(30,30,30,0.8)";
  ctx.lineWidth = 2;
  for (const b of world.birds) {
    const flap = Math.sin(b.phase) * 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y);
    ctx.quadraticCurveTo(b.x, b.y - 6 - flap, b.x + 8, b.y);
    ctx.stroke();
  }
}

function drawFloats(ctx, state) {
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, f.life / 1.2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
}
