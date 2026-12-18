// main.ts — hands Lantern Tide in. The game itself is the static site in
// game/ (open game/index.html in a desktop browser; it plays offline,
// mouse and keyboard, no build step and no network request). This
// program copies game/ and screenshots/ beside itself into the output
// directory and writes dossier.json there with the vendored make.fun
// library, exactly as the bounty's gate will rebuild it.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Both runs of the program write byte-identical output: the copy is a
// plain file copy and buildDossier is deterministic for a given tree.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes;
// the rest make this program refuse exactly what the gate would refuse
// (a fifth screenshot, an oversized image, a game/ past its limits).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
console.log(`Lantern Tide handed in: game/, screenshots/ and dossier.json written to ${out}`);
