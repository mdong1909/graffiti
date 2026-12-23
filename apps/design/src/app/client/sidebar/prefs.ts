// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useArrangement } from "@graffiti/client/arrange/useArrangement.ts";
import type { ArrangementState } from "@graffiti/client/arrange/useArrangement.ts";
import { settleFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { useFreshRead } from "@graffiti/client/fate/useFreshRead.ts";
import { defineArrangement } from "@graffiti/shared/arrange/arrangement.ts";
import type { ArrangedSlots, Arrangement } from "@graffiti/shared/arrange/arrangement.ts";
import { isExternalHref } from "@graffiti/shared/links.ts";
import { fbs } from "fbtee";
import { useCallback, useMemo, useState } from "react";
import { useFateClient, useLiveView } from "react-fate";

import { isHiddenTool } from "../../shared/hidden-tools.ts";
import type { HiddenTools } from "../../shared/hidden-tools.ts";
import {
  FIXED_TOOL_HREFS,
  flattenItems,
  parseStoredPrefs,
  pinnedItemKey,
  sidebarArrangement,
  sidebarDefaults,
} from "../../shared/sidebar.ts";
import type {
  Bookmark,
  Folder,
  FolderItem,
  PinnedItem,
  PinnedTool,
  StoredPrefs,
} from "../../shared/sidebar.ts";
import type { Visit } from "../../shared/visits.ts";
import { SETTINGS } from "../../tools/admin/settings.ts";
import { navToolAt } from "../../tools/registry.ts";
import type { NavTool } from "../../tools/registry.ts";
import { useHiddenTools } from "../hiddenTools.ts";
import { trackTelemetryEvent } from "../telemetry.ts";
import { useSharedData } from "../useSharedData.ts";
import { adminSidebarTools } from "./adminTools.ts";
import { groupItems, mapItems, ungroupFolder } from "./folders.ts";
import { useRecentTools } from "./recent.ts";
import { SidebarView } from "./views.ts";

export {
  FIXED_TOOL_HREFS,
  defaultBookmarkName,
  normalizeBookmarkUrl,
  pinnedItemKey,
} from "../../shared/sidebar.ts";
export type {
  Bookmark,
  Folder,
  FolderItem,
  PinnedItem,
  StoredPrefs,
} from "../../shared/sidebar.ts";

/**
 * The user's sidebar: tools they have pinned and bookmarks they have added, in their own order,
 * saved to their account so it follows them between browsers. It's the shared arrangement
 * (`sidebarArrangement`), kept in step with the account by `useArrangement`. The first page load
 * brings it along (`shared.sidebar`), so it's rendered on the server. Recent tools come from the
 * server's visit history (`./recent.ts`).
 */

/** How many recently opened tools the sidebar shows. */
export const RECENT_SHOWN = 3;

export function findNavTool(href: string): NavTool | undefined {
  return navToolAt(href);
}

/** The sidebar's arrangement in this browser, which also knows which tools there are. */
export type SidebarArrangement = Arrangement<PinnedItem, "pinned", never, StoredPrefs>;
type SidebarSlots = ArrangedSlots<PinnedItem, "pinned">;

const SIDEBAR_REQUEST = { viewer: { view: SidebarView } } as const;

/**
 * The account's stored sidebar for `useArrangement`: what the page brought, then the account's
 * own, live, once the browser has read it. The page's copy is kept from the first render, since
 * opening another page drops it, and `setBrought` puts a save there that's answered before the read is.
 * Signed out there's no account copy (`null`), so the defaults are the sidebar. When it can't be
 * read it stays unknown (`undefined`) and `retry` reads it again: the defaults would look like
 * theirs had gone.
 */
function useAccountSidebar(
  initial: StoredPrefs | null | undefined,
  defaultPins: ReadonlyArray<string>,
) {
  const signedIn = Boolean(useSharedData()?.auth?.user);
  const [brought, setBrought] = useState(signedIn ? initial : null);
  const { result, state, retry } = useFreshRead(SIDEBAR_REQUEST, { enabled: signedIn });
  const live = useLiveView(SidebarView, result?.viewer ?? undefined)?.sidebar;
  // The same object until the account's changes, so the arrangement is only read then.
  const account = useMemo(
    () => (live === undefined || live === null ? live : parseStoredPrefs(live, defaultPins)),
    [live, defaultPins],
  );
  const stored = account === undefined ? brought : account;
  return {
    stored,
    setBrought,
    retry: stored === undefined && state === "failed" ? retry : undefined,
  };
}

/** Every pinned tool's href, those in folders included. */
function toolHrefs(slots: SidebarSlots): Set<string> {
  return new Set(
    flattenItems(slots.pinned).flatMap((item) => (item.kind === "tool" ? [item.href] : [])),
  );
}

export interface SidebarPrefs {
  /** The arrangement and its state, for the shared sidebar lists (`SidebarPinned`, `SidebarRecent`). */
  arrangement: SidebarArrangement;
  state: ArrangementState<PinnedItem, "pinned", never>;
  /** Pinned tools, bookmarks and folders in the user's order, without tools that no longer exist. */
  pinned: ReadonlyArray<PinnedItem>;
  /** Recently opened tools that aren't pinned or bookmarked, most recent first, as entries. */
  recentEntries: ReadonlyArray<PinnedTool>;
  /** The first `RECENT_SHOWN` of them that aren't pinned, as tools. */
  recent: Array<NavTool>;
  /** Admin-only tools, shown to admins above the pinned list (`./adminTools.ts`). */
  adminTools: Array<NavTool>;
  isPinned: (href: string) => boolean;
  /**
   * False for tools with a fixed place in the sidebar, tools admins hid, and every tool until the
   * account's pins are known, since an edit then does nothing.
   */
  canPin: (href: string) => boolean;
  /** Pins a tool at the end, unless it's pinned already. */
  pinTool: (href: string) => void;
  unpinTool: (href: string) => void;
  addFolder: (folder: Pick<Folder, "name" | "icon">) => void;
  updateFolder: (id: string, folder: Partial<Pick<Folder, "name" | "icon" | "open">>) => void;
  /** Removes a folder, leaving what was in it where the folder was. */
  ungroupFolder: (id: string) => void;
  /**
   * Makes a folder of the top-level entry with `targetKey` and `item`, in the target's place,
   * and returns its id. It's called "Folder" until the user names it, as a folder always needs a
   * name to be saved.
   */
  groupItems: (item: FolderItem, targetKey: string) => string;
  addBookmark: (bookmark: Omit<Bookmark, "kind" | "id">) => void;
  updateBookmark: (id: string, bookmark: Omit<Bookmark, "kind" | "id">) => void;
  removePinned: (key: string) => void;
  /** Puts the pinned entries back as `slots` showed them, like a folder whose naming was canceled. */
  restorePinned: (slots: SidebarSlots) => void;
  /** Reports a page as visited, as it says it is (`usePageHead`) or by the tool it belongs to. */
  recordVisit: (visit: Visit) => void;
  /** Removes a tool from Recent on the account right away. */
  forgetRecent: (href: string) => void;
  /**
   * Whether the account's sidebar is known yet. It is from the first render when the page
   * brought it or nobody is signed in; otherwise once the browser has fetched it. Until then
   * the sidebar shows no entries rather than flashing the defaults at someone who changed them.
   */
  known: boolean;
  /** Set when the account's sidebar couldn't be read and isn't known, to read it again. */
  retry: (() => Promise<void>) | undefined;
  /** True when the pinned entries differ from the defaults, so Reset has something to undo. */
  customized: boolean;
  /** Back to following the default pinned tools, dropping bookmarks and folders. */
  reset: () => void;
}

/**
 * The default pins in force (`sidebar.defaultPins`), as the page brought them with the sidebar;
 * the code's when it brought none (signed out, or its read failed). An admin's change reaches a
 * page on its next full load.
 */
export function useDefaultPins(): ReadonlyArray<string> {
  return useSharedData()?.sidebar?.defaultPins ?? SETTINGS["sidebar.defaultPins"].default;
}

/**
 * The sidebar's arrangement as the browser draws it, knowing which tools there are. A pin of a
 * tool that's gone, or of one with a fixed place (`fixedHrefs`), isn't shown and leaves with the
 * next edit. A pin of a tool admins hid isn't shown either, but it stays in its place through
 * edits, for when the tool is shown again.
 */
export function browserSidebarArrangement(
  fixedHrefs: ReadonlySet<string>,
  hidden: HiddenTools,
): SidebarArrangement {
  return defineArrangement({
    ...sidebarArrangement.spec,
    known: (item: PinnedItem) =>
      item.kind !== "tool" || (navToolAt(item.href) !== undefined && !fixedHrefs.has(item.href)),
    hidden: (item: PinnedItem) => item.kind === "tool" && isHiddenTool(hidden, item.href),
  });
}

export function useSidebarPrefs(): SidebarPrefs {
  // Only read when the shell mounts; client navigations don't bring it again.
  const shared = useSharedData();
  const initial = shared?.sidebar;
  const isAdmin = shared?.auth.admin === true;
  const adminTools = useMemo(() => adminSidebarTools(isAdmin), [isAdmin]);
  // For an admin, the admin tools have a fixed place too, so a stored pin of one isn't repeated.
  const fixedHrefs = useMemo(
    () => new Set([...FIXED_TOOL_HREFS, ...adminTools.map((tool) => tool.href)]),
    [adminTools],
  );
  const hidden = useHiddenTools();
  // Neither pinned again nor listed in Recent: a tool with a fixed place, or one admins hid.
  const unpinnable = useMemo(() => new Set([...fixedHrefs, ...hidden.hrefs]), [fixedHrefs, hidden]);
  const arrangement = useMemo(
    () => browserSidebarArrangement(fixedHrefs, hidden),
    [fixedHrefs, hidden],
  );
  const fate = useFateClient();
  // The page's, kept: opening another page brings none, and the code's would change the pins.
  const [defaultPins] = useState(useDefaultPins());
  const defaults = useMemo(() => sidebarDefaults(defaultPins), [defaultPins]);
  const { stored, setBrought, retry } = useAccountSidebar(
    initial ? initial.prefs : undefined,
    defaultPins,
  );
  const base = useArrangement(arrangement, {
    id: "sidebar",
    stored,
    defaults,
    save: async (saved) => {
      const prefs = arrangement.write(saved);
      const problem = await settleFateAction(
        fate.actions.viewer.saveSidebar.with(SidebarView),
        {
          input: { prefs },
        },
        fbs(
          "Couldn’t save the sidebar. Try again.",
          "Error when a change to the sidebar fails to save with no reason",
        ),
      );
      if (problem === null) {
        setBrought(prefs);
      }
      return problem;
    },
  });
  const recentVisits = useRecentTools(initial?.recentTools);
  const { shown, arrange: arrangeSaved, known } = base;

  // Pinning and unpinning a tool are counted (`src/shared/telemetry.ts`), wherever it's done;
  // moving one isn't.
  const arrange = useCallback(
    (update: (slots: SidebarSlots) => SidebarSlots) =>
      arrangeSaved((slots) => {
        const next = update(slots);
        const before = toolHrefs(slots);
        const after = toolHrefs(next);
        for (const href of after) {
          if (!before.has(href)) {
            trackTelemetryEvent("tool_pin", { target: href });
          }
        }
        for (const href of before) {
          if (!after.has(href)) {
            trackTelemetryEvent("tool_unpin", { target: href });
          }
        }
        return next;
      }),
    [arrangeSaved],
  );
  const state = useMemo(() => ({ ...base, arrange }), [base, arrange]);

  const updatePinned = useCallback(
    (update: (pinned: ReadonlyArray<PinnedItem>) => ReadonlyArray<PinnedItem>) =>
      arrange((slots) => ({ pinned: update(slots.pinned) })),
    [arrange],
  );

  const removePinned = useCallback(
    (key: string) => arrange((slots) => arrangement.remove(slots, key)),
    [arrange, arrangement],
  );

  const pinTool = useCallback(
    (href: string) => {
      if (fixedHrefs.has(href)) {
        return;
      }
      const tool: PinnedTool = { kind: "tool", href };
      arrange((slots) =>
        arrangement.placeOf(slots, pinnedItemKey(tool))
          ? slots
          : arrangement.insert(slots, tool, {
              slot: "pinned",
              folder: null,
              index: slots.pinned.length,
            }),
      );
    },
    [arrange, arrangement, fixedHrefs],
  );

  const addBookmark = useCallback(
    (bookmark: Omit<Bookmark, "kind" | "id">) =>
      updatePinned((pinned) => [
        ...pinned,
        { kind: "bookmark", id: crypto.randomUUID(), ...bookmark },
      ]),
    [updatePinned],
  );

  const updateBookmark = useCallback(
    (id: string, bookmark: Omit<Bookmark, "kind" | "id">) =>
      updatePinned((pinned) =>
        mapItems(pinned, (entry) =>
          entry.kind === "bookmark" && entry.id === id ? { ...entry, ...bookmark } : entry,
        ),
      ),
    [updatePinned],
  );

  const addFolder = useCallback(
    (folder: Pick<Folder, "name" | "icon">) =>
      updatePinned((pinned) => [
        ...pinned,
        { kind: "folder", id: crypto.randomUUID(), open: true, items: [], ...folder },
      ]),
    [updatePinned],
  );

  const updateFolder = useCallback(
    (id: string, folder: Partial<Pick<Folder, "name" | "icon" | "open">>) =>
      updatePinned((pinned) =>
        pinned.map((entry) =>
          entry.kind === "folder" && entry.id === id ? { ...entry, ...folder } : entry,
        ),
      ),
    [updatePinned],
  );

  const ungroup = useCallback(
    (id: string) => updatePinned((pinned) => ungroupFolder(pinned, id)),
    [updatePinned],
  );

  const group = useCallback(
    (item: FolderItem, targetKey: string) => {
      const id = crypto.randomUUID();
      updatePinned((pinned) =>
        groupItems(pinned, item, targetKey, { kind: "folder", id, name: "Folder", open: true }),
      );
      return id;
    },
    [updatePinned],
  );

  const restorePinned = useCallback((slots: SidebarSlots) => arrange(() => slots), [arrange]);

  const pinned = shown.pinned;
  const pinnedHrefs = useMemo(() => toolHrefs(shown), [shown]);

  // A tool bookmarked by its path is already in the sidebar, so it isn't repeated in Recent.
  const recentEntries = useMemo(() => {
    const bookmarked = new Set(
      flattenItems(pinned).flatMap((item) =>
        item.kind === "bookmark" && !isExternalHref(item.url) ? [item.url] : [],
      ),
    );
    return recentVisits.hrefs.flatMap((href): Array<PinnedTool> =>
      navToolAt(href) !== undefined && !unpinnable.has(href) && !bookmarked.has(href)
        ? [{ kind: "tool", href }]
        : [],
    );
  }, [recentVisits.hrefs, pinned, unpinnable]);

  const recent = useMemo(
    () =>
      recentEntries
        .filter((entry) => !pinnedHrefs.has(entry.href))
        .flatMap((entry) => navToolAt(entry.href) ?? [])
        .slice(0, RECENT_SHOWN),
    [recentEntries, pinnedHrefs],
  );

  const isPinned = useCallback((href: string) => pinnedHrefs.has(href), [pinnedHrefs]);
  const canPin = useCallback((href: string) => known && !unpinnable.has(href), [known, unpinnable]);
  const unpinTool = useCallback(
    (href: string) => removePinned(pinnedItemKey({ kind: "tool", href })),
    [removePinned],
  );

  return {
    arrangement,
    state,
    pinned,
    recentEntries,
    recent,
    adminTools,
    isPinned,
    canPin,
    pinTool,
    unpinTool,
    addBookmark,
    updateBookmark,
    addFolder,
    updateFolder,
    ungroupFolder: ungroup,
    groupItems: group,
    removePinned,
    restorePinned,
    recordVisit: recentVisits.record,
    forgetRecent: recentVisits.forget,
    known,
    retry,
    customized: base.customized,
    reset: base.reset,
  };
}
