// main.ts — EMBER RING hand-in program (program/v1).
// Copies game/ and screenshots/ from this repository into /output (or
// $MAKEFUN_OUTPUT_DIR) and writes /output/dossier.json with buildDossier.
// Every path resolves from this file's own location: the grader runs it as
// `node /bot/main.ts` from CWD `/`, so no relative path is ever trusted.
// /output itself is never removed: only its entries are cleared, and a
// read-only tree (e.g. a git-archive copy) is made writable first.
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function makeWritableTree(path: string): void {
  // Walk a tree and grant write permission, so a read-only copy can be removed.
  let st;
  try {
    st = lstatSync(path);
  } catch {
    return;
  }
  if (st.isDirectory()) {
    try {
      chmodSync(path, 0o755);
    } catch { /* already writable or owned elsewhere; rm will report */ }
    for (const name of readdirSync(path)) makeWritableTree(join(path, name));
  } else {
    try {
      chmodSync(path, 0o644);
    } catch { /* ignore */ }
  }
}

function clearEntry(path: string): void {
  if (!existsSync(path)) return;
  makeWritableTree(path);
  rmSync(path, { recursive: true, force: true });
}

mkdirSync(OUT, { recursive: true });
clearEntry(join(OUT, 'game'));
clearEntry(join(OUT, 'screenshots'));
clearEntry(join(OUT, 'dossier.json'));

cpSync(join(ROOT, 'game'), join(OUT, 'game'), { recursive: true });
cpSync(join(ROOT, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });

const dossier = buildDossier(OUT, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(OUT, 'dossier.json'), dossier);
console.log(`wrote ${join(OUT, 'dossier.json')} (${dossier.length} bytes)`);
