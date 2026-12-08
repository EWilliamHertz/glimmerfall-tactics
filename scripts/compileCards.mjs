import fs from "node:fs";
import path from "node:path";

const SOURCE_JSON = "/home/ewilliamhe/GlimmerFall2/card_engine/designer_cards_322.json";
const OUT_FILE = "/home/ewilliamhe/glimmerfall-tactics/src/data/cardsCatalog.ts";

function pad3(n) {
  return String(n).padStart(3, "0");
}

function kebabSlug(name) {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseKeywords(raw) {
  if (!raw || raw === "None") return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function deriveArchetype(card, keywords) {
  const kwLower = keywords.map((k) => k.toLowerCase());
  const desc = (card.description || "").toLowerCase();
  if (kwLower.includes("guard")) return "Vanguard";
  if (kwLower.includes("evasive")) return "Aerial";
  if (kwLower.includes("stealth") || kwLower.includes("lethal")) return "Shadowblade";
  if (kwLower.includes("overwhelm")) return "Titan";
  if (kwLower.includes("shield")) return "Bastion";
  if (
    desc.includes("spell") ||
    desc.includes("rite") ||
    desc.includes("draw") ||
    desc.includes("energy") ||
    desc.includes("glimmer node") ||
    card.faction === "Aether"
  ) {
    return "Arcanist";
  }
  if ((card.health ?? 0) >= (card.power ?? 0) + 2) return "Bastion";
  if ((card.power ?? 0) >= 5) return "Titan";
  return "Vanguard";
}

function deriveTierCost(card) {
  if (card.rarity === "Mythic") return Math.min(5, Math.max(4, Math.ceil((card.cost || 5) / 1.4)));
  if (card.rarity === "Epic") return Math.min(5, Math.max(4, Math.ceil((card.cost || 5) / 1.5)));
  if (card.rarity === "Rare") return Math.min(4, Math.max(3, Math.ceil((card.cost || 4) / 1.6)));
  if (card.rarity === "Uncommon") return Math.min(3, Math.max(2, Math.ceil((card.cost || 3) / 1.8)));
  return Math.min(2, Math.max(1, card.cost <= 2 ? 1 : 2));
}

const raw = JSON.parse(fs.readFileSync(SOURCE_JSON, "utf8"));

const compiled = raw
  .slice()
  .sort((a, b) => a.collector_number - b.collector_number)
  .map((c) => {
    const num = Number(c.collector_number);
    const p3 = pad3(num);
    const keywords = parseKeywords(c.keywords);
    const cardUrl = `https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_${p3}_trim.webp`;
    const artUrl = `https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_${p3}_art.webp`;
    return {
      collectorNumber: num,
      name: c.name,
      slug: kebabSlug(c.name),
      cardType: c.card_type,
      faction: c.faction,
      rarity: c.rarity,
      cost: Number(c.cost || 0),
      tierCost: deriveTierCost(c),
      power: c.power === null || c.power === undefined ? null : Number(c.power),
      health: c.health === null || c.health === undefined ? null : Number(c.health),
      keywords,
      archetype: deriveArchetype(c, keywords),
      description: c.description || "",
      lore: c.lore || "",
      cardUrl,
      artUrl,
    };
  });

const counts = {
  total: compiled.length,
  Entity: compiled.filter((c) => c.cardType === "Entity").length,
  Rite: compiled.filter((c) => c.cardType === "Rite").length,
  Flash: compiled.filter((c) => c.cardType === "Flash").length,
  Relic: compiled.filter((c) => c.cardType === "Relic").length,
};

const HYPER_CARDS = [
  {
    hyperCode: "AWK-H01",
    epithet: "Sovereign Seraph of the Sunspire",
    baseCollectorNumber: 24,
    collectorNumber: 901,
    name: "Citadel Seraph",
    slug: "citadel-seraph",
    faction: "Solari",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 7,
    power: 5,
    health: 7,
    keywords: ["Evasive", "Guard"],
    archetype: "Vanguard",
    description: "When deployed, other Entities you control gain Guard until your next turn.",
    lore: "Six wings of molten dawn unfurl above the Citadel—where her aureole blazes, no shadow dares cross.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H01_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_024_art.webp",
    bossAct: 1,
    bossMechanic: "Solar Aureole: Grants all allies Radiant Shield every 4 seconds.",
  },
  {
    hyperCode: "AWK-H02",
    epithet: "Cataclysm of First Light",
    baseCollectorNumber: 9,
    collectorNumber: 902,
    name: "Solar Flare",
    slug: "solar-flare",
    faction: "Solari",
    cardType: "Rite",
    rarity: "Hyper",
    cost: 6,
    power: 6,
    health: 8,
    keywords: ["Shield"],
    archetype: "Arcanist",
    description: "Deal 4 damage to all opposing Entities.",
    lore: "A thousand years of stored solar prayer unleashed in one horizon-shattering heartbeat.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H02_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_009_art.webp",
    bossAct: 1,
    bossMechanic: "Cataclysmic Pulse: Unleashes a sweeping solar wave across all player tiles.",
  },
  {
    hyperCode: "AWK-H03",
    epithet: "Monarch of the Eternal Eclipse",
    baseCollectorNumber: 30,
    collectorNumber: 903,
    name: "The Nightfall King",
    slug: "the-nightfall-king",
    faction: "Umbri",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 7,
    power: 7,
    health: 7,
    keywords: ["Lifesteal"],
    archetype: "Shadowblade",
    description: "When deployed, return target Entity from your Void to play.",
    lore: "Crowned in graveglass and crowned again in silence—even death kneels when he calls a name.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H03_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_030_art.webp",
    bossAct: 2,
    bossMechanic: "Void Reanimation: Drains life and empowers fallen Umbri echoes.",
  },
  {
    hyperCode: "AWK-H04",
    epithet: "Titan of the Abyssal Throne",
    baseCollectorNumber: 212,
    collectorNumber: 904,
    name: "Void Leviathan",
    slug: "void-leviathan",
    faction: "Umbri",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 8,
    power: 9,
    health: 9,
    keywords: ["Overwhelm", "Lethal"],
    archetype: "Titan",
    description: "When deployed, your opponent sacrifices an Entity.",
    lore: "Beneath the fractured plates it waits; one tribute is demanded for every breath the living take.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H04_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_212_art.webp",
    bossAct: 2,
    bossMechanic: "Abyssal Tribute: Strikes with crushing Overwhelm and armor shred.",
  },
  {
    hyperCode: "AWK-H05",
    epithet: "Primordial Heart of Aethelgard",
    baseCollectorNumber: 55,
    collectorNumber: 905,
    name: "Gaia, The World-Soul",
    slug: "gaia-the-world-soul",
    faction: "Terra",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 8,
    power: 6,
    health: 6,
    keywords: ["Overwhelm", "Guard"],
    archetype: "Titan",
    description: "Costs 1 less for each Glimmer Node you control.",
    lore: "Every mountain ridge is her shoulder; every leyline river is the emerald pulse beneath her bark.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H05_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_055_art.webp",
    bossAct: 3,
    bossMechanic: "World-Soul Regeneration: Regenerates massive Health while trampling the frontline.",
  },
  {
    hyperCode: "AWK-H06",
    epithet: "Apex Wyrm of Living Emerald",
    baseCollectorNumber: 266,
    collectorNumber: 906,
    name: "Primeval Hydra",
    slug: "primeval-hydra",
    faction: "Terra",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 7,
    power: 7,
    health: 7,
    keywords: ["Overwhelm"],
    archetype: "Titan",
    description: "Whenever this Entity survives damage, it gets +2/+2.",
    lore: "Rend its canopy-plated scales with steel or spell, and the ancient wild answers with twice the fangs.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H06_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_266_art.webp",
    bossAct: 3,
    bossMechanic: "Hydra Adaptation: Grows stronger each time it survives an attack.",
  },
  {
    hyperCode: "AWK-H07",
    epithet: "Astral Core of the Conclave",
    baseCollectorNumber: 99,
    collectorNumber: 907,
    name: "Singularity Engine",
    slug: "singularity-engine",
    faction: "Aether",
    cardType: "Entity",
    rarity: "Hyper",
    cost: 7,
    power: 7,
    health: 7,
    keywords: ["Evasive", "Shield"],
    archetype: "Arcanist",
    description: "At your End Phase, if you cast three or more Spells this turn, deal 5 damage to the enemy Nexus.",
    lore: "A captive star suspended in chronal brass—turning pure incantation into reality-rending thunder.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H07_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_099_art.webp",
    bossAct: 4,
    bossMechanic: "Chronal Overload: Fires rapid astral bursts across the tactical grid.",
  },
  {
    hyperCode: "AWK-H08",
    epithet: "Shatterer of the Continuum",
    baseCollectorNumber: 84,
    collectorNumber: 908,
    name: "Reality Fracture",
    slug: "reality-fracture",
    faction: "Aether",
    cardType: "Rite",
    rarity: "Hyper",
    cost: 6,
    power: 8,
    health: 9,
    keywords: ["Evasive"],
    archetype: "Arcanist",
    description: "Return all Entities to their owners' hands.",
    lore: "When the mirror-sky cracks, whole legions are rewound into echoes of a war not yet fought.",
    cardUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-cards/AWK_H08_hyper_v3.webp",
    artUrl: "https://wqnuijtdmorxprhl.public.blob.vercel-storage.com/glimmerfall/awk-art/AWK_084_art.webp",
    bossAct: 4,
    bossMechanic: "Continuum Rift: Stuns and displaces frontline champions with temporal shockwaves.",
  },
];

const tsSource = `// Auto-generated from canonical First Edition: The Awakening (AWK) 322-card dataset + 8 Hyper Rare Chase Cards.
// Counts: ${counts.total} total (${counts.Entity} Entities, ${counts.Rite} Rites, ${counts.Flash} Flashes, ${counts.Relic} Relics) + 8 Hyper Rares.

export type Faction = "Solari" | "Umbri" | "Terra" | "Aether";
export type CardType = "Entity" | "Rite" | "Flash" | "Relic";
export type Rarity = "Common" | "Uncommon" | "Rare" | "Epic" | "Mythic" | "Hyper";
export type Archetype = "Vanguard" | "Aerial" | "Shadowblade" | "Titan" | "Bastion" | "Arcanist";

export interface CatalogCard {
  collectorNumber: number;
  name: string;
  slug: string;
  cardType: CardType;
  faction: Faction;
  rarity: Rarity;
  cost: number;
  tierCost: number;
  power: number | null;
  health: number | null;
  keywords: string[];
  archetype: Archetype;
  description: string;
  lore: string;
  cardUrl: string;
  artUrl: string;
}

export interface HyperRareCard extends Omit<CatalogCard, "tierCost"> {
  hyperCode: string;
  epithet: string;
  baseCollectorNumber: number;
  bossAct: number;
  bossMechanic: string;
}

export const CARDS_CATALOG: CatalogCard[] = ${JSON.stringify(compiled, null, 2)};

export const HYPER_RARE_CARDS: HyperRareCard[] = ${JSON.stringify(HYPER_CARDS, null, 2)};

export const ENTITY_CARDS: CatalogCard[] = CARDS_CATALOG.filter((c) => c.cardType === "Entity");
export const RITE_CARDS: CatalogCard[] = CARDS_CATALOG.filter((c) => c.cardType === "Rite");
export const FLASH_CARDS: CatalogCard[] = CARDS_CATALOG.filter((c) => c.cardType === "Flash");
export const RELIC_CARDS: CatalogCard[] = CARDS_CATALOG.filter((c) => c.cardType === "Relic");

export const CARD_BY_NUMBER: Record<number, CatalogCard> = Object.fromEntries(
  CARDS_CATALOG.map((c) => [c.collectorNumber, c])
);

export const CARD_BY_NAME: Record<string, CatalogCard> = Object.fromEntries(
  CARDS_CATALOG.map((c) => [c.name.toLowerCase(), c])
);

export function kebabSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
`;

fs.writeFileSync(OUT_FILE, tsSource, "utf8");
console.log("Compiled cards catalog:", counts, "+ 8 Hyper Rares ->", OUT_FILE);
