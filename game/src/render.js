// Drawing: a dusk sky with far islands and slow cloud, the island's blocks painted from a few
// deterministic speckles and cracks, the Heart Shrine and its tree, the little keeper, the dust and
// sparks, the aiming cell, the HUD (seeds, life, clock, hotbar, a pointing compass) and the title,
// pause, win and lost cards.
import {
  AIR, BLOCKS, CLAY, EMBER, GRASS, HOTBAR, PLAYER, SEED, SEEDS, SOIL, STONE, TILE, VIEW,
} from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

/** A stable 0..1 from a cell, for speckles and blades that never swim between frames. */
function hash(x, y, salt = 0) {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + salt * 1442695041, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  let clock = 0;

  // A ragged ring of far islets, fixed for every run: only the camera gives them parallax.
  const farIslands = [];
  for (let i = 0; i < 14; i += 1) {
    farIslands.push({
      x: hash(i, 3) * 3200 - 700,
      y: 40 + hash(i, 7) * 400,
      w: 90 + hash(i, 11) * 170,
      h: 22 + hash(i, 13) * 40,
      trees: 1 + Math.floor(hash(i, 17) * 4),
    });
  }
  const stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({ x: hash(i, 21) * VIEW.width, y: hash(i, 23) * VIEW.height * 0.75, r: hash(i, 29) * 1.5 + 0.4, tw: hash(i, 31) * 6.28 });
  }
  const clouds = [];
  for (let i = 0; i < 7; i += 1) {
    clouds.push({ x: hash(i, 37) * 2400, y: 30 + hash(i, 41) * 250, w: 120 + hash(i, 43) * 220, h: 22 + hash(i, 47) * 26, speed: 3 + hash(i, 53) * 5 });
  }

  function drawSky(camera, depth) {
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, '#091625');
    sky.addColorStop(0.45, '#173345');
    sky.addColorStop(0.78, '#2f5c60');
    sky.addColorStop(1, '#486f66');
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    // Stars, dimming with the camera's depth into the island.
    const starAlpha = Math.max(0, 0.75 - depth * 0.5);
    for (const s of stars) {
      const x = (s.x - camera.x * 0.05 + VIEW.width) % VIEW.width;
      const y = (s.y - camera.y * 0.08 + VIEW.height) % (VIEW.height * 0.8);
      g.globalAlpha = starAlpha * (0.45 + 0.55 * Math.sin(clock * 1.3 + s.tw) ** 2);
      g.fillStyle = '#dcefec';
      g.beginPath();
      g.arc(x, y, s.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // The far moon and its halo.
    const mx = VIEW.width - 190 - camera.x * 0.02;
    const my = 120 - camera.y * 0.03;
    const halo = g.createRadialGradient(mx, my, 10, mx, my, 150);
    halo.addColorStop(0, 'rgba(255,240,205,0.30)');
    halo.addColorStop(1, 'rgba(255,240,205,0)');
    g.fillStyle = halo;
    g.fillRect(mx - 160, my - 160, 320, 320);
    g.fillStyle = '#f6e9c6';
    g.beginPath();
    g.arc(mx, my, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(214,196,158,0.5)';
    g.beginPath();
    g.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
    g.arc(mx + 9, my + 8, 3.5, 0, Math.PI * 2);
    g.fill();

    // Distant islets, drawn as quiet silhouettes.
    for (const isle of farIslands) {
      const x = isle.x - camera.x * 0.22;
      const y = isle.y - camera.y * 0.14;
      if (x < -300 || x > VIEW.width + 300 || y > VIEW.height + 200) continue;
      g.globalAlpha = 0.15;
      g.fillStyle = '#93bdb2';
      g.beginPath();
      g.ellipse(x + isle.w / 2, y, isle.w / 2, isle.h * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(x + 2, y + isle.h * 0.12);
      g.quadraticCurveTo(x + isle.w * 0.42, y + isle.h * 0.75, x + isle.w * 0.52, y + isle.h * 1.85);
      g.quadraticCurveTo(x + isle.w * 0.6, y + isle.h * 0.75, x + isle.w - 2, y + isle.h * 0.12);
      g.closePath();
      g.fill();
      for (let t = 0; t < isle.trees; t += 1) {
        const tx = x + isle.w * (0.2 + 0.6 * hash(t, isle.x));
        g.beginPath();
        g.moveTo(tx, y - 2);
        g.lineTo(tx + 12, y - 34 - hash(t, isle.y) * 18);
        g.lineTo(tx + 24, y - 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;

    // Slow clouds, barely there.
    for (const c of clouds) {
      const x = ((c.x + clock * c.speed - camera.x * 0.1) % 2400 + 2400) % 2400 - 500;
      const y = c.y - camera.y * 0.06;
      g.globalAlpha = 0.055;
      g.fillStyle = '#f4efe0';
      g.beginPath();
      g.ellipse(x, y, c.w * 0.5, c.h * 0.5, 0, 0, Math.PI * 2);
      g.ellipse(x + c.w * 0.22, y - c.h * 0.25, c.w * 0.38, c.h * 0.62, 0, 0, Math.PI * 2);
      g.ellipse(x - c.w * 0.26, y + c.h * 0.1, c.w * 0.3, c.h * 0.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;

    // Darkness pooling as the camera goes under the crown.
    if (depth > 0.5) {
      g.fillStyle = `rgba(7,12,16,${Math.min(0.72, (depth - 0.5) * 0.55)})`;
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  function drawSod(x, y, sx, sy, size, scale) {
    const block = BLOCKS[GRASS];
    g.fillStyle = block.base;
    g.fillRect(sx, sy, size, size);
    g.fillStyle = block.speck;
    for (let i = 0; i < 3; i += 1) {
      const px = sx + hash(x, y, i + 1) * (size - 4) + 2;
      const py = sy + 8 + hash(x, y, i + 4) * (size - 12);
      g.fillRect(px, py, 2.5, 2.5);
    }
    g.fillStyle = block.cap;
    g.fillRect(sx, sy, size, Math.max(3, 9 * scale));
    g.fillStyle = block.capDark;
    g.fillRect(sx, sy + Math.max(3, 9 * scale) - 2, size, 2);
    // Blades lean out over the air, and the odd pale flower.
    const above = hash(x, y, 9);
    for (let b = 0; b < 3; b += 1) {
      const bx = sx + 5 + b * (size / 3.4) + above * 3;
      const bh = 4 + hash(x, y, b + 12) * 7;
      g.strokeStyle = block.cap;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(bx, sy + 1);
      g.quadraticCurveTo(bx + 2, sy - bh * 0.6, bx + (b - 1) * 3, sy - bh);
      g.stroke();
    }
    if (above > 0.93) {
      g.fillStyle = '#f4e6b8';
      g.beginPath();
      g.arc(sx + size * 0.34, sy - 5, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawSoil(x, y, sx, sy, size, regrown, age, openAbove) {
    const block = BLOCKS[SOIL];
    g.fillStyle = block.base;
    g.fillRect(sx, sy, size, size);
    g.fillStyle = block.dark;
    g.fillRect(sx, sy + size - 3, size, 1);
    g.fillStyle = block.speck;
    for (let i = 0; i < 4; i += 1) {
      const px = sx + hash(x, y, i + 2) * (size - 4) + 2;
      const py = sy + hash(x, y, i + 7) * (size - 4) + 2;
      g.fillRect(px, py, 2 + hash(x, y, i) * 2, 2);
    }
    // Strata and the odd root thread give the deep earth something to read.
    if (y % 6 === 0) {
      g.fillStyle = 'rgba(58,38,24,0.4)';
      g.fillRect(sx, sy + 3, size, 2);
    }
    if (hash(x, y, 77) > 0.93) {
      g.strokeStyle = 'rgba(56,36,22,0.6)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(sx + size * hash(x, y, 79), sy);
      g.quadraticCurveTo(sx + size * 0.3, sy + size * 0.55, sx + size * hash(x, y, 83), sy + size);
      g.stroke();
    }
    if (hash(x, y, 15) > 0.86) {
      g.strokeStyle = 'rgba(70,48,32,0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(sx + 6, sy + size * 0.5);
      g.lineTo(sx + size - 7, sy + size * 0.5 + 4);
      g.stroke();
    }
    // Soil the land has closed again keeps a mossy tint, so a healed tunnel reads as healed.
    if (regrown) {
      g.fillStyle = 'rgba(110,150,74,0.55)';
      if (hash(x, y, 23) > 0.35) g.fillRect(sx + 2, sy + 2, size - 4, 2.5);
      for (let i = 0; i < 3; i += 1) {
        const px = sx + 3 + hash(x, y, i + 31) * (size - 7);
        const py = sy + 4 + hash(x, y, i + 41) * (size - 8);
        g.beginPath();
        g.arc(px, py, 1.3 + hash(x, y, i) * 1.4, 0, Math.PI * 2);
        g.fill();
      }
      // A healed cell with air above it wears a green crown, the land taking the tunnel back.
      if (openAbove) {
        g.fillStyle = '#5f9e4f';
        g.fillRect(sx, sy, size, Math.max(2.5, size * 0.13));
        g.strokeStyle = 'rgba(140,200,110,0.9)';
        g.lineWidth = 1.6;
        for (let b = 0; b < 2; b += 1) {
          const bx = sx + 6 + hash(x, y, b + 51) * (size - 12);
          const bh = 3 + hash(x, y, b + 53) * 5;
          g.beginPath();
          g.moveTo(bx, sy + 1);
          g.quadraticCurveTo(bx + 2, sy - bh * 0.6, bx + (b ? 3 : -3), sy - bh);
          g.stroke();
        }
      } else if (age > 0 && age < 1.4) {
        // Just healed: a couple of shoots still pushing through.
        g.strokeStyle = 'rgba(150,205,110,0.8)';
        g.lineWidth = 1.5;
        for (let b = 0; b < 2; b += 1) {
          const bx = sx + 6 + hash(x, y, b + 55) * (size - 12);
          g.beginPath();
          g.moveTo(bx, sy + size - 4);
          g.lineTo(bx + (b ? 3 : -3), sy + 4);
          g.stroke();
        }
      }
    }
  }

  function drawClay(x, y, sx, sy, size) {
    const block = BLOCKS[CLAY];
    g.fillStyle = block.base;
    g.fillRect(sx, sy, size, size);
    g.fillStyle = block.dark;
    g.fillRect(sx, sy + size * 0.31, size, 3);
    g.fillRect(sx, sy + size * 0.69, size, 2);
    g.fillStyle = block.speck;
    for (let i = 0; i < 3; i += 1) {
      g.fillRect(sx + 4 + hash(x, y, i + 3) * (size - 10), sy + 4 + hash(x, y, i + 5) * (size - 10), 3, 2);
    }
  }

  function drawStone(x, y, sx, sy, size) {
    const block = BLOCKS[STONE];
    g.fillStyle = block.base;
    g.fillRect(sx, sy, size, size);
    g.fillStyle = block.speck;
    g.fillRect(sx + 3, sy + 3, size - 6, 2);
    g.strokeStyle = block.dark;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(sx + size * (0.2 + hash(x, y, 2) * 0.2), sy + 4);
    g.lineTo(sx + size * (0.5 + hash(x, y, 3) * 0.2), sy + size * 0.55);
    g.lineTo(sx + size * (0.3 + hash(x, y, 4) * 0.3), sy + size - 4);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(sx + 2, sy + 2, size - 4, 1);
  }

  function drawSeedBlock(x, y, sx, sy, size) {
    g.fillStyle = '#4a3423';
    g.fillRect(sx, sy, size, size);
    g.fillStyle = '#3a2819';
    g.fillRect(sx + 3, sy + 3, size - 6, size - 6);
    const pulse = 0.75 + 0.25 * Math.sin(clock * 3 + x);
    g.save();
    g.shadowColor = 'rgba(255,209,102,0.9)';
    g.shadowBlur = 18 * pulse;
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.ellipse(sx + size / 2, sy + size / 2, 6.5, 8.5, -0.35, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff0bd';
    g.beginPath();
    g.ellipse(sx + size / 2 - 2, sy + size / 2 - 3, 2.2, 3.2, -0.35, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = `rgba(255,209,102,${0.25 * pulse})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(sx + 4, sy + size - 5);
    g.quadraticCurveTo(sx + 12, sy + size - 12, sx + size - 4, sy + size - 6);
    g.stroke();
  }

  function drawEmber(x, y, sx, sy, size) {
    const block = BLOCKS[EMBER];
    g.fillStyle = block.base;
    g.fillRect(sx, sy, size, size);
    const pulse = 0.6 + 0.4 * Math.sin(clock * 2 + x * 1.7);
    g.save();
    g.shadowColor = 'rgba(255,106,48,0.8)';
    g.shadowBlur = 12 * pulse;
    g.fillStyle = '#f2622f';
    g.beginPath();
    g.moveTo(sx + 3, sy + size * 0.7);
    g.lineTo(sx + size * 0.4, sy + size * 0.32);
    g.lineTo(sx + size * 0.5, sy + size * 0.6);
    g.lineTo(sx + size * 0.78, sy + size * 0.2);
    g.lineTo(sx + size - 3, sy + size * 0.75);
    g.lineTo(sx + size * 0.45, sy + size - 4);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.arc(sx + size * 0.42, sy + size * 0.62, 2.4, 0, Math.PI * 2);
    g.arc(sx + size * 0.64, sy + size * 0.5, 1.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function drawTiles(game, effects) {
    const { world, camera } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const cellIndex = y * world.width + x;
        const age = world.state.fresh[cellIndex];
        const regrown = world.state.regrown[cellIndex] === 1;
        const scale = age > 0 ? Math.min(1, 0.5 + age * 2.4) : 1;
        const size = TILE * scale;
        const sx = Math.round(x * TILE - camera.x + (TILE - size) / 2);
        const sy = Math.round(y * TILE - camera.y + (TILE - size) / 2);
        g.save();
        if (scale < 1) g.globalAlpha = Math.min(1, 0.45 + age * 2);
        if (id === GRASS) drawSod(x, y, sx, sy, size, scale);
        else if (id === SOIL) drawSoil(x, y, sx, sy, size, regrown, age, world.get(x, y - 1) === AIR);
        else if (id === CLAY) drawClay(x, y, sx, sy, size);
        else if (id === STONE) drawStone(x, y, sx, sy, size);
        else if (id === SEED) drawSeedBlock(x, y, sx, sy, size);
        else if (id === EMBER) drawEmber(x, y, sx, sy, size);
        // Deeper earth sits in its own shadow.
        const depth = y - world.state.surface[x];
        if (depth > 8) {
          g.fillStyle = `rgba(5,10,12,${Math.min(0.26, (depth - 8) * 0.008)})`;
          g.fillRect(sx, sy, size, size);
        }
        g.restore();
        if (id === EMBER && effects) effects.ember(x, y);
      }
    }
  }

  /** The inside of the island: dark packed earth behind every open cell below the crown. */
  function drawCaveBackdrop(game) {
    const { world, camera } = game;
    const x0 = Math.max(0, Math.floor(camera.x / TILE));
    const y0 = Math.max(0, Math.floor(camera.y / TILE));
    const x1 = Math.min(world.width - 1, Math.ceil((camera.x + VIEW.width) / TILE));
    const y1 = Math.min(world.height - 1, Math.ceil((camera.y + VIEW.height) / TILE));
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) !== AIR) continue;
        const top = world.state.surface[x];
        const bottom = world.state.bottom[x];
        if (y <= top || y > bottom) continue;
        const sx = x * TILE - camera.x;
        const sy = y * TILE - camera.y;
        const depth = y - top;
        g.fillStyle = '#33251b';
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = '#2a1d15';
        if (hash(x, y, 61) > 0.45) g.fillRect(sx + hash(x, y, 63) * 26, sy + hash(x, y, 67) * 26, 2, 2);
        g.fillStyle = `rgba(0,0,0,${Math.min(0.4, depth * 0.014)})`;
        g.fillRect(sx, sy, TILE, TILE);
      }
    }
  }

  function drawShrine(game) {
    const s = game.world.state.shrine;
    const cx = (s.x + 0.5) * TILE - game.camera.x;
    const cy = (s.y + 1) * TILE - game.camera.y;
    if (cx < -260 || cx > VIEW.width + 260) return;
    const bloom = game.run.bloom;

    // The Heart Tree, only once the land wakes.
    if (bloom > 0) {
      const grow = Math.min(1, bloom * 1.6);
      g.save();
      g.translate(cx, cy);
      g.globalAlpha = Math.min(1, bloom * 2);
      g.shadowColor = 'rgba(160,240,170,0.7)';
      g.shadowBlur = 30;
      g.strokeStyle = '#6b4a32';
      g.lineWidth = 12 * grow;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-6 * grow, -110 * grow, 8 * grow, -190 * grow);
      g.stroke();
      g.lineWidth = 6 * grow;
      for (let b = 0; b < 5; b += 1) {
        const a = -Math.PI / 2 + (b - 2) * 0.38;
        g.beginPath();
        g.moveTo(6 * grow, -150 * grow);
        g.quadraticCurveTo(Math.cos(a) * 80 * grow, -190 * grow, Math.cos(a) * 128 * grow, -220 * grow + Math.sin(a) * 30);
        g.stroke();
      }
      const leaves = 26;
      for (let i = 0; i < leaves; i += 1) {
        const a = (i / leaves) * Math.PI * 2;
        const r = (40 + hash(i, 5) * 95) * grow;
        const lx = Math.cos(a) * r;
        const ly = -208 * grow + Math.sin(a) * r * 0.55 + Math.sin(clock * 1.5 + i) * 3;
        g.fillStyle = i % 4 === 0 ? '#e8ffb0' : i % 4 === 1 ? '#9fe07a' : '#63c88c';
        g.globalAlpha = Math.min(1, bloom * 2) * 0.9;
        g.beginPath();
        g.arc(lx, ly, (4 + hash(i, 9) * 7) * grow, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    // Two posts, a hanging bowl, and the seeds already given.
    g.save();
    g.fillStyle = '#5b6469';
    g.fillRect(cx - 46, cy - 74, 12, 74);
    g.fillRect(cx + 34, cy - 74, 12, 74);
    g.fillStyle = '#6d777c';
    g.fillRect(cx - 50, cy - 82, 20, 8);
    g.fillRect(cx + 30, cy - 82, 20, 8);
    g.fillStyle = '#7b6a50';
    g.fillRect(cx - 38, cy - 88, 76, 7);
    g.strokeStyle = 'rgba(120,180,120,0.65)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx - 40, cy - 84);
    g.quadraticCurveTo(cx - 30, cy - 50, cx - 22, cy - 30);
    g.moveTo(cx + 40, cy - 84);
    g.quadraticCurveTo(cx + 26, cy - 52, cx + 30, cy - 26);
    g.stroke();
    // The bowl.
    g.fillStyle = '#4d4136';
    g.beginPath();
    g.ellipse(cx, cy - 40, 26, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2f3a2c';
    g.beginPath();
    g.ellipse(cx, cy - 42, 21, 7.5, 0, 0, Math.PI * 2);
    g.fill();
    const glow = 0.5 + 0.5 * Math.sin(clock * 2.2) + game.run.delivered * 0.2;
    g.shadowColor = 'rgba(180,255,190,0.9)';
    g.shadowBlur = 22;
    g.fillStyle = `rgba(150,240,170,${Math.min(1, 0.55 + glow * 0.25)})`;
    g.beginPath();
    g.ellipse(cx, cy - 42, 15, 4.5, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();

    // A seed-pip floating above the bowl for each seed the shrine holds.
    for (let i = 0; i < game.run.delivered; i += 1) {
      const angle = clock * 0.6 + (i / SEEDS) * Math.PI * 2;
      const px = cx + Math.cos(angle) * 22;
      const py = cy - 66 + Math.sin(angle) * 7;
      g.fillStyle = '#ffe39a';
      g.shadowColor = 'rgba(255,209,102,0.9)';
      g.shadowBlur = 12;
      g.beginPath();
      g.ellipse(px, py, 3.6, 5, -0.3, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const px = (b.x + PLAYER.width / 2) * TILE - game.camera.x;
    const py = (b.y + PLAYER.height) * TILE - game.camera.y;
    const bob = b.onGround ? Math.sin(b.step * 5.6) * 2.2 : 0;
    const squash = b.onGround ? 1 : b.vy < 0 ? 1.06 : 0.96;

    g.save();
    g.translate(px, py + bob);
    g.scale(b.facing, 1);

    if (b.onGround) {
      g.fillStyle = 'rgba(0,0,0,0.22)';
      g.beginPath();
      g.ellipse(0, 1, 15, 4.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    const bodyGradient = g.createLinearGradient(0, -46, 0, 0);
    bodyGradient.addColorStop(0, '#d8f5cf');
    bodyGradient.addColorStop(0.6, '#a9dfa0');
    bodyGradient.addColorStop(1, '#78bd78');
    g.save();
    g.scale(1, squash);
    g.fillStyle = bodyGradient;
    g.strokeStyle = '#487a4a';
    g.lineWidth = 2;
    roundRect(g, -11, -40, 22, 36, 11);
    g.fill();
    g.stroke();

    // A leaf sprout.
    g.strokeStyle = '#4f8f4a';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(0, -39);
    g.quadraticCurveTo(2, -48, 1, -54);
    g.stroke();
    g.fillStyle = '#7fce5c';
    g.beginPath();
    g.ellipse(-6, -52, 6, 3.4, -0.5, 0, Math.PI * 2);
    g.ellipse(8, -55, 6, 3.2, 0.6, 0, Math.PI * 2);
    g.fill();

    // Eyes and a small mouth, blinking now and then.
    const blink = Math.sin(clock * 0.9) > 0.985 ? 0.2 : 1;
    g.fillStyle = '#20362c';
    g.beginPath();
    g.ellipse(-4.5, -28, 2.2, 3.2 * blink, 0, 0, Math.PI * 2);
    g.ellipse(5, -28, 2.2, 3.2 * blink, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(40,62,48,0.8)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(0, -22, 3.4, 0.15, Math.PI - 0.15);
    g.stroke();

    // The satchel, bright when it carries found seeds.
    const carrying = game.run.seedsFound - game.run.delivered;
    g.fillStyle = '#7b5636';
    g.strokeStyle = '#573a24';
    roundRect(g, -16, -22, 10, 11, 3);
    g.fill();
    g.stroke();
    if (carrying > 0) {
      g.shadowColor = 'rgba(255,209,102,0.95)';
      g.shadowBlur = 12;
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.ellipse(-11, -18, 2.6, 3.6, -0.3, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }

    // Feet.
    const stride = b.onGround ? Math.sin(b.step * 5.6) * 3 : 0;
    g.fillStyle = '#5f9c5f';
    g.beginPath();
    g.ellipse(-5 + stride, -2, 5, 3, 0, 0, Math.PI * 2);
    g.ellipse(6 - stride, -2, 5, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.restore();
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    const id = game.world.get(cell.x, cell.y);
    if (id === AIR) return;
    const sx = cell.x * TILE - game.camera.x;
    const sy = cell.y * TILE - game.camera.y;
    const reachable = game.player.reaches(cell.x, cell.y);
    g.strokeStyle = reachable ? 'rgba(255,242,196,0.95)' : 'rgba(255,255,255,0.25)';
    g.lineWidth = 2;
    const len = 8;
    g.beginPath();
    g.moveTo(sx + 1, sy + 1 + len); g.lineTo(sx + 1, sy + 1); g.lineTo(sx + 1 + len, sy + 1);
    g.moveTo(sx + TILE - 1 - len, sy + 1); g.lineTo(sx + TILE - 1, sy + 1); g.lineTo(sx + TILE - 1, sy + 1 + len);
    g.moveTo(sx + TILE - 1, sy + TILE - 1 - len); g.lineTo(sx + TILE - 1, sy + TILE - 1); g.lineTo(sx + TILE - 1 - len, sy + TILE - 1);
    g.moveTo(sx + 1 + len, sy + TILE - 1); g.lineTo(sx + 1, sy + TILE - 1); g.lineTo(sx + 1, sy + TILE - 1 - len);
    g.stroke();
    if (id === EMBER) {
      g.fillStyle = 'rgba(255,120,60,0.9)';
      g.font = `bold 12px ${FONT}`;
      g.textAlign = 'center';
      g.fillText('EMBER', sx + TILE / 2, sy - 6);
    }
  }

  function panel(x, y, w, h, radius = 14) {
    g.fillStyle = 'rgba(9,20,22,0.68)';
    roundRect(g, x, y, w, h, radius);
    g.fill();
    g.strokeStyle = 'rgba(190,220,190,0.16)';
    g.lineWidth = 1;
    g.stroke();
  }

  /** A centred row of keycaps each with a little label, correctly spaced. */
  function keyRow(pairs, centerX, baseline) {
    let total = 0;
    for (const [key, label] of pairs) {
      g.font = `bold 13px ${FONT}`;
      total += Math.max(24, g.measureText(key).width + 14) + 8;
      g.font = `12px ${FONT}`;
      total += g.measureText(label).width + 20;
    }
    let x = centerX - total / 2;
    for (const [key, label] of pairs) {
      const keyWidth = keycap(x, baseline, key);
      x += keyWidth + 8;
      g.font = `12px ${FONT}`;
      g.fillStyle = 'rgba(232,241,222,0.72)';
      g.textAlign = 'left';
      g.fillText(label, x, baseline);
      x += g.measureText(label).width + 20;
    }
  }

  function keycap(x, y, label, color = '#f4ecd8') {
    g.font = `bold 13px ${FONT}`;
    const w = Math.max(24, g.measureText(label).width + 14);
    g.fillStyle = 'rgba(240,235,215,0.1)';
    roundRect(g, x, y - 16, w, 22, 5);
    g.fill();
    g.strokeStyle = 'rgba(240,235,215,0.28)';
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(label, x + w / 2, y);
    return w;
  }

  function drawSeedPips(game) {
    const found = game.run.seedsFound;
    const given = game.run.delivered;
    for (let i = 0; i < SEEDS; i += 1) {
      const x = 36 + i * 24;
      const y = 66;
      g.beginPath();
      g.ellipse(x, y, 5.5, 7.5, -0.3, 0, Math.PI * 2);
      if (i < given) {
        g.fillStyle = '#8be08a';
        g.shadowColor = 'rgba(139,224,138,0.9)';
        g.shadowBlur = 9;
        g.fill();
        g.shadowBlur = 0;
      } else if (i < found) {
        g.fillStyle = '#ffd166';
        g.shadowColor = 'rgba(255,209,102,0.85)';
        g.shadowBlur = 10;
        g.fill();
        g.shadowBlur = 0;
      } else {
        g.strokeStyle = 'rgba(220,230,210,0.34)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
  }

  function drawLifeBar(game) {
    const life = game.life();
    const x = VIEW.width - 246;
    const y = 28;
    g.textAlign = 'left';
    g.font = `bold 11px ${FONT}`;
    g.fillStyle = 'rgba(226,240,220,0.72)';
    g.fillText("THE LAND'S LIFE", x, y - 2);
    g.fillStyle = 'rgba(9,20,22,0.66)';
    roundRect(g, x, y + 6, 214, 14, 7);
    g.fill();
    const width = Math.max(6, (214 * life) / 100);
    const bar = g.createLinearGradient(x, 0, x + 214, 0);
    bar.addColorStop(0, '#5fae6a');
    bar.addColorStop(1, '#c8ef8a');
    g.fillStyle = bar;
    g.shadowColor = 'rgba(150,230,140,0.5)';
    g.shadowBlur = 8;
    roundRect(g, x, y + 6, width, 14, 7);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#f3f7e8';
    g.font = `bold 12px ${FONT}`;
    g.textAlign = 'right';
    g.fillText(`${life}%`, x + 214, y - 2);
    g.textAlign = 'left';
  }

  function drawHud(game, mouse) {
    const { run } = game;
    // Title, the six seed pips and the clock.
    panel(18, 16, 256, 96, 14);
    g.fillStyle = '#f4ecd8';
    g.font = `bold 15px ${FONT}`;
    g.textAlign = 'left';
    g.fillText('TANAH HIDUP', 34, 39);
    drawSeedPips(game);
    g.fillStyle = '#f4ecd8';
    g.font = `bold 15px ${FONT}`;
    g.fillText(`${run.delivered} / ${SEEDS}`, 190, 72);
    g.fillStyle = 'rgba(214,232,208,0.8)';
    g.font = `13px ${FONT}`;
    g.fillText(`TIME  ${formatTime(run.time)}`, 34, 100);
    g.fillStyle = 'rgba(214,232,208,0.45)';
    g.font = `10px ${FONT}`;
    g.fillText(`found ${run.seedsFound}`, 176, 100);

    drawLifeBar(game);

    // The hotbar.
    const slotSize = 58;
    const total = HOTBAR.length * (slotSize + 10) - 10;
    const hx = VIEW.width / 2 - total / 2;
    const hy = VIEW.height - 82;
    panel(hx - 12, hy - 12, total + 24, 86, 16);
    HOTBAR.forEach((id, i) => {
      const x = hx + i * (slotSize + 10);
      const selected = i === run.slot;
      g.fillStyle = selected ? 'rgba(255,240,190,0.16)' : 'rgba(0,0,0,0.22)';
      roundRect(g, x, hy, slotSize, slotSize, 9);
      g.fill();
      g.strokeStyle = selected ? '#ffe9a8' : 'rgba(230,240,220,0.18)';
      g.lineWidth = selected ? 2.5 : 1.5;
      g.stroke();
      // A little block swatch.
      const swatch = 26;
      const bx = x + (slotSize - swatch) / 2;
      const by = hy + 8;
      const block = BLOCKS[id];
      g.fillStyle = block.base;
      g.fillRect(bx, by, swatch, swatch);
      if (id === GRASS || id === SOIL) {
        g.fillStyle = '#7d573b';
        for (let s = 0; s < 3; s += 1) g.fillRect(bx + 4 + ((s * 9) % 18), by + 8 + ((s * 7) % 14), 3, 3);
      } else if (id === CLAY) {
        g.fillStyle = block.dark;
        g.fillRect(bx, by + 8, swatch, 3);
        g.fillRect(bx, by + 18, swatch, 2);
      } else {
        g.fillStyle = block.dark;
        g.fillRect(bx, by + 12, swatch, 3);
        g.fillStyle = block.speck;
        g.fillRect(bx + 5, by + 5, swatch - 10, 2);
      }
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 2;
      g.strokeRect(bx, by, swatch, swatch);
      g.fillStyle = '#f4ecd8';
      g.font = `bold 14px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(String(run.carried[id]), x + 6, hy + slotSize - 8);
      g.fillStyle = 'rgba(214,232,208,0.55)';
      g.font = `10px ${FONT}`;
      g.textAlign = 'right';
      g.fillText(String(i + 1), x + slotSize - 6, hy + 15);
    });
    g.textAlign = 'center';
    g.fillStyle = 'rgba(226,240,220,0.55)';
    g.font = `11px ${FONT}`;
    g.fillText(renderBlockName(run.slot), VIEW.width / 2, hy + 66);

    // Controls, until the keeper has had a moment to learn them.
    if (run.time < 20) {
      const alpha = run.time < 16 ? 1 : (20 - run.time) / 4;
      g.globalAlpha = alpha;
      panel(18, VIEW.height - 104, 500, 70, 12);
      keyRow([
        ['A / D', 'walk'], ['W', 'jump'], ['LMB', 'dig'], ['RMB', 'place'], ['1-3', 'blocks'],
      ], 268, VIEW.height - 72);
      g.textAlign = 'left';
      g.fillStyle = 'rgba(226,240,220,0.66)';
      g.font = `12px ${FONT}`;
      g.fillText('Living soil heals shut — line tunnels with clay or stone.', 32, VIEW.height - 44);
      g.globalAlpha = 1;
    }

    // A message from the land.
    if (run.message && run.messageTime > 0) {
      const alpha = Math.min(1, run.messageTime * 1.6);
      g.globalAlpha = alpha;
      g.textAlign = 'center';
      g.font = `bold 21px ${FONT}`;
      g.fillStyle = 'rgba(8,18,20,0.62)';
      const width = g.measureText(run.message).width + 44;
      roundRect(g, VIEW.width / 2 - width / 2, 118, width, 40, 20);
      g.fill();
      g.fillStyle = '#ffeab0';
      g.fillText(run.message, VIEW.width / 2, 145);
      g.globalAlpha = 1;
    }

    drawCompass(game);

    // The aiming brackets, last so they read over everything.
    drawAim(game, mouse);
  }

  function drawCompass(game) {
    const seed = game.nearestSeed?.();
    if (!seed) return;
    const b = game.player.body;
    const dx = seed.x + 0.5 - (b.x + 0.36);
    const dy = seed.y + 0.5 - (b.y + 0.78);
    const distance = Math.hypot(dx, dy);
    if (distance < 3) return;
    const angle = Math.atan2(dy, dx);
    const radius = 250;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    let x = cx + Math.cos(angle) * radius;
    let y = cy + Math.sin(angle) * radius;
    x = Math.max(46, Math.min(VIEW.width - 46, x));
    y = Math.max(120, Math.min(VIEW.height - 140, y));
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = 'rgba(255,209,102,0.82)';
    g.shadowColor = 'rgba(255,209,102,0.85)';
    g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(12, 0);
    g.lineTo(-6, -6);
    g.lineTo(-2, 0);
    g.lineTo(-6, 6);
    g.closePath();
    g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,232,170,0.8)';
    g.font = `bold 11px ${FONT}`;
    g.textAlign = 'center';
    g.fillText(`${Math.round(distance)} m`, x, y + 22);
  }

  function card(lines, options = {}) {
    g.fillStyle = `rgba(7,14,16,${options.dim ?? 0.62})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    if (options.title) {
      const w = 780;
      panel(VIEW.width / 2 - w / 2, options.tall ? 150 : 176, w, options.tall ? 500 : 392, 22);
    }
    g.textAlign = 'center';
    for (const line of lines) {
      g.font = line.font;
      g.fillStyle = line.color ?? '#f6efdd';
      if (line.shadow) {
        g.shadowColor = line.shadow;
        g.shadowBlur = 24;
      }
      g.fillText(line.text, line.x ?? VIEW.width / 2, line.y);
      g.shadowBlur = 0;
    }
    g.textAlign = 'left';
  }

  function drawTitle(game, best) {
    const shade = g.createLinearGradient(0, 0, 0, VIEW.height * 0.72);
    shade.addColorStop(0, 'rgba(4,10,12,0.62)');
    shade.addColorStop(0.55, 'rgba(4,10,12,0.34)');
    shade.addColorStop(1, 'rgba(4,10,12,0.12)');
    g.fillStyle = shade;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    g.font = `bold 82px ${SERIF}`;
    g.fillStyle = '#f7eed4';
    g.shadowColor = 'rgba(255,209,102,0.35)';
    g.shadowBlur = 26;
    g.fillText('TANAH', VIEW.width / 2, 150);
    g.fillStyle = '#ffd166';
    g.fillText('HIDUP', VIEW.width / 2, 232);
    g.shadowBlur = 0;
    g.font = `italic 22px ${SERIF}`;
    g.fillStyle = '#cfe4c8';
    g.fillText('the living land', VIEW.width / 2, 270);

    g.font = `18px ${FONT}`;
    g.fillStyle = '#eaf2e0';
    g.fillText('A floating island whose soil heals every wound you dig.', VIEW.width / 2, 322);
    g.font = `15px ${FONT}`;
    g.fillStyle = 'rgba(226,240,220,0.78)';
    g.fillText('Find the six old seeds, shore your tunnels with clay and stone,', VIEW.width / 2, 352);
    g.fillText('and carry them to the Heart Shrine on the crown.', VIEW.width / 2, 374);

    g.font = `bold 23px ${FONT}`;
    g.fillStyle = '#ffe9a8';
    g.shadowColor = 'rgba(255,209,102,0.6)';
    g.shadowBlur = 16;
    g.fillText('Press Space or click to wake the land', VIEW.width / 2, 422);
    g.shadowBlur = 0;
    if (best > 0) {
      g.font = `14px ${FONT}`;
      g.fillStyle = 'rgba(226,240,220,0.62)';
      g.fillText(`Best walk  ${formatTime(best)}`, VIEW.width / 2, 450);
    }

    // Controls on a quiet strip, leaving the island in view.
    g.fillStyle = 'rgba(4,10,12,0.5)';
    g.fillRect(0, VIEW.height - 56, VIEW.width, 56);
    keyRow([
      ['A / D', 'walk'], ['W', 'jump'], ['LMB', 'dig'], ['RMB', 'place'], ['1-3', 'blocks'],
    ], VIEW.width / 2, VIEW.height - 20);
    g.textAlign = 'left';
  }

  function drawPause(game) {
    drawHud(game, { x: VIEW.width / 2, y: VIEW.height / 2 });
    card([
      { text: 'PAUSED', font: `bold 54px ${SERIF}`, y: 330, color: '#f6efdd' },
      { text: 'The island waits.', font: `18px ${SERIF}`, y: 372, color: '#cfe4c8' },
      { text: 'P, Esc or Space to go on', font: `bold 20px ${FONT}`, y: 430, color: '#ffe9a8' },
    ]);
  }

  function drawWin(game, best) {
    const stats = `${game.run.dug} blocks dug · ${game.run.placed} placed`;
    g.fillStyle = 'rgba(4,10,12,0.30)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    g.font = `bold 50px ${SERIF}`;
    g.fillStyle = '#e9ffcb';
    g.shadowColor = 'rgba(150,240,150,0.55)';
    g.shadowBlur = 26;
    g.fillText('THE LAND BREATHES', VIEW.width / 2, 116);
    g.shadowBlur = 0;
    g.font = `18px ${FONT}`;
    g.fillStyle = '#e6efdd';
    g.fillText('All six seeds are planted in the Heart Shrine.', VIEW.width / 2, 152);

    panel(VIEW.width / 2 - 340, VIEW.height - 142, 680, 118, 18);
    g.textAlign = 'center';
    g.font = `bold 28px ${FONT}`;
    g.fillStyle = '#ffd166';
    g.fillText(`TIME  ${formatTime(game.run.winTime)}`, VIEW.width / 2, VIEW.height - 96);
    g.font = `14px ${FONT}`;
    g.fillStyle = 'rgba(226,240,220,0.7)';
    g.fillText(stats + (best > 0 ? `  ·  best ${formatTime(best)}` : ''), VIEW.width / 2, VIEW.height - 66);
    g.font = `bold 19px ${FONT}`;
    g.fillStyle = '#ffe9a8';
    g.fillText('Space or click to walk a new island', VIEW.width / 2, VIEW.height - 36);
    g.textAlign = 'left';
  }

  function drawLost(game) {
    card([
      { text: 'THE LAND KEEPS YOU', font: `bold 50px ${SERIF}`, y: 300, color: '#f4c9a8', shadow: 'rgba(242,98,47,0.4)' },
      { text: game.run.reason || 'The island closes over you.', font: `19px ${FONT}`, y: 348, color: '#e6efdd' },
      { text: `${game.run.delivered} of ${SEEDS} seeds planted · ${formatTime(game.run.time)}`, font: `bold 26px ${FONT}`, y: 416, color: '#ffd166' },
      { text: game.run.seedsFound > game.run.delivered ? 'The seeds you carried are lost with you.' : 'Dig with a way back in mind.', font: `15px ${FONT}`, y: 450, color: 'rgba(226,240,220,0.7)' },
      { text: 'Space or click to try again', font: `bold 20px ${FONT}`, y: 520, color: '#ffe9a8' },
    ], { dim: 0.6, title: true });
  }

  function renderBlockName(slot) {
    const id = HOTBAR[slot];
    return id ? BLOCKS[id].name : '';
  }

  /** Paint the whole frame for `game` in its mode; `best` is the best time kept (0 for none). */
  function draw(game, mouse, best, effects) {
    clock = performance.now() / 1000;
    const depth = (game.camera.y / TILE - 18) / 30;
    g.save();
    if (effects && effects.shake > 0) {
      g.translate((Math.random() - 0.5) * effects.shake, (Math.random() - 0.5) * effects.shake);
    }
    drawSky(game.camera, depth);
    drawCaveBackdrop(game);
    drawTiles(game, effects);

    // The keeper carries a little warmth into the dark.
    const kx = (game.player.body.x + PLAYER.width / 2) * TILE - game.camera.x;
    const ky = (game.player.body.y + PLAYER.height / 2) * TILE - game.camera.y;
    const warmth = g.createRadialGradient(kx, ky, 12, kx, ky, 240);
    warmth.addColorStop(0, 'rgba(255,226,150,0.13)');
    warmth.addColorStop(1, 'rgba(255,226,150,0)');
    g.fillStyle = warmth;
    g.fillRect(kx - 240, ky - 240, 480, 480);

    drawShrine(game);
    drawPlayer(game);
    if (effects) {
      effects.draw(g, game.camera, TILE);
    }
    g.restore();

    // A soft vignette over the world, under the HUD.
    const vignette = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.86);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(3,8,10,0.42)');
    g.fillStyle = vignette;
    g.fillRect(0, 0, VIEW.width, VIEW.height);

    const { run } = game;
    if (run.mode === MODE_PLAY) drawHud(game, mouse);
    else if (run.mode === MODE_TITLE) drawTitle(game, best);
    else if (run.mode === MODE_PAUSED) drawPause(game);
    else if (run.mode === MODE_WON) drawWin(game, best);
    else if (run.mode === MODE_LOST) drawLost(game);
  }

  return { draw };
}
