import React, { useState } from "react";
import { Check, Copy, Download, ExternalLink, Layers, Sparkles, Upload, X } from "lucide-react";
import { FACTIONS_META, OFFICIAL_STARTER_DECKS } from "../data/universeData";
import {
  buildPoolFromStarterDeck,
  exportWarbandToTcgDecklist,
  parseCustomDeckList,
} from "../engine/deckImporter";
import type { ImportedDeckPool, RosterUnit } from "../engine/types";
import { type ControlMode, sendUniverseTelemetry, withControlsParam } from "../lib/controlMode";

interface DeckImporterModalProps {
  open: boolean;
  onClose: () => void;
  controlMode: ControlMode;
  activeDeck: ImportedDeckPool | null;
  onApplyDeck: (pool: ImportedDeckPool | null) => void;
  currentUnits: RosterUnit[];
}

export const DeckImporterModal: React.FC<DeckImporterModalProps> = ({
  open,
  onClose,
  controlMode,
  activeDeck,
  onApplyDeck,
  currentUnits,
}) => {
  const [rawText, setRawText] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const exportedText = exportWarbandToTcgDecklist(currentUnits);

  const handleImportStarter = (deckId: string) => {
    const deck = OFFICIAL_STARTER_DECKS.find((d) => d.id === deckId);
    if (!deck) return;
    const res = buildPoolFromStarterDeck(deck);
    onApplyDeck(res.pool);
    sendUniverseTelemetry("deck_import", controlMode, { kind: "starter", deckId });
    setStatusMsg(
      `Imported "${deck.name}" (${res.pool.entityNumbers.length} Entities, ${res.pool.relicNumbers.length} Relics, ${res.pool.flashNumbers.length} Flashes). Shop now favors this deck!`
    );
  };

  const handleParseCustom = () => {
    if (!rawText.trim()) return;
    const res = parseCustomDeckList(rawText, "Imported TCG Deck");
    if (res.pool.entityNumbers.length === 0) {
      setStatusMsg("No matching AWK Entities found. Try lines like '3x Emberwing Courier' or '[AWK #011]'.");
      return;
    }
    onApplyDeck(res.pool);
    sendUniverseTelemetry("deck_import", controlMode, {
      kind: "custom",
      matchedCount: res.matchedCards.length,
    });
    setStatusMsg(
      `Imported ${res.matchedCards.length} unique cards (${res.pool.entityNumbers.length} Entities).` +
        (res.unmatchedLines.length > 0 ? ` (${res.unmatchedLines.length} lines skipped)` : "")
    );
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="gf-modal-backdrop" role="dialog" aria-modal="true" aria-label="TCG Deck Bridge">
      <div className="gf-modal-panel gf-modal-wide">
        <div className="gf-modal-header">
          <div className="gf-flex-row">
            <Layers size={18} className="gf-text-gold" />
            <h2 className="gf-cinzel">TCG Starter Deck & Warband Bridge</h2>
          </div>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="gf-drawer-body">
          <div className="gf-flex-between">
            <p className="gf-muted">
              Import any official 40-card Starter Deck or custom{" "}
              <a
                href={withControlsParam("https://www.glimmerfalltcg.com/deck-builder", controlMode)}
                target="_blank"
                rel="noopener noreferrer"
                className="gf-link-gold"
              >
                www.glimmerfalltcg.com
              </a>{" "}
              decklist to weight your Draft Shop, Relic drops, and Flash bar!
            </p>
            {activeDeck && (
              <button
                type="button"
                className="gf-btn-ghost"
                onClick={() => {
                  onApplyDeck(null);
                  setStatusMsg("Reset Draft Shop to full 151-Entity Awakening Pool.");
                }}
              >
                Reset to Full 151 Pool
              </button>
            )}
          </div>

          {statusMsg && <div className="gf-success-banner">{statusMsg}</div>}

          <h4 className="gf-cinzel gf-section-h4">
            <Sparkles size={14} /> 1-Click Official TCG Starter Decks (40 Cards Each)
          </h4>
          <div className="gf-starter-grid">
            {OFFICIAL_STARTER_DECKS.map((deck) => {
              const meta = FACTIONS_META[deck.faction];
              const isActive = activeDeck?.id === deck.id;
              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => handleImportStarter(deck.id)}
                  className={`gf-starter-card ${isActive ? "active" : ""}`}
                  style={{ ["--site-accent" as string]: meta.accent }}
                >
                  <img src={deck.showcaseArt} alt={deck.name} />
                  <div className="gf-starter-info">
                    <div className="gf-xs" style={{ color: meta.accent }}>
                      {deck.faction} · {deck.sku}
                    </div>
                    <div className="gf-cinzel">{deck.name}</div>
                    <p className="gf-xs gf-muted">{deck.playstyle}</p>
                    <span className="gf-pill-gold">
                      {isActive ? "✦ Active Warband Pool" : "Import Deck"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="gf-two-col">
            <div>
              <h4 className="gf-cinzel gf-section-h4">
                <Upload size={14} /> Import Custom TCG Decklist
              </h4>
              <textarea
                rows={6}
                className="gf-textarea"
                placeholder={"3x Emberwing Courier\n2x Dawnblade Templar [AWK #003]\n2x Radiant Shield [AWK #006]\n...or paste JSON from www.glimmerfalltcg.com"}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
              />
              <button type="button" className="gf-btn-primary" onClick={handleParseCustom}>
                Parse & Weight Shop Pool
              </button>
            </div>

            <div>
              <h4 className="gf-cinzel gf-section-h4">
                <Download size={14} /> Export Tactics Warband to TCG (40 Cards)
              </h4>
              <textarea rows={6} className="gf-textarea gf-mono" readOnly value={exportedText} />
              <div className="gf-flex-row">
                <button type="button" className="gf-btn-gold" onClick={handleCopyExport}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? "Copied 40-Card List!" : "Copy for TCG Deck Builder"}</span>
                </button>
                <a
                  href={withControlsParam("https://www.glimmerfalltcg.com/deck-builder", controlMode)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gf-btn-ghost"
                >
                  Open TCG Builder <ExternalLink size={13} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
