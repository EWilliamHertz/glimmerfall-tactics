import { CARD_BY_NUMBER, ENTITY_CARDS, type CatalogCard } from "../data/cardsCatalog";
import type { RosterUnit } from "./types";

export const MAX_BENCH_SLOTS = 8;
export const BASE_DEPLOYMENT_CAP = 3;
export const MAX_DEPLOYMENT_CAP = 7;

export const SURGE_LEVEL_XP_THRESHOLDS: Record<number, number> = {
  1: 4, // Cap 3 -> 4
  2: 8, // Cap 4 -> 5
  3: 16, // Cap 5 -> 6
  4: 24, // Cap 6 -> 7
  5: 0, // Max level (Cap 7)
};

export function getDeploymentCap(commanderLevel: number): number {
  return Math.min(MAX_DEPLOYMENT_CAP, BASE_DEPLOYMENT_CAP + Math.max(0, commanderLevel - 1));
}

export function getStarStatMultiplier(star: 1 | 2 | 3): number {
  if (star === 3) return 3.2;
  if (star === 2) return 1.8;
  return 1.0;
}

export function scaleEntityBasePower(card: CatalogCard): number {
  return Math.max(18, (card.power ?? 2) * 14 + card.tierCost * 8);
}

export function scaleEntityBaseHealth(card: CatalogCard): number {
  return Math.max(160, (card.health ?? 3) * 75 + card.tierCost * 60);
}

export function getUnitEffectiveStats(unit: RosterUnit): { power: number; maxHp: number; shield: number } {
  const mult = getStarStatMultiplier(unit.star);
  let power = Math.round(unit.basePower * mult);
  let maxHp = Math.round(unit.baseHealth * mult);
  let shield = 0;

  for (const r of unit.relics) {
    power += r.powerBonus;
    maxHp += r.healthBonus;
    shield += r.shieldBonus;
  }

  return { power, maxHp, shield };
}

export function createRosterUnitFromCard(
  card: CatalogCard,
  uid: string,
  benchIndex: number | null,
  row: number | null = null,
  col: number | null = null,
  star: 1 | 2 | 3 = 1
): RosterUnit {
  return {
    uid,
    collectorNumber: card.collectorNumber,
    name: card.name,
    slug: card.slug,
    faction: card.faction,
    archetype: card.archetype,
    rarity: card.rarity,
    tierCost: card.tierCost,
    star,
    basePower: scaleEntityBasePower(card),
    baseHealth: scaleEntityBaseHealth(card),
    keywords: [...card.keywords],
    relics: [],
    artUrl: card.artUrl,
    cardUrl: card.cardUrl,
    description: card.description,
    lore: card.lore,
    row,
    col,
    benchIndex,
  };
}

export interface WaveIncomeBreakdown {
  baseIncome: number;
  interest: number;
  streakBonus: number;
  decreeBonus: number;
  total: number;
}

export function calculateWaveIncome(
  currentGlimmer: number,
  winStreak: number,
  lossStreak: number,
  maxInterestCap: number = 5,
  decreeBonus: number = 0
): WaveIncomeBreakdown {
  const baseIncome = 5;
  const rawInterest = Math.floor(Math.max(0, currentGlimmer) / 10);
  const interest = Math.min(maxInterestCap, rawInterest);
  const activeStreak = Math.max(winStreak, lossStreak);
  const streakBonus = activeStreak >= 5 ? 3 : activeStreak >= 3 ? 2 : activeStreak >= 2 ? 1 : 0;
  return {
    baseIncome,
    interest,
    streakBonus,
    decreeBonus,
    total: baseIncome + interest + streakBonus + decreeBonus,
  };
}

export function getUnitRefundValue(unit: RosterUnit): number {
  const copies = unit.star === 3 ? 9 : unit.star === 2 ? 3 : 1;
  const raw = unit.tierCost * copies;
  return unit.star === 1 ? Math.max(1, raw) : Math.max(2, Math.floor(raw * 0.85));
}

export function buySurgeXp(
  commanderLevel: number,
  commanderXp: number,
  glimmer: number,
  cost: number = 4,
  xpGain: number = 4
): { commanderLevel: number; commanderXp: number; glimmer: number; leveledUp: boolean } {
  if (commanderLevel >= 5 || glimmer < cost) {
    return { commanderLevel, commanderXp, glimmer, leveledUp: false };
  }
  let level = commanderLevel;
  let xp = commanderXp + xpGain;
  let leveledUp = false;

  while (level < 5) {
    const needed = SURGE_LEVEL_XP_THRESHOLDS[level];
    if (xp >= needed) {
      xp -= needed;
      level += 1;
      leveledUp = true;
    } else {
      break;
    }
  }
  if (level >= 5) xp = 0;

  return {
    commanderLevel: level,
    commanderXp: xp,
    glimmer: glimmer - cost,
    leveledUp,
  };
}

export interface AscensionMergeResult {
  units: RosterUnit[];
  mergedEvents: Array<{ name: string; newStar: 2 | 3; collectorNumber: number }>;
  overflowRelics: RosterUnit["relics"];
}

/**
 * Automatically fuses any 3 copies of the same 1★ Entity -> 2★, and 3 copies of 2★ -> 3★.
 * Prefers keeping the board placement of the first deployed unit and preserves up to 2 Relics.
 */
export function resolveAscensionMerges(inputUnits: RosterUnit[]): AscensionMergeResult {
  let units = inputUnits.map((u) => ({ ...u, relics: [...u.relics], keywords: [...u.keywords] }));
  const mergedEvents: Array<{ name: string; newStar: 2 | 3; collectorNumber: number }> = [];
  const overflowRelics: RosterUnit["relics"] = [];

  let changed = true;
  while (changed) {
    changed = false;
    for (const targetStar of [1, 2] as const) {
      const groups = new Map<number, RosterUnit[]>();
      for (const u of units) {
        if (u.star === targetStar && !u.isBoss) {
          const list = groups.get(u.collectorNumber) ?? [];
          list.push(u);
          groups.set(u.collectorNumber, list);
        }
      }

      for (const [collectorNumber, group] of groups.entries()) {
        if (group.length >= 3) {
          // Prioritize keeping a unit already on the board
          group.sort((a, b) => {
            const aOnBoard = a.row !== null ? 0 : 1;
            const bOnBoard = b.row !== null ? 0 : 1;
            return aOnBoard - bOnBoard;
          });
          const [primary, second, third] = group;
          const nextStar = (targetStar + 1) as 2 | 3;

          const combinedRelics = [...primary.relics, ...second.relics, ...third.relics];
          const keptRelics = combinedRelics.slice(0, 2);
          const extraRelics = combinedRelics.slice(2);
          overflowRelics.push(...extraRelics);

          const upgraded: RosterUnit = {
            ...primary,
            star: nextStar,
            relics: keptRelics,
          };

          const removedUids = new Set([primary.uid, second.uid, third.uid]);
          units = units.filter((u) => !removedUids.has(u.uid));
          units.push(upgraded);
          mergedEvents.push({ name: primary.name, newStar: nextStar, collectorNumber });
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }

  return { units, mergedEvents, overflowRelics };
}

export function getShopTierWeights(commanderLevel: number): Record<number, number> {
  // Returns probability weights for tiers 1..5
  switch (commanderLevel) {
    case 1:
      return { 1: 65, 2: 30, 3: 5, 4: 0, 5: 0 };
    case 2:
      return { 1: 45, 2: 35, 3: 17, 4: 3, 5: 0 };
    case 3:
      return { 1: 28, 2: 35, 3: 26, 4: 9, 5: 2 };
    case 4:
      return { 1: 18, 2: 27, 3: 30, 4: 18, 5: 7 };
    default:
      return { 1: 12, 2: 20, 3: 28, 4: 25, 5: 15 };
  }
}

export function rollShopOffers(
  commanderLevel: number,
  rng: () => number,
  preferredEntityNumbers: number[] | null = null,
  count: number = 5
): Array<{ offerId: string; collectorNumber: number; purchased: boolean }> {
  const tierWeights = getShopTierWeights(commanderLevel);
  const preferredSet = preferredEntityNumbers && preferredEntityNumbers.length > 0 ? new Set(preferredEntityNumbers) : null;

  const offers: Array<{ offerId: string; collectorNumber: number; purchased: boolean }> = [];
  for (let i = 0; i < count; i++) {
    // 65% chance to draw from imported TCG deck entities when a deck is imported
    let pool: CatalogCard[] = ENTITY_CARDS;
    if (preferredSet && rng() < 0.65) {
      const deckEntities = ENTITY_CARDS.filter((c) => preferredSet.has(c.collectorNumber));
      if (deckEntities.length > 0) pool = deckEntities;
    }

    const weights = pool.map((c) => {
      const base = tierWeights[c.tierCost] ?? 10;
      return Math.max(1, base);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = rng() * total;
    let chosen = pool[0];
    for (let idx = 0; idx < pool.length; idx++) {
      roll -= weights[idx];
      if (roll <= 0) {
        chosen = pool[idx];
        break;
      }
    }

    offers.push({
      offerId: `offer_${i}_${Math.floor(rng() * 1e9)}`,
      collectorNumber: chosen.collectorNumber,
      purchased: false,
    });
  }
  return offers;
}

export function findEntityCard(collectorNumber: number): CatalogCard | undefined {
  const card = CARD_BY_NUMBER[collectorNumber];
  return card && card.cardType === "Entity" ? card : undefined;
}
