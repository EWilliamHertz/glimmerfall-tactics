import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calendar,
  Compass,
  Crown,
  ExternalLink,
  FastForward,
  Flame,
  Heart,
  Infinity as InfinityIcon,
  Info,
  Layers,
  Lock,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  User as UserIcon,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { CARD_BY_NUMBER, type CatalogCard, type Faction } from "../data/cardsCatalog";
import {
  CAMPAIGN_ACTS,
  COMMANDERS,
  FACTIONS_META,
  MASTER_REALM_OST,
  type CommanderDef,
} from "../data/universeData";
import {
  castFlashIntervention,
  initCombatState,
  stepCombatTick,
  TICK_MS,
} from "../engine/combatEngine";
import {
  buySurgeXp,
  calculateWaveIncome,
  createRosterUnitFromCard,
  findEntityCard,
  getDeploymentCap,
  getUnitEffectiveStats,
  getUnitRefundValue,
  MAX_BENCH_SLOTS,
  resolveAscensionMerges,
  rollShopOffers,
  SURGE_LEVEL_XP_THRESHOLDS,
} from "../engine/economy";
import { createSeededRng, getUtcDailySeedString, hashStringToSeed } from "../engine/prng";
import {
  generateWaveDefinition,
  getDefaultFlashBar,
  rollDecreeChoices,
  rollRelicLoot,
} from "../engine/relicsRitesFlashes";
import { computeSynergies } from "../engine/synergies";
import type {
  CombatState,
  GameMode,
  ImportedDeckPool,
  RelicBonus,
  RiteDecree,
  RosterUnit,
  RunSnapshot,
} from "../engine/types";
import { audioManager } from "../lib/audio";
import {
  type ControlMode,
  sendUniverseTelemetry,
  withControlsParam,
} from "../lib/controlMode";
import { useFirebase } from "../lib/firebase";
import { CardInspectDrawer } from "./CardInspectDrawer";
import { DeckImporterModal } from "./DeckImporterModal";
import { GlimmerPassDrawer } from "./GlimmerPassDrawer";
import { NexusSwitcherModal } from "./UniversePortal";

interface TacticsArenaProps {
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
}

function createInitialRun(
  mode: GameMode,
  commanderId: CommanderDef["id"],
  importedDeck: ImportedDeckPool | null = null
): RunSnapshot {
  const dailySeed = mode === "daily" ? getUtcDailySeedString() : null;
  const seed = dailySeed ? hashStringToSeed(dailySeed) : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const rng = createSeededRng(seed);
  const cmd = COMMANDERS.find((c) => c.id === commanderId) ?? COMMANDERS[0];

  const maxHp = 100 + cmd.bonusSanctuaryHp;
  const startGlimmer = commanderId === "caldera_strategist" ? 11 : 10;

  // Give player 2 starter 1-cost Entities deployed on the board so Wave 1 is immediately playable!
  const starterPool = importedDeck && importedDeck.entityNumbers.length >= 2
    ? importedDeck.entityNumbers.slice(0, 2)
    : [110, 11]; // Sunspire Acolyte & Emberwing Courier

  const starterUnits: RosterUnit[] = [];
  starterPool.forEach((num, idx) => {
    const card = findEntityCard(num) ?? CARD_BY_NUMBER[11];
    if (card) {
      starterUnits.push(
        createRosterUnitFromCard(card, `start_${idx}_${Date.now()}`, null, 3, idx === 0 ? 1 : 4, 1)
      );
    }
  });

  const shop = rollShopOffers(1, rng, importedDeck?.entityNumbers ?? null, 5);
  const flashBar = getDefaultFlashBar(importedDeck?.flashNumbers ?? null);
  const starterRelic = rollRelicLoot(rng, importedDeck?.relicNumbers ?? null);

  return {
    mode,
    dailySeed,
    wave: 1,
    act: 1,
    sanctuaryHp: maxHp,
    maxSanctuaryHp: maxHp,
    glimmer: startGlimmer,
    commanderLevel: 1,
    commanderXp: 0,
    winStreak: 0,
    lossStreak: 0,
    wins: 0,
    losses: 0,
    score: 0,
    shopLocked: false,
    shop,
    units: starterUnits,
    relicInventory: [starterRelic],
    activeDecrees: [],
    flashBar,
    commanderId,
    importedDeck,
    freeRelicReforgesLeft: cmd.freeRelicReforgesPerAct,
    pendingDecreeChoices: null,
    forgedThreeStar: false,
    slainHyperBosses: [],
  };
}

export const TacticsArena: React.FC<TacticsArenaProps> = ({
  controlMode,
  onChangeControlMode,
  audioEnabled,
  onToggleAudio,
}) => {
  const {
    user,
    profile,
    unlocks,
    saveTacticsProgress,
    claimRiftConquerorQuest,
    grantConvergenceCrest,
    unlockTacticsAchievement,
  } = useFirebase();

  const [selectedCommanderId, setSelectedCommanderId] =
    useState<CommanderDef["id"]>("caldera_strategist");
  const [selectedCountry, setSelectedCountry] = useState("US");
  const [run, setRun] = useState<RunSnapshot>(() => createInitialRun("campaign", "caldera_strategist"));
  const [combat, setCombat] = useState<CombatState | null>(null);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4>(1);
  const [selectedUnitUid, setSelectedUnitUid] = useState<string | null>(null);
  const [selectedRelicIdx, setSelectedRelicIdx] = useState<number | null>(null);
  const [inspectTarget, setInspectTarget] = useState<{ unit: RosterUnit | null; card?: CatalogCard | null } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [runOutcome, setRunOutcome] = useState<"victory" | "defeat" | null>(null);

  // Modals & Drawers
  const [nexusOpen, setNexusOpen] = useState(false);
  const [passOpen, setPassOpen] = useState(false);
  const [passTab, setPassTab] = useState<"pass" | "armory" | "leaderboard">("pass");
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [ostExpanded, setOstExpanded] = useState(false);
  const [ostTrackIdx, setOstTrackIdx] = useState(0);

  const rngRef = useRef<() => number>(createSeededRng(hashStringToSeed(`run-${Date.now()}`)));
  const combatEndedRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const activeCommander = useMemo(
    () => COMMANDERS.find((c) => c.id === run.commanderId) ?? COMMANDERS[0],
    [run.commanderId]
  );

  const currentWaveDef = useMemo(() => {
    const waveSeed = run.dailySeed
      ? hashStringToSeed(`${run.dailySeed}-wave-${run.wave}`)
      : hashStringToSeed(`glimmerfall-wave-${run.wave}-${run.mode}`);
    return generateWaveDefinition(run.wave, createSeededRng(waveSeed));
  }, [run.wave, run.mode, run.dailySeed]);

  const boardUnits = useMemo(() => run.units.filter((u) => u.row !== null && u.col !== null), [run.units]);
  const benchUnits = useMemo(() => run.units.filter((u) => u.benchIndex !== null), [run.units]);
  const deployCap = getDeploymentCap(run.commanderLevel);
  const synergies = useMemo(() => computeSynergies(boardUnits), [boardUnits]);

  const dominantFaction: Faction = useMemo(() => {
    const sorted = [...synergies.covenants].sort((a, b) => b.uniqueCount - a.uniqueCount);
    return sorted[0]?.uniqueCount > 0 ? sorted[0].faction : currentWaveDef.faction;
  }, [synergies.covenants, currentWaveDef.faction]);

  // Adaptive ambient OST per Act/Faction
  useEffect(() => {
    audioManager.playAmbient(currentWaveDef.faction);
    const matchingIdx = MASTER_REALM_OST.findIndex((t) => t.faction === currentWaveDef.faction);
    if (matchingIdx >= 0) setOstTrackIdx(matchingIdx);
  }, [currentWaveDef.faction]);

  const startNewRun = useCallback(
    (mode: GameMode, cmdId: CommanderDef["id"] = selectedCommanderId, deck: ImportedDeckPool | null = run.importedDeck) => {
      setCombat(null);
      setRunOutcome(null);
      setSelectedUnitUid(null);
      setSelectedRelicIdx(null);
      const next = createInitialRun(mode, cmdId, deck);
      rngRef.current = createSeededRng(
        next.dailySeed ? hashStringToSeed(next.dailySeed) : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0
      );
      setRun(next);
      sendUniverseTelemetry("match_start", controlMode, { mode, commanderId: cmdId });
      showToast(
        mode === "daily"
          ? `Daily Caldera Trial started (${next.dailySeed})`
          : mode === "endless"
          ? "Endless Convergence Gauntlet started!"
          : "Campaign: The Fractured Siege started!"
      );
    },
    [selectedCommanderId, run.importedDeck, controlMode, showToast]
  );

  const handleSelectCommander = (cmdId: CommanderDef["id"]) => {
    setSelectedCommanderId(cmdId);
    startNewRun(run.mode, cmdId, run.importedDeck);
  };

  const handleApplyDeck = (pool: ImportedDeckPool | null) => {
    setRun((prev) => {
      const nextShop = rollShopOffers(prev.commanderLevel, rngRef.current, pool?.entityNumbers ?? null, 5);
      const nextFlashBar = getDefaultFlashBar(pool?.flashNumbers ?? null);
      return {
        ...prev,
        importedDeck: pool,
        shop: nextShop,
        flashBar: nextFlashBar,
      };
    });
  };

  // Shop actions
  const handleReroll = useCallback(() => {
    if (combat) return;
    setRun((prev) => {
      if (prev.glimmer < 2) {
        showToast("Need 2 Glimmer to Reroll Shop.");
        return prev;
      }
      audioManager.playSfx("draw");
      return {
        ...prev,
        glimmer: prev.glimmer - 2,
        shopLocked: false,
        shop: rollShopOffers(prev.commanderLevel, rngRef.current, prev.importedDeck?.entityNumbers ?? null, 5),
      };
    });
  }, [combat, showToast]);

  const handleBuyXp = useCallback(() => {
    if (combat) return;
    setRun((prev) => {
      if (prev.commanderLevel >= 5) {
        showToast("Deployment Cap is already at Maximum (7 Units)!");
        return prev;
      }
      if (prev.glimmer < 4) {
        showToast("Need 4 Glimmer to Surge Node XP.");
        return prev;
      }
      const res = buySurgeXp(prev.commanderLevel, prev.commanderXp, prev.glimmer);
      audioManager.playSfx(res.leveledUp ? "victory" : "play");
      if (res.leveledUp) {
        showToast(`Surge Node Lv.${res.commanderLevel}! Deployment Cap increased to ${getDeploymentCap(res.commanderLevel)}.`);
      }
      return {
        ...prev,
        commanderLevel: res.commanderLevel,
        commanderXp: res.commanderXp,
        glimmer: res.glimmer,
      };
    });
  }, [combat, showToast]);

  const handleBuyOffer = useCallback(
    (offerId: string) => {
      if (combat) return;
      setRun((prev) => {
        const offer = prev.shop.find((o) => o.offerId === offerId && !o.purchased);
        if (!offer) return prev;
        const card = findEntityCard(offer.collectorNumber);
        if (!card) return prev;
        if (prev.glimmer < card.tierCost) {
          showToast(`Need ${card.tierCost} Glimmer to recruit ${card.name}.`);
          return prev;
        }

        // Find free bench slot (0..7)
        const usedBench = new Set(prev.units.map((u) => u.benchIndex).filter((x): x is number => x !== null));
        let freeBench: number | null = null;
        for (let i = 0; i < MAX_BENCH_SLOTS; i++) {
          if (!usedBench.has(i)) {
            freeBench = i;
            break;
          }
        }

        // Allow buying even if bench is full ONLY if it triggers a merge
        const newUnit = createRosterUnitFromCard(
          card,
          `u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          freeBench,
          null,
          null,
          1
        );
        const testMerge = resolveAscensionMerges([...prev.units, newUnit]);
        if (freeBench === null && testMerge.mergedEvents.length === 0) {
          showToast("Warband Bench is full (8/8). Deploy or Recall a unit first!");
          return prev;
        }

        audioManager.playSfx(testMerge.mergedEvents.length > 0 ? "spell" : "play");
        let forged3 = prev.forgedThreeStar;
        if (testMerge.mergedEvents.length > 0) {
          const ev = testMerge.mergedEvents[testMerge.mergedEvents.length - 1];
          showToast(`✦ ASCENSION! ${ev.name} fused into ${"★".repeat(ev.newStar)}!`);
          if (ev.newStar === 3) {
            forged3 = true;
            unlockTacticsAchievement("tactics_three_star_ascension").catch(() => {});
          }
        }

        return {
          ...prev,
          glimmer: prev.glimmer - card.tierCost,
          shop: prev.shop.map((o) => (o.offerId === offerId ? { ...o, purchased: true } : o)),
          units: testMerge.units,
          relicInventory: [...prev.relicInventory, ...testMerge.overflowRelics],
          forgedThreeStar: forged3,
        };
      });
    },
    [combat, showToast, unlockTacticsAchievement]
  );

  const handleSellUnit = useCallback(
    (uid: string) => {
      if (combat) return;
      setRun((prev) => {
        const target = prev.units.find((u) => u.uid === uid);
        if (!target) return prev;
        const refund = getUnitRefundValue(target);
        audioManager.playSfx("pass");
        showToast(`Recalled ${target.name} for +${refund} Glimmer.`);
        return {
          ...prev,
          glimmer: prev.glimmer + refund,
          units: prev.units.filter((u) => u.uid !== uid),
          relicInventory: [...prev.relicInventory, ...target.relics],
        };
      });
      if (selectedUnitUid === uid) setSelectedUnitUid(null);
    },
    [combat, selectedUnitUid, showToast]
  );

  const handlePlaceUnitOnTile = useCallback(
    (uid: string, targetRow: number, targetCol: number) => {
      if (combat) return;
      if (targetRow < 2 || targetRow > 3 || targetCol < 0 || targetCol > 5) return;

      setRun((prev) => {
        const moving = prev.units.find((u) => u.uid === uid);
        if (!moving) return prev;
        const occupant = prev.units.find((u) => u.row === targetRow && u.col === targetCol && u.uid !== uid);
        const currentBoardCount = prev.units.filter((u) => u.row !== null).length;
        const cap = getDeploymentCap(prev.commanderLevel);

        if (moving.row === null && !occupant && currentBoardCount >= cap) {
          showToast(`Deployment Cap (${cap}) reached! Surge Node XP (F) to deploy more units.`);
          return prev;
        }

        audioManager.playSfx("play");
        const nextUnits = prev.units.map((u) => {
          if (u.uid === moving.uid) {
            return { ...u, row: targetRow, col: targetCol, benchIndex: null };
          }
          if (occupant && u.uid === occupant.uid) {
            return { ...u, row: moving.row, col: moving.col, benchIndex: moving.benchIndex };
          }
          return u;
        });

        return { ...prev, units: nextUnits };
      });
      setSelectedUnitUid(null);
    },
    [combat, showToast]
  );

  const handleMoveUnitToBench = useCallback(
    (uid: string, targetBenchIdx: number) => {
      if (combat) return;
      setRun((prev) => {
        const moving = prev.units.find((u) => u.uid === uid);
        if (!moving) return prev;
        const occupant = prev.units.find((u) => u.benchIndex === targetBenchIdx && u.uid !== uid);
        const nextUnits = prev.units.map((u) => {
          if (u.uid === moving.uid) {
            return { ...u, row: null, col: null, benchIndex: targetBenchIdx };
          }
          if (occupant && u.uid === occupant.uid) {
            return { ...u, row: moving.row, col: moving.col, benchIndex: moving.benchIndex };
          }
          return u;
        });
        return { ...prev, units: nextUnits };
      });
      setSelectedUnitUid(null);
    },
    [combat]
  );

  const handleEquipRelicToUnit = useCallback(
    (relicIndex: number, unitUid: string) => {
      if (combat) return;
      setRun((prev) => {
        const relic = prev.relicInventory[relicIndex];
        const unit = prev.units.find((u) => u.uid === unitUid);
        if (!relic || !unit) return prev;
        if (unit.relics.length >= 2) {
          showToast(`${unit.name} already holds 2 Relics (max).`);
          return prev;
        }
        audioManager.playSfx("spell");
        showToast(`Forged ${relic.name} onto ${unit.name}!`);
        return {
          ...prev,
          relicInventory: prev.relicInventory.filter((_, i) => i !== relicIndex),
          units: prev.units.map((u) =>
            u.uid === unitUid ? { ...u, relics: [...u.relics, relic] } : u
          ),
        };
      });
      setSelectedRelicIdx(null);
    },
    [combat, showToast]
  );

  const handleReforgeRelic = useCallback(
    (relicIndex: number) => {
      if (combat) return;
      setRun((prev) => {
        if (prev.freeRelicReforgesLeft <= 0) return prev;
        const nextRelic = rollRelicLoot(rngRef.current, prev.importedDeck?.relicNumbers ?? null);
        audioManager.playSfx("spell");
        showToast(`Crypt-Lord Reforge: Forged ${nextRelic.name}!`);
        return {
          ...prev,
          freeRelicReforgesLeft: prev.freeRelicReforgesLeft - 1,
          relicInventory: prev.relicInventory.map((r, i) => (i === relicIndex ? nextRelic : r)),
        };
      });
    },
    [combat, showToast]
  );

  const handleSelectDecree = (decree: RiteDecree) => {
    audioManager.playSfx("spell");
    setRun((prev) => ({
      ...prev,
      activeDecrees: [...prev.activeDecrees, decree],
      pendingDecreeChoices: null,
    }));
    showToast(`Act Decree Enacted: ${decree.name} (${decree.summary})`);
  };

  // Start Combat
  const handleStartCombat = useCallback(() => {
    if (combat || runOutcome || run.pendingDecreeChoices) return;
    if (boardUnits.length === 0) {
      showToast("Deploy at least 1 Entity onto the 6×4 Rift Grid before starting combat!");
      return;
    }
    combatEndedRef.current = false;
    setSelectedUnitUid(null);
    setSelectedRelicIdx(null);
    audioManager.playSfx("attack");
    const initial = initCombatState(boardUnits, currentWaveDef.enemies, run.activeDecrees);
    setCombat(initial);
  }, [combat, runOutcome, run.pendingDecreeChoices, boardUnits, currentWaveDef.enemies, run.activeDecrees, showToast]);

  // Cast Flash during combat
  const handleCastFlash = useCallback(
    (slotIdx: number) => {
      if (!combat || combat.finished) return;
      const flash = run.flashBar[slotIdx];
      if (!flash) return;
      const cost = Math.max(1, flash.energyCost - synergies.aetherFlashRefund);
      if (combat.flashEnergy < cost) {
        showToast(`Need ${cost} Flash Energy to cast ${flash.name}.`);
        return;
      }
      audioManager.playSfx("spell");
      setCombat((prev) => (prev ? castFlashIntervention(prev, flash, synergies.aetherFlashRefund) : null));
    },
    [combat, run.flashBar, synergies.aetherFlashRefund, showToast]
  );

  // Combat Simulation Loop
  useEffect(() => {
    if (!combat || combat.finished) return;
    const intervalMs = Math.max(12, Math.round(TICK_MS / speedMult));
    const timer = window.setInterval(() => {
      setCombat((prev) => (prev && !prev.finished ? stepCombatTick(prev) : prev));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [combat, speedMult]);

  // Resolve Combat Conclusion
  useEffect(() => {
    if (!combat || !combat.finished || combatEndedRef.current) return;
    combatEndedRef.current = true;

    const won = combat.winner === "player";
    audioManager.playSfx(won ? "victory" : "defeat");

    const timer = window.setTimeout(() => {
      setRun((prev) => {
        const cmd = COMMANDERS.find((c) => c.id === prev.commanderId) ?? COMMANDERS[0];
        const decreeGlimmer = prev.activeDecrees
          .filter((d) => d.effectType === "glimmer_per_wave")
          .reduce((acc, d) => acc + d.effectValue, 0);

        const nextWinStreak = won ? prev.winStreak + 1 : 0;
        const nextLossStreak = won ? 0 : prev.lossStreak + 1;
        const income = calculateWaveIncome(
          prev.glimmer,
          nextWinStreak,
          nextLossStreak,
          cmd.maxInterestCap,
          decreeGlimmer
        );

        const solariHeal = won ? synergies.solariSanctuaryHealOnWin : 0;
        const nextHp = Math.min(
          prev.maxSanctuaryHp,
          Math.max(0, prev.sanctuaryHp - combat.sanctuaryDamageTaken + solariHeal)
        );

        const resonanceMult = 1 + unlocks.resonanceBonusPct / 100;
        const waveScoreGain = Math.round(
          ((won ? 120 : 35) + prev.wave * 25 + (combat.hyperBossSlain ? 350 : 0)) * resonanceMult
        );
        const nextScore = prev.score + waveScoreGain;
        const nextWave = won ? prev.wave + 1 : prev.wave;
        const nextAct = Math.min(4, Math.floor((nextWave - 1) / 5) + 1);
        const actChanged = nextAct > prev.act;

        const nextSlainBosses =
          combat.hyperBossSlain && currentWaveDef.bossCard
            ? Array.from(new Set([...prev.slainHyperBosses, currentWaveDef.bossCard.hyperCode]))
            : prev.slainHyperBosses;

        // Loot a Relic on every odd milestone or boss wave win
        const lootedRelic =
          won && (prev.wave % 3 === 0 || currentWaveDef.isBossWave)
            ? rollRelicLoot(rngRef.current, prev.importedDeck?.relicNumbers ?? null)
            : null;

        // Offer Rite Decree at Act transitions (Waves 6, 11, 16)
        const pendingDecreeChoices =
          won && (nextWave === 6 || nextWave === 11 || nextWave === 16)
            ? rollDecreeChoices(rngRef.current, prev.importedDeck?.riteNumbers ?? null, 3)
            : null;

        const nextShop = prev.shopLocked
          ? prev.shop
          : rollShopOffers(prev.commanderLevel, rngRef.current, prev.importedDeck?.entityNumbers ?? null, 5);

        const updated: RunSnapshot = {
          ...prev,
          wave: nextWave,
          act: nextAct,
          sanctuaryHp: nextHp,
          glimmer: prev.glimmer + income.total,
          winStreak: nextWinStreak,
          lossStreak: nextLossStreak,
          wins: prev.wins + (won ? 1 : 0),
          losses: prev.losses + (won ? 0 : 1),
          score: nextScore,
          shop: nextShop,
          shopLocked: false,
          relicInventory: lootedRelic ? [...prev.relicInventory, lootedRelic] : prev.relicInventory,
          freeRelicReforgesLeft: actChanged ? cmd.freeRelicReforgesPerAct : prev.freeRelicReforgesLeft,
          pendingDecreeChoices,
          slainHyperBosses: nextSlainBosses,
        };

        // Fire Cross-World Quests, Achievements & Cloud Save
        if (won && prev.wave >= 5) {
          claimRiftConquerorQuest().catch(() => {});
          unlockTacticsAchievement("tactics_first_victory").catch(() => {});
          sendUniverseTelemetry("act_clear", controlMode, { act: prev.act, wave: prev.wave });
        }
        if (combat.hyperBossSlain) {
          unlockTacticsAchievement("tactics_hyper_boss_slayer").catch(() => {});
          sendUniverseTelemetry("hyper_boss_defeat", controlMode, {
            boss: currentWaveDef.bossCard?.hyperCode,
          });
        }
        if (nextWave >= 15) {
          unlockTacticsAchievement("tactics_convergence_wave_15").catch(() => {});
        }
        if (won && prev.mode === "campaign" && prev.wave >= 20) {
          grantConvergenceCrest().catch(() => {});
          setRunOutcome("victory");
        } else if (nextHp <= 0) {
          setRunOutcome("defeat");
        }

        saveTacticsProgress({
          winsDelta: won ? 1 : 0,
          gamesPlayedDelta: nextHp <= 0 || (won && prev.mode === "campaign" && prev.wave >= 20) ? 1 : 0,
          highestCampaignAct: nextAct,
          highestEndlessWave: prev.wave,
          bestRating: nextScore,
          favoriteCovenant: dominantFaction,
          savedRunSnapshot: nextHp > 0 ? updated : null,
          country: selectedCountry,
        }).catch(() => {});

        showToast(
          won
            ? `Wave ${prev.wave} Cleared! +${income.total} Glimmer (${income.baseIncome} base + ${income.interest} interest + ${income.streakBonus} streak)`
            : `Wave ${prev.wave} Lost (-${combat.sanctuaryDamageTaken} Sanctuary HP). +${income.total} Glimmer.`
        );

        return updated;
      });
      setCombat(null);
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [
    combat,
    synergies.solariSanctuaryHealOnWin,
    unlocks.resonanceBonusPct,
    currentWaveDef.bossCard,
    currentWaveDef.isBossWave,
    claimRiftConquerorQuest,
    unlockTacticsAchievement,
    grantConvergenceCrest,
    saveTacticsProgress,
    dominantFaction,
    selectedCountry,
    controlMode,
    showToast,
  ]);

  // Desktop Equipment Hotkeys: D (Reroll), F (Surge XP), L (Lock), E (Sell selected), Space (Fight), 1-3 (Flash)
  useEffect(() => {
    if (controlMode !== "equipment") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (nexusOpen || passOpen || deckModalOpen || inspectTarget) return;

      const k = e.key.toLowerCase();
      if (k === "d") {
        e.preventDefault();
        handleReroll();
      } else if (k === "f") {
        e.preventDefault();
        handleBuyXp();
      } else if (k === "l") {
        e.preventDefault();
        setRun((prev) => ({ ...prev, shopLocked: !prev.shopLocked }));
      } else if (k === "e" && selectedUnitUid) {
        e.preventDefault();
        handleSellUnit(selectedUnitUid);
      } else if (e.code === "Space") {
        e.preventDefault();
        handleStartCombat();
      } else if (k === "1" || k === "2" || k === "3") {
        e.preventDefault();
        handleCastFlash(Number(k) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    controlMode,
    nexusOpen,
    passOpen,
    deckModalOpen,
    inspectTarget,
    selectedUnitUid,
    handleReroll,
    handleBuyXp,
    handleSellUnit,
    handleStartCombat,
    handleCastFlash,
  ]);

  const currentOst = MASTER_REALM_OST[ostTrackIdx] ?? MASTER_REALM_OST[0];
  const boardSkinClass =
    activeCommander.boardSkin === "sun_cathedral" || unlocks.mangaCh1Read ? "skin-sun-cathedral" : "";

  const currentInterest = Math.min(activeCommander.maxInterestCap, Math.floor(run.glimmer / 10));
  const xpNeeded = SURGE_LEVEL_XP_THRESHOLDS[run.commanderLevel] || 0;

  return (
    <div className={`gf-arena-root ${controlMode === "touch" ? "mode-touch" : "mode-equipment"}`}>
      {/* TOP BAR */}
      <header className="gf-topbar">
        <div className="gf-topbar-left">
          <img src="/glimmerfall-logo-256.png" alt="GlimmerFall" className="gf-topbar-logo" />
          <div>
            <div className="gf-cinzel gf-brand-title">GlimmerFall: Tactics</div>
            <div className="gf-xs gf-muted">
              {currentWaveDef.title} · {run.mode === "daily" ? `Seed ${run.dailySeed}` : `Act ${run.act}/4`}
            </div>
          </div>

          <div className="gf-mode-pills">
            <button
              type="button"
              className={run.mode === "campaign" ? "active" : ""}
              onClick={() => startNewRun("campaign")}
              title="4 Acts × 5 Waves with 8 Hyper Rare Bosses"
            >
              <Swords size={13} /> Campaign
            </button>
            <button
              type="button"
              className={run.mode === "endless" ? "active" : ""}
              onClick={() => startNewRun("endless")}
              title="Infinite Scaling Convergence Gauntlet"
            >
              <InfinityIcon size={13} /> Endless
            </button>
            <button
              type="button"
              className={run.mode === "daily" ? "active" : ""}
              onClick={() => startNewRun("daily")}
              title="Deterministic UTC Daily Seed"
            >
              <Calendar size={13} /> Daily Trial
            </button>
          </div>
        </div>

        <div className="gf-topbar-stats">
          <div className="gf-hud-pill" title="Starlight Sanctuary Health">
            <Heart size={14} className="gf-text-rose" />
            <span className="gf-mono">
              {run.sanctuaryHp}/{run.maxSanctuaryHp}
            </span>
          </div>
          <div className="gf-hud-pill" title={`Glimmer Nodes (+${currentInterest}G Interest Cap: ${activeCommander.maxInterestCap}G)`}>
            <Sparkles size={14} className="gf-text-gold" />
            <span className="gf-mono gf-text-gold">{run.glimmer}G</span>
            <span className="gf-xs gf-muted">(+{currentInterest})</span>
          </div>
          <div className="gf-hud-pill" title="Deployment Cap">
            <Shield size={14} className="gf-text-cyan" />
            <span className="gf-mono">
              {boardUnits.length}/{deployCap}
            </span>
          </div>
          <div className="gf-hud-pill" title="Run Rating">
            <Trophy size={14} className="gf-text-gold" />
            <span className="gf-mono">{run.score}</span>
          </div>
        </div>

        <div className="gf-topbar-actions">
          <button
            type="button"
            className="gf-btn-ghost gf-btn-sm"
            onClick={() => setDeckModalOpen(true)}
            data-testid="deck-bridge-btn"
          >
            <Layers size={14} />
            <span>{run.importedDeck ? run.importedDeck.name : "TCG Decks"}</span>
          </button>

          <button
            type="button"
            className="gf-btn-ghost gf-btn-sm"
            onClick={() => {
              setPassTab("leaderboard");
              setPassOpen(true);
            }}
            data-testid="leaderboard-btn"
          >
            <Trophy size={14} />
            <span>Top 50</span>
          </button>

          <button
            type="button"
            className="gf-btn-ghost gf-btn-sm"
            onClick={() => {
              setPassTab("pass");
              setPassOpen(true);
            }}
            data-testid="glimmer-pass-btn"
          >
            <UserIcon size={14} />
            <span>{user ? profile?.displayName || "Pass" : "Glimmer Pass"}</span>
          </button>

          <button
            type="button"
            className="gf-btn-gold gf-btn-sm"
            onClick={() => setNexusOpen(true)}
            data-testid="nexus-switcher-btn"
          >
            <Compass size={14} />
            <span>Nexus · 8 Worlds</span>
          </button>
        </div>
      </header>

      {/* COLLAPSIBLE MASTER REALM OST BAR */}
      <div className="gf-ost-bar">
        <div className="gf-flex-row">
          <button type="button" className="gf-icon-btn" onClick={onToggleAudio} aria-label="Toggle Audio">
            {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
          </button>
          <Music size={13} className="gf-text-gold" />
          <span className="gf-xs">
            <strong>Master Realm OST #{currentOst.number}:</strong> {currentOst.title} ({currentOst.duration})
          </span>
          <button
            type="button"
            className="gf-link-xs"
            onClick={() => setOstExpanded((v) => !v)}
          >
            {ostExpanded ? "Hide Tracklist" : "15-Track Score"}
          </button>
        </div>
        <div className="gf-flex-row">
          {unlocks.mangaCh1Read && (
            <span className="gf-pill-gold">✦ Fractured Survivor Banner</span>
          )}
          <a
            href={withControlsParam("https://wiki.glimmerfall.online/ost/", controlMode)}
            target="_blank"
            rel="noopener noreferrer"
            className="gf-link-xs"
          >
            Full 15-Track Score on Wiki <ExternalLink size={11} />
          </a>
        </div>
      </div>

      {ostExpanded && (
        <div className="gf-ost-drawer">
          {MASTER_REALM_OST.map((t, idx) => (
            <button
              key={t.number}
              type="button"
              className={`gf-ost-chip ${idx === ostTrackIdx ? "active" : ""}`}
              onClick={() => {
                setOstTrackIdx(idx);
                audioManager.playAmbient(t.faction);
              }}
            >
              <span className="gf-mono">{t.number}</span> {t.title}
            </button>
          ))}
        </div>
      )}

      {toast && <div className="gf-toast" role="status">{toast}</div>}

      {/* MAIN TACTICAL WORKSPACE */}
      <main className="gf-workspace">
        {/* LEFT SIDEBAR: SYNERGIES, RELIC FORGE, DECREES */}
        <aside className="gf-sidebar">
          <section className="gf-panel">
            <div className="gf-panel-head">
              <span className="gf-cinzel">Covenant Synergies</span>
              <span className="gf-xs gf-muted">2 / 4 / 6</span>
            </div>
            <div className="gf-syn-list">
              {synergies.covenants.map((c) => {
                const meta = FACTIONS_META[c.faction];
                return (
                  <div
                    key={c.faction}
                    className={`gf-syn-row ${c.tier > 0 ? "active" : ""}`}
                    style={{ ["--site-accent" as string]: meta.accent }}
                  >
                    <img src={meta.crest} alt={c.faction} className="gf-crest-xs" />
                    <div className="gf-syn-body">
                      <div className="gf-flex-between">
                        <strong>{c.faction}</strong>
                        <span className="gf-mono">
                          {c.uniqueCount} {c.tier > 0 ? `(${c.tier}★)` : ""}
                        </span>
                      </div>
                      <div className="gf-xs gf-muted">{c.activeBonus}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="gf-panel">
            <div className="gf-panel-head">
              <span className="gf-cinzel">Archetype Traits</span>
              <span className="gf-xs gf-muted">2+ Active</span>
            </div>
            <div className="gf-arch-grid">
              {synergies.archetypes.map((a) => (
                <div key={a.archetype} className={`gf-arch-pill ${a.active ? "active" : ""}`} title={a.bonusLabel}>
                  <span>{a.archetype}</span>
                  <strong className="gf-mono">{a.uniqueCount}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="gf-panel">
            <div className="gf-panel-head">
              <span className="gf-cinzel">Relic Forge ({run.relicInventory.length})</span>
              {run.freeRelicReforgesLeft > 0 && (
                <span className="gf-pill-gold">{run.freeRelicReforgesLeft} Reforge</span>
              )}
            </div>
            {run.relicInventory.length === 0 ? (
              <div className="gf-xs gf-muted">
                Win milestone waves & Hyper Bosses to loot canonical Relics (attach up to 2 per unit).
              </div>
            ) : (
              <div className="gf-relic-list">
                {run.relicInventory.map((r, idx) => (
                  <div
                    key={`${r.collectorNumber}-${idx}`}
                    className={`gf-relic-item ${selectedRelicIdx === idx ? "selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="gf-relic-btn"
                      onClick={() =>
                        setSelectedRelicIdx(selectedRelicIdx === idx ? null : idx)
                      }
                    >
                      <img src={r.artUrl} alt={r.name} />
                      <div>
                        <div className="gf-xs">
                          <strong>{r.name}</strong>
                        </div>
                        <div className="gf-xs gf-muted">
                          +{r.powerBonus} PWR · +{r.healthBonus} HP
                        </div>
                      </div>
                    </button>
                    {run.freeRelicReforgesLeft > 0 && !combat && (
                      <button
                        type="button"
                        className="gf-icon-btn"
                        title="Crypt-Lord Free Reforge"
                        onClick={() => handleReforgeRelic(idx)}
                      >
                        <RefreshCw size={12} />
                      </button>
                    )}
                  </div>
                ))}
                {selectedRelicIdx !== null && (
                  <div className="gf-xs gf-text-gold">Click any friendly Entity to forge this Relic!</div>
                )}
              </div>
            )}
          </section>

          <section className="gf-panel">
            <div className="gf-panel-head">
              <span className="gf-cinzel">Active Rite Decrees</span>
              <span className="gf-xs gf-muted">{run.activeDecrees.length}</span>
            </div>
            {run.activeDecrees.length === 0 ? (
              <div className="gf-xs gf-muted">Draft permanent Act Decrees after clearing Act Bosses.</div>
            ) : (
              <div className="gf-decree-list">
                {run.activeDecrees.map((d, i) => (
                  <div key={`${d.collectorNumber}-${i}`} className="gf-decree-chip">
                    <strong>{d.name}</strong>
                    <span className="gf-xs gf-muted">{d.summary}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>

        {/* CENTER: 6x4 TACTICAL RIFT GRID + COMBAT CONTROLS */}
        <section className="gf-stage-col">
          {/* Boss / Wave Banner */}
          <div className={`gf-wave-banner ${currentWaveDef.isBossWave ? "boss" : ""}`}>
            <div className="gf-flex-row">
              {currentWaveDef.isBossWave ? (
                <Crown size={18} className="gf-text-gold" />
              ) : (
                <Flame size={16} className="gf-text-gold" />
              )}
              <div>
                <div className="gf-cinzel">
                  {currentWaveDef.title}
                </div>
                <div className="gf-xs gf-muted">
                  {currentWaveDef.bossCard
                    ? `${currentWaveDef.bossCard.epithet} — ${currentWaveDef.bossCard.bossMechanic}`
                    : `${CAMPAIGN_ACTS[Math.min(3, run.act - 1)].subtitle} · Commander: ${activeCommander.name}`}
                </div>
              </div>
            </div>

            <div className="gf-flex-row">
              {combat ? (
                <>
                  <button
                    type="button"
                    className="gf-btn-ghost gf-btn-sm"
                    onClick={() => setSpeedMult((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                    data-testid="speed-toggle-btn"
                  >
                    <FastForward size={14} /> {speedMult}x Speed
                  </button>
                  <span className="gf-pill-gold">COMBAT LIVE</span>
                </>
              ) : (
                <button
                  type="button"
                  className="gf-btn-gold"
                  onClick={handleStartCombat}
                  data-testid="fight-wave-btn"
                >
                  <Play size={15} />
                  <span>
                    Fight Wave {run.wave} {controlMode === "equipment" ? "(Space)" : ""}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 6x4 TACTICAL GRID */}
          <div className={`gf-grid-wrap ${boardSkinClass}`}>
            {/* SVG Projectile Overlay during Combat */}
            {combat && combat.projectiles.length > 0 && (
              <svg className="gf-projectile-layer" viewBox="0 0 600 400" preserveAspectRatio="none">
                {combat.projectiles.map((p) => (
                  <line
                    key={p.id}
                    x1={p.fromCol * 100 + 50}
                    y1={p.fromRow * 100 + 50}
                    x2={p.toCol * 100 + 50}
                    y2={p.toRow * 100 + 50}
                    stroke={p.color}
                    strokeWidth="4"
                    strokeLinecap="round"
                    opacity="0.85"
                  />
                ))}
              </svg>
            )}

            <div className="gf-tactical-grid" role="grid" aria-label="6 by 4 Tactical Rift Grid">
              {Array.from({ length: 24 }).map((_, idx) => {
                const row = Math.floor(idx / 6);
                const col = idx % 6;
                const isPlayerZone = row >= 2;

                const combatUnit = combat
                  ? combat.units.find((u) => u.alive && u.row === row && u.col === col)
                  : null;
                const prepPlayerUnit = !combat
                  ? boardUnits.find((u) => u.row === row && u.col === col)
                  : null;
                const prepEnemyUnit = !combat
                  ? currentWaveDef.enemies.find((u) => u.row === row && u.col === col)
                  : null;

                const cellEvents = combat
                  ? combat.events.filter((ev) => ev.row === row && ev.col === col).slice(-2)
                  : [];

                const handleTileClick = () => {
                  if (combat) return;
                  if (selectedRelicIdx !== null && prepPlayerUnit) {
                    handleEquipRelicToUnit(selectedRelicIdx, prepPlayerUnit.uid);
                    return;
                  }
                  if (selectedUnitUid && isPlayerZone) {
                    handlePlaceUnitOnTile(selectedUnitUid, row, col);
                    return;
                  }
                  if (prepPlayerUnit) {
                    setSelectedUnitUid(
                      selectedUnitUid === prepPlayerUnit.uid ? null : prepPlayerUnit.uid
                    );
                  } else if (prepEnemyUnit) {
                    setInspectTarget({ unit: prepEnemyUnit });
                  }
                };

                return (
                  <div
                    key={`${row}-${col}`}
                    role="gridcell"
                    className={`gf-tile ${isPlayerZone ? "player-zone" : "enemy-zone"} ${
                      selectedUnitUid && isPlayerZone ? "droppable" : ""
                    }`}
                    onClick={handleTileClick}
                    onDragOver={(e) => {
                      if (!combat && isPlayerZone) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (combat || !isPlayerZone) return;
                      e.preventDefault();
                      const draggedUid = e.dataTransfer.getData("text/plain");
                      if (draggedUid) handlePlaceUnitOnTile(draggedUid, row, col);
                    }}
                    data-testid={`tile-${row}-${col}`}
                  >
                    {/* Live Combat Token */}
                    {combatUnit && (
                      <div
                        className={`gf-unit-token ${combatUnit.team} star-${combatUnit.star} ${
                          combatUnit.isBoss ? "is-boss" : ""
                        } ${combatUnit.stunMs > 0 ? "stunned" : ""}`}
                        style={{ ["--site-accent" as string]: FACTIONS_META[combatUnit.faction].accent }}
                      >
                        <img src={combatUnit.artUrl} alt={combatUnit.name} />
                        <span className="gf-star-badge">{"★".repeat(combatUnit.star)}</span>
                        {combatUnit.isBoss && <span className="gf-boss-tag">{combatUnit.hyperCode}</span>}
                        <div className="gf-bars">
                          <div className="gf-hp-bar">
                            <div
                              className="gf-hp-fill"
                              style={{ width: `${Math.max(0, (combatUnit.hp / combatUnit.maxHp) * 100)}%` }}
                            />
                            {combatUnit.shield > 0 && (
                              <div
                                className="gf-shield-fill"
                                style={{
                                  width: `${Math.min(100, (combatUnit.shield / combatUnit.maxHp) * 100)}%`,
                                }}
                              />
                            )}
                          </div>
                          <div className="gf-mana-bar">
                            <div
                              className="gf-mana-fill"
                              style={{ width: `${Math.min(100, (combatUnit.mana / combatUnit.maxMana) * 100)}%` }}
                            />
                          </div>
                        </div>
                        <div className="gf-unit-name">{combatUnit.name}</div>
                      </div>
                    )}

                    {/* Prep Phase Player Unit */}
                    {prepPlayerUnit && (
                      <div
                        draggable={controlMode === "equipment"}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", prepPlayerUnit.uid);
                          setSelectedUnitUid(prepPlayerUnit.uid);
                        }}
                        className={`gf-unit-token player star-${prepPlayerUnit.star} ${
                          selectedUnitUid === prepPlayerUnit.uid ? "selected" : ""
                        }`}
                        style={{ ["--site-accent" as string]: FACTIONS_META[prepPlayerUnit.faction].accent }}
                      >
                        <img src={prepPlayerUnit.artUrl} alt={prepPlayerUnit.name} />
                        <span className="gf-star-badge">{"★".repeat(prepPlayerUnit.star)}</span>
                        <button
                          type="button"
                          className="gf-inspect-dot"
                          title="Inspect Card & Lore"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectTarget({ unit: prepPlayerUnit });
                          }}
                        >
                          <Info size={11} />
                        </button>
                        {prepPlayerUnit.relics.length > 0 && (
                          <span className="gf-relic-dots">{"◆".repeat(prepPlayerUnit.relics.length)}</span>
                        )}
                        <div className="gf-unit-stats-mini">
                          <span>⚔{getUnitEffectiveStats(prepPlayerUnit).power}</span>
                          <span>♥{getUnitEffectiveStats(prepPlayerUnit).maxHp}</span>
                        </div>
                        <div className="gf-unit-name">{prepPlayerUnit.name}</div>
                      </div>
                    )}

                    {/* Prep Phase Enemy Unit Preview */}
                    {prepEnemyUnit && (
                      <div
                        className={`gf-unit-token enemy star-${prepEnemyUnit.star} ${
                          prepEnemyUnit.isBoss ? "is-boss" : ""
                        }`}
                        style={{ ["--site-accent" as string]: FACTIONS_META[prepEnemyUnit.faction].accent }}
                        title="Click to inspect enemy"
                      >
                        <img src={prepEnemyUnit.artUrl} alt={prepEnemyUnit.name} />
                        <span className="gf-star-badge">{"★".repeat(prepEnemyUnit.star)}</span>
                        {prepEnemyUnit.isBoss && <span className="gf-boss-tag">{prepEnemyUnit.hyperCode}</span>}
                        <div className="gf-unit-stats-mini">
                          <span>⚔{getUnitEffectiveStats(prepEnemyUnit).power}</span>
                          <span>♥{getUnitEffectiveStats(prepEnemyUnit).maxHp}</span>
                        </div>
                        <div className="gf-unit-name">{prepEnemyUnit.name}</div>
                      </div>
                    )}

                    {/* Floating Combat Text */}
                    {cellEvents.map((ev) => (
                      <span key={ev.id} className={`gf-float-ev kind-${ev.kind}`}>
                        {ev.text}
                      </span>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          {/* REAL-TIME FLASH INTERVENTION BAR */}
          <div className="gf-flash-bar">
            <div className="gf-flash-energy">
              <Zap size={15} className="gf-text-cyan" />
              <span className="gf-mono">
                Flash Energy: {combat ? combat.flashEnergy : 4}/10
              </span>
              {synergies.aetherFlashRefund > 0 && (
                <span className="gf-xs gf-text-cyan">(-1 Aether Discount)</span>
              )}
            </div>
            <div className="gf-flash-slots">
              {run.flashBar.map((fl, idx) => {
                const effCost = Math.max(1, fl.energyCost - synergies.aetherFlashRefund);
                const canCast = Boolean(combat && !combat.finished && combat.flashEnergy >= effCost);
                return (
                  <button
                    key={fl.collectorNumber}
                    type="button"
                    disabled={!canCast}
                    onClick={() => handleCastFlash(idx)}
                    className={`gf-flash-btn ${canCast ? "ready" : ""}`}
                    title={fl.description}
                  >
                    <img src={fl.artUrl} alt={fl.name} />
                    <div className="gf-flash-meta">
                      <div className="gf-xs">
                        <strong>
                          [{idx + 1}] {fl.name}
                        </strong>
                      </div>
                      <div className="gf-xs gf-muted">{effCost} Energy · {fl.faction}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8-SLOT WARBAND BENCH */}
          <div className="gf-bench-wrap">
            <div className="gf-flex-between">
              <span className="gf-cinzel gf-xs">Warband Bench ({benchUnits.length}/{MAX_BENCH_SLOTS})</span>
              {selectedUnitUid && !combat && (
                <button
                  type="button"
                  className="gf-btn-danger gf-btn-sm"
                  onClick={() => handleSellUnit(selectedUnitUid)}
                >
                  <Trash2 size={13} /> Recall Selected {controlMode === "equipment" ? "(E)" : ""}
                </button>
              )}
            </div>
            <div className="gf-bench-grid">
              {Array.from({ length: MAX_BENCH_SLOTS }).map((_, slotIdx) => {
                const u = benchUnits.find((unit) => unit.benchIndex === slotIdx);
                return (
                  <div
                    key={slotIdx}
                    className={`gf-bench-slot ${u && selectedUnitUid === u.uid ? "selected" : ""}`}
                    onClick={() => {
                      if (combat) return;
                      if (selectedRelicIdx !== null && u) {
                        handleEquipRelicToUnit(selectedRelicIdx, u.uid);
                        return;
                      }
                      if (selectedUnitUid && (!u || u.uid !== selectedUnitUid)) {
                        handleMoveUnitToBench(selectedUnitUid, slotIdx);
                      } else if (u) {
                        setSelectedUnitUid(selectedUnitUid === u.uid ? null : u.uid);
                      }
                    }}
                    onDragOver={(e) => {
                      if (!combat) e.preventDefault();
                    }}
                    onDrop={(e) => {
                      if (combat) return;
                      e.preventDefault();
                      const draggedUid = e.dataTransfer.getData("text/plain");
                      if (draggedUid) handleMoveUnitToBench(draggedUid, slotIdx);
                    }}
                  >
                    {u ? (
                      <div
                        draggable={controlMode === "equipment"}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", u.uid);
                          setSelectedUnitUid(u.uid);
                        }}
                        className={`gf-bench-unit star-${u.star}`}
                        style={{ ["--site-accent" as string]: FACTIONS_META[u.faction].accent }}
                      >
                        <img src={u.artUrl} alt={u.name} />
                        <span className="gf-star-badge">{"★".repeat(u.star)}</span>
                        <button
                          type="button"
                          className="gf-inspect-dot"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectTarget({ unit: u });
                          }}
                        >
                          <Info size={10} />
                        </button>
                        <div className="gf-unit-name">{u.name}</div>
                      </div>
                    ) : (
                      <span className="gf-muted gf-xs">Slot {slotIdx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5-CARD DRAFT SHOP */}
          <div className={`gf-shop-panel ${activeCommander.holoShopFrames || unlocks.tcgArenaWin ? "holo-shop" : ""}`}>
            <div className="gf-shop-controls">
              <button
                type="button"
                className="gf-btn-primary gf-btn-sm"
                onClick={handleBuyXp}
                disabled={Boolean(combat) || run.commanderLevel >= 5}
                data-testid="surge-xp-btn"
              >
                <Sparkles size={13} />
                <span>
                  Surge Node (4G){" "}
                  {run.commanderLevel >= 5 ? "MAX" : `Lv.${run.commanderLevel} (${run.commanderXp}/${xpNeeded})`}
                </span>
              </button>

              <button
                type="button"
                className="gf-btn-gold gf-btn-sm"
                onClick={handleReroll}
                disabled={Boolean(combat)}
                data-testid="reroll-shop-btn"
              >
                <RefreshCw size={13} />
                <span>Reroll (2G) {controlMode === "equipment" ? "[D]" : ""}</span>
              </button>

              <button
                type="button"
                className="gf-btn-ghost gf-btn-sm"
                onClick={() => setRun((prev) => ({ ...prev, shopLocked: !prev.shopLocked }))}
              >
                {run.shopLocked ? <Lock size={13} /> : <Unlock size={13} />}
                <span>{run.shopLocked ? "Locked" : "Lock"}</span>
              </button>

              <button
                type="button"
                className="gf-btn-ghost gf-btn-sm"
                onClick={() => startNewRun(run.mode)}
                title="Restart Run"
              >
                <RotateCcw size={13} /> New Run
              </button>
            </div>

            <div className="gf-shop-cards">
              {run.shop.map((offer) => {
                const card = findEntityCard(offer.collectorNumber);
                if (!card) return null;
                const meta = FACTIONS_META[card.faction];
                const canAfford = run.glimmer >= card.tierCost && !offer.purchased && !combat;
                return (
                  <div
                    key={offer.offerId}
                    className={`gf-shop-card ${offer.purchased ? "sold" : ""} ${canAfford ? "affordable" : ""}`}
                    style={{ ["--site-accent" as string]: meta.accent }}
                  >
                    <button
                      type="button"
                      className="gf-shop-buy"
                      disabled={!canAfford}
                      onClick={() => handleBuyOffer(offer.offerId)}
                    >
                      <div className="gf-shop-art">
                        <img src={card.artUrl} alt={card.name} loading="lazy" />
                        <span className="gf-cost-badge">{card.tierCost}G</span>
                      </div>
                      <div className="gf-shop-meta">
                        <div className="gf-shop-name">{card.name}</div>
                        <div className="gf-xs gf-muted">
                          {card.faction} · {card.archetype}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      className="gf-shop-inspect"
                      title="Inspect Lore & Wiki"
                      onClick={() => setInspectTarget({ unit: null, card })}
                    >
                      <BookOpen size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* ACT DECREE PICKER MODAL */}
      {run.pendingDecreeChoices && (
        <div className="gf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Choose Act Decree">
          <div className="gf-modal-panel">
            <div className="gf-modal-header">
              <div className="gf-flex-row">
                <Sparkles size={18} className="gf-text-gold" />
                <h2 className="gf-cinzel">Act {run.act} Rite Decree — Choose One</h2>
              </div>
            </div>
            <div className="gf-decree-picker">
              {run.pendingDecreeChoices.map((d) => (
                <button
                  key={d.collectorNumber}
                  type="button"
                  className="gf-decree-option"
                  onClick={() => handleSelectDecree(d)}
                >
                  <img src={d.artUrl} alt={d.name} />
                  <div className="gf-cinzel">{d.name}</div>
                  <div className="gf-text-gold gf-xs">{d.summary}</div>
                  <p className="gf-xs gf-muted">{d.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT OVERLAY */}
      {runOutcome && (
        <div className="gf-modal-backdrop" role="dialog" aria-modal="true">
          <div className="gf-modal-panel gf-outcome-panel">
            <h2 className="gf-cinzel gf-text-gold">
              {runOutcome === "victory"
                ? "✦ CONVERGENCE SOVEREIGN VICTORY ✦"
                : "SANCTUARY BREACHED"}
            </h2>
            <p className="gf-muted">
              {runOutcome === "victory"
                ? "You conquered all 4 Acts of the Fractured Siege and claimed the Tactics Convergence Sovereign Crest!"
                : `Your Warband fell at Wave ${run.wave} (Act ${run.act}) with a rating of ${run.score}.`}
            </p>
            <div className="gf-stats-row">
              <div className="gf-stat-tile">
                <span className="gf-muted">Final Wave</span>
                <strong className="gf-mono">Wave {run.wave}</strong>
              </div>
              <div className="gf-stat-tile">
                <span className="gf-muted">Rating</span>
                <strong className="gf-mono gf-text-gold">{run.score}</strong>
              </div>
              <div className="gf-stat-tile">
                <span className="gf-muted">Hyper Bosses Slain</span>
                <strong className="gf-mono">{run.slainHyperBosses.length}</strong>
              </div>
            </div>
            <div className="gf-flex-row">
              <button
                type="button"
                className="gf-btn-gold"
                onClick={() => startNewRun(runOutcome === "victory" ? "endless" : run.mode)}
              >
                {runOutcome === "victory" ? "Enter Endless Gauntlet" : "Deploy New Run"}
              </button>
              <button
                type="button"
                className="gf-btn-ghost"
                onClick={() => {
                  setRunOutcome(null);
                  setPassTab("leaderboard");
                  setPassOpen(true);
                }}
              >
                View International Top 50
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      <NexusSwitcherModal
        open={nexusOpen}
        onClose={() => setNexusOpen(false)}
        controlMode={controlMode}
        onChangeControlMode={onChangeControlMode}
      />

      <GlimmerPassDrawer
        open={passOpen}
        initialTab={passTab}
        onClose={() => setPassOpen(false)}
        controlMode={controlMode}
        selectedCommanderId={selectedCommanderId}
        onSelectCommander={handleSelectCommander}
        selectedCountry={selectedCountry}
        onSelectCountry={setSelectedCountry}
      />

      <DeckImporterModal
        open={deckModalOpen}
        onClose={() => setDeckModalOpen(false)}
        controlMode={controlMode}
        activeDeck={run.importedDeck}
        onApplyDeck={handleApplyDeck}
        currentUnits={run.units}
      />

      <CardInspectDrawer
        unit={inspectTarget?.unit ?? null}
        card={inspectTarget?.card ?? null}
        onClose={() => setInspectTarget(null)}
        controlMode={controlMode}
      />
    </div>
  );
};
