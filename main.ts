// main.ts — hands EMBERFALL in: copies game/ and screenshots/ to /output
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const repoRoot = new URL(".", import.meta.url).pathname;

mkdirSync(outDir, { recursive: true });
mkdirSync(join(outDir, "game"), { recursive: true });
mkdirSync(join(outDir, "screenshots"), { recursive: true });

cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });

const shotsDir = join(repoRoot, "screenshots");
if (existsSync(shotsDir)) {
  cpSync(shotsDir, join(outDir, "screenshots"), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
