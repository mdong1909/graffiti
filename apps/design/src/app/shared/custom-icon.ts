import { z } from "zod";

import { parseIconCode } from "./icon-code.ts";

/**
 * An icon the user picked for something they made (a bookmark, say): an emoji or an icon from
 * the emoji picker, the icon by its code with its color (`brand-jira-orange`,
 * `src/shared/icon-code.ts`), or a small image they uploaded, resized in the browser and kept
 * inline as a data URL. `icon` is how the picker before it saved an icon, a curated Phosphor
 * name in a hex color; those still draw. Plain data, safe for the browser and the server alike.
 */
export type CustomIcon =
  | { kind: "emoji"; emoji: string }
  | { kind: "pickedIcon"; code: string }
  | { kind: "icon"; name: string; color: string | null }
  | { kind: "image"; src: string };

/** A 64px WebP is a few KB; this leaves room for a busy one. */
export const MAX_IMAGE_SRC_LENGTH = 24_000;

export const customIconSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("emoji"), emoji: z.string().min(1).max(16) }),
  z.object({
    kind: z.literal("pickedIcon"),
    code: z
      .string()
      .max(80)
      .refine((code) => parseIconCode(code) !== null),
  }),
  z.object({
    kind: z.literal("icon"),
    name: z.string().regex(/^[A-Za-z]{1,40}$/),
    color: z
      .string()
      .regex(/^#[\da-f]{6}$/i)
      .nullable(),
  }),
  z.object({
    kind: z.literal("image"),
    // Only inline raster images, so a stored icon can never point anywhere.
    src: z
      .string()
      .max(MAX_IMAGE_SRC_LENGTH)
      .regex(/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z\d+/]+=*$/),
  }),
]);
