!function(){"use strict";
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const docEl = document.documentElement;
  let soundOn = true;
  try {
    const stored = localStorage.getItem("sound");
    if (stored !== null) soundOn = stored === "on";
  } catch(e) {}
  docEl.classList.toggle("sound-off", !soundOn);

  let ctx = null, masterGain = null, reverbGain = null, noiseBuffer = null, userInteracted = false;

  function initAudio() {
    if (ctx) return;
    ctx = new AudioCtx({ latencyHint: "interactive" });
    try {
      if (navigator.audioSession) navigator.audioSession.type = "ambient";
    } catch(e) {}

    const limiter = ctx.createGain();
    limiter.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 12;
    comp.ratio.value = 5;
    comp.attack.value = 0.002;
    comp.release.value = 0.18;
    limiter.connect(comp).connect(ctx.destination);

    masterGain = ctx.createGain();
    masterGain.connect(limiter);

    // Simple procedural impulse response for subtle spatial reverb
    const revLen = Math.floor(0.5 * ctx.sampleRate);
    const revBuf = ctx.createBuffer(2, revLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = revBuf.getChannelData(c);
      for (let i = 0; i < revLen; i++) {
        data[i] = (2 * Math.random() - 1) * Math.pow(1 - i / revLen, 3.2);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = revBuf;
    reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.5;
    reverbGain.connect(conv).connect(limiter);

    // White noise buffer for pops, clicks, ruffled packets
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < nData.length; i++) {
      nData[i] = 2 * Math.random() - 1;
    }
  }

  function unlockAudio() {
    if (AudioCtx && !ctx) initAudio();
    if (ctx && ctx.state !== "running") ctx.resume();
    userInteracted = true;
  }

  ["pointerdown", "pointerup", "keydown", "touchend", "click"].forEach(evt => {
    window.addEventListener(evt, unlockAudio, { capture: true, passive: true });
  });

  document.addEventListener("visibilitychange", () => {
    if (ctx) {
      if (document.hidden) ctx.suspend();
      else if (userInteracted) ctx.resume();
    }
  });

  const isReady = () => soundOn && userInteracted && ctx && ctx.state === "running";

  const rnd = (min, max) => min + Math.random() * (max - min);
  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
  const panVal = x => (x == null ? 0 : 0.6 * clamp((x / window.innerWidth) * 2 - 1, -1, 1));

  function connectWithPan(sourceNode, pan, wet = 0) {
    let out = sourceNode;
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan || 0;
      sourceNode.connect(panner);
      out = panner;
    }
    out.connect(masterGain);
    if (wet > 0 && reverbGain) {
      const send = ctx.createGain();
      send.gain.value = wet;
      out.connect(send).connect(reverbGain);
    }
  }

  function rampGain(gainNode, t, attack, peak, decay) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function playTone({ t, f0, f1, type = "sine", dur = 0.1, gain = 0.1, attack = 0.004, pan = 0, wet = 0 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + attack + dur);
    const g = ctx.createGain();
    rampGain(g, t, attack, gain, dur);
    osc.connect(g);
    connectWithPan(g, pan, wet);
    osc.start(t);
    osc.stop(t + attack + dur + 0.05);
  }

  function playNoise({ t, freq = 2000, to, q = 1, type = "bandpass", dur = 0.03, gain = 0.1, attack = 0.002, pan = 0, wet = 0 }) {
    if (!noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.playbackRate.value = rnd(0.85, 1.15);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, t + attack + dur);
    const g = ctx.createGain();
    rampGain(g, t, attack, gain, dur);
    src.connect(filter).connect(g);
    connectWithPan(g, pan, wet);
    src.start(t, rnd(0, 0.7));
    src.stop(t + attack + dur + 0.05);
  }

  // Musical Scale for Name Playing (F# major pentatonic)
  const NOTES = [587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51, 1479.98, 1760];

  const SOUNDS = {
    tick: (t, o) => {
      playNoise({ t, freq: rnd(3800, 4600), q: 1.4, dur: 0.012, gain: 0.07, pan: o.pan });
      playTone({ t, f0: rnd(2300, 2600), dur: 0.012, gain: 0.018, pan: o.pan });
    },
    hover: (t, o) => playNoise({ t, freq: rnd(5200, 6200), q: 2, dur: 0.007, gain: 0.022, pan: o.pan }),
    detent: (t, o) => playNoise({ t, freq: rnd(5000, 6000), q: 2.2, dur: 0.007, gain: 0.04, pan: o.pan }),
    tap: (t, o) => {
      playTone({ t, f0: rnd(680, 740), f1: 470, dur: 0.06, gain: 0.11, pan: o.pan });
      playNoise({ t, freq: 1800, q: 1, dur: 0.012, gain: 0.04, pan: o.pan });
    },
    bonk: (t, o) => {
      playTone({ t, f0: 430, f1: 150, dur: 0.19, gain: 0.2, pan: o.pan });
      playTone({ t, f0: 860, f1: 320, dur: 0.07, type: "triangle", gain: 0.04, pan: o.pan });
      playNoise({ t, type: "lowpass", freq: 700, dur: 0.05, gain: 0.12, pan: o.pan });
    },
    boop: (t, o) => {
      playTone({ t, f0: 540, f1: 780, dur: 0.07, gain: 0.08, pan: o.pan });
      playTone({ t: t + 0.01, f0: 1080, dur: 0.05, gain: 0.018, pan: o.pan });
    },
    open: (t, o) => {
      playTone({ t, f0: 520, f1: 880, dur: 0.09, gain: 0.06, pan: o.pan, wet: 0.2 });
      playNoise({ t, freq: 3000, to: 6500, q: 0.6, attack: 0.01, dur: 0.08, gain: 0.014, pan: o.pan });
    },
    close: (t, o) => {
      playTone({ t, f0: 780, f1: 430, dur: 0.09, gain: 0.05, pan: o.pan, wet: 0.2 });
      playNoise({ t, freq: 5000, to: 2200, q: 0.6, attack: 0.01, dur: 0.08, gain: 0.012, pan: o.pan });
    },
    pop: (t, o) => playTone({ t, f0: 900, f1: 1350, dur: 0.045, gain: 0.04, pan: o.pan }),
    note: (t, o) => {
      const freq = NOTES[clamp(o.index || 0, 0, NOTES.length - 1)];
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      const osc2 = ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(2 * freq, t);
      const g2 = ctx.createGain();
      g2.gain.value = 0.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(g);
      osc2.connect(g2).connect(g);
      connectWithPan(g, o.pan, 0.3);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.4);
      osc2.stop(t + 0.4);
    },
    toggle: (t, o) => {
      playTone({ t, f0: 660, f1: 990, dur: 0.06, gain: 0.06, pan: o.pan });
      playNoise({ t, freq: 4200, q: 1.4, dur: 0.01, gain: 0.05, pan: o.pan });
    },
    msgIn: (t, o) => {
      playTone({ t, f0: 1318.51, dur: 0.07, gain: 0.05, pan: o.pan, wet: 0.25 });
      playTone({ t: t + 0.065, f0: 987.77, dur: 0.12, gain: 0.05, pan: o.pan, wet: 0.25 });
    },
    msgOut: (t, o) => {
      playNoise({ t, freq: 1200, to: 5200, q: 0.8, attack: 0.02, dur: 0.1, gain: 0.03, pan: o.pan });
      playTone({ t: t + 0.02, f0: 720, f1: 1440, dur: 0.08, gain: 0.04, pan: o.pan, wet: 0.2 });
    },
    key: (t, o) => {
      playNoise({ t, freq: rnd(2800, 3700), q: 1.6, dur: 0.008, gain: 0.045, pan: o.pan });
      playTone({ t, f0: rnd(1500, 1800), dur: 0.006, gain: 0.01, pan: o.pan });
    },
    read: (t, o) => {
      playTone({ t, f0: 2349.32, dur: 0.035, gain: 0.03, pan: o.pan, wet: 0.2 });
      playTone({ t: t + 0.045, f0: 3135.96, dur: 0.05, gain: 0.022, pan: o.pan, wet: 0.2 });
    },
    reload: (t, o) => {
      playTone({ t, f0: 440, f1: 880, dur: 0.12, type: "triangle", gain: 0.04, pan: o.pan, wet: 0.2 });
      playTone({ t: t + 0.12, f0: 1318.51, dur: 0.2, gain: 0.03, pan: o.pan, wet: 0.4 });
    },
    poof: (t, o) => playNoise({ t, freq: 700, to: 3600, q: 0.6, attack: 0.04, dur: 0.24, gain: 0.07, pan: o.pan }),
    flip: (t, o) => {
      playNoise({ t, freq: 2600, to: 5400, q: 0.9, attack: 0.006, dur: 0.06, gain: 0.05, pan: o.pan });
      playNoise({ t: t + 0.035, freq: 4200, to: 2400, q: 0.9, attack: 0.004, dur: 0.04, gain: 0.025, pan: o.pan });
    }
  };

  // Materials for physics pile impacts
  const MATERIALS = {
    plastic: (t, e, p) => {
      playNoise({ t, freq: rnd(2300, 2900), q: 2.5, dur: 0.025, gain: 0.15 * e, pan: p });
      playTone({ t, f0: rnd(850, 1000), dur: 0.03, gain: 0.035 * e, pan: p });
    },
    metal: (t, e, p) => {
      [1870, 2990, 4230].forEach((freq, idx) => {
        playTone({ t, f0: freq, dur: 0.14 * (1 - 0.2 * idx), gain: 0.05 * e * Math.pow(0.6, idx), pan: p, wet: 0.2 });
      });
      playNoise({ t, freq: 5000, q: 2, dur: 0.01, gain: 0.06 * e, pan: p });
    },
    paper: (t, e, p) => playNoise({ t, type: "lowpass", freq: 900, q: 0.7, dur: 0.05, gain: 0.14 * e, pan: p }),
    rubber: (t, e, p) => {
      playTone({ t, f0: rnd(200, 240), f1: 140, dur: 0.06, gain: 0.13 * e, pan: p });
      playNoise({ t, type: "lowpass", freq: 500, dur: 0.04, gain: 0.07 * e, pan: p });
    },
    wood: (t, e, p) => {
      playTone({ t, f0: rnd(430, 520), f1: 360, dur: 0.05, gain: 0.12 * e, pan: p });
      playNoise({ t, freq: rnd(1200, 1600), q: 3, dur: 0.03, gain: 0.12 * e, pan: p });
    }
  };

  let lastPlayed = {};
  function play(name, opts = {}) {
    if (!isReady()) return;
    const fn = SOUNDS[name];
    if (!fn) return;
    const now = performance.now();
    const minGap = name === "hover" ? 40 : name === "key" ? 50 : 25;
    if (now - (lastPlayed[name] || 0) < minGap) return;
    lastPlayed[name] = now;
    fn(ctx.currentTime + 0.005, { pan: panVal(opts.x), strength: opts.strength, index: opts.index });
  }

  function impact(material, strength = 0.5, x) {
    if (!isReady()) return;
    const str = clamp(strength, 0, 1);
    if (str < 0.06) return;
    const fn = MATERIALS[material] || MATERIALS.plastic;
    fn(ctx.currentTime, str, panVal(x));
  }

  // Voice synthesis for avatar speaking
  const FORMANTS = [[800, 1200], [400, 2000], [300, 2300], [450, 800], [330, 700]];
  function voice(text, x, speed = 0.048) {
    if (!isReady()) return;
    const p = panVal(x);
    let curTime = ctx.currentTime + 0.02;
    const chars = [...text];
    const outGain = ctx.createGain();
    connectWithPan(outGain, p);

    chars.forEach((ch, idx) => {
      if (/\s/.test(ch)) { curTime += speed; return; }
      if (/[.,!?']/.test(ch)) { curTime += 1.6 * speed; return; }
      const code = ch.toLowerCase().charCodeAt(0);
      const [f1, f2] = FORMANTS[code % FORMANTS.length];
      const pitch = 200 * (1 + 0.02 * (code % 7 - 3)) * (text.trim().endsWith("?") && idx >= chars.length - 3 ? 1.25 : 1);

      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(1.08 * pitch, curTime);
      osc.frequency.exponentialRampToValueAtTime(pitch, curTime + 0.035);

      const g = ctx.createGain();
      rampGain(g, curTime, 0.005, 0.08, 0.04);

      [f1, f2].forEach((f, i) => {
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = f;
        bp.Q.value = i ? 9 : 6;
        osc.connect(bp).connect(g);
      });

      g.connect(outGain);
      osc.start(curTime);
      osc.stop(curTime + 0.07);
      curTime += speed;
    });
  }

  // Canvas ruffle audio effect
  let ruffleState = null;
  function ruffle(strength, x) {
    if (!isReady()) return;
    const now = ctx.currentTime;
    if (!ruffleState) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 3200;
      bp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(bp).connect(g);
      connectWithPan(g, panVal(x));
      src.start();
      ruffleState = { src, g, bp, timer: 0 };
    }
    const s = clamp(strength, 0, 1);
    ruffleState.g.gain.cancelScheduledValues(now);
    ruffleState.g.gain.setTargetAtTime(0.06 * s, now, 0.03);
    ruffleState.g.gain.setTargetAtTime(0, now + 0.1, 0.12);
    clearTimeout(ruffleState.timer);
    ruffleState.timer = setTimeout(() => {
      if (ruffleState) {
        ruffleState.src.stop();
        ruffleState.src.disconnect();
        ruffleState = null;
      }
    }, 1200);
  }

  function setSound(state) {
    soundOn = !!state;
    docEl.classList.toggle("sound-off", !soundOn);
    try {
      localStorage.setItem("sound", soundOn ? "on" : "off");
    } catch(e) {}
    updateToggleButtons();
  }

  function updateToggleButtons() {
    document.querySelectorAll("[data-sound-toggle]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(soundOn));
      btn.setAttribute("aria-label", soundOn ? "sound on, click to mute" : "sound off, click to enable");
      const label = btn.querySelector("[data-sound-label]");
      if (label) label.textContent = soundOn ? "on" : "off";
    });
  }

  function initSoundButtons() {
    updateToggleButtons();
    document.querySelectorAll("[data-sound-toggle]").forEach(btn => {
      if (btn._bound) return;
      btn._bound = true;
      btn.addEventListener("click", e => {
        unlockAudio();
        setSound(!soundOn);
        if (soundOn) play("toggle", { x: e.clientX });
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSoundButtons);
  } else {
    initSoundButtons();
  }

  window.sound = {
    play,
    impact,
    voice,
    ruffle,
    set: setSound,
    get on() { return soundOn; },
    get ready() { return isReady(); }
  };
}();
