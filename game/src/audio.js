// audio.js — generative WebAudio: waves, birdsong, howls, pickups, ambient drone.
export function createAudio() {
  return {
    ctx: null,
    master: null,
    muted: false,
    waveTimer: 0,
    musicTimer: 0,
    started: false,
  };
}

function ensure(audio) {
  if (audio.ctx) return true;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.35;
    audio.master.connect(audio.ctx.destination);
    audio.started = true;
    return true;
  } catch (e) {
    return false;
  }
}

export function startAudio(audio) {
  if (!ensure(audio)) return;
  if (audio.ctx.state === "suspended") audio.ctx.resume();
  // Low ambient drone: two detuned sines, very quiet.
  try {
    const drone = audio.ctx.createOscillator();
    drone.type = "sine";
    drone.frequency.value = 55;
    const drone2 = audio.ctx.createOscillator();
    drone2.type = "sine";
    drone2.frequency.value = 55.7;
    const g = audio.ctx.createGain();
    g.gain.value = 0.05;
    drone.connect(g);
    drone2.connect(g);
    g.connect(audio.master);
    drone.start();
    drone2.start();
  } catch (e) {
    /* audio is best-effort */
  }
}

function blip(audio, freq, dur, type, vol, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const o = audio.ctx.createOscillator();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, audio.ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, audio.ctx.currentTime + dur);
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, audio.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
    o.connect(g);
    g.connect(audio.master);
    o.start();
    o.stop(audio.ctx.currentTime + dur);
  } catch (e) {
    /* ignore */
  }
}

function noiseBurst(audio, dur, vol, filterFreq) {
  if (!audio.ctx || audio.muted) return;
  try {
    const len = Math.floor(audio.ctx.sampleRate * dur);
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq || 800;
    const g = audio.ctx.createGain();
    g.gain.value = vol || 0.15;
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start();
  } catch (e) {
    /* ignore */
  }
}

export const sfx = {
  chop(audio) {
    noiseBurst(audio, 0.12, 0.3, 500);
    blip(audio, 140, 0.1, "square", 0.12, 70);
  },
  pickup(audio) {
    blip(audio, 660, 0.12, "sine", 0.2, 990);
  },
  craft(audio) {
    blip(audio, 330, 0.15, "triangle", 0.2, 495);
    setTimeout(() => blip(audio, 495, 0.2, "triangle", 0.18, 660), 90);
  },
  howl(audio) {
    blip(audio, 420, 1.4, "sawtooth", 0.06, 620);
    blip(audio, 630, 1.1, "sine", 0.05, 380);
  },
  hurt(audio) {
    blip(audio, 180, 0.25, "sawtooth", 0.22, 90);
  },
  eat(audio) {
    blip(audio, 520, 0.1, "sine", 0.18, 700);
  },
  thunder(audio) {
    noiseBurst(audio, 1.2, 0.35, 220);
  },
  win(audio) {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(audio, f, 0.4, "triangle", 0.2), i * 130));
  },
  lose(audio) {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(audio, f, 0.5, "triangle", 0.18), i * 160));
  },
};

export function updateAmbient(audio, world, dt) {
  if (!audio.ctx || audio.muted) return;
  audio.waveTimer -= dt;
  if (audio.waveTimer <= 0) {
    audio.waveTimer = 4 + Math.random() * 4;
    noiseBurst(audio, 1.6, 0.07, 420); // surf wash
  }
  audio.musicTimer -= dt;
  if (audio.musicTimer <= 0) {
    audio.musicTimer = 2.2 + Math.random() * 2;
    // Sparse pentatonic plucks over the drone.
    const scale = [220, 261.6, 293.7, 329.6, 392, 440];
    const note = scale[Math.floor(Math.random() * scale.length)];
    blip(audio, note, 0.9, "sine", 0.05);
    // Daytime birdsong: quick chirps.
    if (world.timeOfDay < 0.45 && Math.random() < 0.4) {
      blip(audio, 1800 + Math.random() * 800, 0.09, "sine", 0.04, 2400);
    }
  }
}
