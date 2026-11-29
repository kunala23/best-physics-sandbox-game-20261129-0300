// Tumbang! Physics Sandbox — entry program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, openSync, closeSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  verifyOutput(out);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// ---- output verification: the dossier must match what is on disk ----

/** After buildDossier writes, re-read the output and confirm the dossier
 *  is well formed and matches what is on disk: the v1 schema, one image
 *  per screenshot file, and a Game block naming the source files. (A
 *  rebuild in place is not a valid check: once dossier.json exists in the
 *  output directory, a second buildDossier sees one more file than the
 *  first did.) */
function verifyOutput(dir: string): void {
  const dossierPath = join(dir, 'dossier.json');
  const raw = readFileSync(dossierPath, 'utf8');
  const dossier = JSON.parse(raw) as { schema?: string; images?: unknown[]; text?: string };
  if (dossier.schema !== 'makefun/dossier/v1') {
    throw new Error(`main.ts: dossier.json has schema ${String(dossier.schema)}`);
  }
  const shotCount = readdirSync(join(dir, 'screenshots'))
    .filter((n) => !n.startsWith('.')).length;
  if (!Array.isArray(dossier.images) || dossier.images.length !== shotCount) {
    throw new Error(`main.ts: dossier holds ${String(dossier.images?.length)} images for ${shotCount} screenshots`);
  }
  if (typeof dossier.text !== 'string' || !dossier.text.startsWith('## Game')) {
    throw new Error('main.ts: dossier text is missing its Game block');
  }
  console.log(`main.ts: wrote ${dossierPath} (${Buffer.byteLength(raw)} bytes, verified)`);
}

// ---- dossier refusals: every reason buildDossier could refuse, listed ----

function isDir(path: string): boolean {
  try { return lstatSync(path).isDirectory(); } catch { return false; }
}

function listDir(path: string, shown: string, found: string[]): any[] {
  try { return readdirSync(path, { withFileTypes: true }); } catch {
    found.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

function countTree(dir: string, shown: string, found: string[]): { files: { path: string; bytes: number }[]; entries: number } {
  const files: { path: string; bytes: number }[] = [];
  let entries = 0;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    for (const e of listDir(rel === '' ? dir : join(dir, rel), rel === '' ? `${shown}` : `${shown}${rel}/`, found)) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      entries++;
      const st = lstatSync(join(dir, path));
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) files.push({ path, bytes: st.size });
      else found.push(`dossier: ${shown}${path} is a symbolic link or special file`);
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) found.push(`dossier cap: ${shown}${path} is over ${GAME_PATH_MAX_BYTES} bytes`);
    }
  }
  return { files, entries };
}

/** Every refusal buildDossier would make of the copied tree, one line each. */
function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    const { files, entries } = countTree(gameDir, 'game/', found);
    if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
    const total = files.reduce((s, f) => s + f.bytes, 0);
    if (total > 50331648) found.push(`dossier cap: game/ files come to ${total} bytes (max 50331648)`);
    const index = files.find((f) => f.path === 'index.html');
    if (!index) found.push('dossier: game/index.html is missing');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${index.bytes} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = listDir(shotsDir, 'screenshots/', found)
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) found.push(`dossier cap: screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: bad name`);
      const path = join(shotsDir, name);
      if (lstatSync(path).size > DOSSIER_MAX_BYTES) found.push(`dossier cap: screenshots/${name} is over ${DOSSIER_MAX_BYTES} bytes`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try { readSync(fd, head, 0, 8, 0); } finally { closeSync(fd); }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
