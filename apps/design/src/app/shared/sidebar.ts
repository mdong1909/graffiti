import { defineArrangement } from "@graffiti/shared/arrange/arrangement.ts";
import type { ArrangedSlots } from "@graffiti/shared/arrange/arrangement.ts";
import { isExternalHref } from "@graffiti/shared/links.ts";
import { z } from "zod";

import { customIconSchema } from "./custom-icon.ts";
import type { CustomIcon } from "./custom-icon.ts";

/**
 * What a user's sidebar holds, shared by the browser and the server that keeps a copy
 * per user: their pinned tools, bookmarks and folders of either, in their own order. Recently opened tools
 * aren't part of it; the server keeps those with every other recent visit.
 */

/** Generous caps, so a stored sidebar stays small. Folders count towards `MAX_PINNED` with everything in them. */
export const MAX_PINNED = 100;
const MAX_FOLDER_ITEMS = 50;
export const MAX_NAME_LENGTH = 120;
export const MAX_URL_LENGTH = 2048;
const MAX_HREF_LENGTH = 200;

export interface PinnedTool {
  kind: "tool";
  href: string;
}

/**
 * What a Graffiti page said it was about when it was bookmarked (`usePageHead`): a person or a
 * team, kept as a reference so the tile shows their photo or mark as it is now. A person's is only
 * made when their record says they have a photo (`useProfileHead`).
 */
export type PageIcon =
  | { kind: "person"; email: string; photoVersion?: string | undefined }
  | { kind: "team"; slug: string; iconVersion?: string | undefined };

/**
 * A page icon as one string, and back, so code that should only react when an icon really
 * changes (not when an equal one is built again) can depend on a plain value.
 */
export function pageIconKey(icon: PageIcon | null | undefined): string | null {
  if (!icon) {
    return null;
  }
  const version = icon.kind === "person" ? icon.photoVersion : icon.iconVersion;
  return [icon.kind, icon.kind === "person" ? icon.email : icon.slug, version ?? ""].join("\n");
}

export function pageIconFromKey(key: string | null): PageIcon | null {
  const [kind, id, version] = key?.split("\n") ?? [];
  if (!id) {
    return null;
  }
  if (kind === "person") {
    const icon: PageIcon = { kind, email: id };
    if (version) {
      icon.photoVersion = version;
    }
    return icon;
  }
  if (kind === "team") {
    const icon: PageIcon = { kind, slug: id };
    if (version) {
      icon.iconVersion = version;
    }
    return icon;
  }
  return null;
}

export function isPageIcon(icon: CustomIcon | PageIcon | undefined): icon is PageIcon {
  return icon?.kind === "person" || icon?.kind === "team";
}

export interface Bookmark {
  kind: "bookmark";
  id: string;
  name: string;
  /** An absolute http(s) URL, or a path inside Graffiti starting with `/`. */
  url: string;
  /** One the user picked, or the page's own; absent for the tool's icon or a letter. */
  icon?: CustomIcon | PageIcon | undefined;
}

/** A tool or bookmark, the things a folder can hold. */
export type FolderItem = PinnedTool | Bookmark;

/** A named group of tools and bookmarks. Folders don't nest. */
export interface Folder {
  kind: "folder";
  id: string;
  name: string;
  icon?: CustomIcon | undefined;
  /** Whether it's open in the expanded sidebar. */
  open: boolean;
  items: Array<FolderItem>;
}

export type PinnedItem = FolderItem | Folder;

export interface StoredPrefs {
  /** Null until the user changes anything; the default pinned tools show until then. */
  pinned: Array<PinnedItem> | null;
  /**
   * The default pinned tools this sidebar has already been given. A default added later is
   * slotted into a customized sidebar once, then left alone if the user removes it.
   */
  seenDefaults?: Array<string> | undefined;
}

export const DEFAULT_PREFS: StoredPrefs = { pinned: null };

/**
 * Tools with their own fixed place at the top of the sidebar, under Home. They're never
 * pinned or recent: a stored pin for one is left alone but not shown.
 */
export const FIXED_TOOL_HREFS: ReadonlySet<string> = new Set(["/search"]);

/**
 * Tools that moved to a new href, so sidebars saved before keep them pinned in place. The Wiki
 * was briefly called Docs, at `/docs`, Code was a GitLab placeholder at `/gitlab`, Tickets
 * was a coming-soon Jira tool at `/jira`, and Changes was briefly Deploys, at `/deploys`.
 */
const MOVED_TOOL_HREFS = new Map([
  ["/docs", "/wiki"],
  ["/gitlab", "/code"],
  ["/jira", "/tickets"],
  ["/deploys", "/changes"],
]);

/** Where the tool that was at `href` is now. */
export function currentToolHref(href: string): string {
  return MOVED_TOOL_HREFS.get(href) ?? href;
}

/**
 * Tools that were removed, dropped from sidebars saved while they existed so they don't hold a
 * pinned slot. Agent Transcripts was at `/agent-transcripts`.
 */
const REMOVED_TOOL_HREFS: ReadonlySet<string> = new Set(["/agent-transcripts"]);

/** What the defaults were before sidebars remembered them, for sidebars saved back then. */
const DEFAULTS_BEFORE_TRACKING: ReadonlyArray<string> = ["/people", "/teams"];

/**
 * Turns what the user typed into a URL a bookmark can hold, or null if it isn't one.
 * Paths starting with `/` stay inside Graffiti; "example.com/x" gains `https://`.
 */
export function normalizeBookmarkUrl(input: string): string | null {
  const value = input.trim();
  if (value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".")
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** A short name for a bookmark the user left unnamed: the host, or the path for internal ones. */
export function defaultBookmarkName(url: string): string {
  if (!isExternalHref(url)) {
    return url;
  }
  return new URL(url).hostname.replace(/^www\./, "");
}

const pageIconSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("person"),
    email: z.email().max(254),
    photoVersion: z.string().max(100).optional(),
  }),
  z.object({
    kind: z.literal("team"),
    slug: z.string().regex(/^[a-z0-9._-]{1,100}$/),
    iconVersion: z.string().max(100).optional(),
  }),
]);

const folderItemSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("tool"), href: z.string().max(MAX_HREF_LENGTH) }),
  z.object({
    kind: z.literal("bookmark"),
    id: z.string().max(64),
    name: z.string().max(MAX_NAME_LENGTH),
    url: z
      .string()
      .max(MAX_URL_LENGTH)
      // Only already-normalized URLs, so nothing like `javascript:` is ever stored.
      .refine((url) => normalizeBookmarkUrl(url) === url),
    icon: z.union([customIconSchema, pageIconSchema]).optional(),
  }),
]);

const folderSchema = z.object({
  kind: z.literal("folder"),
  id: z.string().max(64),
  name: z.string().min(1).max(MAX_NAME_LENGTH),
  icon: customIconSchema.optional(),
  open: z.boolean(),
  items: z.array(folderItemSchema).max(MAX_FOLDER_ITEMS),
});

const pinnedItemSchema = z.union([folderItemSchema, folderSchema]);

/** How many entries a sidebar holds, counting what's inside folders. */
function countItems(pinned: Array<PinnedItem>): number {
  return pinned.reduce(
    (sum, item) => sum + 1 + (item.kind === "folder" ? item.items.length : 0),
    0,
  );
}

/** The exact shape the server accepts when the browser saves a sidebar. */
const seenDefaultsSchema = z.array(z.string().max(200)).max(100);

export const storedPrefsSchema = z.object({
  pinned: z
    .array(pinnedItemSchema)
    .refine((pinned) => countItems(pinned) <= MAX_PINNED)
    .nullable(),
  seenDefaults: seenDefaultsSchema.optional(),
});

const looseStoredPrefsSchema = z.object({
  pinned: z.array(z.unknown()).nullable().optional(),
  seenDefaults: z.unknown().optional(),
});

const looseFolderSchema = folderSchema.extend({ items: z.array(z.unknown()) });

const storedIconSchema = z.union([customIconSchema, pageIconSchema]);

/**
 * Parses a stored entry, and one whose icon no longer reads (a Phosphor icon, say, which Graffiti
 * stopped offering) again without it, so it shows the icon it would with none rather than being
 * dropped.
 */
function parseEntry<Entry>(
  schema: z.ZodType<Entry>,
  item: unknown,
): ReturnType<z.ZodType<Entry>["safeParse"]> {
  const parsed = schema.safeParse(item);
  if (parsed.success || typeof item !== "object" || item === null || !("icon" in item)) {
    return parsed;
  }
  const { icon, ...rest } = item;
  return storedIconSchema.safeParse(icon).success ? parsed : schema.safeParse(rest);
}

function parseFolderItem(item: unknown): Array<FolderItem> {
  const parsed = parseEntry(folderItemSchema, item);
  return parsed.success ? [parsed.data] : [];
}

/** One bad entry inside a folder drops only itself, not the folder. */
function parsePinnedItem(item: unknown): Array<PinnedItem> {
  const folder = parseEntry(looseFolderSchema, item);
  if (folder.success) {
    return [
      {
        ...folder.data,
        items: folder.data.items.flatMap(parseFolderItem).slice(0, MAX_FOLDER_ITEMS),
      },
    ];
  }
  return parseFolderItem(item);
}

const TOOL_KEY = "tool:";

export function pinnedItemKey(item: PinnedItem): string {
  if (item.kind === "tool") {
    return `${TOOL_KEY}${item.href}`;
  }
  return item.kind === "bookmark" ? `bookmark:${item.id}` : `folder:${item.id}`;
}

const isFolderItem = (item: PinnedItem): item is FolderItem => item.kind !== "folder";

/**
 * The default pins (admin setting `sidebar.defaultPins`) as the arrangement's defaults, in their
 * order: what an uncustomized sidebar shows, and what a customized one is given once when a tool
 * is added to them.
 */
export function sidebarDefaults(
  defaultPins: ReadonlyArray<string>,
): ArrangedSlots<PinnedItem, "pinned"> {
  return { pinned: defaultPins.map((href) => ({ kind: "tool", href })) };
}

/**
 * The sidebar's pins as a shared arrangement (`@graffiti/shared/arrange/arrangement.ts`): one list of tools,
 * bookmarks, and folders of either, capped at `MAX_PINNED` with what's in folders. It reads
 * `sidebar_prefs` rows as they're stored, leniently (one bad entry drops only itself, an icon
 * Graffiti no longer offers drops only the icon), rewrites moved tools, drops removed ones, and
 * slots in defaults added since it was saved, each beside its neighbors in the default order.
 */
export const sidebarArrangement = defineArrangement<PinnedItem, "pinned", never, StoredPrefs>({
  slots: ["pinned"],
  entry: pinnedItemSchema,
  key: pinnedItemKey,
  moved: (item) => {
    if (item.kind !== "tool") {
      return item;
    }
    return REMOVED_TOOL_HREFS.has(item.href) ? null : { ...item, href: currentToolHref(item.href) };
  },
  folders: {
    items: (entry) => (entry.kind === "folder" ? entry.items : null),
    withItems: (folder, items) =>
      folder.kind === "folder" ? { ...folder, items: items.filter(isFolderItem) } : folder,
    maxItems: MAX_FOLDER_ITEMS,
  },
  limit: MAX_PINNED,
  stored: {
    read: (stored) => {
      const parsed = looseStoredPrefsSchema.safeParse(stored);
      if (!parsed.success) {
        return null;
      }
      // An unreadable list counts as none, so the sidebar is treated as saved before tracking.
      const seenDefaults = seenDefaultsSchema.safeParse(parsed.data.seenDefaults);
      return {
        slots: parsed.data.pinned ? { pinned: parsed.data.pinned.flatMap(parsePinnedItem) } : null,
        // Stored as the tools' hrefs; the arrangement knows defaults by their keys.
        seenDefaults: (seenDefaults.success ? seenDefaults.data : DEFAULTS_BEFORE_TRACKING).map(
          (href) => pinnedItemKey({ kind: "tool", href: currentToolHref(href) }),
        ),
      };
    },
    write: (saved) =>
      saved.slots
        ? {
            pinned: [...saved.slots.pinned],
            seenDefaults: saved.seenDefaults.flatMap((key) =>
              key.startsWith(TOOL_KEY) ? [key.slice(TOOL_KEY.length)] : [],
            ),
          }
        : { pinned: null },
  },
});

/** Every tool and bookmark, those in folders included. */
export function flattenItems(pinned: ReadonlyArray<PinnedItem>): Array<FolderItem> {
  return sidebarArrangement.entries({ pinned }).filter(isFolderItem);
}

/**
 * Reads a stored sidebar leniently (`sidebarArrangement`): anything unreadable is the defaults
 * rather than breaking the shell, and defaults added since it was saved are slotted in.
 */
export function parseStoredPrefs(value: unknown, defaultPins: ReadonlyArray<string>): StoredPrefs {
  return sidebarArrangement.write(sidebarArrangement.read(value, sidebarDefaults(defaultPins)));
}

/**
 * The signed-in user's sidebar as it stood when the page was requested, sent with the first
 * page load (`shared.sidebar`) so the server renders it and the browser starts from it.
 */
export interface InitialSidebar {
  /** Their saved sidebar, or null while it's the defaults. */
  prefs: StoredPrefs | null;
  /** Tools they opened most recently, as hrefs, newest first. */
  recentTools: Array<string>;
  /** The default pins in force (`sidebar.defaultPins`). */
  defaultPins: ReadonlyArray<string>;
}
