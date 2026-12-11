/* ==========================================================================
   Crag Clock & Ghost-o-Meter — Milestones, Statuses & Character Traits
   CART-05 · CLOCK-UT · The St. George Crag Addicts
   ========================================================================== */

window.CRAG_CLOCK_DATA = {
  appCode: "CART-05 · CLOCK-UT",
  title: "Crag Clock & Ghost-o-Meter",
  clubBadge: "The St. George Crag Addicts",
  shareBaseUrl: "https://dithyrambnz.github.io/Tyrant-Quiz/crag-clock/",

  milestones: [
    {
      id: "early",
      label: "Early Crew Rope-Up",
      shortLabel: "Early Crew",
      hour: 7,
      minute: 0,
      timeText: "7:00 AM",
      color: "#5CC8FF",
      isAlarm: false
    },
    {
      id: "fasting",
      label: "Doc's Fasting Window Ends / Sardine Alarm",
      shortLabel: "Sardine Alarm",
      hour: 11,
      minute: 30,
      timeText: "11:30 AM",
      color: "#F59E0B",
      isAlarm: true
    },
    {
      id: "late",
      label: "Late Crew Arrival",
      shortLabel: "Late Crew",
      hour: 12,
      minute: 0,
      timeText: "12:00 PM",
      color: "#F04444",
      isAlarm: false
    }
  ],

  statuses: [
    {
      key: "posted",
      label: "Posted in WhatsApp",
      short: "POSTED",
      weight: 100,
      color: "#6CC47E"
    },
    {
      key: "dm",
      label: "DM'd Only",
      short: "DM ONLY",
      weight: 60,
      color: "#5CC8FF"
    },
    {
      key: "read",
      label: "Left on Read",
      short: "ON READ",
      weight: 20,
      color: "#F59E0B"
    },
    {
      key: "ghost",
      label: "Ghost (Never Replied, Still Showed Up)",
      short: "GHOST",
      weight: 0,
      color: "#F04444"
    }
  ],

  traits: [
    {
      id: "v7_panic",
      label: "V7 Boulderer (5.9 TR Panic)",
      short: "V7 / 5.9 TR PANIC",
      desc: "Boulderer only — crushes V7, freaks out on a top-rope 5.9 route"
    },
    {
      id: "gear_turtle",
      label: "30m Gear Turtle",
      short: "30M GEAR TURTLE",
      desc: "Slow turtle who spends 30 min sorting gear while everyone else climbs"
    },
    {
      id: "slow_hiker",
      label: "Slow Approach Hiker",
      short: "SLOW HIKER",
      desc: "Slow hiking to the crag while the crew finishes warmups"
    },
    {
      id: "wife_needs_x",
      label: "Wife Needs 'X' Bailout",
      short: "WIFE NEEDS 'X'",
      desc: "Dude, can't climb today because my wife needs 'X'"
    },
    {
      id: "zion_bigwall",
      label: "Zion Big-Wall Only",
      short: "ZION BIG WALL",
      desc: "Just wants to climb a giant big wall in Zion on the weekend"
    },
    {
      id: "sardine_doc",
      label: "Noon Sardine Alarm",
      short: "SARDINE ALARM",
      desc: "Breaks fast at 11:30 AM with sardines & deep-time lectures"
    }
  ],

  locations: [
    "Chuckawalla Wall",
    "Snow Canyon",
    "Zion — Big Wall",
    "Black Rocks",
    "Indoor Gym (Contact)"
  ],

  quickNames: ["Doc", "Rhys", "Vero", "Dave", "Brad", "Steve"],

  sampleCrew: [
    {
      id: "clk_doc",
      name: "Doc",
      status: "posted",
      traits: ["sardine_doc"]
    },
    {
      id: "clk_rhys",
      name: "Rhys",
      status: "posted",
      traits: ["zion_bigwall"]
    },
    {
      id: "clk_vero",
      name: "Vero",
      status: "dm",
      traits: ["gear_turtle", "slow_hiker"]
    },
    {
      id: "clk_brad",
      name: "Brad",
      status: "read",
      traits: ["wife_needs_x"]
    },
    {
      id: "clk_dave",
      name: "Dave",
      status: "ghost",
      traits: ["v7_panic"]
    }
  ]
};
