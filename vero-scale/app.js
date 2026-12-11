/* ==========================================================================
   The Vero Scale — Interactive Dial, Pitch Logger & Scorecard Generator
   100% Client-Side Static App (Zero Build Step / Zero Dependencies)
   ========================================================================== */

const SESSION_STORAGE_KEY = "stg_vero_scale_session_v1";
const SOUND_PREF_KEY = "stg_vero_scale_sound_v1";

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

  function playTone(freqStart, freqEnd, duration, type = "square", peakGain = 0.045) {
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
    playDialTick(levelVal) {
      const base = [440, 370, 280, 190][Number(levelVal)] || 440;
      playTone(base, base * 0.72, 0.055, "square", 0.04);
    },
    playLogPitch() {
      playTone(330, 660, 0.12, "square", 0.05);
    },
    playStamp(veroVal) {
      if (Number(veroVal) <= 1) {
        playTone(523.25, 880, 0.14, "triangle", 0.06);
      } else {
        playTone(170, 54, 0.2, "sawtooth", 0.08);
      }
    }
  };
})();

/* ---------- Pure Vero Scale & Session Logic ---------- */

function getVeroLevel(rating, data) {
  const levels = (data && data.levels) || [];
  const idx = Math.max(0, Math.min(3, Math.round(Number(rating) || 0)));
  return levels.find((l) => l.value === idx) || levels[0];
}

function getRopeStatus(ropeKey, data) {
  const map = (data && data.ropeStatuses) || {};
  return ropeKey === "no" ? map.no : map.yes;
}

function makePitchSerial(climberName, routeName, veroValue) {
  const seed = `${climberName}|${routeName}|${veroValue}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `VERO-${1000 + Math.abs(hash)}`;
}

function createPitchEntry(input, data) {
  const climberName = String(input.climberName || "").trim() || "St. George Climber";
  const belayerName = String(input.belayerName || "").trim() || "Unsung Hero";
  const routeName = String(input.routeName || "").trim() || "Chuckawalla Warmup";
  const routeGrade = String(input.routeGrade || "").trim() || "5.10";
  const level = getVeroLevel(input.veroRating, data);
  const rope = getRopeStatus(input.ropeKey, data);
  const rawNotes = String(input.cragNotes || "").trim();

  return {
    id: `vs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    serial: makePitchSerial(climberName, routeName, level.value),
    climberName,
    belayerName,
    routeName,
    routeGrade,
    veroRating: level.value,
    veroCode: level.code,
    veroTitle: level.title,
    veroTagline: level.tagline,
    veroColor: level.color,
    needleAngle: level.needleAngle,
    survivalLabel: level.survivalLabel,
    survivalPct: level.survivalPct,
    ropeKey: rope.key,
    ropeLabel: rope.shortLabel,
    stampWord: rope.stampWord,
    stampCode: rope.stampCode,
    stampColor: rope.color,
    notes: rawNotes || level.defaultNote,
    hasCustomNote: Boolean(rawNotes),
    timestamp: Date.now()
  };
}

function computeSessionStats(pitches, data) {
  const list = Array.isArray(pitches) ? pitches : [];
  const count = list.length;

  if (count === 0) {
    return {
      count: 0,
      avgVero: 0,
      avgVeroFormatted: "0.00 / 3.0",
      moochCount: 0,
      moochPct: 0,
      verdictLabel: "Ready for Pitch #1",
      verdictColor: "#6CC47E"
    };
  }

  let sumVero = 0;
  let moochCount = 0;
  list.forEach((p) => {
    sumVero += Number(p.veroRating) || 0;
    if (p.ropeKey === "no") moochCount += 1;
  });

  const avgVero = Math.round((sumVero / count) * 100) / 100;
  const moochPct = Math.round((moochCount / count) * 100);
  const verdicts = (data && data.sessionVerdicts) || [];
  const matched =
    verdicts.find((v) => avgVero <= v.maxAvg) ||
    verdicts[verdicts.length - 1] || { label: "St. George Session", color: "#F59E0B" };

  return {
    count,
    avgVero,
    avgVeroFormatted: `${avgVero.toFixed(2)} / 3.0`,
    moochCount,
    moochPct,
    verdictLabel: matched.label,
    verdictColor: matched.color
  };
}

/* ---------- Browser Controller ---------- */

if (typeof document !== "undefined") {
  const data = window.VERO_SCALE_DATA;
  const state = {
    selectedVero: 0,
    selectedRope: "yes",
    activeEntry: null,
    isPreview: true,
    clearConfirmArmed: false
  };

  const dom = {};

  function cacheDom() {
    dom.brandHomeBtn = document.getElementById("brand-home-btn");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.soundIconOn = document.getElementById("sound-icon-on");
    dom.soundIconOff = document.getElementById("sound-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");

    dom.summaryCount = document.getElementById("summary-count");
    dom.summaryAvg = document.getElementById("summary-avg");
    dom.summaryRopePct = document.getElementById("summary-rope-pct");

    dom.dialSvg = document.getElementById("vero-dial-svg");
    dom.dialNeedleGroup = document.getElementById("dial-needle-group");
    dom.dialCodeBadge = document.getElementById("dial-code-badge");
    dom.dialSurvivalPill = document.getElementById("dial-survival-pill");
    dom.dialLevelTitle = document.getElementById("dial-level-title");
    dom.dialLevelTagline = document.getElementById("dial-level-tagline");
    dom.veroSelectorGrid = document.getElementById("vero-selector-grid");

    dom.pitchForm = document.getElementById("pitch-form");
    dom.climberNameInput = document.getElementById("climber-name-input");
    dom.belayerNameInput = document.getElementById("belayer-name-input");
    dom.routeNameInput = document.getElementById("route-name-input");
    dom.routeGradeInput = document.getElementById("route-grade-input");
    dom.routePresets = document.getElementById("route-presets");
    dom.ropeBtns = document.querySelectorAll(".rope-btn");
    dom.cragNotesInput = document.getElementById("crag-notes-input");
    dom.formError = document.getElementById("form-error");

    dom.scorecardSection = document.getElementById("scorecard-section");
    dom.cardPreviewTag = document.getElementById("card-preview-tag");
    dom.cardSerial = document.getElementById("card-serial");
    dom.cardClimberName = document.getElementById("card-climber-name");
    dom.cardRouteLabel = document.getElementById("card-route-label");
    dom.cardGradePill = document.getElementById("card-grade-pill");
    dom.cardBelayerLine = document.getElementById("card-belayer-line");
    dom.cardNeedleGroup = document.getElementById("card-needle-group");
    dom.cardVeroBadge = document.getElementById("card-vero-badge");
    dom.cardLevelTitle = document.getElementById("card-level-title");
    dom.cardLevelTagline = document.getElementById("card-level-tagline");
    dom.cardSurvivalLabel = document.getElementById("card-survival-label");
    dom.cardSurvivalFill = document.getElementById("card-survival-fill");
    dom.cardRopeStamp = document.getElementById("card-rope-stamp");
    dom.cardStampWord = document.getElementById("card-stamp-word");
    dom.cardStampCode = document.getElementById("card-stamp-code");
    dom.cardNotesText = document.getElementById("card-notes-text");
    dom.cardSessionFoot = document.getElementById("card-session-foot");
    dom.cardFooterUrl = document.getElementById("card-footer-url");

    dom.downloadPngBtn = document.getElementById("download-png-btn");
    dom.printCardBtn = document.getElementById("print-card-btn");
    dom.copyWhatsappBtn = document.getElementById("copy-whatsapp-btn");
    dom.copyWhatsappLabel = document.getElementById("copy-whatsapp-label");
    dom.nativeShareBtn = document.getElementById("native-share-btn");
    dom.actionFeedback = document.getElementById("action-feedback");

    dom.sessionVerdictLine = document.getElementById("session-verdict-line");
    dom.copySessionBtn = document.getElementById("copy-session-btn");
    dom.clearSessionBtn = document.getElementById("clear-session-btn");
    dom.sessionAvgBanner = document.getElementById("session-avg-banner");
    dom.avgBannerScore = document.getElementById("avg-banner-score");
    dom.avgBannerVerdict = document.getElementById("avg-banner-verdict");
    dom.sessionEmptyState = document.getElementById("session-empty-state");
    dom.sessionHistoryList = document.getElementById("session-history-list");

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

  /* ---------- Session Storage ---------- */

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveSession(list) {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
    } catch (_) {}
  }

  function addPitchToSession(entry) {
    const list = loadSession();
    list.unshift(entry);
    saveSession(list);
    renderSessionUI();
  }

  function deletePitchFromSession(id) {
    const next = loadSession().filter((p) => p.id !== id);
    saveSession(next);
    renderSessionUI();
  }

  function clearSession() {
    saveSession([]);
    state.clearConfirmArmed = false;
    renderSessionUI();
    renderPreviewScorecard();
  }

  /* ---------- Interactive Dial & Form Builders ---------- */

  function buildVeroButtons() {
    dom.veroSelectorGrid.textContent = "";
    data.levels.forEach((lvl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "vero-btn";
      btn.dataset.vero = String(lvl.value);
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");

      const top = document.createElement("div");
      top.className = "vero-btn-top";

      const num = document.createElement("span");
      num.className = "vero-btn-num";
      num.style.color = lvl.color;
      num.textContent = `VERO ${lvl.value}`;

      const dot = document.createElement("span");
      dot.className = "vero-btn-dot";
      dot.style.backgroundColor = lvl.color;

      top.appendChild(num);
      top.appendChild(dot);

      const name = document.createElement("span");
      name.className = "vero-btn-name";
      name.textContent = lvl.title;

      btn.appendChild(top);
      btn.appendChild(name);
      btn.addEventListener("click", () => {
        setVeroRating(lvl.value, { playSound: true });
      });

      dom.veroSelectorGrid.appendChild(btn);
    });
  }

  function buildRoutePresets() {
    dom.routePresets.textContent = "";
    const lbl = document.createElement("span");
    lbl.className = "preset-label";
    lbl.textContent = "St. George crags:";
    dom.routePresets.appendChild(lbl);

    data.routePresets.forEach((preset) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip-btn";
      chip.textContent = `${preset.route} (${preset.grade})`;
      chip.addEventListener("click", () => {
        SoundEngine.playDialTick(state.selectedVero);
        dom.routeNameInput.value = preset.route;
        dom.routeGradeInput.value = preset.grade;
        dom.routeNameInput.classList.remove("is-invalid");
        dom.formError.hidden = true;
        if (state.isPreview) renderPreviewScorecard();
      });
      dom.routePresets.appendChild(chip);
    });
  }

  function setVeroRating(val, options = {}) {
    const level = getVeroLevel(val, data);
    state.selectedVero = level.value;
    if (options.playSound) {
      SoundEngine.playDialTick(level.value);
    }

    dom.dialNeedleGroup.setAttribute("transform", `rotate(${level.needleAngle} 160 152)`);
    dom.dialCodeBadge.textContent = level.code;
    dom.dialCodeBadge.style.color = level.color;
    dom.dialSurvivalPill.textContent = level.survivalLabel;
    dom.dialSurvivalPill.style.color = level.color;
    dom.dialSurvivalPill.style.backgroundColor = `${level.color}22`;
    dom.dialLevelTitle.textContent = level.title;
    dom.dialLevelTagline.textContent = level.tagline;

    dom.dialSvg.querySelectorAll(".dial-arc").forEach((arc) => {
      arc.classList.toggle("is-active", Number(arc.dataset.vero) === level.value);
    });
    dom.dialSvg.querySelectorAll(".dial-num").forEach((num) => {
      num.classList.toggle("is-active", Number(num.dataset.vero) === level.value);
    });

    dom.veroSelectorGrid.querySelectorAll(".vero-btn").forEach((btn) => {
      const selected = Number(btn.dataset.vero) === level.value;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });

    if (state.isPreview) {
      renderPreviewScorecard();
    }
  }

  function setRopeSelection(ropeKey) {
    state.selectedRope = ropeKey === "no" ? "no" : "yes";
    dom.ropeBtns.forEach((btn) => {
      const selected = btn.dataset.rope === state.selectedRope;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-checked", selected ? "true" : "false");
    });
    if (state.isPreview) {
      renderPreviewScorecard();
    }
  }

  /* ---------- Scorecard Rendering (DOM + 1080x1350 Canvas) ---------- */

  function getPreviewEntry() {
    return createPitchEntry(
      {
        climberName: dom.climberNameInput.value || "Vero",
        belayerName: dom.belayerNameInput.value || "Brad",
        routeName: dom.routeNameInput.value || "Chuckawalla Warmup",
        routeGrade: dom.routeGradeInput.value || "5.10c",
        veroRating: state.selectedVero,
        ropeKey: state.selectedRope,
        cragNotes: dom.cragNotesInput.value
      },
      data
    );
  }

  function renderPreviewScorecard() {
    state.isPreview = true;
    const entry = getPreviewEntry();
    showScorecard(entry, { isPreview: true, animateStamp: false });
  }

  function showScorecard(entry, { isPreview, animateStamp }) {
    state.activeEntry = entry;
    state.isPreview = Boolean(isPreview);

    const pitches = loadSession();
    const stats = computeSessionStats(pitches, data);

    dom.cardPreviewTag.textContent = isPreview ? "LIVE PREVIEW" : "LOGGED PITCH";
    dom.cardPreviewTag.style.borderColor = isPreview ? "#5CC8FF" : "#6CC47E";
    dom.cardPreviewTag.style.color = isPreview ? "#5CC8FF" : "#6CC47E";

    dom.cardSerial.textContent = `#${entry.serial}`;
    dom.cardClimberName.textContent = entry.climberName;
    dom.cardRouteLabel.textContent = entry.routeName;
    dom.cardGradePill.textContent = entry.routeGrade;
    dom.cardBelayerLine.textContent = `Belayer: ${entry.belayerName}`;

    dom.cardNeedleGroup.setAttribute("transform", `rotate(${entry.needleAngle} 130 124)`);
    dom.cardVeroBadge.textContent = `VERO ${entry.veroRating}`;
    dom.cardVeroBadge.style.color = entry.veroColor;
    dom.cardVeroBadge.style.backgroundColor = `${entry.veroColor}24`;
    dom.cardLevelTitle.textContent = entry.veroTitle;
    dom.cardLevelTagline.textContent = entry.veroTagline;

    dom.cardSurvivalLabel.textContent = entry.survivalLabel;
    dom.cardSurvivalLabel.style.color = entry.veroColor;
    dom.cardSurvivalFill.style.width = `${entry.survivalPct}%`;
    dom.cardSurvivalFill.style.backgroundColor = entry.veroColor;

    dom.cardStampWord.textContent = entry.stampWord;
    dom.cardStampCode.textContent = entry.stampCode;
    const stampBox = dom.cardRopeStamp.querySelector(".stamp-box");
    stampBox.style.borderColor = entry.stampColor;
    stampBox.style.outlineColor = entry.stampColor;
    stampBox.style.color = entry.stampColor;

    dom.cardRopeStamp.classList.remove("is-slamming");
    if (animateStamp && !prefersReducedMotion()) {
      void dom.cardRopeStamp.offsetWidth;
      dom.cardRopeStamp.classList.add("is-slamming");
      setTimeout(() => SoundEngine.playStamp(entry.veroRating), 140);
    }

    dom.cardNotesText.textContent = entry.notes;
    dom.cardSessionFoot.textContent =
      stats.count > 0
        ? `SESSION AVG: ${stats.avgVeroFormatted} · ${stats.count} PITCH${stats.count === 1 ? "" : "ES"}`
        : "THE ST. GEORGE CRAG ADDICTS · STG-UT";
    dom.cardFooterUrl.textContent = getDisplayUrl();

    dom.actionFeedback.textContent = "";
    dom.copyWhatsappLabel.textContent = "Copy WhatsApp Receipt";

    renderScorecardCanvas(entry, stats);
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
    return "dithyrambnz.github.io/Tyrant-Quiz/vero-scale";
  }

  /* ---------- Session History UI ---------- */

  function renderSessionUI() {
    const pitches = loadSession();
    const stats = computeSessionStats(pitches, data);

    dom.summaryCount.textContent = String(stats.count);
    dom.summaryAvg.textContent = stats.avgVeroFormatted;
    dom.summaryAvg.style.color = stats.count > 0 ? stats.verdictColor : "#FBBF24";
    dom.summaryRopePct.textContent =
      stats.count > 0 ? `${stats.moochPct}% FRESH` : "0% FRESH";
    dom.summaryRopePct.style.color =
      stats.moochPct >= 50 ? "#F04444" : "#6CC47E";

    const hasPitches = stats.count > 0;
    dom.copySessionBtn.hidden = !hasPitches;
    dom.clearSessionBtn.hidden = !hasPitches;
    dom.clearSessionBtn.textContent = state.clearConfirmArmed ? "Confirm Clear?" : "Clear Session";
    dom.sessionAvgBanner.hidden = !hasPitches;
    dom.sessionEmptyState.hidden = hasPitches;
    dom.sessionHistoryList.hidden = !hasPitches;

    if (!hasPitches) {
      dom.sessionVerdictLine.textContent =
        "Log pitches above to track your crew's Average Vero Score.";
      dom.sessionHistoryList.textContent = "";
      return;
    }

    dom.avgBannerScore.textContent = stats.avgVeroFormatted;
    dom.avgBannerScore.style.color = stats.verdictColor;
    dom.avgBannerVerdict.textContent = stats.verdictLabel;
    dom.avgBannerVerdict.style.color = stats.verdictColor;
    dom.sessionVerdictLine.textContent = `${stats.count} pitch${stats.count === 1 ? "" : "es"} logged today · ${stats.moochCount} keeping rope fresh.`;

    dom.sessionHistoryList.textContent = "";
    pitches.forEach((p) => {
      const row = document.createElement("div");
      row.className = "history-item";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "history-item-main";
      mainBtn.addEventListener("click", () => {
        SoundEngine.playDialTick(p.veroRating);
        showScorecard(p, { isPreview: false, animateStamp: false });
        dom.scorecardSection.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth"
        });
      });

      const top = document.createElement("div");
      top.className = "history-top";

      const climber = document.createElement("span");
      climber.className = "history-climber";
      climber.textContent = `${p.climberName} — ${p.routeName} (${p.routeGrade})`;

      const tag = document.createElement("span");
      tag.className = "history-vero-tag";
      tag.style.color = p.veroColor;
      tag.textContent = `VERO ${p.veroRating}`;

      top.appendChild(climber);
      top.appendChild(tag);

      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `Belayer: ${p.belayerName} · ${p.veroTitle} · Rope: ${p.ropeLabel}`;

      mainBtn.appendChild(top);
      mainBtn.appendChild(meta);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "history-del-btn";
      delBtn.setAttribute("aria-label", `Delete pitch ${p.routeName} by ${p.climberName}`);
      delBtn.innerHTML =
        '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      delBtn.addEventListener("click", () => deletePitchFromSession(p.id));

      row.appendChild(mainBtn);
      row.appendChild(delBtn);
      dom.sessionHistoryList.appendChild(row);
    });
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

  async function renderScorecardCanvas(entry, stats) {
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

    // 1. Foil Frame + Dark Basalt Background
    ctx.clearRect(0, 0, W, H);
    const foil = ctx.createLinearGradient(0, 0, W, H);
    foil.addColorStop(0, "#F59E0B");
    foil.addColorStop(0.45, "#7C2D12");
    foil.addColorStop(1, "#F59E0B");
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#121017";
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();

    const glow = ctx.createRadialGradient(540, 140, 40, 540, 280, 740);
    glow.addColorStop(0, "rgba(232, 146, 58, 0.18)");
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
    ctx.fillText(`#${entry.serial}`, W - 76, 107);

    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(74, 148);
    ctx.lineTo(W - 74, 148);
    ctx.stroke();

    // 3. Climber, Route, Grade & Belayer Block
    ctx.textAlign = "left";
    ctx.fillStyle = "#5CC8FF";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("OFFICIAL VERO SCALE SCORECARD", 74, 192);

    ctx.fillStyle = "#F6EFE2";
    let nameSize = 68;
    const upperClimber = entry.climberName.toUpperCase();
    ctx.font = `700 ${nameSize}px "Oswald", sans-serif`;
    while (nameSize > 38 && ctx.measureText(upperClimber).width > W - 150) {
      nameSize -= 2;
      ctx.font = `700 ${nameSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperClimber, 74, 270);

    const routeLine = `${entry.routeName}  ·  ${entry.routeGrade}`;
    ctx.fillStyle = "#FBBF24";
    let routeSize = 36;
    ctx.font = `700 ${routeSize}px "Oswald", sans-serif`;
    while (routeSize > 24 && ctx.measureText(routeLine).width > W - 150) {
      routeSize -= 2;
      ctx.font = `700 ${routeSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(routeLine, 74, 326);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '600 24px "IBM Plex Sans", sans-serif';
    ctx.fillText(`Belayer: ${entry.belayerName}`, 74, 368);

    // 4. Big 0-3 Semicircular Vero Gauge Panel
    drawRoundedRect(ctx, 74, 404, W - 148, 304, 14);
    ctx.fillStyle = "#0F0D14";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const cx = 278;
    const cy = 626;
    const r = 132;
    const sectorColors = ["#6CC47E", "#5CC8FF", "#F59E0B", "#F04444"];

    // Track
    ctx.lineCap = "butt";
    ctx.strokeStyle = "#1D1A26";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 2 * Math.PI);
    ctx.stroke();

    // 4 sector arcs
    sectorColors.forEach((col, idx) => {
      const start = Math.PI + idx * 0.25 * Math.PI + 0.025;
      const end = Math.PI + (idx + 1) * 0.25 * Math.PI - 0.025;
      ctx.save();
      ctx.globalAlpha = idx === entry.veroRating ? 1 : 0.38;
      ctx.strokeStyle = col;
      ctx.lineWidth = idx === entry.veroRating ? 32 : 24;
      ctx.beginPath();
      ctx.arc(cx, cy, r, start, end);
      ctx.stroke();
      ctx.restore();
    });

    // Gauge labels 0..3
    const labelAngles = [-67.5, -22.5, 22.5, 67.5];
    ctx.textAlign = "center";
    ctx.font = '700 22px "Silkscreen", "Courier New", monospace';
    labelAngles.forEach((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      const lx = cx + Math.sin(rad) * 166;
      const ly = cy - Math.cos(rad) * 166 + 8;
      ctx.fillStyle = idx === entry.veroRating ? "#F6EFE2" : "#A69D90";
      ctx.fillText(String(idx), lx, ly);
    });

    // Pivoting Needle
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((entry.needleAngle * Math.PI) / 180);
    ctx.fillStyle = "#F6EFE2";
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(0, -108);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#F59E0B";
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0E0D11";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Right side of gauge panel: VERO X + Title + Tagline
    const gx = 468;
    ctx.textAlign = "left";
    ctx.fillStyle = entry.veroColor;
    ctx.font = '700 24px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`VERO ${entry.veroRating}  ·  ${entry.veroCode}`, gx, 488);

    ctx.fillStyle = "#F6EFE2";
    let lvlSize = 54;
    const upperTitle = entry.veroTitle.toUpperCase();
    ctx.font = `700 ${lvlSize}px "Oswald", sans-serif`;
    while (lvlSize > 34 && ctx.measureText(upperTitle).width > 496) {
      lvlSize -= 2;
      ctx.font = `700 ${lvlSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperTitle, gx, 558);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '500 25px "IBM Plex Sans", sans-serif';
    const tagLines = wrapCanvasText(ctx, entry.veroTagline, 496).slice(0, 3);
    tagLines.forEach((line, idx) => {
      ctx.fillText(line, gx, 608 + idx * 34);
    });

    // 5. Belayer Survival Status + Angled Rope Stamp Panel
    drawRoundedRect(ctx, 74, 736, W - 148, 224, 14);
    ctx.fillStyle = "#18161E";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("BELAYER SURVIVAL STATUS", 104, 784);

    ctx.fillStyle = entry.veroColor;
    ctx.font = '700 28px "Oswald", sans-serif';
    ctx.fillText(entry.survivalLabel, 104, 830);

    // Survival progress bar
    const sBarW = 500;
    ctx.fillStyle = "#0B0A0F";
    ctx.fillRect(104, 856, sBarW, 24);
    ctx.strokeStyle = "#3C354A";
    ctx.lineWidth = 2;
    ctx.strokeRect(104, 856, sBarW, 24);

    ctx.fillStyle = entry.veroColor;
    ctx.fillRect(104, 856, Math.round((sBarW * entry.survivalPct) / 100), 24);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`${entry.survivalPct}% INTEGRITY`, 104, 916);

    // Angled Rope Stamp (Right)
    ctx.save();
    ctx.translate(816, 848);
    ctx.rotate((-7 * Math.PI) / 180);
    ctx.fillStyle = "rgba(14, 13, 17, 0.92)";
    ctx.fillRect(-156, -68, 312, 136);
    ctx.strokeStyle = entry.stampColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(-156, -68, 312, 136);

    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-140, -52, 280, 104);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = entry.stampColor;
    let stSize = 32;
    ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    while (stSize > 22 && ctx.measureText(entry.stampWord).width > 258) {
      stSize -= 2;
      ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(entry.stampWord, 0, 4);

    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText(entry.stampCode, 0, 38);
    ctx.restore();

    // 6. Crag Notes Box (auto-fit so zero lines clip)
    const boxY = 988;
    const boxH = 248;
    drawRoundedRect(ctx, 74, boxY, W - 148, boxH, 14);
    ctx.fillStyle = "#1A1722";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("CRAG LOG NOTES", 104, boxY + 42);

    let noteFont = 26;
    let noteLines = [];
    for (let attempt = 0; attempt < 6; attempt++) {
      ctx.font = `500 ${noteFont}px "IBM Plex Sans", sans-serif`;
      noteLines = wrapCanvasText(ctx, entry.notes, W - 208);
      if (noteLines.length * (noteFont + 10) <= boxH - 86) {
        break;
      }
      if (noteFont > 18) noteFont -= 2;
    }

    ctx.fillStyle = "#F6EFE2";
    ctx.font = `500 ${noteFont}px "IBM Plex Sans", sans-serif`;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, 104, boxY + 86 + idx * (noteFont + 10));
    });

    // 7. Card Footer
    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
    const footText =
      stats.count > 0
        ? `SESSION AVG: ${stats.avgVeroFormatted} · ${stats.count} PITCH${stats.count === 1 ? "" : "ES"}`
        : "THE ST. GEORGE CRAG ADDICTS";
    ctx.fillText(footText, 74, 1280);

    ctx.textAlign = "right";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE VERO SCALE · STG-UT", W - 74, 1280);
  }

  /* ---------- Export & Copy Actions ---------- */

  function makeSlug(str) {
    return (
      String(str || "climb")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "climb"
    );
  }

  async function downloadPngCard() {
    const entry = state.activeEntry || getPreviewEntry();
    const stats = computeSessionStats(loadSession(), data);
    await renderScorecardCanvas(entry, stats);

    const filename = `vero-scale-${makeSlug(entry.climberName)}-${makeSlug(entry.routeName)}.png`;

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
            "Scorecard PNG downloaded — drop it straight into WhatsApp!";
        }, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dom.exportCanvas.toDataURL("image/png");
        link.download = filename;
        link.click();
        dom.actionFeedback.textContent =
          "Scorecard PNG downloaded — drop it straight into WhatsApp!";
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
    const entry = state.activeEntry || getPreviewEntry();
    const stats = computeSessionStats(loadSession(), data);
    await renderScorecardCanvas(entry, stats);

    const filename = `vero-scale-${makeSlug(entry.climberName)}.png`;
    dom.exportCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Vero ${entry.veroRating}: ${entry.climberName} on ${entry.routeName}`,
            text: `${entry.climberName} logged Vero ${entry.veroRating} (${entry.veroTitle}) on ${entry.routeName} (${entry.routeGrade}).`,
            files: [file]
          });
          dom.actionFeedback.textContent = "Shared Vero Scorecard!";
        } else {
          await downloadPngCard();
        }
      } catch (_) {}
    }, "image/png");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }

  async function copyWhatsAppReceipt() {
    const entry = state.activeEntry || getPreviewEntry();
    const stats = computeSessionStats(loadSession(), data);
    const text = [
      `*THE VERO SCALE — ST. GEORGE CRAG ADDICTS*`,
      `Climber: *${entry.climberName}*`,
      `Route: *${entry.routeName}* (${entry.routeGrade})`,
      `Belayer: ${entry.belayerName}`,
      `Rating: *VERO ${entry.veroRating} — ${entry.veroTitle}*`,
      `Belayer Status: ${entry.survivalLabel}`,
      `Rope: [${entry.stampWord}]`,
      `Notes: ${entry.notes}`,
      stats.count > 0 ? `Session Avg: *${stats.avgVeroFormatted}* (${stats.count} pitches)` : "",
      `Log yours: ${getShareUrl()}`
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await copyTextToClipboard(text);
      dom.copyWhatsappLabel.textContent = "Copied ✓";
      dom.actionFeedback.textContent = "WhatsApp receipt copied to clipboard!";
    } catch (_) {
      dom.actionFeedback.textContent = "Clipboard access blocked by browser.";
    }
  }

  async function copySessionSummary() {
    const pitches = loadSession();
    const stats = computeSessionStats(pitches, data);
    if (stats.count === 0) return;

    const lines = pitches
      .slice()
      .reverse()
      .map(
        (p, idx) =>
          `${idx + 1}. *${p.climberName}* — ${p.routeName} (${p.routeGrade}): *Vero ${p.veroRating}* [${p.ropeLabel}]`
      );

    const summary = [
      `*ST. GEORGE CRAG SESSION — VERO SCALE REPORT*`,
      `Pitches: *${stats.count}* | Avg Vero Score: *${stats.avgVeroFormatted}*`,
      `Verdict: *${stats.verdictLabel}*`,
      ``,
      ...lines,
      ``,
      `Log pitches: ${getShareUrl()}`
    ].join("\n");

    try {
      await copyTextToClipboard(summary);
      dom.copySessionBtn.textContent = "Copied ✓";
      setTimeout(() => {
        dom.copySessionBtn.textContent = "Copy Day Summary";
      }, 2000);
    } catch (_) {}
  }

  /* ---------- Event Wiring ---------- */

  function bindEvents() {
    dom.brandHomeBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });

    dom.soundToggleBtn.addEventListener("click", () => {
      SoundEngine.toggle();
      syncSoundButton();
      if (SoundEngine.isEnabled()) SoundEngine.playDialTick(state.selectedVero);
    });

    dom.dialSvg.querySelectorAll("[data-vero]").forEach((el) => {
      el.addEventListener("click", () => {
        setVeroRating(Number(el.dataset.vero), { playSound: true });
      });
    });

    dom.ropeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        SoundEngine.playDialTick(state.selectedVero);
        setRopeSelection(btn.dataset.rope);
      });
    });

    [dom.climberNameInput, dom.belayerNameInput, dom.routeNameInput, dom.routeGradeInput, dom.cragNotesInput].forEach(
      (input) => {
        input.addEventListener("input", () => {
          input.classList.remove("is-invalid");
          dom.formError.hidden = true;
          if (state.isPreview) renderPreviewScorecard();
        });
      }
    );

    dom.pitchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const climber = dom.climberNameInput.value.trim();
      const route = dom.routeNameInput.value.trim();

      if (!climber) {
        dom.climberNameInput.classList.add("is-invalid");
        dom.formError.textContent = "Enter the climber's name before logging this pitch.";
        dom.formError.hidden = false;
        dom.climberNameInput.focus();
        return;
      }

      if (!route) {
        dom.routeNameInput.classList.add("is-invalid");
        dom.formError.textContent = "Enter a route name (or tap a St. George preset chip above).";
        dom.formError.hidden = false;
        dom.routeNameInput.focus();
        return;
      }

      dom.formError.hidden = true;
      SoundEngine.playLogPitch();

      const entry = createPitchEntry(
        {
          climberName: climber,
          belayerName: dom.belayerNameInput.value,
          routeName: route,
          routeGrade: dom.routeGradeInput.value,
          veroRating: state.selectedVero,
          ropeKey: state.selectedRope,
          cragNotes: dom.cragNotesInput.value
        },
        data
      );

      addPitchToSession(entry);
      dom.cragNotesInput.value = "";
      showScorecard(entry, { isPreview: false, animateStamp: true });
      dom.scorecardSection.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth"
      });
    });

    dom.downloadPngBtn.addEventListener("click", downloadPngCard);
    dom.printCardBtn.addEventListener("click", () => window.print());
    dom.copyWhatsappBtn.addEventListener("click", copyWhatsAppReceipt);
    dom.nativeShareBtn.addEventListener("click", shareCardNative);
    dom.copySessionBtn.addEventListener("click", copySessionSummary);

    dom.clearSessionBtn.addEventListener("click", () => {
      if (!state.clearConfirmArmed) {
        state.clearConfirmArmed = true;
        dom.clearSessionBtn.textContent = "Confirm Clear?";
        setTimeout(() => {
          state.clearConfirmArmed = false;
          if (dom.clearSessionBtn) dom.clearSessionBtn.textContent = "Clear Session";
        }, 3000);
        return;
      }
      clearSession();
    });

    document.addEventListener("keydown", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
      if (["0", "1", "2", "3"].includes(e.key)) {
        setVeroRating(Number(e.key), { playSound: true });
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    SoundEngine.init();
    syncSoundButton();
    buildVeroButtons();
    buildRoutePresets();
    setVeroRating(0, { playSound: false });
    setRopeSelection("yes");
    renderSessionUI();

    const saved = loadSession();
    if (saved.length > 0) {
      showScorecard(saved[0], { isPreview: false, animateStamp: false });
    } else {
      renderPreviewScorecard();
    }

    bindEvents();
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getVeroLevel,
    getRopeStatus,
    createPitchEntry,
    computeSessionStats
  };
}
