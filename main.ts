// Floodlight Five — hand-in program for the make.fun Best Soccer Game bounty.
//
// Run by the grader in a bare container: this repository is mounted read-only
// at /bot and /output is a fresh writable mount. The job is to stage game/ and
// screenshots/ into the output directory and write the dossier the judge reads,
// byte for byte the way the kit's buildDossier writes it.
//
//   node main.ts                                (grader: writes /output)
//   MAKEFUN_OUTPUT_DIR=out node main.ts         (local rehearsal)
//
// The output directory itself is a mount point: it is emptied, never removed.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed scorer grades against; buildDossier refuses anything
// over them, which is what we want locally too — better to fail here than there.
const SCORER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Empty a directory without removing it: /output is a mount point (EBUSY if deleted). */
function emptyDirectory(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

/** Stage one payload directory (game/ or screenshots/) from the repo into the output. */
function stagePayload(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) return;
  cpSync(from, join(outputDir, name), { recursive: true });
}

/** Count files under a directory, for the hand-in log line. */
function countFiles(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    total += entry.isDirectory() ? countFiles(join(dir, entry.name)) : 1;
  }
  return total;
}

function handIn(): void {
  emptyDirectory(outputDir);
  stagePayload('game');
  stagePayload('screenshots');
  const dossier = buildDossier(outputDir, SCORER_CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const gameFiles = countFiles(join(outputDir, 'game'));
  const shotFiles = countFiles(join(outputDir, 'screenshots'));
  console.log(`floodlight-five: staged ${gameFiles} game files, ${shotFiles} screenshots; dossier written (${dossier.length} bytes)`);
}

try {
  handIn();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`floodlight-five: dossier refused: ${err.message}`);
  } else {
    console.error('floodlight-five: hand-in failed', err);
  }
  process.exitCode = 1;
}
