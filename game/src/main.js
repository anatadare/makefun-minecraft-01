// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps, the
// particles and the camera settle, and the renderer paints what is there. Title, play, paused, won
// and lost screens.
//
// ?seed=N fixes the island. ?shot=start|play|build|end (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const effects = createEffects();
const audio = createAudio();
const game = createGame(createRandom(seed), { fx: effects, audio });
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(seconds)));
  } catch {
    // Storage can be off: the best walk then lasts this visit only.
  }
}

function runShot(name) {
  const best = stageShot(name, game, effects);
  const mouse = { x: VIEW.width / 2 + 60, y: VIEW.height / 2 + 40 };
  let painted = 0;
  function paint() {
    effects.update(1 / 60);
    renderer.draw(game, mouse, best, effects);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastMode = game.run.mode;

  function frame(now) {
    requestAnimationFrame(frame);
    const frameTime = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += frameTime;

    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggle();
    const { run } = game;
    if (actions & ACTION_CONFIRM && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST)) {
      audio.unlock();
      game.reset();
      run.mode = MODE_PLAY;
      input.clearClicks();
      lastMode = MODE_PLAY;
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) {
      run.mode = MODE_PAUSED;
      lastMode = MODE_PAUSED;
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && run.mode === MODE_PAUSED) {
      audio.unlock();
      run.mode = MODE_PLAY;
      lastMode = MODE_PLAY;
    }

    while (accumulator >= STEP) {
      if (run.mode === MODE_PLAY) {
        game.step(STEP, {
          move: input.move(),
          jump: input.jump(),
          slot: input.takeSlot(),
          dig: input.buttons.dig,
          place: input.buttons.place,
          mouse: input.mouse,
        });
      } else if (run.mode === MODE_WON) {
        game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: input.mouse });
      }
      accumulator -= STEP;
    }

    if (run.mode !== lastMode) {
      if (run.mode === MODE_WON && (best === 0 || run.winTime < best)) {
        best = Math.floor(run.winTime);
        writeBest(best);
      }
      lastMode = run.mode;
    }

    effects.update(frameTime);
    renderer.draw(game, input.mouse, best, effects);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
