import { describe, expect, it, beforeEach } from "vitest";
import {
  CARDS_CATALOG,
  CARD_BY_NUMBER,
  ENTITY_CARDS,
  FLASH_CARDS,
  HYPER_RARE_CARDS,
  RELIC_CARDS,
  RITE_CARDS,
} from "../src/data/cardsCatalog";
import { OFFICIAL_STARTER_DECKS } from "../src/data/universeData";
import {
  castFlashIntervention,
  initCombatState,
  runCombatToCompletion,
} from "../src/engine/combatEngine";
import {
  buildPoolFromStarterDeck,
  exportWarbandToTcgDecklist,
  parseCustomDeckList,
} from "../src/engine/deckImporter";
import {
  calculateWaveIncome,
  createRosterUnitFromCard,
  getUnitEffectiveStats,
  resolveAscensionMerges,
} from "../src/engine/economy";
import { toFlashSlot, toRelicBonus } from "../src/engine/relicsRitesFlashes";
import { computeSynergies } from "../src/engine/synergies";
import {
  persistControlMode,
  resolveInitialControlMode,
  withControlsParam,
} from "../src/lib/controlMode";

describe("1. Canonical 322-Card & 8-Hyper-Rare Catalog Integrity", () => {
  it("loads all 322 AWK cards with exact type distribution and valid Blob CDN URLs", () => {
    expect(CARDS_CATALOG.length).toBe(322);
    expect(ENTITY_CARDS.length).toBe(151);
    expect(RITE_CARDS.length).toBe(82);
    expect(FLASH_CARDS.length).toBe(51);
    expect(RELIC_CARDS.length).toBe(38);
    expect(HYPER_RARE_CARDS.length).toBe(8);

    for (const card of CARDS_CATALOG) {
      expect(card.cardUrl).toMatch(
        /^https:\/\/wqnuijtdmorxprhl\.public\.blob\.vercel-storage\.com\/glimmerfall\/awk-cards\/AWK_\d{3}_trim\.webp$/
      );
      expect(card.artUrl).toMatch(
        /^https:\/\/wqnuijtdmorxprhl\.public\.blob\.vercel-storage\.com\/glimmerfall\/awk-art\/AWK_\d{3}_art\.webp$/
      );
    }

    for (const h of HYPER_RARE_CARDS) {
      expect(h.cardUrl).toMatch(/AWK_H0[1-8]_hyper_v3\.webp$/);
    }
  });
});

describe("2. 3-Star Ascension Merging & Relic Preservation", () => {
  it("fuses 3x 1★ into 2★ (1.8x stats) and 3x 2★ into 3★ (3.2x stats) preserving Relics", () => {
    const courier = CARD_BY_NUMBER[11]; // Emberwing Courier
    const shieldRelic = toRelicBonus(CARD_BY_NUMBER[6]); // Radiant Shield
    const cloakRelic = toRelicBonus(CARD_BY_NUMBER[31]); // Shadow Cloak

    const u1 = createRosterUnitFromCard(courier, "u1", null, 3, 1, 1);
    u1.relics = [shieldRelic];
    const u2 = createRosterUnitFromCard(courier, "u2", 0, null, null, 1);
    u2.relics = [cloakRelic];
    const u3 = createRosterUnitFromCard(courier, "u3", 1, null, null, 1);

    const baseStats = getUnitEffectiveStats(createRosterUnitFromCard(courier, "ref", 0));

    const res2 = resolveAscensionMerges([u1, u2, u3]);
    expect(res2.units.length).toBe(1);
    expect(res2.units[0].star).toBe(2);
    expect(res2.units[0].row).toBe(3); // Kept board placement
    expect(res2.units[0].relics.length).toBe(2); // Preserved both Relics
    expect(res2.mergedEvents[0].newStar).toBe(2);

    const stats2NoRelic = getUnitEffectiveStats({ ...res2.units[0], relics: [] });
    expect(stats2NoRelic.power).toBe(Math.round(baseStats.power * 1.8));
    expect(stats2NoRelic.maxHp).toBe(Math.round(baseStats.maxHp * 1.8));

    // Now fuse 3x 2★ into 3★ Sovereign
    const s2a = { ...res2.units[0], uid: "s2a" };
    const s2b = createRosterUnitFromCard(courier, "s2b", 0, null, null, 2);
    const s2c = createRosterUnitFromCard(courier, "s2c", 1, null, null, 2);

    const res3 = resolveAscensionMerges([s2a, s2b, s2c]);
    expect(res3.units.length).toBe(1);
    expect(res3.units[0].star).toBe(3);
    expect(res3.units[0].relics.length).toBe(2);

    const stats3NoRelic = getUnitEffectiveStats({ ...res3.units[0], relics: [] });
    expect(stats3NoRelic.power).toBe(Math.round(baseStats.power * 3.2));
    expect(stats3NoRelic.maxHp).toBe(Math.round(baseStats.maxHp * 3.2));
  });
});

describe("3. Covenant & Archetype Synergy Computation", () => {
  it("deduplicates identical collector numbers and activates 2/4/6 Covenant thresholds", () => {
    const solariEntities = ENTITY_CARDS.filter((c) => c.faction === "Solari").slice(0, 6);
    // Duplicate first entity twice — should still only count as 1 unique Solari
    const dupUnits = [
      createRosterUnitFromCard(solariEntities[0], "a", null, 3, 0),
      createRosterUnitFromCard(solariEntities[0], "b", null, 3, 1),
    ];
    const synDup = computeSynergies(dupUnits);
    expect(synDup.covenants.find((c) => c.faction === "Solari")?.uniqueCount).toBe(1);
    expect(synDup.solariShield).toBe(0);

    // 2 unique Solari -> +150 Shield
    const syn2 = computeSynergies(
      solariEntities.slice(0, 2).map((c, i) => createRosterUnitFromCard(c, `s${i}`, null, 3, i))
    );
    expect(syn2.solariShield).toBe(150);
    expect(syn2.solariSanctuaryHealOnWin).toBe(1);

    // 4 unique Solari -> +350 Shield
    const syn4 = computeSynergies(
      solariEntities.slice(0, 4).map((c, i) => createRosterUnitFromCard(c, `s${i}`, null, 3, i))
    );
    expect(syn4.solariShield).toBe(350);

    // 6 unique Solari -> +700 Shield
    const syn6 = computeSynergies(
      solariEntities.slice(0, 6).map((c, i) => createRosterUnitFromCard(c, `s${i}`, null, 3, i))
    );
    expect(syn6.solariShield).toBe(700);
  });
});

describe("4. Economy & Interest Math (Standard 5G vs. TCG Emberwing 6G Cap)", () => {
  it("calculates base 5G + bank interest + streak bonus and respects commander cap override", () => {
    const std = calculateWaveIncome(64, 3, 0, 5, 0);
    expect(std.baseIncome).toBe(5);
    expect(std.interest).toBe(5); // capped at 5G
    expect(std.streakBonus).toBe(2); // 3-win streak -> +2G
    expect(std.total).toBe(12);

    // Emberwing Courier Tactician raises interest cap to +6G
    const emberwing = calculateWaveIncome(64, 5, 0, 6, 2);
    expect(emberwing.interest).toBe(6);
    expect(emberwing.streakBonus).toBe(3); // 5-win streak -> +3G
    expect(emberwing.decreeBonus).toBe(2);
    expect(emberwing.total).toBe(16);
  });
});

describe("5. Deterministic Combat Simulation", () => {
  it("resolves Guard, Evasive, Lifesteal, Lethal, Shield, and Flash without NaN", () => {
    const templar = createRosterUnitFromCard(CARD_BY_NUMBER[3], "p1", null, 3, 1); // Guard
    const gloomBat = createRosterUnitFromCard(CARD_BY_NUMBER[170], "p2", null, 3, 4); // Evasive, Lifesteal
    const stalker = createRosterUnitFromCard(CARD_BY_NUMBER[26], "e1", null, 1, 1); // Lethal
    const inquisitor = createRosterUnitFromCard(CARD_BY_NUMBER[7], "e2", null, 0, 4); // Shield

    let state = initCombatState([templar, gloomBat], [stalker, inquisitor], []);
    const flash = toFlashSlot(CARD_BY_NUMBER[82]); // Aetheric Blast
    state = castFlashIntervention(state, flash, 0);

    const end = runCombatToCompletion(state);
    expect(end.finished).toBe(true);
    expect(["player", "enemy", "draw"]).toContain(end.winner);
    for (const u of end.units) {
      expect(Number.isNaN(u.hp)).toBe(false);
      expect(Number.isNaN(u.shield)).toBe(false);
      expect(u.hp).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("6. TCG Deck Importer & 40-Card Exporter", () => {
  it("parses all 4 official Starter Decks, custom [AWK #XXX] lists, and exports 40-card lists", () => {
    for (const starter of OFFICIAL_STARTER_DECKS) {
      const parsed = buildPoolFromStarterDeck(starter);
      expect(parsed.pool.totalCards).toBe(40);
      expect(parsed.pool.entityNumbers.length).toBeGreaterThan(5);
    }

    const custom = parseCustomDeckList(
      "3x Emberwing Courier\n2x Dawnblade Templar [AWK #003]\n2x Radiant Shield [AWK #006]\n3x Unmake [AWK #050]"
    );
    expect(custom.pool.entityNumbers).toContain(11);
    expect(custom.pool.entityNumbers).toContain(3);
    expect(custom.pool.relicNumbers).toContain(6);
    expect(custom.pool.flashNumbers).toContain(50);

    const exported = exportWarbandToTcgDecklist([
      createRosterUnitFromCard(CARD_BY_NUMBER[11], "w1", null, 3, 1, 2),
    ]);
    expect(exported).toContain("[AWK #011]");
    const reParsed = parseCustomDeckList(exported);
    expect(reParsed.pool.totalCards).toBe(40);
  });
});

describe("7. Shared Control Mode Cookie & Query Protocol", () => {
  beforeEach(() => {
    document.cookie = "gf_controls=; path=/; max-age=0";
    localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("persists gf_controls cookie & localStorage and prioritizes ?controls=touch", () => {
    persistControlMode("equipment");
    expect(document.cookie).toContain("gf_controls=equipment");
    expect(localStorage.getItem("glimmerfall_control_mode")).toBe("equipment");
    expect(resolveInitialControlMode()).toBe("equipment");

    window.history.replaceState({}, "", "/?controls=touch");
    expect(resolveInitialControlMode()).toBe("touch");

    expect(withControlsParam("https://www.glimmerfalltcg.com/cards", "touch")).toBe(
      "https://www.glimmerfalltcg.com/cards?controls=touch"
    );
  });
});
