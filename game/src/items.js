// items.js — inventory, gathering, cooking and building.
import { CONFIG, RECIPES } from "./config.js";

export function createInventory() {
  return { wood: 0, stone: 0, berry: 0, fish: 0, cooked: 0, spear: 0 };
}

export function nearestGatherable(player, world) {
  const cands = [];
  for (const p of world.palms) {
    if (p.hp > 0) cands.push({ kind: "palm", obj: p, d: Math.hypot(player.x - p.x, player.y - p.y) });
  }
  for (const r of world.rocks) {
    if (r.hp > 0) cands.push({ kind: "rock", obj: r, d: Math.hypot(player.x - r.x, player.y - r.y) });
  }
  for (const b of world.bushes) {
    if (b.berries > 0) cands.push({ kind: "bush", obj: b, d: Math.hypot(player.x - b.x, player.y - b.y) });
  }
  for (const f of world.fishSpots) {
    if (f.fish > 0) cands.push({ kind: "fish", obj: f, d: Math.hypot(player.x - f.x, player.y - f.y) });
  }
  cands.sort((a, b) => a.d - b.d);
  const best = cands[0];
  return best && best.d < CONFIG.gatherRange + 40 ? best : null;
}

// One gather action: chop, mine, pick or fish. Returns a message or null.
export function gather(player, inv, world, state) {
  const target = nearestGatherable(player, world);
  if (!target) return null;
  player.swing = 0.4;
  player.swingKind = target.kind;
  if (target.kind === "palm") {
    target.obj.hp -= 1;
    inv.wood += 1;
    state.addFloat(target.obj.x, target.obj.y - 40, "+1 Wood", "#d8a35a");
    if (target.obj.hp <= 0) {
      inv.wood += 2;
      state.addFloat(target.obj.x, target.obj.y - 60, "Palm felled! +2 Wood", "#ffd76a");
      if (state.onFell) state.onFell();
    }
    if (state.onChop) state.onChop();
    return "Chopped palm wood.";
  }
  if (target.kind === "rock") {
    target.obj.hp -= 1;
    inv.stone += 1;
    state.addFloat(target.obj.x, target.obj.y - 30, "+1 Stone", "#cfcfd6");
    if (target.obj.hp <= 0) {
      inv.stone += 2;
      state.addFloat(target.obj.x, target.obj.y - 50, "Rock broken! +2 Stone", "#ffd76a");
    }
    if (state.onChop) state.onChop();
    return "Cracked stone loose.";
  }
  if (target.kind === "bush") {
    target.obj.berries -= 1;
    inv.berry += 2;
    state.addFloat(target.obj.x, target.obj.y - 30, "+2 Berries", "#ff6b5e");
    if (state.onPickup) state.onPickup();
    return "Picked ripe ash-berries.";
  }
  if (target.kind === "fish") {
    target.obj.fish -= 1;
    inv.fish += 1;
    state.addFloat(target.obj.x, target.obj.y - 30, "+1 Fish", "#6ec6e8");
    if (state.onPickup) state.onPickup();
    return "Caught a lagoon fish!";
  }
  return null;
}

export function canAfford(inv, recipe) {
  return Object.entries(recipe.cost).every(([k, v]) => (inv[k] || 0) >= v);
}

export function craft(player, inv, buildings, recipeId, state) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe) return "Unknown recipe.";
  if (!canAfford(inv, recipe)) return "Not enough materials for " + recipe.name + ".";
  for (const [k, v] of Object.entries(recipe.cost)) inv[k] -= v;
  if (recipe.id === "spear") {
    inv.spear += 1;
    player.hasSpear = true;
    if (state.onCraft) state.onCraft("Palm Spear crafted — click or Space to thrust!");
    return "Palm Spear crafted.";
  }
  const ang = Math.random() * Math.PI * 2;
  const dist = recipe.id === "campfire" ? 70 : 95;
  const bx = player.x + Math.cos(ang) * dist;
  const by = player.y + Math.sin(ang) * dist;
  const building = { type: recipe.id, x: bx, y: by, lit: recipe.id === "campfire", hp: 100 };
  buildings.push(building);
  if (state.onCraft) state.onCraft(recipe.name + " built!");
  if (state.addFloat) state.addFloat(bx, by - 40, recipe.name + " built!", "#ffd76a");
  return recipe.name + " built.";
}

// Cook raw fish at a lit campfire: instant, one at a time.
export function cookAtFire(player, inv, buildings, state) {
  const near = buildings.some(
    (b) => b.type === "campfire" && b.lit && Math.hypot(player.x - b.x, player.y - b.y) < 120,
  );
  if (!near) return "Need a lit campfire nearby to cook.";
  if (inv.fish <= 0) return "No raw fish to cook.";
  inv.fish -= 1;
  inv.cooked += 1;
  if (state.addFloat) state.addFloat(player.x, player.y - 30, "+1 Cooked Fish", "#ffb347");
  if (state.onPickup) state.onPickup();
  return "Cooked a fish over the fire. Smells like survival.";
}

export function nearestFireDistance(player, buildings) {
  let best = Infinity;
  for (const b of buildings) {
    if (b.type === "campfire" && b.lit) best = Math.min(best, Math.hypot(player.x - b.x, player.y - b.y));
  }
  return best;
}

export function isSheltered(player, buildings) {
  return buildings.some(
    (b) => b.type === "shelter" && Math.hypot(player.x - b.x, player.y - b.y) < 110,
  );
}
