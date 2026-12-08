export type ControlMode = "equipment" | "touch";

const COOKIE_NAME = "gf_controls";
const STORAGE_KEY = "glimmerfall_control_mode";
const TOUCH_FLAG_KEY = "glimmerfall_touch_controls";

export function normalizeControlMode(raw: string | null | undefined): ControlMode | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === "equipment" || v === "desktop" || v === "mouse" || v === "keyboard") return "equipment";
  if (v === "touch" || v === "touchscreen" || v === "mobile") return "touch";
  return null;
}

export function readCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function detectHardwareControlMode(): ControlMode {
  if (typeof window === "undefined") return "equipment";
  const coarse =
    typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const touchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints || 0 : 0;
  return coarse || touchPoints > 0 ? "touch" : "equipment";
}

/**
 * Priority order on load:
 * 1) ?controls=equipment|touch query param
 * 2) gf_controls cookie
 * 3) localStorage.glimmerfall_control_mode
 * 4) hardware pointer: coarse / maxTouchPoints detection
 */
export function resolveInitialControlMode(): ControlMode {
  if (typeof window !== "undefined") {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeControlMode(params.get("controls"));
    if (fromQuery) return fromQuery;
  }

  const fromCookie = normalizeControlMode(readCookieValue(COOKIE_NAME));
  if (fromCookie) return fromCookie;

  try {
    if (typeof localStorage !== "undefined") {
      const fromStorage = normalizeControlMode(localStorage.getItem(STORAGE_KEY));
      if (fromStorage) return fromStorage;
    }
  } catch {
    // Ignore storage access errors
  }

  return detectHardwareControlMode();
}

export function persistControlMode(mode: ControlMode): ControlMode {
  const clean: ControlMode = mode === "touch" ? "touch" : "equipment";
  if (typeof document !== "undefined" && typeof window !== "undefined") {
    try {
      const host = window.location.hostname || "";
      const domainAttr = host.endsWith("glimmerfall.online") ? "; domain=.glimmerfall.online" : "";
      const secureAttr = window.location.protocol === "https:" ? "; Secure" : "";
      document.cookie = `${COOKIE_NAME}=${clean}${domainAttr}; path=/; max-age=31536000; SameSite=Lax${secureAttr}`;
    } catch {
      // Ignore cookie errors in restricted contexts
    }
  }

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(STORAGE_KEY, clean);
      localStorage.setItem(TOUCH_FLAG_KEY, clean === "touch" ? "1" : "0");
    }
  } catch {
    // Ignore storage errors
  }

  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(
      new CustomEvent("gf-control-mode-change", { detail: { controlMode: clean } })
    );
  }

  return clean;
}

export function withControlsParam(url: string, mode: ControlMode): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("controls", mode);
    return parsed.toString();
  } catch {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}controls=${encodeURIComponent(mode)}`;
  }
}

export function sendUniverseTelemetry(
  eventType: string,
  controlMode: ControlMode,
  metadata: Record<string, unknown> = {}
): void {
  if (typeof fetch === "undefined") return;
  fetch("https://www.glimmerfalltcg.com/api/telemetry/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify({
      source: "tactics",
      eventType,
      controlMode,
      metadata,
    }),
  }).catch(() => {
    // Non-blocking fire-and-forget telemetry
  });
}
