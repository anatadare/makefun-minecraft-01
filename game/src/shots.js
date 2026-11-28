// The four screenshot scenes behind ?shot=start|play|build|end. Each one resets the same seeded
// island, then shapes it with the real rules — cells broken, blocks placed, time let pass so the
// living soil actually heals — and leaves the keeper standing where the camera can show the twist.
import { AIR, CLAY, EMBER, SEEDS, SOIL, STEP, STONE, TILE, VIEW } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Hold the controls for `seconds` of play. */
function play(game, seconds, controls) {
  for (let t = 0; t < seconds; t += STEP) {
    game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 }, ...controls });
  }
}

/** Break cells directly, as a long dig would, without the reach test. Ember and air are left alone. */
function carve(game, x0, y0, x1, y1) {
  const { world } = game;
  for (let y = Math.max(0, y0); y <= Math.min(world.height - 1, y1); y += 1) {
    for (let x = Math.max(0, x0); x <= Math.min(world.width - 1, x1); x += 1) {
      const id = world.get(x, y);
      if (id === AIR || id === EMBER) continue;
      world.set(x, y, AIR);
      world.state.airAge[y * world.width + x] = 0;
      world.state.fresh[y * world.width + x] = 0;
      world.state.regrown[y * world.width + x] = 0;
      game.run.dug += 1;
    }
  }
}

/** Lay a block the way placing it would, counting it as placed by the keeper. */
function setBlock(game, x, y, id) {
  if (game.world.place(x, y, id)) game.run.placed += 1;
}

/** Pack clay or stone into a soil wall, the way a keeper lines a shaft. */
function line(game, x, y, id) {
  const { world } = game;
  const was = world.get(x, y);
  if (was === AIR || was === EMBER) return setBlock(game, x, y, id);
  world.set(x, y, id);
  world.state.regrown[y * world.width + x] = 0;
  game.run.placed += 1;
}

function teleport(game, x, y) {
  const body = game.player.body;
  body.x = x;
  body.y = y;
  body.vx = 0;
  body.vy = 0;
  body.onGround = false;
  game.follow(1);
}

/** Point the camera at a place, not the keeper, and keep it inside the island's frame. */
function look(game, x, y) {
  game.camera.x = Math.max(0, Math.min(game.world.width * TILE - VIEW.width, x * TILE - VIEW.width / 2));
  game.camera.y = Math.max(0, Math.min(game.world.height * TILE - VIEW.height, y * TILE - VIEW.height / 2));
}

/**
 * A shaft down from the crown and a chamber around a buried seed. Half the chamber is shored with
 * clay and stays open; the rest the land has closed again in green loam, then a fresh cut reopens a
 * way to the seed.
 */
function stagePlay(game) {
  game.run.mode = MODE_PLAY;
  // The shallowest seed, so the frame can hold the crown, the shaft and the chamber at once.
  const seed = [...game.world.state.seeds].sort((a, b) => a.y - b.y)[0];
  const top = game.world.state.surface[seed.x];
  const sx = seed.x;
  const sy = seed.y;

  // Two dug shafts, stepping sideways halfway down.
  carve(game, sx - 5, top - 1, sx - 4, top + 6);
  carve(game, sx - 4, top + 6, sx - 1, top + 8);
  carve(game, sx - 1, top + 8, sx - 1, sy - 4);
  // The chamber around the seed; its floor and the seed's own cell are left standing.
  carve(game, sx - 9, sy - 3, sx + 5, sy - 1);
  carve(game, sx - 1, sy - 3, sx - 1, sy - 1);

  // Clay ceiling and a clay pillar: the shored half the island cannot close.
  for (let x = sx - 9; x <= sx - 4; x += 1) setBlock(game, x, sy - 4, CLAY);
  for (let y = sy - 3; y <= sy; y += 1) setBlock(game, sx - 9, y, CLAY);
  setBlock(game, sx + 5, sy - 3, STONE);
  setBlock(game, sx + 5, sy - 2, STONE);

  // Let the land close the rest of the chamber, then cut a fresh passage back to the seed.
  teleport(game, sx - 6, sy - 1.72);
  play(game, 8.4, {});
  carve(game, sx - 8, sy - 1, sx - 2, sy - 1);
  carve(game, sx - 1, sy - 3, sx - 1, sy - 2);
  teleport(game, sx - 6, sy - 1.72);
  play(game, 0.6, {});

  game.run.seedsFound = 2;
  game.world.state.seeds.filter((other) => other !== seed).slice(0, 2).forEach((other) => { other.found = true; });
  game.run.time = 104;
  game.run.carried = { [SOIL]: 14, [CLAY]: 6, [STONE]: 2 };
  game.run.slot = 1;
  game.run.message = '';
  game.run.messageTime = 0;
  look(game, sx - 1, (top + sy) / 2 + 1);
  return 0;
}

/** A shaft lined with clay and stone: the one place the island cannot heal shut. */
function stageBuild(game) {
  game.run.mode = MODE_PLAY;
  const seeds = game.world.state.seeds;
  // A seed at middling depth, so the crown, the shaft and the chamber all fit in frame.
  const seed = [...seeds].sort((a, b) =>
    Math.abs(a.y - game.world.state.surface[a.x] - 14) - Math.abs(b.y - game.world.state.surface[b.x] - 14))[0];
  const sx = seed.x;
  const sy = seed.y;
  const top = game.world.state.surface[sx];

  // A two-wide shaft from the crown and a raw chamber at its foot.
  carve(game, sx - 1, top - 1, sx, sy - 4);
  carve(game, sx - 4, sy - 3, sx + 3, sy - 1);

  // Line the shaft walls with clay, leaving a bare band every sixth row: those rows heal shut.
  for (let y = top + 1; y <= sy - 5; y += 1) {
    if (y % 6 === 0) continue;
    line(game, sx - 2, y, CLAY);
    line(game, sx + 1, y, CLAY);
  }
  // Shore the left half of the chamber; the right half is left for the land to close.
  for (let y = sy - 3; y <= sy; y += 1) line(game, sx - 5, y, CLAY);
  for (let x = sx - 4; x <= sx - 1; x += 1) line(game, x, sy - 4, CLAY);
  line(game, sx - 6, sy - 1, STONE);

  teleport(game, sx - 3, sy - 2.2);
  play(game, 7.6, {});
  game.run.seedsFound = 3;
  seeds.filter((other) => other !== seed).slice(0, 3).forEach((other) => { other.found = true; });
  game.run.carried = { [SOIL]: 9, [CLAY]: 7, [STONE]: 3 };
  game.run.slot = 1;
  game.run.time = 171;
  game.run.message = 'The clay holds the wound open';
  game.run.messageTime = 3.6;
  look(game, sx, (top + sy) / 2 + 1);
  return 0;
}

/** The shrine with all six seeds given, the Heart Tree open over the island. */
function stageEnd(game, effects) {
  game.run.mode = MODE_WON;
  game.run.seedsFound = SEEDS;
  game.run.delivered = SEEDS;
  game.world.state.seeds.forEach((seed) => { seed.found = true; });
  game.run.winTime = 219;
  game.run.time = 219;
  game.run.dug = 214;
  game.run.placed = 63;
  game.run.bloom = 1;
  teleport(game, game.world.state.shrine.x - 2.6, game.world.state.shrine.y - 2.2);
  if (effects) {
    effects.bloom(game.world.state.shrine.x + 0.5, game.world.state.shrine.y - 3);
    for (let i = 0; i < 24; i += 1) effects.update(1 / 60);
  }
  game.follow(1);
  game.camera.y = Math.max(0, game.world.state.shrine.y * TILE - 560);
  return 219;
}

/**
 * Set `game` to the named scene (start, play, build or end; any other name is start), returning the
 * best time the card shows.
 */
export function stageShot(name, game, effects) {
  game.reset();
  if (name === 'play') return stagePlay(game);
  if (name === 'build') return stageBuild(game);
  if (name === 'end') return stageEnd(game, effects);
  game.run.mode = MODE_TITLE;
  // The title looks over the Heart Shrine, its crown low in frame and the night sky above.
  const shrine = game.world.state.shrine;
  look(game, shrine.x, shrine.y - 6);
  return 0;
}
