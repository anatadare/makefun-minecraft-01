// Tanah Hidup — make-minecraft-01 entry point (Node 22, standard library only).
//
// The game itself is game/: plain static files a desktop browser loads offline (game/index.html and
// its ES modules, no library and no network request). This file hands that folder in: it copies
// game/ and screenshots/ from beside this file into the output directory and writes dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// Hand in:   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve:     node main.ts --serve         (game/ on http://localhost:8080, /health for liveness)
// Play:      node serve.ts                (the full static server for game/)

import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// --- entry config ---------------------------------------------------------------------------
// One place that names this entry and the port its optional server listens on.
const GAME_TITLE = 'Tanah Hidup';
const GAME_VERSION = '1.0.0';
const GAME_BLURB = 'a floating island whose soil heals shut';
const PORT = Number(process.env.PORT ?? 8080);

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const wantServe = process.argv.includes('--serve');

function banner(mode: string): void {
  console.log(`== ${GAME_TITLE} v${GAME_VERSION} (${mode}) ==`);
  console.log(`   ${GAME_BLURB}`);
}

// --- hand-in --------------------------------------------------------------------------------
function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  // The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
  // scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
  // files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
  // screenshots/ and dossier.json).
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, {
      text_max_bytes: 163840,
      screenshots: { max: 4, max_bytes: 262144 },
      game_max_files: 993,
      game_max_bytes: 50331648,
      game_path_max_bytes: 1000,
    }),
  );
  console.log(`   wrote ${join(out, 'dossier.json')}`);
}

// --- optional local server ------------------------------------------------------------------
// Only started with --serve, so the hand-in run above stays a short, non-blocking script.
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function serve(): void {
  const root = resolve(join(here, 'game'));
  createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/health') {
      let files = 0;
      let bytes = 0;
      const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else {
            files += 1;
            bytes += statSync(full).size;
          }
        }
      };
      walk(root);
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ ok: true, game: GAME_TITLE, version: GAME_VERSION, files, bytes }));
      return;
    }
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      response.writeHead(400).end('bad request');
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = resolve(join(root, normalize(pathname)));
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    let size: number;
    try {
      const stats = statSync(file);
      if (!stats.isFile()) throw new Error('not a file');
      size = stats.size;
    } catch {
      response.writeHead(404).end('not found');
      return;
    }
    response.writeHead(200, {
      'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'content-length': size,
      'cache-control': 'no-store',
    });
    response.end(readFileSync(file));
  }).listen(PORT, '127.0.0.1', () => {
    banner('serving');
    console.log(`   game/ on http://localhost:${PORT}   health at http://localhost:${PORT}/health`);
  });
}

if (wantServe) serve();
else {
  banner('hand-in');
  handIn();
}
