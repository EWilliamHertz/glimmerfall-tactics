import type { Faction } from "../data/cardsCatalog";
import { FACTIONS_META } from "../data/universeData";

export type SfxName =
  | "attack"
  | "play"
  | "spell"
  | "nexus_hit"
  | "victory"
  | "defeat"
  | "draw"
  | "pass";

class TacticsAudioManager {
  private enabled = true;
  private musicVolume = 0.28;
  private sfxVolume = 0.45;
  private ambientAudio: HTMLAudioElement | null = null;
  private currentFaction: Faction | null = null;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.stopAmbient();
    } else if (this.currentFaction) {
      this.playAmbient(this.currentFaction);
    }
  }

  public playAmbient(faction: Faction): void {
    if (typeof window === "undefined" || typeof Audio === "undefined") return;
    this.currentFaction = faction;
    if (!this.enabled) return;

    const src = FACTIONS_META[faction]?.ambientAudio ?? "/audio/ambient_solari.mp3";
    if (this.ambientAudio && this.ambientAudio.src.endsWith(src) && !this.ambientAudio.paused) {
      return;
    }

    this.stopAmbient();
    try {
      const audio = new Audio(src);
      audio.loop = true;
      audio.volume = this.musicVolume;
      this.ambientAudio = audio;
      audio.play().catch(() => {
        // Autoplay policy until user interacts
      });
    } catch {
      // Ignore audio failures in headless environments
    }
  }

  public stopAmbient(): void {
    if (this.ambientAudio) {
      try {
        this.ambientAudio.pause();
        this.ambientAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.ambientAudio = null;
    }
  }

  public playSfx(name: SfxName): void {
    if (!this.enabled || typeof window === "undefined" || typeof Audio === "undefined") return;
    try {
      const a = new Audio(`/audio/${name}.mp3`);
      a.volume = this.sfxVolume;
      a.play().catch(() => {});
    } catch {
      // Ignore
    }
  }
}

export const audioManager = new TacticsAudioManager();
