import React, { useState } from "react";
import { BookOpen, ExternalLink, Sparkles, X } from "lucide-react";
import { CARD_BY_NUMBER, kebabSlug, type CatalogCard } from "../data/cardsCatalog";
import { FACTIONS_META } from "../data/universeData";
import { getUnitEffectiveStats } from "../engine/economy";
import type { RosterUnit } from "../engine/types";
import { type ControlMode, withControlsParam } from "../lib/controlMode";

interface CardInspectDrawerProps {
  unit: RosterUnit | null;
  card?: CatalogCard | null;
  onClose: () => void;
  controlMode: ControlMode;
}

export const CardInspectDrawer: React.FC<CardInspectDrawerProps> = ({
  unit,
  card,
  onClose,
  controlMode,
}) => {
  const [showFramedCard, setShowFramedCard] = useState(true);

  const resolvedCard = card ?? (unit ? CARD_BY_NUMBER[unit.collectorNumber] : null);
  if (!unit && !resolvedCard) return null;

  const name = unit?.name ?? resolvedCard!.name;
  const faction = unit?.faction ?? resolvedCard!.faction;
  const artUrl = unit?.artUrl ?? resolvedCard!.artUrl;
  const cardUrl = unit?.cardUrl ?? resolvedCard!.cardUrl;
  const description = unit?.description ?? resolvedCard!.description;
  const lore = unit?.lore ?? resolvedCard!.lore;
  const keywords = unit?.keywords ?? resolvedCard!.keywords;
  const cardType = resolvedCard?.cardType ?? "Entity";
  const slug = unit?.slug ?? resolvedCard?.slug ?? kebabSlug(name);

  const stats = unit ? getUnitEffectiveStats(unit) : null;
  const meta = FACTIONS_META[faction];

  const wikiUrl = withControlsParam(
    cardType === "Entity"
      ? `https://wiki.glimmerfall.online/entities/${slug}/`
      : "https://wiki.glimmerfall.online/cards/",
    controlMode
  );
  const tcgUrl = withControlsParam("https://www.glimmerfalltcg.com/cards", controlMode);

  return (
    <div className="gf-modal-backdrop" role="dialog" aria-modal="true" aria-label={`Inspect ${name}`}>
      <div className="gf-modal-panel gf-inspect-panel" style={{ ["--site-accent" as string]: meta.accent }}>
        <div className="gf-modal-header">
          <div className="gf-flex-row">
            <img src={meta.crest} alt={faction} className="gf-crest-sm" />
            <div>
              <h2 className="gf-cinzel">{name}</h2>
              <div className="gf-xs gf-muted">
                {faction} · {cardType} {unit ? `· ${"★".repeat(unit.star)}` : ""}
                {unit?.hyperCode ? ` · ${unit.hyperCode} HYPER BOSS` : ""}
              </div>
            </div>
          </div>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="gf-inspect-grid">
          <div className="gf-inspect-visual">
            <div className={`gf-card-frame ${unit?.star === 3 || unit?.isBoss ? "hyper-foil" : ""}`}>
              <img src={showFramedCard ? cardUrl : artUrl} alt={name} />
            </div>
            <button
              type="button"
              className="gf-btn-ghost gf-btn-sm"
              onClick={() => setShowFramedCard((v) => !v)}
            >
              <Sparkles size={13} />
              <span>{showFramedCard ? "View Borderless Art" : "View Holographic Card"}</span>
            </button>
          </div>

          <div className="gf-inspect-details">
            {stats && (
              <div className="gf-stats-row">
                <div className="gf-stat-tile">
                  <span className="gf-muted">Power</span>
                  <strong className="gf-mono gf-text-gold">{stats.power}</strong>
                </div>
                <div className="gf-stat-tile">
                  <span className="gf-muted">Health</span>
                  <strong className="gf-mono gf-text-emerald">{stats.maxHp}</strong>
                </div>
                <div className="gf-stat-tile">
                  <span className="gf-muted">Shield</span>
                  <strong className="gf-mono">{stats.shield}</strong>
                </div>
              </div>
            )}

            {keywords.length > 0 && (
              <div className="gf-kw-list">
                {keywords.map((kw) => (
                  <span key={kw} className="gf-kw-pill">
                    {kw}
                  </span>
                ))}
              </div>
            )}

            <div className="gf-desc-box">
              <div className="gf-xs gf-muted">Canonical Card Text</div>
              <p>{description || "A stalwart champion of the Fractured Nexus."}</p>
            </div>

            {unit?.bossMechanic && (
              <div className="gf-warn-banner">
                <strong>Hyper Boss Phase:</strong> {unit.bossMechanic}
              </div>
            )}

            {unit && unit.relics.length > 0 && (
              <div className="gf-desc-box">
                <div className="gf-xs gf-muted">Equipped Relics ({unit.relics.length}/2)</div>
                {unit.relics.map((r, idx) => (
                  <div key={`${r.collectorNumber}-${idx}`} className="gf-xs">
                    ✦ <strong>{r.name}</strong> (+{r.powerBonus} PWR, +{r.healthBonus} HP)
                  </div>
                ))}
              </div>
            )}

            {lore && <blockquote className="gf-lore-quote">“{lore}”</blockquote>}

            <div className="gf-inspect-links">
              <a href={wikiUrl} target="_blank" rel="noopener noreferrer" className="gf-btn-gold">
                <BookOpen size={14} /> Open Lore Dossier on Wiki ↗
              </a>
              <a href={tcgUrl} target="_blank" rel="noopener noreferrer" className="gf-btn-primary">
                <ExternalLink size={14} /> Inspect Card on TCG ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
