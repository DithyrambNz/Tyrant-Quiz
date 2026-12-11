/* ==========================================================================
   Crag Clock & Ghost-o-Meter — Live Milestones, Ghost Ledger & PNG Card
   100% Client-Side Static App (Zero Build Step / Zero Dependencies)
   ========================================================================== */

const CREW_STORAGE_KEY = "stg_crag_clock_crew_v1";
const LOC_STORAGE_KEY = "stg_crag_clock_loc_v1";
const SOUND_PREF_KEY = "stg_crag_clock_sound_v1";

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

  function playTone(freqStart, freqEnd, duration, type = "square", peakGain = 0.036) {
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
    playTick(high = true) {
      playTone(high ? 620 : 280, high ? 840 : 190, 0.05, "square", 0.035);
    },
    playAdd() {
      playTone(440, 880, 0.09, "triangle", 0.048);
    }
  };
})();

/* ---------- Pure Clock & Ghost-o-Meter Engine ---------- */

function formatDuration(totalMinutes) {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatMinutesAsClock(totalMinutes) {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(norm / 60);
  const m = norm % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function computeMilestoneDelta(nowMinutes, milestone) {
  const targetMinutes = milestone.hour * 60 + milestone.minute;
  const diff = targetMinutes - nowMinutes;

  if (diff > 0) {
    return {
      ...milestone,
      targetMinutes,
      diffMinutes: diff,
      state: "upcoming",
      stateBadge: milestone.isAlarm && diff <= 30 ? "IMMINENT" : "UPCOMING",
      exactText: `${diff} min remaining`,
      humanText: `in ${formatDuration(diff)}`,
      isHot: Boolean(milestone.isAlarm && diff <= 30)
    };
  }

  if (diff === 0) {
    return {
      ...milestone,
      targetMinutes,
      diffMinutes: 0,
      state: "now",
      stateBadge: "RIGHT NOW",
      exactText: "0 min — RIGHT NOW!",
      humanText: "happening now",
      isHot: true
    };
  }

  const elapsed = Math.abs(diff);
  return {
    ...milestone,
    targetMinutes,
    diffMinutes: diff,
    state: "elapsed",
    stateBadge: milestone.isAlarm && elapsed <= 30 ? "SARDINES OPEN" : "ELAPSED",
    exactText: `${elapsed} min elapsed`,
    humanText: `${formatDuration(elapsed)} ago`,
    isHot: Boolean(milestone.isAlarm && elapsed <= 30)
  };
}

function computeClockSummary(nowMinutes, data) {
  const milestones = ((data && data.milestones) || []).map((m) =>
    computeMilestoneDelta(nowMinutes, m)
  );

  let phaseLabel = "PRE-DAWN APPROACH";
  let phaseColor = "#5CC8FF";

  if (nowMinutes >= 420 && nowMinutes < 660) {
    phaseLabel = "EARLY CREW ON WALL";
    phaseColor = "#6CC47E";
  } else if (nowMinutes >= 660 && nowMinutes < 690) {
    phaseLabel = "SARDINE ALARM IMMINENT";
    phaseColor = "#F59E0B";
  } else if (nowMinutes >= 690 && nowMinutes < 720) {
    phaseLabel = "FASTING WINDOW ENDED · SARDINES!";
    phaseColor = "#F59E0B";
  } else if (nowMinutes >= 720 && nowMinutes < 1080) {
    phaseLabel = "LATE CREW & AFTERNOON BURNS";
    phaseColor = "#F04444";
  } else if (nowMinutes >= 1080) {
    phaseLabel = "HEADLAMP HIKE-OUT HOURS";
    phaseColor = "#E8923A";
  }

  return {
    nowMinutes,
    clockText: formatMinutesAsClock(nowMinutes),
    phaseLabel,
    phaseColor,
    milestones
  };
}

function computeGhostStats(crew, data) {
  const list = Array.isArray(crew) ? crew : [];
  const statuses = (data && data.statuses) || [];
  const traits = (data && data.traits) || [];

  const statusByKey = {};
  statuses.forEach((s, idx) => {
    statusByKey[s.key] = { ...s, rank: idx };
  });

  const traitById = {};
  traits.forEach((t) => {
    traitById[t.id] = t;
  });

  if (list.length === 0) {
    return {
      count: 0,
      reliabilityPct: 0,
      ghostCount: 0,
      postedCount: 0,
      verdict: "NO ROLL CALL",
      stampWord: "NO CREW LOGGED",
      stampCode: "ADD CLIMBERS",
      color: "#5CC8FF",
      leaderboard: []
    };
  }

  let totalWeight = 0;
  let ghostCount = 0;
  let postedCount = 0;

  const enriched = list.map((member) => {
    const st = statusByKey[member.status] || statuses[0];
    totalWeight += st.weight;
    if (st.key === "ghost") ghostCount += 1;
    if (st.key === "posted") postedCount += 1;

    const memberTraits = (Array.isArray(member.traits) ? member.traits : [])
      .map((tid) => traitById[tid])
      .filter(Boolean);

    return {
      ...member,
      statusObj: st,
      traitObjs: memberTraits
    };
  });

  const reliabilityPct = Math.round(totalWeight / list.length);
  enriched.sort((a, b) => a.statusObj.rank - b.statusObj.rank);

  let verdict = "CHAT SAINTS";
  let stampWord = "CHAT SAINTS";
  let stampCode = "ZERO GHOSTS";
  let color = "#6CC47E";

  if (reliabilityPct < 35) {
    verdict = "WHATSAPP ANARCHY";
    stampWord = "WHATSAPP ANARCHY";
    stampCode = `${ghostCount} GHOST${ghostCount === 1 ? "" : "S"} ACTIVE`;
    color = "#F04444";
  } else if (reliabilityPct < 60) {
    verdict = "DM ECONOMY";
    stampWord = "DM ECONOMY";
    stampCode = `${ghostCount} GHOST${ghostCount === 1 ? "" : "S"}`;
    color = "#F59E0B";
  } else if (reliabilityPct < 85) {
    verdict = "SEMI-FUNCTIONAL";
    stampWord = "SEMI-FUNCTIONAL";
    stampCode = "MOSTLY REPLIED";
    color = "#5CC8FF";
  }

  return {
    count: list.length,
    reliabilityPct,
    ghostCount,
    postedCount,
    verdict,
    stampWord,
    stampCode,
    color,
    leaderboard: enriched
  };
}

function makeClockSerial(location, reliabilityPct, count) {
  const seed = `${location}|${reliabilityPct}|${count}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 9000;
  }
  return `CLK-${1000 + Math.abs(hash)}`;
}

function buildDayCardModel(stateObj, nowMinutes, data) {
  const location = String(stateObj.location || "").trim() || "Chuckawalla Wall";
  const clockSummary = computeClockSummary(nowMinutes, data);
  const ghostStats = computeGhostStats(stateObj.crew, data);
  const serial = makeClockSerial(location, ghostStats.reliabilityPct, ghostStats.count);

  let dateStr = "TODAY";
  try {
    dateStr = new Date().toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  } catch (_) {}

  return {
    serial,
    location,
    dateStr,
    clockSummary,
    ghostStats
  };
}

/* ---------- Browser App Controller ---------- */

if (typeof document !== "undefined") {
  const data = window.CRAG_CLOCK_DATA;
  const state = {
    crew: [],
    location: "Chuckawalla Wall",
    simMode: "live", // 'live' | number (minutes since midnight)
    clearConfirmArmed: false,
    lastCanvasKey: ""
  };

  const dom = {};

  function cacheDom() {
    dom.brandHomeBtn = document.getElementById("brand-home-btn");
    dom.soundToggleBtn = document.getElementById("sound-toggle-btn");
    dom.soundIconOn = document.getElementById("sound-icon-on");
    dom.soundIconOff = document.getElementById("sound-icon-off");
    dom.soundToggleLabel = document.getElementById("sound-toggle-label");

    dom.liveClockTime = document.getElementById("live-clock-time");
    dom.clockPhasePill = document.getElementById("clock-phase-pill");
    dom.simBtns = document.querySelectorAll(".sim-btn");
    dom.milestonesGrid = document.getElementById("milestones-grid");

    dom.reliabilityVerdictPill = document.getElementById("reliability-verdict-pill");
    dom.cragLocationInput = document.getElementById("crag-location-input");
    dom.locationPresets = document.getElementById("location-presets");
    dom.reliabilitySubtext = document.getElementById("reliability-subtext");
    dom.reliabilityPct = document.getElementById("reliability-pct");
    dom.reliabilityProgressbar = document.getElementById("reliability-progressbar");
    dom.reliabilityBarFill = document.getElementById("reliability-bar-fill");

    dom.addMemberForm = document.getElementById("add-member-form");
    dom.memberNameInput = document.getElementById("member-name-input");
    dom.quickNamesChips = document.getElementById("quick-names-chips");
    dom.loadDemoBtn = document.getElementById("load-demo-btn");
    dom.clearCrewBtn = document.getElementById("clear-crew-btn");
    dom.crewError = document.getElementById("crew-error");
    dom.crewEmpty = document.getElementById("crew-empty");
    dom.crewList = document.getElementById("crew-list");

    dom.cardSerial = document.getElementById("card-serial");
    dom.cardLocationTitle = document.getElementById("card-location-title");
    dom.cardClockMeta = document.getElementById("card-clock-meta");
    dom.cardMilestonesStrip = document.getElementById("card-milestones-strip");
    dom.cardRelPct = document.getElementById("card-rel-pct");
    dom.cardGhostCount = document.getElementById("card-ghost-count");
    dom.cardRelFill = document.getElementById("card-rel-fill");
    dom.cardStamp = document.getElementById("card-stamp");
    dom.cardStampWord = document.getElementById("card-stamp-word");
    dom.cardStampCode = document.getElementById("card-stamp-code");
    dom.cardLeaderboard = document.getElementById("card-leaderboard");
    dom.cardFooterUrl = document.getElementById("card-footer-url");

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

  function getNowMinutesAndSeconds() {
    if (state.simMode !== "live") {
      const mins = Number(state.simMode) || 685;
      return {
        minutes: mins,
        displayTime: `${formatMinutesAsClock(mins).replace(/ (AM|PM)$/, "")}:00 ${
          mins >= 720 ? "PM" : "AM"
        }`
      };
    }
    const d = new Date();
    const h24 = d.getHours();
    const m = d.getMinutes();
    const s = d.getSeconds();
    const period = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return {
      minutes: h24 * 60 + m,
      displayTime: `${h12}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} ${period}`
    };
  }

  /* ---------- Storage ---------- */

  function saveState() {
    try {
      localStorage.setItem(CREW_STORAGE_KEY, JSON.stringify(state.crew));
      localStorage.setItem(LOC_STORAGE_KEY, state.location);
    } catch (_) {}
  }

  function loadInitialState() {
    try {
      const savedLoc = localStorage.getItem(LOC_STORAGE_KEY);
      if (savedLoc) state.location = savedLoc;
    } catch (_) {}

    try {
      const raw = localStorage.getItem(CREW_STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.crew = parsed;
          return;
        }
      }
    } catch (_) {}

    state.crew = data.sampleCrew.map((m) => ({
      ...m,
      traits: [...m.traits]
    }));
    saveState();
  }

  /* ---------- Builders ---------- */

  function buildPresets() {
    dom.locationPresets.textContent = "";
    const lLbl = document.createElement("span");
    lLbl.className = "preset-label";
    lLbl.textContent = "Locations:";
    dom.locationPresets.appendChild(lLbl);

    data.locations.forEach((loc) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn";
      btn.textContent = loc;
      btn.addEventListener("click", () => {
        state.location = loc;
        dom.cragLocationInput.value = loc;
        SoundEngine.playTick(true);
        saveState();
        renderDayCardAndClock();
      });
      dom.locationPresets.appendChild(btn);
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
      btn.addEventListener("click", () => addMember(name));
      dom.quickNamesChips.appendChild(btn);
    });
  }

  function addMember(rawName) {
    const clean = String(rawName || "").trim();
    if (!clean) {
      dom.memberNameInput.classList.add("is-invalid");
      dom.crewError.textContent = "Enter a climber name (or tap a preset chip below).";
      dom.crewError.hidden = false;
      dom.memberNameInput.focus();
      return;
    }

    const dup = state.crew.some((m) => m.name.toLowerCase() === clean.toLowerCase());
    if (dup) {
      dom.memberNameInput.classList.add("is-invalid");
      dom.crewError.textContent = `"${clean}" is already in today's roll call.`;
      dom.crewError.hidden = false;
      return;
    }

    dom.memberNameInput.classList.remove("is-invalid");
    dom.crewError.hidden = true;
    state.crew.push({
      id: `clk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      status: "posted",
      traits: []
    });
    dom.memberNameInput.value = "";
    SoundEngine.playAdd();
    saveState();
    renderAll();
  }

  function renderCrewList() {
    const hasCrew = state.crew.length > 0;
    dom.crewEmpty.hidden = hasCrew;
    dom.crewList.hidden = !hasCrew;
    dom.crewList.textContent = "";

    const statusByKey = {};
    data.statuses.forEach((s) => {
      statusByKey[s.key] = s;
    });

    state.crew.forEach((member) => {
      const st = statusByKey[member.status] || data.statuses[0];
      const card = document.createElement("div");
      card.className = "member-card";

      const top = document.createElement("div");
      top.className = "member-top";

      const ident = document.createElement("div");
      ident.className = "member-identity";

      const nameEl = document.createElement("h3");
      nameEl.className = "member-name";
      nameEl.textContent = member.name;

      const badge = document.createElement("span");
      badge.className = "member-status-badge";
      badge.style.color = st.color;
      badge.textContent = st.short;

      ident.appendChild(nameEl);
      ident.appendChild(badge);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "member-remove-btn";
      delBtn.setAttribute("aria-label", `Remove ${member.name}`);
      delBtn.innerHTML =
        '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      delBtn.addEventListener("click", () => {
        state.crew = state.crew.filter((m) => m.id !== member.id);
        SoundEngine.playTick(false);
        saveState();
        renderAll();
      });

      top.appendChild(ident);
      top.appendChild(delBtn);

      // 4 WhatsApp Status buttons
      const statusGrid = document.createElement("div");
      statusGrid.className = "status-btn-grid";

      data.statuses.forEach((opt) => {
        const selected = member.status === opt.key;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "status-btn" + (selected ? " is-selected" : "");
        btn.setAttribute("aria-pressed", selected ? "true" : "false");
        btn.textContent = opt.label;
        if (selected) {
          btn.style.borderColor = opt.color;
          btn.style.backgroundColor = `${opt.color}24`;
        }
        btn.addEventListener("click", () => {
          member.status = opt.key;
          SoundEngine.playTick(opt.weight >= 60);
          saveState();
          renderAll();
        });
        statusGrid.appendChild(btn);
      });

      // Character Traits multi-select chips
      const traitsWrap = document.createElement("div");
      traitsWrap.className = "traits-wrap";

      const tHead = document.createElement("span");
      tHead.className = "traits-subhead";
      tHead.textContent = "CLIMBER TRAITS:";

      const tGrid = document.createElement("div");
      tGrid.className = "traits-grid";

      data.traits.forEach((tr) => {
        const active = Array.isArray(member.traits) && member.traits.includes(tr.id);
        const tBtn = document.createElement("button");
        tBtn.type = "button";
        tBtn.className = "trait-btn" + (active ? " is-on" : "");
        tBtn.setAttribute("aria-pressed", active ? "true" : "false");
        tBtn.title = tr.desc;
        tBtn.textContent = tr.label;
        tBtn.addEventListener("click", () => {
          if (!Array.isArray(member.traits)) member.traits = [];
          if (member.traits.includes(tr.id)) {
            member.traits = member.traits.filter((id) => id !== tr.id);
            SoundEngine.playTick(false);
          } else {
            member.traits.push(tr.id);
            SoundEngine.playTick(true);
          }
          saveState();
          renderAll();
        });
        tGrid.appendChild(tBtn);
      });

      traitsWrap.appendChild(tHead);
      traitsWrap.appendChild(tGrid);

      card.appendChild(top);
      card.appendChild(statusGrid);
      card.appendChild(traitsWrap);
      dom.crewList.appendChild(card);
    });
  }

  /* ---------- Clock, Ghost Meter & Day Card Rendering ---------- */

  function renderDayCardAndClock() {
    const { minutes, displayTime } = getNowMinutesAndSeconds();
    const model = buildDayCardModel(
      { crew: state.crew, location: state.location },
      minutes,
      data
    );

    const cs = model.clockSummary;
    const gs = model.ghostStats;

    // Live Clock LCD
    dom.liveClockTime.textContent = displayTime;
    dom.clockPhasePill.textContent = cs.phaseLabel;
    dom.clockPhasePill.style.color = cs.phaseColor;
    dom.clockPhasePill.style.backgroundColor = `${cs.phaseColor}20`;

    dom.simBtns.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.sim === String(state.simMode));
    });

    // 3 Milestones
    dom.milestonesGrid.textContent = "";
    dom.cardMilestonesStrip.textContent = "";

    cs.milestones.forEach((ms) => {
      const mCard = document.createElement("div");
      mCard.className = "milestone-card" + (ms.isHot ? " is-alarm-hot" : "");

      const mTop = document.createElement("div");
      mTop.className = "milestone-top";

      const mTime = document.createElement("span");
      mTime.className = "milestone-time";
      mTime.style.color = ms.color;
      mTime.textContent = ms.timeText;

      const mBadge = document.createElement("span");
      mBadge.className = "milestone-state-pill";
      mBadge.style.color = ms.color;
      mBadge.textContent = ms.stateBadge;

      mTop.appendChild(mTime);
      mTop.appendChild(mBadge);

      const mTitle = document.createElement("h3");
      mTitle.className = "milestone-title";
      mTitle.textContent = ms.label;

      const mDelta = document.createElement("span");
      mDelta.className = "milestone-delta";
      mDelta.textContent = ms.exactText;

      const mHuman = document.createElement("span");
      mHuman.className = "milestone-human";
      mHuman.textContent = ms.humanText;

      mCard.appendChild(mTop);
      mCard.appendChild(mTitle);
      mCard.appendChild(mDelta);
      mCard.appendChild(mHuman);
      dom.milestonesGrid.appendChild(mCard);

      // Card Strip Box
      const cBox = document.createElement("div");
      cBox.className = "card-ms-box";

      const cTop = document.createElement("div");
      cTop.className = "card-ms-top";
      const cName = document.createElement("span");
      cName.style.color = ms.color;
      cName.textContent = ms.shortLabel.toUpperCase();
      const cTime = document.createElement("span");
      cTime.style.color = "#CFC6B8";
      cTime.textContent = ms.timeText;
      cTop.appendChild(cName);
      cTop.appendChild(cTime);

      const cDelta = document.createElement("span");
      cDelta.className = "card-ms-delta";
      cDelta.textContent = ms.exactText;

      cBox.appendChild(cTop);
      cBox.appendChild(cDelta);
      dom.cardMilestonesStrip.appendChild(cBox);
    });

    // Reliability Meter
    dom.reliabilityVerdictPill.textContent = gs.verdict;
    dom.reliabilityVerdictPill.style.color = gs.color;
    dom.reliabilityPct.textContent = `${gs.reliabilityPct}%`;
    dom.reliabilityPct.style.color = gs.color;
    dom.reliabilityBarFill.style.width = `${gs.reliabilityPct}%`;
    dom.reliabilityBarFill.style.backgroundColor = gs.color;
    dom.reliabilityProgressbar.setAttribute("aria-valuenow", String(gs.reliabilityPct));
    dom.reliabilitySubtext.textContent =
      gs.count === 0
        ? "No climbers logged yet"
        : `${gs.postedCount}/${gs.count} posted in WhatsApp · ${gs.ghostCount} ghost${
            gs.ghostCount === 1 ? "" : "s"
          } today`;

    // Crag Day Collectible Card
    dom.cardSerial.textContent = `#${model.serial}`;
    dom.cardLocationTitle.textContent = model.location.toUpperCase();
    dom.cardClockMeta.textContent = `Clock: ${cs.clockText} · ${model.dateStr} · ${cs.phaseLabel}`;
    dom.cardRelPct.textContent = `${gs.reliabilityPct}%`;
    dom.cardRelPct.style.color = gs.color;
    dom.cardGhostCount.textContent = `${gs.ghostCount} GHOST${gs.ghostCount === 1 ? "" : "S"}`;
    dom.cardRelFill.style.width = `${gs.reliabilityPct}%`;
    dom.cardRelFill.style.backgroundColor = gs.color;

    dom.cardStampWord.textContent = gs.stampWord;
    dom.cardStampCode.textContent = gs.stampCode;
    const stampBox = dom.cardStamp.querySelector(".stamp-box");
    stampBox.style.borderColor = gs.color;
    stampBox.style.outlineColor = gs.color;
    stampBox.style.color = gs.color;

    dom.cardLeaderboard.textContent = "";
    if (gs.leaderboard.length === 0) {
      const empty = document.createElement("p");
      empty.className = "lb-traits";
      empty.textContent = "Add climbers above to generate today's Ghost-o-Meter leaderboard.";
      dom.cardLeaderboard.appendChild(empty);
    } else {
      gs.leaderboard.forEach((m) => {
        const row = document.createElement("div");
        row.className = "lb-row";

        const left = document.createElement("div");
        left.className = "lb-left";

        const name = document.createElement("div");
        name.className = "lb-name";
        name.textContent = m.name.toUpperCase();

        const traitsLine = document.createElement("div");
        traitsLine.className = "lb-traits";
        traitsLine.textContent =
          m.traitObjs.length > 0
            ? m.traitObjs.map((t) => t.short).join(" · ")
            : m.statusObj.label;

        left.appendChild(name);
        left.appendChild(traitsLine);

        const pill = document.createElement("span");
        pill.className = "lb-status-pill";
        pill.style.color = m.statusObj.color;
        pill.textContent = m.statusObj.short;

        row.appendChild(left);
        row.appendChild(pill);
        dom.cardLeaderboard.appendChild(row);
      });
    }

    dom.cardFooterUrl.textContent = getDisplayUrl();
    updateNativeShareVisibility();

    // Only redraw offscreen Canvas when minute/crew/location changes (avoids 1Hz redraw churn)
    const canvasKey = `${model.serial}|${minutes}|${model.location}|${JSON.stringify(state.crew)}`;
    if (canvasKey !== state.lastCanvasKey) {
      state.lastCanvasKey = canvasKey;
      renderDayCardCanvas(model);
    }
  }

  function renderAll() {
    renderCrewList();
    renderDayCardAndClock();
    dom.actionFeedback.textContent = "";
    dom.copyWhatsappLabel.textContent = "Copy WhatsApp Status";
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
    return "dithyrambnz.github.io/Tyrant-Quiz/crag-clock";
  }

  /* ---------- Native 1080x1400 Crag Day Card PNG Generator ---------- */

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

  async function renderDayCardCanvas(model) {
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
    const cs = model.clockSummary;
    const gs = model.ghostStats;

    // 1. Foil Frame + Dark Basalt Background
    ctx.clearRect(0, 0, W, H);
    const foil = ctx.createLinearGradient(0, 0, W, H);
    foil.addColorStop(0, "#F59E0B");
    foil.addColorStop(0.5, "#7C2D12");
    foil.addColorStop(1, "#5CC8FF");
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#121017";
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

    // 3. Header & Location & Clock Meta
    ctx.textAlign = "left";
    ctx.fillStyle = "#5CC8FF";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText("OFFICIAL CRAG DAY STATUS CARD", 74, 190);

    ctx.fillStyle = "#F6EFE2";
    let locSize = 56;
    const upperLoc = model.location.toUpperCase();
    ctx.font = `700 ${locSize}px "Oswald", sans-serif`;
    while (locSize > 32 && ctx.measureText(upperLoc).width > W - 150) {
      locSize -= 2;
      ctx.font = `700 ${locSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(upperLoc, 74, 256);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '600 21px "IBM Plex Mono", monospace';
    ctx.fillText(`CLOCK: ${cs.clockText} · ${model.dateStr.toUpperCase()} · ${cs.phaseLabel}`, 74, 296);

    // 4. 3 Milestone Boxes
    const msY = 326;
    const msW = 292;
    const msH = 148;
    const msGap = 28;

    cs.milestones.forEach((ms, idx) => {
      const bx = 74 + idx * (msW + msGap);
      drawRoundedRect(ctx, bx, msY, msW, msH, 12);
      ctx.fillStyle = ms.isHot ? "rgba(245, 158, 11, 0.14)" : "#100E15";
      ctx.fill();
      ctx.strokeStyle = ms.isHot ? "#F59E0B" : "#3C354A";
      ctx.lineWidth = ms.isHot ? 3 : 2;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = ms.color;
      ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
      ctx.fillText(ms.shortLabel.toUpperCase(), bx + 20, msY + 42);

      ctx.fillStyle = "#CFC6B8";
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(ms.timeText, bx + 20, msY + 72);

      ctx.fillStyle = "#F6EFE2";
      ctx.font = '700 23px "IBM Plex Mono", monospace';
      ctx.fillText(ms.exactText, bx + 20, msY + 114);
    });

    // 5. Reliability % & Stamp Panel
    const relY = 498;
    drawRoundedRect(ctx, 74, relY, W - 148, 206, 14);
    ctx.fillStyle = "#18161E";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("WHATSAPP COMMUNICATION RELIABILITY", 104, relY + 42);

    ctx.fillStyle = gs.color;
    ctx.font = '700 72px "Oswald", sans-serif';
    ctx.fillText(`${gs.reliabilityPct}%`, 104, relY + 122);

    ctx.fillStyle = "#CFC6B8";
    ctx.font = '700 20px "Silkscreen", "Courier New", monospace';
    ctx.fillText(`${gs.ghostCount} GHOST${gs.ghostCount === 1 ? "" : "S"} TODAY`, 250, relY + 112);

    ctx.fillStyle = "#09080D";
    ctx.fillRect(104, relY + 148, 490, 20);
    ctx.strokeStyle = "#3C354A";
    ctx.lineWidth = 2;
    ctx.strokeRect(104, relY + 148, 490, 20);
    ctx.fillStyle = gs.color;
    ctx.fillRect(104, relY + 148, Math.round((490 * gs.reliabilityPct) / 100), 20);

    // Stamp (generous box padding)
    ctx.save();
    ctx.translate(812, relY + 103);
    ctx.rotate((-6.5 * Math.PI) / 180);
    ctx.fillStyle = "rgba(14, 13, 17, 0.92)";
    ctx.fillRect(-168, -54, 336, 108);
    ctx.strokeStyle = gs.color;
    ctx.lineWidth = 5;
    ctx.strokeRect(-168, -54, 336, 108);
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2;
    ctx.strokeRect(-156, -42, 312, 84);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.fillStyle = gs.color;
    let stSize = 29;
    ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    while (stSize > 20 && ctx.measureText(gs.stampWord).width > 280) {
      stSize -= 2;
      ctx.font = `700 ${stSize}px "Oswald", sans-serif`;
    }
    ctx.fillText(gs.stampWord, 0, -2);
    ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
    ctx.fillText(gs.stampCode, 0, 26);
    ctx.restore();

    // 6. Ghost-o-Meter Leaderboard
    const lbY = 728;
    const lbH = 532;
    drawRoundedRect(ctx, 74, lbY, W - 148, lbH, 14);
    ctx.fillStyle = "#0F0D14";
    ctx.fill();
    ctx.strokeStyle = "#363044";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 18px "Silkscreen", "Courier New", monospace';
    ctx.fillText("GHOST-O-METER LEADERBOARD", 104, lbY + 42);
    ctx.textAlign = "right";
    ctx.fillText("STATUS & QUIRKS", W - 104, lbY + 42);

    const rows = gs.leaderboard.slice(0, 7);
    const step = rows.length > 5 ? 64 : 78;
    let ry = lbY + 92;

    if (rows.length === 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#CFC6B8";
      ctx.font = '500 22px "IBM Plex Sans", sans-serif';
      ctx.fillText("No climbers logged yet.", 104, ry);
    } else {
      rows.forEach((m, idx) => {
        ctx.textAlign = "left";
        ctx.fillStyle = "#F6EFE2";
        ctx.font = '700 26px "Oswald", sans-serif';
        ctx.fillText(m.name.toUpperCase(), 104, ry);

        const traitText =
          m.traitObjs.length > 0
            ? m.traitObjs.map((t) => t.short).join(" · ")
            : m.statusObj.label;
        ctx.fillStyle = "#CFC6B8";
        ctx.font = '500 18px "IBM Plex Sans", sans-serif';
        const tLine = wrapCanvasText(ctx, traitText, 610)[0] || "";
        ctx.fillText(tLine, 104, ry + 26);

        ctx.textAlign = "right";
        ctx.fillStyle = m.statusObj.color;
        ctx.font = '700 19px "Silkscreen", "Courier New", monospace';
        ctx.fillText(m.statusObj.short, W - 104, ry + 6);

        if (idx < rows.length - 1) {
          ctx.strokeStyle = "rgba(246, 239, 226, 0.12)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(104, ry + 40);
          ctx.lineTo(W - 104, ry + 40);
          ctx.stroke();
        }
        ry += step;
      });
    }

    // 7. Footer
    ctx.textAlign = "left";
    ctx.fillStyle = "#F59E0B";
    ctx.font = '700 17px "Silkscreen", "Courier New", monospace';
    ctx.fillText("THE ST. GEORGE CRAG ADDICTS", 74, 1312);

    ctx.textAlign = "right";
    ctx.fillStyle = "#A69D90";
    ctx.font = '700 16px "Silkscreen", "Courier New", monospace';
    ctx.fillText("CRAG CLOCK & GHOST-O-METER", W - 74, 1312);
  }

  /* ---------- Export & Copy Actions ---------- */

  function makeSlug(str) {
    return (
      String(str || "crag")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "crag"
    );
  }

  async function downloadPngCard() {
    const { minutes } = getNowMinutesAndSeconds();
    const model = buildDayCardModel(
      { crew: state.crew, location: state.location },
      minutes,
      data
    );
    await renderDayCardCanvas(model);
    const filename = `crag-day-status-${makeSlug(model.location)}.png`;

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
            "Crag Day Card PNG downloaded — drop it straight into WhatsApp!";
        }, "image/png");
      } else {
        const link = document.createElement("a");
        link.href = dom.exportCanvas.toDataURL("image/png");
        link.download = filename;
        link.click();
        dom.actionFeedback.textContent =
          "Crag Day Card PNG downloaded — drop it straight into WhatsApp!";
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
    const { minutes } = getNowMinutesAndSeconds();
    const model = buildDayCardModel(
      { crew: state.crew, location: state.location },
      minutes,
      data
    );
    await renderDayCardCanvas(model);
    const filename = `crag-day-status-${makeSlug(model.location)}.png`;

    dom.exportCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Crag Day Status — ${model.location}`,
            text: `${model.location}: ${model.ghostStats.reliabilityPct}% Communication Reliability (${model.ghostStats.ghostCount} ghosts).`,
            files: [file]
          });
          dom.actionFeedback.textContent = "Shared Crag Day Card!";
        } else {
          await downloadPngCard();
        }
      } catch (_) {}
    }, "image/png");
  }

  async function copyWhatsAppStatus() {
    const { minutes } = getNowMinutesAndSeconds();
    const model = buildDayCardModel(
      { crew: state.crew, location: state.location },
      minutes,
      data
    );
    const cs = model.clockSummary;
    const gs = model.ghostStats;

    const msLines = cs.milestones.map(
      (ms) => `• ${ms.shortLabel} (${ms.timeText}): *${ms.exactText}*`
    );

    const lbLines = gs.leaderboard.map((m) => {
      const tStr = m.traitObjs.length > 0 ? ` (${m.traitObjs.map((t) => t.short).join(", ")})` : "";
      return `• *${m.name}*: ${m.statusObj.short}${tStr}`;
    });

    const text = [
      `*ST. GEORGE CRAG CLOCK & GHOST-O-METER*`,
      `Crag: *${model.location}* | Time: *${cs.clockText}*`,
      `Communication Reliability: *${gs.reliabilityPct}%* [${gs.stampWord}]`,
      ``,
      ...msLines,
      ``,
      `*ROLL CALL:*`,
      ...lbLines,
      ``,
      `Check status: ${getShareUrl()}`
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
      dom.actionFeedback.textContent = "WhatsApp status copied to clipboard!";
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
      if (SoundEngine.isEnabled()) SoundEngine.playTick(true);
    });

    dom.simBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.simMode = btn.dataset.sim === "live" ? "live" : Number(btn.dataset.sim);
        SoundEngine.playTick(true);
        renderDayCardAndClock();
      });
    });

    dom.cragLocationInput.addEventListener("input", () => {
      state.location = dom.cragLocationInput.value;
      saveState();
      renderDayCardAndClock();
    });

    dom.memberNameInput.addEventListener("input", () => {
      dom.memberNameInput.classList.remove("is-invalid");
      dom.crewError.hidden = true;
    });

    dom.addMemberForm.addEventListener("submit", (e) => {
      e.preventDefault();
      addMember(dom.memberNameInput.value);
    });

    dom.loadDemoBtn.addEventListener("click", () => {
      state.crew = data.sampleCrew.map((m) => ({
        ...m,
        traits: [...m.traits]
      }));
      state.clearConfirmArmed = false;
      dom.clearCrewBtn.textContent = "Clear Crew";
      dom.crewError.hidden = true;
      SoundEngine.playAdd();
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
      state.crew = [];
      state.clearConfirmArmed = false;
      dom.clearCrewBtn.textContent = "Clear Crew";
      SoundEngine.playTick(false);
      saveState();
      renderAll();
    });

    dom.downloadPngBtn.addEventListener("click", downloadPngCard);
    dom.printBtn.addEventListener("click", () => window.print());
    dom.copyWhatsappBtn.addEventListener("click", copyWhatsAppStatus);
    dom.nativeShareBtn.addEventListener("click", shareCardNative);
  }

  document.addEventListener("DOMContentLoaded", () => {
    cacheDom();
    SoundEngine.init();
    syncSoundButton();
    loadInitialState();
    dom.cragLocationInput.value = state.location;
    buildPresets();
    renderAll();
    bindEvents();

    setInterval(() => {
      if (state.simMode === "live") {
        renderDayCardAndClock();
      }
    }, 1000);
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    computeMilestoneDelta,
    computeClockSummary,
    computeGhostStats,
    buildDayCardModel
  };
}
