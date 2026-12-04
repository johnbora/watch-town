export const THEME_IDS = ['pearlescent', 'christmas', 'halloween', 'sakura', 'fontaine', 'stardew', 'stormwind'];

export const THEMES = {
  pearlescent: {
    id: 'pearlescent',
    label: 'Pearlescent',
    shortLabel: 'Pearl',
    tag: 'PEARLESCENT EDITION',
    subtitle: 'Evening Watch Ledger',
    defaultWeather: 'clear',
    defaultWarmth: 2950,
    sky: {
      dusk: [0x1b1834, 0x302644, 0x5b3f52],
      mid: [0x080c17, 0x101627, 0x1f2238],
      dawn: [0x162436, 0x243848, 0x475563],
      auraA: 0x476b74,
      auraB: 0x694664,
      moonColor: 0xfbf7ff,
      moonScale: 1.0,
    },
    architecture: {
      theaterBody: 0x1a1c2e,
      leftBldg: 0x13222b,
      rightBldg: 0x1d2436,
      extraA: 0x161c2b,
      extraB: 0x1c1a2c,
      trim: 0xeee8f6,
      trimWarm: 0xf4ece0,
      brass: 0xe6cf9d,
      roadBase: 0x101622,
      sidewalkBase: 0x1c2334,
      pavementAccent: '#a8dfd9',
    },
    windows: {
      off: 0x161c2c,
      soft: 0x8e8092,
      litA: 0xe6c89c,
      litB: 0xdfb4c6,
      bright: 0xffe6bc,
    },
    marquee: {
      bgA: '#131928',
      bgB: '#1c1d30',
      borderA: '#ead4a4',
      borderB: '#a8dfd9',
      bravoA: '#f8f2ff',
      bravoB: '#f2d99d',
      bravoC: '#b5e8e2',
    },
    confetti: [0xf6f2fc, 0xead4a4, 0xa8dfd9, 0xe3b9cc, 0xc9bff0],
    fireworks: [0xffe4b3, 0xa8e8e2, 0xf0bed6, 0xd0c4fa, 0xf8f2ff],
    leaves: [0xead4a4, 0xe3b9cc, 0xa8dfd9, 0xc9bff0],
    character: {
      coat: 0x151b2c,
      vest: 0xf1ebf7,
      hat: 0x161c2d,
      hatBand: 0xe6cf9d,
      accent: 0xe6cf9d,
      monocleGlow: 0xb8f0e8,
      dripColor: 0x9fe4de,
      reelColor: 0xe4cc98,
      ticketColor: 0xe8c4d4,
      watcherIris: 0x8fe2da,
    },
  },

  christmas: {
    id: 'christmas',
    label: 'Christmas Market',
    shortLabel: 'Christmas',
    tag: 'CHRISTMAS MARKET',
    subtitle: 'Yuletide Watch Ledger',
    defaultWeather: 'snow',
    defaultWarmth: 2550,
    sky: {
      dusk: [0x12222c, 0x1f3644, 0x454f5e],
      mid: [0x071219, 0x0d1f29, 0x19313d],
      dawn: [0x142b38, 0x284354, 0x5c6670],
      auraA: 0x3b766c,
      auraB: 0x8a3d49,
      moonColor: 0xfff8ea,
      moonScale: 1.05,
    },
    architecture: {
      theaterBody: 0x2b161b, // deep festive crimson-mahogany
      leftBldg: 0x142921,    // evergreen pine
      rightBldg: 0x261d19,   // warm gingerbread timber
      extraA: 0x162b23,
      extraB: 0x291a1e,
      trim: 0xf5f2eb,        // frosted snow-white cream
      trimWarm: 0xf7ebd6,
      brass: 0xf0c975,       // warm holiday gold
      roadBase: 0x121c22,
      sidewalkBase: 0x232f36,
      pavementAccent: '#e6c57a',
    },
    windows: {
      off: 0x152224,
      soft: 0xb38a56,
      litA: 0xffd584,
      litB: 0xffe6ad,
      bright: 0xfff0c4,
    },
    marquee: {
      bgA: '#13261d',
      bgB: '#261418',
      borderA: '#f2ca74',
      borderB: '#d95b62',
      bravoA: '#fff8e8',
      bravoB: '#f7d27c',
      bravoC: '#9ad9b4',
    },
    confetti: [0xf7f4ed, 0xf2ca74, 0xd44b55, 0x5da87a, 0xffe4b0],
    fireworks: [0xffd87a, 0xff6b72, 0x8ce0ad, 0xfff4d6, 0xf5c469],
    leaves: [0xd44b55, 0x5da87a, 0xf2ca74, 0xf7f4ed],
    character: {
      coat: 0x8c1d28,        // crimson velvet Santa/Nutcracker greatcoat
      vest: 0x1a4731,        // pine-green brocade waistcoat
      hat: 0x8c1d28,
      hatBand: 0xf2ca74,
      accent: 0xf2ca74,
      monocleGlow: 0xffe5a8,
      dripColor: 0xc2f0ff,   // frosted icicle crystal
      reelColor: 0xf2ca74,   // gilded ornament reel
      ticketColor: 0xf2d184, // golden North-Pole Express ticket
      watcherIris: 0x62d99b, // emerald starlight iris
    },
  },

  halloween: {
    id: 'halloween',
    label: 'Halloween Hollow',
    shortLabel: 'Halloween',
    tag: 'HALLOWEEN HOLLOW',
    subtitle: 'Midnight Haunt Ledger',
    defaultWeather: 'leaves',
    defaultWarmth: 2250,
    sky: {
      dusk: [0x1c1028, 0x341c3c, 0x69342a],
      mid: [0x0c0814, 0x181026, 0x2f1d2e],
      dawn: [0x1e152e, 0x39253f, 0x6b4536],
      auraA: 0x7a4291,
      auraB: 0x994a1f,
      moonColor: 0xffd185,   // harvest moon!
      moonScale: 1.48,
    },
    architecture: {
      theaterBody: 0x1e1529, // gothic plum-obsidian
      leftBldg: 0x181b1a,    // weathered slate-moss
      rightBldg: 0x241822,   // haunted plum-brick
      extraA: 0x161221,
      extraB: 0x20181f,
      trim: 0xd9cfc4,        // bone-ivory stone
      trimWarm: 0xe6d4be,
      brass: 0xd98e43,       // burnished copper-amber
      roadBase: 0x120f18,
      sidewalkBase: 0x211b29,
      pavementAccent: '#e68c3e',
    },
    windows: {
      off: 0x14101e,
      soft: 0x8c592e,
      litA: 0xff9d3b,        // pumpkin amber glow
      litB: 0x7ee081,        // eerie ectoplasm green
      bright: 0xffbc5c,
    },
    marquee: {
      bgA: '#171022',
      bgB: '#26171c',
      borderA: '#f29944',
      borderB: '#b07ce8',
      bravoA: '#ffe5bd',
      bravoB: '#ff9d3b',
      bravoC: '#c599ff',
    },
    confetti: [0xff9d3b, 0xb884f0, 0x7ee081, 0xf2e6d5, 0xe05d3b],
    fireworks: [0xff9d3b, 0xb884f0, 0x7ee081, 0xffcc6b, 0xff6b42],
    leaves: [0xe67e22, 0xc0392b, 0xd4a03e, 0x8e5ea2],
    character: {
      coat: 0x171121,        // phantom obsidian Inverness coat
      vest: 0x521d38,        // deep plum-crimson brocade
      hat: 0x15101d,
      hatBand: 0xe88d38,
      accent: 0xff9d3b,
      monocleGlow: 0xffa83e,
      dripColor: 0x7ce88c,   // glowing ectoplasm potion droplet
      reelColor: 0xd98e43,   // copper haunted reel
      ticketColor: 0x9b72cf, // violet midnight pass
      watcherIris: 0xff9d3b, // glowing amber eldritch eye
    },
  },

  sakura: {
    id: 'sakura',
    label: 'Sakura Hanami',
    shortLabel: 'Sakura',
    tag: 'SAKURA FESTIVAL',
    subtitle: 'Blossom Night Ledger',
    defaultWeather: 'leaves',
    defaultWarmth: 3150,
    sky: {
      dusk: [0x211938, 0x3d2a4d, 0x7a4860],
      mid: [0x101124, 0x1c1c38, 0x382846],
      dawn: [0x242142, 0x453559, 0x8a5b72],
      auraA: 0xb86d94,
      auraB: 0x6280b3,
      moonColor: 0xfff0f6,
      moonScale: 1.15,
    },
    architecture: {
      theaterBody: 0x1f1d33, // twilight indigo-cedar
      leftBldg: 0x262030,    // warm plum-wood
      rightBldg: 0x1d2336,   // deep indigo-slate
      extraA: 0x1e1d30,
      extraB: 0x282135,
      trim: 0xfaf0f4,        // blossom ivory
      trimWarm: 0xf7dfe8,
      brass: 0xe8c4a0,       // rose-gold brass
      roadBase: 0x141526,
      sidewalkBase: 0x262338,
      pavementAccent: '#f2b3cc',
    },
    windows: {
      off: 0x1a192c,
      soft: 0xb5869b,
      litA: 0xffd4df,
      litB: 0xffe4c4,
      bright: 0xfff0f5,
    },
    marquee: {
      bgA: '#1b182e',
      bgB: '#2b1e33',
      borderA: '#f5b5ce',
      borderB: '#f0cfa4',
      bravoA: '#fff5f9',
      bravoB: '#f7b8d2',
      bravoC: '#f7ddb4',
    },
    confetti: [0xffcfe0, 0xf7a8c4, 0xfff5f9, 0xf2d1a0, 0xcabef5],
    fireworks: [0xffb8d4, 0xffe4b8, 0xd4c2ff, 0xfff5fa, 0xff9ec4],
    leaves: [0xffbfd6, 0xffd6e6, 0xf5a3c2, 0xfff0f6], // drifting cherry blossom petals!
    character: {
      coat: 0x1c2542,        // festival indigo silk tailcoat
      vest: 0xfaeef3,        // ivory-blossom waistcoat
      hat: 0xf5ecf0,         // pale ivory festival bowler
      hatBand: 0xe889ae,
      accent: 0xf2a6c4,
      monocleGlow: 0xffcde0,
      dripColor: 0xffc4db,   // cherry-dew crystal
      reelColor: 0xe8b8a8,   // rose-gold lacquer reel
      ticketColor: 0xf7c6d9, // hanami festival pass
      watcherIris: 0xf5a2c6, // blossom pearl iris
    },
  },

  fontaine: {
    id: 'fontaine',
    label: 'Fontaine (Genshin)',
    shortLabel: 'Fontaine',
    tag: 'COURT OF FONTAINE',
    subtitle: 'Opera Epiclese Watch Ledger',
    defaultWeather: 'clear',
    defaultWarmth: 3650,
    defaultCamera: 'isometric',
    defaultFog: 0.14,
    sky: {
      // Bright luminous Fontaine cerulean plateau twilight (echoing the Fontaine cliff screenshot!)
      dusk: [0x1c3a6e, 0x3b76b8, 0x89c7e8],
      mid: [0x13274d, 0x26548c, 0x5ea9d6],
      dawn: [0x2a5c9e, 0x5ba3d9, 0xa8e0f5],
      auraA: 0x4ad6ff,
      auraB: 0x9edbff,
      moonColor: 0xf7fcff,
      moonScale: 1.12,
    },
    architecture: {
      // Belle Époque Court of Fontaine limestone, Neuvillette sapphire-navy, antique gold & Arlecchino crimson accents
      theaterBody: 0xdfd8cc, // warm Fontaine carved limestone
      leftBldg: 0xd6cfc3,
      rightBldg: 0xe3dcd0,
      extraA: 0xd4cdc0,
      extraB: 0xdcd5c9,
      trim: 0xf7f5f0,        // Arlecchino crisp porcelain white
      trimWarm: 0xede6da,
      brass: 0xe2bc66,       // Fontaine antique clockwork gold
      roadBase: 0x1b3054,    // deep royal Neuvillette sapphire pavement
      sidewalkBase: 0xdad4c8,// pale carved Fontaine marble plaza
      pavementAccent: '#48d6ff',
    },
    windows: {
      off: 0x1a3159,         // Neuvillette royal navy glass
      soft: 0x4ca9d9,        // Hydro cyan shimmer
      litA: 0x70e2ff,        // luminous Hydro azure
      litB: 0xffe09c,        // warm Opera Epiclese chandelier gold
      bright: 0xb0f2ff,
    },
    marquee: {
      bgA: '#132447',        // Neuvillette royal navy
      bgB: '#2b131c',        // Arlecchino deep crimson shadow
      borderA: '#e5c16c',    // antique gold
      borderB: '#4ad6ff',    // Hydro cyan
      bravoA: '#f7f5f0',     // porcelain white
      bravoB: '#4ad6ff',     // Hydro azure
      bravoC: '#e03546',     // Arlecchino crimson
    },
    confetti: [0xf7f5f0, 0x4ad6ff, 0x1a3568, 0xd42638, 0xe5c16c],
    fireworks: [0x4ad6ff, 0xe5c16c, 0xe63244, 0xf7f5f0, 0x7ceeff],
    leaves: [0x7ceeff, 0xf7f5f0, 0xe5c16c, 0xd42638],
    character: {
      // Neuvillette royal hydro-navy + Arlecchino porcelain-white & crimson-scarlet palette!
      coat: 0x162b54,        // Neuvillette deep royal hydro-navy velvet coat
      vest: 0xf5f3f0,        // Arlecchino crisp porcelain-white tailored waistcoat
      hat: 0x152342,         // royal navy hat
      hatBand: 0xd12234,     // Arlecchino crimson-scarlet band!
      accent: 0x4ad6ff,      // Hydro cyan gem accent
      monocleGlow: 0x4ad6ff, // glowing Hydro lens
      dripColor: 0x48d8ff,   // Primordial Sea / Hydro droplet
      reelColor: 0xe5c16c,   // Fontaine Clockwork Mek brass reel
      ticketColor: 0xf4efe8, // Arlecchino ivory-and-crimson Opera Epiclese ticket
      watcherIris: 0x48d8ff, // Neuvillette glowing Hydro-judgment iris
    },
  },

  stardew: {
    id: 'stardew',
    label: 'Stardew Valley',
    shortLabel: 'Stardew',
    tag: 'PELICAN VALLEY FARM',
    subtitle: 'Harvest Watch Ledger',
    defaultWeather: 'leaves',
    defaultWarmth: 2650,
    defaultCamera: 'isometric',
    defaultFog: 0.16,
    sky: {
      // Warm cozy golden-hour / twilight Pelican Valley harvest sky
      dusk: [0x2a2448, 0x69476b, 0xd48462],
      mid: [0x1c223d, 0x3b385c, 0x8f6262],
      dawn: [0x304769, 0x6c879e, 0xe8ba8e],
      auraA: 0xe8a86b,
      auraB: 0x8bc983,
      moonColor: 0xfff5d6,
      moonScale: 1.15,
    },
    architecture: {
      // Warm timber plaster, barn crimson, cedar wood, meadow sage & harvest gold
      theaterBody: 0xe6d3b3, // warm cream Community Center plaster
      leftBldg: 0x9c352d,    // classic Stardew crimson timber barn!
      rightBldg: 0x8c5c3e,   // warm cedar-brick Stardrop Saloon
      extraA: 0x7a563b,
      extraB: 0xc9ab82,
      trim: 0xf7efe0,        // crisp ivory timber trim
      trimWarm: 0xd49a5a,    // honey oak beams
      brass: 0xe8b84d,       // warm harvest gold
      roadBase: 0x526e3d,    // lush Pelican Valley meadow grass!
      sidewalkBase: 0xc29e74,// warm country cobblestone path
      pavementAccent: '#8be06c',
    },
    windows: {
      off: 0x302924,
      soft: 0xd9a156,
      litA: 0xffe08a,        // cozy lantern cottage glow
      litB: 0xffc870,
      bright: 0xfff2b8,
    },
    marquee: {
      bgA: '#2b1d14',        // warm dark cedar sign
      bgB: '#3d281a',
      borderA: '#f2c45a',    // harvest gold
      borderB: '#8be06c',    // Junimo leaf green
      bravoA: '#fff8de',
      bravoB: '#f7c959',
      bravoC: '#90e374',
    },
    confetti: [0xf7c959, 0x8be06c, 0xe86452, 0xc98cf5, 0xfff4d6],
    fireworks: [0xffd466, 0x8be06c, 0xff7b6b, 0xc98cf5, 0xfff2c2],
    leaves: [0x8be06c, 0xf2c45a, 0xff9e66, 0xf7e3a1], // firefly-gold & autumn/spring valley leaves
    character: {
      // Cozy Pelican Valley Farmer Gentleman!
      coat: 0x3b5f8c,        // crisp farmer denim-indigo jacket/overalls
      vest: 0xf5ebd8,        // natural linen cream shirt
      hat: 0xe6be6a,         // woven golden straw farmer hat
      hatBand: 0xc73b32,     // red barn-ribbon hatband
      accent: 0x8be06c,      // Junimo green accent
      monocleGlow: 0xffe28a,
      dripColor: 0x82de64,   // Junimo forest-spirit droplet!
      reelColor: 0xeab94e,   // golden harvest mill wheel
      ticketColor: 0xf5e5bc, // Pelican Valley Fair golden ticket
      watcherIris: 0xb975f5, // glowing purple Stardrop iris!
    },
  },

  stormwind: {
    id: 'stormwind',
    label: 'Jaina Stormwind',
    shortLabel: 'Stormwind',
    tag: 'STORMWIND · MAGE QUARTER',
    subtitle: 'Kirin Tor Study Ledger',
    defaultWeather: 'clear',
    defaultWarmth: 3250,
    defaultCamera: 'lofi',
    defaultFog: 0.14,
    sky: {
      // Bright golden-afternoon / crisp Azeroth coastal sky matching the Jaina Lofi reference!
      dusk: [0x2a4f88, 0x6296c9, 0xe8d5a8],
      mid: [0x2f63a8, 0x6ea8db, 0xf0dfba],
      dawn: [0x3d73b8, 0x85bce8, 0xf7e6c4],
      auraA: 0x7ad6ff,
      auraB: 0xf2d28b,
      moonColor: 0xfffaf0,
      moonScale: 1.0,
    },
    architecture: {
      // Iconic WoW Stormwind white cut stone, royal Alliance blue roofs & gilded gold trim
      theaterBody: 0xe6e2d8, // white-grey Stormwind cut stone
      leftBldg: 0xded9ce,
      rightBldg: 0xe3dfd5,
      extraA: 0xd9d4c9,
      extraB: 0xe0dcd1,
      trim: 0xf6f3ec,        // crisp carved limestone trim
      trimWarm: 0xd4b686,    // warm Elwynn oak timber framing
      brass: 0xe5be5c,       // Alliance royal gold
      roadBase: 0x5c6673,    // Stormwind cobblestone plaza
      sidewalkBase: 0xdcd7cc,// pale cut-stone canal walkway
      pavementAccent: '#48c8ff',
    },
    windows: {
      off: 0x1b345c,
      soft: 0x7cb8e8,
      litA: 0xffe094,        // warm Stormwind tavern/study lantern light
      litB: 0x74dcff,        // Kirin Tor arcane frost-blue shimmer
      bright: 0xfff2c2,
    },
    marquee: {
      bgA: '#13264a',        // Alliance royal navy
      bgB: '#1c3461',
      borderA: '#e8c05a',    // Alliance gold
      borderB: '#5fd4ff',    // Frost-mage cyan
      bravoA: '#fff8e6',
      bravoB: '#e8c05a',
      bravoC: '#68dbff',
    },
    confetti: [0x1c4b94, 0xe8c05a, 0x5fd4ff, 0xf6f3ec, 0x8c5be8],
    fireworks: [0x5fd4ff, 0xe8c05a, 0x3b78db, 0xf7f4eb, 0xa878ff],
    leaves: [0x74dcff, 0xe8c05a, 0xf5ecd6, 0x88c97a],
    character: {
      // Alliance Mage / Jaina-inspired Kul Tiran royal navy, frost-white & gold palette
      coat: 0x163161,        // Kul Tiran royal navy mantle
      vest: 0xf4f2ed,        // crisp white mage doublet
      hat: 0x163161,
      hatBand: 0xe8c05a,     // Alliance gold
      accent: 0x5fd4ff,      // frost crystal cyan
      monocleGlow: 0x5fd4ff,
      dripColor: 0x45c8e8,   // Mini Water Elemental companion!
      reelColor: 0xe8c05a,   // Alliance gilded crest reel
      ticketColor: 0xf2e7ce, // Stormwind parchment charter
      watcherIris: 0x5fd4ff, // Arcane frost-mage eye
    },
  },
};

export function getTheme(id) {
  return THEMES[id] || THEMES.pearlescent;
}
