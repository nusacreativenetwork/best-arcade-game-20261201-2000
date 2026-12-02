// EMBERSTORM — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// When buildDossier refuses the entry, the program prints every problem it
// can find on its own first (a cap, a missing file, a bad screenshot), then
// buildDossier's own words, and exits 1 — the local run is where a refusal
// is read, before anything is submitted.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const MAX_GAME_FILES = caps.game_max_files ?? 993;
const MAX_GAME_BYTES = caps.game_max_bytes ?? 50331648;
const MAX_PATH_BYTES = caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
const MAX_SHOTS = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
const MAX_SHOT_BYTES = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

/** Every file and directory under `dir`, as paths relative to it. */
function walkTree(dir: string): { path: string; bytes: number; isDir: boolean; isFile: boolean }[] {
  const found: { path: string; bytes: number; isDir: boolean; isFile: boolean }[] = [];
  const visit = (rel: string) => {
    for (const entry of readdirSync(rel === '' ? dir : join(dir, rel), { withFileTypes: true })) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const st = lstatSync(join(dir, relPath));
      found.push({ path: relPath, bytes: st.size, isDir: st.isDirectory(), isFile: st.isFile() });
      if (st.isDirectory()) visit(relPath);
    }
  };
  visit('');
  return found;
}

function formatBytes(n: number): string {
  return n.toLocaleString('en-US');
}

/** Every problem with the handed-in tree, in plain words, or [] when clean. */
function findProblems(out: string): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    const entries = walkTree(gameDir);
    const tooLong = entries.filter((e) => Buffer.byteLength(e.path) > MAX_PATH_BYTES);
    for (const e of tooLong.slice(0, 5)) {
      problems.push(`game/${e.path} is a path of ${formatBytes(Buffer.byteLength(e.path))} bytes (max ${formatBytes(MAX_PATH_BYTES)})`);
    }
    if (tooLong.length > 5) problems.push(`... and ${tooLong.length - 5} more paths under game/ over ${formatBytes(MAX_PATH_BYTES)} bytes`);
    const links = entries.filter((e) => !e.isDir && !e.isFile);
    for (const e of links) problems.push(`game/${e.path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    if (entries.length > MAX_GAME_FILES) {
      problems.push(`game/ has ${formatBytes(entries.length)} files and directories (max ${formatBytes(MAX_GAME_FILES)})`);
    }
    const totalBytes = entries.filter((e) => e.isFile).reduce((sum, e) => sum + e.bytes, 0);
    if (totalBytes > MAX_GAME_BYTES) {
      problems.push(`game/'s files come to ${formatBytes(totalBytes)} bytes (max ${formatBytes(MAX_GAME_BYTES)})`);
    }
    const index = entries.find((e) => e.path === 'index.html');
    if (!index) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (!index.isFile) problems.push('game/index.html is a directory, not the page');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${formatBytes(index.bytes)} bytes (max ${formatBytes(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(out, 'screenshots');
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing or not a directory (it holds the game screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > MAX_SHOTS) {
      problems.push(`screenshots/ has ${shots.length} files (max ${MAX_SHOTS}): ${shots.join(', ')}`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const bytes = lstatSync(path).size;
      if (bytes > MAX_SHOT_BYTES) {
        problems.push(`screenshots/${name} is ${formatBytes(bytes)} bytes (max ${formatBytes(MAX_SHOT_BYTES)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`dossier written to ${join(outDir, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const problems = findProblems(outDir);
  const lines = ['main.ts: no dossier.json written: buildDossier refuses this entry.'];
  if (problems.length > 0) {
    lines.push(`Found ${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
    for (const problem of problems) lines.push(`  - ${problem}`);
  }
  lines.push(`(buildDossier stopped at the first it met: ${err.message})`);
  console.error(lines.join('\n'));
  process.exitCode = 1;
}
