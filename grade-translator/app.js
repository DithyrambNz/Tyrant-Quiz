/* ==========================================================================
   US vs. UK Crag Grade Translator — Engine, Rhys Mode & PNG Card Generator
   100% Client-Side Static App (Zero Build Step / Zero Dependencies)
   ========================================================================== */

const RHYS_PREF_KEY = "stg_grade_rhys_v1";
const SOUND_PREF_KEY = "stg_grade_sound_v1";

/* ---------- 8-Bit Web Audio Synthesizer ---------- */

const SoundEngine = (() => {
  let ctx = null;
  let enabled = true;

  function init() {
    try {
      const saved = localStorage.getItem(SOUND_PREF_KEY);
      if (saved === "0") enabled = false;
    } catch (_) {
      enabled = true;
    }
    return enabled;
  }

  function getCtx() {
    if (!enabled) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function playTone(freqStart, freqEnd, duration, type = "square", peakGain = 0.04) {
    const audio = getCtx();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, freqEnd), now + duration);

      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch (_) {}
  }

  return {
    init,
    isEnabled: () => enabled,
    toggle() {
      enabled = !enabled;
      try {
        localStorage.setItem(SOUND_PREF_KEY, enabled ? "1" : "0");
      } catch (_) {}
      return enabled;
    },
    playStep(gradeId) {
      const base = 240 + (Number(gradeId) || 0) * 18;
      playTone(base, base * 1.18, 0.05, "square", 0.038);
    },
    playRhysToggle(on) {
      playTone(on ? 392 : 523, on ? 659 : 293, 0.12, "triangle", 0.055);
    },
    playMockneyAlarm() {
      playTone(185, 92, 0.18, "sawtooth", 0.065);
    }
  };
})();

/* ---------- Pure Bidirectional Grade, Ego & Mockney Logic ---------- */

function findGradeBySystem(system, value, data) {
  const grades = (data && data.grades) || [];
  if (!grades.length) return null;

  const normalized = String(value || "").trim().toLowerCase();
  if (system === "id") {
    const idx = Math.max(0, Math.min(grades.length - 1, Number(value) || 0));
    return grades[idx];
  }

  const matched = grades.find((g) => {
    if (system === "yds") return g.yds.toLowerCase() === normalized;
    if (system === "uk") {
      return (
        g.uk.toLowerCase() === normalized ||
        g.ukSelectLabel.toLowerCase() === normalized
      );
    }
    if (system === "french") return g.french.toLowerCase() === normalized;
    return false;
  });

  return matched || grades[0];
}

function detectMockney(text, data) {
  const input = String(text || "");
  if (!input.trim()) return [];
  const terms = (data && data.mockneyTerms) || [];
  const found = [];

  terms.forEach((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(input)) {
      found.push(term);
    }
  });

  return [...new Set(found)];
}

function computeEgoVerdict(grade, style) {
  const g = grade || { id: 12, yds: "5.11c", uk: "E4 6a" };
  const isTr = style === "tr";

  if (!isTr) {
    if (g.id >= 18) {
      return {
        style: "lead",
        styleLabel: "LEAD",
        braggingPct: 100,
        stampWord: "APEX SHARP-END",
        stampCode: "ZERO BOLT SHAME",
        stampColor: "#6CC47E",
        color: "#6CC47E",
        line: `${g.yds} Lead = Full sharp-end street cred. You earned post-crag tacos.`
      };
    }
    if (g.id >= 8) {
      return {
        style: "lead",
        styleLabel: "LEAD",
        braggingPct: 100,
        stampWord: "SHARP-END VERIFIED",
        stampCode: "FULL CREDIT",
        stampColor: "#6CC47E",
        color: "#6CC47E",
        line: `${g.yds} Lead = Certified sharp-end send (${g.uk} courage intact).`
      };
    }
    return {
      style: "lead",
      styleLabel: "LEAD",
      braggingPct: 95,
      stampWord: "HONEST LEAD",
      stampCode: "NO EXCUSES",
      stampColor: "#6CC47E",
      color: "#6CC47E",
      line: `${g.yds} Lead = Solid crag craft. Clean lead beats a silent top-rope brag.`
    };
  }

  // Top-Rope Ego Adjuster
  if (g.id <= 5) {
    return {
      style: "tr",
      styleLabel: "TOP ROPE",
      braggingPct: 45,
      stampWord: "COSY TOP-ROPE",
      stampCode: "NO DRAWS CARRIED",
      stampColor: "#F59E0B",
      color: "#F59E0B",
      line: `${g.yds} TR = Fun warmup laps, zero bragging rights in the WhatsApp group.`
    };
  }
  if (g.id <= 13) {
    return {
      style: "tr",
      styleLabel: "TOP ROPE",
      braggingPct: 68,
      stampWord: "TOP-ROPE DISCOUNT",
      stampCode: "WHO HUNG DRAWS?",
      stampColor: "#F59E0B",
      color: "#F59E0B",
      line: `${g.yds} TR = Respectable, but did you carry the draws?`
    };
  }
  return {
    style: "tr",
    styleLabel: "TOP ROPE",
    braggingPct: 78,
    stampWord: "HEADPOINT REHEARSAL",
    stampCode: "LEAD IT NEXT",
    stampColor: "#E8923A",
    color: "#E8923A",
    line: `${g.yds} TR = Strong pulling, mate — now untie the backup and take the sharp end.`
  };
}

function makeSerialCode(yds, style, rhysMode, climberName) {
  const seed = `${yds}|${style}|${rhysMode}|${climberName}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `GRD-${1000 + Math.abs(hash)}`;
}

function buildGradeCardModel(input, data) {
  const grade = findGradeBySystem("id", input.gradeId, data);
  const style = input.style === "tr" ? "tr" : "lead";
  const rhysMode = Boolean(input.rhysMode);
  const climberName = String(input.climberName || "").trim();
  const routeName = String(input.routeName || "").trim();
  const notes = String(input.notes || "").trim();

  const ego = computeEgoVerdict(grade, style);
  const combinedText = [routeName, notes].filter(Boolean).join(" ");
  const mockneyMatches = rhysMode ? detectMockney(combinedText, data) : [];

  let subjectLine = "ST. GEORGE ↔ NORTH WALES BENCHMARK";
  if (climberName && routeName) {
    subjectLine = `${climberName} — ${routeName}`;
  } else if (routeName) {
    subjectLine = routeName;
  } else if (climberName) {
    subjectLine = `${climberName} · Grade Audit`;
  }

  const stamp =
    mockneyMatches.length > 0
      ? {
          word: "MOCKNEY VIOLATION",
          code: `CAUGHT: ${mockneyMatches[0].toUpperCase()}`,
          color: "#F04444"
        }
      : {
          word: ego.stampWord,
          code: ego.stampCode,
          color: ego.stampColor
        };

  return {
    serial: makeSerialCode(grade.yds, style, rhysMode, climberName || routeName),
    grade,
    style,
    rhysMode,
    climberName,
    routeName,
    notes,
    subjectLine,
    ego,
    stamp,
    mockneyMatches,
    mockneyRebuke: mockneyMatches.length > 0 ? data.mockneyRebuke : ""
  };
}

/* ---------- Browser Controller ---------- */

if (typeof document !== "undefined") {
  const data = window.GRADE_TRANSLATOR_DATA;
  const state = {
    gradeId: 12, // Default: 5.11c / E4 6a / 6c+/7a
    style: "lead",
    rhysMode: false,
    lastMockneyKey: ""
  };

  const dom = {};

  function cacheDom() {
    dom.brandHomeBtn = document.getElementById("brand-home-btn");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.soundIconOn = document.getElementById("sound-icon-on");
    dom.soundIconOff = document.getElementById("sound-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");

    dom.selectYds = document.getElementById("select-yds");
    dom.selectUk = document.getElementById("select-uk");
    dom.selectFrench = document.getElementById("select-french");
    dom.stepDownBtn = document.getElementById("step-down-btn");
    dom.stepUpBtn = document.getElementById("step-up-btn");
    dom.benchmarkPresets = document.getElementById("benchmark-presets");

    dom.styleBtns = document.querySelectorAll(".style-btn");
    dom.egoLiveLine = document.getElementById("ego-live-line");
    dom.rhysModeBtn = document.getElementById("rhys-mode-btn");
    dom.rhysSwitchState = document.getElementById("rhys-switch-state");

    dom.climberInput = document.getElementById("climber-input");
    dom.routeInput = document.getElementById("route-input");
    dom.notesInput = document.getElementById("notes-input");
    dom.mockneyAlert = document.getElementById("mockney-alert");
    dom.mockneyTermsList = document.getElementById("mockney-terms-list");
    dom.mockneyRebukeText = document.getElementById("mockney-rebuke-text");

    dom.realityCommitmentBadge = document.getElementById("reality-commitment-badge");
    dom.commitmentPips = document.getElementById("commitment-pips");
    dom.commitmentLabel = document.getElementById("commitment-label");
    dom.realityProtection = document.getElementById("reality-protection");
    dom.realityCrux = document.getElementById("reality-crux");
    dom.rhysLivePanel = document.getElementById("rhys-live-panel");
    dom.rhysLiveQuote = document.getElementById("rhys-live-quote");

    dom.cardTierPill = document.getElementById("card-tier-pill");
    dom.cardSerial = document.getElementById("card-serial");
    dom.cardSubjectLine = document.getElementById("card-subject-line");
    dom.cardValYds = document.getElementById("card-val-yds");
    dom.cardValUk = document.getElementById("card-val-uk");
    dom.cardValFrench = document.getElementById("card-val-french");
    dom.cardBraggingPct = document.getElementById("card-bragging-pct");
    dom.cardStylePill = document.getElementById("card-style-pill");
    dom.cardEgoVerdict = document.getElementById("card-ego-verdict");
    dom.cardStamp = document.getElementById("card-stamp");
    dom.cardStampWord = document.getElementById("card-stamp-word");
    dom.cardStampCode = document.getElementById("card-stamp-code");
    dom.cardCommitmentText = document.getElementById("card-commitment-text");
    dom.cardProtectionText = document.getElementById("card-protection-text");
    dom.cardCruxText = document.getElementById("card-crux-text");
    dom.cardRhysBox = document.getElementById("card-rhys-box");
    dom.cardRhysText = document.getElementById("card-rhys-text");
    dom.cardMockneyNote = document.getElementById("card-mockney-note");
    dom.cardFooterUrl = document.getElementById("card-footer-url");

    dom.downloadPngBtn = document.getElementById("download-png-btn");
    dom.printCardBtn = document.getElementById("print-card-btn");
    dom.copyWhatsappBtn = document.getElementById("copy-whatsapp-btn");
    dom.copyWhatsappLabel = document.getElementById("copy-whatsapp-label");
    dom.nativeShareBtn = document.getElementById("native-share-btn");
    dom.actionFeedback = document.getElementById("action-feedback");

    dom.exportCanvas = document.getElementById("export-canvas");
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function syncSoundButton() {
    const on = SoundEngine.isEnabled();
    dom.soundToggleBtn.setAttribute("aria-pressed", on ? "true" : "false");
    dom.soundIconOn.hidden = !on;
    dom.soundIconOff.hidden = on;
    dom.soundToggleLabel.textContent = on ? "SFX On" : "Muted";
  }

  function populateSelects() {
    dom.selectYds.textContent = "";
    dom.selectUk.textContent = "";
    dom.selectFrench.textContent = "";

    data.grades.forEach((g) => {
      const o1 = document.createElement("option");
      o1.value = g.yds;
      o1.textContent = g.yds;
      dom.selectYds.appendChild(o1);

      const o2 = document.createElement("option");
      o2.value = g.ukSelectLabel;
      o2.textContent = g.ukSelectLabel;
      dom.selectUk.appendChild(o2);

      const o3 = document.createElement("option");
      o3.value = g.french;
      o3.textContent = g.french;
      dom.selectFrench.appendChild(o3);
    });
  }

  function buildPresets() {
    dom.benchmarkPresets.textContent = "";
    data.presets.forEach((p) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.dataset.yds = p.yds;
      btn.textContent = p.label;
      btn.addEventListener("click", () => {
        const g = findGradeBySystem("yds", p.yds, data);
        if (g) {
          state.gradeId = g.id;
          SoundEngine.playStep(g.id);
          renderAll();
        }
      });
      dom.benchmarkPresets.appendChild(btn);
    });
  }

  function renderAll() {
    const model = buildGradeCardModel(
      {
        gradeId: state.gradeId,
        style: state.style,
        rhysMode: state.rhysMode,
        climberName: dom.climberInput.value,
        routeName: dom.routeInput.value,
        notes: dom.notesInput.value
      },
      data
    );

    const g = model.grade;

    // Sync bidirectional selects & stepper bounds
    dom.selectYds.value = g.yds;
    dom.selectUk.value = g.ukSelectLabel;
    dom.selectFrench.value = g.french;
    dom.stepDownBtn.disabled = g.id <= 0;
    dom.stepUpBtn.disabled = g.id >= data.grades.length - 1;

    dom.benchmarkPresets.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.yds === g.yds);
    });

    // Sync toggles
    dom.styleBtns.forEach((btn) => {
      const active = btn.dataset.style === state.style;
      btn.classList.toggle("is-selected", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    });
    dom.egoLiveLine.textContent = model.ego.line;
    dom.egoLiveLine.style.color = model.ego.color;

    document.body.dataset.rhys = state.rhysMode ? "on" : "off";
    dom.rhysModeBtn.setAttribute("aria-checked", state.rhysMode ? "true" : "false");
    dom.rhysSwitchState.textContent = state.rhysMode ? "ON" : "OFF";

    // Mockney Detector live banner
    if (model.mockneyMatches.length > 0) {
      dom.mockneyAlert.hidden = false;
      dom.mockneyTermsList.textContent = model.mockneyMatches
        .map((t) => `"${t}"`)
        .join(", ");
      dom.mockneyRebukeText.textContent = model.mockneyRebuke;
      const key = model.mockneyMatches.join(",");
      if (key !== state.lastMockneyKey) {
        SoundEngine.playMockneyAlarm();
        state.lastMockneyKey = key;
      }
    } else {
      dom.mockneyAlert.hidden = true;
      state.lastMockneyKey = "";
    }

    // Reality Check Panel
    dom.realityCommitmentBadge.textContent = g.tier.toUpperCase();
    dom.realityCommitmentBadge.style.color = g.color;
    dom.commitmentLabel.textContent = g.commitmentLabel;
    dom.commitmentPips.textContent = "";
    for (let i = 1; i <= 5; i++) {
      const pip = document.createElement("span");
      pip.className = "commit-pip" + (i <= g.commitmentLevel ? " is-on" : "");
      if (i <= g.commitmentLevel) {
        pip.style.backgroundColor = g.color;
      }
      dom.commitmentPips.appendChild(pip);
    }
    dom.realityProtection.textContent = g.protection;
    dom.realityCrux.textContent = g.cruxNote;

    if (state.rhysMode) {
      dom.rhysLivePanel.hidden = false;
      dom.rhysLiveQuote.textContent = `"${g.rhysQuote}"`;
    } else {
      dom.rhysLivePanel.hidden = true;
    }

    // Collectible Shareable Card
    dom.cardTierPill.textContent = g.tier.toUpperCase();
    dom.cardTierPill.style.color = g.color;
    dom.cardTierPill.style.borderColor = g.color;
    dom.cardSerial.textContent = `#${model.serial}`;
    dom.cardSubjectLine.textContent = model.subjectLine;

    dom.cardValYds.textContent = g.yds;
    dom.cardValUk.textContent = g.uk;
    dom.cardValUk.style.color = g.color;
    dom.cardValFrench.textContent = g.french;

    dom.cardBraggingPct.textContent = `${model.ego.braggingPct}%`;
    dom.cardBraggingPct.style.color = model.ego.color;
    dom.cardStylePill.textContent = model.ego.styleLabel;
    dom.cardStylePill.style.color = model.ego.color;
    dom.cardEgoVerdict.textContent = model.ego.line;

    dom.cardStampWord.textContent = model.stamp.word;
    dom.cardStampCode.textContent = model.stamp.code;
    const stampBox = dom.cardStamp.querySelector(".stamp-box");
    stampBox.style.borderColor = model.stamp.color;
    stampBox.style.outlineColor = model.stamp.color;
    stampBox.style.color = model.stamp.color;

    dom.cardCommitmentText.textContent = g.commitmentLabel;
    dom.cardCommitmentText.style.color = g.color;
    dom.cardProtectionText.textContent = g.protection;
    dom.cardCruxText.textContent = model.notes
      ? `Notes: ${model.notes}`
      : `Crux: ${g.cruxNote}`;

    if (model.rhysMode) {
      dom.cardRhysBox.hidden = false;
      dom.cardRhysText.textContent = `"${g.rhysQuote}"`;
      if (model.mockneyMatches.length > 0) {
        dom.cardMockneyNote.hidden = false;
        dom.cardMockneyNote.textContent = `${model.mockneyRebuke} (Flagged: ${model.mockneyMatches.join(", ")})`;
      } else {
        dom.cardMockneyNote.hidden = true;
      }
    } else {
      dom.cardRhysBox.hidden = true;
    }

    dom.cardFooterUrl.textContent = getDisplayUrl();
    dom.actionFeedback.textContent = "";
    dom.copyWhatsappLabel.textContent = "Copy WhatsApp Card";

    renderGradeCanvas(model);
    updateNativeShareVisibility();
  }

  function getShareUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.href.split("#")[0];
    }
    return data.shareBaseUrl;
  }

  function getDisplayUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return `${window.location.host}${window.location.pathname.replace(/index\.html$/i, "").replace(/\/$/, "")}`;
    }
    return "dithyrambnz.github.io/Tyrant-Quiz/grade-translator";
  }

  /* ---------- Native 1080x1350 Canvas PNG Generator ---------- */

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

  function wrapCanvasText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  async function renderGradeCanvas(model) {
    const canvas = dom.exportCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}

    const W = 1080;
    const H = 1350;
    const g = model.grade;

    // 1. Foil Frame + Basalt Background
    ctx.clearRect(0, 0, W, H);
    const foil = ctx.createLinearGradient(0, 0, W, H);
    if (model.rhysMode) {
      foil.addColorStop(0, "#34D399");
      foil.addColorStop(0.48, "#7F1D1D");
      foil.addColorStop(1, "#F59E0B");
    } else {
      foil.addColorStop(0, "#F59E0B");
      foil.addColorStop(0.45, "#7C2D12");
      foil.addColorStop(1, "#F59E0B");
    }
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#121017";
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();

    const glow = ctx.createRadialGradient(540, 140, 40, 540, 280, 740);
    glow.addColorStop(
      0,
      model.rhysMode ? "rgba(52, 211, 153, 0.16)" : "rgba(232, 146, 58, 0.18)"
    );
    glow.addColorStop(0.55, "rgba(24, 22, 30, 0.25)");
    glow.addColorStop(1, "rgba(12, 11, 16, 0.92)");
    ctx.fillStyle = glow;
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();

    ctx.strokeStyle = "#3D364B";
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 16);
    ctx.stroke();

    // 2. Top Club Badge & Serial
    drawRoundedRect(ctx, 74, 72, 520, 54, 27);
    ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.moveTo(98, 110);
    ctx.lineTo(112, 86);
    ctx.lineTo(122, 100);
    ctx.lineTo(129, 90);
    ctx.lineTo(140, 110);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#FBBF24";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", 154, 106);

    ctx.textAlign = "right";
    ctx.fillStyle = "#CFC6B8";
    ctx.font = '700 22px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`#${model.serial}`, W - 76, 107);

    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(74, 148);
    ctx.lineTo(W - 74, 148);
    ctx.stroke();

    // 3. Header & Subject Line
    ctx.textAlign = "left";
    ctx.fillStyle = "#5CC8FF";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("OFFICIAL GRADE TRANSLATION CARD", 74, 190);

    ctx.fillStyle = "#F6EFE2";
    let subjSize = 44;
    const upperSubj = model.subjectLine.toUpperCase();
    ctx.font = `700 ${subjSize}px "Oswald", sans-serif`;
    while (subjSize > 26 && ctx.measureText(upperSubj).width > W - 150) {
      subjSize -= 2;
      ctx.font = `700 ${subjSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperSubj, 74, 246);

    // 4. 3-Column Grade Triad Boxes
    const triadY = 278;
    const boxW = 292;
    const boxH = 186;
    const gap = 28;
    const triadData = [
      { label: "US YDS", val: g.yds, accent: false, valColor: "#F6EFE2" },
      { label: "UK TRAD", val: g.uk, accent: true, valColor: g.color },
      { label: "FRENCH SPORT", val: g.french, accent: false, valColor: "#F6EFE2" }
    ];

    triadData.forEach((item, idx) => {
      const bx = 74 + idx * (boxW + gap);
      drawRoundedRect(ctx, bx, triadY, boxW, boxH, 14);
      ctx.fillStyle = item.accent ? "#1B1722" : "#100E15";
      ctx.fill();
      ctx.strokeStyle = item.accent ? "#F59E0B" : "#3C354A";
      ctx.lineWidth = item.accent ? 3 : 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#A69D90";
      ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
      ctx.fillText(item.label, bx + boxW / 2, triadY + 46);

      ctx.fillStyle = item.valColor;
      let gSize = 68;
      ctx.font = `700 ${gSize}px "Oswald", sans-serif`;
      while (gSize > 32 && ctx.measureText(item.val).width > boxW - 28) {
        gSize -= 2;
        ctx.font = `700 ${gSize}px "Oswald", sans-serif`;
      }
      ctx.fillText(item.val, bx + boxW / 2, triadY + 132);
    });

    // 5. Ego Adjuster & Stamp Panel
    const egoY = 490;
    drawRoundedRect(ctx, 74, egoY, W - 148, 224, 14);
    ctx.fillStyle = "#18161E";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("BRAGGING RIGHTS RATING", 104, egoY + 44);

    ctx.fillStyle = model.ego.color;
    ctx.font = '700 62px "Oswald", sans-serif';
    ctx.fillText(`${model.ego.braggingPct}%`, 104, egoY + 114);

    ctx.fillStyle = model.ego.color;
    ctx.font = '700 22px "Silkscreen", "Courier New", monospace';
    ctx.fillText(model.ego.styleLabel, 240, egoY + 106);

    ctx.fillStyle = "#F6EFE2";
    ctx.font = '500 22px "IBM Plex Sans", sans-serif';
    const egoLines = wrapCanvasText(ctx, model.ego.line, 490).slice(0, 2);
    egoLines.forEach((line, idx) => {
      ctx.fillText(line, 104, egoY + 160 + idx * 30);
    });

    // Angled Rubber Stamp (Right)
    ctx.save();
    ctx.translate(814, egoY + 112);
    ctx.rotate((-7 * Math.PI) / 180);
    ctx.fillStyle = "rgba(14, 13, 17, 0.92)";
    ctx.fillRect(-158, -68, 316, 136);
    ctx.strokeStyle = model.stamp.color;
    ctx.lineWidth = 6;
    ctx.strokeRect(-158, -68, 316, 136);

    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-142, -52, 284, 104);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = model.stamp.color;
    let stSize = 32;
    ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    while (stSize > 20 && ctx.measureText(model.stamp.word).width > 264) {
      stSize -= 2;
      ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(model.stamp.word, 0, 4);

    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    let codeSize = 16;
    while (codeSize > 12 && ctx.measureText(model.stamp.code).width > 264) {
      codeSize -= 1;
      ctx.font = `700 ${codeSize}px "Silkscreen", "Courier New", monospace`;
    }
    ctx.fillText(model.stamp.code, 0, 38);
    ctx.restore();

    // 6. Grade Reality Check Box
    const realY = 738;
    const realH = model.rhysMode ? 242 : 478;
    drawRoundedRect(ctx, 74, realY, W - 148, realH, 14);
    ctx.fillStyle = "#0F0D14";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("GRADE REALITY CHECK", 104, realY + 42);

    ctx.textAlign = "right";
    ctx.fillStyle = g.color;
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText(g.commitmentLabel.toUpperCase(), W - 104, realY + 42);

    ctx.textAlign = "left";
    const rCopy = `${g.protection} ${model.notes ? "Notes: " + model.notes : g.cruxNote}`;
    let rFont = model.rhysMode ? 22 : 27;
    let rLines = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      ctx.font = `500 ${rFont}px "IBM Plex Sans", sans-serif`;
      rLines = wrapCanvasText(ctx, rCopy, W - 208);
      if (rLines.length * (rFont + 9) <= realH - 82) {
        break;
      }
      if (rFont > 17) rFont -= 1;
    }

    ctx.fillStyle = "#F6EFE2";
    ctx.font = `500 ${rFont}px "IBM Plex Sans", sans-serif`;
    rLines.forEach((line, idx) => {
      ctx.fillText(line, 104, realY + 84 + idx * (rFont + 9));
    });

    // 7. Rhys Verdict & Mockney Detector Box (when Rhys Mode ON)
    if (model.rhysMode) {
      const rhysY = 1002;
      const rhysH = 234;
      drawRoundedRect(ctx, 74, rhysY, W - 148, rhysH, 14);
      ctx.fillStyle = "rgba(52, 211, 153, 0.1)";
      ctx.fill();
      ctx.strokeStyle = "#34D399";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = "#34D399";
      ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
      ctx.fillText("RHYS MODE VERDICT · CYMRU APPROVED", 104, rhysY + 40);

      const hasMockney = model.mockneyMatches.length > 0;
      const quoteStr = `"${g.rhysQuote}"`;
      const warnStr = hasMockney
        ? `${model.mockneyRebuke} (Flagged: ${model.mockneyMatches.join(", ")})`
        : "";

      let qFont = 23;
      let wFont = 19;
      let qLines = [];
      let wLines = [];
      for (let attempt = 0; attempt < 6; attempt++) {
        ctx.font = `600 ${qFont}px "IBM Plex Sans", sans-serif`;
        qLines = wrapCanvasText(ctx, quoteStr, W - 208);
        ctx.font = `600 ${wFont}px "IBM Plex Sans", sans-serif`;
        wLines = hasMockney ? wrapCanvasText(ctx, warnStr, W - 208) : [];
        const totalH =
          qLines.length * (qFont + 8) +
          (hasMockney ? 14 + wLines.length * (wFont + 7) : 0);
        if (totalH <= rhysH - 72) {
          break;
        }
        if (qFont > 18) qFont -= 1;
        if (wFont > 16) wFont -= 1;
      }

      ctx.fillStyle = "#F6EFE2";
      ctx.font = `600 ${qFont}px "IBM Plex Sans", sans-serif`;
      const qTop = rhysY + 80;
      qLines.forEach((line, idx) => {
        ctx.fillText(line, 104, qTop + idx * (qFont + 8));
      });

      if (hasMockney) {
        ctx.fillStyle = "#FCA5A5";
        ctx.font = `600 ${wFont}px "IBM Plex Sans", sans-serif`;
        const wTop = qTop + qLines.length * (qFont + 8) + 12;
        wLines.forEach((line, idx) => {
          ctx.fillText(line, 104, wTop + idx * (wFont + 7));
        });
      }
    }

    // 8. Footer
    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", 74, 1280);

    ctx.textAlign = "right";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    ctx.fillText("US ↔ UK ↔ FR GRADE TRANSLATOR", W - 74, 1280);
  }

  /* ---------- Export & Copy Actions ---------- */

  function makeSlug(str) {
    return (
      String(str || "grade")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "grade"
    );
  }

  function getCurrentModel() {
    return buildGradeCardModel(
      {
        gradeId: state.gradeId,
        style: state.style,
        rhysMode: state.rhysMode,
        climberName: dom.climberInput.value,
        routeName: dom.routeInput.value,
        notes: dom.notesInput.value
      },
      data
    );
  }

  async function downloadPngCard() {
    const model = getCurrentModel();
    await renderGradeCanvas(model);
    const filename = `grade-translator-${makeSlug(model.grade.yds)}-${makeSlug(model.grade.uk)}.png`;

    try {
      if (dom.exportCanvas.toBlob) {
        dom.exportCanvas.toBlob((blob) => {
          if (!blob) return;
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          dom.actionFeedback.textContent =
            "Grade Card PNG downloaded — drop it straight into WhatsApp!";
        }, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dom.exportCanvas.toDataURL("image/png");
        link.download = filename;
        link.click();
        dom.actionFeedback.textContent =
          "Grade Card PNG downloaded — drop it straight into WhatsApp!";
      }
    } catch (_) {
      dom.actionFeedback.textContent = "Could not export PNG in this browser.";
    }
  }

  function updateNativeShareVisibility() {
    if (!dom.nativeShareBtn) return;
    const canShareFiles =
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      typeof File === "function";
    dom.nativeShareBtn.hidden = !canShareFiles;
  }

  async function shareCardNative() {
    const model = getCurrentModel();
    await renderGradeCanvas(model);
    const filename = `grade-translator-${makeSlug(model.grade.yds)}.png`;

    dom.exportCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${model.grade.yds} = ${model.grade.uk} = ${model.grade.french}`,
            text: `${model.subjectLine}: ${model.grade.yds} (US) ↔ ${model.grade.uk} (UK) ↔ ${model.grade.french} (FR)`,
            files: [file]
          });
          dom.actionFeedback.textContent = "Shared Grade Card!";
        } else {
          await downloadPngCard();
        }
      } catch (_) {}
    }, "image/png");
  }

  async function copyWhatsAppCard() {
    const model = getCurrentModel();
    const g = model.grade;
    const lines = [
      `*THE ST. GEORGE CRAG ADDICTS — GRADE TRANSLATOR*`,
      `${model.subjectLine}`,
      `US YDS: *${g.yds}* | UK Trad: *${g.uk}* | French: *${g.french}*`,
      `Style: *${model.ego.styleLabel}* (${model.ego.braggingPct}% Bragging Rights) [${model.stamp.word}]`,
      `${model.ego.line}`,
      model.rhysMode ? `Rhys Verdict: "${g.rhysQuote}"` : `Reality Check: ${g.protection}`,
      model.mockneyMatches.length > 0
        ? `MOCKNEY ALERT (${model.mockneyMatches.join(", ")}): ${model.mockneyRebuke}`
        : "",
      `Convert yours: ${getShareUrl()}`
    ].filter(Boolean);

    const text = lines.join("\n");
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      dom.copyWhatsappLabel.textContent = "Copied ✓";
      dom.actionFeedback.textContent = "Grade Card summary copied for WhatsApp!";
    } catch (_) {
      dom.actionFeedback.textContent = "Clipboard access blocked by browser.";
    }
  }

  /* ---------- Event Wiring ---------- */

  function bindEvents() {
    dom.brandHomeBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });

    dom.soundToggleBtn.addEventListener("click", () => {
      SoundEngine.toggle();
      syncSoundButton();
      if (SoundEngine.isEnabled()) SoundEngine.playStep(state.gradeId);
    });

    dom.selectYds.addEventListener("change", () => {
      const g = findGradeBySystem("yds", dom.selectYds.value, data);
      if (g) {
        state.gradeId = g.id;
        SoundEngine.playStep(g.id);
        renderAll();
      }
    });

    dom.selectUk.addEventListener("change", () => {
      const g = findGradeBySystem("uk", dom.selectUk.value, data);
      if (g) {
        state.gradeId = g.id;
        SoundEngine.playStep(g.id);
        renderAll();
      }
    });

    dom.selectFrench.addEventListener("change", () => {
      const g = findGradeBySystem("french", dom.selectFrench.value, data);
      if (g) {
        state.gradeId = g.id;
        SoundEngine.playStep(g.id);
        renderAll();
      }
    });

    dom.stepDownBtn.addEventListener("click", () => {
      if (state.gradeId > 0) {
        state.gradeId -= 1;
        SoundEngine.playStep(state.gradeId);
        renderAll();
      }
    });

    dom.stepUpBtn.addEventListener("click", () => {
      if (state.gradeId < data.grades.length - 1) {
        state.gradeId += 1;
        SoundEngine.playStep(state.gradeId);
        renderAll();
      }
    });

    dom.styleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.style = btn.dataset.style === "tr" ? "tr" : "lead";
        SoundEngine.playStep(state.gradeId);
        renderAll();
      });
    });

    dom.rhysModeBtn.addEventListener("click", () => {
      state.rhysMode = !state.rhysMode;
      try {
        localStorage.setItem(RHYS_PREF_KEY, state.rhysMode ? "1" : "0");
      } catch (_) {}
      SoundEngine.playRhysToggle(state.rhysMode);
      renderAll();
    });

    [dom.climberInput, dom.routeInput, dom.notesInput].forEach((input) => {
      input.addEventListener("input", renderAll);
    });

    dom.downloadPngBtn.addEventListener("click", downloadPngCard);
    dom.printCardBtn.addEventListener("click", () => window.print());
    dom.copyWhatsappBtn.addEventListener("click", copyWhatsAppCard);
    dom.nativeShareBtn.addEventListener("click", shareCardNative);
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    SoundEngine.init();
    syncSoundButton();

    try {
      state.rhysMode = localStorage.getItem(RHYS_PREF_KEY) === "1";
    } catch (_) {
      state.rhysMode = false;
    }

    populateSelects();
    buildPresets();
    renderAll();
    bindEvents();
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    findGradeBySystem,
    detectMockney,
    computeEgoVerdict,
    buildGradeCardModel
  };
}
