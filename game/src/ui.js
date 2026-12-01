// ui.js — HUD (health, hunger, hotbar, clock), messages and end screens.
import { ITEM_NAMES, ITEM_COLORS, RECIPES } from "./config.js";
import { timeLabel, phaseLabel } from "./world.js";

const HOTBAR_KEYS = ["wood", "stone", "berry", "fish", "spear"];

export function buildHud() {
  const hud = document.getElementById("hud");
  hud.innerHTML = `
    <div id="topbar">
      <div class="bars">
        <div class="bar-row"><span class="bar-label">❤ HP</span><div class="bar"><div id="hp-fill"></div></div><span id="hp-num"></span></div>
        <div class="bar-row"><span class="bar-label">🍖 Food</span><div class="bar"><div id="hunger-fill"></div></div><span id="hunger-num"></span></div>
      </div>
      <div id="clock"><div id="day-label"></div><div id="time-label"></div><div id="phase-label"></div></div>
      <div id="score-box"><div id="score-label"></div><div id="hint-label">WASD move · E gather · C craft · click attack</div></div>
    </div>
    <div id="hotbar"></div>
    <div id="message"></div>
    <div id="craft-menu" class="hidden"></div>
    <div id="overlay" class="hidden"></div>
  `;
  return {
    hpFill: document.getElementById("hp-fill"),
    hpNum: document.getElementById("hp-num"),
    hungerFill: document.getElementById("hunger-fill"),
    hungerNum: document.getElementById("hunger-num"),
    dayLabel: document.getElementById("day-label"),
    timeLabel: document.getElementById("time-label"),
    phaseLabel: document.getElementById("phase-label"),
    scoreLabel: document.getElementById("score-label"),
    hotbar: document.getElementById("hotbar"),
    message: document.getElementById("message"),
    craftMenu: document.getElementById("craft-menu"),
    overlay: document.getElementById("overlay"),
  };
}

export function updateHud(ui, state) {
  const { player, inv, world } = state;
  ui.hpFill.style.width = player.hp + "%";
  ui.hpFill.style.background = player.hp > 50 ? "#e5484d" : player.hp > 25 ? "#ff7a1a" : "#ff2a1a";
  ui.hpNum.textContent = Math.ceil(player.hp) + "/100";
  ui.hungerFill.style.width = player.hunger + "%";
  ui.hungerFill.style.background = player.hunger > 50 ? "#ffb347" : "#e5484d";
  ui.hungerNum.textContent = Math.ceil(player.hunger) + "/100";
  ui.dayLabel.textContent = "☀ Day " + world.day + " / 5";
  ui.timeLabel.textContent = "🕐 " + timeLabel(world);
  const sun = world.timeOfDay < 0.5 ? "☀️" : "🌙";
  ui.phaseLabel.textContent = sun + " " + phaseLabel(world) + (world.storm ? " ⛈ Storm" : "");
  ui.scoreLabel.textContent =
    "Score " + state.score + " · Wolves driven off " + state.wolvesDriven + " · Nights survived " + state.nightsSurvived;
  // Hotbar: 5 slots, selected slot highlighted.
  let html = "";
  HOTBAR_KEYS.forEach((key, i) => {
    const count = key === "spear" ? inv.spear : inv[key];
    const sel = player.selectedSlot === i ? " selected" : "";
    html += `<div class="slot${sel}"><span class="slot-key">${i + 1}</span><span class="slot-dot" style="background:${ITEM_COLORS[key]}"></span><span class="slot-name">${ITEM_NAMES[key]}</span><span class="slot-count">${count}</span></div>`;
  });
  ui.hotbar.innerHTML = html;
}

export function showMessage(ui, text, ms) {
  ui.message.textContent = text;
  ui.message.classList.add("show");
  clearTimeout(showMessage._t);
  showMessage._t = setTimeout(() => ui.message.classList.remove("show"), ms || 2600);
}

export function renderCraftMenu(ui, state) {
  const { inv } = state;
  if (!state.craftOpen) {
    ui.craftMenu.classList.add("hidden");
    return;
  }
  let html = "<h2>🔨 Crafting — press C to close</h2><p>Click a recipe or press its number key.</p>";
  for (const r of RECIPES) {
    const cost = Object.entries(r.cost)
      .map(([k, v]) => `${v} ${ITEM_NAMES[k]}`)
      .join(" + ");
    const afford = Object.entries(r.cost).every(([k, v]) => (inv[k] || 0) >= v);
    html += `<div class="recipe ${afford ? "afford" : "poor"}" data-recipe="${r.id}">
      <b>[${r.key}] ${r.name}</b> — ${cost}<br><span>${r.desc}</span></div>`;
  }
  html += `<div class="recipe" data-recipe="cook"><b>[5] Cook Fish</b> — 1 Fish at a lit campfire<br><span>Raw fish fills little; cooked fish fills a lot.</span></div>`;
  html += `<div class="recipe" data-recipe="eat-berry"><b>[6] Eat Berry</b> — +14 food<br><span>Quick snack from the bush.</span></div>`;
  html += `<div class="recipe" data-recipe="eat-cooked"><b>[7] Eat Cooked Fish</b> — +38 food, +10 HP<br><span>The cartographer's feast.</span></div>`;
  ui.craftMenu.innerHTML = html;
  ui.craftMenu.classList.remove("hidden");
  ui.craftMenu.querySelectorAll(".recipe").forEach((el) => {
    el.addEventListener("click", () => {
      if (state.onRecipe) state.onRecipe(el.dataset.recipe);
    });
  });
}

export function showEndScreen(ui, won, state) {
  const overlay = ui.overlay;
  overlay.classList.remove("hidden");
  if (won) {
    overlay.innerHTML = `<div class="end-card win">
      <h1>🌅 SURVIVED!</h1>
      <p>You survived all 5 nights on the Ashen Atoll.</p>
      <p>The rescue skiff sees your signal fire at dawn. The map is finished — and so is the legend.</p>
      <p class="end-score">Final score: ${state.score}</p>
      <p>Wolves driven off: ${state.wolvesDriven} · Campfires built: ${state.firesBuilt}</p>
      <p>Press R to play again.</p></div>`;
  } else {
    overlay.innerHTML = `<div class="end-card lose">
      <h1>🌑 The atoll claims you…</h1>
      <p>Day ${state.world.day}, ${phaseLabel(state.world)}. Your chart ends here, inked in ash.</p>
      <p class="end-score">Score: ${state.score}</p>
      <p>Press R to try again.</p></div>`;
  }
}

export function hideEndScreen(ui) {
  ui.overlay.classList.add("hidden");
  ui.overlay.innerHTML = "";
}
