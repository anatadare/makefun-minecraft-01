// The rules of a run on the living island: the keeper, the blocks carried, the six seeds and the
// shrine, the clock, the healing twist, and how a run ends (all six seeds planted in the shrine, the
// keeper burned by ember, or fallen into the void). One step heals the land, moves the body, and
// digs or places where the mouse asked.
import {
  AIR, BLOCKS, DIG_EVERY, GRASS, HOTBAR, PLACE_EVERY, SEED, SEEDS, SHRINE_REACH, SOIL,
  START_CARRIED, TILE, VIEW,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

/** Nothing to hear or see, for the staged screenshot scenes. */
const QUIET = { fx: null, audio: null };

export function createGame(random, stage = QUIET) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const fx = stage.fx;
  const audio = stage.audio;
  const camera = { x: 0, y: 0 };

  const run = {
    mode: MODE_TITLE, time: 0, seedsFound: 0, delivered: 0, slot: 1,
    carried: { ...START_CARRIED }, dug: 0, placed: 0,
    message: '', messageTime: 0, reason: '', digClock: 0, placeClock: 0,
    deliverClock: 0, bloom: 0, winTime: 0, healSound: 0,
  };

  const say = (text, seconds = 3) => {
    run.message = text;
    run.messageTime = seconds;
  };

  function reset() {
    world.generate();
    player.spawn(world.state.shrine.x - 4);
    Object.assign(run, {
      time: 0, seedsFound: 0, delivered: 0, slot: 1, carried: { ...START_CARRIED },
      dug: 0, placed: 0, message: '', messageTime: 0, reason: '', digClock: 0,
      placeClock: 0, deliverClock: 0, bloom: 0, winTime: 0, healSound: 0,
    });
    follow(1);
  }

  /** Ease the camera toward the keeper, kept inside the island's bounds. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.36) * TILE - VIEW.width / 2 + b.facing * 46;
    const ty = (b.y + 0.78) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function seedAt(cx, cy) {
    return world.state.seeds.find((seed) => seed.x === cx && seed.y === cy && !seed.found) ?? null;
  }

  /** Dig the cell at (cx, cy); returns whether anything was dug. */
  function digAt(cx, cy) {
    if (run.mode !== MODE_PLAY || !player.reaches(cx, cy)) return false;
    const was = world.get(cx, cy);
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    const block = BLOCKS[id];
    if (fx) fx.dig(cx, cy, block.cap ?? block.base ?? '#8a6a4a');
    if (audio) audio.dig(id);

    if (id === SEED) {
      const seed = seedAt(cx, cy);
      if (seed) seed.found = true;
      run.seedsFound += 1;
      if (fx) {
        fx.seed(cx, cy);
        fx.text(cx + 0.5, cy - 0.6, 'SEED');
      }
      if (audio) audio.seed();
      say(run.seedsFound === SEEDS ? 'Every seed found — carry them home' : 'A seed of the old land — carry it to the shrine');
    } else if (id === GRASS) {
      run.carried[SOIL] += 1;
      if (fx) fx.text(cx + 0.5, cy - 0.4, '+ soil', '#cbe6a4');
    } else if (block.yield) {
      run.carried[block.yield] += 1;
    }
    return true;
  }

  /** Place the selected block at (cx, cy); returns whether it was placed. */
  function placeAt(cx, cy) {
    if (run.mode !== MODE_PLAY) return false;
    const id = HOTBAR[run.slot];
    if (!id || run.carried[id] <= 0) {
      say('No blocks of that kind — dig more', 1.6);
      return false;
    }
    if (!player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    if (audio) audio.place();
    if (fx) fx.dig(cx, cy, BLOCKS[id].base);
    return true;
  }

  /** Stand by the shrine with a found seed and it is planted; the sixth wakes the Heart Tree. */
  function giveSeed(dt) {
    run.deliverClock = Math.max(0, run.deliverClock - dt);
    if (run.deliverClock > 0 || run.seedsFound <= run.delivered) return;
    const s = world.state.shrine;
    const dx = player.body.x + 0.36 - (s.x + 0.5);
    const dy = player.body.y + 0.78 - s.y;
    if (Math.hypot(dx, dy) > SHRINE_REACH) return;
    run.delivered += 1;
    run.deliverClock = 0.5;
    if (fx) {
      fx.deliver(s.x + 0.5, s.y - 1.6);
      fx.text(s.x + 0.5, s.y - 2.2, run.delivered === SEEDS ? 'THE LAND WAKES' : `${run.delivered} / ${SEEDS}`, '#ffe9a8');
    }
    if (audio) audio.deliver();
    say(run.delivered === SEEDS ? 'The Heart Tree drinks the last seed' : 'The shrine takes the seed', 2.4);
    if (run.delivered === SEEDS) {
      run.mode = MODE_WON;
      run.bloom = 0.001;
      run.winTime = run.time;
      world.state.seeds.forEach((seed) => { seed.found = true; });
      if (fx) fx.bloom(s.x + 0.5, s.y - 2.5);
      if (audio) audio.win();
    }
  }

  function lose(reason) {
    run.mode = MODE_LOST;
    run.reason = reason;
    run.message = reason;
    if (fx) fx.hurt(player.body.x + 0.36, player.body.y + 0.7);
    if (audio) audio.hurt();
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode === MODE_WON) {
      run.bloom = Math.min(1, run.bloom + dt * 0.75);
      if (fx) fx.update(dt);
      follow(0.06);
      return;
    }
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    run.messageTime = Math.max(0, run.messageTime - dt);
    run.digClock = Math.max(0, run.digClock - dt);
    run.placeClock = Math.max(0, run.placeClock - dt);

    const healed = world.update(dt, (x, y) => player.overlaps(x, y));
    if (healed.length > 0) {
      if (fx) {
        for (let i = 0; i < Math.min(3, healed.length); i += 1) fx.heal(healed[i][0], healed[i][1]);
      }
      run.healSound = Math.min(2, run.healSound + healed.length * 0.2);
    }
    if (run.healSound >= 1) {
      run.healSound = 0;
      if (audio) audio.heal();
    }

    if (player.update(dt, controls.move, controls.jump)) {
      lose('The embers took you');
      return;
    }
    if (player.body.y > world.height + 1.5) {
      lose('You fell into the void');
      return;
    }

    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig && run.digClock <= 0) {
      if (digAt(cell.x, cell.y)) run.digClock = DIG_EVERY;
    }
    if (controls.place && run.placeClock <= 0) {
      if (placeAt(cell.x, cell.y)) run.placeClock = PLACE_EVERY;
      else run.placeClock = 0.12;
    }
    giveSeed(dt);
    follow(0.13);
  }

  /** The nearest seed still buried, for the HUD's pointing arrow. */
  function nearestSeed() {
    let best = null;
    let bestDistance = Infinity;
    for (const seed of world.state.seeds) {
      if (seed.found) continue;
      const d = Math.hypot(seed.x - (player.body.x + 0.36), seed.y - (player.body.y + 0.78));
      if (d < bestDistance) {
        bestDistance = d;
        best = seed;
      }
    }
    return best;
  }

  reset();
  return {
    world, player, run, camera, reset, step, follow, cellAt, digAt, placeAt, nearestSeed,
    life: () => Math.round(30 + (run.delivered / SEEDS) * 70),
    tileAt: (x, y) => BLOCKS[world.get(x, y)].name,
  };
}
