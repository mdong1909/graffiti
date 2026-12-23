import { useEffect, useSyncExternalStore } from "react";
import { z } from "zod";

import {
  EMOJI_SHORTCODES_FILE,
  emojiSectionFile,
  emojiSectionSchema,
  emojiShortcodesSchema,
} from "../../shared/emoji-sections.ts";
import { EMOJI_GROUPS } from "../../shared/emoji-sections.ts";
import type { EmojiEntry, EmojiGroup } from "../../shared/emoji-sections.ts";
import { EMOJIBASE_PATH } from "../../shared/emojibase.ts";
import { drawnEmoji } from "./drawnEmoji.ts";

/**
 * Something the picker loads on its own, once a page: an emoji section's file when it scrolls
 * near, the shortcodes and the marks when they're needed. It reads as null while it loads,
 * and every component using it re-renders once it lands.
 */
type LazyResource<Value> = {
  /**
   * Its value, or null while it loads; starts loading when `start` is true. A hook, named so the
   * React compiler reads it as one: a method named `use` reads as React's `use`, which may run
   * conditionally, so the compiler could skip it on a later render.
   */
  useValue: (start?: boolean) => Value | null;
  /** Its value without subscribing, for a component that calls `useLoadedResources`. */
  peek: () => Value | null;
  load: () => Promise<Value>;
};

/** Bumped whenever any resource lands, for components that read several with `peek`. */
let loadedVersion = 0;
const anyListeners = new Set<() => void>();

function subscribeAny(listener: () => void): () => void {
  anyListeners.add(listener);
  return () => anyListeners.delete(listener);
}

/** Re-renders whenever any of the picker's resources lands; read them with `peek`. */
export function useLoadedResources(): number {
  return useSyncExternalStore(
    subscribeAny,
    () => loadedVersion,
    () => 0,
  );
}

function lazyResource<Value>(loader: () => Promise<Value>): LazyResource<Value> {
  let value: Value | null = null;
  let promise: Promise<Value> | null = null;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const load = () => {
    promise ??= loader().then(
      (loaded) => {
        value = loaded;
        loadedVersion++;
        for (const listener of [...listeners, ...anyListeners]) {
          listener();
        }
        return loaded;
      },
      (error: unknown) => {
        // Let a later open try again.
        promise = null;
        throw error;
      },
    );
    return promise;
  };
  return {
    load,
    peek: () => value,
    useValue(start = true) {
      const current = useSyncExternalStore(
        subscribe,
        () => value,
        () => null,
      );
      useEffect(() => {
        if (start) {
          load().catch(ignore);
        }
      }, [start]);
      return current;
    },
  };
}

function ignore(): void {}

async function fetchParsed<Value>(url: string, schema: z.ZodType<Value>): Promise<Value> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Couldn’t load ${url} (${response.status})`);
  }
  return schema.parse(await response.json());
}

// --- Emoji sections ----------------------------------------------------------------------------

/** How many emoji each section holds before the browser's filter, written in by the build. */
const writtenSizes: unknown = import.meta.env.EMOJI_SECTION_SIZES;
const sectionSizes = z
  .record(z.string(), z.number())
  .safeParse(typeof writtenSizes === "string" ? JSON.parse(writtenSizes) : null);
const SECTION_SIZES: Readonly<Record<string, number>> = sectionSizes.success
  ? sectionSizes.data
  : {};

/** A section's size before it loads, so the grid lays it out at about its height. */
export function emojiSectionSize(group: EmojiGroup): number {
  return SECTION_SIZES[String(group)] ?? 0;
}

async function loadSection(group: EmojiGroup): Promise<ReadonlyArray<EmojiEntry>> {
  const entries = await fetchParsed(
    `${EMOJIBASE_PATH}/${emojiSectionFile(group)}`,
    emojiSectionSchema,
  );
  return entries.filter((entry) => isDrawn(entry));
}

/** Each section's file, loaded when it scrolls near or a search needs it. */
export const EMOJI_SECTIONS: ReadonlyMap<
  EmojiGroup,
  LazyResource<ReadonlyArray<EmojiEntry>>
> = new Map(EMOJI_GROUPS.map((group) => [group, lazyResource(() => loadSection(group))]));

// --- What the browser draws ------------------------------------------------------------------

const isDrawn = drawnEmoji(drawnInColor);

let canvas: CanvasRenderingContext2D | null | undefined;

/** Draws an emoji on a canvas and says whether it has any color. An empty box has none. */
function drawnInColor(emoji: string): boolean {
  canvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!canvas) {
    return true;
  }
  canvas.canvas.width = 20;
  canvas.canvas.height = 20;
  canvas.clearRect(0, 0, 20, 20);
  canvas.font = "16px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
  canvas.textBaseline = "top";
  canvas.fillText(emoji, 0, 0);
  const pixels = canvas.getImageData(0, 0, 20, 20).data;
  for (let index = 0; index < pixels.length; index += 4) {
    const [red = 0, green = 0, blue = 0] = [pixels[index], pixels[index + 1], pixels[index + 2]];
    if (Math.abs(red - green) > 20 || Math.abs(green - blue) > 20) {
      return true;
    }
  }
  return false;
}

// --- Shortcodes ------------------------------------------------------------------------------

/** GitHub's and Slack's shortcodes, both ways. */
export type EmojiShortcodes = {
  /** `fire` → 🔥. */
  byName: ReadonlyMap<string, string>;
  /** 🔥 → `["fire"]`, GitHub's name first. */
  byEmoji: ReadonlyMap<string, ReadonlyArray<string>>;
};

async function loadShortcodes(): Promise<EmojiShortcodes> {
  const rows = await fetchParsed(
    `${EMOJIBASE_PATH}/${EMOJI_SHORTCODES_FILE}`,
    emojiShortcodesSchema,
  );
  const byName = new Map<string, string>();
  const byEmoji = new Map<string, ReadonlyArray<string>>();
  for (const [emoji = "", ...names] of rows) {
    byEmoji.set(stripVariation(emoji), names);
    for (const name of names) {
      byName.set(name, emoji);
    }
  }
  return { byName, byEmoji };
}

/** GitHub's and Slack's shortcodes, loaded with the picker, the colon menu, or a `:code:`. */
export const EMOJI_SHORTCODES = lazyResource(loadShortcodes);

/** An emoji's names, whether or not it's written with its variation selector. */
export function shortcodesOf(shortcodes: EmojiShortcodes, emoji: string): ReadonlyArray<string> {
  return shortcodes.byEmoji.get(stripVariation(emoji)) ?? [];
}

function stripVariation(emoji: string): string {
  return emoji.replaceAll("\uFE0F", "");
}

// --- The other marks -------------------------------------------------------------------------

/** The service, product, and VoidZero marks' module, loaded with the picker's icons. */
export const MARK_ICONS = lazyResource(() => import("../icons/markIcons.ts"));
