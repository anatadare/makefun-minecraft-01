// The block grid of the floating island: generation from a seed (a lens of loam with clay pockets,
// stone veins, ember pools, six buried seeds and the Heart Shrine on its crown), reading and
// writing cells, digging and placing, and the twist: the living soil heals every open cell it
// touches back into loam, unless dead clay, stone or ember holds the wound open.
import {
  AIR, BLOCKS, CLAY, EMBER, GRASS, HEAL, SEEDS, SOIL, STONE, SEED, WORLD,
} from './config.js';

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  /** Seconds each air cell has been open beside living soil; reset when it is refilled. */
  const airAge = new Float32Array(w * h);
  /** Seconds since a cell was healed into place, so the renderer can make it swell in. */
  const fresh = new Float32Array(w * h);
  /** Cells the living soil closed again, kept green so a healed tunnel reads as healed. */
  const regrown = new Uint8Array(w * h);
  const state = {
    cells, airAge, fresh, regrown, seeds: [], seedCells: [],
    surface: new Int16Array(w), bottom: new Int16Array(w),
    shrine: { x: Math.floor(w / 2), y: Math.floor(h / 2) },
    // The shrine keeps its own clearing open: the land will not heal over the altar.
    guard: { x0: 0, x1: 0, y0: 0, y1: 0 },
    healClock: 0,
  };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : AIR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;
  const living = (x, y) => BLOCKS[get(x, y)].living;
  const dead = (x, y) => BLOCKS[get(x, y)].dead;

  /** Four neighbours, for the healing rule. */
  const around = (x, y) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
  const touches = (x, y, test) => around(x, y).some(([nx, ny]) => test(nx, ny));

  function generate() {
    cells.fill(AIR);
    airAge.fill(0);
    fresh.fill(0);
    regrown.fill(0);
    state.seeds.length = 0;
    state.seedCells.length = 0;
    state.healClock = 0;

    // The island: a lens whose crown rolls and whose underside gathers into a keel.
    for (let x = 0; x < w; x += 1) {
      const dx = (x - WORLD.center) / WORLD.half;
      if (Math.abs(dx) > 1) {
        state.surface[x] = h;
        state.bottom[x] = h;
        continue;
      }
      const arc = Math.sqrt(Math.max(0, 1 - dx * dx));
      const top = Math.round(
        WORLD.top + Math.sin(x * 0.16) * 2.1 + Math.sin(x * 0.061 + 2) * 3.2 + (random() - 0.5) * 1.6 - arc * 2,
      );
      const bottom = Math.min(h - 3, top + Math.round(3 + arc * 37));
      state.surface[x] = top;
      state.bottom[x] = bottom;
      for (let y = top; y <= bottom; y += 1) {
        const depth = y - top;
        let id = SOIL;
        if (depth === 0) id = GRASS;
        else if (depth >= bottom - top - 1) id = STONE;
        set(x, y, id);
      }
    }

    // Clay pockets: bands of dead earth the keeper can dig and re-use as shoring.
    for (let pocket = 0; pocket < 16; pocket += 1) {
      const x = 12 + Math.floor(random() * (w - 24));
      if (state.surface[x] >= h) continue;
      const y = state.surface[x] + 5 + Math.floor(random() * Math.max(1, state.bottom[x] - state.surface[x] - 10));
      const rx = 1 + Math.floor(random() * 2);
      const ry = 1 + Math.floor(random() * 2);
      for (let dy = -ry; dy <= ry; dy += 1) {
        for (let dx = -rx; dx <= rx; dx += 1) {
          if (Math.abs(dx) + Math.abs(dy) > rx + ry - 1) continue;
          const id = get(x + dx, y + dy);
          if (id === SOIL || id === GRASS) set(x + dx, y + dy, CLAY);
        }
      }
    }

    // Stone veins: thin dead seams that knotted the island's bones, and hold tunnels open.
    for (let vein = 0; vein < 7; vein += 1) {
      let x = 14 + Math.floor(random() * (w - 28));
      let y = state.surface[x] + 10 + Math.floor(random() * 12);
      for (let step = 0; step < 26; step += 1) {
        if (get(x, y) === SOIL) set(x, y, STONE);
        if (get(x, y + 1) === SOIL && random() < 0.5) set(x, y + 1, STONE);
        x += random() < 0.5 ? -1 : 1;
        y += Math.floor(random() * 3) - 1;
        x = Math.max(11, Math.min(w - 12, x));
        y = Math.max(6, Math.min(h - 4, y));
      }
    }

    // Ember pools: the island's hot marrow, deep and deadly to the touch.
    for (let pool = 0; pool < 5; pool += 1) {
      const x = 16 + Math.floor(random() * (w - 32));
      if (state.surface[x] >= h) continue;
      const floor = state.bottom[x] - 3;
      const y = floor - Math.floor(random() * 2);
      const width = 2 + Math.floor(random() * 3);
      for (let dx = -width; dx <= width; dx += 1) {
        for (let dy = 0; dy < 2; dy += 1) {
          const id = get(x + dx, y - dy);
          if (id !== STONE) set(x + dx, y - dy, EMBER);
        }
      }
      for (let dx = -width - 1; dx <= width + 1; dx += 1) {
        if (get(x + dx, y - 2) === AIR) set(x + dx, y - 2, SOIL);
      }
    }

    // The shrine: flatten the lowest crown near the middle into a stone plinth and clear the air.
    let shrineX = WORLD.center;
    for (let x = WORLD.center - 7; x <= WORLD.center + 7; x += 1) {
      if (state.surface[x] < h && state.surface[x] < state.surface[shrineX]) shrineX = x;
    }
    const crown = state.surface[shrineX];
    for (let dx = -2; dx <= 2; dx += 1) {
      const x = shrineX + dx;
      set(x, crown - 1, AIR);
      set(x, crown - 2, AIR);
      set(x, crown - 3, AIR);
      set(x, crown - 4, AIR);
      if (get(x, crown) !== AIR) set(x, crown, STONE);
      set(x, crown + 1, STONE);
    }
    state.surface[shrineX] = crown;
    state.shrine = { x: shrineX, y: crown };
    state.guard = { x0: shrineX - 2, x1: shrineX + 2, y0: crown - 4, y1: crown - 1 };

    // Six seeds, spread across the width and sunk at six different depths.
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const base = 14 + ((seed + 0.5) / SEEDS) * (w - 28) + (random() - 0.5) * 8;
      let sx = Math.max(12, Math.min(w - 13, Math.round(base)));
      let sy = 0;
      let placed = false;
      for (let attempt = 0; attempt < 60 && !placed; attempt += 1) {
        sx = Math.max(12, Math.min(w - 13, Math.round(base + (random() - 0.5) * 10)));
        if (state.surface[sx] >= h) continue;
        const top = state.surface[sx] + 7;
        const deep = Math.max(0, state.bottom[sx] - state.surface[sx] - 13);
        sy = top + Math.floor(random() * Math.max(1, deep));
        if (get(sx, sy) === SOIL) placed = true;
      }
      if (!placed) {
        // Every island hides its six seeds, whatever the roll: sink this one into a nearby open cell.
        for (let dy = 0; dy < 8 && !placed; dy += 1) {
          for (let dx = -6; dx <= 6 && !placed; dx += 1) {
            if (get(sx + dx, sy + dy) === SOIL) {
              sx += dx;
              sy += dy;
              placed = true;
            }
          }
        }
        if (!placed) set(sx, sy, SOIL);
      }
      set(sx, sy, SEED);
      state.seeds.push({ x: sx, y: sy, found: false });
      state.seedCells.push([sx, sy]);
    }
  }

  /** Dig the cell; returns the block that stood there, or AIR when nothing can be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (!inside(x, y) || id === AIR || id === EMBER) return AIR;
    set(x, y, AIR);
    airAge[index(x, y)] = 0;
    fresh[index(x, y)] = 0;
    regrown[index(x, y)] = 0;
    return id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken or out of the world. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    airAge[index(x, y)] = 0;
    fresh[index(x, y)] = 0;
    regrown[index(x, y)] = 0;
    return true;
  }

  /**
   * Advance the twist one step: age every open cell beside living soil, and now and then heal one
   * into loam. `blocked(x, y)` keeps a cell the keeper stands in from filling. Returns the cells
   * healed this step as [x, y] pairs.
   */
  function update(dt, blocked) {
    const healed = [];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = index(x, y);
        if (fresh[i] > 0) fresh[i] = Math.min(2, fresh[i] + dt);
        if (cells[i] !== AIR) {
          airAge[i] = 0;
          continue;
        }
        airAge[i] = touches(x, y, living) ? airAge[i] + dt : 0;
      }
    }
    state.healClock += dt;
    if (state.healClock < HEAL.tick) return healed;
    state.healClock -= HEAL.tick;
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = index(x, y);
        if (cells[i] !== AIR || airAge[i] < HEAL.delay) continue;
        const g = state.guard;
        if (x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1) continue;
        if (!touches(x, y, living) || touches(x, y, dead)) continue;
        if (blocked(x, y) || random() >= HEAL.chance) continue;
        cells[i] = SOIL;
        airAge[i] = 0;
        fresh[i] = 0.001;
        regrown[i] = 1;
        healed.push([x, y]);
      }
    }
    return healed;
  }

  /** The top solid cell of column x (h when the column is sky). */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h;
  }

  generate();
  return {
    state, get, set, solid, living, dead, dig, place, update, topAt, generate,
    width: w, height: h,
  };
}
