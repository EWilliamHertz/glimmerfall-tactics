import type { Faction } from "./cardsCatalog";

export interface UniverseSite {
  id: "tcg" | "mmorpg" | "manga" | "idle" | "crypts" | "jrpg" | "wiki" | "tactics";
  label: string;
  tag: string;
  badge: string;
  accent: string;
  visualType: "foil-card" | "manga" | "art";
  thumb: string;
  thumbBg?: string;
  thumbSecondary?: string;
  hoverThumb?: string;
  url: string;
  genre: string;
  equipmentDesc: string;
  touchDesc: string;
  questId?: string;
}

export const UNIVERSE_ASSETS = {
  logo: "/glimmerfall-logo-256.png",
  logoFallback:
    "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/logos/glimmerfall-logo-256.png",
  backdrop:
    "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/static/hero_bg-LEXvPiF25DW4GwYAIML7yqFaTveuiz.png",
};

export const UNIVERSE_SITES: UniverseSite[] = [
  {
    id: "tcg",
    label: "GlimmerFall TCG",
    tag: "TCG & STORE",
    badge: "✦ HOLO FOIL",
    accent: "#F2A900",
    visualType: "foil-card",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_011_trim.webp",
    thumbBg: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_011_art.webp",
    url: "https://www.glimmerfalltcg.com",
    genre: "Flagship physical & digital 322-card TCG, Battle Arena, Deck Builder, Booster Sim, Store.",
    equipmentDesc: "Mouse & Keyboard drag-and-drop Arena board, hover card zoom, and wide Deck Builder.",
    touchDesc: "Touch-first Arena card controls and mobile thumb navigation bar.",
    questId: "tcg_arena_win",
  },
  {
    id: "mmorpg",
    label: "GlimmerFall Online",
    tag: "2D MMORPG",
    badge: "24 ZONES · PVP",
    accent: "#38BDF8",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_001_art.webp",
    hoverThumb: "/previews/mmorpg.webp",
    url: "https://www.glimmerfall.online",
    genre: "2D Pixel Action MMORPG, 24 zones, 7 Lv.99 Disciplines, Paragon 100, 3v3 Sieges, AetherSwap.",
    equipmentDesc: "Mouse & Keyboard hotbars. Hides all on-screen Touch D-Pads.",
    touchDesc: "On-screen Touch D-Pad thumbstick with mobile Sprint, Target & Harvest buttons.",
  },
  {
    id: "manga",
    label: "GlimmerFall Manga",
    tag: "SEASON 1 MANGA",
    badge: "CH.01-10",
    accent: "#C084FC",
    visualType: "manga",
    thumb: "https://uviycqegnbsx1wu2.public.blob.vercel-storage.com/manga/ch-01/001.jpg",
    thumbSecondary: "https://uviycqegnbsx1wu2.public.blob.vercel-storage.com/manga/ch-01/002.jpg",
    url: "https://www.manga.glimmerfall.online",
    genre: "Canonical 10-chapter serialized Season 1 web reader with OST sync.",
    equipmentDesc: "Keyboard Left/Right arrow navigation & desktop wide-page reader view.",
    touchDesc: "Touch-friendly swipe & vertical scroll optimized for tablets and phones.",
    questId: "manga_ch1_read",
  },
  {
    id: "idle",
    label: "GlimmerFall Idle",
    tag: "IDLE RPG",
    badge: "LV.99 SQUADS",
    accent: "#22E07B",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_055_art.webp",
    hoverThumb: "/previews/idle.webp",
    url: "https://www.idle.glimmerfall.online",
    genre: "Squad-based Idle RPG (4-slot Entity teams, 7 Lv.99 disciplines, Astral Convergence prestige).",
    equipmentDesc: "Mouse & Keyboard hotkeys. Clean desktop HUD without mobile touch chrome.",
    touchDesc: "Touchscreen tap controls optimized for iPad and mobile play.",
  },
  {
    id: "crypts",
    label: "GlimmerFall: Crypts",
    tag: "ROGUELIKE",
    badge: "TWIN-STICK",
    accent: "#F59E0B",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_030_art.webp",
    hoverThumb: "/previews/crypts.webp",
    url: "https://www.crypts.glimmerfall.online",
    genre: "Twin-stick roguelike dungeon crawler beneath the four plates.",
    equipmentDesc: "Mouse & Keyboard (WASD + Arrows/Mouse). Completely hides on-screen Touch D-Pads.",
    touchDesc: "On-screen Dual Virtual Sticks with thumb Rite, Flash & Bomb buttons.",
    questId: "crypts_floor3_clear",
  },
  {
    id: "jrpg",
    label: "GlimmerFall Chronicles",
    tag: "FF-STYLE JRPG",
    badge: "CTB · 10 CH.",
    accent: "#06B6D4",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_084_art.webp",
    hoverThumb: "/previews/jrpg.webp",
    url: "https://www.jrpg.glimmerfall.online",
    genre: "FF-style Charge-Turn-Battle JRPG retelling Season 1 Chapters 1-10 with card relic sockets.",
    equipmentDesc: "Keyboard movement & mouse-driven menus. Hides on-screen Touch D-Pad.",
    touchDesc: "On-screen Touch D-Pad & tap-to-target tactical menus.",
  },
  {
    id: "wiki",
    label: "GlimmerFall Wiki",
    tag: "WIKI & CODEX",
    badge: "CODEX · LORE",
    accent: "#F4E3B8",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/static/codex-plate.jpg",
    url: "https://wiki.glimmerfall.online",
    genre: "184-page Universe Codex, 151 Entity Dossiers, 322-Card Oracle, OST.",
    equipmentDesc: "Desktop multi-column Codex layout, instant Ctrl+K search palette, and full Oracle tables.",
    touchDesc: "Slide-out mobile Codex navigation, tap-to-search palette, and responsive lore dossiers.",
  },
  {
    id: "tactics",
    label: "GlimmerFall: Tactics",
    tag: "AUTO-BATTLER",
    badge: "SIEGE · 8 WORLDS",
    accent: "#EC4899",
    visualType: "art",
    thumb: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_024_art.webp",
    url: "https://glimmerfall-tactics.web.app",
    genre: "Tactical 6x4 Grid Auto-Battler & Covenant Siege Strategy with 322 canonical cards.",
    equipmentDesc: "Drag-and-drop 6x4 grid, hover inspect tooltips, hotkeys (D, F, E, Space, 1-3).",
    touchDesc: "Tap-to-select & tap-tile placement, large thumb Flash bar, and responsive Warband tray.",
  },
];

export const FACTIONS_META: Record<
  Faction,
  {
    name: Faction;
    plate: string;
    theme: string;
    accent: string;
    crest: string;
    ambientAudio: string;
    synergySummary: string;
    thresholds: [string, string, string];
  }
> = {
  Solari: {
    name: "Solari",
    plate: "Helios Spire",
    theme: "Solar Law, Dawn Ledger, Citadel Guardians",
    accent: "#F2A900",
    crest: "/solari_nobg.png",
    ambientAudio: "/audio/ambient_solari.mp3",
    synergySummary: "Start combat with Radiant Shield & heal Sanctuary +1 HP on wave win.",
    thresholds: ["+150 Shield", "+350 Shield", "+700 Shield"],
  },
  Umbri: {
    name: "Umbri",
    plate: "Obsidian Veil",
    theme: "Ninefold Court, Graveglass Memory-Debt",
    accent: "#9B30FF",
    crest: "/umbri_nobg.png",
    ambientAudio: "/audio/ambient_umbri.mp3",
    synergySummary: "Gain Lifesteal and apply armor-shredding Shadow Mark on hit.",
    thresholds: ["+20% Lifesteal", "+40% Lifesteal", "+70% Lifesteal"],
  },
  Terra: {
    name: "Terra",
    plate: "Verdant Fault",
    theme: "Rootdeep Expanse, Living Leylines",
    accent: "#22E07B",
    crest: "/terra_nobg.png",
    ambientAudio: "/audio/ambient_terra.mp3",
    synergySummary: "Gain bonus Max Health and regenerate % HP per second.",
    thresholds: ["+200 HP · 3%/s", "+500 HP · 6%/s", "+950 HP · 10%/s"],
  },
  Aether: {
    name: "Aether",
    plate: "Astral Rift",
    theme: "Chronos Conclave, Eleven Time-Rings",
    accent: "#00BFFF",
    crest: "/aether_nobg.png",
    ambientAudio: "/audio/ambient_aether.mp3",
    synergySummary: "Gain Attack & Mana Speed; Flashes refund 1 Energy on cast.",
    thresholds: ["+25% Haste", "+55% Haste", "+95% Haste"],
  },
};

export interface OstTrack {
  number: string;
  act: string;
  title: string;
  duration: string;
  faction: Faction;
}

export const MASTER_REALM_OST: OstTrack[] = [
  { number: "01", act: "Act I · Dawn of the Shattered Sky", title: "Awakening of the Cosmos", duration: "4:12", faction: "Solari" },
  { number: "02", act: "Act I · Dawn of the Shattered Sky", title: "Starlight Sanctuary Haven", duration: "3:48", faction: "Solari" },
  { number: "03", act: "Act I · Dawn of the Shattered Sky", title: "The Fourfold Oath", duration: "5:02", faction: "Solari" },
  { number: "04", act: "Act I · Dawn of the Shattered Sky", title: "Sun Cathedral March", duration: "4:26", faction: "Solari" },
  { number: "05", act: "Act II · Four Wounds", title: "Whispers in the Obsidian Veil", duration: "4:55", faction: "Umbri" },
  { number: "06", act: "Act II · Four Wounds", title: "Rootdeep Lullaby", duration: "3:31", faction: "Terra" },
  { number: "07", act: "Act II · Four Wounds", title: "Mirrorgate Reverie", duration: "4:44", faction: "Aether" },
  { number: "08", act: "Act II · Four Wounds", title: "The Fractured Nexus", duration: "6:08", faction: "Umbri" },
  { number: "09", act: "Act III · The Long War", title: "Ember of the Dawnforge", duration: "3:57", faction: "Solari" },
  { number: "10", act: "Act III · The Long War", title: "Graveglass Waltz", duration: "4:19", faction: "Umbri" },
  { number: "11", act: "Act III · The Long War", title: "Bramble Warden's Vigil", duration: "5:12", faction: "Terra" },
  { number: "12", act: "Act III · The Long War", title: "Chronos Ring Ascendant", duration: "4:36", faction: "Aether" },
  { number: "13", act: "Act IV · Awakening", title: "CrystalEcho", duration: "3:44", faction: "Aether" },
  { number: "14", act: "Act IV · Awakening", title: "Caldera of the Granite Colossus", duration: "5:28", faction: "Terra" },
  { number: "15", act: "Act IV · Awakening", title: "Awakening of the Cosmos (Reprise)", duration: "6:15", faction: "Solari" },
];

export interface StarterDeckDef {
  id: string;
  sku: string;
  name: string;
  faction: Faction;
  showcaseCard: string;
  showcaseArt: string;
  playstyle: string;
  entries: Array<{ qty: number; collectorNumber: number; name: string }>;
}

export const OFFICIAL_STARTER_DECKS: StarterDeckDef[] = [
  {
    id: "solar-singularity",
    sku: "GF-AWK-TD01",
    name: "Solar Singularity",
    faction: "Solari",
    showcaseCard: "Emberwing Courier",
    showcaseArt: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_011_art.webp",
    playstyle: "Fast celestial pressure, Radiant Guard shields, and Nexus healing.",
    entries: [
      { qty: 1, collectorNumber: 13, name: "Firstlight Scout" },
      { qty: 3, collectorNumber: 110, name: "Sunspire Acolyte" },
      { qty: 3, collectorNumber: 11, name: "Emberwing Courier" },
      { qty: 2, collectorNumber: 10, name: "Luminous Guide" },
      { qty: 2, collectorNumber: 118, name: "Radiant Blessing" },
      { qty: 2, collectorNumber: 6, name: "Radiant Shield" },
      { qty: 3, collectorNumber: 3, name: "Dawnblade Templar" },
      { qty: 2, collectorNumber: 131, name: "Solari Standard Bearer" },
      { qty: 3, collectorNumber: 127, name: "Judgement of the Sun" },
      { qty: 2, collectorNumber: 12, name: "Haloed Bastion" },
      { qty: 3, collectorNumber: 140, name: "Golden Lion" },
      { qty: 2, collectorNumber: 7, name: "Zenith Inquisitor" },
      { qty: 2, collectorNumber: 5, name: "Decree of the Sun" },
      { qty: 3, collectorNumber: 147, name: "Morningstar Knight" },
      { qty: 2, collectorNumber: 151, name: "Sunspire Archon" },
      { qty: 2, collectorNumber: 152, name: "Divine Verdict" },
      { qty: 2, collectorNumber: 154, name: "Sunfire Drake" },
      { qty: 1, collectorNumber: 155, name: "Blazing Seraph" },
    ],
  },
  {
    id: "graveglass-veil",
    sku: "GF-AWK-TD02",
    name: "The Graveglass Veil",
    faction: "Umbri",
    showcaseCard: "Graveglass Oracle",
    showcaseArt: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_036_art.webp",
    playstyle: "Lethal trades, Lifesteal sustain, Stealth strikes, and Void resurrection.",
    entries: [
      { qty: 2, collectorNumber: 31, name: "Shadow Cloak" },
      { qty: 3, collectorNumber: 26, name: "Void Stalker" },
      { qty: 3, collectorNumber: 170, name: "Gloom Bat" },
      { qty: 3, collectorNumber: 176, name: "Soul Drain" },
      { qty: 3, collectorNumber: 36, name: "Graveglass Oracle" },
      { qty: 2, collectorNumber: 44, name: "Soul Tithe" },
      { qty: 3, collectorNumber: 183, name: "Abyssal Hound" },
      { qty: 3, collectorNumber: 189, name: "Nightblade Infiltrator" },
      { qty: 2, collectorNumber: 45, name: "Ebon Duelist" },
      { qty: 2, collectorNumber: 49, name: "Gloam Reaper" },
      { qty: 3, collectorNumber: 50, name: "Unmake" },
      { qty: 3, collectorNumber: 195, name: "Abyssal Grasp" },
      { qty: 3, collectorNumber: 41, name: "Ravenous Echo" },
      { qty: 2, collectorNumber: 47, name: "Sepulcher Warden" },
      { qty: 3, collectorNumber: 30, name: "The Nightfall King" },
    ],
  },
  {
    id: "fractured-continuum",
    sku: "GF-AWK-TD03",
    name: "Fractured Continuum",
    faction: "Aether",
    showcaseCard: "Reality Fracture",
    showcaseArt: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_084_art.webp",
    playstyle: "Evasive flyers, Chrono tempo disruption, and Flash-empowered bursts.",
    entries: [
      { qty: 2, collectorNumber: 91, name: "Formula of Sparks" },
      { qty: 2, collectorNumber: 285, name: "Riftblade Scout" },
      { qty: 3, collectorNumber: 87, name: "Flowbook" },
      { qty: 2, collectorNumber: 79, name: "Chrono Shift" },
      { qty: 3, collectorNumber: 295, name: "Gravity Warden" },
      { qty: 3, collectorNumber: 296, name: "Gravity Well" },
      { qty: 3, collectorNumber: 298, name: "Temporal Duelist" },
      { qty: 3, collectorNumber: 83, name: "Mind Sculptor" },
      { qty: 3, collectorNumber: 82, name: "Aetheric Blast" },
      { qty: 2, collectorNumber: 78, name: "Stormweaver" },
      { qty: 3, collectorNumber: 304, name: "Astral Drake" },
      { qty: 2, collectorNumber: 90, name: "Phasewing Drake" },
      { qty: 3, collectorNumber: 311, name: "Aether Golem" },
      { qty: 3, collectorNumber: 313, name: "Rift Titan" },
      { qty: 2, collectorNumber: 84, name: "Reality Fracture" },
      { qty: 1, collectorNumber: 81, name: "The Infinite Loop" },
    ],
  },
  {
    id: "gaias-loop",
    sku: "GF-AWK-TD04",
    name: "Gaia's Loop",
    faction: "Terra",
    showcaseCard: "Gaia, The World-Soul",
    showcaseArt: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_055_art.webp",
    playstyle: "Impenetrable Guard walls, living regeneration, and Overwhelm titans.",
    entries: [
      { qty: 1, collectorNumber: 60, name: "Sapling Defender" },
      { qty: 2, collectorNumber: 54, name: "Nature's Bounty" },
      { qty: 2, collectorNumber: 51, name: "Rootbound Mystic" },
      { qty: 3, collectorNumber: 61, name: "Mossback Forager" },
      { qty: 3, collectorNumber: 72, name: "Bramble Stag" },
      { qty: 2, collectorNumber: 62, name: "Boulderhide Charger" },
      { qty: 2, collectorNumber: 65, name: "Canopy Ambush" },
      { qty: 2, collectorNumber: 57, name: "Seismic Stomp" },
      { qty: 2, collectorNumber: 69, name: "Renewal Spring" },
      { qty: 3, collectorNumber: 58, name: "Forest Warden" },
      { qty: 3, collectorNumber: 67, name: "Thornweave Matron" },
      { qty: 2, collectorNumber: 56, name: "Ironwood Armor" },
      { qty: 2, collectorNumber: 70, name: "Landslide Verdict" },
      { qty: 3, collectorNumber: 53, name: "Granite Behemoth" },
      { qty: 2, collectorNumber: 59, name: "Primordial Growth" },
      { qty: 2, collectorNumber: 64, name: "Stonekin Elder" },
      { qty: 1, collectorNumber: 68, name: "Avalanche Herd" },
      { qty: 3, collectorNumber: 55, name: "Gaia, The World-Soul" },
    ],
  },
];

export interface CommanderDef {
  id: "caldera_strategist" | "emberwing_tactician" | "graveglass_cryptlord" | "sunspire_herald";
  name: string;
  title: string;
  faction: Faction;
  avatarUrl: string;
  perkTitle: string;
  perkDescription: string;
  maxInterestCap: number;
  bonusSanctuaryHp: number;
  freeRelicReforgesPerAct: number;
  holoShopFrames: boolean;
  boardSkin?: "default" | "sun_cathedral";
  unlockRequirement?: {
    questId: string;
    worldName: string;
    worldUrl: string;
    description: string;
  };
}

export const COMMANDERS: CommanderDef[] = [
  {
    id: "caldera_strategist",
    name: "Caldera Strategist",
    title: "Warden of Starlight Sanctuary",
    faction: "Aether",
    avatarUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_083_art.webp",
    perkTitle: "Balanced Convergence",
    perkDescription: "Standard 5G Interest Cap, 100 Sanctuary HP, and +1 Bonus Glimmer on Wave 1.",
    maxInterestCap: 5,
    bonusSanctuaryHp: 0,
    freeRelicReforgesPerAct: 0,
    holoShopFrames: false,
    boardSkin: "default",
  },
  {
    id: "emberwing_tactician",
    name: "Emberwing Courier Tactician",
    title: "Champion of the Battle Arena",
    faction: "Solari",
    avatarUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_011_art.webp",
    perkTitle: "Dawn Ledger Dividend",
    perkDescription: "+1 Max Glimmer Interest per wave (6G cap) + Holographic Foil Shop Frames.",
    maxInterestCap: 6,
    bonusSanctuaryHp: 0,
    freeRelicReforgesPerAct: 0,
    holoShopFrames: true,
    boardSkin: "default",
    unlockRequirement: {
      questId: "tcg_arena_win",
      worldName: "GlimmerFall TCG",
      worldUrl: "https://www.glimmerfalltcg.com",
      description: "Win a match in the Battle Arena on www.glimmerfalltcg.com",
    },
  },
  {
    id: "graveglass_cryptlord",
    name: "Graveglass Crypt-Lord",
    title: "Delver of the Obsidian Fault",
    faction: "Umbri",
    avatarUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_030_art.webp",
    perkTitle: "Abyssal Sanctuary",
    perkDescription: "+15 Starting Sanctuary HP (115 HP) + 1 Free Relic Reforge per Act.",
    maxInterestCap: 5,
    bonusSanctuaryHp: 15,
    freeRelicReforgesPerAct: 1,
    holoShopFrames: false,
    boardSkin: "default",
    unlockRequirement: {
      questId: "crypts_floor3_clear",
      worldName: "GlimmerFall: Crypts",
      worldUrl: "https://www.crypts.glimmerfall.online",
      description: "Clear Floor 3 in GlimmerFall: Crypts",
    },
  },
  {
    id: "sunspire_herald",
    name: "Sunspire Chronicle Herald",
    title: "Fractured Survivor of Season 1",
    faction: "Solari",
    avatarUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_024_art.webp",
    perkTitle: "Sun-Cathedral Sanctum",
    perkDescription: "Unlocks the Solari Sun-Cathedral Board Skin + Fractured Survivor Banner (+5 Sanctuary HP).",
    maxInterestCap: 5,
    bonusSanctuaryHp: 5,
    freeRelicReforgesPerAct: 0,
    holoShopFrames: false,
    boardSkin: "sun_cathedral",
    unlockRequirement: {
      questId: "manga_ch1_read",
      worldName: "GlimmerFall Manga",
      worldUrl: "https://www.manga.glimmerfall.online",
      description: "Read Season 1 Chapter 1 on www.manga.glimmerfall.online",
    },
  },
];

export interface CampaignActMeta {
  act: number;
  name: string;
  subtitle: string;
  faction: Faction;
  bossCodes: [string, string];
  waveRange: [number, number];
}

export const CAMPAIGN_ACTS: CampaignActMeta[] = [
  {
    act: 1,
    name: "Act I · Helios Spire",
    subtitle: "Embers of the Dawn Ledger",
    faction: "Solari",
    bossCodes: ["AWK-H01", "AWK-H02"],
    waveRange: [1, 5],
  },
  {
    act: 2,
    name: "Act II · Obsidian Veil",
    subtitle: "Debts of the Ninefold Court",
    faction: "Umbri",
    bossCodes: ["AWK-H03", "AWK-H04"],
    waveRange: [6, 10],
  },
  {
    act: 3,
    name: "Act III · Verdant Fault",
    subtitle: "Vigil of the Rootdeep Expanse",
    faction: "Terra",
    bossCodes: ["AWK-H05", "AWK-H06"],
    waveRange: [11, 15],
  },
  {
    act: 4,
    name: "Act IV · Caldera Convergence",
    subtitle: "Eleven Time-Rings Shattered",
    faction: "Aether",
    bossCodes: ["AWK-H07", "AWK-H08"],
    waveRange: [16, 20],
  },
];

export const SEVEN_DISCIPLINES = [
  "Combat",
  "Rites",
  "Flashes",
  "Extraction",
  "Forging",
  "Binding",
  "Weaving",
] as const;
