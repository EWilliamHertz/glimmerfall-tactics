import type { Archetype, CatalogCard, Faction, HyperRareCard } from "../data/cardsCatalog";
import type { CommanderDef } from "../data/universeData";

export type GameMode = "campaign" | "endless" | "daily";

export interface RelicBonus {
  collectorNumber: number;
  name: string;
  faction: Faction;
  powerBonus: number;
  healthBonus: number;
  shieldBonus: number;
  grantedKeywords: string[];
  description: string;
  artUrl: string;
  cardUrl: string;
}

export interface RiteDecree {
  collectorNumber: number;
  name: string;
  faction: Faction;
  summary: string;
  effectType: "power_pct" | "health_pct" | "glimmer_per_wave" | "shield_flat" | "haste_pct" | "flash_energy";
  effectValue: number;
  artUrl: string;
  cardUrl: string;
  description: string;
}

export interface FlashCardSlot {
  collectorNumber: number;
  name: string;
  faction: Faction;
  energyCost: number;
  effectType: "damage_aoe" | "heal_allies" | "buff_power" | "stun_enemies" | "execute_target";
  effectValue: number;
  description: string;
  artUrl: string;
  cardUrl: string;
}

export interface RosterUnit {
  uid: string;
  collectorNumber: number;
  name: string;
  slug: string;
  faction: Faction;
  archetype: Archetype;
  rarity: CatalogCard["rarity"];
  tierCost: number;
  star: 1 | 2 | 3;
  basePower: number;
  baseHealth: number;
  keywords: string[];
  relics: RelicBonus[];
  artUrl: string;
  cardUrl: string;
  description: string;
  lore: string;
  /** null if on bench */
  row: number | null;
  col: number | null;
  /** index 0..7 if on bench, null if on board */
  benchIndex: number | null;
  isBoss?: boolean;
  hyperCode?: string;
  bossMechanic?: string;
}

export interface ShopOffer {
  offerId: string;
  collectorNumber: number;
  purchased: boolean;
}

export interface CovenantSynergyState {
  faction: Faction;
  uniqueCount: number;
  tier: 0 | 2 | 4 | 6;
  activeBonus: string;
}

export interface ArchetypeSynergyState {
  archetype: Archetype;
  uniqueCount: number;
  active: boolean;
  bonusLabel: string;
}

export interface CombatUnit {
  uid: string;
  team: "player" | "enemy";
  collectorNumber: number;
  name: string;
  faction: Faction;
  archetype: Archetype;
  star: 1 | 2 | 3;
  row: number;
  col: number;
  maxHp: number;
  hp: number;
  shield: number;
  power: number;
  attackIntervalMs: number;
  attackCooldownMs: number;
  mana: number;
  maxMana: number;
  lifesteal: number;
  regenPerSec: number;
  keywords: string[];
  stealthed: boolean;
  shadowMarked: boolean;
  stunMs: number;
  shieldCharge: boolean;
  alive: boolean;
  artUrl: string;
  cardUrl: string;
  isBoss: boolean;
  hyperCode?: string;
  bossMechanic?: string;
  lastTargetUid: string | null;
  damageDealt: number;
  kills: number;
}

export interface FloatingEvent {
  id: string;
  tick: number;
  row: number;
  col: number;
  text: string;
  kind: "damage" | "crit" | "heal" | "shield" | "ability" | "flash" | "death";
}

export interface ProjectileTrace {
  id: string;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  color: string;
  expiresAtTick: number;
}

export interface CombatState {
  tick: number;
  elapsedMs: number;
  units: CombatUnit[];
  events: FloatingEvent[];
  projectiles: ProjectileTrace[];
  flashEnergy: number;
  maxFlashEnergy: number;
  finished: boolean;
  winner: "player" | "enemy" | "draw" | null;
  sanctuaryDamageTaken: number;
  hyperBossSlain: boolean;
  log: string[];
}

export interface ImportedDeckPool {
  id: string;
  name: string;
  faction: Faction | "Multi";
  entityNumbers: number[];
  relicNumbers: number[];
  riteNumbers: number[];
  flashNumbers: number[];
  totalCards: number;
}

export interface RunSnapshot {
  mode: GameMode;
  dailySeed: string | null;
  wave: number;
  act: number;
  sanctuaryHp: number;
  maxSanctuaryHp: number;
  glimmer: number;
  commanderLevel: number; // 1..5 -> deployment cap 3..7
  commanderXp: number;
  winStreak: number;
  lossStreak: number;
  wins: number;
  losses: number;
  score: number;
  shopLocked: boolean;
  shop: ShopOffer[];
  units: RosterUnit[];
  relicInventory: RelicBonus[];
  activeDecrees: RiteDecree[];
  flashBar: FlashCardSlot[];
  commanderId: CommanderDef["id"];
  importedDeck: ImportedDeckPool | null;
  freeRelicReforgesLeft: number;
  pendingDecreeChoices: RiteDecree[] | null;
  forgedThreeStar: boolean;
  slainHyperBosses: string[];
}

export interface WaveDefinition {
  wave: number;
  act: number;
  title: string;
  faction: Faction;
  isBossWave: boolean;
  bossCard?: HyperRareCard;
  enemies: RosterUnit[];
}
