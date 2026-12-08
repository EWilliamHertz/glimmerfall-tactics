import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Crown,
  ExternalLink,
  Globe2,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  Trophy,
  User as UserIcon,
  X,
} from "lucide-react";
import { COMMANDERS, UNIVERSE_SITES, type CommanderDef } from "../data/universeData";
import { type ControlMode, withControlsParam } from "../lib/controlMode";
import { useFirebase } from "../lib/firebase";

const COUNTRY_OPTIONS = [
  { code: "US", flag: "🇺🇸", name: "United States" },
  { code: "SE", flag: "🇸🇪", name: "Sweden" },
  { code: "GB", flag: "🇬🇧", name: "United Kingdom" },
  { code: "CA", flag: "🇨🇦", name: "Canada" },
  { code: "DE", flag: "🇩🇪", name: "Germany" },
  { code: "JP", flag: "🇯🇵", name: "Japan" },
  { code: "KR", flag: "🇰🇷", name: "South Korea" },
  { code: "FR", flag: "🇫🇷", name: "France" },
  { code: "BR", flag: "🇧🇷", name: "Brazil" },
  { code: "AU", flag: "🇦🇺", name: "Australia" },
];

export function countryFlag(code: string): string {
  const found = COUNTRY_OPTIONS.find((c) => c.code === code.toUpperCase());
  return found ? found.flag : "🌐";
}

interface GlimmerPassDrawerProps {
  open: boolean;
  initialTab?: "pass" | "armory" | "leaderboard";
  onClose: () => void;
  controlMode: ControlMode;
  selectedCommanderId: CommanderDef["id"];
  onSelectCommander: (id: CommanderDef["id"]) => void;
  selectedCountry: string;
  onSelectCountry: (code: string) => void;
}

export const GlimmerPassDrawer: React.FC<GlimmerPassDrawerProps> = ({
  open,
  initialTab = "pass",
  onClose,
  controlMode,
  selectedCommanderId,
  onSelectCommander,
  selectedCountry,
  onSelectCountry,
}) => {
  const {
    user,
    profile,
    quests,
    worldStats,
    achievements,
    leaderboard,
    unlocks,
    authError,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    resendVerificationEmail,
    logout,
  } = useFirebase();

  const [tab, setTab] = useState<"pass" | "armory" | "leaderboard">(initialTab);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  const isCommanderUnlocked = (cmd: CommanderDef): boolean => {
    if (!cmd.unlockRequirement) return true;
    if (cmd.unlockRequirement.questId === "tcg_arena_win") return unlocks.tcgArenaWin;
    if (cmd.unlockRequirement.questId === "crypts_floor3_clear") return unlocks.cryptsFloor3Clear;
    if (cmd.unlockRequirement.questId === "manga_ch1_read") return unlocks.mangaCh1Read;
    return false;
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === "login") {
      await signInWithEmail(email, password);
    } else {
      await registerWithEmail(email, password, displayName);
      setVerificationSent(true);
    }
  };

  return (
    <div className="gf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Glimmer Pass and Leaderboard">
      <div className="gf-modal-panel gf-modal-wide">
        <div className="gf-modal-header">
          <div className="gf-flex-row">
            <Sparkles size={18} className="gf-text-gold" />
            <h2 className="gf-cinzel">Glimmer Pass · Cross-World Network</h2>
          </div>
          <button type="button" className="gf-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="gf-tab-strip">
          <button
            type="button"
            className={tab === "pass" ? "active" : ""}
            onClick={() => setTab("pass")}
          >
            <UserIcon size={14} /> Glimmer Pass & 8 Realms
          </button>
          <button
            type="button"
            className={tab === "armory" ? "active" : ""}
            onClick={() => setTab("armory")}
          >
            <Crown size={14} /> Commanders & Unlocks
          </button>
          <button
            type="button"
            className={tab === "leaderboard" ? "active" : ""}
            onClick={() => setTab("leaderboard")}
            data-testid="tab-leaderboard"
          >
            <Trophy size={14} /> International Top 50
          </button>
        </div>

        {tab === "pass" && (
          <div className="gf-drawer-body">
            {!user ? (
              <div className="gf-auth-box">
                <h3 className="gf-cinzel">Sign In Once · Sync Across All 8 Worlds</h3>
                <p className="gf-muted">
                  Your Glimmer Pass shares XP, Glimmer currency, quests, and unlocks across TCG,
                  MMORPG, Manga, Idle, Crypts, Chronicles JRPG, Wiki, and Tactics.
                </p>
                <button type="button" className="gf-btn-gold" onClick={signInWithGoogle}>
                  <Globe2 size={16} /> Continue with Google
                </button>

                <div className="gf-divider">or use Email & Password</div>

                <form onSubmit={handleEmailSubmit} className="gf-auth-form">
                  {authMode === "register" && (
                    <input
                      type="text"
                      placeholder="Tactician Display Name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      required
                    />
                  )}
                  <input
                    type="email"
                    placeholder="Email address"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <input
                    type="password"
                    placeholder="Password (min 6 chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  {authError && <div className="gf-error-banner">{authError}</div>}
                  <div className="gf-flex-row">
                    <button type="submit" className="gf-btn-primary">
                      {authMode === "login" ? "Sign In" : "Create Glimmer Pass"}
                    </button>
                    <button
                      type="button"
                      className="gf-btn-ghost"
                      onClick={() => setAuthMode(authMode === "login" ? "register" : "login")}
                    >
                      {authMode === "login" ? "Need an account?" : "Already have a Pass?"}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="gf-profile-section">
                <div className="gf-profile-banner">
                  <div className="gf-profile-id">
                    {profile?.avatar ? (
                      <img src={profile.avatar} alt="" className="gf-avatar" />
                    ) : (
                      <div className="gf-avatar-placeholder">
                        {(profile?.displayName || "N")[0].toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="gf-cinzel gf-profile-name">
                        {profile?.displayName || user.displayName || "Nexus Tactician"}
                        {user.emailVerified && (
                          <span className="gf-verified-chip" title="Verified Glimmer Pass">
                            <ShieldCheck size={13} /> Verified
                          </span>
                        )}
                      </div>
                      <div className="gf-muted gf-xs">{user.email}</div>
                    </div>
                  </div>
                  <div className="gf-flex-row">
                    <label className="gf-country-select">
                      <span>Region:</span>
                      <select
                        value={selectedCountry}
                        onChange={(e) => onSelectCountry(e.target.value)}
                      >
                        {COUNTRY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" className="gf-btn-ghost" onClick={logout}>
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </div>

                {!user.emailVerified && (
                  <div className="gf-warn-banner">
                    <span>
                      Verify your email address to unlock Cloud Save, Leaderboard submission, and
                      cross-world +500 Glimmer quest rewards.
                    </span>
                    <button
                      type="button"
                      className="gf-btn-ghost"
                      onClick={async () => {
                        await resendVerificationEmail();
                        setVerificationSent(true);
                      }}
                    >
                      {verificationSent ? "Verification Sent ✓" : "Resend Verification"}
                    </button>
                  </div>
                )}

                <div className="gf-stats-row">
                  <div className="gf-stat-tile">
                    <span className="gf-muted">Global Level</span>
                    <strong className="gf-mono">Lv. {profile?.globalLevel ?? 1}</strong>
                  </div>
                  <div className="gf-stat-tile">
                    <span className="gf-muted">Total XP</span>
                    <strong className="gf-mono">{profile?.totalXP ?? 0}</strong>
                  </div>
                  <div className="gf-stat-tile">
                    <span className="gf-muted">Shared Glimmer</span>
                    <strong className="gf-mono gf-text-gold">{profile?.currencies.glimmer ?? 0}</strong>
                  </div>
                  <div className="gf-stat-tile">
                    <span className="gf-muted">Cross-Realm Resonance</span>
                    <strong className="gf-mono gf-text-emerald">+{unlocks.resonanceBonusPct}%</strong>
                  </div>
                </div>

                <h4 className="gf-cinzel gf-section-h4">Connected Realms Ledger (8 Worlds)</h4>
                <div className="gf-ledger-grid">
                  {UNIVERSE_SITES.map((site) => {
                    const st = worldStats[site.id];
                    const questDone = site.questId ? quests[site.questId]?.status === "completed" : false;
                    return (
                      <div key={site.id} className="gf-ledger-card">
                        <div className="gf-ledger-top">
                          <span className="gf-ledger-name" style={{ color: site.accent }}>
                            {site.label}
                          </span>
                          {st ? (
                            <span className="gf-pill-emerald">Linked</span>
                          ) : (
                            <a
                              href={withControlsParam(site.url, controlMode)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="gf-link-xs"
                            >
                              Visit <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                        <div className="gf-muted gf-xs">
                          {st
                            ? `Wins: ${st.wins ?? 0} · Best Wave/Lv: ${st.highestEndlessWave ?? st.level ?? 1}`
                            : site.tag}
                        </div>
                        {site.questId && (
                          <div className="gf-xs">
                            {questDone ? (
                              <span className="gf-text-emerald">✓ Cross-World Quest Complete</span>
                            ) : (
                              <span className="gf-muted">Quest: {site.questId}</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <h4 className="gf-cinzel gf-section-h4">
                  <Award size={14} /> Tactics Achievements ({Object.keys(achievements).filter((k) => k.startsWith("tactics_")).length}/4)
                </h4>
                <div className="gf-ach-row">
                  {[
                    { id: "tactics_first_victory", label: "First Breach Sealed (Clear Wave 5)" },
                    { id: "tactics_three_star_ascension", label: "Prismatic Ascension (Forge 3★ Unit)" },
                    { id: "tactics_hyper_boss_slayer", label: "Shatterer of Legends (Slay Hyper Boss)" },
                    { id: "tactics_convergence_wave_15", label: "Grand Tactician (Reach Wave 15)" },
                  ].map((a) => {
                    const done = Boolean(achievements[a.id]);
                    return (
                      <div key={a.id} className={`gf-ach-chip ${done ? "done" : ""}`}>
                        {done ? <CheckCircle2 size={13} /> : <Lock size={13} />}
                        <span>{a.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "armory" && (
          <div className="gf-drawer-body">
            <p className="gf-muted">
              Commanders and cosmetics unlock automatically from your progress across the 7 other
              GlimmerFall websites via shared Glimmer Pass quests.
            </p>
            <div className="gf-commander-grid">
              {COMMANDERS.map((cmd) => {
                const unlocked = isCommanderUnlocked(cmd);
                const selected = selectedCommanderId === cmd.id;
                return (
                  <div
                    key={cmd.id}
                    className={`gf-commander-card ${selected ? "selected" : ""} ${!unlocked ? "locked" : ""}`}
                  >
                    <img src={cmd.avatarUrl} alt={cmd.name} className="gf-commander-art" />
                    <div className="gf-commander-body">
                      <div className="gf-cinzel gf-commander-name">{cmd.name}</div>
                      <div className="gf-muted gf-xs">{cmd.title}</div>
                      <div className="gf-perk-box">
                        <strong>{cmd.perkTitle}:</strong> {cmd.perkDescription}
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          className={selected ? "gf-btn-gold" : "gf-btn-primary"}
                          onClick={() => onSelectCommander(cmd.id)}
                        >
                          {selected ? "✦ Active Commander" : "Deploy Commander"}
                        </button>
                      ) : (
                        <div className="gf-unlock-hint">
                          <Lock size={13} />
                          <span>{cmd.unlockRequirement?.description}</span>
                          {cmd.unlockRequirement && (
                            <a
                              href={withControlsParam(cmd.unlockRequirement.worldUrl, controlMode)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="gf-link-xs"
                            >
                              Go to {cmd.unlockRequirement.worldName} <ExternalLink size={11} />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "leaderboard" && (
          <div className="gf-drawer-body">
            <div className="gf-flex-between">
              <p className="gf-muted">
                Live Top 50 International Tactics Ratings (publicly synced via Firestore).
              </p>
              <span className="gf-pill-gold">{leaderboard.length} Ranked Tacticians</span>
            </div>
            {leaderboard.length === 0 ? (
              <div className="gf-empty-box">
                No ranked runs recorded yet. Sign in with a verified Glimmer Pass and clear Wave 1
                to claim Rank #1 worldwide!
              </div>
            ) : (
              <div className="gf-table-wrap">
                <table className="gf-lb-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Tactician</th>
                      <th>Covenant</th>
                      <th>Best Wave</th>
                      <th>Rating</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leaderboard.map((row, i) => (
                      <tr key={row.uid} className={user?.uid === row.uid ? "me" : ""}>
                        <td className="gf-mono">{i + 1}</td>
                        <td>
                          <span className="gf-flag">{countryFlag(row.country)}</span>{" "}
                          {row.displayName}
                        </td>
                        <td>{row.covenant}</td>
                        <td className="gf-mono">Wave {row.bestWave}</td>
                        <td className="gf-mono gf-text-gold">{row.rating}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
