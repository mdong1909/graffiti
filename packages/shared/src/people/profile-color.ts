import { z } from "zod";

import type { IdentityAccent } from "../theme/color.ts";

/**
 * The color someone picks on their profile. It tints their profile's header, colors their
 * initials when they have no photo, and is theirs wherever Graffiti draws them in color. Stored as
 * one `#rrggbb` value; the theme derives shades that read on light and dark from it, so any color
 * is allowed. Someone who hasn't picked one gets a default from their username. Plain data and
 * pure functions, for browser and worker.
 */

/** The swatches Edit profile offers, and the pool a default comes from. */
export const PROFILE_COLOR_SWATCHES = [
  "#a800c2",
  "#6c3bff",
  "#1c7ed6",
  "#0c8599",
  "#099268",
  "#2f9e44",
  "#66a80f",
  "#f08c00",
  "#e8590c",
  "#e03131",
  "#d6336c",
  "#495057",
] as const;

/** A stored profile color: `#rrggbb`, kept lowercase. */
export const profileColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .transform((value) => value.toLowerCase());

/** FNV-1a: small, stable and spread out enough to pick a swatch. */
function hash(text: string) {
  let value = 0x81_1c_9d_c5;
  for (const char of text) {
    value ^= char.codePointAt(0) ?? 0;
    value = Math.imul(value, 0x01_00_01_93) >>> 0;
  }
  return value;
}

/** The color someone has until they pick one: a swatch chosen by their username, the same every time. */
export function defaultProfileColor(username: string): string {
  const swatch =
    PROFILE_COLOR_SWATCHES[hash(username.toLowerCase()) % PROFILE_COLOR_SWATCHES.length];
  if (swatch === undefined) {
    throw new Error("PROFILE_COLOR_SWATCHES is empty");
  }
  return swatch;
}

/**
 * The accents a name can get, about 40° of hue apart. The accents between them are left out: as an
 * avatar's pale tint, lime, green and teal side by side look like one color.
 */
export const NAME_COLORS = [
  "red",
  "orange",
  "yellow",
  "lime",
  "teal",
  "sky",
  "indigo",
  "purple",
  "magenta",
] as const satisfies ReadonlyArray<IdentityAccent>;

/**
 * The color of an avatar known only by its name (or email): the same for the same name everywhere,
 * whatever its case or the spaces around it.
 */
export function nameColor(name: string): IdentityAccent {
  const key = name.normalize("NFC").trim().toLowerCase();
  return NAME_COLORS[hash(key) % NAME_COLORS.length] ?? NAME_COLORS[0];
}

/** The stored color when there is a valid one, otherwise the default for `username`. */
export function profileColor(stored: unknown, username: string): string {
  const parsed = profileColorSchema.safeParse(stored);
  return parsed.success ? parsed.data : defaultProfileColor(username);
}

/**
 * A color for Random in Edit profile: any hue, saturated and mid-light enough to read as a color
 * rather than gray. `random` is `Math.random` outside tests.
 */
export function randomProfileColor(random: () => number = Math.random): string {
  const hue = random() * 360;
  const saturation = 0.6 + random() * 0.25;
  const lightness = 0.42 + random() * 0.16;
  return hslToHex(hue, saturation, lightness);
}

/** A color from its hue (degrees) and saturation and lightness (0 to 1), as `#rrggbb`, as CSS converts HSL. */
export function hslToHex(hue: number, saturation: number, lightness: number): string {
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const a = saturation * Math.min(lightness, 1 - lightness);
    const value = lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}
