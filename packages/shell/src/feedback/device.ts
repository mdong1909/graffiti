import type { FeedbackDevice } from "@graffiti/shared/feedback/feedback.ts";
import { deviceTimeZone } from "@graffiti/shared/time/time.ts";

/**
 * The device facts sent with feedback, read from what the browser says about itself. Reading
 * (`readDeviceInput`, in the browser) is kept apart from describing (`describeDevice`), which is
 * plain and tested. Only what a support person needs, and nothing that fingerprints: no canvas,
 * font, or audio probing, no IP address, and no list of extensions.
 */

/** What the browser says, as it says it. */
export interface DeviceInput {
  userAgent: string;
  /** User-Agent Client Hints, in Chromium browsers. */
  hints: {
    brands: ReadonlyArray<{ brand: string; version: string }>;
    mobile: boolean;
    platform: string;
    platformVersion?: string | undefined;
  } | null;
  screen: { width: number; height: number };
  window: { width: number; height: number };
  pixelRatio: number;
  /** `(pointer: fine)` and `(any-pointer: coarse)`, and how many touch points it reports. */
  finePointer: boolean;
  coarsePointer: boolean;
  touchPoints: number;
  dark: boolean;
  reducedMotion: boolean;
  language: string;
  timeZone: string;
  online: boolean;
  /** The Network Information API's estimate, in browsers that have it. */
  connection: string | null;
  /** GB, rounded and capped at 8 by the browser, where it says. */
  memory: number | null;
  cores: number | null;
  installed: boolean;
  newTab: boolean;
}

const BRAND_NAMES: ReadonlyArray<[string, string]> = [
  ["Microsoft Edge", "Edge"],
  ["Opera", "Opera"],
  ["Brave", "Brave"],
  ["Google Chrome", "Chrome"],
  ["Chromium", "Chromium"],
];

function browserOf(input: DeviceInput): { name: string; version: string } | null {
  for (const [brand, name] of BRAND_NAMES) {
    const found = input.hints?.brands.find((entry) => entry.brand === brand);
    if (found) {
      return { name, version: found.version };
    }
  }
  const ua = input.userAgent;
  const patterns: ReadonlyArray<[RegExp, string]> = [
    [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Edge"],
    [/Firefox\/([\d.]+)/, "Firefox"],
    [/FxiOS\/([\d.]+)/, "Firefox"],
    [/CriOS\/([\d.]+)/, "Chrome"],
    [/Chrome\/([\d.]+)/, "Chrome"],
    [/Version\/([\d.]+).*Safari/, "Safari"],
  ];
  for (const [pattern, name] of patterns) {
    const match = pattern.exec(ua);
    if (match?.[1]) {
      return { name, version: match[1] };
    }
  }
  return null;
}

function systemOf(input: DeviceInput): { name: string; version: string | null } | null {
  const hints = input.hints;
  if (hints && hints.platform !== "") {
    const version = hints.platformVersion ?? "";
    const [major = "", minor = ""] = version.split(".");
    switch (hints.platform) {
      case "macOS":
        return {
          name: "macOS",
          version: major ? (minor && minor !== "0" ? `${major}.${minor}` : major) : null,
        };
      case "Windows":
        // Windows 11 reports platform version 13 and up; 10 reports 1 to 10.
        return { name: "Windows", version: major ? (Number(major) >= 13 ? "11" : "10") : null };
      case "Chrome OS":
        return { name: "ChromeOS", version: null };
      default:
        return { name: hints.platform, version: major || null };
    }
  }
  const ua = input.userAgent;
  const ios = /(?:iPhone|iPad|iPod).*? OS (\d+)[._](\d+)/.exec(ua);
  if (ios) {
    return { name: ua.includes("iPad") ? "iPadOS" : "iOS", version: `${ios[1]}.${ios[2]}` };
  }
  const android = /Android (\d+(?:\.\d+)?)/.exec(ua);
  if (android) {
    return { name: "Android", version: android[1] ?? null };
  }
  // Safari and Firefox freeze the macOS version at 10.15, so it says nothing.
  if (ua.includes("Mac OS X")) {
    return { name: "macOS", version: null };
  }
  if (ua.includes("Windows")) {
    return { name: "Windows", version: null };
  }
  if (ua.includes("CrOS")) {
    return { name: "ChromeOS", version: null };
  }
  if (ua.includes("Linux")) {
    return { name: "Linux", version: null };
  }
  return null;
}

function formOf(input: DeviceInput): FeedbackDevice["form"] {
  if (input.hints?.mobile || /iPhone|Android.*Mobile/.test(input.userAgent)) {
    return "phone";
  }
  // iPads ask for desktop sites with a Mac's user agent, but have touch.
  const touchOnly = input.coarsePointer && !input.finePointer;
  const ipad = input.userAgent.includes("Macintosh") && input.touchPoints > 1;
  if (ipad || /iPad|Android/.test(input.userAgent) || touchOnly) {
    return "tablet";
  }
  return "desktop";
}

const times = "×";

/** "2×", "1.5×". */
function ratio(value: number): string {
  return `${Math.round(value * 100) / 100}${times}`;
}

/** The facts, each a short line, and the one-line summary the composer shows. */
export function describeDevice(input: DeviceInput): FeedbackDevice {
  const browser = browserOf(input);
  const system = systemOf(input);
  const form = formOf(input);
  const touch = input.touchPoints > 0 || input.coarsePointer;
  const facts: FeedbackDevice["facts"] = {
    browser: browser ? `${browser.name} ${browser.version}` : undefined,
    system: system
      ? `${system.name}${system.version ? ` ${system.version}` : ""}, ${form}`
      : `Unknown, ${form}`,
    screen: `${input.screen.width} ${times} ${input.screen.height} at ${ratio(input.pixelRatio)}`,
    window: `${input.window.width} ${times} ${input.window.height}`,
    input: input.finePointer
      ? `Mouse or trackpad, ${touch ? "and touch" : "no touch"}`
      : touch
        ? "Touch"
        : "No pointer",
    appearance: `${input.dark ? "Dark" : "Light"}, reduced motion ${input.reducedMotion ? "on" : "off"}`,
    language: [input.language, input.timeZone].filter(Boolean).join(", "),
    network: input.online ? `Online${input.connection ? `, ${input.connection}` : ""}` : "Offline",
    hardware:
      input.memory !== null || input.cores !== null
        ? [
            input.memory !== null
              ? input.memory >= 8
                ? "8 GB or more"
                : `${input.memory} GB`
              : null,
            input.cores !== null ? `${input.cores} cores` : null,
          ]
            .filter(Boolean)
            .join(", ")
        : undefined,
    openedAs: input.newTab
      ? "The new tab page"
      : input.installed
        ? "The installed app"
        : "A browser tab, not installed",
  };
  const on = [
    browser ? `${browser.name} ${browser.version.split(".")[0]}` : null,
    system ? `${system.name}${system.version ? ` ${system.version.split(".")[0]}` : ""}` : null,
  ]
    .filter(Boolean)
    .join(" on ");
  const summary = [
    on,
    `${input.window.width}${times}${input.window.height} @${ratio(input.pixelRatio).replace(times, "x")}`,
    input.dark ? "dark" : "light",
  ]
    .filter(Boolean)
    .join(", ");
  return { summary, form, facts };
}

interface ClientHintsNavigator {
  userAgentData?: {
    brands: ReadonlyArray<{ brand: string; version: string }>;
    mobile: boolean;
    platform: string;
    getHighEntropyValues(hints: ReadonlyArray<string>): Promise<{
      fullVersionList?: ReadonlyArray<{ brand: string; version: string }>;
      platformVersion?: string;
    }>;
  };
  connection?: { effectiveType?: string };
  deviceMemory?: number;
}

function media(query: string): boolean {
  return window.matchMedia(query).matches;
}

/** What this browser says about itself, for `describeDevice`. Browser only. */
export async function readDeviceInput({ newTab }: { newTab: boolean }): Promise<DeviceInput> {
  const nav = navigator as Navigator & ClientHintsNavigator;
  const data = nav.userAgentData;
  const high = data
    ? await data
        .getHighEntropyValues(["fullVersionList", "platformVersion"])
        .catch(() => ({ fullVersionList: undefined, platformVersion: undefined }))
    : null;
  return {
    userAgent: nav.userAgent,
    hints: data
      ? {
          brands: high?.fullVersionList ?? data.brands,
          mobile: data.mobile,
          platform: data.platform,
          platformVersion: high?.platformVersion,
        }
      : null,
    screen: { width: window.screen.width, height: window.screen.height },
    window: { width: window.innerWidth, height: window.innerHeight },
    pixelRatio: window.devicePixelRatio,
    finePointer: media("(any-pointer: fine)"),
    coarsePointer: media("(any-pointer: coarse)"),
    touchPoints: nav.maxTouchPoints,
    dark: document.documentElement.getAttribute("data-mantine-color-scheme") === "dark",
    reducedMotion: media("(prefers-reduced-motion: reduce)"),
    language: nav.language,
    timeZone: deviceTimeZone(),
    online: nav.onLine,
    connection: nav.connection?.effectiveType ?? null,
    memory: nav.deviceMemory ?? null,
    cores: nav.hardwareConcurrency || null,
    installed:
      media("(display-mode: standalone)") || media("(display-mode: window-controls-overlay)"),
    newTab,
  };
}
