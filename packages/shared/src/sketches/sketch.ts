import type { IconProps } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import { z } from "zod";

import { isIconName } from "../iconNames.ts";
import type { NamedIconName } from "../iconNames.ts";
import { pageTitle } from "../pageTitle.js";
import { TOOL_COLORS } from "../theme/color.ts";
import type { ToolColor } from "../theme/color.ts";

/**
 * An app's own icons a sketch may name, beside `@graffiti/ui/namedIcons`: its marks, or icons
 * it drew itself, by name. Pass them to `sketchList` (`{ icons }`) and provide them to the sketch
 * pages with `SketchIconsContext` (`@graffiti/client/sketches/sketchIcons.ts`), and add them to this interface so `defineSketch` type-checks
 * their names: `declare module "./sketch.ts" { interface SketchAppIcons { icons: typeof
 * SKETCH_ICONS } }`.
 */
// oxlint-disable-next-line typescript/no-empty-object-type -- filled in by each app's declaration
export interface SketchAppIcons {}

/** A name a sketch's mark can use: one of `namedIcons`, or one of the app's own (`SketchAppIcons`). */
export type SketchIconName =
  | NamedIconName
  | (SketchAppIcons extends { icons: infer AppIcons } ? Extract<keyof AppIcons, string> : never);

/** An app's own sketch icons by name, each drawn like a Phosphor icon. */
export type SketchIconMap = Readonly<Record<string, ComponentType<IconProps>>>;

/**
 * Where a sketch stands: still being drawn, put up for review, approved and not started, being
 * built, deferred, or declined. A built feature's sketch has no status: it's deleted once the build
 * matches it, and the decision is recorded in the app's decisions log.
 */
export type SketchStatus = "draft" | "proposed" | "approved" | "building" | "deferred" | "declined";

/** The order the sketches index groups them in, from what waits on someone to what's set aside. */
export const SKETCH_STATUSES: ReadonlyArray<SketchStatus> = [
  "draft",
  "proposed",
  "approved",
  "building",
  "deferred",
  "declined",
];

/**
 * How long an approved sketch may wait for its build to start before the index marks it Not
 * started: by then it should be building, or deferred with a reason.
 */
export const SKETCH_STALE_DAYS = 7;

/** A day as `YYYY-MM-DD`. */
export type SketchDay = `${number}-${number}-${number}`;

/** Who approved a sketch, when, and their words, quoted exactly. */
export interface SketchApproval {
  /** Their handle, without the `@`. */
  by: string;
  quote: string;
  date: SketchDay;
}

interface SketchBasics {
  title: string;
  /** One line on what it proposes, about 100 characters to fit a row of the index. */
  summary: string;
  /** The day it was put up for review. */
  date: SketchDay;
  /** Its mark's icon, by name from `@graffiti/ui/namedIcons` (`"Rocket"`) or the app's own. */
  icon: SketchIconName;
  /** Its mark's color, from the palette tools use. */
  color: ToolColor;
}

/** What a sketch being built has left, in one line: what its build doesn't show yet. */
export interface SketchBuilding {
  left: string;
}

/** Why a sketch is put off, and what would bring it back, a line each. */
export interface SketchDeferral {
  why: string;
  returnsWhen: string;
}

/**
 * What a sketch file says about itself, as its `sketch` export. An approved sketch quotes its
 * approval, and keeps it while it's built or once it's deferred. One being built says what's left,
 * and one deferred says why and what would bring it back.
 */
export type SketchInfo =
  | (SketchBasics & { status: "draft" | "proposed" | "declined"; approval?: undefined })
  | (SketchBasics & { status: "approved"; approval: SketchApproval })
  | (SketchBasics & { status: "building"; approval: SketchApproval; building: SketchBuilding })
  | (SketchBasics & {
      status: "deferred";
      approval?: SketchApproval | undefined;
      deferred: SketchDeferral;
    });

/** Where a sketch or collection lives: its name, its page, and its file. */
interface SketchPlace {
  /** Its address under `/sketches/`: `void-apps`, or `void-apps/marks` for a sketch in a collection. */
  name: string;
  /** `/sketches/<name>`. */
  href: string;
  /** Its path from the app's root: `src/sketches/<name>.tsx`, or a collection's `index.tsx`. */
  file: string;
}

/** A commit that changed a sketch's file: when, in milliseconds, and its subject. */
export interface SketchCommit {
  at: number;
  subject: string;
}

/**
 * Each sketch file's commits, newest first, by its path from the app's root
 * (`src/sketches/void-apps/marks.tsx`): `virtual:graffiti/sketch-history`, which `@graffiti/tooling/vite`
 * reads from git when the Worker is built.
 */
export type SketchHistory = Readonly<Record<string, ReadonlyArray<SketchCommit>>>;

/** One sketch: its info and where it lives. */
export type SketchEntry = SketchInfo &
  SketchPlace & {
    kind: "sketch";
    /** Its file's latest commits, newest first; none for a file not yet committed. */
    commits: ReadonlyArray<SketchCommit>;
    /** The collection it belongs to, by name, when it's in one. */
    collection?: string | undefined;
  };

/** What a collection's `index.tsx` says about it, as its `sketch` export. */
export interface SketchCollectionInfo {
  title: string;
  /** One line on what its sketches propose together, about 100 characters to fit a row of the index. */
  summary: string;
  icon: SketchIconName;
  color: ToolColor;
  /**
   * Its sketches' file names, without `.tsx`, in the order they're read: the tiles under the
   * overview, the strip, and Previous and Next follow it. It names every sketch in the folder once.
   */
  order: ReadonlyArray<string>;
}

/**
 * Sketches about one idea, as a folder: `src/sketches/<collection>/index.tsx` is its overview and
 * says what it is, and each sketch in it is a file beside it with its own status.
 */
export type SketchCollectionEntry = Omit<SketchCollectionInfo, "order"> &
  SketchPlace & {
    kind: "collection";
    /** Its overview's latest commits, newest first. */
    commits: ReadonlyArray<SketchCommit>;
    /** Its sketches, in its `order`. */
    sketches: Array<SketchEntry>;
    /** Its most open sketch's status: the group the index lists it in. */
    status: SketchStatus;
    /** Its newest sketch's day. */
    date: SketchDay;
  };

/**
 * A sketch or collection whose `sketch` export is missing or breaks a rule. It's still listed and
 * its page still opens, showing what to fix, so one bad file never takes the others down; the
 * app's sketch test fails on it instead.
 */
export interface SketchProblem extends SketchPlace {
  kind: "problem";
  /** What's wrong and how to fix it. */
  problem: string;
  /** When its module threw as it loaded: the reference logged with the error. */
  reference?: string | undefined;
}

/** What `sketchList` gives for each file or folder: a sketch, a collection, or what to fix. */
export type SketchListing = SketchEntry | SketchCollectionEntry | SketchProblem;

/** A sketch file's own declaration of what it is: `export const sketch = defineSketch({ … })`. */
export function defineSketch(info: SketchInfo): SketchInfo {
  return info;
}

/**
 * A collection's `index.tsx` declaring what it is:
 * `export const sketch = defineSketchCollection({ … })`. Its default export is the overview.
 */
export function defineSketchCollection(info: SketchCollectionInfo): SketchCollectionInfo {
  return info;
}

const DAY = "a day as YYYY-MM-DD";
const day = z
  .templateLiteral([z.number(), "-", z.number(), "-", z.number()], { error: DAY })
  .refine((value) => /^\d{4}-\d{2}-\d{2}$/.test(value), DAY);
const summary = z
  .string()
  .min(1)
  .refine((value) => !value.includes("\n"), "a summary of one line");
const approval = z.strictObject({ by: z.string().min(1), quote: z.string().min(1), date: day });
const line = z
  .string()
  .min(1)
  .refine((value) => !value.includes("\n"), "one line");

/** The checks for a sketch's and a collection's `sketch` export, given the app's own icons. */
function sketchSchemas(appIcons: SketchIconMap) {
  const icon = z.custom<SketchIconName>(
    (value) => typeof value === "string" && (isIconName(value) || Object.hasOwn(appIcons, value)),
    "an icon named in @graffiti/ui/namedIcons, like Rocket, or one of the app’s own sketch icons",
  );
  const mark = {
    icon,
    color: z.enum(TOOL_COLORS, { error: `a color from the palette: ${TOOL_COLORS.join(", ")}` }),
  };
  const basics = { title: z.string().min(1), summary, date: day, ...mark };
  return {
    collection: z.strictObject({
      title: z.string().min(1),
      summary,
      ...mark,
      order: z.array(z.string()),
    }),
    sketch: z.discriminatedUnion("status", [
      z.strictObject({ ...basics, status: z.enum(["draft", "proposed", "declined"]) }),
      z.strictObject({ ...basics, status: z.literal("approved"), approval }),
      z.strictObject({
        ...basics,
        status: z.literal("building"),
        approval,
        building: z.strictObject({ left: line }),
      }),
      z.strictObject({
        ...basics,
        status: z.literal("deferred"),
        approval: approval.optional(),
        deferred: z.strictObject({ why: line, returnsWhen: line }),
      }),
    ]),
  };
}

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Where a file in a glob of sketches sits: on its own, as a collection's index, or in one. */
type SketchFile =
  | { kind: "sketch"; name: string; collection?: string | undefined }
  | { kind: "collection"; name: string };

/**
 * What a sketch file in a glob is, from its path: `../sketches/void-apps.tsx` is the sketch
 * `void-apps`, `../sketches/void-apps/index.tsx` the collection `void-apps`, and
 * `../sketches/void-apps/marks.tsx` the sketch `void-apps/marks` in it.
 */
export function sketchFile(path: string): SketchFile {
  const parts = path.slice(path.lastIndexOf("/sketches/") + "/sketches/".length).split("/");
  const file = (parts.at(-1) ?? "").replace(/\.tsx$/, "");
  const folders = parts.slice(0, -1);
  if (
    file === parts.at(-1) ||
    folders.length > 1 ||
    ![...folders, file].every((part) => NAME.test(part))
  ) {
    throw new Error(
      `${path} isn't a sketch: name each one in lowercase words with dashes, as name.tsx, alone or in one collection's folder.`,
    );
  }
  const [collection] = folders;
  if (collection === undefined) {
    return { kind: "sketch", name: file };
  }
  return file === "index"
    ? { kind: "collection", name: collection }
    : { kind: "sketch", name: `${collection}/${file}`, collection };
}

/** The listing for `file`, at `/sketches/<name>`, with what's wrong with it. */
function problem(name: string, file: string, what: string): SketchProblem {
  return { kind: "problem", name, href: `/sketches/${name}`, file, problem: `${file} ${what}` };
}

/**
 * The listing for `file`, whose module threw as it loaded, logged with a reference to quote. Its
 * page still opens, and fails there with the error screen.
 */
function failure(name: string, file: string, error: unknown): SketchProblem {
  const reference = [...crypto.getRandomValues(new Uint8Array(4))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  // oxlint-disable-next-line no-console -- the record of a sketch that threw, under its reference
  console.error(`Sketch ${file} failed to load (ref ${reference})`, error);
  const message = error instanceof Error ? error.message : String(error);
  return { ...problem(name, file, `throws as it loads: ${message}`), reference };
}

/** File names quoted in a list: `"marks", "icons"`. */
function quotedFiles(files: ReadonlyArray<string>): string {
  return files.map((file) => `"${file}"`).join(", ");
}

/**
 * What's wrong with a collection's `order`, given the file names in its folder: a name it misses,
 * repeats, or has no file for. Undefined when it names each once.
 */
function orderProblem(
  order: ReadonlyArray<string>,
  files: ReadonlyArray<string>,
): string | undefined {
  const missing = files.filter((file) => !order.includes(file));
  const unknown = order.filter((file) => !files.includes(file));
  const repeated = order.filter((file, at) => order.indexOf(file) !== at);
  const wrong = [
    missing.length > 0 ? `misses ${quotedFiles(missing)}` : undefined,
    unknown.length > 0 ? `names ${quotedFiles(unknown)}, which has no file beside it` : undefined,
    repeated.length > 0 ? `repeats ${quotedFiles(repeated)}` : undefined,
  ].filter((part) => part !== undefined);
  return wrong.length === 0
    ? undefined
    : `has an \`order\` that ${wrong.join(" and ")}: list each sketch’s file name once, in the order they’re read (${quotedFiles(files)}).`;
}

/** The order the index lists things in: by status, then newest first, then by title. */
function byStatus(
  a: { status: SketchStatus; date: SketchDay; title: string },
  b: { status: SketchStatus; date: SketchDay; title: string },
): number {
  return (
    SKETCH_STATUSES.indexOf(a.status) - SKETCH_STATUSES.indexOf(b.status) ||
    b.date.localeCompare(a.date) ||
    a.title.localeCompare(b.title)
  );
}

/**
 * Every sketch and collection, checked and in the index's order: what needs fixing first, then by
 * status, then newest first; a collection's sketches are inside it. Give it the app's sketch files'
 * `sketch` exports, read on the server only, so the index never ships the sketches themselves, and
 * only when asked, so the Worker doesn't load them all as it starts:
 * `sketchList(import.meta.glob<object>(["./*.tsx", "./*\/*.tsx"], { import: "sketch" }))`.
 * A file whose `sketch` export is missing or doesn't fit, or a collection with no index or no
 * sketches, is a `SketchProblem` naming the file and what's wrong; the app's sketch test fails on
 * any. A file whose module throws as it loads is one too, with the reference it's logged with, so
 * one broken sketch never takes the others down; a collection keeps its other sketches. A collection's sketches stay reachable at their own pages whatever is wrong with it.
 * `history` gives each file's commits (`virtual:graffiti/sketch-history`), so the pages can say
 * what changed since someone last looked. `icons` adds the app's own icons a sketch may name
 * (`SketchAppIcons`).
 */
export async function sketchList(
  loaders: Record<string, () => Promise<object | undefined>>,
  history: SketchHistory = {},
  { icons = {} }: { icons?: SketchIconMap | undefined } = {},
): Promise<Array<SketchListing>> {
  const schemas = sketchSchemas(icons);
  const read = await Promise.all(
    Object.entries(loaders).map(async ([path, load]) => {
      const at = sketchFile(path);
      try {
        return { at, value: await load() };
      } catch (error) {
        return { at, value: undefined, error };
      }
    }),
  );
  const listings: Array<SketchListing> = [];
  const members = new Map<string, Array<SketchEntry>>();
  const collections = new Map<string, SketchCollectionInfo>();
  /** Each collection's sketches that threw, by file name, still counted in its `order`. */
  const thrown = new Map<string, Array<string>>();
  for (const { at, value, ...loaded } of read) {
    if ("error" in loaded) {
      const file =
        at.kind === "collection"
          ? `src/sketches/${at.name}/index.tsx`
          : `src/sketches/${at.name}.tsx`;
      listings.push(failure(at.name, file, loaded.error));
      if (at.kind === "sketch" && at.collection !== undefined) {
        thrown.set(at.collection, [
          ...(thrown.get(at.collection) ?? []),
          at.name.slice(at.collection.length + 1),
        ]);
      }
      continue;
    }
    if (at.kind === "collection") {
      const file = `src/sketches/${at.name}/index.tsx`;
      const parsed = schemas.collection.safeParse(value);
      if (parsed.success) {
        collections.set(at.name, parsed.data);
      } else {
        listings.push(
          problem(
            at.name,
            file,
            `needs \`export const sketch = defineSketchCollection({ … })\` with a title, summary, icon, and color: ${z.prettifyError(parsed.error)}`,
          ),
        );
      }
      continue;
    }
    const file = `src/sketches/${at.name}.tsx`;
    const parsed = schemas.sketch.safeParse(value);
    if (!parsed.success) {
      listings.push(
        problem(
          at.name,
          file,
          `needs \`export const sketch = defineSketch({ … })\` with a title, summary, status, date, icon, and color: ${z.prettifyError(parsed.error)}`,
        ),
      );
      continue;
    }
    const info: SketchInfo = parsed.data;
    const entry: SketchEntry = {
      ...info,
      kind: "sketch",
      name: at.name,
      href: `/sketches/${at.name}`,
      file,
      commits: history[file] ?? [],
    };
    const inCollection = at.collection === undefined ? undefined : members.get(at.collection);
    if (at.collection === undefined) {
      listings.push(entry);
    } else if (inCollection) {
      inCollection.push({ ...entry, collection: at.collection });
    } else {
      members.set(at.collection, [{ ...entry, collection: at.collection }]);
    }
  }
  const folders = new Set([...collections.keys(), ...members.keys()]);
  for (const name of folders) {
    const file = `src/sketches/${name}/index.tsx`;
    const info = collections.get(name);
    const sketches = members.get(name) ?? [];
    if (listings.some((listing) => listing.kind === "sketch" && listing.name === name)) {
      listings.push(
        problem(
          name,
          `src/sketches/${name}.tsx`,
          `and the collection in src/sketches/${name}/ both use /sketches/${name}: move the file into the collection or rename one.`,
        ),
      );
    }
    const [first] = sketches;
    const fileName = (sketch: SketchEntry) => sketch.name.slice(name.length + 1);
    const unordered =
      info &&
      first &&
      orderProblem(info.order, [...sketches.map(fileName), ...(thrown.get(name) ?? [])].sort());
    if (!info || !first || unordered) {
      if (unordered) {
        listings.push(problem(name, file, unordered));
      } else if (info) {
        listings.push(
          problem(name, file, "has no sketches beside it: add one, or delete the collection."),
        );
      } else if (!read.some(({ at }) => at.kind === "collection" && at.name === name)) {
        listings.push(
          problem(
            name,
            file,
            "is missing: a collection’s folder needs an index.tsx exporting `defineSketchCollection({ … })` and its overview.",
          ),
        );
      }
      // Its sketches stay reachable at their own pages while the collection is fixed.
      listings.push(
        ...sketches
          .sort(byStatus)
          .map((sketch): SketchEntry => ({ ...sketch, collection: undefined })),
      );
      continue;
    }
    sketches.sort((a, b) => info.order.indexOf(fileName(a)) - info.order.indexOf(fileName(b)));
    const status = sketches.reduce(
      (open, sketch) =>
        SKETCH_STATUSES.indexOf(sketch.status) < SKETCH_STATUSES.indexOf(open)
          ? sketch.status
          : open,
      first.status,
    );
    const date = sketches.reduce(
      (newest, sketch) => (sketch.date > newest ? sketch.date : newest),
      first.date,
    );
    const { order: _order, ...shown } = info;
    listings.push({
      ...shown,
      kind: "collection",
      name,
      href: `/sketches/${name}`,
      file,
      commits: history[file] ?? [],
      sketches,
      status,
      date,
    });
  }
  return listings.sort((a, b) => {
    if (a.kind === "problem" || b.kind === "problem") {
      return (
        Number(b.kind === "problem") - Number(a.kind === "problem") || a.name.localeCompare(b.name)
      );
    }
    return byStatus(a, b);
  });
}

/** The listings that need fixing, each naming its file and what's wrong, for the app's test. */
export function sketchProblems(listings: ReadonlyArray<SketchListing>): Array<SketchProblem> {
  return listings.filter((listing): listing is SketchProblem => listing.kind === "problem");
}

/**
 * The page at `/sketches/<name>`: a sketch on its own, a collection's overview, a sketch in a
 * collection (`void-apps/marks`) with the collection it's in, or one that needs fixing.
 */
export function findSketch(
  listings: ReadonlyArray<SketchListing>,
  name: string,
): { sketch: SketchListing; collection: SketchCollectionEntry | undefined } | undefined {
  for (const listing of listings) {
    if (listing.name === name) {
      return { sketch: listing, collection: listing.kind === "collection" ? listing : undefined };
    }
    if (listing.kind === "collection") {
      const sketch = listing.sketches.find((member) => member.name === name);
      if (sketch) {
        return { sketch, collection: listing };
      }
    }
  }
  return undefined;
}

/** How many sketches a collection holds, and of each status: "3 sketches: 2 proposed, 1 approved". */
export function sketchCount(collection: SketchCollectionEntry): string {
  const total = collection.sketches.length;
  const counts = SKETCH_STATUSES.flatMap((status) => {
    const count = collection.sketches.filter((sketch) => sketch.status === status).length;
    return count > 0 ? [`${count} ${status}`] : [];
  });
  return `${total} ${total === 1 ? "sketch" : "sketches"}: ${counts.join(", ")}`;
}

/**
 * The tab title of a sketch's page, from what `findSketch` found: the sketch, the collection it's
 * in, and "Sketches". The sketch route's `head` returns it as `title`.
 */
export function sketchPageTitle({
  sketch,
  collection,
}: {
  sketch: SketchListing;
  collection: SketchCollectionEntry | undefined;
}): string {
  const title = sketch.kind === "problem" ? sketch.name : sketch.title;
  const within = collection && collection !== sketch ? collection.title : null;
  return pageTitle([title, within, "Sketches"]);
}

/**
 * Each sketch's component, and each collection's overview, by name, from the sketch route's own
 * imports:
 * `sketchComponents(import.meta.glob<SketchModule>(["../../src/sketches/*.tsx", "../../src/sketches/*\/*.tsx"], { eager: true }))`.
 *
 * VOID-WORKAROUND(lazy-ssr-css): every sketch is imported with the route, so the server's HTML
 * carries its CSS. Void 1.18 links a lazy component's CSS on every request only when its `lazy()`
 * wraps one literal `import()`; a glob's loaders hide theirs, so a sketch loaded as a chunk of its
 * own would arrive unstyled after its first request. Once Void links the CSS of a glob's loaders
 * too, take loaders again (the glob without `eager`) and wrap each in `lazy`, so each sketch is a
 * chunk of its own.
 */
export function sketchComponents(
  modules: Record<string, SketchModule>,
): Record<string, ComponentType> {
  return Object.fromEntries(
    Object.entries(modules).map(([path, module]) => [sketchFile(path).name, module.default]),
  );
}

/** A sketch file as its page imports it: the page (or overview), and what it says about itself. */
export interface SketchModule {
  default: ComponentType;
  sketch: SketchInfo | SketchCollectionInfo;
}

/**
 * Whether an approved sketch has waited more than `SKETCH_STALE_DAYS` since its approval without
 * its build starting, at `now` in milliseconds.
 */
export function sketchIsStale(sketch: SketchInfo, now: number): boolean {
  return (
    sketch.status === "approved" &&
    now - sketchDayTime(sketch.approval.date) > SKETCH_STALE_DAYS * 24 * 60 * 60 * 1000
  );
}

/**
 * The sketches an app's decisions log records as built and deleted that are still here: a record
 * names the last commit with the sketch as `git show <sha>:<path>`, so a sketch whose path follows
 * one is still marked as being built when it isn't. `app` is the app's folder name, since a record
 * may name another app's sketch by its path from the repository's root
 * (`apps/bastion/src/sketches/…`); a path from the app's root (`src/sketches/…`) is its own.
 */
export function sketchesRecordedAsBuilt(
  decisions: string,
  app: string,
  listings: ReadonlyArray<SketchListing>,
): Array<SketchProblem> {
  const files = new Map<string, SketchListing>();
  for (const listing of listings) {
    files.set(listing.file, listing);
    if (listing.kind === "collection") {
      for (const sketch of listing.sketches) {
        files.set(sketch.file, sketch);
      }
    }
  }
  const prefix = `apps/${app}/`;
  const found: Array<SketchProblem> = [];
  for (const [, path = ""] of decisions.matchAll(/git show [0-9a-f]{7,40}:([^\s`]+)/g)) {
    const file = path.startsWith(prefix) ? path.slice(prefix.length) : path;
    const listing = files.get(file);
    if (listing && !found.some((problem) => problem.file === file)) {
      found.push(
        problem(
          listing.name,
          file,
          "is recorded as built in docs/decisions.md, which names the last commit with it: delete it.",
        ),
      );
    }
  }
  return found;
}

/** A sketch's day as a moment in it, noon UTC, for `CalendarDate`. */
export function sketchDayTime(date: SketchDay): number {
  const [year = 0, month = 1, dayOfMonth = 1] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, dayOfMonth, 12);
}
