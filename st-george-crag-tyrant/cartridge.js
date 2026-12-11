/* ==========================================================================
   St. George Crag Tyrant — Cartridge Data (CART-01 · STG-UT)
   "Is Your Climbing Partner a Crag Tyrant? (or a Dick)"
   ========================================================================== */

window.CRAG_TYRANT_CARTRIDGE = {
  id: "st-george-crag-tyrant",
  cartCode: "CART-01 · STG-UT",
  title: "Is Your Climbing Partner a Crag Tyrant? (or a Dick)",
  shortTitle: "St. George Crag Tyrant",
  clubBadge: "The St. George Crag Addicts",
  subtitle:
    "A 10-question retro crag audit for St. George sandstone partners — measure rope-hoarding, noon sardines, WhatsApp ghosting, and belay-ledge despotism.",
  presets: ["Rope-Gun Dave", "11:30 AM Brad", "The Sardine Guy", "My Partner"],
  shareBaseUrl: "https://dithyrambnz.github.io/Tyrant-Quiz/st-george-crag-tyrant/",
  youtubeUrl: "https://www.youtube.com/@PortraitOfATyrant",
  substackUrl: "https://dithyramb1.substack.com/",

  axes: [
    { id: "gear", label: "Gear Mooch", short: "GEAR", color: "#F59E0B" },
    { id: "time", label: "Time Tyrant", short: "TIME", color: "#5CC8FF" },
    { id: "chaos", label: "Crag Chaos", short: "CHAOS", color: "#E8923A" },
    { id: "ego", label: "Ego / Banter", short: "EGO", color: "#F04444" }
  ],

  questions: [
    {
      id: "q1",
      tag: "The Rope Tax",
      prompt: "Who hauled the 70m rope up the red-rock approach today?",
      cragNote:
        "St. George sandstone eats rope sheaths for breakfast. Refusing to uncoil your 'mint-condition' cord while someone else's takes every red-dirt whipper is classic resource extraction.",
      options: [
        {
          key: "A",
          text: "They carried their own 70m, flaked it on a tarp, and offered to split draws.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "They 'forgot' their rope in the trunk, so yours took every St. George whipper.",
          tyranny: 2,
          axes: { gear: 3, time: 0, chaos: 1, ego: 1 }
        },
        {
          key: "C",
          text: "They refused to bring theirs because they are 'keeping it in mint condition.'",
          tyranny: 3,
          axes: { gear: 4, time: 0, chaos: 1, ego: 2 },
          flags: ["mint_hoarder"]
        },
        {
          key: "D",
          text: "They brought a shiny 80m, left it zipped in the bag, and dragged your frayed 60m through the dirt.",
          tyranny: 4,
          axes: { gear: 4, time: 1, chaos: 1, ego: 3 },
          flags: ["mint_hoarder"]
        }
      ]
    },
    {
      id: "q2",
      tag: "Trailhead O'Clock",
      prompt: "What time did your partner actually materialize at the trailhead?",
      cragNote:
        "In southern Utah, shade windows are sacred law. Showing up at 6:30 AM makes you a martyr; showing up at 11:30 AM turns every sandstone jug into a frying pan.",
      options: [
        {
          key: "A",
          text: "Right on schedule, caffeinated, with two liters of water and zero drama.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "6:30 AM sharp — then spent 45 minutes lecturing you for being 'late' at 6:34.",
          tyranny: 2,
          axes: { gear: 0, time: 3, chaos: 1, ego: 2 }
        },
        {
          key: "C",
          text: "10:15 AM after a 'quick iced matcha stop,' asking why nobody has hung the warmup yet.",
          tyranny: 3,
          axes: { gear: 1, time: 3, chaos: 1, ego: 1 }
        },
        {
          key: "D",
          text: "11:30 AM in direct midday sun, immediately demanding you hike 40 minutes to a 'shadier wall.'",
          tyranny: 4,
          axes: { gear: 1, time: 4, chaos: 2, ego: 3 }
        }
      ]
    },
    {
      id: "q3",
      tag: "WhatsApp Black Hole",
      prompt: "How did they handle coordination in the St. George WhatsApp group?",
      cragNote:
        "Ignoring the group chat all week only to appear behind a cactus at the base of the cliff is known locally as Quantum Belay Ghosting.",
      options: [
        {
          key: "A",
          text: "Replied within 20 minutes, confirmed crag, time, and who has the stick clip.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Left 14 messages on read, then dropped one cryptic thumbs-up emoji at 10:48 PM.",
          tyranny: 2,
          axes: { gear: 0, time: 2, chaos: 1, ego: 1 }
        },
        {
          key: "C",
          text: "Never replied once in WhatsApp — just materialized at the base like a desert mirage.",
          tyranny: 3,
          axes: { gear: 1, time: 4, chaos: 2, ego: 1 },
          flags: ["whatsapp_ghost"]
        },
        {
          key: "D",
          text: "Ghosted the chat for three days, then hijacked the morning thread at 6:00 AM to veto everyone's crag.",
          tyranny: 4,
          axes: { gear: 0, time: 4, chaos: 2, ego: 3 },
          flags: ["whatsapp_ghost"]
        }
      ]
    },
    {
      id: "q4",
      tag: "Crag Dog Diplomacy",
      prompt: "What is their stance on crag dogs beneath the cliff?",
      cragNote:
        "The St. George crag dog debate has ended more partnerships than sketchy anchor bolts. Double-standard dog owners are the apex predators of crag chaos.",
      options: [
        {
          key: "A",
          text: "Chill either way — keeps gear tidy and respects leash/trail etiquette.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Brought an unhinged off-leash crag dog that ate your sandwich and tangled three ropes.",
          tyranny: 3,
          axes: { gear: 0, time: 1, chaos: 4, ego: 1 }
        },
        {
          key: "C",
          text: "Hates dogs at the crag and delivered a 15-minute sermon on 'canine acoustic pollution.'",
          tyranny: 3,
          axes: { gear: 0, time: 1, chaos: 3, ego: 2 }
        },
        {
          key: "D",
          text: "Hates everyone else's dogs while their own Australian Shepherd barks nonstop at every crux.",
          tyranny: 4,
          axes: { gear: 0, time: 1, chaos: 4, ego: 3 }
        }
      ]
    },
    {
      id: "q5",
      tag: "High Noon Sardines",
      prompt: "It's 12:15 PM at the belay ledge. What comes out of their backpack?",
      cragNote:
        "Opening oily tinned fish at noon while waxing philosophical about deep geological time and empire collapse turns a belay stance into a humid lecture hall.",
      options: [
        {
          key: "A",
          text: "A quiet PB&J, extra electrolyte tabs, and zero olfactory terrorism.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Dry energy bars they loudly crunch into your open chalk bag while spraying beta.",
          tyranny: 2,
          axes: { gear: 0, time: 0, chaos: 2, ego: 2 }
        },
        {
          key: "C",
          text: "A tin of sardines/tuna at noon — cracked open while lecturing on Stoicism and deep geological time.",
          tyranny: 3,
          axes: { gear: 0, time: 1, chaos: 4, ego: 3 },
          flags: ["sardine_philosopher"]
        },
        {
          key: "D",
          text: "Smelly oil-packed tuna AND they mooched half your trail mix while explaining Plato's Cave.",
          tyranny: 4,
          axes: { gear: 2, time: 1, chaos: 4, ego: 3 },
          flags: ["sardine_philosopher"]
        }
      ]
    },
    {
      id: "q6",
      tag: "Draws & Mockney Rage",
      prompt: "How do quickdraw counts and mid-climb banter go with this person?",
      cragNote:
        "If someone inspects carabiner gates like a customs officer and loses their mind the moment anyone says 'proper mint, innit,' you are in a high-ego danger zone.",
      options: [
        {
          key: "A",
          text: "Easygoing about gear swaps and laughs along at terrible accents and belay jokes.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Does a forensic carabiner inventory after every pitch like a TSA agent.",
          tyranny: 2,
          axes: { gear: 2, time: 1, chaos: 1, ego: 1 }
        },
        {
          key: "C",
          text: "Argued for ten minutes over whose draws went on the route and got visibly mad at 'mockney' accents.",
          tyranny: 3,
          axes: { gear: 2, time: 1, chaos: 2, ego: 4 }
        },
        {
          key: "D",
          text: "Brought zero draws, critiqued your gate orientation, and snapped 'don't do that fake British voice, mate.'",
          tyranny: 4,
          axes: { gear: 3, time: 1, chaos: 2, ego: 4 }
        }
      ]
    },
    {
      id: "q7",
      tag: "The 'Lazy' 5.12 Lead",
      prompt: "How do they describe their fitness right before tying into the sharp end?",
      cragNote:
        "Sandbagging one's own shape while effortlessly styling 5.11d/5.12 on somebody else's gear is the signature move of the Rope Gun Mooch.",
      options: [
        {
          key: "A",
          text: "Honest about their shape, stoked on whatever grade, and cheers just as loud on your 5.9.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Casually called your hardest project 'a nice little jug-haul warmup.'",
          tyranny: 2,
          axes: { gear: 0, time: 0, chaos: 1, ego: 3 }
        },
        {
          key: "C",
          text: "Claimed to be 'so lazy and totally out of shape' right before onsighting 5.11d/5.12 on your rope.",
          tyranny: 3,
          axes: { gear: 2, time: 0, chaos: 1, ego: 4 },
          flags: ["rope_gun_mooch"]
        },
        {
          key: "D",
          text: "Whined about feeling washed, fired 5.12 without chalking up, then told you the crux is 'soft.'",
          tyranny: 4,
          axes: { gear: 2, time: 0, chaos: 1, ego: 4 },
          flags: ["rope_gun_mooch"]
        }
      ]
    },
    {
      id: "q8",
      tag: "Stick Clip & Cleaning",
      prompt: "Who hangs the stick clip, places the draws, and strips the overhanging anchor?",
      cragNote:
        "Forearm cramps that mysteriously strike the exact second it is time to clean draws are a documented St. George medical phenomenon.",
      options: [
        {
          key: "A",
          text: "Hauled their own stick clip, split leads fairly, and happily cleaned the steep draws.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Let you lead and hang every draw first, then offered to 'clean' once it was on top-rope.",
          tyranny: 2,
          axes: { gear: 2, time: 0, chaos: 1, ego: 1 }
        },
        {
          key: "C",
          text: "Used your stick clip, draws, and rope — then developed sudden 'forearm cramps' at cleaning time.",
          tyranny: 4,
          axes: { gear: 4, time: 1, chaos: 1, ego: 2 },
          flags: ["rope_gun_mooch"]
        },
        {
          key: "D",
          text: "Hogged every plum lead on your rack while treating you strictly as a sentient counterweight.",
          tyranny: 4,
          axes: { gear: 4, time: 1, chaos: 1, ego: 4 },
          flags: ["rope_gun_mooch"]
        }
      ]
    },
    {
      id: "q9",
      tag: "Belay Zone Presence",
      prompt: "What are they doing down on the dirt while you're above the bolt at the crux?",
      cragNote:
        "A distracted belayer with 10 feet of slack and a lukewarm coffee is bad enough; one lecturing a neighboring party on Nietzsche mid-crux is legendary.",
      options: [
        {
          key: "A",
          text: "Eyes locked on you, dialed soft catch, zero slack surprises.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "Safe catch, but screaming unsolicited beta before you've even touched the next hold.",
          tyranny: 2,
          axes: { gear: 0, time: 0, chaos: 2, ego: 3 }
        },
        {
          key: "C",
          text: "GriGri in one hand, phone or lukewarm coffee in the other, leaving 10 feet of desert slack.",
          tyranny: 4,
          axes: { gear: 0, time: 1, chaos: 4, ego: 1 }
        },
        {
          key: "D",
          text: "Mid-monologue about deep time with a stranger while yelling 'TAKE?' every time you pause to chalk.",
          tyranny: 4,
          axes: { gear: 0, time: 1, chaos: 4, ego: 3 }
        }
      ]
    },
    {
      id: "q10",
      tag: "The Hike-Out Decree",
      prompt: "How does the climbing session end?",
      cragNote:
        "True crag tyranny shows itself when the session ends precisely 10 seconds after their send — leaving you coiling your own dirty rope alone.",
      options: [
        {
          key: "A",
          text: "Mutual agreement after both of you get your burns, followed by St. George tacos.",
          tyranny: 0,
          axes: { gear: 0, time: 0, chaos: 0, ego: 0 }
        },
        {
          key: "B",
          text: "'Just one more quick burn' repeated four times until you're hiking out by phone flashlight.",
          tyranny: 2,
          axes: { gear: 0, time: 4, chaos: 2, ego: 1 }
        },
        {
          key: "C",
          text: "They finished their burns, instantly declared 'skin's wrecked,' and vetoed your last go.",
          tyranny: 3,
          axes: { gear: 1, time: 3, chaos: 1, ego: 4 }
        },
        {
          key: "D",
          text: "Started hiking to the car the second they lowered off, leaving you coiling your own red-dirt rope.",
          tyranny: 4,
          axes: { gear: 3, time: 3, chaos: 2, ego: 4 }
        }
      ]
    }
  ],

  archetypes: [
    {
      id: "sainted_belayer",
      name: "The Sainted Belayer",
      stamp: "SAINTED BELAYER",
      code: "SAINT-00",
      color: "#6CC47E",
      rarity: "MYTHIC UNICORN",
      icon: "halo",
      verdictQuote:
        "\"Brings a 70m, flakes it on a tarp, replies in WhatsApp, and never opens oily sardines upwind of your chalk bag. Protect this partner at all costs.\"",
      diagnosis:
        "A true philosopher-king of the sandstone. Zero gear debt, punctual trailhead arrival, and calm soft catches. Do not let them move out of St. George.",
      whatsappHook: "Zero crag debt. Safe on a GriGri AND replies in WhatsApp."
    },
    {
      id: "sardine_philosopher",
      name: "The Sardine Philosopher",
      stamp: "OMEGA-3 TYRANT",
      code: "OMEGA-3",
      color: "#E8923A",
      rarity: "EPIC RARE",
      icon: "sardine",
      verdictQuote:
        "\"Cracks open tinned fish at high noon while lecturing you on Stoicism, deep geological time, and why your mockney accent is philosophically bankrupt.\"",
      diagnosis:
        "Your partner treats the belay ledge as a seafood bistro and a Socratic seminar. Half the crag can smell their lunch; the other half is trapped in a lecture on bronze-age trade routes.",
      whatsappHook: "Smells like noon sardines & lectures on deep time at the belay."
    },
    {
      id: "mint_rope_hoarder",
      name: "The Mint-Condition Rope Hoarder",
      stamp: "MINT ROPE TAX",
      code: "MINT-70M",
      color: "#F59E0B",
      rarity: "ULTRA RARE",
      icon: "rope",
      verdictQuote:
        "\"Has a brand-new 70m dry-treated rope vacuum-sealed at home 'for special trips,' while treating yours like a rental doormat on every St. George sandstone pitch.\"",
      diagnosis:
        "They have never met a gear bag they wouldn't let someone else carry. Every whipper goes on your sheath while their pristine cord ages gracefully in an air-conditioned closet.",
      whatsappHook: "Keeping their 70m 'mint' while thrashing yours in red dirt."
    },
    {
      id: "rope_gun_mooch",
      name: "The Rope Gun Mooch",
      stamp: "SOFT 5.12 MOOCH",
      code: "CRUSH-00",
      color: "#F97316",
      rarity: "HOLO FOIL",
      icon: "draw",
      verdictQuote:
        "\"Claims to be 'super lazy and out of shape,' then casually onsights 5.12 on your rope, your draws, and your stick clip — before calling your project soft.\"",
      diagnosis:
        "They supply 100% of the climbing ego and 0% of the hardware. Expect effortless sends wrapped in false modesty, followed by sudden forearm cramps when it's time to clean the anchor.",
      whatsappHook: "Claims to be 'lazy,' leads 5.12 on your rack, calls your proj soft."
    },
    {
      id: "whatsapp_ghost",
      name: "The WhatsApp Ghost",
      stamp: "QUANTUM GHOST",
      code: "GHOST-AM",
      color: "#5CC8FF",
      rarity: "SHADOW RARE",
      icon: "ghost",
      verdictQuote:
        "\"Zero replies in the WhatsApp group for four days — then suddenly materializes at 11:30 AM behind a boulder asking who's leading the warmup.\"",
      diagnosis:
        "Time and civic planning are mere illusions to them. They bypass every logistics thread, show up whenever the sun hits the wall, and still expect a catch and a ride back.",
      whatsappHook: "Ignores WhatsApp all week, teleports to the base at 11:30 AM."
    },
    {
      id: "certified_crag_tyrant",
      name: "The Certified Crag Tyrant",
      stamp: "CERTIFIED TYRANT",
      code: "TYRANT-99",
      color: "#F04444",
      rarity: "BOSS CARD",
      icon: "crown",
      verdictQuote:
        "\"Late to the base, allergic to bringing a rope, hostile to mockney banter, fueled by noon sardines, and gone the second their burn ends. Buy a self-belay device.\"",
      diagnosis:
        "Maximum crag despotism achieved. You are not their climbing partner — you are a sentient counterweight with a 70m rope and a snack pantry. Proceed only with written gear treaties.",
      whatsappHook: "Full crag despotism. You are basically a sentient counterweight."
    }
  ]
};
