import React, { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  MousePointer2,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { UNIVERSE_ASSETS, UNIVERSE_SITES, type UniverseSite } from "../data/universeData";
import {
  type ControlMode,
  persistControlMode,
  sendUniverseTelemetry,
  withControlsParam,
} from "../lib/controlMode";

interface UniversePortalProps {
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onEnterArena: () => void;
}

const SitePortalCard: React.FC<{
  site: UniverseSite;
  isActive?: boolean;
  slotClass: string;
  onSelect: (site: UniverseSite) => void;
}> = ({ site, isActive, slotClass, onSelect }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(site)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`gf-portal-card ${slotClass} ${isActive ? "gf-portal-card-active" : ""}`}
      style={{ ["--site-accent" as string]: site.accent }}
      data-testid={`portal-site-${site.id}`}
    >
      <div className="gf-portal-art">
        {site.visualType === "foil-card" ? (
          <>
            <img src={site.thumbBg || site.thumb} alt="" className="gf-portal-bg-img" loading="lazy" />
            <img src={site.thumb} alt={site.label} className="gf-portal-foil-card" loading="lazy" />
            <div className="gf-holo-glint" />
          </>
        ) : site.visualType === "manga" ? (
          <div className="gf-manga-split">
            <img src={site.thumb} alt={site.label} loading="lazy" />
            {site.thumbSecondary && <img src={site.thumbSecondary} alt="" loading="lazy" />}
          </div>
        ) : (
          <img
            src={hovered && site.hoverThumb ? site.hoverThumb : site.thumb}
            alt={site.label}
            className="gf-portal-full-img"
            loading="lazy"
          />
        )}
        <div className="gf-portal-scrim" />
        <span className="gf-portal-badge">{site.badge}</span>
        {isActive && <span className="gf-portal-active-pill">ACTIVE REALM</span>}
      </div>
      <div className="gf-portal-meta">
        <div className="gf-portal-tag">{site.tag}</div>
        <div className="gf-portal-title">
          <span>{site.label}</span>
          {isActive ? <ChevronRight size={14} /> : <ExternalLink size={12} />}
        </div>
      </div>
    </button>
  );
};

export const UniversePortal: React.FC<UniversePortalProps> = ({
  controlMode,
  onChangeControlMode,
  audioEnabled,
  onToggleAudio,
  onEnterArena,
}) => {
  const [screen, setScreen] = useState<1 | 2>(1);

  const byId = Object.fromEntries(UNIVERSE_SITES.map((s) => [s.id, s])) as Record<
    UniverseSite["id"],
    UniverseSite
  >;

  const handleSiteClick = (site: UniverseSite) => {
    if (site.id === "tactics") {
      setScreen(2);
      return;
    }
    const targetUrl = withControlsParam(site.url, controlMode);
    window.open(targetUrl, "_blank", "noopener,noreferrer");
  };

  const handleChooseMode = (mode: ControlMode) => {
    const clean = persistControlMode(mode);
    onChangeControlMode(clean);
  };

  const handleEnter = () => {
    persistControlMode(controlMode);
    sendUniverseTelemetry("portal_enter", controlMode, { entry: "portal_screen_2" });
    onEnterArena();
  };

  return (
    <div className="gf-portal-root">
      <div
        className="gf-portal-backdrop"
        style={{ backgroundImage: `url(${UNIVERSE_ASSETS.backdrop})` }}
      />
      <div className="gf-portal-overlay" />

      <div className="gf-portal-shell">
        <header className="gf-portal-header">
          <img
            src={UNIVERSE_ASSETS.logo}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = UNIVERSE_ASSETS.logoFallback;
            }}
            alt="GlimmerFall"
            className="gf-portal-logo"
          />
          <div className="gf-portal-kicker">
            <Sparkles size={13} />
            <span>ONE FRACTURED NEXUS · EIGHT WORLDS</span>
          </div>
          <h1 className="gf-cinzel gf-portal-h1">
            {screen === 1 ? "Choose Your Realm" : "Choose How You Command"}
          </h1>
          <p className="gf-portal-sub">
            {screen === 1
              ? "Select GlimmerFall: Tactics to enter the 6×4 Convergence Auto-Battler, or warp across any of the 8 connected worlds."
              : "Your control preference syncs automatically across all 8 GlimmerFall realms via shared Nexus cookies."}
          </p>
        </header>

        {screen === 1 ? (
          <section className="gf-chevron-stage" aria-label="Eight Worlds Constellation">
            {/* Row 1 (Upper ^): mmorpg | tcg (peak) | manga */}
            <div className="gf-chevron-row gf-row-upper">
              <SitePortalCard site={byId.mmorpg} slotClass="gf-wing-up" onSelect={handleSiteClick} />
              <SitePortalCard site={byId.tcg} slotClass="gf-peak-up" onSelect={handleSiteClick} />
              <SitePortalCard site={byId.manga} slotClass="gf-wing-up" onSelect={handleSiteClick} />
            </div>

            {/* Row 2 (Keystones): wiki · [Golden Nexus Heart Gem] · tactics (ACTIVE) */}
            <div className="gf-chevron-row gf-row-keystones">
              <SitePortalCard site={byId.wiki} slotClass="gf-keystone-left" onSelect={handleSiteClick} />
              <div className="gf-heart-gem-wrap" aria-hidden="true">
                <div className="gf-heart-gem">
                  <Sparkles size={22} />
                </div>
                <span className="gf-heart-label">CRYSTAL HEART</span>
              </div>
              <SitePortalCard
                site={byId.tactics}
                isActive
                slotClass="gf-keystone-right"
                onSelect={handleSiteClick}
              />
            </div>

            {/* Row 3 (Lower v): idle | crypts (valley) | jrpg */}
            <div className="gf-chevron-row gf-row-lower">
              <SitePortalCard site={byId.idle} slotClass="gf-wing-down" onSelect={handleSiteClick} />
              <SitePortalCard site={byId.crypts} slotClass="gf-valley-down" onSelect={handleSiteClick} />
              <SitePortalCard site={byId.jrpg} slotClass="gf-wing-down" onSelect={handleSiteClick} />
            </div>

            <div className="gf-portal-quick-cta">
              <button
                type="button"
                className="gf-btn-gold gf-btn-lg"
                onClick={() => setScreen(2)}
                data-testid="portal-continue-tactics"
              >
                <span>Play GlimmerFall: Tactics</span>
                <ChevronRight size={18} />
              </button>
            </div>
          </section>
        ) : (
          <section className="gf-mode-stage" aria-label="Control Mode Selector">
            <div className="gf-mode-grid">
              <button
                type="button"
                className={`gf-mode-card ${controlMode === "equipment" ? "active" : ""}`}
                onClick={() => handleChooseMode("equipment")}
                data-testid="mode-equipment-btn"
              >
                <div className="gf-mode-icon">
                  <MousePointer2 size={28} />
                </div>
                <div className="gf-cinzel gf-mode-title">Equipment (Mouse & Keyboard)</div>
                <p className="gf-mode-desc">
                  Drag-and-drop 6×4 tactical grid, hover inspect tooltips, and crisp hotkeys (
                  <code>D</code> Reroll, <code>F</code> Surge Node, <code>E</code> Recall,{" "}
                  <code>Space</code> Fight, <code>1-3</code> Cast Flash). Zero touch HUD clutter.
                </p>
                <span className="gf-mode-pill">
                  {controlMode === "equipment" ? "✦ Selected" : "Select Desktop Mode"}
                </span>
              </button>

              <button
                type="button"
                className={`gf-mode-card ${controlMode === "touch" ? "active" : ""}`}
                onClick={() => handleChooseMode("touch")}
                data-testid="mode-touch-btn"
              >
                <div className="gf-mode-icon">
                  <Smartphone size={28} />
                </div>
                <div className="gf-cinzel gf-mode-title">Touchscreen (Mobile & Tablet)</div>
                <p className="gf-mode-desc">
                  Tap-to-select & tap-tile placement, large thumb-friendly Flash Intervention bar,
                  and responsive horizontal Warband tray built for tablets and phones.
                </p>
                <span className="gf-mode-pill">
                  {controlMode === "touch" ? "✦ Selected" : "Select Touch Mode"}
                </span>
              </button>
            </div>

            <div className="gf-mode-footer">
              <button type="button" className="gf-btn-ghost" onClick={() => setScreen(1)}>
                <ArrowLeft size={16} />
                <span>Back to 8 Worlds</span>
              </button>

              <button type="button" className="gf-btn-ghost" onClick={onToggleAudio}>
                {audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                <span>{audioEnabled ? "OST & SFX: On" : "OST & SFX: Muted"}</span>
              </button>

              <button
                type="button"
                className="gf-btn-gold gf-btn-lg"
                onClick={handleEnter}
                data-testid="enter-tactical-rift-btn"
              >
                <span>Enter Tactical Rift →</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};

export const NexusSwitcherModal: React.FC<{
  open: boolean;
  onClose: () => void;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
}> = ({ open, onClose, controlMode, onChangeControlMode }) => {
  if (!open) return null;

  return (
    <div className="gf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Nexus 8 Worlds Switcher">
      <div className="gf-modal-panel gf-modal-wide">
        <div className="gf-modal-header">
          <div className="gf-flex-row">
            <Compass size={18} className="gf-text-gold" />
            <h2 className="gf-cinzel">Nexus · 8 Worlds Switcher</h2>
          </div>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="gf-switcher-controls">
          <span className="gf-muted">Control Mode (synced via gf_controls):</span>
          <div className="gf-segmented">
            <button
              type="button"
              className={controlMode === "equipment" ? "active" : ""}
              onClick={() => onChangeControlMode(persistControlMode("equipment"))}
            >
              <MousePointer2 size={14} /> Equipment
            </button>
            <button
              type="button"
              className={controlMode === "touch" ? "active" : ""}
              onClick={() => onChangeControlMode(persistControlMode("touch"))}
            >
              <Smartphone size={14} /> Touchscreen
            </button>
          </div>
        </div>

        <div className="gf-switcher-grid">
          {UNIVERSE_SITES.map((site) => {
            const isCurrent = site.id === "tactics";
            return (
              <a
                key={site.id}
                href={isCurrent ? undefined : withControlsParam(site.url, controlMode)}
                target={isCurrent ? undefined : "_blank"}
                rel={isCurrent ? undefined : "noopener noreferrer"}
                onClick={isCurrent ? onClose : undefined}
                className={`gf-switcher-card ${isCurrent ? "current" : ""}`}
                style={{ ["--site-accent" as string]: site.accent }}
              >
                <img src={site.thumb} alt={site.label} loading="lazy" />
                <div className="gf-switcher-info">
                  <div className="gf-switcher-top">
                    <span className="gf-switcher-tag">{site.tag}</span>
                    {isCurrent ? (
                      <span className="gf-pill-gold">Active Realm</span>
                    ) : (
                      <ExternalLink size={12} />
                    )}
                  </div>
                  <div className="gf-cinzel gf-switcher-title">{site.label}</div>
                  <p className="gf-switcher-desc">{site.genre}</p>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
};
