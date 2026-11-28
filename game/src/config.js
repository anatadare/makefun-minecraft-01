// Every tuning number and every palette colour of Tanah Hidup in one place: the floating
// island's size, its blocks, the keeper's body and speed, how fast the living soil heals, and
// the shrine that receives the seeds. Tiles are the unit of length; seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The island, in tiles: a lens floating in the sky. */
export const WORLD = { width: 128, height: 72, center: 64, half: 58, top: 24 };

/** How many seeds the island hides; the shrine asks for all of them. */
export const SEEDS = 6;
/** The living soil's healing: an empty cell touched by soil waits this long, then has a chance
 *  to fill at each tick — unless it also touches dead clay, stone or ember, which shore it open. */
export const HEAL = { delay: 2.5, tick: 0.6, chance: 0.5 };
/** Seconds between digging (or placing) while the mouse button is held. */
export const DIG_EVERY = 0.14;
export const PLACE_EVERY = 0.18;
/** How close to the shrine the keeper must stand to give it a seed. */
export const SHRINE_REACH = 3.2;

export const AIR = 0;
export const GRASS = 1;
export const SOIL = 2;
export const CLAY = 3;
export const STONE = 4;
export const SEED = 5;
export const EMBER = 6;

/**
 * Each block kind: its name, the colours it is painted with, whether the keeper collides with it,
 * whether it is alive (heals its kind into the air), whether it is dead (shores air open), and what
 * digging it puts in the satchel.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, living: false, dead: false, yield: null },
  { name: 'Sod', solid: true, living: true, dead: false, yield: SOIL, base: '#6b4a32', cap: '#69a94d', capDark: '#4c8439', speck: '#7e583c' },
  { name: 'Living Soil', solid: true, living: true, dead: false, yield: SOIL, base: '#6b4a32', speck: '#7d573b', dark: '#553a27' },
  { name: 'Clay', solid: true, living: false, dead: true, yield: CLAY, base: '#b08a63', speck: '#c29b73', dark: '#8f6c4b' },
  { name: 'Stone', solid: true, living: false, dead: true, yield: STONE, base: '#6d787f', speck: '#828d94', dark: '#525c63' },
  { name: 'Seed', solid: true, living: false, dead: false, yield: SEED, base: '#5c422c' },
  { name: 'Ember', solid: true, living: false, dead: true, yield: null, base: '#3a2420', speck: '#f2622f', dark: '#1f1412' },
];

/** The blocks the keeper can place, in hotbar order (keys 1 to 3). */
export const HOTBAR = [SOIL, CLAY, STONE];
/** What the keeper starts with: clay and stone to shore tunnels, no loose soil yet. */
export const START_CARRIED = { [SOIL]: 0, [CLAY]: 10, [STONE]: 4 };

export const PLAYER = { width: 0.72, height: 1.55, speed: 6.2, jump: 11.8, gravity: 33, reach: 5.2 };
export const BEST_KEY = 'tanah-hidup-best';
