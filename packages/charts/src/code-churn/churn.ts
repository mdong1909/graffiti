import { valueExtent } from "../scale.ts";

/**
 * A folder of a repository, measured week by week: how many lines changed in it, and how many of
 * its lines were last changed in each period. Folders with children add theirs up; a folder
 * without children gives its own.
 */
export interface ChurnFolder {
  /** Its path, so a file's path finds its folder ("src/relay" holds "src/relay/upload.ts"). */
  readonly id: string;
  readonly name: string;
  readonly children?: ReadonlyArray<ChurnFolder> | undefined;
  /** Lines changed each week, for a folder without children. */
  readonly churn?: ReadonlyArray<number> | undefined;
  /** Lines in it each week by the period they were last changed in, `[week][period]`, for a folder without children. */
  readonly age?: ReadonlyArray<ReadonlyArray<number>> | undefined;
}

/** A folder with its weeks added up from its children's. */
export interface ChurnMeasured {
  readonly folder: ChurnFolder;
  readonly parent: ChurnMeasured | null;
  readonly children: ReadonlyArray<ChurnMeasured>;
  readonly churn: ReadonlyArray<number>;
  readonly age: ReadonlyArray<ReadonlyArray<number>>;
  /** Lines changed over every week. */
  readonly total: number;
}

function addInto(into: Array<number>, values: ReadonlyArray<number>): void {
  values.forEach((value, index) => {
    into[index] = (into[index] ?? 0) + value;
  });
}

/** A `ChurnMeasured` while its children's weeks are added into it. */
interface ChurnDraft {
  readonly folder: ChurnFolder;
  readonly parent: ChurnMeasured | null;
  readonly children: Array<ChurnMeasured>;
  readonly churn: Array<number>;
  readonly age: Array<Array<number>>;
  total: number;
}

/** Adds every folder's weeks up from its children's, and indexes the folders by id. */
export function measureChurn(root: ChurnFolder): Map<string, ChurnMeasured> {
  const byId = new Map<string, ChurnMeasured>();
  const visit = (folder: ChurnFolder, parent: ChurnMeasured | null): ChurnMeasured => {
    const churn: Array<number> = [...(folder.churn ?? [])];
    const age: Array<Array<number>> = (folder.age ?? []).map((week) => [...week]);
    const children: Array<ChurnMeasured> = [];
    const measured: ChurnDraft = {
      folder,
      parent,
      children,
      churn,
      age,
      total: 0,
    };
    for (const child of folder.children ?? []) {
      const kid = visit(child, measured);
      children.push(kid);
      addInto(churn, kid.churn);
      kid.age.forEach((week, index) => {
        age[index] ??= [];
        addInto(age[index], week);
      });
    }
    measured.total = churn.reduce((sum, value) => sum + value, 0);
    byId.set(folder.id, measured);
    return measured;
  };
  visit(root, null);
  return byId;
}

/** The folders from the root down to `folder`, for the breadcrumbs. */
export function churnTrail(folder: ChurnMeasured): Array<ChurnMeasured> {
  const trail: Array<ChurnMeasured> = [];
  for (let at: ChurnMeasured | null = folder; at; at = at.parent) {
    trail.unshift(at);
  }
  return trail;
}

/**
 * The deepest folder holding `id`, a folder's or a file's path: itself, or the folder whose path
 * is the start of it. Null when no folder holds it.
 */
export function churnFolderOf(
  byId: ReadonlyMap<string, ChurnMeasured>,
  id: string,
): ChurnMeasured | null {
  let best: ChurnMeasured | null = null;
  for (const [path, measured] of byId) {
    if (
      (id === path || id.startsWith(`${path}/`)) &&
      (!best || path.length > best.folder.id.length)
    ) {
      best = measured;
    }
  }
  return best;
}

/** A series the churn chart stacks: one child folder, or the smallest ones together as Other. */
export interface ChurnSeries {
  readonly id: string;
  readonly label: string;
  readonly values: ReadonlyArray<number>;
  readonly total: number;
  /** The folder it stands for, or null for Other. */
  readonly folder: ChurnMeasured | null;
}

/** The id of the series holding the smallest folders. */
export const CHURN_OTHER = "other";

/**
 * A folder's children as series, the most changed first, with any past `limit` added up as one
 * Other, so a folder with forty children still reads.
 */
export function churnSeries(folder: ChurnMeasured, limit: number): Array<ChurnSeries> {
  const ranked = [...folder.children].sort((a, b) => b.total - a.total);
  const kept = ranked.length > limit ? ranked.slice(0, limit - 1) : ranked;
  const series: Array<ChurnSeries> = kept.map((child) => ({
    id: child.folder.id,
    label: child.folder.name,
    values: child.churn,
    total: child.total,
    folder: child,
  }));
  const rest = ranked.slice(kept.length);
  if (rest.length > 0) {
    const values: Array<number> = [];
    for (const child of rest) {
      addInto(values, child.churn);
    }
    series.push({
      id: CHURN_OTHER,
      label: `${rest.length} more`,
      values,
      total: rest.reduce((sum, child) => sum + child.total, 0),
      folder: null,
    });
  }
  // A folder without children stands alone.
  return series.length > 0
    ? series
    : [
        {
          id: folder.folder.id,
          label: folder.folder.name,
          values: folder.churn,
          total: folder.total,
          folder,
        },
      ];
}

/** A band at each week: its bottom and its top. */
export type ChurnBand = ReadonlyArray<readonly [bottom: number, top: number]>;

/**
 * Stacks series in order from zero, or as a stream: centered on zero so the stack's silhouette is
 * its total and no one series sits on a flat floor.
 */
export function churnBands(
  series: ReadonlyArray<{ readonly values: ReadonlyArray<number> }>,
  shape: "stacked" | "stream",
): Array<ChurnBand> {
  const weeks = Math.max(0, valueExtent(series, (each) => each.values.length)[1]);
  const floor = Array.from({ length: weeks }, (_, week) =>
    shape === "stream" ? -series.reduce((sum, each) => sum + (each.values[week] ?? 0), 0) / 2 : 0,
  );
  return series.map((each) =>
    floor.map((bottom, week) => {
      const top = bottom + (each.values[week] ?? 0);
      floor[week] = top;
      return [bottom, top] as const;
    }),
  );
}

/** Each week's lines by period as shares of that week's lines, for the age chart's share view. */
export function ageShares(age: ReadonlyArray<ReadonlyArray<number>>): Array<Array<number>> {
  return age.map((week) => {
    const total = week.reduce((sum, value) => sum + value, 0);
    return week.map((value) => (total > 0 ? value / total : 0));
  });
}

/** The age of a week's lines as series by period, oldest first so the oldest code sits at the bottom. */
export function ageSeries(
  age: ReadonlyArray<ReadonlyArray<number>>,
  periods: number,
): Array<{ readonly values: ReadonlyArray<number> }> {
  return Array.from({ length: periods }, (_, period) => ({
    values: age.map((week) => week[period] ?? 0),
  }));
}
