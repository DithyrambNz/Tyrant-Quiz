/* World Climbing Grade Converter - Pure Logic + Browser App */

const STORAGE_KEYS = {
  theme: 'wgc_theme_v1',
  pinned: 'wgc_pinned_range_v1',
  pocket: 'wgc_pocket_prefs_v1'
};

/**
 * Filter table rows by a search query across specified fields.
 * Case-insensitive for general lookups (e.g., "e2", "v4"), while prioritizing
 * exact-case matches when case is significant (e.g., Font "7A" vs French "7a").
 */
function filterMatrixRows(rows, query, keys) {
  if (!Array.isArray(rows)) return [];
  const raw = String(query || '').trim();
  if (!raw) return rows.slice();
  const qLower = raw.toLowerCase();
  const matches = rows.filter((row) =>
    keys.some((k) => {
      const val = row[k];
      if (val === undefined || val === null) return false;
      return String(val).toLowerCase().includes(qLower);
    })
  );
  // Put exact-case matches first (helps Font 7A vs French 7a)
  return matches.sort((a, b) => {
    const aExact = keys.some((k) => String(a[k] || '').includes(raw)) ? 0 : 1;
    const bExact = keys.some((k) => String(b[k] || '').includes(raw)) ? 0 : 1;
    return aExact - bExact;
  });
}

/**
 * Return the inclusive slice of rows between startId and endId (order-safe).
 */
function getPinnedSlice(rows, startId, endId) {
  if (!Array.isArray(rows) || !rows.length) return [];
  const lo = Math.max(0, Math.min(Number(startId) || 0, Number(endId) || 0));
  const hi = Math.min(rows.length - 1, Math.max(Number(startId) || 0, Number(endId) || 0));
  return rows.filter((r) => r.id >= lo && r.id <= hi);
}

/**
 * Find the closest boulder row matching a roped route row via approxFont or approxV.
 */
function findBoulderForRoute(routeRow, boulders) {
  if (!routeRow || !Array.isArray(boulders) || !boulders.length) return null;
  const exactFont = boulders.find((b) => b.font === routeRow.approxFont);
  if (exactFont) return exactFont;
  const exactV = boulders.find((b) => b.vScale === routeRow.approxV);
  return exactV || boulders[0];
}

/**
 * Find matching roped route rows for a given boulder row.
 */
function findRouteForBoulder(boulderRow, routes) {
  if (!boulderRow || !Array.isArray(routes) || !routes.length) return [];
  const matching = routes.filter(
    (r) => r.approxFont === boulderRow.font || r.approxV === boulderRow.vScale
  );
  if (matching.length) return matching;
  // Fallback: match by first YDS token from approxYds (e.g. "5.12a–5.12b")
  const tokens = String(boulderRow.approxYds || '').split(/[–-]/).map((s) => s.trim());
  const byToken = routes.filter((r) => tokens.includes(r.yds));
  return byToken.length ? byToken : [routes[0]];
}

/* ==================== INLINE SVG FLAGS & EMBLEMS ==================== */
function getFlagSVG(systemId) {
  switch (systemId) {
    case 'yds':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="36" height="24" fill="#FFFFFF"/>
        <path d="M0 0h36v3H0zM0 6h36v3H0zM0 12h36v3H0zM0 18h36v3H0z" fill="#B22234"/>
        <rect y="21" width="36" height="3" fill="#B22234"/>
        <rect width="16" height="13" fill="#3C3B6E"/>
        <circle cx="4" cy="3.5" r="1" fill="#FFFFFF"/><circle cx="8" cy="3.5" r="1" fill="#FFFFFF"/><circle cx="12" cy="3.5" r="1" fill="#FFFFFF"/>
        <circle cx="6" cy="6.5" r="1" fill="#FFFFFF"/><circle cx="10" cy="6.5" r="1" fill="#FFFFFF"/>
        <circle cx="4" cy="9.5" r="1" fill="#FFFFFF"/><circle cx="8" cy="9.5" r="1" fill="#FFFFFF"/><circle cx="12" cy="9.5" r="1" fill="#FFFFFF"/>
      </svg>`;
    case 'french':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="12" height="24" fill="#0055A4"/>
        <rect x="12" width="12" height="24" fill="#FFFFFF"/>
        <rect x="24" width="12" height="24" fill="#EF4135"/>
      </svg>`;
    case 'uiaa':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="36" height="24" fill="#1E293B"/>
        <rect x="0" y="0" width="36" height="4.5" fill="#DD0000"/>
        <rect x="0" y="4.5" width="36" height="4.5" fill="#FFFFFF"/>
        <rect x="0" y="9" width="36" height="4.5" fill="#FFCE00"/>
        <path d="M4 24 L15 9 L21 17 L25 12 L33 24 Z" fill="#F8FAFC"/>
        <path d="M15 9 L12.5 13 L15 12 L17.5 13 Z" fill="#38BDF8"/>
      </svg>`;
    case 'ukTrad':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="36" height="24" fill="#012169"/>
        <path d="M0 0 L36 24 M36 0 L0 24" stroke="#FFFFFF" stroke-width="5"/>
        <path d="M0 0 L36 24 M36 0 L0 24" stroke="#C8102E" stroke-width="2.4"/>
        <path d="M18 0 V24 M0 12 H36" stroke="#FFFFFF" stroke-width="7"/>
        <path d="M18 0 V24 M0 12 H36" stroke="#C8102E" stroke-width="4.2"/>
      </svg>`;
    case 'ewbank':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="36" height="24" fill="#00247D"/>
        <rect width="16" height="11" fill="#012169"/>
        <path d="M0 0 L16 11 M16 0 L0 11" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M8 0 V11 M0 5.5 H16" stroke="#FFFFFF" stroke-width="3.2"/>
        <path d="M8 0 V11 M0 5.5 H16" stroke="#CC142B" stroke-width="1.8"/>
        <circle cx="27" cy="5.5" r="1.5" fill="#FFFFFF"/>
        <circle cx="22.5" cy="11" r="1.5" fill="#FFFFFF"/>
        <circle cx="31.5" cy="10" r="1.4" fill="#FFFFFF"/>
        <circle cx="27" cy="18" r="1.6" fill="#FFFFFF"/>
        <circle cx="8" cy="17.5" r="2.1" fill="#FFFFFF"/>
      </svg>`;
    case 'font':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="12" height="24" fill="#0055A4"/>
        <rect x="12" width="12" height="24" fill="#FFFFFF"/>
        <rect x="24" width="12" height="24" fill="#EF4135"/>
        <path d="M7 22 L11 13 L18 11 L25 14 L29 22 Z" fill="#1E293B" opacity="0.92"/>
        <path d="M11 13 L18 11 L21 15 L15 16 Z" fill="#64748B"/>
      </svg>`;
    case 'vScale':
      return `<svg viewBox="0 0 36 24" aria-hidden="true">
        <rect width="36" height="24" fill="#B22234"/>
        <rect y="4" width="36" height="4" fill="#FFFFFF"/>
        <rect y="12" width="36" height="4" fill="#FFFFFF"/>
        <rect y="20" width="36" height="4" fill="#FFFFFF"/>
        <rect width="16" height="13" fill="#3C3B6E"/>
        <path d="M18 24 L22 14 L29 12 L34 17 L35 24 Z" fill="#9A3412"/>
        <path d="M22 14 L29 12 L31 16 L24 18 Z" fill="#EA580C"/>
      </svg>`;
    default:
      return '';
  }
}

/* ==================== BROWSER RUNTIME ==================== */
if (typeof document !== 'undefined') {
  const ROUTE_SYSTEMS = ['yds', 'french', 'uiaa', 'ukTrad', 'ewbank'];
  const BOULDER_SYSTEMS = ['font', 'vScale'];
  const ALL_SYSTEMS = [...ROUTE_SYSTEMS, ...BOULDER_SYSTEMS];

  const state = {
    data: null,
    activeView: 'converter',
    mode: 'roped', // 'roped' | 'boulder' | 'bridge'
    bridgeDirection: 'route-to-boulder', // 'route-to-boulder' | 'boulder-to-route'
    sourceSystem: 'yds',
    routeIndex: 9, // 5.11a default
    boulderIndex: 8, // 6C / V4 default
    matrixKind: 'routes', // 'routes' | 'boulders'
    matrixSearch: '',
    pinnedRange: { startId: 4, endId: 12 }, // 5.9 to 5.11d default
    pocket: {
      title: 'Crag Grade Pocket Card',
      mode: 'routes',
      startId: 4,
      endId: 12,
      systems: ['yds', 'french', 'uiaa', 'ukTrad', 'ewbank']
    }
  };

  // DOM refs
  const els = {
    themeBtn: document.getElementById('btn-theme'),
    themeLabel: document.getElementById('theme-label'),
    sunIcon: document.getElementById('theme-icon-sun'),
    moonIcon: document.getElementById('theme-icon-moon'),
    offlinePill: document.getElementById('offline-status'),
    offlineLabel: document.getElementById('offline-label'),
    loadError: document.getElementById('load-error'),
    jumpPocketBtn: document.getElementById('btn-jump-pocket'),
    viewTabs: Array.from(document.querySelectorAll('.view-tab')),
    viewPanels: {
      converter: document.getElementById('view-converter'),
      matrix: document.getElementById('view-matrix'),
      pocket: document.getElementById('view-pocket')
    },
    modeBtns: Array.from(document.querySelectorAll('[data-mode]')),
    bridgeDirWrap: document.getElementById('bridge-direction-wrap'),
    bridgeDirBtn: document.getElementById('btn-bridge-dir'),
    bridgeDirLabel: document.getElementById('bridge-dir-label'),
    bridgeNotice: document.getElementById('bridge-notice'),
    sourceSystems: document.getElementById('source-systems'),
    activeTierPill: document.getElementById('active-tier-pill'),
    activeTierName: document.getElementById('active-tier-name'),
    sourceFlagLg: document.getElementById('source-flag-lg'),
    sourceSysName: document.getElementById('source-system-name'),
    sourceSysRegion: document.getElementById('source-system-region'),
    heroGradeValue: document.getElementById('hero-grade-value'),
    stepDownBtn: document.getElementById('btn-step-down'),
    stepUpBtn: document.getElementById('btn-step-up'),
    gradeSelect: document.getElementById('grade-select'),
    gradeSlider: document.getElementById('grade-slider'),
    sliderMinLabel: document.getElementById('slider-min-label'),
    sliderMaxLabel: document.getElementById('slider-max-label'),
    tierRangeSummary: document.getElementById('tier-range-summary'),
    gradeContextNote: document.getElementById('grade-context-note'),
    syncCaption: document.getElementById('sync-caption'),
    convertedGrid: document.getElementById('converted-grid'),
    fontCalloutFlag: document.getElementById('font-callout-flag'),
    ukDrawerFlag: document.getElementById('uk-drawer-flag'),
    tierLegend: document.getElementById('tier-legend'),
    // Matrix
    matrixSearch: document.getElementById('matrix-search'),
    clearSearchBtn: document.getElementById('btn-clear-search'),
    matrixKindBtns: Array.from(document.querySelectorAll('[data-matrix-kind]')),
    pinStartSelect: document.getElementById('pin-start-select'),
    pinEndSelect: document.getElementById('pin-end-select'),
    savePinBtn: document.getElementById('btn-save-pin'),
    clearPinBtn: document.getElementById('btn-clear-pin'),
    pinToPocketBtn: document.getElementById('btn-pin-to-pocket'),
    pinStatusLine: document.getElementById('pin-status-line'),
    matrixMatchBanner: document.getElementById('matrix-match-banner'),
    matrixThead: document.getElementById('matrix-thead'),
    matrixTbody: document.getElementById('matrix-tbody'),
    // Pocket Card
    pocketTitleInput: document.getElementById('pocket-title-input'),
    pocketModeBtns: Array.from(document.querySelectorAll('[data-pocket-mode]')),
    pocketStartSelect: document.getElementById('pocket-start-select'),
    pocketEndSelect: document.getElementById('pocket-end-select'),
    pocketSystemsList: document.getElementById('pocket-systems-list'),
    printPocketBtn: document.getElementById('btn-print-pocket'),
    downloadPocketBtn: document.getElementById('btn-download-pocket'),
    downloadStatus: document.getElementById('download-status'),
    previewCardTitle: document.getElementById('preview-card-title'),
    previewRangeBadge: document.getElementById('preview-range-badge'),
    pocketThead: document.getElementById('pocket-thead'),
    pocketTbody: document.getElementById('pocket-tbody'),
    pocketCanvas: document.getElementById('pocket-canvas')
  };

  function getTierMeta(tierId) {
    return state.data.tiers.find((t) => t.id === tierId) || state.data.tiers[0];
  }

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    if (resolved === 'dark') {
      els.themeLabel.textContent = 'Light';
      els.sunIcon.hidden = false;
      els.moonIcon.hidden = true;
    } else {
      els.themeLabel.textContent = 'Dark';
      els.sunIcon.hidden = true;
      els.moonIcon.hidden = false;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, resolved);
    } catch (_) {}
  }

  function loadSavedPrefs() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      applyTheme(savedTheme || 'light');

      const savedPin = localStorage.getItem(STORAGE_KEYS.pinned);
      if (savedPin) {
        const parsed = JSON.parse(savedPin);
        if (typeof parsed.startId === 'number' && typeof parsed.endId === 'number') {
          state.pinnedRange = parsed;
          state.pocket.startId = parsed.startId;
          state.pocket.endId = parsed.endId;
        }
      } else {
        state.pinnedRange = { startId: 4, endId: 12 }; // default 5.9 - 5.11d
      }
    } catch (_) {
      applyTheme('light');
    }
  }

  function savePinnedRange(range) {
    state.pinnedRange = range;
    try {
      if (range) {
        localStorage.setItem(STORAGE_KEYS.pinned, JSON.stringify(range));
      } else {
        localStorage.removeItem(STORAGE_KEYS.pinned);
      }
    } catch (_) {}
  }

  function updateOfflineIndicator() {
    const online = navigator.onLine !== false;
    els.offlinePill.classList.toggle('is-offline', !online);
    els.offlineLabel.textContent = online ? 'Offline Ready' : 'Offline Mode';
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && /^https?:/.test(window.location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function switchView(viewName) {
    state.activeView = viewName;
    els.viewTabs.forEach((tab) => {
      const active = tab.dataset.view === viewName;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    Object.entries(els.viewPanels).forEach(([key, panel]) => {
      panel.hidden = key !== viewName;
      panel.classList.toggle('is-active', key === viewName);
    });
    if (viewName === 'matrix') {
      renderMatrix();
    } else if (viewName === 'pocket') {
      renderPocketView();
    }
  }

  function currentSourceKind() {
    if (state.mode === 'boulder') return 'boulders';
    if (state.mode === 'bridge' && state.bridgeDirection === 'boulder-to-route') return 'boulders';
    return 'routes';
  }

  function availableSourceSystems() {
    return currentSourceKind() === 'boulders' ? BOULDER_SYSTEMS : ROUTE_SYSTEMS;
  }

  function ensureValidSourceSystem() {
    const allowed = availableSourceSystems();
    if (!allowed.includes(state.sourceSystem)) {
      state.sourceSystem = allowed[0];
    }
  }

  function renderTierLegend() {
    els.tierLegend.innerHTML = state.data.tiers
      .map(
        (t) => `
      <div class="legend-item" data-tier="${t.id}">
        <span class="tier-dot" aria-hidden="true"></span>
        <div>
          <strong>${t.label}</strong>
          <span>${t.summary}</span>
        </div>
      </div>`
      )
      .join('');
  }

  function renderConverter() {
    ensureValidSourceSystem();
    const kind = currentSourceKind();
    const rows = state.data[kind];
    const idx = kind === 'boulders' ? state.boulderIndex : state.routeIndex;
    const clampedIdx = Math.max(0, Math.min(idx, rows.length - 1));
    if (kind === 'boulders') state.boulderIndex = clampedIdx;
    else state.routeIndex = clampedIdx;

    const currentRow = rows[clampedIdx];
    const tierMeta = getTierMeta(currentRow.tier);
    const sysMeta = state.data.systems[state.sourceSystem];

    // Mode UI toggles
    els.modeBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.mode === state.mode));
    const isBridge = state.mode === 'bridge';
    els.bridgeDirWrap.hidden = !isBridge;
    els.bridgeNotice.hidden = !isBridge;
    els.bridgeDirLabel.textContent =
      state.bridgeDirection === 'route-to-boulder'
        ? 'Route → Boulder Crux'
        : 'Boulder → Route Equivalent';

    // Source system pills
    const sourceChoices = availableSourceSystems();
    els.sourceSystems.innerHTML = sourceChoices
      .map((sysId) => {
        const meta = state.data.systems[sysId];
        const active = sysId === state.sourceSystem;
        return `<button type="button" class="sys-pill ${active ? 'is-active' : ''}" data-source-sys="${sysId}" role="radio" aria-checked="${active}">
          ${getFlagSVG(sysId)}
          <span>${meta.short}</span>
        </button>`;
      })
      .join('');

    els.sourceSystems.querySelectorAll('[data-source-sys]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.sourceSystem = btn.dataset.sourceSys;
        renderConverter();
      });
    });

    // Tier banner & hero card
    els.activeTierPill.setAttribute('data-tier', tierMeta.id);
    els.activeTierName.textContent = tierMeta.label;
    document.querySelector('.grade-hero-row').setAttribute('data-tier', tierMeta.id);

    els.sourceFlagLg.innerHTML = getFlagSVG(state.sourceSystem);
    els.sourceSysName.textContent = sysMeta.name;
    els.sourceSysRegion.textContent = sysMeta.region;
    els.heroGradeValue.textContent = currentRow[state.sourceSystem];

    // Stepper & Select & Slider
    els.stepDownBtn.disabled = clampedIdx <= 0;
    els.stepUpBtn.disabled = clampedIdx >= rows.length - 1;

    els.gradeSelect.innerHTML = rows
      .map((r, i) => `<option value="${i}" ${i === clampedIdx ? 'selected' : ''}>${r[state.sourceSystem]}</option>`)
      .join('');

    els.gradeSlider.min = '0';
    els.gradeSlider.max = String(rows.length - 1);
    els.gradeSlider.value = String(clampedIdx);
    els.gradeSlider.setAttribute('data-tier', tierMeta.id);
    els.sliderMinLabel.textContent = rows[0][state.sourceSystem];
    els.sliderMaxLabel.textContent = rows[rows.length - 1][state.sourceSystem];
    els.tierRangeSummary.textContent = tierMeta.summary;
    els.gradeContextNote.textContent = currentRow.note || '';

    // Synchronized Output Cards
    const cards = [];

    if (state.mode === 'roped') {
      els.syncCaption.textContent = 'Synchronized across 5 international roped systems';
      ROUTE_SYSTEMS.filter((s) => s !== state.sourceSystem).forEach((sysId) => {
        cards.push(buildGradeCardHTML(sysId, currentRow[sysId], tierMeta, currentRow, false));
      });
    } else if (state.mode === 'boulder') {
      els.syncCaption.textContent = 'Fontainebleau (UPPERCASE) ↔ Hueco V-Scale';
      BOULDER_SYSTEMS.filter((s) => s !== state.sourceSystem).forEach((sysId) => {
        cards.push(buildGradeCardHTML(sysId, currentRow[sysId], tierMeta, currentRow, false));
      });
      // Helpful approximate route crux card on the side
      cards.push({
        html: buildBridgeSummaryCard('Approx. Single-Crux Sport Equiv.', `${currentRow.approxYds} · ${currentRow.approxFrench}`, tierMeta)
      });
    } else if (state.mode === 'bridge') {
      if (state.bridgeDirection === 'route-to-boulder') {
        els.syncCaption.textContent = 'Approximate Boulder Crux Equivalent (Single Hardest Sequence)';
        const matchedBoulder = findBoulderForRoute(currentRow, state.data.boulders);
        const bTier = matchedBoulder ? getTierMeta(matchedBoulder.tier) : tierMeta;
        cards.push(buildGradeCardHTML('font', currentRow.approxFont, bTier, matchedBoulder || currentRow, true));
        cards.push(buildGradeCardHTML('vScale', currentRow.approxV, bTier, matchedBoulder || currentRow, true));
        ROUTE_SYSTEMS.filter((s) => s !== state.sourceSystem).forEach((sysId) => {
          cards.push(buildGradeCardHTML(sysId, currentRow[sysId], tierMeta, currentRow, false));
        });
      } else {
        els.syncCaption.textContent = 'Approximate Roped Route Equivalent (Sustained Single Crux)';
        const otherBoulderSys = state.sourceSystem === 'font' ? 'vScale' : 'font';
        cards.push(buildGradeCardHTML(otherBoulderSys, currentRow[otherBoulderSys], tierMeta, currentRow, false));
        const matchedRoutes = findRouteForBoulder(currentRow, state.data.routes);
        const firstR = matchedRoutes[0];
        const lastR = matchedRoutes[matchedRoutes.length - 1];
        const rangeLabel = (key) =>
          firstR[key] === lastR[key] ? firstR[key] : `${firstR[key]} – ${lastR[key]}`;
        const rTier = getTierMeta(firstR.tier);
        ROUTE_SYSTEMS.forEach((sysId) => {
          cards.push(buildGradeCardHTML(sysId, rangeLabel(sysId), rTier, firstR, true));
        });
      }
    }

    els.convertedGrid.innerHTML = cards
      .map((c) => (typeof c === 'string' ? c : c.html))
      .join('');
  }

  function buildGradeCardHTML(sysId, value, tierMeta, rowObj, isApprox) {
    const meta = state.data.systems[sysId];
    const ukExtra =
      sysId === 'ukTrad' && rowObj && rowObj.ukAdj
        ? `<div class="uk-split-note">Adj: <strong>${rowObj.ukAdj}</strong> · Tech crux: <strong>${rowObj.ukTech}</strong></div>`
        : '';
    const approxBadge = isApprox ? '<div class="uk-split-note">Approx. Crux Equivalent</div>' : '';

    return `<article class="conv-card ${isApprox ? 'is-approx' : ''}" data-tier="${tierMeta.id}">
      <div class="conv-card-head">
        <div class="conv-card-sys">
          <span class="card-flag">${getFlagSVG(sysId)}</span>
          <div>
            <div class="conv-card-name">${meta.name}</div>
            <div class="conv-card-region">${meta.region}</div>
          </div>
        </div>
      </div>
      <div class="conv-grade-row">
        <span class="conv-grade-value">${value}</span>
        <span class="conv-tier-chip"><span class="tier-dot" aria-hidden="true"></span>${tierMeta.label.split(' ')[0]}</span>
      </div>
      ${ukExtra || approxBadge}
    </article>`;
  }

  function buildBridgeSummaryCard(title, value, tierMeta) {
    return `<article class="conv-card is-approx" data-tier="${tierMeta.id}">
      <div class="conv-card-head">
        <div class="conv-card-sys">
          <span class="card-flag">${getFlagSVG('yds')}</span>
          <div>
            <div class="conv-card-name">${title}</div>
            <div class="conv-card-region">Single-crux reference (see Route ↔ Boulder tab for all systems)</div>
          </div>
        </div>
      </div>
      <div class="conv-grade-row">
        <span class="conv-grade-value" style="font-size:1.35rem">${value}</span>
        <span class="conv-tier-chip"><span class="tier-dot" aria-hidden="true"></span>Est.</span>
      </div>
    </article>`;
  }

  /* ==================== MATRIX VIEW ==================== */
  function populatePinSelects() {
    const routes = state.data.routes;
    const startVal = state.pinnedRange ? state.pinnedRange.startId : 4;
    const endVal = state.pinnedRange ? state.pinnedRange.endId : 12;

    els.pinStartSelect.innerHTML = routes
      .map((r) => `<option value="${r.id}" ${r.id === startVal ? 'selected' : ''}>${r.yds} (${r.french})</option>`)
      .join('');
    els.pinEndSelect.innerHTML = routes
      .map((r) => `<option value="${r.id}" ${r.id === endVal ? 'selected' : ''}>${r.yds} (${r.french})</option>`)
      .join('');
  }

  function updatePinStatusText() {
    if (!state.pinnedRange) {
      els.pinStatusLine.textContent = 'No working grade range pinned.';
      return;
    }
    const routes = state.data.routes;
    const lo = Math.min(state.pinnedRange.startId, state.pinnedRange.endId);
    const hi = Math.max(state.pinnedRange.startId, state.pinnedRange.endId);
    const rStart = routes[lo];
    const rEnd = routes[hi];
    els.pinStatusLine.innerHTML = `Pinned Band: <strong>${rStart.yds}–${rEnd.yds}</strong> (${rStart.french}–${rEnd.french} · ${rStart.ukTrad}–${rEnd.ukTrad} · Ewbank ${rStart.ewbank}–${rEnd.ewbank})`;
  }

  function renderMatrix() {
    els.matrixKindBtns.forEach((b) =>
      b.classList.toggle('is-active', b.dataset.matrixKind === state.matrixKind)
    );
    const isRoutes = state.matrixKind === 'routes';
    const allRows = isRoutes ? state.data.routes : state.data.boulders;
    const searchKeys = isRoutes
      ? ['yds', 'french', 'uiaa', 'ukTrad', 'ewbank', 'approxFont', 'approxV']
      : ['font', 'vScale', 'approxYds', 'approxFrench'];

    const query = state.matrixSearch.trim();
    els.clearSearchBtn.hidden = query.length === 0;
    const filtered = filterMatrixRows(allRows, query, searchKeys);

    if (query) {
      els.matrixMatchBanner.hidden = false;
      els.matrixMatchBanner.innerHTML = filtered.length
        ? `Showing <strong>${filtered.length}</strong> matching grade row${filtered.length === 1 ? '' : 's'} for <code>${escapeHtml(query)}</code>.`
        : `No grades matched <code>${escapeHtml(query)}</code>. Try e.g. <code>6b+</code>, <code>E2</code>, <code>V4</code>, or <code>5.12a</code>.`;
    } else {
      els.matrixMatchBanner.hidden = true;
    }

    if (isRoutes) {
      els.matrixThead.innerHTML = `<tr>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('yds')}</span>YDS</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('french')}</span>French</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('uiaa')}</span>UIAA</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('ukTrad')}</span>UK Trad</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('ewbank')}</span>Ewbank</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('font')}</span>~Font Crux</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('vScale')}</span>~V-Scale</span></th>
        <th>Band</th>
      </tr>`;

      const lo = state.pinnedRange ? Math.min(state.pinnedRange.startId, state.pinnedRange.endId) : -1;
      const hi = state.pinnedRange ? Math.max(state.pinnedRange.startId, state.pinnedRange.endId) : -1;

      els.matrixTbody.innerHTML = filtered
        .map((r) => {
          const tier = getTierMeta(r.tier);
          const isPinned = state.pinnedRange && r.id >= lo && r.id <= hi;
          const isMatch = Boolean(query);
          return `<tr class="matrix-row ${isPinned ? 'is-pinned' : ''} ${isMatch ? 'is-match' : ''}" data-tier="${tier.id}">
            <td>${r.yds}${isPinned ? '<span class="pin-marker">PIN</span>' : ''}</td>
            <td>${r.french}</td>
            <td>${r.uiaa}</td>
            <td>${r.ukTrad}</td>
            <td>${r.ewbank}</td>
            <td>${r.approxFont}</td>
            <td>${r.approxV}</td>
            <td class="tier-col"><span class="tier-tag"><span class="tier-dot" aria-hidden="true"></span>${tier.label.split(' ')[0]}</span></td>
          </tr>`;
        })
        .join('');
    } else {
      els.matrixThead.innerHTML = `<tr>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('font')}</span>Font (UPPERCASE)</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('vScale')}</span>V-Scale (Hueco)</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('yds')}</span>~YDS Route</span></th>
        <th><span class="th-inner"><span class="matrix-flag">${getFlagSVG('french')}</span>~French Sport</span></th>
        <th>Band</th>
      </tr>`;

      els.matrixTbody.innerHTML = filtered
        .map((b) => {
          const tier = getTierMeta(b.tier);
          const isMatch = Boolean(query);
          return `<tr class="matrix-row ${isMatch ? 'is-match' : ''}" data-tier="${tier.id}">
            <td>${b.font}</td>
            <td>${b.vScale}</td>
            <td>${b.approxYds}</td>
            <td>${b.approxFrench}</td>
            <td class="tier-col"><span class="tier-tag"><span class="tier-dot" aria-hidden="true"></span>${tier.label.split(' ')[0]}</span></td>
          </tr>`;
        })
        .join('');
    }

    updatePinStatusText();
  }

  /* ==================== POCKET CARD + CANVAS PNG ==================== */
  function syncPocketSelects() {
    const isRoutes = state.pocket.mode === 'routes';
    const rows = isRoutes ? state.data.routes : state.data.boulders;
    const primaryKey = isRoutes ? 'yds' : 'vScale';
    const altKey = isRoutes ? 'french' : 'font';

    const maxId = rows.length - 1;
    state.pocket.startId = Math.max(0, Math.min(state.pocket.startId, maxId));
    state.pocket.endId = Math.max(0, Math.min(state.pocket.endId, maxId));

    els.pocketStartSelect.innerHTML = rows
      .map((r) => `<option value="${r.id}" ${r.id === state.pocket.startId ? 'selected' : ''}>${r[primaryKey]} (${r[altKey]})</option>`)
      .join('');
    els.pocketEndSelect.innerHTML = rows
      .map((r) => `<option value="${r.id}" ${r.id === state.pocket.endId ? 'selected' : ''}>${r[primaryKey]} (${r[altKey]})</option>`)
      .join('');

    const availableSystems = isRoutes ? ALL_SYSTEMS : ['font', 'vScale'];
    // Keep sensible selection when switching discipline
    state.pocket.systems = state.pocket.systems.filter((s) => availableSystems.includes(s));
    if (!state.pocket.systems.length) {
      state.pocket.systems = isRoutes ? [...ROUTE_SYSTEMS] : ['font', 'vScale'];
    }

    els.pocketSystemsList.innerHTML = availableSystems
      .map((sysId) => {
        const meta = state.data.systems[sysId];
        const checked = state.pocket.systems.includes(sysId);
        return `<label class="check-chip">
          <input type="checkbox" value="${sysId}" ${checked ? 'checked' : ''}>
          <span>${meta.short}</span>
        </label>`;
      })
      .join('');

    els.pocketSystemsList.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const checkedVals = Array.from(els.pocketSystemsList.querySelectorAll('input:checked')).map((el) => el.value);
        if (!checkedVals.length) {
          cb.checked = true;
          return;
        }
        state.pocket.systems = checkedVals;
        renderPocketPreview();
      });
    });
  }

  function getPocketRows() {
    const isRoutes = state.pocket.mode === 'routes';
    const rows = isRoutes ? state.data.routes : state.data.boulders;
    return getPinnedSlice(rows, state.pocket.startId, state.pocket.endId);
  }

  function renderPocketView() {
    els.pocketModeBtns.forEach((b) =>
      b.classList.toggle('is-active', b.dataset.pocketMode === state.pocket.mode)
    );
    syncPocketSelects();
    renderPocketPreview();
  }

  function getPocketCellVal(row, sysId, isRoutes) {
    if (!isRoutes) return row[sysId];
    if (sysId === 'font') return row.approxFont;
    if (sysId === 'vScale') return row.approxV;
    return row[sysId];
  }

  function renderPocketPreview() {
    const isRoutes = state.pocket.mode === 'routes';
    const slice = getPocketRows();
    const cols = state.pocket.systems;

    els.previewCardTitle.textContent = state.pocket.title.trim() || 'Crag Grade Pocket Card';
    if (slice.length) {
      const first = slice[0];
      const last = slice[slice.length - 1];
      const key = isRoutes ? 'yds' : 'font';
      els.previewRangeBadge.textContent =
        first[key] === last[key] ? first[key] : `${first[key]} – ${last[key]}`;
    } else {
      els.previewRangeBadge.textContent = '—';
    }

    els.pocketThead.innerHTML = `<tr>
      <th>Band</th>
      ${cols
        .map((sysId) => {
          const meta = state.data.systems[sysId];
          const label = isRoutes && (sysId === 'font' || sysId === 'vScale') ? `~${meta.short}` : meta.short;
          return `<th><span class="th-inner"><span class="pocket-flag">${getFlagSVG(sysId)}</span>${label}</span></th>`;
        })
        .join('')}
    </tr>`;

    els.pocketTbody.innerHTML = slice
      .map((r) => {
        const tier = getTierMeta(r.tier);
        return `<tr>
          <td><span class="pocket-tier-cell"><span class="pocket-tier-dot" style="background:${tier.light}"></span>${tier.label.split(' ')[0]}</span></td>
          ${cols.map((sysId) => `<td>${getPocketCellVal(r, sysId, isRoutes)}</td>`).join('')}
        </tr>`;
      })
      .join('');
  }

  function drawFlagOnCanvas(ctx, sysId, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.clip();

    if (sysId === 'yds' || sysId === 'vScale') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#B22234';
      const stripeH = h / 7;
      for (let i = 0; i < 7; i += 2) {
        ctx.fillRect(x, y + i * stripeH, w, stripeH);
      }
      ctx.fillStyle = '#3C3B6E';
      ctx.fillRect(x, y, w * 0.45, h * 0.55);
      if (sysId === 'vScale') {
        ctx.fillStyle = '#9A3412';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.52, y + h);
        ctx.lineTo(x + w * 0.65, y + h * 0.52);
        ctx.lineTo(x + w * 0.86, y + h * 0.48);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (sysId === 'french' || sysId === 'font') {
      ctx.fillStyle = '#0055A4';
      ctx.fillRect(x, y, w / 3, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w / 3, y, w / 3, h);
      ctx.fillStyle = '#EF4135';
      ctx.fillRect(x + (w * 2) / 3, y, w / 3, h);
      if (sysId === 'font') {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.2, y + h);
        ctx.lineTo(x + w * 0.35, y + h * 0.52);
        ctx.lineTo(x + w * 0.68, y + h * 0.48);
        ctx.lineTo(x + w * 0.82, y + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (sysId === 'uiaa') {
      ctx.fillStyle = '#DD0000';
      ctx.fillRect(x, y, w, h * 0.25);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x, y + h * 0.25, w, h * 0.25);
      ctx.fillStyle = '#FFCE00';
      ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.1, y + h);
      ctx.lineTo(x + w * 0.45, y + h * 0.35);
      ctx.lineTo(x + w * 0.65, y + h * 0.68);
      ctx.lineTo(x + w * 0.78, y + h * 0.45);
      ctx.lineTo(x + w * 0.95, y + h);
      ctx.closePath();
      ctx.fill();
    } else if (sysId === 'ukTrad') {
      ctx.fillStyle = '#012169';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + h);
      ctx.moveTo(x + w, y);
      ctx.lineTo(x, y + h);
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w * 0.39, y, w * 0.22, h);
      ctx.fillRect(x, y + h * 0.36, w, h * 0.28);
      ctx.fillStyle = '#C8102E';
      ctx.fillRect(x + w * 0.43, y, w * 0.14, h);
      ctx.fillRect(x, y + h * 0.41, w, h * 0.18);
    } else if (sysId === 'ewbank') {
      ctx.fillStyle = '#00247D';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x + w * 0.17, y, w * 0.1, h * 0.48);
      ctx.fillRect(x, y + h * 0.18, w * 0.44, h * 0.12);
      ctx.fillStyle = '#CC142B';
      ctx.fillRect(x + w * 0.19, y, w * 0.06, h * 0.48);
      ctx.fillRect(x, y + h * 0.21, w * 0.44, h * 0.06);
      ctx.fillStyle = '#FFFFFF';
      [
        [0.75, 0.24],
        [0.64, 0.46],
        [0.86, 0.42],
        [0.75, 0.72]
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(x + w * sx, y + h * sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.restore();
    ctx.strokeStyle = 'rgba(23, 32, 46, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
  }

  function renderPocketCanvas() {
    const canvas = els.pocketCanvas;
    const ctx = canvas.getContext('2d');
    const W = 1080;
    const H = 1920;

    // Outer Dark Slate Frame for Phone Lock-Screen Readability
    ctx.fillStyle = '#141B26';
    ctx.fillRect(0, 0, W, H);

    // Subtle Topographic Background Rings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 2;
    for (let r = 220; r <= 1200; r += 110) {
      ctx.beginPath();
      ctx.ellipse(W * 0.85, H * 0.16, r, r * 0.65, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp Topo Paper Card Surface
    const pad = 48;
    const cardX = pad;
    const cardY = 64;
    const cardW = W - pad * 2;
    const cardH = H - 128;

    ctx.fillStyle = '#FAF8F3';
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 28);
    ctx.fill();
    ctx.strokeStyle = '#D5CFC2';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Header inside Card
    const innerX = cardX + 42;
    const innerW = cardW - 84;
    let curY = cardY + 54;

    // Mountain badge
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(innerX, curY, 64, 64, 14);
    ctx.fill();
    ctx.fillStyle = '#FAF8F3';
    ctx.beginPath();
    ctx.moveTo(innerX + 10, curY + 50);
    ctx.lineTo(innerX + 27, curY + 18);
    ctx.lineTo(innerX + 38, curY + 36);
    ctx.lineTo(innerX + 45, curY + 25);
    ctx.lineTo(innerX + 55, curY + 50);
    ctx.closePath();
    ctx.fill();

    // Title & Subtitle
    const title = (state.pocket.title || 'Crag Grade Pocket Card').trim();
    const isRoutes = state.pocket.mode === 'routes';
    const slice = getPocketRows();
    const cols = state.pocket.systems;

    // Range badge top right
    const key = isRoutes ? 'yds' : 'font';
    const rangeTxt = slice.length
      ? slice[0][key] === slice[slice.length - 1][key]
        ? slice[0][key]
        : `${slice[0][key]} – ${slice[slice.length - 1][key]}`
      : '—';

    ctx.font = '800 25px "SFMono-Regular", Consolas, monospace';
    const badgeW = Math.max(150, ctx.measureText(rangeTxt).width + 44);
    const badgeX = innerX + innerW - badgeW;
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(badgeX, curY + 6, badgeW, 50, 25);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(rangeTxt, badgeX + badgeW / 2, curY + 40);
    ctx.textAlign = 'left';

    const maxTitleW = Math.max(200, badgeX - (innerX + 82) - 20);
    ctx.fillStyle = '#17202E';
    ctx.font = '800 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(title.slice(0, 30), innerX + 82, curY + 31, maxTitleW);

    ctx.fillStyle = '#4B5668';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('WORLD GRADE CONVERTER · IRCRA CONSENSUS', innerX + 82, curY + 61, maxTitleW);

    curY += 94;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(innerX, curY, innerW, 4);
    curY += 22;

    // Table Layout Geometry
    const footerReserve = 128;
    const tableBottom = cardY + cardH - footerReserve;
    const headerRowH = 74;
    const availRowsH = tableBottom - curY - headerRowH;
    const rowCount = Math.max(1, slice.length);
    const rowH = Math.min(92, Math.max(38, Math.floor(availRowsH / rowCount)));

    const bandColW = 186;
    const dataColW = (innerW - bandColW) / cols.length;

    // Header Row Background
    ctx.fillStyle = '#EDEAE2';
    ctx.fillRect(innerX, curY, innerW, headerRowH);
    ctx.strokeStyle = '#B6AFA0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, curY + headerRowH);
    ctx.lineTo(innerX + innerW, curY + headerRowH);
    ctx.stroke();

    ctx.fillStyle = '#17202E';
    ctx.font = '800 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('BAND', innerX + 12, curY + 45);

    cols.forEach((sysId, i) => {
      const colX = innerX + bandColW + i * dataColW;
      const flagW = 36;
      const flagH = 24;
      drawFlagOnCanvas(ctx, sysId, colX + 8, curY + 12, flagW, flagH);
      const label =
        isRoutes && (sysId === 'font' || sysId === 'vScale')
          ? `~${state.data.systems[sysId].short}`
          : state.data.systems[sysId].short;
      ctx.fillStyle = '#17202E';
      ctx.font = cols.length >= 6
        ? '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
        : '800 21px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(label, colX + 8, curY + 60);
    });

    curY += headerRowH;

    // Data Rows
    const fontSize = cols.length >= 6
      ? (rowH >= 56 ? 21 : 18)
      : (rowH >= 68 ? 27 : rowH >= 48 ? 23 : 19);
    slice.forEach((r, idx) => {
      const tier = getTierMeta(r.tier);
      const yTop = curY + idx * rowH;

      // Subtle alternating light tint using tier background on even rows
      ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : tier.lightBg;
      ctx.fillRect(innerX, yTop, innerW, rowH);

      ctx.strokeStyle = '#E2DDD2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, yTop + rowH);
      ctx.lineTo(innerX + innerW, yTop + rowH);
      ctx.stroke();

      // Tier dot + compact Title Case label inside 186px bandColW
      const cy = yTop + rowH / 2;
      ctx.fillStyle = tier.light;
      ctx.beginPath();
      ctx.arc(innerX + 18, cy, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = tier.light;
      ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText(tier.label.split(' ')[0], innerX + 34, cy + 6, bandColW - 46);

      // Grade Values
      ctx.fillStyle = '#17202E';
      ctx.font = `800 ${fontSize}px "SFMono-Regular", Consolas, monospace`;
      cols.forEach((sysId, i) => {
        const colX = innerX + bandColW + i * dataColW;
        const val = String(getPocketCellVal(r, sysId, isRoutes));
        ctx.fillText(val, colX + 8, cy + fontSize * 0.34, dataColW - 14);
      });
    });

    // Draw compact Difficulty Tiers reference box if ample whitespace remains below table
    const tableEndY = curY + slice.length * rowH;
    const spaceAboveFooter = tableBottom - tableEndY;
    if (spaceAboveFooter >= 230) {
      const boxY = tableBottom - 208;
      const boxH = 188;
      ctx.fillStyle = '#F2EFE7';
      ctx.beginPath();
      ctx.roundRect(innerX, boxY, innerW, boxH, 16);
      ctx.fill();
      ctx.strokeStyle = '#D5CFC2';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#17202E';
      ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillText('COLOR-CODED DIFFICULTY BANDS', innerX + 20, boxY + 34);

      const colW2 = (innerW - 40) / 2;
      state.data.tiers.forEach((t, ti) => {
        const cIdx = ti % 2;
        const rIdx = Math.floor(ti / 2);
        const tx = innerX + 20 + cIdx * colW2;
        const ty = boxY + 68 + rIdx * 42;
        ctx.fillStyle = t.light;
        ctx.beginPath();
        ctx.arc(tx + 8, ty - 5, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.fillText(t.label, tx + 24, ty);
        ctx.fillStyle = '#4B5668';
        ctx.font = '600 16px "SFMono-Regular", Consolas, monospace';
        ctx.fillText(t.summary, tx + 24, ty + 20);
      });
    }

    // Footer Notes inside Card
    const footY = cardY + cardH - 86;
    ctx.strokeStyle = '#D5CFC2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerX, footY - 22);
    ctx.lineTo(innerX + innerW, footY - 22);
    ctx.stroke();

    ctx.fillStyle = '#4B5668';
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('Font UPPERCASE (7A) = Boulder  ·  French lowercase (7a) = Sport Route', innerX, footY + 6);
    ctx.fillText('UK Trad: Adjectival (overall commitment/danger) + Technical (hardest move)', innerX, footY + 38);

    return canvas;
  }

  function downloadPocketPNG() {
    const canvas = renderPocketCanvas();
    canvas.toBlob((blob) => {
      if (!blob) {
        els.downloadStatus.textContent = 'Could not generate PNG image.';
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'world-climbing-grade-pocket-card.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      els.downloadStatus.textContent = 'Downloaded 1080×1920 Pocket Card PNG for offline phone use.';
    }, 'image/png');
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ==================== EVENT WIRING & INIT ==================== */
  function bindEvents() {
    els.themeBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });

    els.jumpPocketBtn.addEventListener('click', () => switchView('pocket'));

    els.viewTabs.forEach((tab) => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    els.modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.mode;
        renderConverter();
      });
    });

    els.bridgeDirBtn.addEventListener('click', () => {
      state.bridgeDirection =
        state.bridgeDirection === 'route-to-boulder' ? 'boulder-to-route' : 'route-to-boulder';
      renderConverter();
    });

    els.stepDownBtn.addEventListener('click', () => {
      if (currentSourceKind() === 'boulders') {
        state.boulderIndex = Math.max(0, state.boulderIndex - 1);
      } else {
        state.routeIndex = Math.max(0, state.routeIndex - 1);
      }
      renderConverter();
    });

    els.stepUpBtn.addEventListener('click', () => {
      if (currentSourceKind() === 'boulders') {
        state.boulderIndex = Math.min(state.data.boulders.length - 1, state.boulderIndex + 1);
      } else {
        state.routeIndex = Math.min(state.data.routes.length - 1, state.routeIndex + 1);
      }
      renderConverter();
    });

    els.gradeSelect.addEventListener('change', (e) => {
      const val = Number(e.target.value);
      if (currentSourceKind() === 'boulders') state.boulderIndex = val;
      else state.routeIndex = val;
      renderConverter();
    });

    els.gradeSlider.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (currentSourceKind() === 'boulders') state.boulderIndex = val;
      else state.routeIndex = val;
      renderConverter();
    });

    // Matrix events
    els.matrixSearch.addEventListener('input', (e) => {
      state.matrixSearch = e.target.value;
      renderMatrix();
    });

    els.clearSearchBtn.addEventListener('click', () => {
      state.matrixSearch = '';
      els.matrixSearch.value = '';
      renderMatrix();
    });

    els.matrixKindBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.matrixKind = btn.dataset.matrixKind;
        renderMatrix();
      });
    });

    els.savePinBtn.addEventListener('click', () => {
      const s = Number(els.pinStartSelect.value);
      const e = Number(els.pinEndSelect.value);
      const lo = Math.min(s, e);
      const hi = Math.max(s, e);
      savePinnedRange({ startId: lo, endId: hi });
      state.pocket.mode = 'routes';
      state.pocket.startId = lo;
      state.pocket.endId = hi;
      renderMatrix();
    });

    els.clearPinBtn.addEventListener('click', () => {
      savePinnedRange(null);
      renderMatrix();
    });

    els.pinToPocketBtn.addEventListener('click', () => {
      if (state.pinnedRange) {
        state.pocket.mode = 'routes';
        state.pocket.startId = state.pinnedRange.startId;
        state.pocket.endId = state.pinnedRange.endId;
      }
      switchView('pocket');
    });

    // Pocket Card events
    els.pocketTitleInput.addEventListener('input', (e) => {
      state.pocket.title = e.target.value;
      renderPocketPreview();
    });

    els.pocketModeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pocket.mode = btn.dataset.pocketMode;
        if (state.pocket.mode === 'boulders') {
          state.pocket.startId = 4; // 6A / V2
          state.pocket.endId = 14; // 7C / V9
        } else if (state.pinnedRange) {
          state.pocket.startId = state.pinnedRange.startId;
          state.pocket.endId = state.pinnedRange.endId;
        }
        renderPocketView();
      });
    });

    els.pocketStartSelect.addEventListener('change', (e) => {
      state.pocket.startId = Number(e.target.value);
      renderPocketPreview();
    });

    els.pocketEndSelect.addEventListener('change', (e) => {
      state.pocket.endId = Number(e.target.value);
      renderPocketPreview();
    });

    els.printPocketBtn.addEventListener('click', () => {
      window.print();
    });

    els.downloadPocketBtn.addEventListener('click', downloadPocketPNG);

    window.addEventListener('online', updateOfflineIndicator);
    window.addEventListener('offline', updateOfflineIndicator);
  }

  async function init() {
    loadSavedPrefs();
    updateOfflineIndicator();
    registerServiceWorker();

    els.fontCalloutFlag.innerHTML = getFlagSVG('font');
    els.ukDrawerFlag.innerHTML = getFlagSVG('ukTrad');

    try {
      const resp = await fetch('./grades.json');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      state.data = await resp.json();
    } catch (err) {
      els.loadError.hidden = false;
      return;
    }

    bindEvents();
    renderTierLegend();
    populatePinSelects();
    renderConverter();
    renderMatrix();
    renderPocketView();
  }

  document.addEventListener('DOMContentLoaded', init);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    filterMatrixRows,
    getPinnedSlice,
    findBoulderForRoute,
    findRouteForBoulder
  };
}
