import {
  ENTITY_CARDS,
  FLASH_CARDS,
  HYPER_RARE_CARDS,
  RELIC_CARDS,
  RITE_CARDS,
  type CatalogCard,
  type Faction,
} from "../data/cardsCatalog";
import { CAMPAIGN_ACTS } from "../data/universeData";
import { createRosterUnitFromCard } from "./economy";
import type { FlashCardSlot, RelicBonus, RiteDecree, RosterUnit, WaveDefinition } from "./types";

export function toRelicBonus(card: CatalogCard): RelicBonus {
  const desc = (card.description || "").toLowerCase();
  const grantedKeywords: string[] = [];
  if (desc.includes("guard")) grantedKeywords.push("Guard");
  if (desc.includes("evasive")) grantedKeywords.push("Evasive");
  if (desc.includes("stealth") || desc.includes("cannot be targeted")) grantedKeywords.push("Stealth");
  if (desc.includes("lethal")) grantedKeywords.push("Lethal");
  if (desc.includes("lifesteal")) grantedKeywords.push("Lifesteal");
  if (desc.includes("shield")) grantedKeywords.push("Shield");
  if (desc.includes("overwhelm")) grantedKeywords.push("Overwhelm");

  const baseCost = Math.max(1, card.cost);
  const powerBonus = desc.includes("+2/") || desc.includes("+3/") ? 28 : 14 + baseCost * 4;
  const healthBonus = desc.includes("/+4") || desc.includes("heal") ? 240 : 100 + baseCost * 35;
  const shieldBonus = desc.includes("shield") || desc.includes("guard") ? 140 : 40;

  return {
    collectorNumber: card.collectorNumber,
    name: card.name,
    faction: card.faction,
    powerBonus,
    healthBonus,
    shieldBonus,
    grantedKeywords,
    description: card.description,
    artUrl: card.artUrl,
    cardUrl: card.cardUrl,
  };
}

export function toRiteDecree(card: CatalogCard): RiteDecree {
  const desc = (card.description || "").toLowerCase();
  let effectType: RiteDecree["effectType"] = "power_pct";
  let effectValue = 15;
  let summary = "+15% Warband Attack Power";

  if (desc.includes("glimmer") || desc.includes("energy") || desc.includes("draw")) {
    effectType = "glimmer_per_wave";
    effectValue = 2;
    summary = "+2 Bonus Glimmer after every Wave";
  } else if (desc.includes("heal") || desc.includes("health")) {
    effectType = "health_pct";
    effectValue = 18;
    summary = "+18% Warband Max Health";
  } else if (desc.includes("guard") || desc.includes("shield")) {
    effectType = "shield_flat";
    effectValue = 160;
    summary = "+160 Starting Shield to all Allies";
  } else if (desc.includes("return") || desc.includes("extra turn") || card.faction === "Aether") {
    effectType = "haste_pct";
    effectValue = 18;
    summary = "+18% Attack & Mana Speed";
  } else if (desc.includes("spell") || desc.includes("flash")) {
    effectType = "flash_energy";
    effectValue = 2;
    summary = "+2 Starting Flash Energy each Wave";
  } else {
    effectType = "power_pct";
    effectValue = 16;
    summary = "+16% Warband Attack Power";
  }

  return {
    collectorNumber: card.collectorNumber,
    name: card.name,
    faction: card.faction,
    summary,
    effectType,
    effectValue,
    artUrl: card.artUrl,
    cardUrl: card.cardUrl,
    description: card.description,
  };
}

export function toFlashSlot(card: CatalogCard): FlashCardSlot {
  const desc = (card.description || "").toLowerCase();
  let effectType: FlashCardSlot["effectType"] = "damage_aoe";
  let effectValue = 140;

  if (desc.includes("destroy") || desc.includes("unmake")) {
    effectType = "execute_target";
    effectValue = 360;
  } else if (desc.includes("return") || desc.includes("exhaust") || desc.includes("chrono")) {
    effectType = "stun_enemies";
    effectValue = 2200; // ms stun
  } else if (desc.includes("heal") || desc.includes("restore")) {
    effectType = "heal_allies";
    effectValue = 220;
  } else if (desc.includes("+") || desc.includes("bounty") || desc.includes("gets")) {
    effectType = "buff_power";
    effectValue = 32;
  } else {
    effectType = "damage_aoe";
    effectValue = 155;
  }

  const energyCost = Math.min(5, Math.max(2, card.cost || 2));
  return {
    collectorNumber: card.collectorNumber,
    name: card.name,
    faction: card.faction,
    energyCost,
    effectType,
    effectValue,
    description: card.description,
    artUrl: card.artUrl,
    cardUrl: card.cardUrl,
  };
}

export function rollRelicLoot(rng: () => number, preferredRelics: number[] | null = null): RelicBonus {
  let pool = RELIC_CARDS;
  if (preferredRelics && preferredRelics.length > 0 && rng() < 0.65) {
    const filtered = RELIC_CARDS.filter((c) => preferredRelics.includes(c.collectorNumber));
    if (filtered.length > 0) pool = filtered;
  }
  const picked = pool[Math.floor(rng() * pool.length) % pool.length];
  return toRelicBonus(picked);
}

export function rollDecreeChoices(rng: () => number, preferredRites: number[] | null = null, count = 3): RiteDecree[] {
  const used = new Set<number>();
  const out: RiteDecree[] = [];
  let pool = RITE_CARDS;
  if (preferredRites && preferredRites.length >= count) {
    const filtered = RITE_CARDS.filter((c) => preferredRites.includes(c.collectorNumber));
    if (filtered.length >= count) pool = filtered;
  }
  let guard = 0;
  while (out.length < count && guard < 100) {
    guard++;
    const picked = pool[Math.floor(rng() * pool.length) % pool.length];
    if (!used.has(picked.collectorNumber)) {
      used.add(picked.collectorNumber);
      out.push(toRiteDecree(picked));
    }
  }
  return out;
}

export function getDefaultFlashBar(preferredFlashes: number[] | null = null): FlashCardSlot[] {
  // Iconic canonical flashes: Nature's Bounty (#54), Chrono Shift (#79), Aetheric Blast (#82), Unmake (#50)
  const fallbackNums = [54, 79, 82];
  const nums = preferredFlashes && preferredFlashes.length > 0 ? preferredFlashes.slice(0, 3) : fallbackNums;
  const slots: FlashCardSlot[] = [];
  for (const n of nums) {
    const card = FLASH_CARDS.find((c) => c.collectorNumber === n);
    if (card) slots.push(toFlashSlot(card));
  }
  while (slots.length < 3) {
    const next = FLASH_CARDS.find((c) => !slots.some((s) => s.collectorNumber === c.collectorNumber));
    if (!next) break;
    slots.push(toFlashSlot(next));
  }
  return slots;
}

export function generateWaveDefinition(wave: number, rng: () => number): WaveDefinition {
  const actIndex = Math.min(3, Math.floor((wave - 1) / 5));
  const actMeta = CAMPAIGN_ACTS[actIndex];
  const isBossWave = wave % 5 === 0;
  const faction: Faction = wave <= 20 ? actMeta.faction : (["Solari", "Umbri", "Terra", "Aether"][(wave - 1) % 4] as Faction);

  const factionEntities = ENTITY_CARDS.filter((c) => c.faction === faction);
  const enemies: RosterUnit[] = [];

  // Scale enemy count from 2 (Wave 1) up to 6 (Wave 20+)
  const baseCount = isBossWave ? Math.min(4, 2 + Math.floor(wave / 6)) : Math.min(6, 2 + Math.floor(wave / 3));
  const scaleFactor = 0.85 + wave * 0.14;

  const occupied = new Set<string>();
  const placeSlot = (preferFront: boolean): { row: number; col: number } => {
    const rows = preferFront ? [1, 0] : [0, 1];
    for (const r of rows) {
      for (let attempts = 0; attempts < 12; attempts++) {
        const col = Math.floor(rng() * 6);
        const key = `${r},${col}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          return { row: r, col };
        }
      }
      for (let col = 0; col < 6; col++) {
        const key = `${r},${col}`;
        if (!occupied.has(key)) {
          occupied.add(key);
          return { row: r, col };
        }
      }
    }
    return { row: 0, col: 0 };
  };

  let bossCard = undefined;
  if (isBossWave) {
    const hyperIdx = ((Math.floor(wave / 5) - 1) * 2 + (wave > 20 ? 1 : 0)) % HYPER_RARE_CARDS.length;
    bossCard = HYPER_RARE_CARDS[hyperIdx];
    const slot = placeSlot(true);
    const bossUnit: RosterUnit = {
      uid: `boss_${wave}_${bossCard.hyperCode}`,
      collectorNumber: bossCard.collectorNumber,
      name: bossCard.name,
      slug: bossCard.slug,
      faction: bossCard.faction,
      archetype: bossCard.archetype,
      rarity: "Hyper",
      tierCost: 5,
      star: wave >= 15 ? 3 : 2,
      basePower: Math.round((bossCard.power ?? 7) * 18 * (1 + (wave - 5) * 0.05)),
      baseHealth: Math.round((bossCard.health ?? 7) * 175 * (1 + (wave - 5) * 0.09)),
      keywords: [...bossCard.keywords],
      relics: [],
      artUrl: bossCard.artUrl,
      cardUrl: bossCard.cardUrl,
      description: bossCard.description,
      lore: bossCard.lore,
      row: slot.row,
      col: slot.col,
      benchIndex: null,
      isBoss: true,
      hyperCode: bossCard.hyperCode,
      bossMechanic: bossCard.bossMechanic,
    };
    enemies.push(bossUnit);
  }

  for (let i = 0; i < baseCount; i++) {
    const pool = factionEntities.length > 0 ? factionEntities : ENTITY_CARDS;
    const card = pool[Math.floor(rng() * pool.length) % pool.length];
    const preferFront = card.archetype === "Vanguard" || card.archetype === "Titan" || card.archetype === "Bastion";
    const slot = placeSlot(preferFront);
    const star: 1 | 2 | 3 = wave >= 18 ? 3 : wave >= 9 && i === 0 ? 2 : 1;
    const unit = createRosterUnitFromCard(card, `enemy_${wave}_${i}`, null, slot.row, slot.col, star);
    unit.basePower = Math.round(unit.basePower * scaleFactor * 0.72);
    unit.baseHealth = Math.round(unit.baseHealth * scaleFactor * 0.76);
    enemies.push(unit);
  }

  return {
    wave,
    act: Math.min(4, actIndex + 1),
    title: isBossWave && bossCard ? `BOSS: ${bossCard.name} (${bossCard.hyperCode})` : `${actMeta.name} · Wave ${wave}`,
    faction,
    isBossWave,
    bossCard,
    enemies,
  };
}
