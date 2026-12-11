/* ==========================================================================
   The Vero Scale: Animated 9:16 Reel — HTML5 Canvas + Web Audio API SFX
   100% Self-Contained (Zero External Audio or Image Files)
   ========================================================================== */

const TOTAL_DURATION = 25.0;
const SOUND_PREF_KEY = "stg_vero_reel_sound_v1";

const SCENES = [
  {
    id: 0,
    start: 0,
    end: 4,
    pill: "1. Title",
    tag: "ST. GEORGE, UTAH",
    title: "THE VERO SCALE:",
    subtitle: "St. George Edition",
    accent: "#F59E0B"
  },
  {
    id: 1,
    start: 4,
    end: 9,
    pill: "2. Vero 0",
    tag: "VERO 0",
    title: "VERO 0: Free Climbing",
    subtitle: "Pure grace, zero rope tension",
    accent: "#6CC47E"
  },
  {
    id: 2,
    start: 9,
    end: 14,
    pill: "3. Vero 1",
    tag: "VERO 1",
    title: "VERO 1: Comfortable Assist",
    subtitle: "Polite tension check",
    accent: "#5CC8FF"
  },
  {
    id: 3,
    start: 14,
    end: 19,
    pill: "4. Vero 2",
    tag: "VERO 2",
    title: "VERO 2: Hard Assist",
    subtitle: "Heels digging dirt trenches",
    accent: "#F59E0B"
  },
  {
    id: 4,
    start: 19,
    end: 25,
    pill: "5. Vero 3",
    tag: "VERO 3",
    title: "VERO 3: Sit-Down Belay",
    subtitle: "Sitting flat on the brake strand",
    accent: "#F04444"
  }
];

/* ---------- Pure Storyboard & Pose Evaluation ---------- */

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t) {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function getSceneAtTime(t) {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION, Number(t) || 0));
  for (let i = 0; i < SCENES.length; i++) {
    const s = SCENES[i];
    if (clamped < s.end || i === SCENES.length - 1) {
      const localT = Math.max(0, clamped - s.start);
      const duration = s.end - s.start;
      return {
        index: i,
        scene: s,
        localT,
        progress: clamp01(localT / duration)
      };
    }
  }
  return { index: 0, scene: SCENES[0], localT: 0, progress: 0 };
}

function evaluatePoseAtTime(t) {
  const info = getSceneAtTime(t);
  const idx = info.index;
  const lt = info.localT;

  // Defaults
  let climber = {
    x: 180,
    y: 548, // feet/ground baseline in scene 1, then waist/hip on wall
    mode: "standing", // 'standing' | 'climbing' | 'paused' | 'victory'
    wavePhase: lt * 6,
    climbPhase: 0,
    expr: "happy", // 'happy' | 'shout' | 'strained' | 'victory'
    bubble: null
  };

  let belayer = {
    x: 92,
    y: 548,
    leanDeg: 0,
    seated: false,
    expr: "chill", // 'chill' | 'focused' | 'strain' | 'dizzy'
    sweat: 0,
    dust: 0,
    trench: 0,
    bubble: null
  };

  let rope = {
    tightness: 0.25, // 0 = loose sag, 1 = rigid taut line
    vibeAmp: 0,
    vibeFreq: 0
  };

  let punchlineStamp = false;

  if (idx === 0) {
    // Scene 1 (0–4s): Title card — climber waving at base
    climber.x = 178;
    climber.y = 548;
    climber.mode = "standing";
    climber.expr = "happy";
    climber.wavePhase = lt * 7.5;
    if (lt >= 0.8) {
      climber.bubble = {
        text: "Watch how St. George belays scale!",
        anchor: "climber"
      };
    }
    belayer.x = 96;
    belayer.leanDeg = 0;
    rope.tightness = 0.2;
  } else if (idx === 1) {
    // Scene 2 (4–9s): Vero 0 — Free Climbing
    const p = easeInOutQuad(lt / 5);
    climber.x = 212;
    climber.y = 485 - p * 145; // rises cleanly from 485 -> 340
    climber.mode = "climbing";
    climber.climbPhase = lt * 4.4;
    climber.expr = "happy";
    if (lt >= 1.0 && lt <= 4.3) {
      climber.bubble = {
        text: "Pure grace, zero tension!",
        anchor: "climber"
      };
    }
    belayer.x = 94;
    belayer.leanDeg = 0;
    belayer.expr = "chill";
    rope.tightness = 0.28;
  } else if (idx === 2) {
    // Scene 3 (9–14s): Vero 1 — Comfortable Assist ("Take!")
    climber.x = 212;
    climber.y = 335 - easeOutCubic(Math.max(0, lt - 1.4) / 3.2) * 32;
    climber.mode = "paused";
    climber.expr = lt >= 0.6 && lt <= 2.7 ? "shout" : "happy";
    if (lt >= 0.5 && lt <= 3.6) {
      climber.bubble = {
        text: "Take!",
        anchor: "climber",
        shout: true
      };
    }
    const pullP = easeOutCubic(clamp01((lt - 0.8) / 1.0));
    belayer.x = 92 - pullP * 6;
    belayer.leanDeg = pullP * 18;
    belayer.expr = "focused";
    rope.tightness = 0.35 + pullP * 0.58;
    if (lt >= 0.8 && lt <= 1.8) {
      rope.vibeAmp = (1 - (lt - 0.8)) * 5;
      rope.vibeFreq = 28;
    }
  } else if (idx === 3) {
    // Scene 4 (14–19s): Vero 2 — Hard Assist (45 deg lean + dust clouds)
    const p = easeInOutQuad(lt / 5);
    climber.x = 212;
    climber.y = 303 - p * 88; // hauled 303 -> 215
    climber.mode = "paused";
    climber.expr = "happy";

    const digP = easeOutCubic(clamp01(lt / 0.8));
    belayer.x = 86 - digP * 12;
    belayer.leanDeg = digP * 45;
    belayer.expr = "strain";
    belayer.sweat = digP;
    belayer.dust = digP * (0.65 + 0.35 * Math.sin(lt * 10));
    belayer.trench = digP;

    if (lt >= 0.9 && lt <= 4.3) {
      belayer.bubble = {
        text: "HEELS IN THE DIRT!",
        anchor: "belayer",
        shout: true
      };
    }

    rope.tightness = 0.97;
    rope.vibeAmp = 2.2;
    rope.vibeFreq = 36;
  } else {
    // Scene 5 (19–25s): Vero 3 — Sit-Down Belay + Mint Rope Punchline
    const sitP = easeOutCubic(clamp01(lt / 0.7));
    const topP = easeOutCubic(clamp01(lt / 1.4));
    climber.x = 210;
    climber.y = 215 - topP * 42; // tops out at anchor ~173
    climber.mode = "victory";
    climber.expr = "victory";

    belayer.x = 76;
    belayer.seated = sitP > 0.35;
    belayer.leanDeg = 22;
    belayer.expr = "dizzy";
    belayer.sweat = 1;
    belayer.trench = 1;
    belayer.dust = lt < 1.2 ? 1 - lt / 1.2 : 0;

    rope.tightness = 1.0;
    rope.vibeAmp = lt < 1.0 ? 3.5 * (1 - lt) : 1.0;
    rope.vibeFreq = 26;

    if (lt >= 1.5) {
      climber.bubble = {
        text: "At least my rope is still in mint condition!",
        anchor: "climber"
      };
      punchlineStamp = true;
    }
  }

  return {
    t,
    sceneInfo: info,
    climber,
    belayer,
    rope,
    punchlineStamp
  };
}

/* ---------- Web Audio API Cartoon SFX Synthesizer ---------- */

const CartoonAudio = (() => {
  let ctx = null;
  let enabled = true;
  let unlocked = false;
  const firedCues = new Set();

  function initPref() {
    try {
      const saved = localStorage.getItem(SOUND_PREF_KEY);
      if (saved === "0") enabled = false;
    } catch (_) {
      enabled = true;
    }
    return enabled;
  }

  function ensureContext(fromGesture = false) {
    if (!enabled) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended" && fromGesture) {
        ctx.resume();
      }
      if (ctx.state === "running") {
        unlocked = true;
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function unlock() {
    const audio = ensureContext(true);
    if (audio) {
      unlocked = true;
    }
    return unlocked;
  }

  function playTone(f0, f1, dur, type = "triangle", gainPeak = 0.08, delay = 0) {
    const audio = ensureContext(false);
    if (!audio || audio.state !== "running") return;
    try {
      const t0 = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);

      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      osc.connect(g);
      g.connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (_) {}
  }

  function playNoiseScuff(dur = 0.16, freq = 620) {
    const audio = ensureContext(false);
    if (!audio || audio.state !== "running") return;
    try {
      const now = audio.currentTime;
      const size = Math.floor(audio.sampleRate * dur);
      const buf = audio.createBuffer(1, size, audio.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < size; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (size * 0.45));
      }
      const src = audio.createBufferSource();
      src.buffer = buf;

      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(1.4, now);

      const g = audio.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);

      src.connect(filter);
      filter.connect(g);
      g.connect(audio.destination);
      src.start(now);
    } catch (_) {}
  }

  function playBoing() {
    const audio = ensureContext(false);
    if (!audio || audio.state !== "running") return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.27);

      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

      osc.connect(g);
      g.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch (_) {}
  }

  function playRopeZip() {
    playTone(280, 1450, 0.14, "sawtooth", 0.055, 0);
  }

  function playVictoryChime() {
    playTone(523.25, 523.25, 0.11, "square", 0.05, 0);
    playTone(659.25, 659.25, 0.11, "square", 0.05, 0.1);
    playTone(783.99, 783.99, 0.11, "square", 0.05, 0.2);
    playTone(1046.5, 1046.5, 0.28, "triangle", 0.08, 0.31);
  }

  const CUES = [
    { id: "title", time: 0.15, fn: () => playTone(440, 660, 0.14, "triangle", 0.06) },
    { id: "climb1", time: 4.4, fn: () => playTone(380, 480, 0.06, "sine", 0.05) },
    { id: "climb2", time: 5.9, fn: () => playTone(440, 560, 0.06, "sine", 0.05) },
    { id: "climb3", time: 7.4, fn: () => playTone(500, 620, 0.06, "sine", 0.05) },
    { id: "take_zip", time: 9.85, fn: () => { playRopeZip(); playBoing(); } },
    { id: "trench1", time: 14.4, fn: () => { playRopeZip(); playNoiseScuff(0.22, 540); } },
    { id: "trench2", time: 16.4, fn: () => { playNoiseScuff(0.2, 680); playTone(210, 130, 0.16, "sawtooth", 0.045); } },
    { id: "sitdown", time: 19.25, fn: () => { playNoiseScuff(0.18, 320); playBoing(); } },
    { id: "victory", time: 20.6, fn: () => playVictoryChime() }
  ];

  function triggerCuesForTime(prevT, currT) {
    if (!enabled) return;
    if (currT < prevT) {
      resetCuesBefore(currT);
    }
    CUES.forEach((cue) => {
      if (!firedCues.has(cue.id) && currT >= cue.time && prevT <= cue.time + 0.35) {
        firedCues.add(cue.id);
        cue.fn();
      }
    });
  }

  function resetCuesBefore(t = 0) {
    CUES.forEach((cue) => {
      if (cue.time >= t) firedCues.delete(cue.id);
    });
  }

  return {
    init: initPref,
    unlock,
    isUnlocked: () => unlocked,
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem(SOUND_PREF_KEY, enabled ? "1" : "0");
      } catch (_) {}
      if (enabled) unlock();
      return enabled;
    },
    triggerCuesForTime,
    resetCuesBefore
  };
})();

/* ---------- 9:16 HTML5 Canvas Renderer ---------- */

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const candidate = line ? `${line} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBackground(ctx, t) {
  // 1. St. George Desert Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 548);
  sky.addColorStop(0, "#1E1629");
  sky.addColorStop(0.42, "#5D2522");
  sky.addColorStop(0.82, "#B94D29");
  sky.addColorStop(1, "#E58B3C");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 360, 640);

  // 2. Retro Desert Sun
  const sunX = 72;
  const sunY = 178;
  ctx.fillStyle = "#FBBF24";
  ctx.beginPath();
  ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
  ctx.fill();

  // Horizontal sun stripes
  ctx.fillStyle = "#8C3424";
  ctx.fillRect(sunX - 42, sunY + 8, 84, 4);
  ctx.fillRect(sunX - 42, sunY + 17, 84, 5);
  ctx.fillRect(sunX - 42, sunY + 27, 84, 6);

  // 3. Distant Sandstone Mesas
  ctx.fillStyle = "#5F231B";
  ctx.beginPath();
  ctx.moveTo(0, 495);
  ctx.lineTo(35, 442);
  ctx.lineTo(95, 442);
  ctx.lineTo(126, 478);
  ctx.lineTo(185, 462);
  ctx.lineTo(235, 495);
  ctx.lineTo(235, 550);
  ctx.lineTo(0, 550);
  ctx.closePath();
  ctx.fill();

  // Subtle drifting desert cloud
  const cloudX = ((t * 4) % 240) - 40;
  ctx.fillStyle = "rgba(246, 239, 226, 0.14)";
  drawRoundedRect(ctx, cloudX, 134, 72, 16, 8);
  ctx.fill();
  drawRoundedRect(ctx, cloudX + 14, 126, 42, 14, 7);
  ctx.fill();

  // 4. Right-Side Red-Rock Sandstone Cliff
  ctx.fillStyle = "#9E3B20";
  ctx.beginPath();
  ctx.moveTo(222, 108);
  ctx.lineTo(360, 108);
  ctx.lineTo(360, 548);
  ctx.lineTo(228, 548);
  ctx.lineTo(224, 470);
  ctx.lineTo(232, 395);
  ctx.lineTo(222, 320);
  ctx.lineTo(230, 240);
  ctx.lineTo(216, 150);
  ctx.closePath();
  ctx.fill();

  // Cliff shadow strata & ledge facets
  ctx.fillStyle = "#7B2B15";
  ctx.beginPath();
  ctx.moveTo(255, 108);
  ctx.lineTo(360, 108);
  ctx.lineTo(360, 548);
  ctx.lineTo(272, 548);
  ctx.lineTo(258, 390);
  ctx.lineTo(270, 230);
  ctx.closePath();
  ctx.fill();

  // Highlight rock edge
  ctx.strokeStyle = "#E8923A";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(228, 548);
  ctx.lineTo(224, 470);
  ctx.lineTo(232, 395);
  ctx.lineTo(222, 320);
  ctx.lineTo(230, 240);
  ctx.lineTo(216, 150);
  ctx.lineTo(222, 108);
  ctx.stroke();

  // Sandstone climbing holds
  ctx.fillStyle = "#D67740";
  const holds = [
    [226, 495], [229, 445], [228, 395], [225, 345],
    [227, 290], [226, 240], [222, 190], [220, 148]
  ];
  holds.forEach(([hx, hy]) => {
    ctx.beginPath();
    ctx.ellipse(hx, hy, 7, 4, 0.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Quickdraw bolts on wall
  const bolts = [
    [219, 412],
    [218, 308],
    [215, 214]
  ];
  bolts.forEach(([bx, by]) => {
    ctx.fillStyle = "#CFC6B8";
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#5CC8FF";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - 5, by + 11);
    ctx.stroke();
  });

  // 5. Prominent Bolted Anchor at the Top
  ctx.fillStyle = "#F6EFE2";
  ctx.beginPath();
  ctx.arc(214, 126, 4.2, 0, Math.PI * 2);
  ctx.arc(226, 122, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#FBBF24";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(214, 126);
  ctx.lineTo(208, 138);
  ctx.lineTo(226, 122);
  ctx.stroke();

  // Top Anchor Carabiner Ring
  ctx.strokeStyle = "#F6EFE2";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(208, 140, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // 6. Red-Dirt Crag Floor
  ctx.fillStyle = "#692816";
  ctx.fillRect(0, 548, 360, 92);
  ctx.strokeStyle = "#C26032";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 548);
  ctx.lineTo(360, 548);
  ctx.stroke();

  // Desert cactus left
  ctx.fillStyle = "#3E6B47";
  drawRoundedRect(ctx, 22, 514, 8, 34, 4);
  ctx.fill();
  drawRoundedRect(ctx, 13, 524, 12, 6, 3);
  ctx.fill();
  drawRoundedRect(ctx, 13, 516, 6, 14, 3);
  ctx.fill();
}

function drawBelayer(ctx, belayer, t) {
  const bx = belayer.x;
  const by = belayer.y; // 548 ground level

  // Dirt trench marks & dust clouds (Vero 2 / Vero 3)
  if (belayer.trench > 0) {
    ctx.strokeStyle = "#3F140A";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx - 12, by + 2);
    ctx.lineTo(bx + 26, by + 2);
    ctx.stroke();
  }

  if (belayer.dust > 0.05) {
    for (let i = 0; i < 4; i++) {
      const dx = bx - 8 + i * 11 + Math.sin(t * 14 + i) * 4;
      const dy = by - 5 - ((t * 22 + i * 7) % 18);
      const rad = 5 + ((i * 3) % 5);
      ctx.fillStyle = `rgba(232, 146, 58, ${0.48 * belayer.dust})`;
      ctx.beginPath();
      ctx.arc(dx, dy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.strokeStyle = "#F6EFE2";
  ctx.fillStyle = "#F6EFE2";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let hipX;
  let hipY;
  let shX;
  let shY;
  let handX;
  let handY;

  if (belayer.seated) {
    // Scene 5: Belayer literally sitting flat on the dirt!
    hipX = bx;
    hipY = by - 6;
    const rad = (-22 * Math.PI) / 180;
    shX = hipX + Math.sin(rad) * 34;
    shY = hipY - Math.cos(rad) * 34;

    // Legs stretched forward on the ground
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + 24, by - 4);
    ctx.lineTo(hipX + 42, by - 2);
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + 20, by - 8);
    ctx.lineTo(hipX + 38, by - 3);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shX, shY);
    ctx.stroke();

    // Harness waist
    ctx.strokeStyle = "#5CC8FF";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hipX - 6, hipY - 2);
    ctx.lineTo(hipX + 7, hipY - 2);
    ctx.stroke();

    // Arms pulling brake strand down
    ctx.strokeStyle = "#F6EFE2";
    ctx.lineWidth = 4;
    handX = hipX + 18;
    handY = hipY - 14;
    ctx.beginPath();
    ctx.moveTo(shX, shY + 2);
    ctx.lineTo(handX, handY);
    ctx.moveTo(shX, shY + 2);
    ctx.lineTo(hipX + 10, hipY - 2);
    ctx.stroke();
  } else {
    // Standing or leaning back (0 deg -> 18 deg -> 45 deg)
    const leanRad = (-belayer.leanDeg * Math.PI) / 180;
    const footFrontX = bx + 16;
    const footBackX = bx - 10;
    hipX = bx + Math.sin(leanRad) * 28;
    hipY = by - Math.cos(leanRad) * 32;
    shX = hipX + Math.sin(leanRad) * 34;
    shY = hipY - Math.cos(leanRad) * 34;

    // Legs braced forward
    ctx.beginPath();
    ctx.moveTo(footBackX, by);
    ctx.lineTo(hipX, hipY);
    ctx.lineTo(footFrontX, by);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shX, shY);
    ctx.stroke();

    // Harness
    ctx.strokeStyle = "#5CC8FF";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hipX - 6, hipY);
    ctx.lineTo(hipX + 6, hipY);
    ctx.stroke();

    // Arms holding belay device
    ctx.strokeStyle = "#F6EFE2";
    ctx.lineWidth = 4;
    handX = hipX + 18;
    handY = shY + 12;
    ctx.beginPath();
    ctx.moveTo(shX, shY + 2);
    ctx.lineTo(handX, handY);
    ctx.moveTo(shX, shY + 2);
    ctx.lineTo(handX - 6, handY + 12);
    ctx.stroke();
  }

  // Head
  const headX = shX + (belayer.leanDeg > 20 ? -2 : 0);
  const headY = shY - 14;
  ctx.fillStyle = "#18161E";
  ctx.strokeStyle = "#F6EFE2";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(headX, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Facial Expression
  ctx.fillStyle = "#F6EFE2";
  if (belayer.expr === "strain" || belayer.expr === "dizzy") {
    // > < strained eyes
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX - 5, headY - 4);
    ctx.lineTo(headX - 2, headY - 2);
    ctx.lineTo(headX - 5, headY);
    ctx.moveTo(headX + 5, headY - 4);
    ctx.lineTo(headX + 2, headY - 2);
    ctx.lineTo(headX + 5, headY);
    ctx.stroke();
    // Grimace mouth
    ctx.beginPath();
    ctx.moveTo(headX - 4, headY + 5);
    ctx.lineTo(headX + 4, headY + 4);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(headX - 3, headY - 2, 1.5, 0, Math.PI * 2);
    ctx.arc(headX + 4, headY - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(headX + 1, headY + 3, 3.5, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }

  // Sweat drops when straining
  if (belayer.sweat > 0.3) {
    ctx.fillStyle = "#5CC8FF";
    ctx.beginPath();
    ctx.arc(headX - 14, headY - 8 + Math.sin(t * 10) * 2, 2.5, 0, Math.PI * 2);
    ctx.arc(headX - 17, headY + 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return { tieX: hipX + 4, tieY: hipY - 2 };
}

function drawClimber(ctx, climber) {
  const cx = climber.x;
  const cy = climber.y;

  ctx.save();
  ctx.strokeStyle = "#FBBF24";
  ctx.fillStyle = "#FBBF24";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let hipX = cx;
  let hipY = cy;

  if (climber.mode === "standing") {
    // Standing at base waving at camera
    hipY = cy - 34;
    const shY = hipY - 32;

    // Legs
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx, hipY);
    ctx.lineTo(cx + 10, cy);
    // Torso
    ctx.moveTo(cx, hipY);
    ctx.lineTo(cx, shY);
    ctx.stroke();

    // Waving right arm + relaxed left arm
    const waveY = shY - 14 + Math.sin(climber.wavePhase) * 9;
    ctx.beginPath();
    ctx.moveTo(cx, shY + 2);
    ctx.lineTo(cx - 15, shY + 14);
    ctx.moveTo(cx, shY + 2);
    ctx.lineTo(cx + 16, shY - 4);
    ctx.lineTo(cx + 22, waveY);
    ctx.stroke();

    // Head
    ctx.fillStyle = "#18161E";
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, shY - 13, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Smile & eyes
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.arc(cx - 3.5, shY - 15, 1.5, 0, Math.PI * 2);
    ctx.arc(cx + 3.5, shY - 15, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, shY - 11, 4.2, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    // On the cliff wall (climbing / paused / victory)
    const reachA =
      climber.mode === "climbing"
        ? Math.sin(climber.climbPhase) * 14
        : climber.mode === "victory"
        ? -22
        : -8;
    const reachB =
      climber.mode === "climbing"
        ? -Math.sin(climber.climbPhase) * 14
        : climber.mode === "victory"
        ? -22
        : 6;
    const stepA = climber.mode === "climbing" ? Math.sin(climber.climbPhase + 1.2) * 10 : 0;

    const shX = cx - 2;
    const shY = hipY - 30;

    // Legs bent onto sandstone holds
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + 12, hipY + 16 + stepA * 0.4);
    ctx.lineTo(hipX + 18, hipY + 28 + stepA * 0.4);
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX - 10, hipY + 18 - stepA * 0.4);
    ctx.lineTo(hipX + 6, hipY + 30 - stepA * 0.4);
    // Torso
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shX, shY);
    ctx.stroke();

    // Harness
    ctx.strokeStyle = "#5CC8FF";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hipX - 6, hipY);
    ctx.lineTo(hipX + 6, hipY);
    ctx.stroke();

    // Arms
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (climber.mode === "victory") {
      // Both arms raised at top out!
      ctx.moveTo(shX, shY + 2);
      ctx.lineTo(shX - 18, shY - 22);
      ctx.moveTo(shX, shY + 2);
      ctx.lineTo(shX + 16, shY - 22);
    } else {
      ctx.moveTo(shX, shY + 2);
      ctx.lineTo(shX + 14, shY - 12 + reachA);
      ctx.moveTo(shX, shY + 2);
      ctx.lineTo(shX - 14, shY - 6 + reachB);
    }
    ctx.stroke();

    // Head
    const headX = shX - 2;
    const headY = shY - 13;
    ctx.fillStyle = "#18161E";
    ctx.strokeStyle = "#FBBF24";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(headX, headY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.arc(headX - 3, headY - 2, 1.5, 0, Math.PI * 2);
    ctx.arc(headX + 4, headY - 2, 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (climber.expr === "shout") {
      ctx.beginPath();
      ctx.arc(headX, headY + 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(headX + 1, headY + 2.5, 4.5, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
  }

  ctx.restore();
  return { tieX: hipX - 2, tieY: hipY };
}

function drawDynamicRope(ctx, belayPt, climbPt, rope, t) {
  const anchorX = 208;
  const anchorY = 140;
  const vibe = rope.vibeAmp > 0 ? Math.sin(t * rope.vibeFreq) * rope.vibeAmp : 0;

  ctx.save();
  ctx.strokeStyle = "#5CC8FF";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";

  // 1. Belayer -> Top Anchor
  const mid1X = (belayPt.tieX + anchorX) / 2 + (1 - rope.tightness) * 14 + vibe;
  const mid1Y = (belayPt.tieY + anchorY) / 2 + (1 - rope.tightness) * 28;
  ctx.beginPath();
  ctx.moveTo(belayPt.tieX, belayPt.tieY);
  ctx.quadraticCurveTo(mid1X, mid1Y, anchorX, anchorY);
  ctx.stroke();

  // 2. Top Anchor -> Climber
  const mid2X = (anchorX + climbPt.tieX) / 2 - (1 - rope.tightness) * 18 - vibe * 0.7;
  const mid2Y = (anchorY + climbPt.tieY) / 2 + (1 - rope.tightness) * 24;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.quadraticCurveTo(mid2X, mid2Y, climbPt.tieX, climbPt.tieY);
  ctx.stroke();
  ctx.restore();
}

function drawSpeechBubble(ctx, bubble, targetPt) {
  if (!bubble) return;
  ctx.save();
  ctx.font = bubble.shout
    ? '700 15px "Oswald", sans-serif'
    : '700 13px "IBM Plex Sans", sans-serif';

  const maxBoxW = 190;
  const lines = wrapLines(ctx, bubble.text, maxBoxW - 22);
  const lineH = bubble.shout ? 19 : 17;
  let contentW = 0;
  lines.forEach((ln) => {
    contentW = Math.max(contentW, ctx.measureText(ln).width);
  });

  const bw = Math.max(76, Math.min(maxBoxW, contentW + 24));
  const bh = lines.length * lineH + 16;

  // Keep bubble cleanly inside 360x640 frame without covering victory climber
  let bx = targetPt.x - bw / 2;
  let by = Math.max(106, Math.min(470, targetPt.y - bh - 54));
  let sideTail = false;

  if (targetPt.placeLeft) {
    bx = 16;
    by = 128;
    sideTail = true;
  } else if (bubble.anchor === "climber") {
    bx = Math.min(346 - bw, Math.max(14, targetPt.x - bw + 12));
  } else if (bubble.anchor === "belayer") {
    bx = Math.max(14, Math.min(346 - bw, targetPt.x - 16));
  }

  // Bubble shadow & fill
  ctx.fillStyle = "rgba(14, 13, 17, 0.35)";
  drawRoundedRect(ctx, bx + 3, by + 3, bw, bh, 10);
  ctx.fill();

  ctx.fillStyle = bubble.shout ? "#FEF08A" : "#F6EFE2";
  drawRoundedRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();

  ctx.strokeStyle = "#141218";
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, bx, by, bw, bh, 10);
  ctx.stroke();

  if (sideTail) {
    const ty = by + Math.min(bh - 14, 24);
    ctx.fillStyle = bubble.shout ? "#FEF08A" : "#F6EFE2";
    ctx.beginPath();
    ctx.moveTo(bx + bw - 1, ty - 6);
    ctx.lineTo(bx + bw + 13, ty + 2);
    ctx.lineTo(bx + bw - 1, ty + 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bx + bw, ty - 6);
    ctx.lineTo(bx + bw + 13, ty + 2);
    ctx.lineTo(bx + bw, ty + 8);
    ctx.stroke();
  } else {
    const tailX = Math.max(bx + 14, Math.min(bx + bw - 14, targetPt.x));
    ctx.fillStyle = bubble.shout ? "#FEF08A" : "#F6EFE2";
    ctx.beginPath();
    ctx.moveTo(tailX - 6, by + bh - 1);
    ctx.lineTo(tailX + 2, by + bh + 11);
    ctx.lineTo(tailX + 8, by + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tailX - 6, by + bh);
    ctx.lineTo(tailX + 2, by + bh + 11);
    ctx.lineTo(tailX + 8, by + bh);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#141218";
  lines.forEach((ln, i) => {
    ctx.fillText(ln, bx + bw / 2, by + 20 + i * lineH);
  });
  ctx.restore();
}

function drawReelOverlay(ctx, pose) {
  const { index, scene, localT, progress } = pose.sceneInfo;

  // 1. 5-Segment Instagram Reel Progress Bar at Top
  const barY = 12;
  const gap = 4;
  const segW = (336 - gap * 4) / 5;
  for (let i = 0; i < 5; i++) {
    const sx = 12 + i * (segW + gap);
    ctx.fillStyle = "rgba(246, 239, 226, 0.25)";
    drawRoundedRect(ctx, sx, barY, segW, 4, 2);
    ctx.fill();

    let fillRatio = 0;
    if (i < index) fillRatio = 1;
    else if (i === index) fillRatio = progress;

    if (fillRatio > 0) {
      ctx.fillStyle = scene.accent;
      drawRoundedRect(ctx, sx, barY, Math.max(3, segW * fillRatio), 4, 2);
      ctx.fill();
    }
  }

  // 2. Punchy Reel-Style Title Banner
  const pop = easeOutCubic(clamp01(localT / 0.35));
  ctx.save();
  ctx.translate(180, 56);
  ctx.scale(0.92 + 0.08 * pop, 0.92 + 0.08 * pop);

  drawRoundedRect(ctx, -162, -28, 324, 62, 10);
  ctx.fillStyle = "rgba(14, 13, 17, 0.88)";
  ctx.fill();
  ctx.strokeStyle = scene.accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#F6EFE2";
  ctx.font = '700 21px "Oswald", sans-serif';
  ctx.fillText(scene.title.toUpperCase(), 0, -2);

  ctx.fillStyle = scene.accent;
  ctx.font = '700 12px "Silkscreen", "Courier New", monospace';
  ctx.fillText(scene.subtitle.toUpperCase(), 0, 20);
  ctx.restore();

  // 3. Scene 5 VERO 3 Stamp on Punchline
  if (pose.punchlineStamp) {
    ctx.save();
    ctx.translate(106, 368);
    ctx.rotate((-9 * Math.PI) / 180);
    ctx.fillStyle = "rgba(14, 13, 17, 0.9)";
    ctx.fillRect(-68, -24, 136, 48);
    ctx.strokeStyle = "#F04444";
    ctx.lineWidth = 3;
    ctx.strokeRect(-68, -24, 136, 48);

    ctx.textAlign = "center";
    ctx.fillStyle = "#F04444";
    ctx.font = '700 20px "Oswald", sans-serif';
    ctx.fillText("VERO 3", 0, 1);
    ctx.font = '700 10px "Silkscreen", "Courier New", monospace';
    ctx.fillText("MINT ROPE", 0, 16);
    ctx.restore();
  }

  // 4. Watermark Footer
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(246, 239, 226, 0.85)";
  ctx.font = '700 11px "Silkscreen", "Courier New", monospace';
  ctx.fillText("@ST.GEORGE.CRAG.ADDICTS", 14, 622);
}

function renderFrame(ctx, t) {
  const pose = evaluatePoseAtTime(t);
  drawBackground(ctx, t);
  const belayPt = drawBelayer(ctx, pose.belayer, t);
  const climbPt = drawClimber(ctx, pose.climber);
  drawDynamicRope(ctx, belayPt, climbPt, pose.rope, t);

  if (pose.climber.bubble) {
    drawSpeechBubble(ctx, pose.climber.bubble, {
      x: pose.climber.x,
      y: pose.climber.mode === "standing" ? pose.climber.y - 36 : pose.climber.y,
      placeLeft: pose.climber.mode === "victory"
    });
  }
  if (pose.belayer.bubble) {
    drawSpeechBubble(ctx, pose.belayer.bubble, {
      x: pose.belayer.x,
      y: pose.belayer.y - 40
    });
  }

  drawReelOverlay(ctx, pose);
}

/* ---------- Browser Player Controller ---------- */

if (typeof document !== "undefined") {
  const state = {
    t: 0,
    playing: true,
    lastRafTs: null,
    rafId: null
  };

  const dom = {};

  function cacheDom() {
    dom.canvas = document.getElementById("reel-canvas");
    dom.audioUnlockPill = document.getElementById("audio-unlock-pill");
    dom.playPauseBtn = document.getElementById("play-pause-btn");
    dom.iconPause = document.getElementById("icon-pause");
    dom.iconPlay = document.getElementById("icon-play");
    dom.playPauseLabel = document.getElementById("play-pause-label");
    dom.replayBtn = document.getElementById("replay-btn");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.sfxIconOn = document.getElementById("sfx-icon-on");
    dom.sfxIconOff = document.getElementById("sfx-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");
    dom.scrubber = document.getElementById("timeline-scrubber");
    dom.timecodeDisplay = document.getElementById("timecode-display");
    dom.scenePills = document.querySelectorAll(".scene-pill");
  }

  function setupCanvasResolution() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    dom.canvas.width = 360 * dpr;
    dom.canvas.height = 640 * dpr;
    const ctx = dom.canvas.getContext("2d");
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `00:${String(s).padStart(2, "0")}`;
  }

  function syncUi() {
    dom.scrubber.value = state.t.toFixed(2);
    dom.timecodeDisplay.textContent = `${formatSec(state.t)} / 00:25`;

    const activeIdx = getSceneAtTime(state.t).index;
    dom.scenePills.forEach((pill) => {
      pill.classList.toggle("is-active", Number(pill.dataset.scene) === activeIdx);
    });

    dom.iconPause.hidden = !state.playing;
    dom.iconPlay.hidden = state.playing;
    dom.playPauseLabel.textContent = state.playing ? "Pause" : "Play";
    dom.playPauseBtn.setAttribute(
      "aria-label",
      state.playing ? "Pause animation" : "Play animation"
    );

    const sfxOn = CartoonAudio.isEnabled();
    dom.soundToggleBtn.setAttribute("aria-pressed", sfxOn ? "true" : "false");
    dom.sfxIconOn.hidden = !sfxOn;
    dom.sfxIconOff.hidden = sfxOn;
    dom.soundToggleLabel.textContent = sfxOn ? "Sound FX On" : "Sound FX Off";

    dom.audioUnlockPill.hidden = !sfxOn || CartoonAudio.isUnlocked();
  }

  function drawCurrent() {
    const ctx = dom.canvas.getContext("2d");
    if (!ctx) return;
    renderFrame(ctx, state.t);
    syncUi();
  }

  function tick(ts) {
    if (state.lastRafTs === null) state.lastRafTs = ts;
    const dt = Math.min(0.1, (ts - state.lastRafTs) / 1000);
    state.lastRafTs = ts;

    if (state.playing) {
      const prevT = state.t;
      state.t = Math.min(TOTAL_DURATION, state.t + dt);
      CartoonAudio.triggerCuesForTime(prevT, state.t);
      drawCurrent();

      if (state.t >= TOTAL_DURATION) {
        state.playing = false;
        syncUi();
      }
    }

    state.rafId = requestAnimationFrame(tick);
  }

  function jumpToTime(targetSec, resumePlay = true) {
    CartoonAudio.unlock();
    CartoonAudio.resetCuesBefore(targetSec);
    state.t = Math.max(0, Math.min(TOTAL_DURATION, targetSec));
    state.playing = resumePlay;
    state.lastRafTs = null;
    drawCurrent();
  }

  function bindEvents() {
    const handleUnlock = () => {
      CartoonAudio.unlock();
      syncUi();
    };

    dom.audioUnlockPill.addEventListener("click", handleUnlock);
    dom.canvas.addEventListener("click", () => {
      CartoonAudio.unlock();
      if (state.t >= TOTAL_DURATION) {
        jumpToTime(0, true);
      } else {
        state.playing = !state.playing;
        state.lastRafTs = null;
        syncUi();
      }
    });

    dom.playPauseBtn.addEventListener("click", () => {
      CartoonAudio.unlock();
      if (state.t >= TOTAL_DURATION) {
        jumpToTime(0, true);
      } else {
        state.playing = !state.playing;
        state.lastRafTs = null;
        syncUi();
      }
    });

    dom.replayBtn.addEventListener("click", () => {
      jumpToTime(0, true);
    });

    dom.soundToggleBtn.addEventListener("click", () => {
      CartoonAudio.toggle();
      syncUi();
    });

    dom.scrubber.addEventListener("input", () => {
      CartoonAudio.unlock();
      const target = Number(dom.scrubber.value) || 0;
      CartoonAudio.resetCuesBefore(target);
      state.t = target;
      state.lastRafTs = null;
      drawCurrent();
    });

    dom.scenePills.forEach((pill) => {
      pill.addEventListener("click", () => {
        const idx = Number(pill.dataset.scene) || 0;
        const scene = SCENES[idx] || SCENES[0];
        jumpToTime(scene.start + 0.05, true);
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        dom.playPauseBtn.click();
      } else if (e.key === "r" || e.key === "R") {
        dom.replayBtn.click();
      } else if (e.key === "m" || e.key === "M") {
        dom.soundToggleBtn.click();
      } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        jumpToTime(SCENES[idx].start + 0.05, true);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    cacheDom();
    CartoonAudio.init();
    setupCanvasResolution();

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}

    bindEvents();
    drawCurrent();
    state.rafId = requestAnimationFrame(tick);
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    TOTAL_DURATION,
    SCENES,
    getSceneAtTime,
    evaluatePoseAtTime
  };
}
