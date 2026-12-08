import { CARD_BY_NAME, CARD_BY_NUMBER, type CatalogCard, type Faction } from "../data/cardsCatalog";
import { OFFICIAL_STARTER_DECKS, type StarterDeckDef } from "../data/universeData";
import type { ImportedDeckPool, RosterUnit } from "./types";

export interface ParsedDeckResult {
  pool: ImportedDeckPool;
  matchedCards: Array<{ card: CatalogCard; qty: number }>;
  unmatchedLines: string[];
}

export function buildPoolFromStarterDeck(deck: StarterDeckDef): ParsedDeckResult {
  const matchedCards: Array<{ card: CatalogCard; qty: number }> = [];
  const entitySet = new Set<number>();
  const relicSet = new Set<number>();
  const riteSet = new Set<number>();
  const flashSet = new Set<number>();
  let totalCards = 0;

  for (const entry of deck.entries) {
    const card = CARD_BY_NUMBER[entry.collectorNumber] ?? CARD_BY_NAME[entry.name.toLowerCase()];
    if (!card) continue;
    matchedCards.push({ card, qty: entry.qty });
    totalCards += entry.qty;
    if (card.cardType === "Entity") entitySet.add(card.collectorNumber);
    if (card.cardType === "Relic") relicSet.add(card.collectorNumber);
    if (card.cardType === "Rite") riteSet.add(card.collectorNumber);
    if (card.cardType === "Flash") flashSet.add(card.collectorNumber);
  }

  return {
    pool: {
      id: deck.id,
      name: deck.name,
      faction: deck.faction,
      entityNumbers: Array.from(entitySet),
      relicNumbers: Array.from(relicSet),
      riteNumbers: Array.from(riteSet),
      flashNumbers: Array.from(flashSet),
      totalCards,
    },
    matchedCards,
    unmatchedLines: [],
  };
}

/**
 * Parses plain-text decklists like:
 *   3x Emberwing Courier
 *   2x Radiant Shield [AWK #006]
 *   [AWK #011]
 * OR JSON arrays from www.glimmerfalltcg.com/deck-builder.
 */
export function parseCustomDeckList(rawInput: string, deckName = "Custom TCG Warband"): ParsedDeckResult {
  const trimmed = rawInput.trim();
  const matchedMap = new Map<number, { card: CatalogCard; qty: number }>();
  const unmatchedLines: string[] = [];

  // Try JSON format first
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.cards) ? parsed.cards : [];
      for (const item of list) {
        const num = Number(item.collector_number ?? item.collectorNumber ?? item.number);
        const qty = Math.max(1, Number(item.qty ?? item.quantity ?? item.count ?? 1));
        const name = typeof item.name === "string" ? item.name.trim().toLowerCase() : "";
        const card = (!Number.isNaN(num) && CARD_BY_NUMBER[num]) || (name ? CARD_BY_NAME[name] : undefined);
        if (card) {
          const prev = matchedMap.get(card.collectorNumber);
          matchedMap.set(card.collectorNumber, { card, qty: (prev?.qty ?? 0) + qty });
        }
      }
      if (matchedMap.size > 0) {
        return finalizeParsedResult(matchedMap, unmatchedLines, deckName);
      }
    } catch {
      // Fallback to line-by-line parser
    }
  }

  const lines = trimmed.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//") || line.startsWith("---")) continue;

    // Extract optional quantity prefix: "3x ", "3 ", "x3 "
    let qty = 1;
    let body = line;
    const qtyMatch = body.match(/^(\d+)\s*x?\s+(.+)$/i);
    if (qtyMatch) {
      qty = Math.min(3, Math.max(1, Number(qtyMatch[1])));
      body = qtyMatch[2].trim();
    }

    // Check for [AWK #011] or AWK-011 or #011
    let card: CatalogCard | undefined;
    const numMatch = body.match(/\[?\s*AWK\s*[#-]?\s*(\d{1,3})\s*\]?/i) ?? body.match(/#(\d{1,3})\b/);
    if (numMatch) {
      const num = Number(numMatch[1]);
      card = CARD_BY_NUMBER[num];
    }

    if (!card) {
      // Clean trailing metadata like "(HOLO)", "| Entity | ..."
      const cleanedName = body
        .replace(/\[.*?\]/g, "")
        .replace(/\(.*?\)/g, "")
        .split("|")[0]
        .trim()
        .toLowerCase();
      card = CARD_BY_NAME[cleanedName];
    }

    if (card) {
      const prev = matchedMap.get(card.collectorNumber);
      matchedMap.set(card.collectorNumber, { card, qty: (prev?.qty ?? 0) + qty });
    } else {
      unmatchedLines.push(line);
    }
  }

  return finalizeParsedResult(matchedMap, unmatchedLines, deckName);
}

function finalizeParsedResult(
  matchedMap: Map<number, { card: CatalogCard; qty: number }>,
  unmatchedLines: string[],
  deckName: string
): ParsedDeckResult {
  const matchedCards = Array.from(matchedMap.values());
  const entityNumbers: number[] = [];
  const relicNumbers: number[] = [];
  const riteNumbers: number[] = [];
  const flashNumbers: number[] = [];
  const factionCounts: Record<Faction, number> = { Solari: 0, Umbri: 0, Terra: 0, Aether: 0 };
  let totalCards = 0;

  for (const { card, qty } of matchedCards) {
    totalCards += qty;
    factionCounts[card.faction] += qty;
    if (card.cardType === "Entity") entityNumbers.push(card.collectorNumber);
    if (card.cardType === "Relic") relicNumbers.push(card.collectorNumber);
    if (card.cardType === "Rite") riteNumbers.push(card.collectorNumber);
    if (card.cardType === "Flash") flashNumbers.push(card.collectorNumber);
  }

  const activeFactions = (Object.entries(factionCounts) as Array<[Faction, number]>).filter(([, c]) => c > 0);
  const dominantFaction: Faction | "Multi" =
    activeFactions.length === 1 ? activeFactions[0][0] : activeFactions.length > 1 ? "Multi" : "Solari";

  return {
    pool: {
      id: `custom_${Date.now()}`,
      name: deckName,
      faction: dominantFaction,
      entityNumbers,
      relicNumbers,
      riteNumbers,
      flashNumbers,
      totalCards,
    },
    matchedCards,
    unmatchedLines,
  };
}

/**
 * Exports the player's current Tactics Warband back as a 40-card decklist
 * ready to paste into https://www.glimmerfalltcg.com/deck-builder.
 */
export function exportWarbandToTcgDecklist(units: RosterUnit[], warbandName = "GlimmerFall Tactics Warband"): string {
  const lines: string[] = [
    `# ${warbandName} (Exported from GlimmerFall: Tactics -> https://www.glimmerfalltcg.com)`,
  ];

  const counts = new Map<number, { name: string; qty: number; faction: Faction }>();
  for (const u of units) {
    if (u.isBoss || u.collectorNumber > 322) continue;
    const prev = counts.get(u.collectorNumber);
    const addQty = u.star === 3 ? 3 : u.star === 2 ? 2 : 1;
    counts.set(u.collectorNumber, {
      name: u.name,
      qty: Math.min(3, (prev?.qty ?? 0) + addQty),
      faction: u.faction,
    });
    for (const r of u.relics) {
      const rPrev = counts.get(r.collectorNumber);
      counts.set(r.collectorNumber, {
        name: r.name,
        qty: Math.min(3, (rPrev?.qty ?? 0) + 1),
        faction: r.faction,
      });
    }
  }

  // Pad up to 40 cards using dominant faction starter deck cards so it's immediately legal for TCG Arena
  let total = Array.from(counts.values()).reduce((acc, v) => acc + v.qty, 0);
  const factionTotals: Record<Faction, number> = { Solari: 0, Umbri: 0, Terra: 0, Aether: 0 };
  for (const v of counts.values()) factionTotals[v.faction] += v.qty;
  const topFaction = (Object.entries(factionTotals).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Solari") as Faction;
  const starter = OFFICIAL_STARTER_DECKS.find((d) => d.faction === topFaction) ?? OFFICIAL_STARTER_DECKS[0];

  for (const entry of starter.entries) {
    if (total >= 40) break;
    const existing = counts.get(entry.collectorNumber);
    const room = Math.min(3 - (existing?.qty ?? 0), 40 - total);
    if (room > 0) {
      counts.set(entry.collectorNumber, {
        name: entry.name,
        qty: (existing?.qty ?? 0) + room,
        faction: starter.faction,
      });
      total += room;
    }
  }

  for (const [num, info] of counts.entries()) {
    const p3 = String(num).padStart(3, "0");
    lines.push(`${info.qty}x ${info.name} [AWK #${p3}]`);
  }

  return lines.join("\n");
}
