/* ==========================================================================
   St. George Crag Tyrant — Cartridge Quiz Engine & Collectible Card Generator
   100% Client-Side Static App (Zero Build Step / Zero Dependencies)
   ========================================================================== */

const STORAGE_KEY = "stg_crag_tyrant_history_v1";
const SOUND_KEY = "stg_crag_tyrant_sound_v1";

/* ---------- 8-Bit Web Audio Synthesizer ---------- */

const SoundEngine = (() => {
  let ctx = null;
  let enabled = true;

  function init() {
    try {
      const saved = localStorage.getItem(SOUND_KEY);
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

  function playTone(freqStart, freqEnd, duration, type = "square", peakGain = 0.05) {
    const audio = getCtx();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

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
        localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
      } catch (_) {}
      return enabled;
    },
    playTap() {
      playTone(640, 320, 0.045, "square", 0.045);
    },
    playStart() {
      playTone(440, 880, 0.11, "square", 0.05);
    },
    playSuspense() {
      playTone(110, 220, 0.9, "sawtooth", 0.035);
    },
    playStamp(isSaint) {
      if (isSaint) {
        playTone(523.25, 1046.5, 0.16, "triangle", 0.07);
      } else {
        playTone(170, 52, 0.22, "sawtooth", 0.1);
      }
    }
  };
})();

/* ---------- Scoring & Archetype Engine (Pure Functions) ---------- */

function computeAxisMaximums(questions, axes) {
  const maxByAxis = {};
  axes.forEach((a) => {
    maxByAxis[a.id] = 0;
  });

  let maxTyranny = 0;
  questions.forEach((q) => {
    let qMaxT = 0;
    const qAxisMax = {};
    axes.forEach((a) => {
      qAxisMax[a.id] = 0;
    });

    q.options.forEach((opt) => {
      qMaxT = Math.max(qMaxT, Number(opt.tyranny) || 0);
      axes.forEach((a) => {
        const val = Number((opt.axes && opt.axes[a.id]) || 0);
        if (val > qAxisMax[a.id]) qAxisMax[a.id] = val;
      });
    });

    maxTyranny += qMaxT;
    axes.forEach((a) => {
      maxByAxis[a.id] += qAxisMax[a.id];
    });
  });

  return { maxTyranny: Math.max(1, maxTyranny), maxByAxis };
}

function getRunningProgress(answers, cartridge) {
  const questions = cartridge.questions || [];
  let answered = 0;
  let sumTyranny = 0;
  let answeredMaxTyranny = 0;

  questions.forEach((q, idx) => {
    const chosenIdx = answers[idx];
    if (typeof chosenIdx === "number" && q.options[chosenIdx]) {
      answered += 1;
      sumTyranny += Number(q.options[chosenIdx].tyranny) || 0;
      const qMax = q.options.reduce((m, o) => Math.max(m, Number(o.tyranny) || 0), 0);
      answeredMaxTyranny += qMax;
    }
  });

  const pct =
    answered === 0 || answeredMaxTyranny === 0
      ? 0
      : Math.round((sumTyranny / answeredMaxTyranny) * 100);

  let status = "SAINTED";
  let color = "#6CC47E";
  let danger = false;

  if (answered === 0) {
    status = "UNMEASURED";
    color = "#5CC8FF";
  } else if (pct <= 24) {
    status = "SAINTED";
    color = "#6CC47E";
  } else if (pct <= 45) {
    status = "MILDLY SUS";
    color = "#5CC8FF";
  } else if (pct <= 64) {
    status = "SKETCHY";
    color = "#F59E0B";
  } else if (pct <= 79) {
    status = "CRAG GREMLIN";
    color = "#E8923A";
    danger = true;
  } else {
    status = "FULL TYRANT";
    color = "#F04444";
    danger = true;
  }

  return { answered, pct, status, color, danger };
}

function selectArchetype(axisPct, tyrannyPct, flags, cartridge) {
  const byId = {};
  (cartridge.archetypes || []).forEach((a) => {
    byId[a.id] = a;
  });

  if (tyrannyPct <= 26) {
    return byId.sainted_belayer;
  }

  const highAxesCount = Object.values(axisPct).filter((v) => v >= 52).length;
  if (tyrannyPct >= 72 && highAxesCount >= 3) {
    return byId.certified_crag_tyrant;
  }

  const candidates = [
    {
      id: "sardine_philosopher",
      score:
        axisPct.chaos * 0.55 +
        axisPct.ego * 0.45 +
        (flags.has("sardine_philosopher") ? 22 : 0)
    },
    {
      id: "mint_rope_hoarder",
      score:
        axisPct.gear * 0.75 +
        axisPct.time * 0.15 +
        (flags.has("mint_hoarder") ? 26 : 0)
    },
    {
      id: "rope_gun_mooch",
      score:
        axisPct.gear * 0.45 +
        axisPct.ego * 0.55 +
        (flags.has("rope_gun_mooch") ? 18 : 0)
    },
    {
      id: "whatsapp_ghost",
      score:
        axisPct.time * 0.70 +
        axisPct.chaos * 0.30 +
        (flags.has("whatsapp_ghost") ? 24 : 0)
    }
  ];

  candidates.sort((a, b) => b.score - a.score);
  return byId[candidates[0].id] || byId.certified_crag_tyrant;
}

function makeSerialCode(playerName, tyrannyPct, archetypeId) {
  const seed = `${playerName}|${tyrannyPct}|${archetypeId}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `STG-${1000 + Math.abs(hash)}`;
}

function computeResults(playerName, answers, cartridge) {
  const axes = cartridge.axes || [];
  const questions = cartridge.questions || [];
  const { maxTyranny, maxByAxis } = computeAxisMaximums(questions, axes);

  let rawTyranny = 0;
  const rawByAxis = {};
  axes.forEach((a) => {
    rawByAxis[a.id] = 0;
  });

  const flags = new Set();
  questions.forEach((q, idx) => {
    const optIdx = answers[idx];
    const opt = typeof optIdx === "number" ? q.options[optIdx] : null;
    if (!opt) return;
    rawTyranny += Number(opt.tyranny) || 0;
    axes.forEach((a) => {
      rawByAxis[a.id] += Number((opt.axes && opt.axes[a.id]) || 0);
    });
    if (Array.isArray(opt.flags)) {
      opt.flags.forEach((f) => flags.add(f));
    }
  });

  const tyrannyPct = Math.min(100, Math.round((rawTyranny / maxTyranny) * 100));
  const axisPct = {};
  const axisScores = axes.map((a) => {
    const denom = Math.max(1, maxByAxis[a.id] || 1);
    const pct = Math.min(100, Math.round((rawByAxis[a.id] / denom) * 100));
    axisPct[a.id] = pct;
    return {
      id: a.id,
      label: a.label,
      short: a.short,
      color: a.color,
      pct
    };
  });

  const archetype = selectArchetype(axisPct, tyrannyPct, flags, cartridge);
  const topAxis = [...axisScores].sort((a, b) => b.pct - a.pct)[0];
  const cleanName = (playerName || "").trim() || "My Partner";

  const customNote =
    archetype.id === "sainted_belayer"
      ? `${cleanName} scored just ${tyrannyPct}% on the Crag Tyrant Meter. ${archetype.diagnosis}`
      : `${cleanName}'s worst spike is ${topAxis.label} (${topAxis.pct}%). ${archetype.diagnosis}`;

  return {
    id: `stg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    serial: makeSerialCode(cleanName, tyrannyPct, archetype.id),
    playerName: cleanName,
    tyrannyPct,
    archetypeId: archetype.id,
    archetypeName: archetype.name,
    stampWord: archetype.stamp,
    stampCode: archetype.code,
    archetypeColor: archetype.color,
    rarity: archetype.rarity,
    icon: archetype.icon,
    verdictQuote: archetype.verdictQuote,
    diagnosisNote: customNote,
    whatsappHook: archetype.whatsappHook,
    axisScores,
    timestamp: Date.now()
  };
}

/* ---------- Archetype SVG Emblem Library (DOM Card) ---------- */

function getArchetypeSvg(iconKey, accentColor) {
  const c = accentColor || "#F59E0B";
  switch (iconKey) {
    case "halo":
      return `<svg viewBox="0 0 40 40" fill="none">
        <ellipse cx="20" cy="11" rx="11" ry="4" stroke="${c}" stroke-width="2.5"/>
        <path d="M10 27C10 21 14 18 20 18C26 18 30 21 30 27" stroke="#F6EFE2" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="20" cy="28" r="5" stroke="${c}" stroke-width="2"/>
      </svg>`;
    case "sardine":
      return `<svg viewBox="0 0 40 40" fill="none">
        <rect x="6" y="13" width="28" height="16" rx="3" stroke="${c}" stroke-width="2.4" fill="rgba(232,146,58,0.12)"/>
        <path d="M12 21C15 18 21 18 25 21L29 18V24L25 21C21 24 15 24 12 21Z" fill="#F6EFE2"/>
        <circle cx="16" cy="20.5" r="1" fill="#131118"/>
        <path d="M29 11L34 8" stroke="${c}" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`;
    case "rope":
      return `<svg viewBox="0 0 40 40" fill="none">
        <ellipse cx="20" cy="15" rx="12" ry="5.5" stroke="${c}" stroke-width="2.6"/>
        <ellipse cx="20" cy="20" rx="12" ry="5.5" stroke="#F6EFE2" stroke-width="2.2"/>
        <ellipse cx="20" cy="25" rx="12" ry="5.5" stroke="${c}" stroke-width="2.6"/>
        <path d="M16 10L24 30" stroke="#0E0D11" stroke-width="2"/>
      </svg>`;
    case "draw":
      return `<svg viewBox="0 0 40 40" fill="none">
        <rect x="13" y="4" width="14" height="13" rx="6" stroke="#F6EFE2" stroke-width="2.4"/>
        <rect x="17" y="14" width="6" height="11" fill="${c}"/>
        <rect x="13" y="23" width="14" height="13" rx="6" stroke="${c}" stroke-width="2.4"/>
      </svg>`;
    case "ghost":
      return `<svg viewBox="0 0 40 40" fill="none">
        <path d="M10 31V18C10 11.5 14.5 7 20 7C25.5 7 30 11.5 30 18V31L26 28L22 31L20 28L18 31L14 28L10 31Z" stroke="${c}" stroke-width="2.4" fill="rgba(92,200,255,0.14)" stroke-linejoin="round"/>
        <circle cx="16.5" cy="17.5" r="2" fill="#F6EFE2"/>
        <circle cx="23.5" cy="17.5" r="2" fill="#F6EFE2"/>
      </svg>`;
    case "crown":
    default:
      return `<svg viewBox="0 0 40 40" fill="none">
        <path d="M6 29L9 13L16 20L20 10L24 20L31 13L34 29H6Z" stroke="${c}" stroke-width="2.4" fill="rgba(240,68,68,0.18)" stroke-linejoin="round"/>
        <rect x="7" y="31" width="26" height="3.5" rx="1.5" fill="#F6EFE2"/>
      </svg>`;
  }
}

/* ---------- Browser App Controller ---------- */

if (typeof document !== "undefined") {
  const state = {
    cartridge: window.CRAG_TYRANT_CARTRIDGE,
    view: "landing",
    playerName: "My Partner",
    currentIndex: 0,
    answers: [],
    activeResult: null,
    revealTimers: []
  };

  const dom = {};

  function cacheDom() {
    dom.views = {
      landing: document.getElementById("view-landing"),
      quiz: document.getElementById("view-quiz"),
      reveal: document.getElementById("view-reveal"),
      results: document.getElementById("view-results")
    };

    dom.brandHomeBtn = document.getElementById("brand-home-btn");
    dom.historyJumpBtn = document.getElementById("history-jump-btn");
    dom.historyCountBadge = document.getElementById("history-count-badge");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.soundIconOn = document.getElementById("sound-icon-on");
    dom.soundIconOff = document.getElementById("sound-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");

    dom.startForm = document.getElementById("start-form");
    dom.partnerNameInput = document.getElementById("partner-name-input");
    dom.presetChips = document.getElementById("preset-chips");

    dom.landingHistorySection = document.getElementById("landing-history-section");
    dom.landingHistoryList = document.getElementById("landing-history-list");

    dom.meterHud = document.getElementById("tyranny-meter-hud");
    dom.quizSubjectLabel = document.getElementById("quiz-subject-label");
    dom.meterStatusPill = document.getElementById("meter-status-pill");
    dom.meterPctText = document.getElementById("meter-pct-text");
    dom.tyrannyProgressbar = document.getElementById("tyranny-progressbar");
    dom.meterBarFill = document.getElementById("meter-bar-fill");
    dom.progressPips = document.getElementById("progress-pips");

    dom.questionCounter = document.getElementById("question-counter");
    dom.questionTag = document.getElementById("question-tag");
    dom.quizQuestionText = document.getElementById("quiz-question-text");
    dom.noteToggleBtn = document.getElementById("note-toggle-btn");
    dom.cragNotePanel = document.getElementById("crag-note-panel");
    dom.cragNoteText = document.getElementById("crag-note-text");
    dom.optionsList = document.getElementById("options-list");
    dom.quizPrevBtn = document.getElementById("quiz-prev-btn");
    dom.quizNextBtn = document.getElementById("quiz-next-btn");
    dom.quizNextLabel = document.getElementById("quiz-next-label");

    dom.revealStatusText = document.getElementById("reveal-status-text");

    dom.collectibleCard = document.getElementById("collectible-card");
    dom.cardSerial = document.getElementById("card-serial");
    dom.cardPlayerName = document.getElementById("card-player-name");
    dom.cardTyrannyPct = document.getElementById("card-tyranny-pct");
    dom.cardVerdictStamp = document.getElementById("card-verdict-stamp");
    dom.cardStampWord = document.getElementById("card-stamp-word");
    dom.cardStampCode = document.getElementById("card-stamp-code");
    dom.cardArchetypeIcon = document.getElementById("card-archetype-icon");
    dom.cardRarityPill = document.getElementById("card-rarity-pill");
    dom.cardArchetypeName = document.getElementById("card-archetype-name");
    dom.cardAxesList = document.getElementById("card-axes-list");
    dom.cardVerdictQuote = document.getElementById("card-verdict-quote");
    dom.cardDiagnosisNote = document.getElementById("card-diagnosis-note");
    dom.cardFooterUrl = document.getElementById("card-footer-url");

    dom.savePngBtn = document.getElementById("save-png-btn");
    dom.printCardBtn = document.getElementById("print-card-btn");
    dom.copyWhatsappBtn = document.getElementById("copy-whatsapp-btn");
    dom.copyWhatsappLabel = document.getElementById("copy-whatsapp-label");
    dom.nativeShareBtn = document.getElementById("native-share-btn");
    dom.actionFeedback = document.getElementById("action-feedback");
    dom.retakeBtn = document.getElementById("retake-btn");

    dom.resultsHistorySection = document.getElementById("results-history-section");
    dom.resultsHistoryList = document.getElementById("results-history-list");
    dom.clearHistoryBtns = document.querySelectorAll(".clear-history-btn");
    dom.exportCanvas = document.getElementById("export-canvas");
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function switchView(name) {
    state.view = name;
    Object.entries(dom.views).forEach(([k, el]) => {
      el.hidden = k !== name;
    });
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function clearRevealTimers() {
    state.revealTimers.forEach((id) => clearTimeout(id));
    state.revealTimers = [];
  }

  function syncSoundButton() {
    const on = SoundEngine.isEnabled();
    dom.soundToggleBtn.setAttribute("aria-pressed", on ? "true" : "false");
    dom.soundIconOn.hidden = !on;
    dom.soundIconOff.hidden = on;
    dom.soundToggleLabel.textContent = on ? "SFX On" : "Muted";
  }

  /* ---------- Local History ---------- */

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 25)));
    } catch (_) {}
  }

  function addHistoryEntry(entry) {
    const list = loadHistory();
    list.unshift(entry);
    saveHistory(list);
    renderHistoryPanels();
  }

  function deleteHistoryEntry(id) {
    saveHistory(loadHistory().filter((item) => item.id !== id));
    renderHistoryPanels();
  }

  function clearAllHistory() {
    saveHistory([]);
    renderHistoryPanels();
  }

  function renderHistoryListInto(container, list) {
    container.textContent = "";
    list.forEach((item) => {
      const row = document.createElement("div");
      row.className = "history-item";

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "history-item-main";
      mainBtn.addEventListener("click", () => {
        SoundEngine.playTap();
        showResult(item, { animateStamp: false });
      });

      const top = document.createElement("div");
      top.className = "history-top";

      const nameEl = document.createElement("span");
      nameEl.className = "history-name";
      nameEl.textContent = item.playerName;

      const pctEl = document.createElement("span");
      pctEl.className = "history-pct";
      pctEl.style.color = item.archetypeColor || "#F59E0B";
      pctEl.textContent = `${item.tyrannyPct}%`;

      top.appendChild(nameEl);
      top.appendChild(pctEl);

      const meta = document.createElement("div");
      meta.className = "history-meta";
      meta.textContent = `${item.archetypeName} · ${item.serial}`;

      mainBtn.appendChild(top);
      mainBtn.appendChild(meta);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "history-del-btn";
      delBtn.setAttribute("aria-label", `Delete ${item.playerName} dossier`);
      delBtn.innerHTML =
        '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      delBtn.addEventListener("click", () => deleteHistoryEntry(item.id));

      row.appendChild(mainBtn);
      row.appendChild(delBtn);
      container.appendChild(row);
    });
  }

  function renderHistoryPanels() {
    const list = loadHistory();
    const hasItems = list.length > 0;
    dom.historyJumpBtn.hidden = !hasItems;
    dom.historyCountBadge.textContent = String(list.length);
    dom.landingHistorySection.hidden = !hasItems;
    dom.resultsHistorySection.hidden = !hasItems;

    if (hasItems) {
      renderHistoryListInto(dom.landingHistoryList, list);
      renderHistoryListInto(dom.resultsHistoryList, list);
    } else {
      dom.landingHistoryList.textContent = "";
      dom.resultsHistoryList.textContent = "";
    }
  }

  /* ---------- Landing Presets ---------- */

  function renderPresetChips() {
    const presets = state.cartridge.presets || [];
    dom.presetChips.textContent = "";
    if (presets.length === 0) return;

    const lbl = document.createElement("span");
    lbl.className = "preset-label";
    lbl.textContent = "Quick pick:";
    dom.presetChips.appendChild(lbl);

    presets.forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = name;
      btn.addEventListener("click", () => {
        SoundEngine.playTap();
        dom.partnerNameInput.value = name;
        dom.partnerNameInput.focus();
      });
      dom.presetChips.appendChild(btn);
    });
  }

  /* ---------- Quiz Flow & Live Tyranny Meter ---------- */

  function startQuiz(rawName) {
    const questions = state.cartridge.questions || [];
    state.playerName = (rawName || "").trim() || "My Partner";
    state.currentIndex = 0;
    state.answers = Array(questions.length).fill(null);

    dom.quizSubjectLabel.textContent = state.playerName;
    updateTyrannyMeter();
    renderProgressPips();
    renderCurrentQuestion();
    switchView("quiz");
  }

  function updateTyrannyMeter() {
    const prog = getRunningProgress(state.answers, state.cartridge);
    dom.meterPctText.textContent = `${prog.pct}%`;
    dom.meterStatusPill.textContent = prog.status;
    dom.meterStatusPill.style.color = prog.color;
    dom.meterStatusPill.style.backgroundColor = `${prog.color}24`;
    dom.meterBarFill.style.width = `${prog.pct}%`;
    dom.meterBarFill.style.backgroundColor = prog.color;
    dom.tyrannyProgressbar.setAttribute("aria-valuenow", String(prog.pct));
    dom.meterHud.dataset.zone = prog.danger ? "danger" : "safe";
  }

  function renderProgressPips() {
    const total = state.cartridge.questions.length;
    const firstNull = state.answers.findIndex((a) => a === null);
    const maxReachable = firstNull === -1 ? total - 1 : firstNull;

    dom.progressPips.textContent = "";
    for (let i = 0; i < total; i++) {
      const pip = document.createElement("button");
      pip.type = "button";
      pip.className = "pip-btn";
      if (state.answers[i] !== null) pip.classList.add("is-answered");
      if (i === state.currentIndex) pip.classList.add("is-current");
      pip.setAttribute("aria-label", `Jump to question ${i + 1}`);
      pip.disabled = i > maxReachable;
      pip.addEventListener("click", () => {
        state.currentIndex = i;
        renderCurrentQuestion();
        renderProgressPips();
      });
      dom.progressPips.appendChild(pip);
    }
  }

  function renderCurrentQuestion() {
    const questions = state.cartridge.questions;
    const q = questions[state.currentIndex];
    const numStr = String(state.currentIndex + 1).padStart(2, "0");
    const totalStr = String(questions.length).padStart(2, "0");

    dom.questionCounter.textContent = `Q ${numStr} / ${totalStr}`;
    dom.questionTag.textContent = q.tag;
    dom.quizQuestionText.textContent = q.prompt;

    dom.noteToggleBtn.setAttribute("aria-expanded", "false");
    dom.cragNotePanel.hidden = true;
    dom.cragNoteText.textContent = q.cragNote || "";

    const selectedIdx = state.answers[state.currentIndex];
    dom.optionsList.textContent = "";

    q.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn" + (idx === selectedIdx ? " is-selected" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", idx === selectedIdx ? "true" : "false");
      btn.dataset.optIndex = String(idx);

      const keyBadge = document.createElement("span");
      keyBadge.className = "option-key";
      keyBadge.textContent = opt.key;

      const copy = document.createElement("span");
      copy.className = "option-copy";
      copy.textContent = opt.text;

      btn.appendChild(keyBadge);
      btn.appendChild(copy);
      btn.addEventListener("click", () => selectOption(idx));
      dom.optionsList.appendChild(btn);
    });

    dom.quizPrevBtn.disabled = state.currentIndex === 0;
    dom.quizNextBtn.disabled = selectedIdx === null;
    dom.quizNextLabel.textContent =
      state.currentIndex === questions.length - 1 ? "Print Verdict Card" : "Next Question";
  }

  function selectOption(optIdx) {
    state.answers[state.currentIndex] = optIdx;
    SoundEngine.playTap();

    dom.optionsList.querySelectorAll(".option-btn").forEach((btn, idx) => {
      const active = idx === optIdx;
      btn.classList.toggle("is-selected", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    });

    dom.quizNextBtn.disabled = false;
    updateTyrannyMeter();
    renderProgressPips();
  }

  function advanceQuiz() {
    if (state.answers[state.currentIndex] === null) return;
    if (state.currentIndex < state.cartridge.questions.length - 1) {
      state.currentIndex += 1;
      renderCurrentQuestion();
      renderProgressPips();
    } else {
      beginReveal();
    }
  }

  function beginReveal() {
    clearRevealTimers();
    const resultEntry = computeResults(state.playerName, state.answers, state.cartridge);
    addHistoryEntry(resultEntry);

    dom.revealStatusText.textContent = "Auditing rope debt & midday sardines…";
    switchView("reveal");
    SoundEngine.playSuspense();

    const reduced = prefersReducedMotion();
    const t1 = setTimeout(() => {
      dom.revealStatusText.textContent = "Minting St. George Crag Addicts card…";
    }, reduced ? 100 : 600);

    const t2 = setTimeout(() => {
      showResult(resultEntry, { animateStamp: true });
    }, reduced ? 200 : 1200);

    state.revealTimers.push(t1, t2);
  }

  /* ---------- Result Card Rendering ---------- */

  function showResult(entry, { animateStamp }) {
    state.activeResult = entry;
    dom.collectibleCard.dataset.archetype = entry.archetypeId;
    dom.cardSerial.textContent = `#${entry.serial}`;
    dom.cardPlayerName.textContent = entry.playerName;
    dom.cardTyrannyPct.textContent = `${entry.tyrannyPct}%`;
    dom.cardTyrannyPct.style.color = entry.archetypeColor;

    dom.cardStampWord.textContent = entry.stampWord;
    dom.cardStampCode.textContent = entry.stampCode;

    const stampBox = dom.cardVerdictStamp.querySelector(".stamp-box");
    const stampColor = entry.archetypeId === "sainted_belayer" ? "#6CC47E" : "#F04444";
    stampBox.style.borderColor = stampColor;
    stampBox.style.outlineColor = stampColor;
    stampBox.style.color = stampColor;

    dom.cardVerdictStamp.classList.remove("is-slamming");
    if (animateStamp && !prefersReducedMotion()) {
      void dom.cardVerdictStamp.offsetWidth;
      dom.cardVerdictStamp.classList.add("is-slamming");
      setTimeout(() => SoundEngine.playStamp(entry.archetypeId === "sainted_belayer"), 160);
    } else if (animateStamp) {
      SoundEngine.playStamp(entry.archetypeId === "sainted_belayer");
    }

    dom.cardArchetypeIcon.innerHTML = getArchetypeSvg(entry.icon, entry.archetypeColor);
    dom.cardArchetypeIcon.style.borderColor = entry.archetypeColor;
    dom.cardRarityPill.textContent = `${entry.rarity} · ${entry.stampCode}`;
    dom.cardArchetypeName.textContent = entry.archetypeName;

    dom.cardAxesList.textContent = "";
    (entry.axisScores || []).forEach((ax) => {
      const row = document.createElement("div");
      row.className = "axis-row";

      const top = document.createElement("div");
      top.className = "axis-row-top";

      const name = document.createElement("span");
      name.className = "axis-name";
      name.textContent = ax.label;

      const val = document.createElement("span");
      val.className = "axis-val";
      val.textContent = `${ax.pct}%`;

      top.appendChild(name);
      top.appendChild(val);

      const track = document.createElement("div");
      track.className = "axis-track";

      const fill = document.createElement("div");
      fill.className = "axis-fill";
      fill.style.width = `${ax.pct}%`;
      fill.style.backgroundColor = ax.color;

      track.appendChild(fill);
      row.appendChild(top);
      row.appendChild(track);
      dom.cardAxesList.appendChild(row);
    });

    dom.cardVerdictQuote.textContent = entry.verdictQuote;
    dom.cardDiagnosisNote.textContent = entry.diagnosisNote;

    const cleanUrl = getDisplayUrl();
    dom.cardFooterUrl.textContent = cleanUrl;

    dom.actionFeedback.textContent = "";
    dom.copyWhatsappLabel.textContent = "Copy WhatsApp Text";

    switchView("results");
    renderCollectibleCanvas(entry);
    updateNativeShareVisibility();
  }

  function getShareUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.href.split("#")[0];
    }
    return state.cartridge.shareBaseUrl;
  }

  function getDisplayUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return `${window.location.host}${window.location.pathname.replace(/index\.html$/i, "").replace(/\/$/, "")}`;
    }
    return "dithyrambnz.github.io/Tyrant-Quiz/st-george-crag-tyrant";
  }

  /* ---------- Native Canvas 1080x1350 Collectible PNG Generator ---------- */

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

  async function renderCollectibleCanvas(entry) {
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

    // 1. Metallic Amber Foil Frame + Basalt Interior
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

    // Subtle desert sunset radial spotlight
    const glow = ctx.createRadialGradient(540, 120, 40, 540, 260, 740);
    glow.addColorStop(0, "rgba(232, 146, 58, 0.2)");
    glow.addColorStop(0.55, "rgba(24, 22, 30, 0.25)");
    glow.addColorStop(1, "rgba(12, 11, 16, 0.92)");
    ctx.fillStyle = glow;
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();

    // Inner hairline card frame
    ctx.strokeStyle = "#3D364B";
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 16);
    ctx.stroke();

    // 2. Top Club Badge Pill & Serial
    drawRoundedRect(ctx, 74, 74, 520, 54, 27);
    ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
    ctx.fill();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Mini mountain emblem inside badge
    ctx.fillStyle = "#FBBF24";
    ctx.beginPath();
    ctx.moveTo(98, 112);
    ctx.lineTo(112, 88);
    ctx.lineTo(122, 102);
    ctx.lineTo(129, 92);
    ctx.lineTo(140, 112);
    ctx.closePath();
    ctx.fill();

    ctx.textAlign = "left";
    ctx.fillStyle = "#FBBF24";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", 154, 108);

    ctx.textAlign = "right";
    ctx.fillStyle = "#CFC6B8";
    ctx.font = '700 22px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`#${entry.serial}`, W - 76, 109);

    // Divider
    ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(74, 152);
    ctx.lineTo(W - 74, 152);
    ctx.stroke();

    // 3. Quiz Eyebrow & Player Name & Big Percentage
    ctx.textAlign = "left";
    ctx.fillStyle = "#5CC8FF";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("IS YOUR CLIMBING PARTNER A CRAG TYRANT? (OR A DICK)", 74, 196);

    ctx.fillStyle = "#F6EFE2";
    let nameSize = 68;
    const upperName = entry.playerName.toUpperCase();
    ctx.font = `700 ${nameSize}px "Oswald", sans-serif`;
    while (nameSize > 38 && ctx.measureText(upperName).width > 560) {
      nameSize -= 2;
      ctx.font = `700 ${nameSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperName, 74, 276);

    ctx.fillStyle = entry.archetypeColor || "#FBBF24";
    ctx.font = '700 108px "Oswald", sans-serif';
    ctx.fillText(`${entry.tyrannyPct}%`, 74, 392);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("CRAG TYRANT INDEX", 74, 428);

    // 4. Angled Rubber Stamp (Right)
    ctx.save();
    ctx.translate(826, 318);
    ctx.rotate((-8 * Math.PI) / 180);
    const stampColor = entry.archetypeId === "sainted_belayer" ? "#6CC47E" : "#F04444";

    ctx.fillStyle = "rgba(14, 13, 17, 0.9)";
    ctx.fillRect(-162, -74, 324, 148);
    ctx.strokeStyle = stampColor;
    ctx.lineWidth = 7;
    ctx.strokeRect(-162, -74, 324, 148);

    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-146, -58, 292, 116);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = stampColor;
    let stSize = 36;
    ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    while (stSize > 22 && ctx.measureText(entry.stampWord).width > 268) {
      stSize -= 2;
      ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(entry.stampWord, 0, 6);

    ctx.font = '700 19px "Silkscreen", "Courier New", monospace';
    ctx.fillText(entry.stampCode, 0, 42);
    ctx.restore();

    // 5. Archetype Banner Box
    drawRoundedRect(ctx, 74, 464, W - 148, 142, 14);
    ctx.fillStyle = "#1B1823";
    ctx.fill();
    ctx.strokeStyle = entry.archetypeColor || "#F59E0B";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#FBBF24";
    ctx.font = '700 19px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`${entry.rarity}  ·  ARCHETYPE ASSIGNED`, 104, 512);

    const upperArch = entry.archetypeName.toUpperCase();
    let archSize = 52;
    ctx.fillStyle = "#F6EFE2";
    ctx.font = `700 ${archSize}px "Oswald", sans-serif`;
    while (archSize > 30 && ctx.measureText(upperArch).width > W - 210) {
      archSize -= 2;
      ctx.font = `700 ${archSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperArch, 104, 574);

    // 6. 4-Axis Stat Bars Panel
    drawRoundedRect(ctx, 74, 626, W - 148, 326, 14);
    ctx.fillStyle = "#0F0D14";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#A69D90";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("4-AXIS TYRANNY TELEMETRY", 104, 664);

    const barX = 104;
    const barW = W - 208;
    (entry.axisScores || []).forEach((ax, idx) => {
      const y = 712 + idx * 61;
      ctx.textAlign = "left";
      ctx.fillStyle = "#F6EFE2";
      ctx.font = '700 22px "Silkscreen", "Courier New", monospace';
      ctx.fillText(ax.label.toUpperCase(), barX, y);

      ctx.textAlign = "right";
      ctx.font = '700 28px "Oswald", sans-serif';
      ctx.fillText(`${ax.pct}%`, barX + barW, y);

      // Bar track
      ctx.fillStyle = "#1E1B26";
      ctx.fillRect(barX, y + 10, barW, 18);
      ctx.strokeStyle = "#3C354A";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barX, y + 10, barW, 18);

      // Bar fill
      const fillW = ax.pct > 0 ? Math.max(12, Math.round((barW * ax.pct) / 100)) : 0;
      if (fillW > 0) {
        ctx.fillStyle = ax.color;
        ctx.fillRect(barX, y + 10, fillW, 18);
      }

      // Segment tick overlays
      ctx.fillStyle = "rgba(15, 13, 20, 0.55)";
      for (let s = 1; s < 10; s++) {
        ctx.fillRect(barX + Math.round((barW * s) / 10), y + 10, 3, 18);
      }
    });

    // 7. Verdict Quote Box (auto-fit so neither quote nor diagnosis ever clips)
    const boxY = 974;
    const boxH = 272;
    drawRoundedRect(ctx, 74, boxY, W - 148, boxH, 14);
    ctx.fillStyle = "#1A1722";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    let qFont = 25;
    let nFont = 19;
    let quoteLines = [];
    let noteLines = [];

    for (let attempt = 0; attempt < 6; attempt++) {
      ctx.font = `600 ${qFont}px "Inter", sans-serif`;
      quoteLines = wrapCanvasText(ctx, entry.verdictQuote, W - 208);
      ctx.font = `500 ${nFont}px "Inter", sans-serif`;
      noteLines = wrapCanvasText(ctx, entry.diagnosisNote, W - 208);

      const qHeight = quoteLines.length * (qFont + 8);
      const nHeight = noteLines.length * (nFont + 7);
      if (qHeight + 16 + nHeight <= boxH - 52) {
        break;
      }
      if (qFont > 20) qFont -= 1;
      if (nFont > 16) nFont -= 1;
    }

    ctx.fillStyle = "#F6EFE2";
    ctx.font = `600 ${qFont}px "Inter", sans-serif`;
    const quoteTop = boxY + 46;
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, 104, quoteTop + idx * (qFont + 8));
    });

    ctx.fillStyle = "#CFC6B8";
    ctx.font = `500 ${nFont}px "Inter", sans-serif`;
    const noteStartY = quoteTop + quoteLines.length * (qFont + 8) + 12;
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, 104, noteStartY + idx * (nFont + 7));
    });

    // 8. Card Footer
    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", 74, 1284);

    ctx.textAlign = "right";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    ctx.fillText("CRAG TYRANT AUDIT · STG-UT", W - 74, 1284);
  }

  function makeSlug(name) {
    return (
      String(name || "partner")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "partner"
    );
  }

  async function downloadPngCard() {
    const entry = state.activeResult;
    if (!entry) return;
    await renderCollectibleCanvas(entry);
    const filename = `st-george-crag-tyrant-${makeSlug(entry.playerName)}.png`;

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
          dom.actionFeedback.textContent = "PNG Card saved — drop it straight into your WhatsApp chat!";
        }, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dom.exportCanvas.toDataURL("image/png");
        link.download = filename;
        link.click();
        dom.actionFeedback.textContent = "PNG Card saved — drop it straight into your WhatsApp chat!";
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
    const entry = state.activeResult;
    if (!entry || !navigator.share) return;
    await renderCollectibleCanvas(entry);
    const filename = `st-george-crag-tyrant-${makeSlug(entry.playerName)}.png`;

    dom.exportCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${entry.playerName}: ${entry.archetypeName}`,
            text: `${entry.playerName} scored ${entry.tyrannyPct}% on Is Your Climbing Partner a Crag Tyrant?`,
            files: [file]
          });
          dom.actionFeedback.textContent = "Shared Result Card!";
        } else {
          await downloadPngCard();
        }
      } catch (_) {
        // User cancelled share sheet
      }
    }, "image/png");
  }

  function makeBarGlyphs(pct) {
    const filled = Math.round((pct / 100) * 5);
    return "█".repeat(filled) + "░".repeat(5 - filled);
  }

  async function copyWhatsAppText() {
    const entry = state.activeResult;
    if (!entry) return;
    const axesLines = entry.axisScores
      .map((a) => `${a.label}: ${makeBarGlyphs(a.pct)} ${a.pct}%`)
      .join("\n");

    const text = [
      `*THE ST. GEORGE CRAG ADDICTS — PARTNER AUDIT*`,
      `Partner: *${entry.playerName}*`,
      `Tyranny Index: *${entry.tyrannyPct}%*`,
      `Archetype: *${entry.archetypeName}* [${entry.stampWord}]`,
      ``,
      axesLines,
      ``,
      entry.verdictQuote,
      `Test your partner: ${getShareUrl()}`
    ].join("\n");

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
      dom.actionFeedback.textContent = "WhatsApp scorecard copied to clipboard!";
    } catch (_) {
      dom.actionFeedback.textContent = "Clipboard copy blocked by browser.";
    }
  }

  /* ---------- Event Wiring ---------- */

  function bindEvents() {
    dom.brandHomeBtn.addEventListener("click", () => {
      clearRevealTimers();
      renderHistoryPanels();
      switchView("landing");
    });

    dom.historyJumpBtn.addEventListener("click", () => {
      if (state.view !== "landing" && state.view !== "results") {
        clearRevealTimers();
        renderHistoryPanels();
        switchView("landing");
      }
      const target =
        state.view === "results" ? dom.resultsHistorySection : dom.landingHistorySection;
      if (target && !target.hidden) {
        target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
      }
    });

    dom.soundToggleBtn.addEventListener("click", () => {
      SoundEngine.toggle();
      syncSoundButton();
      if (SoundEngine.isEnabled()) SoundEngine.playTap();
    });

    dom.startForm.addEventListener("submit", (e) => {
      e.preventDefault();
      SoundEngine.playStart();
      startQuiz(dom.partnerNameInput.value);
    });

    dom.noteToggleBtn.addEventListener("click", () => {
      const expanded = dom.noteToggleBtn.getAttribute("aria-expanded") === "true";
      dom.noteToggleBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
      dom.cragNotePanel.hidden = expanded;
    });

    dom.quizPrevBtn.addEventListener("click", () => {
      if (state.currentIndex > 0) {
        SoundEngine.playTap();
        state.currentIndex -= 1;
        renderCurrentQuestion();
        renderProgressPips();
      }
    });

    dom.quizNextBtn.addEventListener("click", advanceQuiz);

    document.addEventListener("keydown", (e) => {
      if (state.view !== "quiz") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      const keyMap = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
      const mapped = keyMap[String(e.key || "").toLowerCase()];
      if (typeof mapped === "number") {
        selectOption(mapped);
      } else if (e.key === "Enter" && !dom.quizNextBtn.disabled && e.target === document.body) {
        e.preventDefault();
        advanceQuiz();
      }
    });

    dom.savePngBtn.addEventListener("click", downloadPngCard);
    dom.printCardBtn.addEventListener("click", () => window.print());
    dom.copyWhatsappBtn.addEventListener("click", copyWhatsAppText);
    dom.nativeShareBtn.addEventListener("click", shareCardNative);

    dom.retakeBtn.addEventListener("click", () => {
      SoundEngine.playTap();
      renderHistoryPanels();
      switchView("landing");
    });

    dom.clearHistoryBtns.forEach((btn) => {
      btn.addEventListener("click", clearAllHistory);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    SoundEngine.init();
    syncSoundButton();
    renderPresetChips();
    renderHistoryPanels();
    bindEvents();
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    computeAxisMaximums,
    getRunningProgress,
    selectArchetype,
    computeResults
  };
}
