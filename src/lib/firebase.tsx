import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signInWithCustomToken,
  signOut,
  updateProfile,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  increment,
} from "firebase/firestore";
import type { Faction } from "../data/cardsCatalog";
import type { RunSnapshot } from "../engine/types";

export const WORLD_ID = "tactics";
const PASS_SESSION_ENDPOINT = "https://www.glimmerfall.online/api/firebase/session";

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAQRVknWk24uptdf2aZb-U5M7O-C3H1Thw",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "glimmerfall-shared.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "glimmerfall-shared",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "glimmerfall-shared.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "154285910211",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:154285910211:web:a4f90012b5596e138ada76",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export interface UserProfileDoc {
  displayName: string;
  email: string;
  emailVerified: boolean;
  avatar: string;
  globalLevel: number;
  totalXP: number;
  currencies: { glimmer: number; shards: number };
  lastSeenWorld?: string;
}

export interface QuestDoc {
  questId: string;
  worldId: string;
  status: "available" | "in_progress" | "completed";
  progress: number;
  target: number;
  rewardClaimed?: boolean;
}

export interface WorldStatsDoc {
  worldId: string;
  wins?: number;
  gamesPlayed?: number;
  level?: number;
  highestCampaignAct?: number;
  highestEndlessWave?: number;
  bestRating?: number;
  favoriteCovenant?: Faction;
  unlockedCommanders?: string[];
  savedRunSnapshot?: RunSnapshot | null;
  [key: string]: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  country: string;
  covenant: Faction;
  rating: number;
  bestWave: number;
  highestAct: number;
  updatedAt?: unknown;
}

export interface CrossWorldUnlocks {
  mangaCh1Read: boolean; // Solari Sun-Cathedral Board Skin + Fractured Survivor Banner
  tcgArenaWin: boolean; // Emberwing Courier Tactician Commander (+6G interest cap + Holo Shop Frames)
  cryptsFloor3Clear: boolean; // Graveglass Crypt-Lord Commander (+15 HP + 1 Free Relic Reforge/Act)
  linkedWorldIds: string[];
  resonanceBonusPct: number; // +5% per linked world, up to +25%
}

function setSharedSessionHint(uid: string | null): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  try {
    const host = window.location.hostname || "";
    const domainAttr = host.endsWith("glimmerfall.online") ? "; domain=.glimmerfall.online" : "";
    const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
    if (uid) {
      document.cookie = `gf_fb_uid=${encodeURIComponent(uid)}${domainAttr}; path=/; max-age=2592000; SameSite=Lax${secureAttr}`;
    } else {
      document.cookie = `gf_fb_uid=${domainAttr}; path=/; max-age=0; SameSite=Lax${secureAttr}`;
      document.cookie = `gf_fb_session=${domainAttr}; path=/; max-age=0; SameSite=Lax${secureAttr}`;
    }
  } catch {
    // Ignore
  }
}

async function syncBackendSessionCookie(user: User | null): Promise<void> {
  try {
    if (user) {
      const idToken = await user.getIdToken();
      await fetch(PASS_SESSION_ENDPOINT, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
    } else {
      await fetch(PASS_SESSION_ENDPOINT, {
        method: "DELETE",
        credentials: "include",
      });
    }
  } catch {
    // Non-blocking cross-origin safe
  }
}

async function ensureUserProfile(user: User): Promise<void> {
  const userRef = doc(db, "users", user.uid);
  const snap = await getDoc(userRef);
  const baseFields = {
    displayName: user.displayName || user.email?.split("@")[0] || "Nexus Tactician",
    email: user.email || "",
    emailVerified: Boolean(user.emailVerified),
    avatar: user.photoURL || "",
    lastSeenWorld: WORLD_ID,
    updatedAt: serverTimestamp(),
  };
  if (!snap.exists()) {
    await setDoc(
      userRef,
      {
        ...baseFields,
        globalLevel: 1,
        totalXP: 0,
        currencies: { glimmer: 0, shards: 0 },
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
  } else {
    await setDoc(userRef, baseFields, { merge: true });
  }
}

interface FirebaseContextValue {
  user: User | null;
  loading: boolean;
  profile: UserProfileDoc | null;
  quests: Record<string, QuestDoc>;
  worldStats: Record<string, WorldStatsDoc>;
  achievements: Record<string, { title: string; worldId: string; points?: number }>;
  leaderboard: LeaderboardEntry[];
  unlocks: CrossWorldUnlocks;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, displayName: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  saveTacticsProgress: (payload: {
    winsDelta?: number;
    gamesPlayedDelta?: number;
    highestCampaignAct?: number;
    highestEndlessWave?: number;
    bestRating?: number;
    favoriteCovenant?: Faction;
    savedRunSnapshot?: RunSnapshot | null;
    country?: string;
  }) => Promise<void>;
  claimRiftConquerorQuest: () => Promise<boolean>;
  grantConvergenceCrest: () => Promise<boolean>;
  unlockTacticsAchievement: (
    id:
      | "tactics_first_victory"
      | "tactics_three_star_ascension"
      | "tactics_hyper_boss_slayer"
      | "tactics_convergence_wave_15"
  ) => Promise<boolean>;
}

const ACHIEVEMENT_META = {
  tactics_first_victory: { title: "First Breach Sealed", points: 25, tier: "silver" },
  tactics_three_star_ascension: { title: "Prismatic Ascension", points: 35, tier: "gold" },
  tactics_hyper_boss_slayer: { title: "Shatterer of Legends", points: 45, tier: "gold" },
  tactics_convergence_wave_15: { title: "Grand Tactician of Caldera", points: 50, tier: "mythic" },
} as const;

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [quests, setQuests] = useState<Record<string, QuestDoc>>({});
  const [worldStats, setWorldStats] = useState<Record<string, WorldStatsDoc>>({});
  const [achievements, setAchievements] = useState<
    Record<string, { title: string; worldId: string; points?: number }>
  >({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  // Handle ?gf_sso=<customToken> on mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const ssoToken = params.get("gf_sso");
    if (ssoToken) {
      signInWithCustomToken(auth, ssoToken)
        .catch(() => {
          // Ignore invalid/expired token
        })
        .finally(() => {
          params.delete("gf_sso");
          const cleanSearch = params.toString();
          const newUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", newUrl);
        });
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setLoading(false);
      setSharedSessionHint(nextUser ? nextUser.uid : null);
      syncBackendSessionCookie(nextUser);

      if (nextUser) {
        try {
          await ensureUserProfile(nextUser);
        } catch {
          // Non-fatal if offline
        }
      } else {
        setProfile(null);
        setQuests({});
        setWorldStats({});
        setAchievements({});
      }
    });
    return () => unsub();
  }, []);

  // Public Top 50 International Leaderboard listener (works even when signed out!)
  useEffect(() => {
    const lbQuery = query(
      collection(db, "worlds", WORLD_ID, "leaderboards"),
      orderBy("rating", "desc"),
      limit(50)
    );
    const unsub = onSnapshot(
      lbQuery,
      (snap) => {
        const rows: LeaderboardEntry[] = [];
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          rows.push({
            uid: String(d.uid || docSnap.id),
            displayName: String(d.displayName || "Nexus Tactician"),
            country: String(d.country || "US"),
            covenant: (d.covenant as Faction) || "Solari",
            rating: Number(d.rating || 0),
            bestWave: Number(d.bestWave || 1),
            highestAct: Number(d.highestAct || 1),
            updatedAt: d.updatedAt,
          });
        });
        setLeaderboard(rows);
      },
      () => {
        // Keep graceful empty list on network failure
      }
    );
    return () => unsub();
  }, []);

  // Real-time user profile, quests, stats, and achievements listeners
  useEffect(() => {
    if (!user) return;
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, "users", user.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setProfile({
              displayName: String(d.displayName || user.displayName || "Nexus Tactician"),
              email: String(d.email || user.email || ""),
              emailVerified: Boolean(user.emailVerified || d.emailVerified),
              avatar: String(d.avatar || user.photoURL || ""),
              globalLevel: Number(d.globalLevel || 1),
              totalXP: Number(d.totalXP || 0),
              currencies: {
                glimmer: Number(d.currencies?.glimmer || 0),
                shards: Number(d.currencies?.shards || 0),
              },
              lastSeenWorld: d.lastSeenWorld ? String(d.lastSeenWorld) : undefined,
            });
          }
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, "users", user.uid, "quests"),
        (snap) => {
          const map: Record<string, QuestDoc> = {};
          snap.forEach((d) => {
            const data = d.data();
            map[d.id] = {
              questId: d.id,
              worldId: String(data.worldId || ""),
              status: (data.status as QuestDoc["status"]) || "available",
              progress: Number(data.progress || 0),
              target: Number(data.target || 1),
              rewardClaimed: Boolean(data.rewardClaimed),
            };
          });
          setQuests(map);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, "users", user.uid, "stats"),
        (snap) => {
          const map: Record<string, WorldStatsDoc> = {};
          snap.forEach((d) => {
            map[d.id] = { worldId: d.id, ...(d.data() as Record<string, unknown>) };
          });
          setWorldStats(map);
        },
        () => {}
      )
    );

    unsubs.push(
      onSnapshot(
        collection(db, "users", user.uid, "achievements"),
        (snap) => {
          const map: Record<string, { title: string; worldId: string; points?: number }> = {};
          snap.forEach((d) => {
            const data = d.data();
            map[d.id] = {
              title: String(data.title || d.id),
              worldId: String(data.worldId || ""),
              points: Number(data.points || 25),
            };
          });
          setAchievements(map);
        },
        () => {}
      )
    );

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [user]);

  const unlocks = useMemo<CrossWorldUnlocks>(() => {
    const mangaCh1Read = quests.manga_ch1_read?.status === "completed";
    const tcgArenaWin = quests.tcg_arena_win?.status === "completed";
    const cryptsFloor3Clear = quests.crypts_floor3_clear?.status === "completed";

    const otherWorlds = ["tcg", "mmorpg", "idle", "crypts", "jrpg"];
    const linkedWorldIds = otherWorlds.filter((id) => Boolean(worldStats[id]));
    const resonanceBonusPct = Math.min(25, linkedWorldIds.length * 5);

    return {
      mangaCh1Read,
      tcgArenaWin,
      cryptsFloor3Clear,
      linkedWorldIds,
      resonanceBonusPct,
    };
  }, [quests, worldStats]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/popup-blocked" || code === "auth/cancelled-popup-request") {
        await signInWithRedirect(auth, googleProvider);
      } else {
        setAuthError((err as Error)?.message || "Google sign-in failed.");
      }
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: unknown) {
      setAuthError((err as Error)?.message || "Email sign-in failed.");
    }
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string, displayName: string) => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await ensureUserProfile(cred.user);
        await sendEmailVerification(cred.user);
      } catch (err: unknown) {
        setAuthError((err as Error)?.message || "Registration failed.");
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const saveTacticsProgress = useCallback(
    async (payload: {
      winsDelta?: number;
      gamesPlayedDelta?: number;
      highestCampaignAct?: number;
      highestEndlessWave?: number;
      bestRating?: number;
      favoriteCovenant?: Faction;
      savedRunSnapshot?: RunSnapshot | null;
      country?: string;
    }) => {
      if (!auth.currentUser || !auth.currentUser.emailVerified) return;
      const uid = auth.currentUser.uid;
      const prev = worldStats.tactics;

      const nextWins = Number(prev?.wins || 0) + (payload.winsDelta || 0);
      const nextGames = Number(prev?.gamesPlayed || 0) + (payload.gamesPlayedDelta || 0);
      const nextAct = Math.max(Number(prev?.highestCampaignAct || 1), payload.highestCampaignAct || 1);
      const nextWave = Math.max(Number(prev?.highestEndlessWave || 1), payload.highestEndlessWave || 1);
      const nextRating = Math.max(Number(prev?.bestRating || 0), payload.bestRating || 0);
      const covenant = payload.favoriteCovenant || (prev?.favoriteCovenant as Faction) || "Solari";

      const statsRef = doc(db, "users", uid, "stats", WORLD_ID);
      await setDoc(
        statsRef,
        {
          worldId: WORLD_ID,
          wins: nextWins,
          gamesPlayed: nextGames,
          highestCampaignAct: nextAct,
          highestEndlessWave: nextWave,
          bestRating: nextRating,
          favoriteCovenant: covenant,
          ...(payload.savedRunSnapshot !== undefined
            ? { savedRunSnapshot: payload.savedRunSnapshot }
            : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      if (nextRating > 0) {
        const lbRef = doc(db, "worlds", WORLD_ID, "leaderboards", uid);
        await setDoc(
          lbRef,
          {
            uid,
            displayName: profile?.displayName || auth.currentUser.displayName || "Nexus Tactician",
            country: payload.country || "US",
            covenant,
            rating: nextRating,
            bestWave: nextWave,
            highestAct: nextAct,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    },
    [profile?.displayName, worldStats.tactics]
  );

  const claimRiftConquerorQuest = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return false;
    if (quests.tactics_rift_conqueror?.status === "completed") return false;
    const uid = auth.currentUser.uid;
    await setDoc(
      doc(db, "users", uid, "quests", "tactics_rift_conqueror"),
      {
        questId: "tactics_rift_conqueror",
        worldId: WORLD_ID,
        progress: 1,
        target: 1,
        status: "completed",
        rewardClaimed: true,
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await setDoc(
      doc(db, "users", uid),
      {
        "currencies.glimmer": increment(500),
        totalXP: increment(50),
        lastSeenWorld: WORLD_ID,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  }, [quests.tactics_rift_conqueror?.status]);

  const grantConvergenceCrest = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return false;
    const uid = auth.currentUser.uid;
    await setDoc(
      doc(db, "users", uid, "inventory", "tactics_convergence_crest"),
      {
        itemId: "tactics_convergence_crest",
        category: "crest",
        name: "Tactics Convergence Sovereign Crest",
        worldId: WORLD_ID,
        grantedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  }, []);

  const unlockTacticsAchievement = useCallback(
    async (
      id:
        | "tactics_first_victory"
        | "tactics_three_star_ascension"
        | "tactics_hyper_boss_slayer"
        | "tactics_convergence_wave_15"
    ): Promise<boolean> => {
      if (!auth.currentUser || !auth.currentUser.emailVerified) return false;
      if (achievements[id]) return false;
      const meta = ACHIEVEMENT_META[id];
      const uid = auth.currentUser.uid;
      await setDoc(
        doc(db, "users", uid, "achievements", id),
        {
          achievementId: id,
          title: meta.title,
          worldId: WORLD_ID,
          tier: meta.tier,
          points: meta.points,
          unlockedAt: serverTimestamp(),
        },
        { merge: true }
      );
      await setDoc(
        doc(db, "users", uid),
        {
          totalXP: increment(meta.points),
          lastSeenWorld: WORLD_ID,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    },
    [achievements]
  );

  const value = useMemo<FirebaseContextValue>(
    () => ({
      user,
      loading,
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
      saveTacticsProgress,
      claimRiftConquerorQuest,
      grantConvergenceCrest,
      unlockTacticsAchievement,
    }),
    [
      user,
      loading,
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
      saveTacticsProgress,
      claimRiftConquerorQuest,
      grantConvergenceCrest,
      unlockTacticsAchievement,
    ]
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) throw new Error("useFirebase must be used inside FirebaseProvider");
  return ctx;
}
