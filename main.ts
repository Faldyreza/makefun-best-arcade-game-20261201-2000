// main.ts — hand the entry in: copy game/ and screenshots/ to /output and
// write /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Runs on Node 22, standard library only. MAKEFUN_OUTPUT_DIR stands in for
// /output outside the grader. Deterministic: two runs write the same bytes.
//
// The grader runs this as `node /bot/main.ts` from working directory /, with
// the repository read-only at /bot and an empty writable /output: every path
// is resolved from this file's own location, never from the working
// directory, and /output itself is never removed — only the entries inside
// it are, with a chmod fallback for read-only copies a previous run left.
import { chmodSync, cpSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function chmodTree(p) {
  const st = lstatSync(p);
  if (st.isDirectory()) {
    chmodSync(p, 0o755);
    for (const e of readdirSync(p)) chmodTree(join(p, e));
  } else {
    chmodSync(p, 0o644);
  }
}

function removeTree(p) {
  try {
    rmSync(p, { recursive: true, force: true });
  } catch {
    chmodTree(p);
    rmSync(p, { recursive: true, force: true });
  }
}

mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) removeTree(join(outDir, entry));
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`wrote ${outDir} (dossier ${dossier.length} bytes)`);
