import { z } from "zod";

/**
 * Which panels each person's homepage shows, in which column and order. Plain data shared by
 * the browser (edit mode) and the server (`home_layouts`); the panels themselves are in
 * `src/client/home/panels.tsx`.
 */

/** Every panel there is. An id stays forever once saved layouts may hold it. */
export const HOME_PANEL_IDS = [
  "recent",
  "pinned",
  "waiting",
  "services",
  "news",
  "you",
  "reports",
  "team",
  "sprint",
  "watched",
  "newPeople",
  "timeZones",
  "activity",
  "mergeRequests",
  "reviews",
  "incidents",
  "alerts",
  "errors",
  "deploys",
  "teamDeploys",
  "emoji",
  "shipped",
  "history",
  "teamTickets",
  "onCall",
] as const;

export type HomePanelId = (typeof HOME_PANEL_IDS)[number];

/**
 * Where a panel can go: `top` runs the page's whole width under the search box (tile grids),
 * `main` and `side` are the two columns below it.
 */
export const HOME_COLUMNS = ["top", "main", "side"] as const;
export type HomeColumn = (typeof HOME_COLUMNS)[number];

export type HomeColumns = Readonly<Record<HomeColumn, ReadonlyArray<HomePanelId>>>;

export interface HomeLayout {
  columns: HomeColumns;
  /**
   * The default panels this layout has already been given. A panel made a default later is
   * added once, then left out for good if the person removes it.
   */
  seenDefaults: ReadonlyArray<HomePanelId>;
}

/** The homepage for anyone who hasn't changed theirs. Every panel not listed is optional. */
export const DEFAULT_HOME_COLUMNS: HomeColumns = {
  top: ["recent", "pinned"],
  main: ["waiting", "sprint", "incidents", "services", "news"],
  side: ["reports", "team", "newPeople", "you"],
};

const DEFAULT_IDS: Array<HomePanelId> = HOME_COLUMNS.flatMap(
  (column) => DEFAULT_HOME_COLUMNS[column],
);

export const DEFAULT_HOME_LAYOUT: HomeLayout = {
  columns: DEFAULT_HOME_COLUMNS,
  seenDefaults: DEFAULT_IDS,
};

/** Panels that show made-up data until their source lands, so they never start a homepage. */
export const EXAMPLE_PANELS: ReadonlyArray<HomePanelId> = ["mergeRequests", "deploys"];

/** What's wrong with `columns` as a list homepages start from, in a sentence, or null. */
export function startingColumnsProblem(columns: HomeColumns): string | null {
  const ids = panelsIn(columns);
  const repeated = ids.find((id, index) => ids.indexOf(id) !== index);
  if (repeated) {
    return `The ${repeated} panel is listed more than once.`;
  }
  const example = ids.find((id) => EXAMPLE_PANELS.includes(id));
  if (example) {
    return `The ${example} panel shows example data, so it can’t be on a starting homepage.`;
  }
  return null;
}

/** True when `id` is a panel shown by default. */
export function isDefaultPanel(id: HomePanelId): boolean {
  return DEFAULT_IDS.includes(id);
}

const panelIdSchema = z.enum(HOME_PANEL_IDS);

export const homeColumnsSchema = z.object({
  top: z.array(panelIdSchema).max(HOME_PANEL_IDS.length).readonly(),
  main: z.array(panelIdSchema).max(HOME_PANEL_IDS.length).readonly(),
  side: z.array(panelIdSchema).max(HOME_PANEL_IDS.length).readonly(),
});

/** Ids in a column, keeping those of panels there are, repeats included, in order. */
const knownPanels = z
  .array(z.string())
  .max(HOME_PANEL_IDS.length * 2)
  .transform((ids) => ids.filter(isHomePanelId));

/**
 * A list homepages start from, as an admin setting holds it. A setting's stored value is checked
 * on every read, so a panel since retired is dropped rather than refused, which would throw out
 * the whole list. Repeats are kept for `startingColumnsProblem` to refuse, since only an edit
 * makes them.
 */
export const startingColumnsSchema: z.ZodType<HomeColumns, unknown> = z.object({
  top: knownPanels,
  main: knownPanels,
  side: knownPanels,
});

export const homeLayoutSchema = z.object({
  columns: homeColumnsSchema,
  seenDefaults: z.array(panelIdSchema).max(HOME_PANEL_IDS.length).readonly(),
});

export const isHomePanelId = (value: unknown): value is HomePanelId =>
  HOME_PANEL_IDS.some((id) => id === value);

export const isHomeColumn = (value: unknown): value is HomeColumn =>
  HOME_COLUMNS.some((column) => column === value);

/** Columns read from storage, with unknown and repeated panels dropped. */
export function cleanColumns(raw: {
  [Column in HomeColumn]?: ReadonlyArray<unknown> | undefined;
}): HomeColumns {
  const placed = new Set<HomePanelId>();
  const columns: Record<HomeColumn, Array<HomePanelId>> = { top: [], main: [], side: [] };
  for (const column of HOME_COLUMNS) {
    for (const id of raw[column] ?? []) {
      if (isHomePanelId(id) && !placed.has(id)) {
        placed.add(id);
        columns[column].push(id);
      }
    }
  }
  return columns;
}

/** Every panel in `columns`, top row first. */
export function panelsIn(columns: HomeColumns): Array<HomePanelId> {
  return HOME_COLUMNS.flatMap((column) => columns[column]);
}

/**
 * The panels in `columns` marked New: ones the person hasn't had on screen since their homepage's
 * panels were first recorded, which is how a panel added to Default or a preset reaches them.
 * Before that first record (`seen` null) nothing is new.
 */
export function newHomePanels(
  columns: HomeColumns,
  seen: ReadonlyArray<HomePanelId> | null,
): Array<HomePanelId> {
  if (!seen) {
    return [];
  }
  const had = new Set(seen);
  return panelsIn(columns).filter((id) => !had.has(id));
}

/**
 * The row counts every panel with a list offers. A panel whose count today isn't one of them
 * offers it too (`panelRowChoices`), so nobody's homepage changes until they pick another.
 */
export const HOME_PANEL_ROW_CHOICES = [3, 5, 8, 10] as const;

/**
 * The rows a panel showing a grid of tiles (Pinned, Recent) offers: rows of tiles, each as many as
 * the grid has columns at the current width so a row is always full, or all of them.
 */
export const PANEL_TILE_ROW_CHOICES = [1, 2, 3, "all"] as const;

/** How many rows of tiles a panel showing a grid of tiles shows (`PANEL_TILE_ROW_CHOICES`). */
export type PanelTileRows = (typeof PANEL_TILE_ROW_CHOICES)[number];

/** How many rows a panel shows: items in a list, or rows of tiles, or `"all"` of its tiles. */
export type PanelRowCount = number | "all";

/** What a panel's definition says about its rows: `rows` for a list, `tileRows` for tiles. */
export type PanelRowsDefault = { rows?: number; tileRows?: PanelTileRows };

/**
 * The most rows any panel may show, and so the most a saved layout may ask for: the largest
 * choice, or New people's count today.
 */
export const MAX_PANEL_ROWS = 12;

/**
 * How many rows each panel shows, only for panels whose count the person changed. A panel left
 * out shows its own default, so a layout saved before counts could be picked reads as today, and
 * a panel whose default changes changes for everyone who never picked.
 */
export type HomePanelRows = Readonly<Partial<Record<HomePanelId, PanelRowCount>>>;

/** A count a saved layout may hold for a panel: a whole number from 1 to `MAX_PANEL_ROWS`, or all. */
export const panelRowsSchema = z.union([
  z.number().int().min(1).max(MAX_PANEL_ROWS),
  z.literal("all"),
]);

/**
 * Saved row counts made safe to use: anything that isn't a map reads as no counts picked, and an
 * unknown panel or a count out of range is dropped on its own rather than throwing out the rest.
 */
export const homePanelRowsSchema = z.unknown().transform((value): HomePanelRows => {
  const rows: Partial<Record<HomePanelId, PanelRowCount>> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [id, count] of Object.entries(value)) {
      const parsed = panelRowsSchema.safeParse(count);
      if (isHomePanelId(id) && parsed.success) {
        rows[id] = parsed.data;
      }
    }
  }
  return rows;
});

/**
 * The counts a panel offers, in order: rows of tiles for a grid, item counts for a list (with its
 * default among them), or null for a panel that shows one thing.
 */
export function panelRowChoices(panel: PanelRowsDefault): ReadonlyArray<PanelRowCount> | null {
  if (panel.tileRows !== undefined) {
    return PANEL_TILE_ROW_CHOICES;
  }
  if (panel.rows === undefined) {
    return null;
  }
  return [...new Set<number>([...HOME_PANEL_ROW_CHOICES, panel.rows])].sort((a, b) => a - b);
}

/**
 * How many rows a panel shows: the count the person picked when the panel can show it, otherwise
 * its default, or null for a panel without rows. A grid takes only its own choices and a list only
 * item counts, so a count saved for the other kind reads as the default.
 */
export function panelRowsShown(
  panel: PanelRowsDefault,
  picked: PanelRowCount | undefined,
): PanelRowCount | null {
  if (panel.tileRows !== undefined) {
    return PANEL_TILE_ROW_CHOICES.find((choice) => choice === picked) ?? panel.tileRows;
  }
  if (panel.rows === undefined) {
    return null;
  }
  return typeof picked === "number" ? picked : panel.rows;
}

/** A row count as Rows in a panel's menu lists it: "All", "1 row", "5 rows". */
export function panelRowsLabel(count: PanelRowCount): string {
  if (count === "all") {
    return "All";
  }
  return count === 1 ? "1 row" : `${count} rows`;
}

/** `rows` with `id` set to `count`, or back to its default with null. */
export function withPanelRows(
  rows: HomePanelRows,
  id: HomePanelId,
  count: PanelRowCount | null,
): HomePanelRows {
  const { [id]: _previous, ...rest } = rows;
  return count === null ? rest : { ...rest, [id]: count };
}

/** The panels a layout doesn't show, in registry order. */
export function hiddenPanels(layout: HomeLayout): Array<HomePanelId> {
  const shown = new Set(HOME_COLUMNS.flatMap((column) => layout.columns[column]));
  return HOME_PANEL_IDS.filter((id) => !shown.has(id));
}
