/* ==========================================================================
   Crag Karma & Rope-Tax Calculator — Rules & St. George Crew Data
   CART-04 · KARMA-UT · The St. George Crag Addicts
   ========================================================================== */

window.CRAG_KARMA_DATA = {
  appCode: "CART-04 · KARMA-UT",
  title: "Crag Karma & Rope-Tax Calculator",
  clubBadge: "The St. George Crag Addicts",
  shareBaseUrl: "https://dithyrambnz.github.io/Tyrant-Quiz/crag-karma/",

  rules: {
    rope: { key: "rope", label: "Brought Rope", short: "70M ROPE", pts: 3 },
    draws: { key: "draws", label: "Brought Quickdraws", short: "DRAWS", pts: 2 },
    ropeGun: { key: "ropeGun", label: "Led 5.11+ Pitch", short: "5.11+ LEAD", pts: 3 },
    belay3: { key: "belay3", label: "Belayed 3+ Pitches", short: "3+ BELAYS", pts: 2 },
    late: { key: "late", label: "Arrived Late", short: "LATE", pts: -1 },
    dog: { key: "dogs", label: "Crag Dog", short: "DOG", ptsPerUnit: -1, max: 4 },
    sardinePeace: {
      key: "sardinePeace",
      label: "Doc Sardine-Peace Penalty",
      short: "SARDINE PENALTY",
      pts: -2
    }
  },

  quickNames: ["Doc", "Rhys", "Vero", "Dave", "Brad", "Steve"],

  cragPresets: [
    "Chuckawalla Wall",
    "Black Rocks",
    "Prophesy Wall",
    "Snow Canyon"
  ],

  sampleCrew: [
    {
      id: "demo_rhys",
      name: "Rhys",
      rope: true,
      draws: true,
      ropeGun: true,
      belay3: true,
      late: false,
      dogs: 0,
      sardinePeace: false
    },
    {
      id: "demo_doc",
      name: "Doc",
      rope: true,
      draws: false,
      ropeGun: false,
      belay3: true,
      late: false,
      dogs: 0,
      sardinePeace: true
    },
    {
      id: "demo_vero",
      name: "Vero",
      rope: false,
      draws: true,
      ropeGun: false,
      belay3: false,
      late: true,
      dogs: 1,
      sardinePeace: false
    },
    {
      id: "demo_brad",
      name: "Brad",
      rope: false,
      draws: false,
      ropeGun: false,
      belay3: false,
      late: true,
      dogs: 2,
      sardinePeace: false
    }
  ]
};
