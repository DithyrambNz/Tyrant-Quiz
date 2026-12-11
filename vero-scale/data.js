/* ==========================================================================
   The Vero Scale — Cartridge Data (CART-02 · VERO-UT)
   St. George, Utah Climbing Assist & Rope-Debt Telemetry
   ========================================================================== */

window.VERO_SCALE_DATA = {
  appCode: "CART-02 · VERO-UT",
  title: "The Vero Scale",
  clubBadge: "The St. George Crag Addicts",
  shareBaseUrl: "https://dithyrambnz.github.io/Tyrant-Quiz/vero-scale/",

  levels: [
    {
      value: 0,
      code: "VERO-0",
      title: "Free Climbing",
      shortTitle: "FREE",
      tagline: "Pure grace, zero rope tension.",
      color: "#6CC47E",
      survivalLabel: "UNBOTHERED · SIPPING COFFEE",
      survivalPct: 100,
      badge: "PURE FREE SEND",
      defaultNote:
        "Clean clip-to-chains ascent. Belayer didn't even have to put down their lukewarm coffee.",
      needleAngle: -67.5
    },
    {
      value: 1,
      code: "VERO-1",
      title: "Comfortable Assist",
      shortTitle: "ASSIST",
      tagline: "Polite tension check.",
      color: "#5CC8FF",
      survivalLabel: "MILDLY ENGAGED · LEANING BACK",
      survivalPct: 76,
      badge: "POLITE TENSION",
      defaultNote:
        "Just a dignified 'watch me here' tension check. Nobody's ego or brake hand was harmed.",
      needleAngle: -22.5
    },
    {
      value: 2,
      code: "VERO-2",
      title: "Hard Assist",
      shortTitle: "TRENCH",
      tagline: "Belayer's heels digging trenches in the dirt.",
      color: "#F59E0B",
      survivalLabel: "HEELS DUG IN · SANDSTONE TRENCH",
      survivalPct: 42,
      badge: "DIRT TRENCHED",
      defaultNote:
        "Belayer carved two fresh red-dirt ruts at the base while hauling slack like a medieval trebuchet.",
      needleAngle: 22.5
    },
    {
      value: 3,
      code: "VERO-3",
      title: "Full Sit-Down",
      shortTitle: "SIT-DOWN",
      tagline: "Belayer literally sitting on the brake strand.",
      color: "#F04444",
      survivalLabel: "CRITICAL · HUMAN WINCH ENGAGED",
      survivalPct: 14,
      badge: "BRAKE-STRAND SIT",
      defaultNote:
        "Full-body counterweight achieved. Belayer is seated in the cactus patch hoisting climber skyward.",
      needleAngle: 67.5
    }
  ],

  ropeStatuses: {
    yes: {
      key: "yes",
      brought: true,
      label: "Yes — Brought Their Own Rope",
      shortLabel: "Own Rope",
      stampWord: "OWN ROPE CERTIFIED",
      stampCode: "ZERO MOOCH DEBT",
      color: "#6CC47E"
    },
    no: {
      key: "no",
      brought: false,
      label: "No — Keeping It Fresh",
      shortLabel: "Keeping It Fresh",
      stampWord: "KEEPING IT FRESH",
      stampCode: "ROPE MOOCH TAX",
      color: "#F04444"
    }
  },

  routePresets: [
    { route: "Chuckawalla Warmup", grade: "5.10c" },
    { route: "Prophesy Wall", grade: "5.11b" },
    { route: "Black Rocks", grade: "5.9" },
    { route: "Snow Canyon Slab", grade: "5.10d" }
  ],

  sessionVerdicts: [
    { maxAvg: 0.5, label: "Pure St. George Ethics", color: "#6CC47E" },
    { maxAvg: 1.25, label: "Polite Tension Society", color: "#5CC8FF" },
    { maxAvg: 2.15, label: "Active Dirt-Trenching Crew", color: "#F59E0B" },
    { maxAvg: 3.01, label: "Full Sit-Down Winch Collective", color: "#F04444" }
  ]
};
