// The island's little weather: dust when a block breaks, green motes when the loam heals over, gold
// sparks when a seed comes free, petals when the shrine drinks one, and a short screen shake when
// something hurts. Pure canvas shapes, in world tiles, drawn over the camera.
const GRAVITY = 18;

export function createEffects() {
  const particles = [];
  const texts = [];
  let shake = 0;
  let shakeTime = 0;

  function spawn(x, y, vx, vy, life, size, color, gravity = GRAVITY, shape = 'square') {
    if (particles.length > 420) particles.shift();
    particles.push({ x, y, vx, vy, life, max: life, size, color, gravity, shape });
  }

  /** Dust and crumbs where a block was dug. */
  function dig(x, y, color) {
    for (let i = 0; i < 9; i += 1) {
      spawn(x + 0.5, y + 0.5, (Math.random() - 0.5) * 5, -Math.random() * 4, 0.4 + Math.random() * 0.4, 2 + Math.random() * 3, color);
    }
  }

  /** Green motes rising from a cell the loam has just closed. */
  function heal(x, y) {
    for (let i = 0; i < 3; i += 1) {
      spawn(x + Math.random(), y + 0.4, (Math.random() - 0.5) * 0.8, -0.7 - Math.random() * 0.8, 0.9 + Math.random() * 0.7, 2 + Math.random() * 2, i === 0 ? '#a8e06a' : '#7fce5c', -1.5, 'dot');
    }
  }

  /** A seed lifting free of the earth. */
  function seed(x, y) {
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2;
      spawn(x + 0.5, y + 0.5, Math.cos(angle) * 3.4, Math.sin(angle) * 3.4, 0.5 + Math.random() * 0.5, 2 + Math.random() * 3, '#ffd166', 2, 'dot');
    }
    spawn(x + 0.5, y + 0.5, 0, 0, 0.6, 22, 'rgba(255,209,102,0.35)', 0, 'ring');
  }

  /** The shrine drinking a seed: a spiral of gold. */
  function deliver(x, y) {
    for (let i = 0; i < 26; i += 1) {
      const angle = (i / 26) * Math.PI * 2.5;
      spawn(x + Math.cos(angle) * 0.9, y + Math.sin(angle) * 0.4, Math.cos(angle) * 0.6, -1.6 - Math.random() * 1.4, 1 + Math.random() * 0.6, 2 + Math.random() * 2.5, i % 3 === 0 ? '#fff1b8' : '#ffd166', -1, 'dot');
    }
  }

  /** The Heart Tree opening over the island. */
  function bloom(x, y) {
    for (let i = 0; i < 90; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 6;
      spawn(x + 0.5, y + 0.5, Math.cos(angle) * speed, Math.sin(angle) * speed - 1.5, 1.3 + Math.random() * 1.6, 2 + Math.random() * 4, i % 4 === 0 ? '#ffe6a3' : i % 4 === 1 ? '#9fe07a' : '#7fd6b0', 1.5, 'dot');
    }
  }

  function hurt(x, y) {
    for (let i = 0; i < 18; i += 1) {
      spawn(x + 0.5, y + 0.5, (Math.random() - 0.5) * 9, -Math.random() * 7, 0.5 + Math.random() * 0.5, 2 + Math.random() * 3, i % 2 ? '#f2622f' : '#ffd166');
    }
    shake = 9;
    shakeTime = 0.35;
  }

  function ember(x, y) {
    if (Math.random() > 0.3) return;
    spawn(x + Math.random(), y + 0.2, (Math.random() - 0.5) * 0.6, -0.6 - Math.random() * 0.8, 1 + Math.random() * 0.8, 1.5 + Math.random() * 2, '#ff8a4c', -1, 'dot');
  }

  function text(x, y, value, color = '#fff3cf') {
    texts.push({ x, y, text: value, life: 1.1, max: 1.1, color });
    if (texts.length > 20) texts.shift();
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape === 'ring') p.size += 70 * dt;
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      texts[i].life -= dt;
      texts[i].y -= 1.1 * dt;
      if (texts[i].life <= 0) texts.splice(i, 1);
    }
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      shake *= 0.9;
    } else shake = 0;
  }

  /**
   * Paint the particles in screen space. `camera` is the top-left of the view in world pixels and
   * `tile` the tile size; `time` drives the twinkle.
   */
  function draw(g, camera, tile) {
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.max));
      const x = p.x * tile - camera.x;
      const y = p.y * tile - camera.y;
      g.globalAlpha = p.shape === 'ring' ? alpha * 0.8 : alpha;
      g.fillStyle = p.color;
      if (p.shape === 'ring') {
        g.strokeStyle = p.color;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y, p.size, 0, Math.PI * 2);
        g.stroke();
      } else if (p.shape === 'dot') {
        g.beginPath();
        g.arc(x, y, p.size, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
      }
    }
    g.globalAlpha = 1;
    for (const t of texts) {
      const alpha = Math.max(0, Math.min(1, t.life / t.max));
      g.globalAlpha = alpha;
      g.fillStyle = t.color;
      g.font = 'bold 17px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      g.textAlign = 'center';
      g.fillText(t.text, t.x * tile - camera.x, t.y * tile - camera.y);
    }
    g.globalAlpha = 1;
  }

  return {
    particles, texts,
    get shake() { return shake; },
    dig, heal, seed, deliver, bloom, hurt, ember, text, update, draw,
  };
}
