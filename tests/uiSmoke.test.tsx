import React from "react";
import { describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import App from "../src/App";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof HTMLMediaElement !== "undefined") {
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  HTMLMediaElement.prototype.pause = vi.fn();
}

// Ensure matchMedia exists in jsdom
if (typeof window !== "undefined" && !window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("8. Live UI Smoke Test (8-World Portal -> Control Mode -> Tactical Rift -> Wave 1 Combat)", () => {
  it("renders Screen 1 8-World Twin-Chevron, advances through Screen 2, enters Arena, starts Wave 1, and opens Top 50", async () => {
    const errors: unknown[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<App />);
      });

      // Screen 1: All 8 worlds present
      for (const id of ["tcg", "mmorpg", "manga", "idle", "crypts", "jrpg", "wiki", "tactics"]) {
        expect(container.querySelector(`[data-testid="portal-site-${id}"]`)).not.toBeNull();
      }

      // Click Tactics card -> Screen 2
      const tacticsCard = container.querySelector(`[data-testid="portal-site-tactics"]`) as HTMLButtonElement;
      await act(async () => {
        tacticsCard.click();
      });

      // Toggle Touch then Equipment
      const touchBtn = container.querySelector(`[data-testid="mode-touch-btn"]`) as HTMLButtonElement;
      const equipBtn = container.querySelector(`[data-testid="mode-equipment-btn"]`) as HTMLButtonElement;
      expect(touchBtn).not.toBeNull();
      expect(equipBtn).not.toBeNull();

      await act(async () => {
        touchBtn.click();
      });
      expect(document.cookie).toContain("gf_controls=touch");

      await act(async () => {
        equipBtn.click();
      });
      expect(document.cookie).toContain("gf_controls=equipment");

      // Enter Tactical Rift
      const enterBtn = container.querySelector(`[data-testid="enter-tactical-rift-btn"]`) as HTMLButtonElement;
      await act(async () => {
        enterBtn.click();
      });

      // Verify Nexus 8 Worlds Switcher & 6x4 Grid (24 tiles)
      expect(container.querySelector(`[data-testid="nexus-switcher-btn"]`)).not.toBeNull();
      expect(container.querySelectorAll(`[role="gridcell"]`).length).toBe(24);

      // Start Wave 1 Combat
      const fightBtn = container.querySelector(`[data-testid="fight-wave-btn"]`) as HTMLButtonElement;
      expect(fightBtn).not.toBeNull();
      await act(async () => {
        fightBtn.click();
      });
      expect(container.textContent).toContain("COMBAT LIVE");

      // Open Top 50 International Leaderboard
      const lbBtn = container.querySelector(`[data-testid="leaderboard-btn"]`) as HTMLButtonElement;
      await act(async () => {
        lbBtn.click();
      });
      expect(container.textContent).toContain("Live Top 50 International Tactics Ratings");

      // Verify zero console errors
      expect(errors.length).toBe(0);
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
      console.error = origError;
    }
  });
});
