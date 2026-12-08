import type { Archetype, Faction } from "../data/cardsCatalog";
import type { ArchetypeSynergyState, CovenantSynergyState, RosterUnit } from "./types";

const FACTIONS: Faction[] = ["Solari", "Umbri", "Terra", "Aether"];
const ARCHETYPES: Archetype[] = ["Vanguard", "Aerial", "Shadowblade", "Titan", "Bastion", "Arcanist"];

export interface SynergySummary {
  covenants: CovenantSynergyState[];
  archetypes: ArchetypeSynergyState[];
  solariShield: number;
  solariSanctuaryHealOnWin: number;
  umbriLifesteal: number;
  umbriShadowMark: boolean;
  terraBonusHp: number;
  terraRegenPct: number;
  aetherHastePct: number;
  aetherFlashRefund: number;
}

export function computeSynergies(boardUnits: RosterUnit[]): SynergySummary {
  const uniqueByFaction: Record<Faction, Set<number>> = {
    Solari: new Set(),
    Umbri: new Set(),
    Terra: new Set(),
    Aether: new Set(),
  };

  const uniqueByArchetype: Record<Archetype, Set<number>> = {
    Vanguard: new Set(),
    Aerial: new Set(),
    Shadowblade: new Set(),
    Titan: new Set(),
    Bastion: new Set(),
    Arcanist: new Set(),
  };

  for (const unit of boardUnits) {
    uniqueByFaction[unit.faction].add(unit.collectorNumber);
    uniqueByArchetype[unit.archetype].add(unit.collectorNumber);
  }

  const getTier = (count: number): 0 | 2 | 4 | 6 => {
    if (count >= 6) return 6;
    if (count >= 4) return 4;
    if (count >= 2) return 2;
    return 0;
  };

  const solariTier = getTier(uniqueByFaction.Solari.size);
  const umbriTier = getTier(uniqueByFaction.Umbri.size);
  const terraTier = getTier(uniqueByFaction.Terra.size);
  const aetherTier = getTier(uniqueByFaction.Aether.size);

  const solariShield = solariTier === 6 ? 700 : solariTier === 4 ? 350 : solariTier === 2 ? 150 : 0;
  const solariSanctuaryHealOnWin = solariTier >= 2 ? 1 : 0;

  const umbriLifesteal = umbriTier === 6 ? 0.7 : umbriTier === 4 ? 0.4 : umbriTier === 2 ? 0.2 : 0;
  const umbriShadowMark = umbriTier >= 2;

  const terraBonusHp = terraTier === 6 ? 950 : terraTier === 4 ? 500 : terraTier === 2 ? 200 : 0;
  const terraRegenPct = terraTier === 6 ? 0.1 : terraTier === 4 ? 0.06 : terraTier === 2 ? 0.03 : 0;

  const aetherHastePct = aetherTier === 6 ? 0.95 : aetherTier === 4 ? 0.55 : aetherTier === 2 ? 0.25 : 0;
  const aetherFlashRefund = aetherTier >= 2 ? 1 : 0;

  const covenants: CovenantSynergyState[] = FACTIONS.map((faction) => {
    const uniqueCount = uniqueByFaction[faction].size;
    const tier = getTier(uniqueCount);
    let activeBonus = "Inactive (2/4/6)";
    if (faction === "Solari" && tier > 0) activeBonus = `+${solariShield} Shield · +1 Sanctuary HP on win`;
    if (faction === "Umbri" && tier > 0) activeBonus = `+${Math.round(umbriLifesteal * 100)}% Lifesteal · Shadow Mark`;
    if (faction === "Terra" && tier > 0) activeBonus = `+${terraBonusHp} HP · ${Math.round(terraRegenPct * 100)}%/s Regen`;
    if (faction === "Aether" && tier > 0) activeBonus = `+${Math.round(aetherHastePct * 100)}% Haste · -1 Flash Cost`;
    return { faction, uniqueCount, tier, activeBonus };
  });

  const archetypeDescriptions: Record<Archetype, string> = {
    Vanguard: "Frontline Guard priority · +120 Shield",
    Aerial: "Evasive backline leap · +15% Attack Speed",
    Shadowblade: "Stealth / Lethal opener · +20% Crit Power",
    Titan: "Overwhelm cleave · +180 Max Health",
    Bastion: "Absorbs first hit · +10% Damage Reduction",
    Arcanist: "+25% Mana generation & Flash potency",
  };

  const archetypes: ArchetypeSynergyState[] = ARCHETYPES.map((archetype) => {
    const uniqueCount = uniqueByArchetype[archetype].size;
    return {
      archetype,
      uniqueCount,
      active: uniqueCount >= 2,
      bonusLabel: archetypeDescriptions[archetype],
    };
  });

  return {
    covenants,
    archetypes,
    solariShield,
    solariSanctuaryHealOnWin,
    umbriLifesteal,
    umbriShadowMark,
    terraBonusHp,
    terraRegenPct,
    aetherHastePct,
    aetherFlashRefund,
  };
}
