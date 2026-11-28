// Every sound is synthesised here with the Web Audio API, so the game loads no audio files: a dirt
// thud when a block gives, a soft knock when one is set, a bell for a seed, a rising chime as the
// shrine drinks one, a warm chord when the land breathes again, and a low wind under it all.
export function createAudio() {
  let ctx = null;
  let master = null;
  let wind = null;
  let muted = false;

  function tone(freq, duration, type, gain, slideTo = 0, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(amp).connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noise(duration, cutoff, gain, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter).connect(amp).connect(master);
    src.start(t);
  }

  function startWind() {
    const frames = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < frames; i += 1) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      data[i] = last * 6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const amp = ctx.createGain();
    amp.gain.value = 0.05;
    src.connect(filter).connect(amp).connect(master);
    src.start();
    wind = amp;
  }

  /** Called from the first click or key press, since browsers only start audio on a gesture. */
  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.32;
    master.connect(ctx.destination);
    startWind();
  }

  function toggle() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.05);
    return muted;
  }

  const api = {
    unlock,
    toggle,
    get muted() { return muted; },
    dig(id) {
      noise(0.09, 900 + id * 120, 0.5);
      tone(90 + id * 9, 0.1, 'sine', 0.18, 55);
    },
    place() {
      noise(0.06, 520, 0.32);
      tone(132, 0.09, 'triangle', 0.2, 98);
    },
    seed() {
      tone(660, 0.12, 'sine', 0.2);
      tone(990, 0.22, 'sine', 0.16, 0, 0.09);
    },
    deliver() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'sine', 0.14, 0, i * 0.055));
    },
    win() {
      [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.9, 'triangle', 0.14, 0, i * 0.12));
      noise(1.4, 2400, 0.1, 0.1);
    },
    hurt() {
      tone(220, 0.5, 'sawtooth', 0.2, 55);
      noise(0.4, 300, 0.5);
    },
    heal() {
      tone(880, 0.18, 'sine', 0.035);
    },
    step() {
      noise(0.035, 380, 0.1);
    },
  };
  return api;
}
