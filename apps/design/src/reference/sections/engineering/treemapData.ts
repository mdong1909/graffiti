import type { ChartColor } from "@graffiti/charts/core/paint.ts";
import { chartSeriesColor } from "@graffiti/charts/core/paint.ts";
import type {
  TreemapBadge,
  TreemapColor,
  TreemapNode,
  TreemapPin,
} from "@graffiti/charts/treemap/treemap.ts";
import {
  ArrowsLeftRightIcon,
  AsteriskIcon,
  BrowserIcon,
  CloudIcon,
  DesktopIcon,
  FolderOpenIcon,
  RobotIcon,
  WarningIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { createElement } from "react";
import type { ReactNode } from "react";

import { StandInModelMark } from "./StandInModelMark.tsx";

/** A seeded random number generator (mulberry32), so made-up data is the same on every load. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const TEAMS = ["Threads", "Hosts", "Usage", "Design"] as const;

export type FileType = "react" | "typescript" | "test" | "style" | "docs" | "config";

export const FILE_TYPES = {
  react: { label: "React", color: "cyan", ext: "tsx" },
  typescript: { label: "TypeScript", color: "blue", ext: "ts" },
  test: { label: "Tests", color: "teal", ext: "test.ts" },
  style: { label: "Styles", color: "pink", ext: "css" },
  docs: { label: "Docs", color: "yellow", ext: "md" },
  config: { label: "Config", color: "gray", ext: "json" },
} as const satisfies Record<FileType, { label: string; color: ChartColor; ext: string }>;

/** A made-up file: its size, owning team, type, and what this turn changed. */
export interface RepoFile {
  readonly path: string;
  readonly lines: number;
  readonly bytes: number;
  readonly owner: number | null;
  readonly type: FileType;
  readonly added: number;
  readonly removed: number;
  readonly isNew?: boolean;
}

const WORDS = [
  "thread",
  "turn",
  "step",
  "host",
  "usage",
  "limit",
  "panel",
  "composer",
  "relay",
  "event",
  "diff",
  "merge",
  "team",
  "inbox",
  "pace",
  "alert",
  "process",
  "sandbox",
  "clone",
  "harness",
] as const;
const FOLDERS = ["client", "server", "shared", "host", "routes", "db", "packages", "docs"] as const;
const TYPE_ROLLS = [
  "react",
  "react",
  "typescript",
  "typescript",
  "test",
  "style",
  "docs",
  "config",
] as const satisfies ReadonlyArray<FileType>;

/** A made-up repository: `count` files in folders up to four deep, each owned or not. */
export function makeFiles(count: number, seed: number): Array<RepoFile> {
  const rand = random(seed);
  // A list with a first item, so a roll past its end (which can't happen) still has an answer.
  const pick = <T>(list: readonly [T, ...ReadonlyArray<T>]): T =>
    list[Math.floor(rand() * list.length)] ?? list[0];
  const files: Array<RepoFile> = [];
  for (let index = 0; index < count; index += 1) {
    const top = FOLDERS[Math.floor(rand() ** 1.6 * FOLDERS.length)] ?? "client";
    const depth = 1 + Math.floor(rand() * 3);
    const folders = [top, ...Array.from({ length: depth }, () => pick(WORDS))];
    const type = top === "docs" ? "docs" : pick(TYPE_ROLLS);
    const lines = Math.round(20 + rand() ** 3 * 1400);
    const changed = rand() < 0.08;
    const added = changed ? Math.round(rand() * lines * 0.4) : 0;
    const removed = changed ? Math.round(rand() * lines * 0.3) : 0;
    const ownerRoll = FOLDERS.indexOf(top) % TEAMS.length;
    files.push({
      path: `${folders.join("/")}/${pick(WORDS)}-${index}.${FILE_TYPES[type].ext}`,
      lines,
      bytes: lines * (28 + Math.round(rand() * 14)),
      owner: rand() < 0.07 ? null : ownerRoll,
      type,
      added,
      removed,
    });
  }
  return files;
}

function file(
  path: string,
  lines: number,
  owner: number | null,
  type: FileType,
  added = 0,
  removed = 0,
  isNew = false,
): RepoFile {
  return { path, lines, bytes: lines * 34, owner, type, added, removed, isNew };
}

/** The files one turn of an agent changed. */
export const CHANGES: ReadonlyArray<RepoFile> = [
  file("apps/design/src/app/client/transcript/Transcript.tsx", 940, 0, "react", 182, 140),
  file("apps/design/src/app/client/transcript/StepTimeline.tsx", 210, 0, "react", 210, 0, true),
  file("apps/design/src/app/client/transcript/Runs.tsx", 380, 0, "react", 96, 12),
  file("apps/design/src/app/client/transcript/turn-head.ts", 160, 0, "typescript", 44, 61),
  file("apps/design/src/app/client/transcript/Transcript.module.css", 120, 3, "style", 18, 30),
  file("apps/design/src/app/shared/events.ts", 1300, 0, "typescript", 38, 9),
  file("apps/design/src/app/shared/pace.ts", 220, 2, "typescript", 4, 52),
  file("apps/design/src/app/shared/events.test.ts", 410, 0, "test", 64, 5),
  file("apps/design/src/app/shared/pace.test.ts", 180, 2, "test", 47, 8),
  file("apps/design/src/app/client/thread-view.test.ts", 300, 0, "test", 79, 3),
  file("docs/decisions.md", 900, null, "docs", 26, 0),
  file("docs/glossary.md", 240, null, "docs", 6, 2),
  file("package.json", 120, null, "config", 2, 2),
];

const BUNDLE_KB: ReadonlyArray<readonly [string, number]> = [
  ["node_modules/@mantine/core/components", 41],
  ["node_modules/@mantine/core/styles", 14],
  ["node_modules/react-dom", 42],
  ["node_modules/recharts/cartesian", 28],
  ["node_modules/recharts/chart", 16],
  ["node_modules/@phosphor-icons/react", 18],
  ["node_modules/fate", 14],
  ["node_modules/zod", 13],
  ["node_modules/@pierre/diffs", 22],
  ["apps/design/src/app/client/transcript", 24],
  ["apps/design/src/app/client/composer", 15],
  ["apps/design/src/app/client/panels", 19],
  ["apps/design/src/app/client/team", 11],
  ["apps/design/src/app/shared/events", 12],
  ["packages/ui/ui", 31],
  ["packages/ui/theme", 8],
  ["packages/ui/charts", 6],
  ["packages/shell", 12],
];

/** What each part of a browser bundle weighs. */
export const BUNDLE: ReadonlyArray<RepoFile> = BUNDLE_KB.map(([path, kb], index) => ({
  path,
  lines: kb * 90,
  bytes: kb * 1024,
  owner: path.startsWith("node_modules") ? null : index % TEAMS.length,
  type: path.includes("theme") ? "style" : path.includes("client") ? "react" : "typescript",
  added: index % 5 === 0 ? kb * 9 : 0,
  removed: index % 7 === 0 ? kb * 6 : 0,
}));

export type ColorBy = "owner" | "change" | "type";
export type SizeBy = "lines" | "bytes";

function colorOf(entry: RepoFile, by: ColorBy): TreemapColor {
  if (by === "owner") {
    return entry.owner === null ? "gray" : chartSeriesColor(entry.owner);
  }
  if (by === "type") {
    return FILE_TYPES[entry.type].color;
  }
  const changed = entry.added + entry.removed;
  return changed === 0 ? "gray" : { diff: ((entry.removed / changed) * 2 - 1) * 0.9 };
}

function badgesOf(entry: RepoFile, by: ColorBy): ReadonlyArray<TreemapBadge> {
  if (by === "change") {
    return entry.added + entry.removed === 0
      ? []
      : [
          { label: `+${entry.added} −${entry.removed}` },
          ...(entry.isNew ? [{ label: "New", tone: "positive" as const }] : []),
        ];
  }
  if (by === "owner") {
    return entry.owner === null
      ? [{ label: "No owner", tone: "warning" }]
      : [{ label: TEAMS[entry.owner] ?? "" }];
  }
  return [{ label: FILE_TYPES[entry.type].label }];
}

interface FolderDraft {
  readonly name: string;
  readonly folders: Map<string, FolderDraft>;
  readonly files: Array<TreemapNode>;
}

/** Folders from paths, with each file colored and badged for the current view. */
export function treeOf(
  name: string,
  entries: ReadonlyArray<RepoFile>,
  by: ColorBy,
  size: SizeBy,
): TreemapNode {
  const top: FolderDraft = { name, folders: new Map(), files: [] };
  for (const entry of entries) {
    const parts = entry.path.split("/");
    let draft = top;
    for (const part of parts.slice(0, -1)) {
      const next = draft.folders.get(part) ?? { name: part, folders: new Map(), files: [] };
      draft.folders.set(part, next);
      draft = next;
    }
    draft.files.push({
      id: entry.path,
      name: parts.at(-1) ?? entry.path,
      size: size === "lines" ? entry.lines : entry.bytes,
      color: colorOf(entry, by),
      badges: badgesOf(entry, by),
    });
  }
  // Ids are paths below the root, as files' are, so another chart's `refs` find folders too.
  const build = (draft: FolderDraft, path: string): TreemapNode => ({
    id: path || name,
    name: draft.name,
    icon: FolderOpenIcon,
    children: [
      ...[...draft.folders.values()].map((child) =>
        build(child, path ? `${path}/${child.name}` : child.name),
      ),
      ...draft.files,
    ],
  });
  return build(top, "");
}

// The code map: an agent app's modules by area, with one turn's change drawn over them.

export type Worker = "claude" | "codex";

interface ModuleChange {
  readonly added: number;
  readonly removed: number;
  readonly by: ReadonlyArray<Worker>;
  readonly failing?: boolean;
}

interface Area {
  readonly id: string;
  readonly name: string;
  readonly icon: Icon;
  readonly modules: ReadonlyArray<readonly [string, number]>;
}

export const AREAS: ReadonlyArray<Area> = [
  {
    id: "client",
    name: "Client",
    icon: BrowserIcon,
    modules: [
      ["transcript", 4200],
      ["panels", 2600],
      ["composer", 2100],
      ["team", 1500],
      ["inbox", 900],
      ["settings", 700],
    ],
  },
  {
    id: "server",
    name: "Server",
    icon: CloudIcon,
    modules: [
      ["threads", 3100],
      ["relay", 2400],
      ["usage", 1600],
      ["auth", 900],
      ["billing", 700],
    ],
  },
  {
    id: "host",
    name: "Host",
    icon: DesktopIcon,
    modules: [
      ["process", 1800],
      ["sandbox", 1400],
      ["clone", 800],
    ],
  },
  {
    id: "harnesses",
    name: "Harnesses",
    icon: RobotIcon,
    modules: [
      ["claude-code", 1500],
      ["codex", 1300],
      ["events", 900],
    ],
  },
  {
    id: "shared",
    name: "Shared",
    icon: ArrowsLeftRightIcon,
    modules: [
      ["events", 2000],
      ["schema", 1200],
      ["pace", 600],
    ],
  },
];

/** What each module imports, enough to find what a change affects. */
const IMPORT_LIST = {
  "client/transcript": ["shared/events"],
  "client/panels": ["shared/events", "shared/pace"],
  "client/composer": ["client/transcript"],
  "client/inbox": ["shared/events"],
  "server/threads": ["shared/events", "server/relay"],
  "server/relay": ["shared/events"],
  "host/process": ["server/relay"],
  "harnesses/claude-code": ["harnesses/events"],
  "harnesses/codex": ["harnesses/events"],
} as const satisfies Record<string, ReadonlyArray<string>>;
const IMPORTS: ReadonlyMap<string, ReadonlyArray<string>> = new Map(Object.entries(IMPORT_LIST));

/** What one turn changed in each module, and who changed it. */
const CHANGE_LIST = {
  "client/transcript": { added: 130, removed: 6, by: ["claude"] },
  "client/team": { added: 9, removed: 2, by: ["claude"] },
  "shared/events": { added: 48, removed: 12, by: ["claude", "codex"] },
  "server/relay": { added: 210, removed: 40, by: ["codex"], failing: true },
  "harnesses/events": { added: 22, removed: 3, by: ["codex"] },
} as const satisfies Record<string, ModuleChange>;
const CHANGE: ReadonlyMap<string, ModuleChange> = new Map(Object.entries(CHANGE_LIST));

export const STEP_LABELS = [
  "None",
  "Under 20 lines",
  "20 lines",
  "60 lines",
  "120 lines",
  "200 lines or more",
] as const;
const STEP_FROM = [1, 20, 60, 120, 200] as const;

/** How well each module is tested, from 0 (no tests) to 5, shaded teal beside edits' orange. */
const TESTED_LIST = {
  "client/transcript": 4,
  "client/panels": 2,
  "client/composer": 3,
  "client/team": 1,
  "client/inbox": 2,
  "server/threads": 5,
  "server/relay": 3,
  "server/usage": 4,
  "server/auth": 5,
  "server/billing": 4,
  "host/process": 2,
  "host/sandbox": 3,
  "host/clone": 1,
  "harnesses/claude-code": 3,
  "harnesses/codex": 3,
  "harnesses/events": 4,
  "shared/events": 5,
  "shared/schema": 4,
  "shared/pace": 2,
} as const satisfies Record<string, number>;
const TESTED: ReadonlyMap<string, number> = new Map(Object.entries(TESTED_LIST));
export const TESTED_LABELS = [
  "No tests",
  "A few",
  "Some",
  "Most paths",
  "Nearly all",
  "Every path",
] as const;

/** A made-up photo: a portrait drawn as an image, so faces exercise the photo path. */
function portrait(skin: string, hair: string, background: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${background}"/><circle cx="16" cy="13" r="7" fill="${skin}"/><path d="M9 12a7 7 0 0 1 14 0c-2-3-12-3-14 0z" fill="${hair}"/><path d="M4 32c1-7 6-10 12-10s11 3 12 10z" fill="${hair}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

interface WorkerInfo {
  readonly label: string;
  readonly person: string;
  readonly avatar: string;
  readonly color: ChartColor;
  /** A Phosphor icon in a color, or the app's own mark. */
  readonly model:
    | { readonly icon: Icon; readonly color: ChartColor; readonly tip: string }
    | { readonly mark: ReactNode; readonly tip: string };
}

export const WORKERS: Readonly<Record<Worker, WorkerInfo>> = {
  claude: {
    label: "Claude Code worker",
    person: "Rosa Diaz",
    avatar: portrait("#e8b48f", "#3b2a20", "#f3d9c6"),
    color: "grape",
    model: { icon: AsteriskIcon, color: "orange", tip: "Claude Code changes it" },
  },
  codex: {
    label: "Codex worker",
    person: "Sam Okafor",
    avatar: portrait("#8d5a3b", "#1d1410", "#c9dfe0"),
    color: "teal",
    model: { mark: createElement(StandInModelMark), tip: "Codex changes it" },
  },
};
export const WORKER_KEYS: ReadonlyArray<Worker> = ["claude", "codex"];

export type CodeColorBy = "change" | "tests" | "area";

function pinsFor(change: ModuleChange): Array<TreemapPin> {
  const only = change.by.length === 1 ? change.by[0] : undefined;
  return [
    ...(only
      ? [
          {
            kind: "person" as const,
            name: WORKERS[only].person,
            avatar: WORKERS[only].avatar,
            color: WORKERS[only].color,
            tip: `${WORKERS[only].person}’s thread`,
          },
        ]
      : []),
    ...change.by.map((worker) => ({ kind: "model" as const, ...WORKERS[worker].model })),
    ...(change.failing
      ? [
          {
            kind: "state" as const,
            icon: XCircleIcon,
            color: "red" as const,
            tip: "Its tests fail",
          },
        ]
      : []),
    ...(change.by.length > 1
      ? [
          {
            kind: "state" as const,
            icon: WarningIcon,
            color: "yellow" as const,
            tip: "Two agents change it",
          },
        ]
      : []),
  ];
}

function moduleColor(id: string, by: CodeColorBy): TreemapColor | undefined {
  const change = CHANGE.get(id);
  if (by === "change") {
    const total = change ? change.added + change.removed : 0;
    return { step: STEP_FROM.filter((from) => total >= from).length, color: "orange" };
  }
  return by === "tests" ? { step: TESTED.get(id) ?? 0, color: "teal" } : undefined;
}

/** The agent app's modules by area, colored by what changed, how well it's tested, or area. */
export function codeTree(by: CodeColorBy): TreemapNode {
  return {
    id: "agent-app",
    name: "agent-app",
    children: AREAS.map((area, index) => ({
      id: area.id,
      name: area.name,
      icon: area.icon,
      color: by === "area" ? chartSeriesColor(index) : undefined,
      children: area.modules.map(([name, lines]): TreemapNode => {
        const id = `${area.id}/${name}`;
        const change = CHANGE.get(id);
        const affected =
          !change && (IMPORTS.get(id) ?? []).some((imported) => CHANGE.has(imported));
        return {
          id,
          name,
          size: lines,
          color: moduleColor(id, by),
          outline: change
            ? change.by.length > 1
              ? "warning"
              : "changed"
            : affected
              ? "affected"
              : undefined,
          note: change ? `+${change.added} −${change.removed}` : undefined,
          pins: change ? pinsFor(change) : undefined,
        };
      }),
    })),
  };
}

/** A module with what it imports and what imports it. */
export function importsAround(id: string): Array<string> {
  return [
    ...(IMPORTS.get(id) ?? []),
    ...[...IMPORTS].flatMap(([other, imports]) => (imports.includes(id) ? [other] : [])),
  ];
}

/** The modules one worker changes. */
export function changedBy(worker: Worker): Array<string> {
  return [...CHANGE].flatMap(([id, change]) => (change.by.includes(worker) ? [id] : []));
}
