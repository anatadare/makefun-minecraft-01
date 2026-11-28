// The keeper: a small seed-spirit that walks, jumps and falls through the block grid, stopped by
// solid cells on each axis in turn, with a coyote moment after leaving an edge, and the reach test
// for the cell the mouse points at.
import { EMBER, PLAYER } from './config.js';

const COYOTE = 0.09;

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, step: 0 };

  function spawn(column) {
    let x = column;
    while (x < world.width - 1 && world.topAt(x) >= world.height) x += 1;
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = Math.max(0, world.topAt(x) - PLAYER.height - 0.02);
    body.vx = 0;
    body.vy = 0;
    body.onGround = false;
    body.coyote = 0;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    }
    return false;
  }

  /** One step of body physics; true when the keeper's feet are in ember. */
  function update(dt, move, jump) {
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    body.step += Math.abs(body.vx) * dt;

    if (body.onGround) body.coyote = COYOTE;
    else body.coyote = Math.max(0, body.coyote - dt);
    if (jump && body.coyote > 0) {
      body.vy = -PLAYER.jump;
      body.coyote = 0;
      body.onGround = false;
    }
    body.vy = Math.min(body.vy + PLAYER.gravity * dt, 30);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else {
        body.y = Math.ceil(ny);
      }
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) body.y -= 0.25; // the living soil healed into the keeper: rise out of it

    const fx = Math.floor(body.x + PLAYER.width / 2);
    const fy = Math.floor(body.y + PLAYER.height - 0.18);
    return world.get(fx, fy) === EMBER || world.get(fx, fy + 1) === EMBER;
  }

  /** Whether a cell is within the keeper's arm's reach. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the keeper's body (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps };
}
