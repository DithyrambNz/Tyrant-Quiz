/* ==========================================================================
   Crag Karma & Rope-Tax Calculator — Settlement Engine & Receipt Generator
   100% Client-Side Static App (Zero Build Step / Zero Dependencies)
   ========================================================================== */

const ROSTER_STORAGE_KEY = "stg_crag_karma_roster_v1";
const CRAG_STORAGE_KEY = "stg_crag_karma_crag_v1";
const SOUND_PREF_KEY = "stg_crag_karma_sound_v1";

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

  function playTone(freqStart, freqEnd, duration, type = "square", peakGain = 0.038) {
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
    playToggle(isPositive) {
      playTone(isPositive ? 580 : 240, isPositive ? 760 : 165, 0.055, "square", 0.035);
    },
    playRegisterAdd() {
      playTone(440, 880, 0.09, "triangle", 0.05);
    }
  };
})();

/* ---------- Pure Crag Karma & Settlement Math ---------- */

function computeClimberKarma(climber, data) {
  const r = (data && data.rules) || {};
  const items = [];
  let rawScore = 0;

  if (climber.rope) {
    const pts = (r.rope && r.rope.pts) ?? 3;
    rawScore += pts;
    items.push({ code: "ROPE", pts });
  }
  if (climber.draws) {
    const pts = (r.draws && r.draws.pts) ?? 2;
    rawScore += pts;
    items.push({ code: "DRAWS", pts });
  }
  if (climber.ropeGun) {
    const pts = (r.ropeGun && r.ropeGun.pts) ?? 3;
    rawScore += pts;
    items.push({ code: "5.11+", pts });
  }
  if (climber.belay3) {
    const pts = (r.belay3 && r.belay3.pts) ?? 2;
    rawScore += pts;
    items.push({ code: "BELAY3+", pts });
  }
  if (climber.late) {
    const pts = (r.late && r.late.pts) ?? -1;
    rawScore += pts;
    items.push({ code: "LATE", pts });
  }

  const dogs = Math.max(0, Math.min(4, Number(climber.dogs) || 0));
  if (dogs > 0) {
    const unit = (r.dog && r.dog.ptsPerUnit) ?? -1;
    const pts = dogs * unit;
    rawScore += pts;
    items.push({ code: `${dogs}xDOG`, pts });
  }

  if (climber.sardinePeace) {
    const pts = (r.sardinePeace && r.sardinePeace.pts) ?? -2;
    rawScore += pts;
    items.push({ code: "SARDINE", pts });
  }

  const summaryText =
    items.length > 0
      ? items.map((it) => `${it.code} ${it.pts > 0 ? "+" : ""}${it.pts}`).join(", ")
      : "ZERO GEAR / CLEAN SLATE";

  return { rawScore, items, summaryText };
}

function getTransferReward(amount) {
  if (amount >= 6) return "Full taco platter + carries the 70m rope next week";
  if (amount >= 4) return "Post-climb St. George tacos + first belay";
  if (amount >= 2) return "Post-climb coffee or cold drink";
  return "First warm-up belay next session";
}

function formatSigned(num) {
  const rounded = Math.round(num * 10) / 10;
  const clean = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded > 0 ? `+${clean}` : clean;
}

function computeSettlement(roster, data) {
  const list = Array.isArray(roster) ? roster : [];
  if (list.length === 0) {
    return {
      entries: [],
      avgScore: 0,
      mvp: null,
      ropeCarrier: null,
      belayPair: null,
      transfers: [],
      isBalanced: true
    };
  }

  const entries = list.map((c) => {
    const karma = computeClimberKarma(c, data);
    return {
      ...c,
      rawScore: karma.rawScore,
      items: karma.items,
      summaryText: karma.summaryText,
      netBalance: 0
    };
  });

  const totalRaw = entries.reduce((sum, e) => sum + e.rawScore, 0);
  const avgScore = Math.round((totalRaw / entries.length) * 100) / 100;

  entries.forEach((e) => {
    e.netBalance = Math.round((e.rawScore - avgScore) * 100) / 100;
  });

  const byHighest = [...entries].sort((a, b) => b.rawScore - a.rawScore);
  const byLowestForRope = [...entries].sort((a, b) => {
    if (a.rawScore !== b.rawScore) return a.rawScore - b.rawScore;
    // Tie-breaker: whoever did NOT bring a rope carries it out
    if (Boolean(a.rope) !== Boolean(b.rope)) return a.rope ? 1 : -1;
    return 0;
  });

  const mvp = byHighest[0];
  const ropeCarrier = byLowestForRope[0];

  // Greedy minimum transfers between debtors (netBalance < 0) and creditors (netBalance > 0)
  const debtors = entries
    .filter((e) => e.netBalance < -0.05)
    .map((e) => ({ name: e.name, amt: -e.netBalance }))
    .sort((a, b) => b.amt - a.amt);

  const creditors = entries
    .filter((e) => e.netBalance > 0.05)
    .map((e) => ({ name: e.name, amt: e.netBalance }))
    .sort((a, b) => b.amt - a.amt);

  const transfers = [];
  let di = 0;
  let ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const d = debtors[di];
    const c = creditors[ci];
    const pay = Math.round(Math.min(d.amt, c.amt) * 100) / 100;

    if (pay >= 0.1) {
      transfers.push({
        from: d.name,
        to: c.name,
        points: Math.round(pay * 10) / 10,
        reward: getTransferReward(pay)
      });
    }

    d.amt = Math.round((d.amt - pay) * 100) / 100;
    c.amt = Math.round((c.amt - pay) * 100) / 100;
    if (d.amt <= 0.05) di += 1;
    if (c.amt <= 0.05) ci += 1;
  }

  const isBalanced = transfers.length === 0;
  const belayPair =
    !isBalanced && entries.length >= 2 && ropeCarrier.name !== mvp.name
      ? { from: ropeCarrier.name, to: mvp.name }
      : null;

  return {
    entries,
    avgScore,
    mvp,
    ropeCarrier,
    belayPair,
    transfers,
    isBalanced
  };
}

function makeReceiptSerial(entries, cragName) {
  const seed = `${cragName}|${entries.map((e) => `${e.name}:${e.rawScore}`).join(",")}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `RCPT-${1000 + Math.abs(hash)}`;
}

function buildReceiptModel(roster, cragName, data) {
  const cleanCrag = String(cragName || "").trim() || "Chuckawalla Wall";
  const settlement = computeSettlement(roster, data);
  const serial = makeReceiptSerial(settlement.entries, cleanCrag);

  let dateStr = "TODAY";
  try {
    dateStr = new Date().toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  } catch (_) {}

  const stamp = settlement.isBalanced
    ? { word: "BALANCED LEDGER", code: "ZERO ROPE DEBT", isBalanced: true }
    : { word: "ROPE TAX ASSESSED", code: "SETTLE AT TACOS", isBalanced: false };

  return {
    serial,
    cragName: cleanCrag,
    dateStr,
    settlement,
    stamp
  };
}

/* ---------- Browser App Controller ---------- */

if (typeof document !== "undefined") {
  const data = window.CRAG_KARMA_DATA;
  const state = {
    roster: [],
    cragName: "Chuckawalla Wall",
    clearConfirmArmed: false
  };

  const dom = {};

  function cacheDom() {
    dom.brandHomeBtn = document.getElementById("brand-home-btn");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.soundIconOn = document.getElementById("sound-icon-on");
    dom.soundIconOff = document.getElementById("sound-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");

    dom.cragNameInput = document.getElementById("crag-name-input");
    dom.cragPresets = document.getElementById("crag-presets");

    dom.addClimberForm = document.getElementById("add-climber-form");
    dom.climberNameInput = document.getElementById("climber-name-input");
    dom.quickNamesChips = document.getElementById("quick-names-chips");
    dom.loadDemoBtn = document.getElementById("load-demo-btn");
    dom.clearCrewBtn = document.getElementById("clear-crew-btn");
    dom.rosterError = document.getElementById("roster-error");
    dom.rosterEmpty = document.getElementById("roster-empty");
    dom.rosterList = document.getElementById("roster-list");

    dom.calloutRopeCarry = document.getElementById("callout-rope-carry");
    dom.calloutMvp = document.getElementById("callout-mvp");
    dom.calloutTransfers = document.getElementById("callout-transfers");

    dom.receiptStatusPill = document.getElementById("receipt-status-pill");
    dom.receiptCragLabel = document.getElementById("receipt-crag-label");
    dom.receiptSerial = document.getElementById("receipt-serial");
    dom.receiptDateLabel = document.getElementById("receipt-date-label");
    dom.receiptCrewCount = document.getElementById("receipt-crew-count");
    dom.receiptLedgerBody = document.getElementById("receipt-ledger-body");
    dom.receiptSettlementList = document.getElementById("receipt-settlement-list");
    dom.receiptStamp = document.getElementById("receipt-stamp");
    dom.receiptStampWord = document.getElementById("receipt-stamp-word");
    dom.receiptStampCode = document.getElementById("receipt-stamp-code");

    dom.downloadPngBtn = document.getElementById("download-png-btn");
    dom.printBtn = document.getElementById("print-btn");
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

  /* ---------- Storage ---------- */

  function saveState() {
    try {
      localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(state.roster));
      localStorage.setItem(CRAG_STORAGE_KEY, state.cragName);
    } catch (_) {}
  }

  function loadInitialState() {
    try {
      const savedCrag = localStorage.getItem(CRAG_STORAGE_KEY);
      if (savedCrag) state.cragName = savedCrag;
    } catch (_) {}

    try {
      const raw = localStorage.getItem(ROSTER_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.roster = parsed;
          return;
        }
      }
    } catch (_) {}

    state.roster = data.sampleCrew.map((c) => ({ ...c }));
    saveState();
  }

  /* ---------- Roster Builders ---------- */

  function createBlankClimber(name) {
    return {
      id: `cl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      rope: false,
      draws: false,
      ropeGun: false,
      belay3: false,
      late: false,
      dogs: 0,
      sardinePeace: false
    };
  }

  function addClimber(rawName) {
    const clean = String(rawName || "").trim();
    if (!clean) {
      dom.climberNameInput.classList.add("is-invalid");
      dom.rosterError.textContent = "Enter a climber name (or tap a preset chip below).";
      dom.rosterError.hidden = false;
      dom.climberNameInput.focus();
      return;
    }

    const dup = state.roster.some((c) => c.name.toLowerCase() === clean.toLowerCase());
    if (dup) {
      dom.climberNameInput.classList.add("is-invalid");
      dom.rosterError.textContent = `"${clean}" is already in today's crew.`;
      dom.rosterError.hidden = false;
      return;
    }

    dom.climberNameInput.classList.remove("is-invalid");
    dom.rosterError.hidden = true;
    state.roster.push(createBlankClimber(clean));
    dom.climberNameInput.value = "";
    SoundEngine.playRegisterAdd();
    saveState();
    renderAll();
  }

  function buildPresetChips() {
    dom.cragPresets.textContent = "";
    const cLbl = document.createElement("span");
    cLbl.className = "preset-label";
    cLbl.textContent = "Crags:";
    dom.cragPresets.appendChild(cLbl);

    data.cragPresets.forEach((crag) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = crag;
      btn.addEventListener("click", () => {
        state.cragName = crag;
        dom.cragNameInput.value = crag;
        SoundEngine.playToggle(true);
        saveState();
        renderReceiptAndSummary();
      });
      dom.cragPresets.appendChild(btn);
    });

    dom.quickNamesChips.textContent = "";
    const nLbl = document.createElement("span");
    nLbl.className = "preset-label";
    nLbl.textContent = "Quick add:";
    dom.quickNamesChips.appendChild(nLbl);

    data.quickNames.forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = `+ ${name}`;
      btn.addEventListener("click", () => addClimber(name));
      dom.quickNamesChips.appendChild(btn);
    });
  }

  function renderRosterList() {
    const hasCrew = state.roster.length > 0;
    dom.rosterEmpty.hidden = hasCrew;
    dom.rosterList.hidden = !hasCrew;
    dom.rosterList.textContent = "";

    const toggleSpecs = [
      { key: "rope", label: "Brought Rope (+3)", positive: true },
      { key: "draws", label: "Brought Draws (+2)", positive: true },
      { key: "ropeGun", label: "Led 5.11+ (+3)", positive: true },
      { key: "belay3", label: "Belayed 3+ (+2)", positive: true },
      { key: "late", label: "Arrived Late (-1)", positive: false },
      { key: "sardinePeace", label: "Doc Sardine-Peace Penalty (-2)", positive: false }
    ];

    state.roster.forEach((climber) => {
      const karma = computeClimberKarma(climber, data);
      const card = document.createElement("div");
      card.className = "climber-card";

      const top = document.createElement("div");
      top.className = "climber-card-top";

      const ident = document.createElement("div");
      ident.className = "climber-identity";

      const nameEl = document.createElement("h3");
      nameEl.className = "climber-name";
      nameEl.textContent = climber.name;

      const scorePill = document.createElement("span");
      scorePill.className = "climber-score-pill";
      const scoreColor =
        karma.rawScore > 0 ? "#6CC47E" : karma.rawScore < 0 ? "#F04444" : "#5CC8FF";
      scorePill.style.color = scoreColor;
      scorePill.textContent = `${karma.rawScore > 0 ? "+" : ""}${karma.rawScore} PTS`;

      ident.appendChild(nameEl);
      ident.appendChild(scorePill);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "climber-remove-btn";
      delBtn.setAttribute("aria-label", `Remove ${climber.name}`);
      delBtn.innerHTML =
        '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      delBtn.addEventListener("click", () => {
        state.roster = state.roster.filter((c) => c.id !== climber.id);
        SoundEngine.playToggle(false);
        saveState();
        renderAll();
      });

      top.appendChild(ident);
      top.appendChild(delBtn);

      const grid = document.createElement("div");
      grid.className = "karma-toggles-grid";

      toggleSpecs.forEach((spec) => {
        const isOn = Boolean(climber[spec.key]);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "karma-toggle " +
          (spec.positive ? "is-positive" : "is-negative") +
          (isOn ? " is-on" : "");
        btn.setAttribute("aria-pressed", isOn ? "true" : "false");
        btn.textContent = spec.label;
        btn.addEventListener("click", () => {
          climber[spec.key] = !climber[spec.key];
          SoundEngine.playToggle(spec.positive ? climber[spec.key] : !climber[spec.key]);
          saveState();
          renderAll();
        });
        grid.appendChild(btn);
      });

      // Crag Dog (-1 per dog) stepper
      const dogCount = Math.max(0, Math.min(4, Number(climber.dogs) || 0));
      const dogBox = document.createElement("div");
      dogBox.className = "dog-stepper" + (dogCount > 0 ? " has-dogs" : "");

      const dogLbl = document.createElement("span");
      dogLbl.textContent = "Crag Dogs (-1 ea):";

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "dog-step-btn";
      minusBtn.setAttribute("aria-label", `Decrease crag dogs for ${climber.name}`);
      minusBtn.textContent = "−";
      minusBtn.addEventListener("click", () => {
        if (dogCount > 0) {
          climber.dogs = dogCount - 1;
          SoundEngine.playToggle(true);
          saveState();
          renderAll();
        }
      });

      const valSpan = document.createElement("span");
      valSpan.className = "dog-count-val";
      valSpan.textContent = String(dogCount);

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "dog-step-btn";
      plusBtn.setAttribute("aria-label", `Increase crag dogs for ${climber.name}`);
      plusBtn.textContent = "+";
      plusBtn.addEventListener("click", () => {
        if (dogCount < 4) {
          climber.dogs = dogCount + 1;
          SoundEngine.playToggle(false);
          saveState();
          renderAll();
        }
      });

      dogBox.appendChild(dogLbl);
      dogBox.appendChild(minusBtn);
      dogBox.appendChild(valSpan);
      dogBox.appendChild(plusBtn);
      grid.appendChild(dogBox);

      card.appendChild(top);
      card.appendChild(grid);
      dom.rosterList.appendChild(card);
    });
  }

  /* ---------- Receipt & Settlement Render ---------- */

  function renderReceiptAndSummary() {
    const model = buildReceiptModel(state.roster, state.cragName, data);
    const s = model.settlement;

    // Live Callouts
    if (s.entries.length === 0) {
      dom.calloutRopeCarry.textContent = "Add crew above";
      dom.calloutMvp.textContent = "—";
      dom.calloutTransfers.textContent = "0 due";
    } else {
      dom.calloutRopeCarry.textContent = s.isBalanced
        ? "Split fairly (Tied)"
        : `${s.ropeCarrier.name} (${formatSigned(s.ropeCarrier.rawScore)} pts)`;
      dom.calloutMvp.textContent = `${s.mvp.name} (${formatSigned(s.mvp.rawScore)} pts)`;
      dom.calloutTransfers.textContent =
        s.transfers.length === 0
          ? "Balanced (0 due)"
          : `${s.transfers.length} transfer${s.transfers.length === 1 ? "" : "s"} due`;
    }

    // Receipt Header
    dom.receiptStatusPill.textContent = model.stamp.word;
    dom.receiptStatusPill.style.color = model.stamp.isBalanced ? "#6CC47E" : "#FBBF24";
    dom.receiptStatusPill.style.borderColor = model.stamp.isBalanced ? "#6CC47E" : "#F59E0B";

    dom.receiptCragLabel.textContent = `CRAG: ${model.cragName.toUpperCase()}`;
    dom.receiptSerial.textContent = `#${model.serial}`;
    dom.receiptDateLabel.textContent = `DATE: ${model.dateStr.toUpperCase()}`;
    dom.receiptCrewCount.textContent = `CREW: ${s.entries.length} CLIMBER${s.entries.length === 1 ? "" : "S"}`;

    // Itemized Karma Ledger
    dom.receiptLedgerBody.textContent = "";
    if (s.entries.length === 0) {
      const empty = document.createElement("p");
      empty.className = "settle-line";
      empty.textContent = "Add climbers above to itemize today's gear & karma ledger.";
      dom.receiptLedgerBody.appendChild(empty);
    } else {
      s.entries.forEach((e) => {
        const row = document.createElement("div");
        row.className = "ledger-row";

        const left = document.createElement("div");
        left.className = "ledger-left";
        const nameEl = document.createElement("span");
        nameEl.className = "ledger-name";
        nameEl.textContent = e.name.toUpperCase();
        const itemsEl = document.createElement("span");
        itemsEl.className = "ledger-items";
        itemsEl.textContent = e.summaryText;
        left.appendChild(nameEl);
        left.appendChild(itemsEl);

        const right = document.createElement("div");
        right.className = "ledger-right";
        const ptsEl = document.createElement("span");
        ptsEl.className = "ledger-pts";
        ptsEl.textContent = `${formatSigned(e.rawScore)} pts`;

        const balEl = document.createElement("span");
        balEl.className =
          "ledger-bal " + (e.netBalance >= 0 ? "is-pos" : "is-neg");
        balEl.textContent =
          Math.abs(e.netBalance) < 0.05
            ? "EVEN 0.0"
            : e.netBalance > 0
            ? `OWED ${formatSigned(e.netBalance)}`
            : `OWES ${formatSigned(e.netBalance)}`;

        right.appendChild(ptsEl);
        right.appendChild(balEl);
        row.appendChild(left);
        row.appendChild(right);
        dom.receiptLedgerBody.appendChild(row);
      });
    }

    // Final Settlement Orders
    dom.receiptSettlementList.textContent = "";
    if (s.entries.length === 0) {
      const p = document.createElement("p");
      p.className = "settle-line";
      p.textContent = "Awaiting crew roster.";
      dom.receiptSettlementList.appendChild(p);
    } else if (s.isBalanced) {
      const p = document.createElement("p");
      p.className = "settle-line";
      p.innerHTML = `<span class="settle-tag">ALL SQUARE</span> Everyone pulled equal weight (${formatSigned(s.avgScore)} avg). Split tacos &amp; celebrate!`;
      dom.receiptSettlementList.appendChild(p);
    } else {
      const walkLine = document.createElement("p");
      walkLine.className = "settle-line";
      walkLine.innerHTML = `<span class="settle-tag">WALK-OUT</span> <strong>${escapeHtml(s.ropeCarrier.name)}</strong> carries the 70m rope down the trail.`;
      dom.receiptSettlementList.appendChild(walkLine);

      if (s.belayPair) {
        const belayLine = document.createElement("p");
        belayLine.className = "settle-line";
        belayLine.innerHTML = `<span class="settle-tag">BELAY</span> <strong>${escapeHtml(s.belayPair.from)}</strong> owes <strong>${escapeHtml(s.belayPair.to)}</strong> the first attentive soft-catch belay.`;
        dom.receiptSettlementList.appendChild(belayLine);
      }

      s.transfers.forEach((t) => {
        const line = document.createElement("p");
        line.className = "settle-line";
        line.innerHTML = `<span class="settle-tag">PAYS</span> <strong>${escapeHtml(t.from)} &rarr; ${escapeHtml(t.to)}</strong>: ${escapeHtml(t.reward)} (${t.points.toFixed(1)} pts)`;
        dom.receiptSettlementList.appendChild(line);
      });
    }

    // Stamp
    dom.receiptStamp.classList.toggle("is-balanced", model.stamp.isBalanced);
    dom.receiptStampWord.textContent = model.stamp.word;
    dom.receiptStampCode.textContent = model.stamp.code;

    dom.actionFeedback.textContent = "";
    dom.copyWhatsappLabel.textContent = "Copy WhatsApp Receipt";

    renderReceiptCanvas(model);
    updateNativeShareVisibility();
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderAll() {
    renderRosterList();
    renderReceiptAndSummary();
  }

  /* ---------- Native 1080x1400 Thermal Receipt PNG Generator ---------- */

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

  async function renderReceiptCanvas(model) {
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
    const H = 1400;
    const s = model.settlement;

    // 1. Foil Frame + Dark Basalt Background Mat
    ctx.clearRect(0, 0, W, H);
    const foil = ctx.createLinearGradient(0, 0, W, H);
    foil.addColorStop(0, "#F59E0B");
    foil.addColorStop(0.45, "#7C2D12");
    foil.addColorStop(1, "#F59E0B");
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#16131C";
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 22);
    ctx.fill();

    // 2. Thermal Receipt Paper with Serrated Zigzag Top & Bottom Teeth
    const rx = 104;
    const rw = W - 208; // 872px wide receipt
    const ryTop = 64;
    const ryBot = H - 64;
    const toothW = 24;
    const toothH = 14;

    ctx.fillStyle = "#F7F2E6";
    ctx.beginPath();
    ctx.moveTo(rx, ryTop + toothH);
    for (let x = rx; x < rx + rw; x += toothW) {
      const nextX = Math.min(rx + rw, x + toothW);
      const midX = (x + nextX) / 2;
      ctx.lineTo(midX, ryTop);
      ctx.lineTo(nextX, ryTop + toothH);
    }
    ctx.lineTo(rx + rw, ryBot - toothH);
    for (let x = rx + rw; x > rx; x -= toothW) {
      const prevX = Math.max(rx, x - toothW);
      const midX = (x + prevX) / 2;
      ctx.lineTo(midX, ryBot);
      ctx.lineTo(prevX, ryBot - toothH);
    }
    ctx.closePath();
    ctx.fill();

    // 3. Receipt Header
    const padL = rx + 54;
    const padR = rx + rw - 54;
    const innerW = padR - padL;

    ctx.textAlign = "center";
    ctx.fillStyle = "#141218";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", W / 2, 132);

    ctx.font = '700 44px "Oswald", sans-serif';
    ctx.fillText("OFFICIAL ST. GEORGE CRAG RECEIPT", W / 2, 188);

    ctx.textAlign = "left";
    ctx.fillStyle = "#4A443D";
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText(`CRAG: ${model.cragName.toUpperCase()}`, padL, 232);
    ctx.fillText(`DATE: ${model.dateStr.toUpperCase()}`, padL, 262);

    ctx.textAlign = "right";
    ctx.fillText(`#${model.serial}`, padR, 232);
    ctx.fillText(`CREW: ${s.entries.length}`, padR, 262);

    // Dashed Divider
    ctx.save();
    ctx.strokeStyle = "#8C8274";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(padL, 290);
    ctx.lineTo(padR, 290);
    ctx.stroke();
    ctx.restore();

    // 4. Itemized Karma Ledger
    let y = 332;
    ctx.textAlign = "left";
    ctx.fillStyle = "#141218";
    ctx.font = '700 21px "IBM Plex Mono", monospace';
    ctx.fillText("ITEMIZED KARMA LEDGER", padL, y);
    ctx.textAlign = "right";
    ctx.fillText("NET / BAL", padR, y);

    y += 14;
    ctx.strokeStyle = "#C8BFB0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padR, y);
    ctx.stroke();

    y += 38;
    const maxLedgerBottom = 812;
    const rowStep = s.entries.length > 5 ? 64 : 78;

    if (s.entries.length === 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#4A443D";
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.fillText("No climbers in roster.", padL, y);
      y += 50;
    } else {
      s.entries.slice(0, 7).forEach((e) => {
        if (y > maxLedgerBottom) return;
        ctx.textAlign = "left";
        ctx.fillStyle = "#141218";
        ctx.font = '700 25px "IBM Plex Mono", monospace';
        ctx.fillText(e.name.toUpperCase(), padL, y);

        ctx.fillStyle = "#4A443D";
        ctx.font = '500 18px "IBM Plex Mono", monospace';
        const itemLines = wrapCanvasText(ctx, e.summaryText, innerW - 190);
        ctx.fillText(itemLines[0] || "", padL, y + 26);

        ctx.textAlign = "right";
        ctx.fillStyle = "#141218";
        ctx.font = '700 25px "IBM Plex Mono", monospace';
        ctx.fillText(`${formatSigned(e.rawScore)} pts`, padR, y);

        const balLabel =
          Math.abs(e.netBalance) < 0.05
            ? "EVEN 0.0"
            : e.netBalance > 0
            ? `OWED ${formatSigned(e.netBalance)}`
            : `OWES ${formatSigned(e.netBalance)}`;
        ctx.fillStyle =
          Math.abs(e.netBalance) < 0.05
            ? "#4A443D"
            : e.netBalance > 0
            ? "#047857"
            : "#B91C1C";
        ctx.font = '700 18px "IBM Plex Mono", monospace';
        ctx.fillText(balLabel, padR, y + 26);

        y += rowStep;
      });
    }

    // 5. Settlement Section
    const settleTop = Math.max(y + 10, 822);
    ctx.save();
    ctx.strokeStyle = "#8C8274";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(padL, settleTop);
    ctx.lineTo(padR, settleTop);
    ctx.stroke();
    ctx.restore();

    let sy = settleTop + 40;
    ctx.textAlign = "left";
    ctx.fillStyle = "#141218";
    ctx.font = '700 21px "IBM Plex Mono", monospace';
    ctx.fillText("FINAL SETTLEMENT & DUTIES", padL, sy);
    ctx.textAlign = "right";
    ctx.fillText("PAID IN FULL", padR, sy);

    sy += 14;
    ctx.strokeStyle = "#C8BFB0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padL, sy);
    ctx.lineTo(padR, sy);
    ctx.stroke();

    sy += 34;
    const settleMessages = [];
    if (s.entries.length === 0) {
      settleMessages.push("Awaiting crew roster.");
    } else if (s.isBalanced) {
      settleMessages.push(
        `ALL SQUARE: Everyone pulled equal weight (${formatSigned(s.avgScore)} avg). Split tacos!`
      );
    } else {
      settleMessages.push(
        `WALK-OUT: ${s.ropeCarrier.name} carries the 70m rope down the trail.`
      );
      if (s.belayPair) {
        settleMessages.push(
          `BELAY: ${s.belayPair.from} owes ${s.belayPair.to} first soft-catch belay.`
        );
      }
      s.transfers.forEach((t) => {
        settleMessages.push(
          `PAYS: ${t.from} -> ${t.to}: ${t.reward} (${t.points.toFixed(1)} pts)`
        );
      });
    }

    let sFont = settleMessages.length > 4 ? 19 : 21;
    ctx.textAlign = "left";
    ctx.fillStyle = "#141218";
    ctx.font = `600 ${sFont}px "IBM Plex Mono", monospace`;

    settleMessages.forEach((msg) => {
      const lines = wrapCanvasText(ctx, msg, innerW);
      lines.forEach((line) => {
        if (sy < 1135) {
          ctx.fillText(line, padL, sy);
          sy += sFont + 7;
        }
      });
      sy += 4;
    });

    // 6. Stamp + Barcode + Footer
    ctx.save();
    ctx.translate(W / 2, 1184);
    ctx.rotate((-3.5 * Math.PI) / 180);
    const stampCol = model.stamp.isBalanced ? "#047857" : "#B91C1C";
    ctx.strokeStyle = stampCol;
    ctx.lineWidth = 5;
    ctx.strokeRect(-168, -46, 336, 92);
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.strokeRect(-156, -34, 312, 68);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = stampCol;
    ctx.font = '700 28px "Oswald", sans-serif';
    ctx.fillText(model.stamp.word, 0, -2);
    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    ctx.fillText(model.stamp.code, 0, 24);
    ctx.restore();

    // Decorative Barcode
    const bars = [4, 7, 2, 5, 3, 8, 2, 4, 6, 3, 7, 2, 5, 8, 3, 4, 6, 2, 7, 3, 5, 4, 8, 2, 6, 3, 5, 2, 7];
    let bx = W / 2 - 150;
    ctx.fillStyle = "#141218";
    bars.forEach((bw, idx) => {
      if (idx % 2 === 0) {
        ctx.fillRect(bx, 1244, bw * 1.8, 36);
      }
      bx += bw * 2.2;
    });

    ctx.textAlign = "center";
    ctx.fillStyle = "#4A443D";
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText("NO REFUNDS ON WHIPPERS · THANK YOU FOR BELAYING", W / 2, 1304);
  }

  /* ---------- Export & Print Actions ---------- */

  function makeSlug(str) {
    return (
      String(str || "crag")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "crag"
    );
  }

  async function downloadPngCard() {
    const model = buildReceiptModel(state.roster, state.cragName, data);
    await renderReceiptCanvas(model);
    const filename = `st-george-crag-receipt-${makeSlug(model.cragName)}.png`;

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
            "Crag Receipt PNG downloaded — drop it straight into WhatsApp!";
        }, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dom.exportCanvas.toDataURL("image/png");
        link.download = filename;
        link.click();
        dom.actionFeedback.textContent =
          "Crag Receipt PNG downloaded — drop it straight into WhatsApp!";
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
    const model = buildReceiptModel(state.roster, state.cragName, data);
    await renderReceiptCanvas(model);
    const filename = `st-george-crag-receipt-${makeSlug(model.cragName)}.png`;

    dom.exportCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Official St. George Crag Receipt — ${model.cragName}`,
            text: `Settlement receipt for ${model.cragName} (${model.settlement.entries.length} climbers).`,
            files: [file]
          });
          dom.actionFeedback.textContent = "Shared Crag Receipt!";
        } else {
          await downloadPngCard();
        }
      } catch (_) {}
    }, "image/png");
  }

  function getShareUrl() {
    if (window.location.protocol === "http:" || window.location.protocol === "https:") {
      return window.location.href.split("#")[0];
    }
    return data.shareBaseUrl;
  }

  async function copyWhatsAppReceipt() {
    const model = buildReceiptModel(state.roster, state.cragName, data);
    const s = model.settlement;

    const ledgerLines = s.entries.map(
      (e) =>
        `• *${e.name}*: ${formatSigned(e.rawScore)} pts (${e.summaryText}) -> ${
          e.netBalance >= 0 ? `OWED ${formatSigned(e.netBalance)}` : `OWES ${formatSigned(e.netBalance)}`
        }`
    );

    const settleLines = [];
    if (s.entries.length === 0) {
      settleLines.push("No climbers in roster.");
    } else if (s.isBalanced) {
      settleLines.push("All square — everyone pulled equal weight!");
    } else {
      settleLines.push(`Walk-out rope: *${s.ropeCarrier.name}*`);
      if (s.belayPair) {
        settleLines.push(`First belay: *${s.belayPair.from}* -> *${s.belayPair.to}*`);
      }
      s.transfers.forEach((t) => {
        settleLines.push(`*${t.from} -> ${t.to}*: ${t.reward} (${t.points.toFixed(1)} pts)`);
      });
    }

    const text = [
      `*OFFICIAL ST. GEORGE CRAG RECEIPT* (#${model.serial})`,
      `Crag: *${model.cragName}* | ${model.dateStr}`,
      ``,
      ...ledgerLines,
      ``,
      `*SETTLEMENT:*`,
      ...settleLines,
      ``,
      `Calculate yours: ${getShareUrl()}`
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
      dom.actionFeedback.textContent = "WhatsApp receipt copied to clipboard!";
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
      if (SoundEngine.isEnabled()) SoundEngine.playToggle(true);
    });

    dom.cragNameInput.addEventListener("input", () => {
      state.cragName = dom.cragNameInput.value;
      saveState();
      renderReceiptAndSummary();
    });

    dom.climberNameInput.addEventListener("input", () => {
      dom.climberNameInput.classList.remove("is-invalid");
      dom.rosterError.hidden = true;
    });

    dom.addClimberForm.addEventListener("submit", (e) => {
      e.preventDefault();
      addClimber(dom.climberNameInput.value);
    });

    dom.loadDemoBtn.addEventListener("click", () => {
      state.roster = data.sampleCrew.map((c) => ({ ...c }));
      state.clearConfirmArmed = false;
      dom.clearCrewBtn.textContent = "Clear Crew";
      dom.rosterError.hidden = true;
      SoundEngine.playRegisterAdd();
      saveState();
      renderAll();
    });

    dom.clearCrewBtn.addEventListener("click", () => {
      if (!state.clearConfirmArmed) {
        state.clearConfirmArmed = true;
        dom.clearCrewBtn.textContent = "Confirm Clear?";
        setTimeout(() => {
          state.clearConfirmArmed = false;
          if (dom.clearCrewBtn) dom.clearCrewBtn.textContent = "Clear Crew";
        }, 3000);
        return;
      }
      state.roster = [];
      state.clearConfirmArmed = false;
      dom.clearCrewBtn.textContent = "Clear Crew";
      SoundEngine.playToggle(false);
      saveState();
      renderAll();
    });

    dom.downloadPngBtn.addEventListener("click", downloadPngCard);
    dom.printBtn.addEventListener("click", () => window.print());
    dom.copyWhatsappBtn.addEventListener("click", copyWhatsAppReceipt);
    dom.nativeShareBtn.addEventListener("click", shareCardNative);
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    SoundEngine.init();
    syncSoundButton();
    loadInitialState();
    dom.cragNameInput.value = state.cragName;
    buildPresetChips();
    renderAll();
    bindEvents();
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    computeClimberKarma,
    computeSettlement,
    buildReceiptModel
  };
}
