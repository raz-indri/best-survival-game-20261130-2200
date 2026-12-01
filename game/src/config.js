// config.js — constants, tuning and crafting recipes for EMBERFALL.
export const CONFIG = {
  worldWidth: 2600,
  worldHeight: 1900,
  viewWidth: 1280,
  viewHeight: 720,
  dayLengthSec: 90, // one full day/night cycle
  totalNights: 5,
  playerSpeed: 210,
  playerRadius: 16,
  wolfSpeed: 150,
  wolfNightSpeed: 175,
  gatherRange: 90,
  attackRange: 70,
  fireLightRadius: 260,
  torchLightRadius: 130,
  maxHp: 100,
  maxHunger: 100,
  hungerPerSec: 0.55,
  hungerPerSecNight: 0.8,
  hpRegenNearFire: 2.2,
  wolfBiteDamage: 9,
  wolfBiteCooldownSec: 1.1,
  spearDamage: 34,
  stormChancePerDay: 0.45,
};

// Crafting recipes: cost in inventory units, plus what the build does.
export const RECIPES = [
  {
    id: "campfire",
    name: "Campfire",
    key: "1",
    cost: { wood: 5, stone: 3 },
    desc: "Warm light. Cooks fish, heals you, scares ember wolves away.",
  },
  {
    id: "spear",
    name: "Palm Spear",
    key: "2",
    cost: { wood: 2, stone: 1 },
    desc: "A sharpened palm shaft. Click or Space to thrust; drives wolves off.",
  },
  {
    id: "palisade",
    name: "Palisade Wall",
    key: "3",
    cost: { wood: 4 },
    desc: "Spiked palm wall. Wolves will not cross it — build a safe ring.",
  },
  {
    id: "shelter",
    name: "Palm Shelter",
    key: "4",
    cost: { wood: 8, stone: 4 },
    desc: "A thatched lean-to. Sleep through storms; hunger drains slower inside.",
  },
];

export const ITEM_NAMES = {
  wood: "Wood",
  stone: "Stone",
  berry: "Berry",
  fish: "Fish",
  cooked: "Cooked Fish",
  spear: "Spear",
};

export const ITEM_COLORS = {
  wood: "#8a5a2b",
  stone: "#8d8d94",
  berry: "#c0392b",
  fish: "#4aa3c7",
  cooked: "#e67e22",
  spear: "#d8c58a",
};
