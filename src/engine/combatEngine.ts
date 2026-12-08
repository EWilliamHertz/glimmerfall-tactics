import { FACTIONS_META } from "../data/universeData";
import { getUnitEffectiveStats } from "./economy";
import { computeSynergies } from "./synergies";
import type { CombatState, CombatUnit, FlashCardSlot, RiteDecree, RosterUnit } from "./types";

export const TICK_MS = 50;
export const MAX_COMBAT_TICKS = 900; // 45s safety cap

function gridDistance(a: { row: number; col: number }, b: { row: number; col: number }): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

export function initCombatState(
  playerBoardUnits: RosterUnit[],
  enemyUnits: RosterUnit[],
  activeDecrees: RiteDecree[] = []
): CombatState {
  const playerSyn = computeSynergies(playerBoardUnits);
  const enemySyn = computeSynergies(enemyUnits);

  const powerPctBonus = activeDecrees
    .filter((d) => d.effectType === "power_pct")
    .reduce((acc, d) => acc + d.effectValue / 100, 0);
  const healthPctBonus = activeDecrees
    .filter((d) => d.effectType === "health_pct")
    .reduce((acc, d) => acc + d.effectValue / 100, 0);
  const flatShieldDecree = activeDecrees
    .filter((d) => d.effectType === "shield_flat")
    .reduce((acc, d) => acc + d.effectValue, 0);
  const hasteDecree = activeDecrees
    .filter((d) => d.effectType === "haste_pct")
    .reduce((acc, d) => acc + d.effectValue / 100, 0);
  const bonusFlashEnergy = activeDecrees
    .filter((d) => d.effectType === "flash_energy")
    .reduce((acc, d) => acc + d.effectValue, 0);

  const buildUnit = (u: RosterUnit, team: "player" | "enemy"): CombatUnit => {
    const syn = team === "player" ? playerSyn : enemySyn;
    const stats = getUnitEffectiveStats(u);

    const kwSet = new Set(u.keywords);
    for (const r of u.relics) {
      for (const kw of r.grantedKeywords) kwSet.add(kw);
    }
    const keywords = Array.from(kwSet);

    const isVanguardActive = syn.archetypes.find((a) => a.archetype === "Vanguard")?.active;
    const isAerialActive = syn.archetypes.find((a) => a.archetype === "Aerial")?.active;
    const isShadowActive = syn.archetypes.find((a) => a.archetype === "Shadowblade")?.active;
    const isTitanActive = syn.archetypes.find((a) => a.archetype === "Titan")?.active;

    let maxHp = stats.maxHp + (u.faction === "Terra" ? syn.terraBonusHp : 0);
    if (u.archetype === "Titan" && isTitanActive) maxHp += 180;
    if (team === "player") maxHp = Math.round(maxHp * (1 + healthPctBonus));

    let power = stats.power;
    if (u.archetype === "Shadowblade" && isShadowActive) power = Math.round(power * 1.2);
    if (team === "player") power = Math.round(power * (1 + powerPctBonus));

    let shield = stats.shield + (u.faction === "Solari" ? syn.solariShield : 0);
    if (u.archetype === "Vanguard" && isVanguardActive) shield += 120;
    if (team === "player") shield += flatShieldDecree;

    let haste = 1 + (u.faction === "Aether" ? syn.aetherHastePct : 0);
    if (u.archetype === "Aerial" && isAerialActive) haste += 0.15;
    if (team === "player") haste += hasteDecree;

    const attackIntervalMs = Math.max(350, Math.round(1150 / haste));
    const lifesteal =
      (u.faction === "Umbri" ? syn.umbriLifesteal : 0) + (keywords.includes("Lifesteal") ? 0.25 : 0);
    const regenPerSec = u.faction === "Terra" ? syn.terraRegenPct : 0;

    return {
      uid: u.uid,
      team,
      collectorNumber: u.collectorNumber,
      name: u.name,
      faction: u.faction,
      archetype: u.archetype,
      star: u.star,
      row: u.row ?? (team === "player" ? 3 : 0),
      col: u.col ?? 0,
      maxHp: Math.max(1, maxHp),
      hp: Math.max(1, maxHp),
      shield: Math.max(0, shield),
      power: Math.max(1, power),
      attackIntervalMs,
      attackCooldownMs: Math.round(attackIntervalMs * 0.4),
      mana: 0,
      maxMana: u.isBoss ? 80 : 100,
      lifesteal,
      regenPerSec,
      keywords,
      stealthed: keywords.includes("Stealth"),
      shadowMarked: false,
      stunMs: 0,
      shieldCharge: keywords.includes("Shield"),
      alive: true,
      artUrl: u.artUrl,
      cardUrl: u.cardUrl,
      isBoss: Boolean(u.isBoss),
      hyperCode: u.hyperCode,
      bossMechanic: u.bossMechanic,
      lastTargetUid: null,
      damageDealt: 0,
      kills: 0,
    };
  };

  const units: CombatUnit[] = [
    ...playerBoardUnits.map((u) => buildUnit(u, "player")),
    ...enemyUnits.map((u) => buildUnit(u, "enemy")),
  ];

  return {
    tick: 0,
    elapsedMs: 0,
    units,
    events: [],
    projectiles: [],
    flashEnergy: Math.min(10, 4 + bonusFlashEnergy),
    maxFlashEnergy: 10,
    finished: false,
    winner: null,
    sanctuaryDamageTaken: 0,
    hyperBossSlain: false,
    log: ["Convergence engaged!"],
  };
}

function selectTarget(attacker: CombatUnit, enemies: CombatUnit[]): CombatUnit | null {
  const living = enemies.filter((e) => e.alive);
  if (living.length === 0) return null;

  // Filter out Stealthed units unless all remaining enemies are Stealthed
  const nonStealth = living.filter((e) => !e.stealthed);
  const visible = nonStealth.length > 0 ? nonStealth : living;

  // Evasive units bypass Guard and prefer backline / lowest HP
  const isEvasive = attacker.keywords.includes("Evasive");
  if (!isEvasive) {
    const guards = visible.filter((e) => e.keywords.includes("Guard"));
    if (guards.length > 0) {
      return guards.sort((a, b) => gridDistance(attacker, a) - gridDistance(attacker, b) || a.hp - b.hp)[0];
    }
  } else {
    // Evasive targets lowest HP or furthest backline
    return visible.sort((a, b) => a.hp - b.hp || gridDistance(attacker, b) - gridDistance(attacker, a))[0];
  }

  return visible.sort((a, b) => gridDistance(attacker, a) - gridDistance(attacker, b) || a.hp - b.hp)[0];
}

function applyDamage(
  state: CombatState,
  attacker: CombatUnit | null,
  target: CombatUnit,
  rawDamage: number,
  isAbility = false
): number {
  if (!target.alive) return 0;

  // Shield keyword absorbs the first instance of damage completely
  if (target.shieldCharge) {
    target.shieldCharge = false;
    state.events.push({
      id: `ev_${state.tick}_${Math.random().toString(36).slice(2, 6)}`,
      tick: state.tick,
      row: target.row,
      col: target.col,
      text: "BLOCKED",
      kind: "shield",
    });
    return 0;
  }

  let dmg = Math.max(1, Math.round(rawDamage * (target.shadowMarked ? 1.25 : 1)));

  // Lethal keyword instantly destroys non-boss units on attack damage
  const isLethalHit = Boolean(attacker && attacker.keywords.includes("Lethal") && !target.isBoss && !isAbility);
  if (isLethalHit) {
    dmg = Math.max(dmg, target.hp + target.shield);
  }

  let remaining = dmg;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
  }

  if (remaining > 0) {
    target.hp = Math.max(0, target.hp - remaining);
  }

  if (attacker) {
    attacker.damageDealt += dmg;
    if (attacker.lifesteal > 0 && dmg > 0) {
      const heal = Math.round(dmg * attacker.lifesteal);
      if (heal > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
        state.events.push({
          id: `ev_${state.tick}_${Math.random().toString(36).slice(2, 6)}`,
          tick: state.tick,
          row: attacker.row,
          col: attacker.col,
          text: `+${heal}`,
          kind: "heal",
        });
      }
    }
  }

  state.events.push({
    id: `ev_${state.tick}_${Math.random().toString(36).slice(2, 6)}`,
    tick: state.tick,
    row: target.row,
    col: target.col,
    text: isLethalHit ? `LETHAL -${dmg}` : `-${dmg}`,
    kind: isLethalHit || isAbility ? "crit" : "damage",
  });

  if (target.hp <= 0) {
    target.alive = false;
    if (attacker) attacker.kills += 1;
    if (target.isBoss && target.team === "enemy") {
      state.hyperBossSlain = true;
    }
    state.events.push({
      id: `ev_${state.tick}_${Math.random().toString(36).slice(2, 6)}`,
      tick: state.tick,
      row: target.row,
      col: target.col,
      text: "SLAIN",
      kind: "death",
    });
    state.log.push(`${attacker ? attacker.name : "Flash"} defeated ${target.name}.`);
  }

  return dmg;
}

export function stepCombatTick(prev: CombatState): CombatState {
  if (prev.finished) return prev;

  const state: CombatState = {
    ...prev,
    tick: prev.tick + 1,
    elapsedMs: prev.elapsedMs + TICK_MS,
    units: prev.units.map((u) => ({ ...u })),
    events: prev.events.filter((e) => prev.tick - e.tick < 16),
    projectiles: prev.projectiles.filter((p) => p.expiresAtTick > prev.tick),
    log: prev.log.slice(-24),
  };

  // Recharge Flash Energy slowly (+1 every 2.5 seconds = 50 ticks)
  if (state.tick % 50 === 0 && state.flashEnergy < state.maxFlashEnergy) {
    state.flashEnergy = Math.min(state.maxFlashEnergy, state.flashEnergy + 1);
  }

  // Terra Regeneration every 1 second (20 ticks)
  if (state.tick % 20 === 0) {
    for (const u of state.units) {
      if (u.alive && u.regenPerSec > 0 && u.hp < u.maxHp) {
        const heal = Math.max(5, Math.round(u.maxHp * u.regenPerSec));
        u.hp = Math.min(u.maxHp, u.hp + heal);
        state.events.push({
          id: `reg_${state.tick}_${u.uid}`,
          tick: state.tick,
          row: u.row,
          col: u.col,
          text: `+${heal}`,
          kind: "heal",
        });
      }
    }
  }

  // Unit actions
  for (const u of state.units) {
    if (!u.alive) continue;
    if (u.stunMs > 0) {
      u.stunMs = Math.max(0, u.stunMs - TICK_MS);
      continue;
    }

    u.attackCooldownMs -= TICK_MS;
    if (u.attackCooldownMs > 0) continue;

    const foes = state.units.filter((other) => other.team !== u.team && other.alive);
    const target = selectTarget(u, foes);
    if (!target) continue;

    // Attack breaks Stealth
    if (u.stealthed) u.stealthed = false;

    u.lastTargetUid = target.uid;
    u.attackCooldownMs = u.attackIntervalMs;
    u.mana = Math.min(u.maxMana, u.mana + 22);

    const factionColor = FACTIONS_META[u.faction]?.accent ?? "#F2A900";
    state.projectiles.push({
      id: `proj_${state.tick}_${u.uid}`,
      fromRow: u.row,
      fromCol: u.col,
      toRow: target.row,
      toCol: target.col,
      color: factionColor,
      expiresAtTick: state.tick + 6,
    });

    // Apply Umbri Shadow Mark
    if (u.faction === "Umbri" && u.lifesteal > 0) {
      target.shadowMarked = true;
    }

    // Cast Signature Ability when Mana reaches max
    if (u.mana >= u.maxMana) {
      u.mana = 0;
      const mult = u.star === 3 ? 2.1 : u.star === 2 ? 1.6 : 1.35;
      if (u.isBoss) {
        // Boss AoE signature wave
        state.events.push({
          id: `boss_${state.tick}_${u.uid}`,
          tick: state.tick,
          row: u.row,
          col: u.col,
          text: `${u.hyperCode ?? "HYPER"}!`,
          kind: "ability",
        });
        for (const f of foes.slice(0, 3)) {
          applyDamage(state, u, f, u.power * 1.15, true);
        }
        if (u.faction === "Solari") {
          u.shield += 220;
        } else if (u.faction === "Terra") {
          u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.12));
        }
      } else if (u.faction === "Solari") {
        u.shield += Math.round(u.power * 1.4);
        applyDamage(state, u, target, u.power * mult, true);
      } else if (u.faction === "Aether") {
        // Arcanist burst hitting up to 2 enemies
        for (const f of foes.slice(0, 2)) {
          applyDamage(state, u, f, u.power * 1.15, true);
        }
      } else {
        applyDamage(state, u, target, u.power * mult, true);
      }
    } else {
      const dmg = applyDamage(state, u, target, u.power, false);
      // Overwhelm spills 40% damage to another nearby enemy
      if (u.keywords.includes("Overwhelm") && dmg > 0) {
        const splashTarget = foes.find((f) => f.uid !== target.uid && f.alive);
        if (splashTarget) {
          applyDamage(state, u, splashTarget, Math.round(dmg * 0.4), true);
        }
      }
    }
  }

  // Check win/loss conditions
  const playerAlive = state.units.filter((u) => u.team === "player" && u.alive);
  const enemyAlive = state.units.filter((u) => u.team === "enemy" && u.alive);

  if (enemyAlive.length === 0 && playerAlive.length > 0) {
    state.finished = true;
    state.winner = "player";
    state.log.push("Victory! Covenant Siege repelled.");
  } else if (playerAlive.length === 0 && enemyAlive.length > 0) {
    state.finished = true;
    state.winner = "enemy";
    state.sanctuaryDamageTaken = 6 + enemyAlive.length * 4 + (enemyAlive.some((e) => e.isBoss) ? 8 : 0);
    state.log.push(`Defeat! Sanctuary lost ${state.sanctuaryDamageTaken} HP.`);
  } else if (playerAlive.length === 0 && enemyAlive.length === 0) {
    state.finished = true;
    state.winner = "draw";
    state.sanctuaryDamageTaken = 4;
    state.log.push("Mutual Annihilation! Sanctuary took 4 collateral damage.");
  } else if (state.tick >= MAX_COMBAT_TICKS) {
    state.finished = true;
    state.winner = playerAlive.length >= enemyAlive.length ? "player" : "enemy";
    if (state.winner === "enemy") {
      state.sanctuaryDamageTaken = 8;
    }
    state.log.push("Convergence Timeout resolved.");
  }

  return state;
}

export function castFlashIntervention(
  prev: CombatState,
  flash: FlashCardSlot,
  aetherRefund: number = 0
): CombatState {
  if (prev.finished) return prev;
  const effectiveCost = Math.max(1, flash.energyCost - aetherRefund);
  if (prev.flashEnergy < effectiveCost) return prev;

  const state: CombatState = {
    ...prev,
    flashEnergy: prev.flashEnergy - effectiveCost,
    units: prev.units.map((u) => ({ ...u })),
    events: [...prev.events],
    projectiles: [...prev.projectiles],
    log: [...prev.log, `Cast Flash: ${flash.name}!`].slice(-24),
  };

  const allies = state.units.filter((u) => u.team === "player" && u.alive);
  const enemies = state.units.filter((u) => u.team === "enemy" && u.alive);

  if (flash.effectType === "damage_aoe") {
    for (const e of enemies) {
      applyDamage(state, null, e, flash.effectValue, true);
    }
  } else if (flash.effectType === "execute_target" && enemies.length > 0) {
    const target = enemies.sort((a, b) => a.hp - b.hp)[0];
    applyDamage(state, null, target, flash.effectValue, true);
  } else if (flash.effectType === "stun_enemies") {
    for (const e of enemies) {
      e.stunMs += flash.effectValue;
      state.events.push({
        id: `fl_${state.tick}_${e.uid}`,
        tick: state.tick,
        row: e.row,
        col: e.col,
        text: "CHRONO STUN",
        kind: "flash",
      });
    }
  } else if (flash.effectType === "heal_allies") {
    for (const a of allies) {
      a.hp = Math.min(a.maxHp, a.hp + flash.effectValue);
      state.events.push({
        id: `fl_${state.tick}_${a.uid}`,
        tick: state.tick,
        row: a.row,
        col: a.col,
        text: `+${flash.effectValue}`,
        kind: "heal",
      });
    }
  } else if (flash.effectType === "buff_power") {
    for (const a of allies) {
      a.power += flash.effectValue;
      state.events.push({
        id: `fl_${state.tick}_${a.uid}`,
        tick: state.tick,
        row: a.row,
        col: a.col,
        text: `+${flash.effectValue} PWR`,
        kind: "flash",
      });
    }
  }

  return state;
}

export function runCombatToCompletion(initial: CombatState): CombatState {
  let state = initial;
  while (!state.finished && state.tick < MAX_COMBAT_TICKS) {
    state = stepCombatTick(state);
  }
  return state;
}
