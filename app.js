/* ==========================================================================
   The Tyrant's Mirror — Cartridge-Powered Classical Noir Quiz Engine
   100% Client-Side Static Application (No Build Step / No Backend)
   ========================================================================== */

/**
 * USER CONFIGURATION — Swap your default YouTube, Substack, and domain URLs here.
 */
const CONFIG = {
  brandName: "The Tyrant’s Mirror",
  youtubeUrl: "https://www.youtube.com/@PortraitOfATyrant",
  substackUrl: "https://dithyramb1.substack.com/",
  shareUrl: "thetyrantsmirror.com",
  manifestPath: "./cartridges/manifest.json",
  storageKey: "tyrants_mirror_history_v1",
  soundPrefKey: "tyrants_mirror_sound_v1"
};

const TIER_PALETTES = {
  4: [
    { tier: "gold", color: "#C8A253" },
    { tier: "amber", color: "#D48C2E" },
    { tier: "rust", color: "#C25232" },
    { tier: "crimson", color: "#B81D24" }
  ],
  5: [
    { tier: "gold", color: "#C8A253" },
    { tier: "bronze", color: "#B57C47" },
    { tier: "amber", color: "#D48C2E" },
    { tier: "rust", color: "#C25232" },
    { tier: "crimson", color: "#B81D24" }
  ]
};

/* ---------- Web Audio Synthesizer (Zero External Audio Files) ---------- */

const SoundEngine = (() => {
  let ctx = null;
  let enabled = true;

  function loadPref() {
    try {
      const saved = localStorage.getItem(CONFIG.soundPrefKey);
      if (saved === "0") enabled = false;
    } catch (_) {
      enabled = true;
    }
    return enabled;
  }

  function savePref(val) {
    enabled = Boolean(val);
    try {
      localStorage.setItem(CONFIG.soundPrefKey, enabled ? "1" : "0");
    } catch (_) {
      // Ignore storage failures in private browsing
    }
  }

  function getContext() {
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

  function playTick() {
    const audio = getContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.035);

      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch (_) {}
  }

  function playSuspense() {
    const audio = getContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(58, now);
      osc.frequency.linearRampToValueAtTime(82, now + 1.25);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.65);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 1.35);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    } catch (_) {}
  }

  function playStampThud() {
    const audio = getContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;

      const osc = audio.createOscillator();
      const oscGain = audio.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.19);

      oscGain.gain.setValueAtTime(0.32, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(oscGain);
      oscGain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + 0.25);

      const bufferSize = Math.floor(audio.sampleRate * 0.06);
      const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }

      const noise = audio.createBufferSource();
      noise.buffer = buffer;

      const filter = audio.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(560, now);
      filter.Q.setValueAtTime(1.2, now);

      const noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(0.22, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(audio.destination);
      noise.start(now);
    } catch (_) {}
  }

  return {
    init: loadPref,
    isEnabled: () => enabled,
    toggle() {
      savePref(!enabled);
      return enabled;
    },
    playTick,
    playSuspense,
    playStampThud
  };
})();

/* ---------- Application State ---------- */

const ARC_LEN = Math.PI * 90; // 282.7433

const state = {
  manifest: null,
  cartridge: null,
  cartridgeCache: {},
  view: "landing", // 'landing' | 'quiz' | 'reveal' | 'results'
  mode: "self",    // 'self' | 'other'
  subjectName: "You",
  currentIndex: 0,
  answers: [],
  historySort: "newest", // 'newest' | 'score'
  activeResult: null,
  activeBenchmarkId: null,
  revealTimerId: null,
  revealStepTimerId: null,
  linkCopyResetTimerId: null
};

/* ---------- DOM Cache ---------- */

const dom = {};

function cacheDom() {
  dom.views = {
    landing: document.getElementById("view-landing"),
    quiz: document.getElementById("view-quiz"),
    reveal: document.getElementById("view-reveal"),
    results: document.getElementById("view-results")
  };

  dom.brandHomeBtn = document.getElementById("brand-home-btn");
  dom.brandName = document.getElementById("brand-name");
  dom.historyJumpBtn = document.getElementById("history-jump-btn");
  dom.historyCountBadge = document.getElementById("history-count-badge");
  dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
  dom.soundIconOn = document.getElementById("sound-icon-on");
  dom.soundIconOff = document.getElementById("sound-icon-off");
  dom.soundToggleLabel = document.getElementById("sound-toggle-label");

  dom.cartridgeBar = document.getElementById("cartridge-bar");
  dom.cartridgePills = document.getElementById("cartridge-pills");
  dom.cartridgeDesc = document.getElementById("cartridge-desc");
  dom.copyCartridgeLinkBtn = document.getElementById("copy-cartridge-link-btn");
  dom.copyCartridgeLinkLabel = document.getElementById("copy-cartridge-link-label");
  dom.cartridgeErrorBanner = document.getElementById("cartridge-error-banner");

  dom.heroTitle = document.getElementById("hero-title");
  dom.heroSubtitle = document.getElementById("hero-subtitle");
  dom.heroLead = document.getElementById("hero-lead");

  dom.modeGrid = document.getElementById("mode-grid");
  dom.modeCardSelf = document.getElementById("mode-card-self");
  dom.modeSelfTitle = document.getElementById("mode-self-title");
  dom.modeSelfBadge = document.getElementById("mode-self-badge");
  dom.modeSelfDesc = document.getElementById("mode-self-desc");
  dom.modeSelfMeta = document.getElementById("mode-self-meta");
  dom.startSelfBtn = document.getElementById("start-self-btn");
  dom.startSelfLabel = document.getElementById("start-self-label");

  dom.modeCardOther = document.getElementById("mode-card-other");
  dom.modeOtherTitle = document.getElementById("mode-other-title");
  dom.modeOtherBadge = document.getElementById("mode-other-badge");
  dom.modeOtherDesc = document.getElementById("mode-other-desc");
  dom.otherModeForm = document.getElementById("other-mode-form");
  dom.subjectFieldLabel = document.getElementById("subject-field-label");
  dom.subjectInput = document.getElementById("subject-name-input");
  dom.subjectError = document.getElementById("subject-error");
  dom.presetChipsContainer = document.getElementById("preset-chips-container");
  dom.startOtherBtn = document.getElementById("start-other-btn");
  dom.startOtherLabel = document.getElementById("start-other-label");

  dom.landingHistorySection = document.getElementById("landing-history-section");
  dom.landingHistoryList = document.getElementById("landing-history-list");
  dom.footerNote = document.getElementById("footer-note");

  dom.meterHud = document.getElementById("tyranny-meter-hud");
  dom.quizModePill = document.getElementById("quiz-mode-pill");
  dom.quizSubjectLabel = document.getElementById("quiz-subject-label");
  dom.gaugeFillArc = document.getElementById("gauge-fill-arc");
  dom.gaugeNeedleGroup = document.getElementById("gauge-needle-group");
  dom.meterPercent = document.getElementById("meter-percent");
  dom.meterStateLabel = document.getElementById("meter-state-label");
  dom.progressPips = document.getElementById("progress-pips");

  dom.questionCounter = document.getElementById("question-counter");
  dom.questionWeightPill = document.getElementById("question-weight-pill");
  dom.questionPillar = document.getElementById("question-pillar");
  dom.quizQuestionText = document.getElementById("quiz-question-text");
  dom.platoToggleBtn = document.getElementById("plato-toggle-btn");
  dom.platoToggleLabel = document.getElementById("plato-toggle-label");
  dom.platoInsightPanel = document.getElementById("plato-insight-panel");
  dom.platoInsightText = document.getElementById("plato-insight-text");
  dom.answerScale = document.getElementById("answer-scale");
  dom.keyboardHint = document.getElementById("keyboard-hint");
  dom.quizPrevBtn = document.getElementById("quiz-prev-btn");
  dom.quizNextBtn = document.getElementById("quiz-next-btn");
  dom.quizNextLabel = document.getElementById("quiz-next-label");

  dom.revealHeading = document.getElementById("reveal-heading");
  dom.revealStatusText = document.getElementById("reveal-status-text");

  dom.resultModeBadge = document.getElementById("result-mode-badge");
  dom.resultSubjectName = document.getElementById("result-subject-name");
  dom.resultScoreValue = document.getElementById("result-score-value");
  dom.resultScoreCaption = document.getElementById("result-score-caption");
  dom.resultStamp = document.getElementById("result-stamp");
  dom.stampMainWord = document.getElementById("stamp-main-word");
  dom.stampSubCode = document.getElementById("stamp-sub-code");
  dom.resultArchetypeTitle = document.getElementById("result-archetype-title");
  dom.resultArchetypeSubtitle = document.getElementById("result-archetype-subtitle");
  dom.resultDiagnosisBody = document.getElementById("result-diagnosis-body");
  dom.resultQuoteBlock = document.getElementById("result-quote-block");
  dom.resultQuoteText = document.getElementById("result-quote-text");
  dom.resultQuoteCite = document.getElementById("result-quote-cite");

  dom.pillarsHeading = document.getElementById("pillars-heading");
  dom.pillarsLead = document.getElementById("pillars-lead");
  dom.pillarsBreakdown = document.getElementById("pillars-breakdown");

  dom.seriesCompareSection = document.getElementById("series-compare-section");
  dom.seriesCompareHeading = document.getElementById("series-compare-heading");
  dom.seriesCompareLead = document.getElementById("series-compare-lead");
  dom.rulerMarkers = document.getElementById("ruler-markers");
  dom.seriesLegend = document.getElementById("series-legend");
  dom.seriesSpotlight = document.getElementById("series-spotlight");

  dom.shareCanvas = document.getElementById("share-canvas");
  dom.downloadPngBtn = document.getElementById("download-png-btn");
  dom.copyResultBtn = document.getElementById("copy-result-btn");
  dom.copyResultLabel = document.getElementById("copy-result-label");
  dom.shareFeedback = document.getElementById("share-feedback");

  dom.resultsHistorySection = document.getElementById("results-history-section");
  dom.resultsHistoryList = document.getElementById("results-history-list");
  dom.historySortBtn = document.getElementById("history-sort-btn");
  dom.clearHistoryBtns = document.querySelectorAll(".clear-history-btn");
  dom.retakeBtn = document.getElementById("retake-btn");
  dom.retakeBtnLabel = document.getElementById("retake-btn-label");
}

/* ---------- Utilities & Interpolation ---------- */

function applyConfiguredLinks(cartridge) {
  const footer = (cartridge && cartridge.footer) || {};
  const ytUrl = footer.youtubeUrl || CONFIG.youtubeUrl;
  const subUrl = footer.substackUrl || CONFIG.substackUrl;

  document.querySelectorAll(".youtube-cta").forEach((el) => {
    el.setAttribute("href", ytUrl);
  });
  document.querySelectorAll(".substack-cta").forEach((el) => {
    el.setAttribute("href", subUrl);
  });
}

function interpolateText(template, vars = {}) {
  if (typeof template !== "string") return "";
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
  );
}

function getQuestionWeight(question) {
  const w = Number(question && question.weight);
  return Number.isFinite(w) && w > 0 ? w : 1;
}

function formatWeightBadge(weight) {
  const clean = Number.isInteger(weight) ? String(weight) : String(weight);
  return weight >= 2 ? `${clean}× High-Stakes` : `${clean}× Weight`;
}

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatDateShort(ts) {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  } catch (_) {
    return "";
  }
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
  const ok = document.execCommand("copy");
  ta.remove();
  if (!ok) {
    throw new Error("Clipboard copy command failed.");
  }
}

/* ---------- Cartridge Schema Normalization ---------- */

function getScaleBounds(scale) {
  const values = (Array.isArray(scale) ? scale : [])
    .map((s) => Number(s.value))
    .filter((v) => Number.isFinite(v));
  if (values.length === 0) {
    return { min: 1, max: 5, span: 4 };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max, span: Math.max(1, max - min) };
}

function splitBadgeParts(badge, minScore, maxScore, totalMax) {
  const rawBadge = String(badge || "").trim();
  const parenMatch = rawBadge.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    return {
      stampWord: parenMatch[1].trim() || rawBadge,
      stampSubCode: `${parenMatch[2].trim()} · ${minScore}–${maxScore}/${totalMax}`
    };
  }
  return {
    stampWord: rawBadge || "VERDICT",
    stampSubCode: `${minScore}–${maxScore}/${totalMax}`
  };
}

function normalizeCartridge(raw) {
  // Full dual-mode schema (e.g., plato.json)
  if (raw && raw.questions && !Array.isArray(raw.questions)) {
    const scale =
      Array.isArray(raw.scale) && raw.scale.length > 0
        ? raw.scale
        : [
            { value: 1, label: "Never" },
            { value: 2, label: "Rarely" },
            { value: 3, label: "Sometimes" },
            { value: 4, label: "Often" },
            { value: 5, label: "Always" }
          ];
    const bounds = getScaleBounds(scale);
    return {
      ...raw,
      scoreMode: raw.scoreMode || "pct",
      scale,
      scaleMin: bounds.min,
      scaleMax: bounds.max,
      maxScore: raw.maxScore || 100,
      footer: raw.footer || null
    };
  }

  // Streamlined single-list cartridge schema (e.g., climbing.json)
  if (!raw || !Array.isArray(raw.questions) || !Array.isArray(raw.tiers)) {
    throw new Error("Invalid cartridge format.");
  }

  const scale =
    Array.isArray(raw.scale_labels) && raw.scale_labels.length > 0
      ? raw.scale_labels
      : [
          { value: 0, label: "Never" },
          { value: 1, label: "Sometimes" },
          { value: 2, label: "Always" }
        ];
  const bounds = getScaleBounds(scale);

  const computedMax = raw.questions.reduce(
    (acc, q) => acc + bounds.span * getQuestionWeight(q),
    0
  );
  const maxScore = Number(raw.max_score) > 0 ? Number(raw.max_score) : computedMax;

  const bannerLabel = raw.banner_label || raw.title || "Diagnostic";
  const cleanBanner = bannerLabel.replace(/\?+$/, "").trim();
  const palette = TIER_PALETTES[raw.tiers.length === 5 ? 5 : 4];

  const normalizedTiers = raw.tiers.map((t, idx) => {
    const palIdx =
      raw.tiers.length <= 4
        ? Math.min(palette.length - 1, idx)
        : Math.min(palette.length - 1, idx);
    const pal = palette[palIdx] || palette[palette.length - 1];
    const badgeParts = splitBadgeParts(t.badge, t.min_score, t.max_score, maxScore);

    return {
      min: Number(t.min_score),
      max: Number(t.max_score),
      tier: pal.tier,
      color: pal.color,
      meterLabel: t.rank,
      stampWord: badgeParts.stampWord,
      stampSubCode: badgeParts.stampSubCode,
      title: t.rank,
      subtitle: t.badge || "",
      danger: idx === raw.tiers.length - 1 || Number(t.min_score) / maxScore >= 0.55,
      selfDiagnosis: [t.verdict || ""],
      otherDiagnosis: [t.verdict || ""],
      shareBlurb: t.share_blurb || "",
      quote: "",
      cite: ""
    };
  });

  const pillars = raw.questions.map((q, idx) => {
    const qId = q.id || `q${idx + 1}`;
    return {
      id: qId,
      name: q.category || `Question ${idx + 1}`,
      cite: String(qId).toUpperCase(),
      subtitle: ""
    };
  });

  const otherQuestions = raw.questions.map((q, idx) => {
    const qId = q.id || `q${idx + 1}`;
    return {
      id: qId,
      pillarId: qId,
      weight: getQuestionWeight(q),
      prompt: q.text || "",
      insight: q.plato_note || ""
    };
  });

  const footerCfg = raw.footer
    ? {
        ctaText: raw.footer.cta_text || "",
        substackUrl: raw.footer.substack_url || CONFIG.substackUrl,
        youtubeUrl: raw.footer.youtube_url || CONFIG.youtubeUrl
      }
    : null;

  return {
    id: raw.id,
    scoreMode: "ratio",
    scale,
    scaleMin: bounds.min,
    scaleMax: bounds.max,
    maxScore,
    meta: {
      pageTitle: `${raw.title} — ${CONFIG.brandName}`,
      metaDescription: raw.subtitle || "",
      brandName: CONFIG.brandName,
      heroTitle: raw.title,
      heroSubtitle: raw.subtitle || "",
      heroLead: "",
      indexLabel: `${cleanBanner} Score`,
      stampSubPrefix: "",
      canvasEyebrow: CONFIG.brandName.toUpperCase(),
      canvasSubhead: String(raw.title || "").toUpperCase(),
      insightButtonLabel: "Plato’s Diagnosis",
      revealHeading: "Consulting the Glass",
      revealSteps: [
        "Auditing crag etiquette…",
        "Weighing appetite against reason…"
      ],
      pillarsHeading: "Diagnostic Breakdown",
      pillarsLead: `Score across all ${raw.questions.length} categories in this diagnostic.`,
      benchmarksHeading: "",
      benchmarksLead: "",
      footerNote:
        (footerCfg && footerCfg.ctaText) ||
        "Everything runs locally on your device—no accounts, no tracking, no data sent anywhere.",
      shareBasisLine: raw.subtitle || raw.title,
      shareCtaPrompt: "Take the diagnostic:"
    },
    footer: footerCfg,
    modes: {
      self: { enabled: false },
      other: {
        enabled: true,
        subjectOptional: true,
        defaultSubject: "Your Climbing Partner",
        title: bannerLabel,
        badge: `${raw.questions.length} Questions · Max ${maxScore}`,
        description: raw.subtitle || "",
        inputLabel: "Partner’s Name (Optional)",
        inputPlaceholder: "e.g. Alex, Rope-Gun Brad, or leave blank...",
        emptyError: "",
        presets: ["My Climbing Partner", "The Rope Gun", "Gym Belayer"],
        buttonLabel: "Begin the Diagnostic",
        quizPill: bannerLabel,
        quizSubjectTemplate: "Subject: {name}",
        resultBadge: bannerLabel
      }
    },
    pillars,
    questions: {
      other: otherQuestions
    },
    tiers: normalizedTiers,
    benchmarks: []
  };
}

/* ---------- Cartridge URLs & Loading ---------- */

function getRequestedCartridgeId() {
  try {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("cartridge");
    return id ? id.trim().toLowerCase() : null;
  } catch (_) {
    return null;
  }
}

function getCartridgeShareUrl(cartridgeId) {
  const id = cartridgeId || (state.cartridge && state.cartridge.id) || "plato";
  try {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      const url = new URL(window.location.href);
      url.searchParams.set("cartridge", id);
      url.hash = "";
      return url.toString();
    }
  } catch (_) {}
  return `https://${CONFIG.shareUrl}/?cartridge=${encodeURIComponent(id)}`;
}

function getCartridgeDisplayUrl(cartridgeId) {
  const id = cartridgeId || (state.cartridge && state.cartridge.id) || "plato";
  try {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      const url = new URL(window.location.href);
      const cleanPath = url.pathname.replace(/index\.html$/i, "");
      const pathPart = cleanPath === "/" ? "" : cleanPath.replace(/\/$/, "");
      return `${url.host}${pathPart}/?cartridge=${id}`.toUpperCase();
    }
  } catch (_) {}
  return `${CONFIG.shareUrl}/?cartridge=${id}`.toUpperCase();
}

function syncUrlWithCartridge(cartridgeId, pushHistory) {
  if (!window.history) return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("cartridge") === cartridgeId) return;
    url.searchParams.set("cartridge", cartridgeId);
    if (pushHistory) {
      window.history.pushState({ cartridgeId }, "", url.toString());
    } else {
      window.history.replaceState({ cartridgeId }, "", url.toString());
    }
  } catch (_) {
    // Ignore history state restrictions under file://
  }
}

function showCartridgeError(message) {
  if (!dom.cartridgeErrorBanner) return;
  dom.cartridgeErrorBanner.textContent = message;
  dom.cartridgeErrorBanner.hidden = false;
}

function hideCartridgeError() {
  if (!dom.cartridgeErrorBanner) return;
  dom.cartridgeErrorBanner.hidden = true;
  dom.cartridgeErrorBanner.textContent = "";
}

async function fetchJson(path) {
  const relPath = /^https?:\/\//i.test(path) || path.startsWith("./")
    ? path
    : `./${String(path).replace(/^\/+/, "")}`;
  const response = await fetch(relPath, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} loading ${relPath}`);
  }
  return response.json();
}

async function loadManifest() {
  const manifest = await fetchJson(CONFIG.manifestPath);
  if (!manifest || !Array.isArray(manifest.cartridges) || manifest.cartridges.length === 0) {
    throw new Error("Invalid cartridge manifest.");
  }
  state.manifest = manifest;
  return manifest;
}

function resolveManifestEntry(requestedId) {
  const entries = state.manifest.cartridges;
  if (requestedId) {
    const exact = entries.find((c) => c.id === requestedId);
    if (exact) return exact;
  }
  const fallback = entries.find((c) => c.id === state.manifest.defaultCartridge);
  return fallback || entries[0];
}

function getManifestEntryById(id) {
  if (!state.manifest || !Array.isArray(state.manifest.cartridges)) return null;
  return state.manifest.cartridges.find((c) => c.id === id) || null;
}

async function fetchCartridgeByEntry(entry) {
  if (state.cartridgeCache[entry.id]) {
    return state.cartridgeCache[entry.id];
  }
  const raw = await fetchJson(entry.file);
  const normalized = normalizeCartridge(raw);
  state.cartridgeCache[entry.id] = normalized;
  return normalized;
}

async function loadCartridge(requestedId, options = {}) {
  const { pushHistory = false, switchToLanding = true } = options;
  if (!state.manifest) {
    await loadManifest();
  }
  const entry = resolveManifestEntry(requestedId);
  const cartridge = await fetchCartridgeByEntry(entry);

  hideCartridgeError();
  clearRevealTimers();

  state.cartridge = cartridge;
  state.currentIndex = 0;
  state.answers = [];
  state.activeBenchmarkId = null;

  syncUrlWithCartridge(entry.id, pushHistory);
  renderCartridgeBar();
  applyCartridgeToDom(cartridge);
  applyConfiguredLinks(cartridge);
  renderHistoryPanels();

  if (switchToLanding) {
    switchView("landing");
  }
  return cartridge;
}

/* ---------- Cartridge Selector Bar & Dynamic UI ---------- */

function renderCartridgeBar() {
  if (!state.manifest || !dom.cartridgeBar) return;
  const activeId = state.cartridge ? state.cartridge.id : state.manifest.defaultCartridge;
  const activeEntry = getManifestEntryById(activeId) || state.manifest.cartridges[0];

  dom.cartridgePills.textContent = "";
  state.manifest.cartridges.forEach((entry) => {
    const isActive = entry.id === activeId;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cartridge-pill" + (isActive ? " is-active" : "");
    btn.dataset.cartridgeId = entry.id;
    btn.setAttribute("role", "listitem");
    btn.setAttribute("aria-current", isActive ? "true" : "false");

    const titleSpan = document.createElement("span");
    titleSpan.textContent = entry.shortTitle || entry.title;
    btn.appendChild(titleSpan);

    if (entry.badge) {
      const badgeSpan = document.createElement("span");
      badgeSpan.className = "cartridge-pill-badge";
      badgeSpan.textContent = entry.badge;
      btn.appendChild(badgeSpan);
    }

    btn.addEventListener("click", () => {
      if (state.cartridge && state.cartridge.id === entry.id && state.view === "landing") {
        return;
      }
      SoundEngine.playTick();
      loadCartridge(entry.id, { pushHistory: true, switchToLanding: true }).catch((err) => {
        showCartridgeError(`Could not load the "${entry.title}" cartridge (${err.message}).`);
      });
    });

    dom.cartridgePills.appendChild(btn);
  });

  dom.cartridgeDesc.textContent = activeEntry ? activeEntry.description : "";
  dom.copyCartridgeLinkLabel.textContent = "Copy Quiz Link";
  dom.copyCartridgeLinkBtn.classList.remove("is-copied");
  dom.cartridgeBar.hidden = false;
}

function renderScaleButtons(cartridge) {
  const scale = (cartridge && cartridge.scale) || [];
  dom.answerScale.textContent = "";
  dom.answerScale.style.setProperty("--scale-count", String(scale.length || 5));

  scale.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "scale-btn";
    if (Number(item.value) === cartridge.scaleMax) {
      btn.classList.add("is-max-value");
    }
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", "false");
    btn.dataset.value = String(item.value);

    const numSpan = document.createElement("span");
    numSpan.className = "scale-num";
    numSpan.textContent = String(item.value);

    const labelSpan = document.createElement("span");
    labelSpan.className = "scale-label";
    labelSpan.textContent = item.label;

    btn.appendChild(numSpan);
    btn.appendChild(labelSpan);
    btn.addEventListener("click", () => {
      selectAnswer(Number(item.value));
    });

    dom.answerScale.appendChild(btn);
  });

  if (scale.length > 0) {
    const first = scale[0];
    const last = scale[scale.length - 1];
    dom.answerScale.setAttribute(
      "aria-label",
      `Frequency rating from ${first.value} ${first.label} to ${last.value} ${last.label}`
    );
    dom.keyboardHint.textContent = `Tip: Press keys ${cartridge.scaleMin}–${cartridge.scaleMax} to score, or Enter to advance.`;
  }
}

function applyCartridgeToDom(cartridge) {
  const meta = cartridge.meta || {};
  const modes = cartridge.modes || {};

  // Document title & meta description
  document.title = meta.pageTitle || meta.heroTitle || CONFIG.brandName;
  const metaDescTag = document.querySelector('meta[name="description"]');
  if (metaDescTag && meta.metaDescription) {
    metaDescTag.setAttribute("content", meta.metaDescription);
  }

  // Topbar & Hero
  dom.brandName.textContent = meta.brandName || CONFIG.brandName;
  dom.heroTitle.textContent = meta.heroTitle || CONFIG.brandName;
  dom.heroSubtitle.textContent = meta.heroSubtitle || "";
  dom.heroSubtitle.hidden = !meta.heroSubtitle;
  dom.heroLead.textContent = meta.heroLead || "";
  dom.heroLead.hidden = !meta.heroLead;

  // Modes
  const selfCfg = modes.self || { enabled: false };
  const otherCfg = modes.other || { enabled: false };
  const selfEnabled = Boolean(selfCfg.enabled);
  const otherEnabled = Boolean(otherCfg.enabled);

  dom.modeCardSelf.hidden = !selfEnabled;
  dom.modeCardOther.hidden = !otherEnabled;
  dom.modeGrid.classList.toggle("is-single-mode", selfEnabled !== otherEnabled);

  if (selfEnabled) {
    dom.modeSelfTitle.textContent = selfCfg.title || "Look in the Mirror";
    dom.modeSelfBadge.textContent = selfCfg.badge || "Self-Reflection Mode";
    dom.modeSelfDesc.textContent = selfCfg.description || "";
    dom.startSelfLabel.textContent = selfCfg.buttonLabel || "Enter the Mirror";

    dom.modeSelfMeta.textContent = "";
    const bullets = Array.isArray(selfCfg.metaBullets) ? selfCfg.metaBullets : [];
    bullets.forEach((bulletText) => {
      const li = document.createElement("li");
      li.textContent = bulletText;
      dom.modeSelfMeta.appendChild(li);
    });
    dom.modeSelfMeta.hidden = bullets.length === 0;
  }

  if (otherEnabled) {
    dom.modeOtherTitle.textContent = otherCfg.title || "Unmask Someone Else";
    dom.modeOtherBadge.textContent = otherCfg.badge || "The Tyranny Meter";
    dom.modeOtherDesc.textContent = otherCfg.description || "";
    dom.subjectFieldLabel.textContent = otherCfg.inputLabel || "Subject’s Name";
    dom.subjectInput.placeholder = otherCfg.inputPlaceholder || "Enter a name...";
    dom.subjectInput.value = "";
    dom.subjectInput.classList.remove("is-invalid");
    dom.subjectError.hidden = true;
    dom.startOtherLabel.textContent = otherCfg.buttonLabel || "Begin the Unmasking";

    dom.presetChipsContainer.textContent = "";
    const presets = Array.isArray(otherCfg.presets) ? otherCfg.presets : [];
    if (presets.length > 0) {
      const tryLabel = document.createElement("span");
      tryLabel.className = "preset-label";
      tryLabel.textContent = "Try:";
      dom.presetChipsContainer.appendChild(tryLabel);

      presets.forEach((presetName) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip-btn";
        chip.textContent = presetName;
        chip.addEventListener("click", () => {
          dom.subjectInput.value = presetName;
          dom.subjectInput.classList.remove("is-invalid");
          dom.subjectError.hidden = true;
          dom.subjectInput.focus();
        });
        dom.presetChipsContainer.appendChild(chip);
      });
      dom.presetChipsContainer.hidden = false;
    } else {
      dom.presetChipsContainer.hidden = true;
    }
  }

  renderScaleButtons(cartridge);

  // Quiz, Reveal, and Results labels
  dom.platoToggleLabel.textContent = meta.insightButtonLabel || "Why Plato Asked This";
  dom.revealHeading.textContent = meta.revealHeading || "Consulting the Glass";
  dom.resultScoreCaption.textContent = meta.indexLabel || "Tyrannical Index";
  dom.pillarsHeading.textContent = meta.pillarsHeading || "The Five Platonic Pillars";
  dom.pillarsLead.textContent = meta.pillarsLead || "";
  dom.seriesCompareHeading.textContent = meta.benchmarksHeading || "Compare Against the Series";
  dom.seriesCompareLead.textContent = meta.benchmarksLead || "";
  dom.footerNote.textContent = meta.footerNote || "";

  if (selfEnabled && otherEnabled) {
    dom.retakeBtnLabel.textContent = "Retake / Unmask Someone Else";
  } else {
    dom.retakeBtnLabel.textContent = "Retake Quiz";
  }
}

/* ---------- Weighted & Ratio Scoring + Flexible Tier Lookup ---------- */

function getTierForScore(scoreOrObj, cartridge) {
  const tiers = (cartridge && Array.isArray(cartridge.tiers) && cartridge.tiers) || [];
  if (tiers.length === 0) {
    return {
      min: 0,
      max: 100,
      tier: "gold",
      color: "#C8A253",
      meterLabel: "Measured",
      stampWord: "VERDICT",
      title: "Measured",
      subtitle: "",
      selfDiagnosis: [""],
      otherDiagnosis: [""],
      quote: "",
      cite: ""
    };
  }

  let lookupVal = 0;
  if (typeof scoreOrObj === "number") {
    lookupVal = scoreOrObj;
  } else if (scoreOrObj && typeof scoreOrObj === "object") {
    lookupVal =
      cartridge && cartridge.scoreMode === "ratio"
        ? Number(scoreOrObj.rawScore ?? scoreOrObj.score ?? 0)
        : Number(scoreOrObj.pct ?? scoreOrObj.score ?? 0);
  }

  return (
    tiers.find((t) => lookupVal >= t.min && lookupVal <= t.max) ||
    tiers[tiers.length - 1]
  );
}

function getColorForPct(pct, cartridge) {
  if (cartridge && cartridge.scoreMode === "ratio") {
    if (pct <= 25) return "#C8A253";
    if (pct <= 50) return "#D48C2E";
    if (pct <= 75) return "#C25232";
    return "#B81D24";
  }
  return getTierForScore(pct, cartridge).color;
}

function getRunningScore(answers, questions, cartridge) {
  const minVal = cartridge ? cartridge.scaleMin : 1;
  const maxVal = cartridge ? cartridge.scaleMax : 5;
  const span = Math.max(1, maxVal - minVal);

  let answered = 0;
  let weightedSum = 0;
  let answeredMax = 0;
  let totalMax = 0;

  questions.forEach((q, idx) => {
    const weight = getQuestionWeight(q);
    totalMax += span * weight;
    const val = answers[idx];
    if (typeof val === "number") {
      answered += 1;
      weightedSum += (val - minVal) * weight;
      answeredMax += span * weight;
    }
  });

  if (answered === 0 || answeredMax === 0) {
    return { answered: 0, pct: 0, rawScore: 0, maxScore: totalMax };
  }
  return {
    answered,
    pct: Math.round((weightedSum / answeredMax) * 100),
    rawScore: Math.round(weightedSum * 100) / 100,
    maxScore: cartridge && cartridge.maxScore ? cartridge.maxScore : totalMax
  };
}

function computePillarScores(answers, questions, pillars, cartridge) {
  const minVal = cartridge ? cartridge.scaleMin : 1;
  const maxVal = cartridge ? cartridge.scaleMax : 5;
  const span = Math.max(1, maxVal - minVal);

  const buckets = {};
  for (const pillar of pillars) {
    buckets[pillar.id] = { total: 0, maxTotal: 0 };
  }

  questions.forEach((q, idx) => {
    const val = answers[idx];
    if (typeof val === "number" && buckets[q.pillarId]) {
      const weight = getQuestionWeight(q);
      buckets[q.pillarId].total += (val - minVal) * weight;
      buckets[q.pillarId].maxTotal += span * weight;
    }
  });

  return pillars.map((pillar) => {
    const b = buckets[pillar.id];
    const pct = b.maxTotal > 0 ? Math.round((b.total / b.maxTotal) * 100) : 0;
    return {
      id: pillar.id,
      name: pillar.name,
      cite: pillar.cite,
      subtitle: pillar.subtitle,
      raw: b.total,
      max: b.maxTotal,
      pct
    };
  });
}

function getMeterStateInfo(scoreInfo, cartridge) {
  if (scoreInfo.answered === 0) {
    return { label: "Unmeasured", color: "#C8A253", danger: false };
  }
  const tier = getTierForScore(scoreInfo, cartridge);
  return {
    label: tier.meterLabel || tier.stampWord || tier.title,
    color: tier.tier === "crimson" ? "#D62830" : tier.color,
    danger: typeof tier.danger === "boolean" ? tier.danger : scoreInfo.pct > 60
  };
}

function formatEntryScore(entry) {
  if (entry.scoreMode === "ratio" && typeof entry.rawScore === "number" && entry.maxScore) {
    return `${entry.rawScore}/${entry.maxScore}`;
  }
  return `${entry.score}%`;
}

/* ---------- View Management ---------- */

function switchView(viewName) {
  state.view = viewName;
  Object.entries(dom.views).forEach(([key, el]) => {
    el.hidden = key !== viewName;
  });
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/* ---------- Sound Toggle UI ---------- */

function syncSoundButton() {
  const on = SoundEngine.isEnabled();
  dom.soundToggleBtn.setAttribute("aria-pressed", on ? "true" : "false");
  dom.soundIconOn.hidden = !on;
  dom.soundIconOff.hidden = on;
  dom.soundToggleLabel.textContent = on ? "Audio On" : "Muted";
}

/* ---------- Local History Storage ---------- */

function loadHistory() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(list.slice(0, 30)));
  } catch (_) {
    // Ignore storage quota errors
  }
}

function addHistoryEntry(entry) {
  const list = loadHistory();
  list.unshift(entry);
  saveHistory(list);
  renderHistoryPanels();
}

function deleteHistoryEntry(id) {
  const list = loadHistory().filter((item) => item.id !== id);
  saveHistory(list);
  renderHistoryPanels();
}

function clearAllHistory() {
  saveHistory([]);
  renderHistoryPanels();
}

async function openSavedResult(item) {
  const targetCartridgeId =
    item.cartridgeId || (state.manifest && state.manifest.defaultCartridge) || "plato";

  if (!state.cartridge || state.cartridge.id !== targetCartridgeId) {
    try {
      await loadCartridge(targetCartridgeId, { pushHistory: true, switchToLanding: false });
    } catch (err) {
      showCartridgeError(`Could not load saved dossier cartridge (${err.message}).`);
      return;
    }
  }
  showResult(item, { animateStamp: false });
}

function renderHistoryListInto(container, list) {
  container.textContent = "";

  const sorted = [...list].sort((a, b) => {
    if (state.historySort === "score") {
      return b.score - a.score || b.timestamp - a.timestamp;
    }
    return b.timestamp - a.timestamp;
  });

  sorted.forEach((item) => {
    const itemCartridgeId =
      item.cartridgeId || (state.manifest && state.manifest.defaultCartridge) || "plato";
    const cachedCartridge = state.cartridgeCache[itemCartridgeId] || state.cartridge;
    const manifestEntry = getManifestEntryById(itemCartridgeId);
    const tier = getTierForScore(item, cachedCartridge);

    const displayTitle = item.archetypeTitle || tier.title;
    const displayStamp = item.stampWord || tier.stampWord;
    const displayColor = item.tierColor || tier.color;
    const cartridgeLabel =
      item.cartridgeShortTitle ||
      (manifestEntry && (manifestEntry.shortTitle || manifestEntry.title)) ||
      item.cartridgeTitle ||
      "Plato’s Republic";

    const row = document.createElement("div");
    row.className = "history-item";

    const mainBtn = document.createElement("button");
    mainBtn.type = "button";
    mainBtn.className = "history-item-main";
    mainBtn.addEventListener("click", () => openSavedResult(item));

    const topLine = document.createElement("div");
    topLine.className = "history-top-line";

    const subjectSpan = document.createElement("span");
    subjectSpan.className = "history-subject";
    subjectSpan.textContent = item.mode === "self" ? "Self-Reflection (You)" : item.subject;

    const scoreSpan = document.createElement("span");
    scoreSpan.className = "history-score";
    scoreSpan.style.color = displayColor;
    scoreSpan.textContent = formatEntryScore(item);

    topLine.appendChild(subjectSpan);
    topLine.appendChild(scoreSpan);

    const metaLine = document.createElement("div");
    metaLine.className = "history-meta-line";

    const tagSpan = document.createElement("span");
    tagSpan.className = "history-cartridge-tag";
    tagSpan.textContent = cartridgeLabel;

    const archSpan = document.createElement("span");
    archSpan.textContent = `${displayTitle} · ${displayStamp}`;

    const dateSpan = document.createElement("span");
    dateSpan.textContent = formatDateShort(item.timestamp);

    metaLine.appendChild(tagSpan);
    metaLine.appendChild(archSpan);
    metaLine.appendChild(dateSpan);

    mainBtn.appendChild(topLine);
    mainBtn.appendChild(metaLine);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "history-delete-btn";
    delBtn.setAttribute(
      "aria-label",
      `Remove ${item.mode === "self" ? "Self-Reflection" : item.subject} from saved unmaskings`
    );
    delBtn.innerHTML =
      '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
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

  dom.historySortBtn.textContent =
    state.historySort === "score" ? "Sort: Highest Tyranny" : "Sort: Newest";
}

/* ---------- Quiz Engine ---------- */

function getActiveQuestions() {
  if (!state.cartridge || !state.cartridge.questions) return [];
  const qMap = state.cartridge.questions;
  const list = qMap[state.mode];
  if (Array.isArray(list) && list.length > 0) return list;
  return qMap.other || qMap.self || [];
}

function startQuiz(mode, rawName) {
  if (!state.cartridge) return;
  const modes = state.cartridge.modes || {};
  const modeCfg = modes[mode] || {};
  const questions = (state.cartridge.questions && state.cartridge.questions[mode]) || getActiveQuestions();
  if (!questions || questions.length === 0) return;

  state.mode = mode;
  state.subjectName =
    mode === "self"
      ? modeCfg.defaultSubject || "You"
      : rawName.trim() || modeCfg.defaultSubject || "Subject";
  state.currentIndex = 0;
  state.answers = Array(questions.length).fill(null);

  dom.quizModePill.textContent =
    modeCfg.quizPill || (mode === "self" ? "Self-Reflection" : "The Tyranny Meter");
  dom.quizModePill.className =
    mode === "self" ? "mode-badge mode-badge-gold" : "mode-badge mode-badge-crimson";
  dom.quizSubjectLabel.textContent =
    mode === "self"
      ? modeCfg.quizSubjectLabel || "Subject: Your Own Soul"
      : interpolateText(modeCfg.quizSubjectTemplate || "Subject: {name}", {
          name: state.subjectName
        });

  dom.gaugeFillArc.style.strokeDasharray = String(ARC_LEN);
  dom.progressPips.style.setProperty("--question-count", String(questions.length));
  updateTyrannyMeter();
  renderProgressPips();
  renderCurrentQuestion();
  switchView("quiz");
}

function renderProgressPips() {
  const questions = getActiveQuestions();
  const total = questions.length;
  dom.progressPips.textContent = "";

  const highestUnlocked = state.answers.findIndex((a) => a === null);
  const maxReachable = highestUnlocked === -1 ? total - 1 : highestUnlocked;

  for (let i = 0; i < total; i++) {
    const pip = document.createElement("button");
    pip.type = "button";
    pip.className = "pip-btn";
    if (state.answers[i] !== null) pip.classList.add("is-answered");
    if (i === state.currentIndex) pip.classList.add("is-current");
    pip.setAttribute("aria-label", `Go to question ${i + 1}`);
    pip.disabled = i > maxReachable;
    pip.addEventListener("click", () => {
      state.currentIndex = i;
      renderCurrentQuestion();
      renderProgressPips();
    });
    dom.progressPips.appendChild(pip);
  }
}

function updateTyrannyMeter() {
  const questions = getActiveQuestions();
  const scoreInfo = getRunningScore(state.answers, questions, state.cartridge);
  const info = getMeterStateInfo(scoreInfo, state.cartridge);

  const offset = ARC_LEN * (1 - scoreInfo.pct / 100);
  dom.gaugeFillArc.style.strokeDashoffset = String(offset);
  dom.gaugeFillArc.style.stroke = info.color;

  const angle = -90 + (scoreInfo.pct / 100) * 180;
  dom.gaugeNeedleGroup.setAttribute("transform", `rotate(${angle.toFixed(1)} 120 114)`);

  dom.meterPercent.textContent =
    state.cartridge && state.cartridge.scoreMode === "ratio"
      ? `${scoreInfo.rawScore}/${scoreInfo.maxScore}`
      : `${scoreInfo.pct}%`;
  dom.meterStateLabel.textContent = info.label;
  dom.meterStateLabel.style.color = info.color;
  dom.meterHud.dataset.zone = info.danger ? "danger" : "normal";
}

function renderCurrentQuestion() {
  const questions = getActiveQuestions();
  const q = questions[state.currentIndex];
  const pillars = (state.cartridge && state.cartridge.pillars) || [];
  const pillar = pillars.find((p) => p.id === q.pillarId);

  dom.questionCounter.textContent = `Question ${state.currentIndex + 1} of ${questions.length}`;
  if (pillar) {
    dom.questionPillar.textContent = pillar.subtitle
      ? `${pillar.name} (${pillar.cite})`
      : pillar.name;
    dom.questionPillar.hidden = false;
  } else {
    dom.questionPillar.hidden = true;
  }

  const weight = getQuestionWeight(q);
  if (weight !== 1) {
    dom.questionWeightPill.textContent = formatWeightBadge(weight);
    dom.questionWeightPill.hidden = false;
  } else {
    dom.questionWeightPill.hidden = true;
  }

  dom.quizQuestionText.textContent = interpolateText(q.prompt, {
    name: state.subjectName
  });

  // Collapse insight panel on question change
  dom.platoToggleBtn.setAttribute("aria-expanded", "false");
  dom.platoInsightPanel.hidden = true;
  dom.platoInsightText.textContent = interpolateText(q.insight || "", {
    name: state.subjectName
  });

  const currentVal = state.answers[state.currentIndex];
  dom.answerScale.querySelectorAll(".scale-btn").forEach((btn) => {
    const val = Number(btn.dataset.value);
    const selected = val === currentVal;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-checked", selected ? "true" : "false");
  });

  dom.quizPrevBtn.disabled = state.currentIndex === 0;
  dom.quizNextBtn.disabled = currentVal === null;
  dom.quizNextLabel.textContent =
    state.currentIndex === questions.length - 1 ? "Reveal the Mirror" : "Next Question";
}

function selectAnswer(value) {
  state.answers[state.currentIndex] = value;
  SoundEngine.playTick();

  dom.answerScale.querySelectorAll(".scale-btn").forEach((btn) => {
    const selected = Number(btn.dataset.value) === value;
    btn.classList.toggle("is-selected", selected);
    btn.setAttribute("aria-checked", selected ? "true" : "false");
  });

  dom.quizNextBtn.disabled = false;
  updateTyrannyMeter();
  renderProgressPips();
}

function advanceQuiz() {
  const questions = getActiveQuestions();
  if (state.answers[state.currentIndex] === null) return;
  if (state.currentIndex < questions.length - 1) {
    state.currentIndex += 1;
    renderCurrentQuestion();
    renderProgressPips();
  } else {
    beginRevealSequence();
  }
}

/* ---------- 1.5s Suspense Reveal ---------- */

function clearRevealTimers() {
  if (state.revealTimerId) {
    clearTimeout(state.revealTimerId);
    state.revealTimerId = null;
  }
  if (state.revealStepTimerId) {
    clearTimeout(state.revealStepTimerId);
    state.revealStepTimerId = null;
  }
}

function beginRevealSequence() {
  clearRevealTimers();
  const cartridge = state.cartridge;
  const meta = cartridge.meta || {};
  const manifestEntry = getManifestEntryById(cartridge.id);
  const questions = getActiveQuestions();
  const scoreInfo = getRunningScore(state.answers, questions, cartridge);
  const pillarScores = computePillarScores(
    state.answers,
    questions,
    cartridge.pillars || [],
    cartridge
  );
  const tier = getTierForScore(scoreInfo, cartridge);

  const resultEntry = {
    id: `tm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    cartridgeId: cartridge.id,
    cartridgeTitle: (manifestEntry && manifestEntry.title) || meta.heroTitle || CONFIG.brandName,
    cartridgeShortTitle:
      (manifestEntry && (manifestEntry.shortTitle || manifestEntry.title)) || cartridge.id,
    mode: state.mode,
    scoreMode: cartridge.scoreMode || "pct",
    subject: state.subjectName,
    score: scoreInfo.pct,
    rawScore: scoreInfo.rawScore,
    maxScore: scoreInfo.maxScore,
    tier: tier.tier,
    tierColor: tier.color,
    archetypeTitle: tier.title,
    stampWord: tier.stampWord,
    pillarScores,
    timestamp: Date.now()
  };

  addHistoryEntry(resultEntry);

  const steps =
    Array.isArray(meta.revealSteps) && meta.revealSteps.length >= 2
      ? meta.revealSteps
      : ["Stripping away the theatrical mask…", "Weighing appetite against reason…"];

  dom.revealStatusText.textContent = steps[0];
  switchView("reveal");
  SoundEngine.playSuspense();

  const reduced = prefersReducedMotion();
  const stepDelay = reduced ? 120 : 750;
  const totalDelay = reduced ? 250 : 1500;

  state.revealStepTimerId = setTimeout(() => {
    dom.revealStatusText.textContent = steps[1];
  }, stepDelay);

  state.revealTimerId = setTimeout(() => {
    showResult(resultEntry, { animateStamp: true });
  }, totalDelay);
}

/* ---------- Results & Dossier Rendering ---------- */

function animateScoreCountUp(entry) {
  const isRatio =
    entry.scoreMode === "ratio" && typeof entry.rawScore === "number" && entry.maxScore;

  if (prefersReducedMotion()) {
    dom.resultScoreValue.textContent = formatEntryScore(entry);
    return;
  }

  const targetVal = isRatio ? entry.rawScore : entry.score;
  const duration = 680;
  const start = performance.now();

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const val = Math.round(targetVal * eased);
    dom.resultScoreValue.textContent = isRatio
      ? `${val}/${entry.maxScore}`
      : `${val}%`;
    if (progress < 1) requestAnimationFrame(frame);
    else dom.resultScoreValue.textContent = formatEntryScore(entry);
  }
  requestAnimationFrame(frame);
}

function showResult(entry, { animateStamp }) {
  state.activeResult = entry;
  const cartridge = state.cartridge;
  const meta = cartridge.meta || {};
  const modes = cartridge.modes || {};
  const modeCfg = modes[entry.mode] || {};
  const tier = getTierForScore(entry, cartridge);

  dom.resultModeBadge.textContent =
    modeCfg.resultBadge ||
    (entry.mode === "self" ? "Self-Reflection Dossier" : "Unmasking Dossier");
  dom.resultModeBadge.className =
    entry.mode === "self" ? "mode-badge mode-badge-gold" : "mode-badge mode-badge-crimson";

  dom.resultSubjectName.textContent =
    entry.mode === "self"
      ? modeCfg.quizSubjectLabel || "Subject: Your Own Soul"
      : interpolateText(modeCfg.quizSubjectTemplate || "Subject: {name}", {
          name: entry.subject
        });

  dom.resultScoreCaption.textContent = meta.indexLabel || "Tyrannical Index";
  dom.resultStamp.dataset.tier = tier.tier;
  dom.stampMainWord.textContent = tier.stampWord;
  dom.stampSubCode.textContent =
    tier.stampSubCode || `${meta.stampSubPrefix || "REPUBLIC"} ${tier.min}–${tier.max}%`;

  // Trigger dramatic stamp slam + sound
  dom.resultStamp.classList.remove("is-slamming");
  if (animateStamp && !prefersReducedMotion()) {
    void dom.resultStamp.offsetWidth;
    dom.resultStamp.classList.add("is-slamming");
    setTimeout(() => SoundEngine.playStampThud(), 180);
  } else if (animateStamp) {
    SoundEngine.playStampThud();
  }

  dom.resultArchetypeTitle.textContent = tier.title;
  dom.resultArchetypeSubtitle.textContent = tier.subtitle;

  const rawParagraphs =
    entry.mode === "self" ? tier.selfDiagnosis || [] : tier.otherDiagnosis || [];
  dom.resultDiagnosisBody.textContent = "";
  rawParagraphs.forEach((template) => {
    const p = document.createElement("p");
    p.textContent = interpolateText(template, { name: entry.subject });
    dom.resultDiagnosisBody.appendChild(p);
  });

  if (tier.quote) {
    dom.resultQuoteText.textContent = tier.quote;
    dom.resultQuoteCite.textContent = tier.cite || "";
    dom.resultQuoteBlock.hidden = false;
  } else {
    dom.resultQuoteBlock.hidden = true;
  }

  renderPillarBreakdown(entry.pillarScores || [], cartridge);
  renderSeriesComparison(entry, cartridge);
  renderHistoryPanels();
  dom.shareFeedback.textContent = "";
  dom.copyResultLabel.textContent = "Copy Shareable Result";

  switchView("results");
  animateScoreCountUp(entry);
  renderShareCanvas(entry, cartridge);
}

function renderPillarBreakdown(pillarScores, cartridge) {
  dom.pillarsBreakdown.textContent = "";
  const isRatio = cartridge && cartridge.scoreMode === "ratio";

  pillarScores.forEach((p) => {
    const barColor = getColorForPct(p.pct, cartridge);
    const row = document.createElement("div");
    row.className = "pillar-row";

    const top = document.createElement("div");
    top.className = "pillar-row-top";

    const left = document.createElement("div");
    const nameEl = document.createElement("span");
    nameEl.className = "pillar-name";
    nameEl.textContent = p.name;

    const citeEl = document.createElement("span");
    citeEl.className = "pillar-cite";
    if (p.subtitle) {
      citeEl.textContent = ` (${p.cite} · ${p.subtitle})`;
    } else if (p.cite) {
      citeEl.textContent = ` (${p.cite})`;
    }

    left.appendChild(nameEl);
    if (citeEl.textContent) left.appendChild(citeEl);

    const pctEl = document.createElement("span");
    pctEl.className = "pillar-pct";
    pctEl.textContent =
      isRatio && typeof p.raw === "number" && p.max
        ? `${p.raw}/${p.max}`
        : `${p.pct}%`;

    top.appendChild(left);
    top.appendChild(pctEl);

    const track = document.createElement("div");
    track.className = "pillar-bar-track";

    const fill = document.createElement("div");
    fill.className = "pillar-bar-fill";
    fill.style.width = `${p.pct}%`;
    fill.style.backgroundColor = barColor;

    track.appendChild(fill);
    row.appendChild(top);
    row.appendChild(track);
    dom.pillarsBreakdown.appendChild(row);
  });
}

/* ---------- Compare Against Benchmarks Bar ---------- */

function selectBenchmark(benchId, benchmarks) {
  if (!benchmarks || benchmarks.length === 0) return;
  state.activeBenchmarkId = benchId;
  const bench = benchmarks.find((b) => b.id === benchId) || benchmarks[0];

  document.querySelectorAll(".ruler-pin[data-bench-id]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.benchId === bench.id);
  });
  document.querySelectorAll(".series-chip[data-bench-id]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.benchId === bench.id);
  });

  dom.seriesSpotlight.textContent = "";
  const strong = document.createElement("strong");
  strong.textContent = `${bench.name} (${bench.score}%): `;
  const span = document.createElement("span");
  span.textContent = bench.note;
  dom.seriesSpotlight.appendChild(strong);
  dom.seriesSpotlight.appendChild(span);
}

function renderSeriesComparison(entry, cartridge) {
  const benchmarks = (cartridge && Array.isArray(cartridge.benchmarks) && cartridge.benchmarks) || [];
  if (benchmarks.length === 0) {
    dom.seriesCompareSection.hidden = true;
    return;
  }
  dom.seriesCompareSection.hidden = false;

  dom.rulerMarkers.textContent = "";
  dom.seriesLegend.textContent = "";

  benchmarks.forEach((bench) => {
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "ruler-pin";
    pin.style.left = `${bench.score}%`;
    pin.dataset.benchId = bench.id;
    pin.setAttribute("aria-label", `${bench.name}: ${bench.score}%`);
    pin.addEventListener("click", () => selectBenchmark(bench.id, benchmarks));
    dom.rulerMarkers.appendChild(pin);

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "series-chip";
    chip.dataset.benchId = bench.id;
    chip.setAttribute("role", "listitem");

    const nameSpan = document.createElement("span");
    nameSpan.textContent = bench.name;

    const scoreSpan = document.createElement("span");
    scoreSpan.className = "series-chip-score";
    scoreSpan.textContent = `${bench.score}%`;

    chip.appendChild(nameSpan);
    chip.appendChild(scoreSpan);
    chip.addEventListener("click", () => selectBenchmark(bench.id, benchmarks));
    dom.seriesLegend.appendChild(chip);
  });

  const subjectPin = document.createElement("div");
  subjectPin.className = "ruler-pin-subject";
  const clampedLeft = Math.min(92, Math.max(8, entry.score));
  subjectPin.style.left = `${clampedLeft}%`;
  const rawLabel = entry.mode === "self" ? "YOU" : entry.subject;
  const shortLabel = rawLabel.length > 14 ? `${rawLabel.slice(0, 12)}…` : rawLabel;
  subjectPin.textContent = `${shortLabel} · ${entry.score}%`;
  dom.rulerMarkers.appendChild(subjectPin);

  let closest = benchmarks[0];
  let bestDiff = Infinity;
  benchmarks.forEach((b) => {
    const d = Math.abs(b.score - entry.score);
    if (d < bestDiff) {
      bestDiff = d;
      closest = b;
    }
  });
  selectBenchmark(closest.id, benchmarks);
}

/* ---------- HTML5 <canvas> 1080x1080 Shareable Mirror Card ---------- */

function wrapCanvasText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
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

async function renderShareCanvas(entry, cartridge) {
  const canvas = dom.shareCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  } catch (_) {}

  const W = 1080;
  const H = 1080;
  const meta = (cartridge && cartridge.meta) || {};
  const modes = (cartridge && cartridge.modes) || {};
  const modeCfg = modes[entry.mode] || {};
  const tier = getTierForScore(entry, cartridge);

  // 1. Obsidian chiaroscuro background
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0D0D10";
  ctx.fillRect(0, 0, W, H);

  const spotlight = ctx.createRadialGradient(540, 260, 40, 540, 480, 650);
  spotlight.addColorStop(0, "rgba(200, 162, 83, 0.14)");
  spotlight.addColorStop(0.55, "rgba(22, 22, 28, 0.55)");
  spotlight.addColorStop(1, "rgba(9, 9, 12, 0.96)");
  ctx.fillStyle = spotlight;
  ctx.fillRect(0, 0, W, H);

  // Subtle Venetian chiaroscuro slashes
  ctx.save();
  ctx.strokeStyle = "rgba(242, 236, 225, 0.025)";
  ctx.lineWidth = 2;
  for (let i = -H; i < W + H; i += 44) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 460, H);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Ornate Gold Double Frame
  ctx.strokeStyle = "#C8A253";
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, W - 88, H - 88);

  ctx.strokeStyle = "rgba(200, 162, 83, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(60, 60, W - 120, H - 120);

  // Corner ornaments
  const corners = [
    [44, 44, 1, 1],
    [W - 44, 44, -1, 1],
    [44, H - 44, 1, -1],
    [W - 44, H - 44, -1, -1]
  ];
  ctx.strokeStyle = "#DFBE74";
  ctx.lineWidth = 3;
  corners.forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 36);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 36, cy);
    ctx.stroke();
  });

  // 3. Header Crest & Title
  ctx.textAlign = "center";
  ctx.fillStyle = "#C8A253";
  ctx.font = '700 28px "Cinzel", Georgia, serif';
  ctx.fillText((meta.canvasEyebrow || "THE TYRANT’S MIRROR").toUpperCase(), 540, 126);

  ctx.fillStyle = "#9C9486";
  ctx.font = '500 20px "Inter", sans-serif';
  const subheadText = (
    meta.canvasSubhead || "PLATO’S REPUBLIC · BOOKS VIII & IX DIAGNOSTIC"
  ).toUpperCase();
  const subheadLines = wrapCanvasText(ctx, subheadText, 860).slice(0, 1);
  ctx.fillText(subheadLines[0] || "", 540, 164);

  // Gold hairline divider
  ctx.strokeStyle = "rgba(200, 162, 83, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 196);
  ctx.lineTo(940, 196);
  ctx.stroke();

  // 4. Subject Name
  const displaySubject =
    entry.mode === "self"
      ? (modeCfg.canvasSubject || "SELF-REFLECTION").toUpperCase()
      : entry.subject.toUpperCase();
  ctx.fillStyle = "#C2BBB0";
  ctx.font = '600 26px "Inter", sans-serif';
  const subjectLines = wrapCanvasText(ctx, `SUBJECT: ${displaySubject}`, 820).slice(0, 2);
  subjectLines.forEach((line, i) => {
    ctx.fillText(line, 540, 254 + i * 36);
  });

  // 5. Giant Score Display
  const scoreY = subjectLines.length > 1 ? 430 : 405;
  ctx.fillStyle = "#F2ECE1";
  ctx.font = '700 154px "Oswald", sans-serif';
  ctx.fillText(formatEntryScore(entry), 540, scoreY);

  ctx.fillStyle = "#C8A253";
  ctx.font = '600 22px "Inter", sans-serif';
  ctx.fillText((meta.indexLabel || "TYRANNICAL INDEX").toUpperCase(), 540, scoreY + 42);

  // 6. Tier Title & Subtitle (auto-fit width inside 860px)
  const archY = scoreY + 114;
  ctx.fillStyle = "#F2ECE1";
  const upperTitle = (tier.title || "").toUpperCase();
  let titleSize = 48;
  ctx.font = `700 ${titleSize}px "Cinzel", Georgia, serif`;
  while (titleSize > 28 && ctx.measureText(upperTitle).width > 860) {
    titleSize -= 2;
    ctx.font = `700 ${titleSize}px "Cinzel", Georgia, serif`;
  }
  ctx.fillText(upperTitle, 540, archY);

  ctx.fillStyle = tier.color;
  ctx.font = '600 27px "Inter", sans-serif';
  ctx.fillText(tier.subtitle || "", 540, archY + 46);

  // 7. Mini Pillar Bars (Left, top 5) + Angled Rubber Stamp (Right)
  const barStartY = 678;
  const barX = 112;
  const barW = 470;
  ctx.textAlign = "left";

  const rawPillars = entry.pillarScores || [];
  const canvasPillars =
    rawPillars.length > 5
      ? [...rawPillars].sort((a, b) => b.pct - a.pct).slice(0, 5)
      : rawPillars;

  const isRatio = entry.scoreMode === "ratio";

  canvasPillars.forEach((p, idx) => {
    const y = barStartY + idx * 54;
    ctx.fillStyle = "#C2BBB0";
    ctx.font = '600 20px "Inter", sans-serif';
    const labelStr = p.cite ? `${p.name} (${p.cite})` : p.name;
    ctx.fillText(labelStr, barX, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#F2ECE1";
    ctx.font = '700 20px "Oswald", sans-serif';
    const valStr =
      isRatio && typeof p.raw === "number" && p.max ? `${p.raw}/${p.max}` : `${p.pct}%`;
    ctx.fillText(valStr, barX + barW, y);
    ctx.textAlign = "left";

    ctx.fillStyle = "#23232D";
    ctx.fillRect(barX, y + 10, barW, 12);

    ctx.fillStyle = getColorForPct(p.pct, cartridge);
    ctx.fillRect(barX, y + 10, Math.max(8, (barW * p.pct) / 100), 12);
  });

  // Angled Distressed Rubber Stamp on right
  ctx.save();
  ctx.translate(790, 792);
  ctx.rotate((-11 * Math.PI) / 180);

  const stampColor = tier.tier === "crimson" ? "#D62830" : tier.color;
  ctx.fillStyle = "rgba(13, 13, 16, 0.72)";
  ctx.fillRect(-156, -72, 312, 144);

  ctx.strokeStyle = stampColor;
  ctx.lineWidth = 7;
  ctx.strokeRect(-156, -72, 312, 144);

  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-142, -58, 284, 116);
  ctx.setLineDash([]);

  ctx.textAlign = "center";
  ctx.fillStyle = stampColor;
  let stampFontSize = 44;
  ctx.font = `700 ${stampFontSize}px "Oswald", sans-serif`;
  while (stampFontSize > 22 && ctx.measureText(tier.stampWord).width > 268) {
    stampFontSize -= 2;
    ctx.font = `700 ${stampFontSize}px "Oswald", sans-serif`;
  }
  ctx.fillText(tier.stampWord, 0, 10);

  ctx.font = '600 18px "Oswald", sans-serif';
  const stampSubLine =
    tier.stampSubCode ||
    `${(meta.stampSubPrefix || "PLATONIC TIER").toUpperCase()} · ${tier.min}–${tier.max}%`;
  ctx.fillText(stampSubLine.toUpperCase(), 0, 44);

  // Deterministic distressed ink speckles
  ctx.fillStyle = "#0D0D10";
  for (let s = 0; s < 55; s++) {
    const sx = ((s * 73) % 300) - 150;
    const sy = ((s * 47) % 130) - 65;
    const sr = (s % 3) + 1.2;
    ctx.fillRect(sx, sy, sr, sr);
  }
  ctx.restore();

  // 8. Footer Branding with Cartridge Direct URL
  ctx.strokeStyle = "rgba(200, 162, 83, 0.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(140, 964);
  ctx.lineTo(940, 964);
  ctx.stroke();

  const footerUrl = getCartridgeDisplayUrl(entry.cartridgeId || cartridge.id);
  ctx.textAlign = "center";
  ctx.fillStyle = "#C8A253";
  let footerFontSize = 21;
  ctx.font = `600 ${footerFontSize}px "Cinzel", Georgia, serif`;
  while (footerFontSize > 13 && ctx.measureText(footerUrl).width > 820) {
    footerFontSize -= 1;
    ctx.font = `600 ${footerFontSize}px "Cinzel", Georgia, serif`;
  }
  ctx.fillText(footerUrl, 540, 1006);
}

function downloadShareCard() {
  const entry = state.activeResult;
  if (!entry) return;
  const cartridgeId = entry.cartridgeId || (state.cartridge && state.cartridge.id) || "plato";
  const slugSource = entry.mode === "self" ? "self-reflection" : entry.subject;
  const slug =
    slugSource
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "subject";
  const filename = `tyrants-mirror-${cartridgeId}-${slug}.png`;

  try {
    if (dom.shareCanvas.toBlob) {
      dom.shareCanvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        dom.shareFeedback.textContent = "Mirror Card PNG downloaded.";
      }, "image/png");
    } else {
      const link = document.createElement("a");
      link.href = dom.shareCanvas.toDataURL("image/png");
      link.download = filename;
      link.click();
      dom.shareFeedback.textContent = "Mirror Card PNG downloaded.";
    }
  } catch (_) {
    dom.shareFeedback.textContent = "Could not export PNG in this browser.";
  }
}

async function copyShareResultText() {
  const entry = state.activeResult;
  if (!entry || !state.cartridge) return;

  const cartridge = state.cartridge;
  const meta = cartridge.meta || {};
  const modes = cartridge.modes || {};
  const modeCfg = modes[entry.mode] || {};
  const tier = getTierForScore(entry, cartridge);
  const cartridgeId = entry.cartridgeId || cartridge.id;
  const directUrl = getCartridgeShareUrl(cartridgeId);

  let shareText;
  if (tier.shareBlurb) {
    const scoreToken =
      entry.scoreMode === "ratio" && typeof entry.rawScore === "number"
        ? entry.rawScore
        : entry.score;
    const blurb = interpolateText(tier.shareBlurb, {
      score: scoreToken,
      pct: entry.score,
      name: entry.subject
    }).trim();
    shareText = `${blurb} ${directUrl}`;
  } else {
    const defaultSubjectTpl =
      entry.mode === "self"
        ? "My Platonic Soul Diagnostic: {score}%"
        : `${meta.heroTitle || CONFIG.brandName} — {name}: {score}%`;

    const subjectLine = interpolateText(modeCfg.shareSubjectLine || defaultSubjectTpl, {
      name: entry.subject,
      score: entry.score
    });

    const basisLine = meta.shareBasisLine || "Based on Plato’s Republic, Books VIII & IX";
    const ctaPrompt = meta.shareCtaPrompt || "Take this diagnostic:";

    shareText = [
      subjectLine,
      `Verdict Tier: ${tier.title} (${tier.subtitle})`,
      `Verdict Stamp: [${tier.stampWord}]`,
      basisLine,
      `${ctaPrompt} ${directUrl}`
    ].join("\n");
  }

  try {
    await copyTextToClipboard(shareText);
    dom.copyResultLabel.textContent = "Copied ✓";
    dom.shareFeedback.textContent = "Shareable summary & cartridge link copied to your clipboard.";
  } catch (_) {
    dom.shareFeedback.textContent = "Clipboard access was blocked by the browser.";
  }
}

async function copyActiveCartridgeLink() {
  const cartridgeId = (state.cartridge && state.cartridge.id) || "plato";
  const url = getCartridgeShareUrl(cartridgeId);
  try {
    await copyTextToClipboard(url);
    dom.copyCartridgeLinkLabel.textContent = "Link Copied ✓";
    dom.copyCartridgeLinkBtn.classList.add("is-copied");
    if (state.linkCopyResetTimerId) clearTimeout(state.linkCopyResetTimerId);
    state.linkCopyResetTimerId = setTimeout(() => {
      dom.copyCartridgeLinkLabel.textContent = "Copy Quiz Link";
      dom.copyCartridgeLinkBtn.classList.remove("is-copied");
    }, 2200);
  } catch (_) {
    dom.copyCartridgeLinkLabel.textContent = "Copy Failed";
  }
}

/* ---------- Event Wiring ---------- */

function bindEvents() {
  dom.brandHomeBtn.addEventListener("click", () => {
    clearRevealTimers();
    renderHistoryPanels();
    switchView("landing");
  });

  dom.copyCartridgeLinkBtn.addEventListener("click", copyActiveCartridgeLink);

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
    if (SoundEngine.isEnabled()) SoundEngine.playTick();
  });

  // Landing: Mode 1 Self-Reflection
  dom.startSelfBtn.addEventListener("click", () => {
    SoundEngine.playTick();
    startQuiz("self", "You");
  });

  dom.subjectInput.addEventListener("input", () => {
    if (dom.subjectInput.value.trim()) {
      dom.subjectInput.classList.remove("is-invalid");
      dom.subjectError.hidden = true;
    }
  });

  // Landing: Mode 2 Submit
  dom.otherModeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const cleaned = dom.subjectInput.value.trim();
    const otherCfg = (state.cartridge && state.cartridge.modes && state.cartridge.modes.other) || {};
    if (!cleaned && !otherCfg.subjectOptional) {
      dom.subjectInput.classList.add("is-invalid");
      dom.subjectError.textContent =
        otherCfg.emptyError || "Enter a name or role to hold up to the mirror.";
      dom.subjectError.hidden = false;
      dom.subjectInput.focus();
      return;
    }
    SoundEngine.playTick();
    startQuiz("other", cleaned || otherCfg.defaultSubject || "Subject");
  });

  // Quiz: Insight toggle
  dom.platoToggleBtn.addEventListener("click", () => {
    const expanded = dom.platoToggleBtn.getAttribute("aria-expanded") === "true";
    dom.platoToggleBtn.setAttribute("aria-expanded", expanded ? "false" : "true");
    dom.platoInsightPanel.hidden = expanded;
  });

  // Quiz: Prev / Next
  dom.quizPrevBtn.addEventListener("click", () => {
    if (state.currentIndex > 0) {
      state.currentIndex -= 1;
      renderCurrentQuestion();
      renderProgressPips();
    }
  });

  dom.quizNextBtn.addEventListener("click", advanceQuiz);

  // Quiz keyboard shortcuts (dynamic scale values and Enter)
  document.addEventListener("keydown", (e) => {
    if (state.view !== "quiz") return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

    const scale = (state.cartridge && state.cartridge.scale) || [];
    const matchedScale = scale.find((item) => String(item.value) === e.key);
    if (matchedScale) {
      selectAnswer(Number(matchedScale.value));
    } else if (e.key === "Enter" && !dom.quizNextBtn.disabled && e.target === document.body) {
      e.preventDefault();
      advanceQuiz();
    }
  });

  // Results: Share & History & Retake
  dom.downloadPngBtn.addEventListener("click", downloadShareCard);
  dom.copyResultBtn.addEventListener("click", copyShareResultText);

  dom.historySortBtn.addEventListener("click", () => {
    state.historySort = state.historySort === "newest" ? "score" : "newest";
    renderHistoryPanels();
  });

  dom.clearHistoryBtns.forEach((btn) => {
    btn.addEventListener("click", clearAllHistory);
  });

  dom.retakeBtn.addEventListener("click", () => {
    renderHistoryPanels();
    switchView("landing");
  });

  // Browser back/forward cartridge sync
  window.addEventListener("popstate", () => {
    const id = getRequestedCartridgeId();
    loadCartridge(id, { pushHistory: false, switchToLanding: true }).catch(() => {});
  });
}

/* ---------- Boot ---------- */

document.addEventListener("DOMContentLoaded", async () => {
  cacheDom();
  SoundEngine.init();
  syncSoundButton();
  applyConfiguredLinks(null);
  bindEvents();

  const requestedId = getRequestedCartridgeId();
  try {
    await loadManifest();
    await loadCartridge(requestedId, { pushHistory: false, switchToLanding: true });
  } catch (err) {
    renderHistoryPanels();
    const isFileProto = window.location.protocol === "file:";
    const hint = isFileProto
      ? "Browser security blocks JSON cartridge loading over file://. Serve this folder via a local static server (e.g. python -m http.server) or deploy to GitHub Pages / Hostinger."
      : `Failed to load quiz cartridge data (${err.message}).`;
    showCartridgeError(hint);
  }
});
