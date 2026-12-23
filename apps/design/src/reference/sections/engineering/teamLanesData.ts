import type { ChartColor } from "@graffiti/charts/core/paint.ts";
import type {
  EventLane,
  LaneColorMode,
  LaneItem,
  LaneKind,
  LaneModel,
  LanePerson,
  LaneSection,
  LaneStep,
} from "@graffiti/charts/event-lanes/EventLanes.tsx";
import type { TreemapNode } from "@graffiti/charts/treemap/treemap.ts";
import {
  AtomIcon,
  BrainIcon,
  BrowserIcon,
  ChatCircleDotsIcon,
  DatabaseIcon,
  FeatherIcon,
  GitCommitIcon,
  GitMergeIcon,
  HandPalmIcon,
  HardDrivesIcon,
  HourglassIcon,
  LightningIcon,
  PencilSimpleIcon,
  PulseIcon,
  RobotIcon,
  SparkleIcon,
  TerminalWindowIcon,
  WrenchIcon,
} from "@phosphor-icons/react";

import { picture } from "./eventLanesData.ts";

/** A repeatable stream of numbers from 0 to 1, so the demos draw the same on every load. */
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

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** The made-up team's present, fixed so the demo draws the same on every load. */
const NOW = Date.UTC(2026, 11, 16, 15, 0);

/** The last six hours, the span the timeline covers. */
export const TEAM_RANGE = { from: NOW - 6 * HOUR, to: NOW };

type StepKind = "thinking" | "command" | "edit" | "tool" | "subagent";

const STEP_KINDS = {
  thinking: { label: "Thinking", color: "violet", icon: BrainIcon },
  command: { label: "Commands", color: "orange", icon: TerminalWindowIcon, mono: true },
  edit: { label: "Edits", color: "blue", icon: PencilSimpleIcon },
  tool: { label: "Tool calls", color: "teal", icon: WrenchIcon },
  subagent: { label: "Subagents", color: "grape", icon: RobotIcon },
} as const satisfies Record<StepKind, LaneKind>;

export const TEAM_KINDS = {
  ...STEP_KINDS,
  waiting: { label: "Waiting on a person", color: "yellow", icon: HandPalmIcon },
  limited: { label: "Usage limit", color: "gray", icon: HourglassIcon, hatched: true },
  request: { label: "Asks you", color: "yellow", icon: HandPalmIcon, point: "icon" },
  decision: { label: "Answered", color: "yellow", icon: ChatCircleDotsIcon },
  commit: { label: "Commits", color: "gray", icon: GitCommitIcon },
  merge: {
    label: "Merged into main",
    color: "violet",
    icon: GitMergeIcon,
    point: "ring",
    tally: "merged",
  },
} as const satisfies Record<string, LaneKind>;

/** Each kind's color, for the state colors to look up. */
const KIND_COLORS = new Map<string, ChartColor>(
  Object.entries(TEAM_KINDS).map(([kind, { color }]) => [kind, color]),
);

/** Color by State: every turn is working, whatever it did; the rest keep their kind's color. */
export const TEAM_STATE_COLORS: LaneColorMode = {
  value: "state",
  label: "State",
  icon: PulseIcon,
  color: (item) => (item.kind in STEP_KINDS ? "blue" : (KIND_COLORS.get(item.kind) ?? "gray")),
  legend: [
    { label: "Working", color: "blue" },
    { label: "Waiting on a person", color: "yellow", kind: "waiting" },
    { label: "Usage limit", color: "gray", kind: "limited" },
    { label: "Merged into main", color: "violet", kind: "merge" },
  ],
};

const STEP_LABELS = {
  thinking: ["Thinking"],
  command: ["pnpm test", "git diff", "rg relay", "vp lint", "pnpm build"],
  edit: ["upload.ts", "relay.ts", "thread-log.ts", "Usage.tsx", "schema.ts", "pace.ts"],
  tool: ["Read", "Grep", "Glob", "WebFetch"],
  subagent: ["Explore", "Review", "Plan"],
} as const satisfies Record<StepKind, ReadonlyArray<string>>;

const REQUESTS = ["Approve command", "Review plan", "Allow network", "Answer question"];
const ANSWERS = ["approved it", "answered", "allowed it", "asked for changes"];

export const PROJECTS: ReadonlyArray<LaneSection> = [
  { id: "relay", label: "Relay", icon: LightningIcon, color: "orange" },
  { id: "hosts", label: "Hosts", icon: HardDrivesIcon, color: "teal" },
  { id: "storage", label: "Storage", icon: DatabaseIcon, color: "blue" },
  { id: "app", label: "App", icon: BrowserIcon, color: "violet" },
];

const MODELS = {
  large: { label: "Large model", icon: SparkleIcon, color: "plum" },
  medium: { label: "Medium model", icon: AtomIcon, color: "cyan" },
  small: { label: "Small model", icon: FeatherIcon, color: "green" },
} as const satisfies Record<string, LaneModel>;

/** Photos for some of the made-up team; the rest show their initials. */
const PHOTOS = new Map([
  ["Rosa Diaz", picture(18)],
  ["Kim Lee", picture(205)],
  ["Lena Park", picture(140)],
  ["Omar Haddad", picture(32)],
]);

/** A made-up teammate, with their photo when they have one. */
function teammate(name: string): LanePerson {
  return { name, image: PHOTOS.get(name) };
}

interface ThreadSeed {
  readonly id: string;
  readonly title: string;
  readonly person: string;
  readonly project: string;
  readonly coordinator?: string;
  /** What it mostly does. */
  readonly bent: StepKind;
  /** When it started, in hours before now. */
  readonly from: number;
  readonly needsYou?: boolean;
  /** The modules it changes. */
  readonly refs: ReadonlyArray<string>;
}

const SEEDS: ReadonlyArray<ThreadSeed> = [
  {
    id: "c1",
    title: "Ship streaming deltas",
    person: "Rosa Diaz",
    project: "relay",
    bent: "subagent",
    from: 5.6,
    refs: ["src/relay/delta.ts", "src/relay/reconnect.ts", "docs/streaming.md"],
  },
  {
    id: "w11",
    title: "Delta encoder",
    person: "Rosa Diaz",
    project: "relay",
    coordinator: "c1",
    bent: "edit",
    from: 5.3,
    refs: ["src/relay/delta.ts"],
  },
  {
    id: "w12",
    title: "Reconnect on drop",
    person: "Rosa Diaz",
    project: "relay",
    coordinator: "c1",
    bent: "edit",
    from: 5.1,
    needsYou: true,
    refs: ["src/relay/reconnect.ts", "src/relay/relay.ts"],
  },
  {
    id: "w13",
    title: "Load test at 10k events",
    person: "Rosa Diaz",
    project: "relay",
    coordinator: "c1",
    bent: "command",
    from: 4.2,
    refs: ["test/relay.test.ts"],
  },
  {
    id: "w14",
    title: "Streaming docs",
    person: "Rosa Diaz",
    project: "relay",
    coordinator: "c1",
    bent: "tool",
    from: 2.1,
    refs: ["docs/streaming.md"],
  },
  {
    id: "c2",
    title: "Hosts 1.9 rollout",
    person: "Sam Okafor",
    project: "hosts",
    bent: "subagent",
    from: 4.4,
    refs: ["src/hosts/rollout.ts", "src/relay/retries.ts"],
  },
  {
    id: "w21",
    title: "Relay retries",
    person: "Sam Okafor",
    project: "hosts",
    coordinator: "c2",
    bent: "edit",
    from: 4.1,
    refs: ["src/relay/retries.ts"],
  },
  {
    id: "w22",
    title: "Status endpoint",
    person: "Sam Okafor",
    project: "hosts",
    coordinator: "c2",
    bent: "command",
    from: 3.9,
    refs: ["src/hosts/status.ts"],
  },
  {
    id: "w23",
    title: "Sandbox profile",
    person: "Sam Okafor",
    project: "hosts",
    coordinator: "c2",
    bent: "tool",
    from: 3.2,
    needsYou: true,
    refs: ["src/hosts/sandbox.ts"],
  },
  {
    id: "c3",
    title: "Storage follow-ups",
    person: "Lena Park",
    project: "storage",
    bent: "subagent",
    from: 1.6,
    refs: ["src/storage/events.ts", "src/storage/reads.ts"],
  },
  {
    id: "w31",
    title: "Index thread events",
    person: "Lena Park",
    project: "storage",
    coordinator: "c3",
    bent: "edit",
    from: 1.4,
    refs: ["src/storage/events.ts", "src/storage/index.ts"],
  },
  {
    id: "w32",
    title: "Read large events in parts",
    person: "Lena Park",
    project: "storage",
    coordinator: "c3",
    bent: "edit",
    from: 1.3,
    refs: ["src/storage/reads.ts"],
  },
  {
    id: "w33",
    title: "Postmortem draft",
    person: "Lena Park",
    project: "storage",
    coordinator: "c3",
    bent: "thinking",
    from: 1,
    refs: ["docs/postmortem.md"],
  },
  {
    id: "w34",
    title: "Alert on slow reads",
    person: "Lena Park",
    project: "storage",
    coordinator: "c3",
    bent: "tool",
    from: 0.9,
    refs: ["src/storage/alerts.ts"],
  },
  {
    id: "k1",
    title: "Fix flaky upload test",
    person: "Kim Lee",
    project: "storage",
    bent: "command",
    from: 5.8,
    refs: ["test/upload.test.ts", "src/server/upload.ts"],
  },
  {
    id: "k2",
    title: "Usage limits pace",
    person: "Kim Lee",
    project: "app",
    bent: "edit",
    from: 3.4,
    refs: ["apps/design/src/app/client/usage/Pace.tsx"],
  },
  {
    id: "k3",
    title: "Team view filters",
    person: "Kim Lee",
    project: "app",
    bent: "edit",
    from: 1.8,
    needsYou: true,
    refs: ["apps/design/src/app/client/team/Filters.tsx"],
  },
  {
    id: "a1",
    title: "Sessions tail latency",
    person: "Ana Ruiz",
    project: "hosts",
    bent: "thinking",
    from: 4,
    refs: ["src/server/sessions.ts"],
  },
  {
    id: "a2",
    title: "Roll back sessions",
    person: "Ana Ruiz",
    project: "hosts",
    bent: "command",
    from: 3.5,
    refs: ["src/server/sessions.ts"],
  },
  {
    id: "a3",
    title: "Cookie rotation",
    person: "Ana Ruiz",
    project: "hosts",
    bent: "edit",
    from: 2.6,
    refs: ["src/server/cookies.ts"],
  },
  {
    id: "t1",
    title: "Settings on fate",
    person: "Theo Grant",
    project: "app",
    bent: "edit",
    from: 5.2,
    refs: ["apps/design/src/app/client/settings/Settings.tsx"],
  },
  {
    id: "t2",
    title: "Diff colors in dark mode",
    person: "Theo Grant",
    project: "app",
    bent: "edit",
    from: 2.9,
    refs: ["apps/design/src/app/client/diff/colors.ts"],
  },
  {
    id: "t3",
    title: "Keyboard map",
    person: "Theo Grant",
    project: "app",
    bent: "tool",
    from: 1.2,
    refs: ["apps/design/src/app/client/keyboard.ts"],
  },
  {
    id: "m1",
    title: "Changes panel speed",
    person: "Mia Chen",
    project: "app",
    bent: "thinking",
    from: 5.5,
    refs: ["apps/design/src/app/client/changes/ChangesPanel.tsx"],
  },
  {
    id: "m2",
    title: "Terminal resize bug",
    person: "Mia Chen",
    project: "app",
    bent: "command",
    from: 3,
    refs: ["apps/design/src/app/client/terminal/Terminal.tsx"],
  },
  {
    id: "m3",
    title: "Recording viewer",
    person: "Mia Chen",
    project: "app",
    bent: "edit",
    from: 2.2,
    refs: ["apps/design/src/app/client/recordings/Viewer.tsx"],
  },
  {
    id: "m4",
    title: "Upgrade test runner",
    person: "Mia Chen",
    project: "storage",
    bent: "command",
    from: 0.7,
    needsYou: true,
    refs: ["vitest.config.ts", "test/upload.test.ts"],
  },
  {
    id: "o1",
    title: "Inbox grouping",
    person: "Omar Haddad",
    project: "app",
    bent: "edit",
    from: 4.8,
    refs: ["apps/design/src/app/client/inbox/Inbox.tsx"],
  },
  {
    id: "o2",
    title: "Merge queue spike",
    person: "Omar Haddad",
    project: "relay",
    bent: "tool",
    from: 2.4,
    refs: ["src/server/queue.ts"],
  },
  {
    id: "o3",
    title: "CLI sign in",
    person: "Omar Haddad",
    project: "app",
    bent: "edit",
    from: 1.5,
    refs: ["cli/signin.ts"],
  },
];

/** Usage limits are a person's, so all of their threads stop together. */
const LIMITS = new Map<string, { readonly from: number; readonly to: number }>([
  ["Sam Okafor", { from: NOW - 1.9 * HOUR, to: NOW - 1.4 * HOUR }],
  ["Kim Lee", { from: NOW - 2.6 * HOUR, to: NOW - 2 * HOUR }],
  ["Theo Grant", { from: NOW - 4.5 * HOUR, to: NOW - 4 * HOUR }],
]);

const KIND_ORDER: ReadonlyArray<StepKind> = ["thinking", "command", "edit", "tool", "subagent"];

/** What each turn mostly did, and the seed its steps grow from. */
const TURNS = new Map<string, { readonly bent: StepKind; readonly seed: number }>();

/** A thread's turns, waits, limits, answers, commits, and merges, from its seed. */
function threadItems(
  seed: ThreadSeed,
  index: number,
  team: ReadonlyArray<string>,
): Array<LaneItem> {
  const rand = random(index * 101 + 9);
  const items: Array<LaneItem> = [];
  const limit = LIMITS.get(seed.person);
  let limited = limit === undefined;
  let at = NOW - seed.from * HOUR;
  let turn = 0;
  while (at < NOW - 6 * MINUTE) {
    const cap = !limited && limit ? limit.from : NOW;
    if (!limited && limit && at >= limit.from) {
      limited = true;
      if (at < limit.to) {
        items.push({
          id: `${seed.id}-l`,
          start: at,
          end: limit.to,
          kind: "limited",
          label: "Usage limit",
          detail: `${seed.person} hit their limit`,
        });
        at = limit.to + 2 * MINUTE;
      }
      continue;
    }
    turn += 1;
    const length = (4 + rand() * (seed.bent === "subagent" ? 10 : 22)) * MINUTE;
    const end = Math.min(cap, at + length);
    const roll = rand();
    const bent =
      roll < 0.62 ? seed.bent : (KIND_ORDER[Math.floor(rand() * KIND_ORDER.length)] ?? seed.bent);
    const failed = rand() < 0.045;
    const id = `${seed.id}-t${turn}`;
    TURNS.set(id, { bent, seed: index * 1000 + turn });
    items.push({
      id,
      start: at,
      end,
      kind: bent,
      label: `Turn ${turn}`,
      span: id,
      error: failed,
      detail: failed ? "Ended with an error" : undefined,
    });
    at = end;
    if (bent === "edit" && !failed && rand() < 0.55) {
      const sha = (index * 7919 + turn * 104_729).toString(16).slice(0, 7);
      items.push(
        rand() < 0.16
          ? {
              id: `${seed.id}-m${turn}`,
              start: end,
              kind: "merge",
              label: "Merged into main",
              detail: `Commit ${sha}`,
            }
          : { id: `${seed.id}-c${turn}`, start: end, kind: "commit", label: `Commit ${sha}` },
      );
    }
    const ongoing = seed.needsYou === true && at > NOW - 40 * MINUTE;
    if ((rand() < 0.14 && at < NOW - 70 * MINUTE) || ongoing) {
      const ask = REQUESTS[Math.floor(rand() * REQUESTS.length)] ?? "Approve command";
      const until = ongoing ? NOW : Math.min(cap, at + (3 + rand() * 25) * MINUTE);
      items.push({ id: `${seed.id}-w${turn}`, start: at, end: until, kind: "waiting", label: ask });
      if (ongoing) {
        items.push({
          id: `${seed.id}-r${turn}`,
          start: at,
          kind: "request",
          label: ask,
          detail: "Waiting on you",
        });
      } else {
        const who =
          rand() < 0.7 ? seed.person : (team[Math.floor(rand() * team.length)] ?? seed.person);
        items.push({
          id: `${seed.id}-d${turn}`,
          start: until,
          kind: "decision",
          label: `${who} ${ANSWERS[Math.floor(rand() * ANSWERS.length)] ?? "answered"}`,
          detail: ask,
          person: teammate(who),
        });
      }
      at = until;
    } else {
      at = Math.min(cap, at + (2 + rand() * 30) * MINUTE);
    }
  }
  return items;
}

function threadsOf(seeds: ReadonlyArray<ThreadSeed>): Array<EventLane> {
  const team = [...new Set(seeds.map((seed) => seed.person))];
  return seeds.map((seed, index) => {
    const items = threadItems(seed, index, team);
    const rand = random(index * 13 + 1);
    const needs = items.some((item) => item.kind === "waiting" && item.end === NOW);
    return {
      id: seed.id,
      label: seed.title,
      model:
        seed.coordinator === undefined && seed.bent === "subagent"
          ? MODELS.large
          : index % 3 === 0
            ? MODELS.small
            : MODELS.medium,
      owner: teammate(seed.person),
      section: seed.project,
      group: seed.coordinator,
      meta: needs ? "Needs you" : `+${Math.round(20 + rand() * 600)}`,
      needsYou: needs,
      refs: seed.refs,
      items,
    };
  });
}

/** The made-up team's 30 threads. */
export const TEAM_THREADS: ReadonlyArray<EventLane> = threadsOf(SEEDS);

/** Ten times the team: coordinators with four workers each. */
export function bigTeam(): Array<EventLane> {
  const rand = random(300);
  return threadsOf(
    Array.from({ length: 300 }, (_, index) => {
      const base = SEEDS[index % SEEDS.length] ?? SEEDS[0];
      const lead = index - (index % 5);
      const seed: ThreadSeed = {
        id: `b${index}`,
        title: `${base?.title ?? "Thread"} ${Math.floor(index / SEEDS.length) + 1}`,
        person: base?.person ?? "Rosa Diaz",
        project: PROJECTS[Math.floor(index / 5) % PROJECTS.length]?.id ?? "app",
        bent: lead === index ? "subagent" : (KIND_ORDER[index % KIND_ORDER.length] ?? "edit"),
        from: 0.5 + rand() * 5.4,
        needsYou: rand() < 0.06,
        refs: base?.refs ?? [],
      };
      return lead === index ? seed : { ...seed, coordinator: `b${lead}` };
    }),
  );
}

/** Each top-level area's color in the modules treemap, by the folder under `src`. */
const AREA_COLORS = new Map<string, ChartColor>([
  ["relay", "orange"],
  ["hosts", "teal"],
  ["storage", "blue"],
  ["client", "violet"],
  ["server", "cyan"],
]);

interface ModuleEntry {
  readonly id: string;
  readonly name: string;
  size: number;
  readonly children: Map<string, ModuleEntry>;
}

/**
 * The modules the threads change, as a tree of their `refs`: each file sized by the turns of the
 * threads changing it, so its id is the path a thread's `refs` name.
 */
function moduleTree(threads: ReadonlyArray<EventLane>): TreemapNode {
  const root: ModuleEntry = { id: "bastion", name: "bastion", size: 0, children: new Map() };
  for (const thread of threads) {
    const turns = thread.items.filter((item) => item.kind in STEP_KINDS).length;
    for (const ref of thread.refs ?? []) {
      let entry = root;
      for (const part of ref.split("/")) {
        const next = entry.children.get(part) ?? {
          id: entry === root ? part : `${entry.id}/${part}`,
          name: part,
          size: 0,
          children: new Map(),
        };
        entry.children.set(part, next);
        entry = next;
      }
      entry.size += turns * 40;
    }
  }
  const toNode = (entry: ModuleEntry): TreemapNode =>
    entry.children.size === 0
      ? {
          id: entry.id,
          name: entry.name,
          size: entry.size,
          color: AREA_COLORS.get(entry.id.split("/")[1] ?? "") ?? "gray",
        }
      : { id: entry.id, name: entry.name, children: [...entry.children.values()].map(toNode) };
  return toNode(root);
}

/** The modules the team's 30 threads change. */
export const TEAM_MODULES: TreemapNode = moduleTree(TEAM_THREADS);

/** A long turn to open on, so the steps under it show from the start. */
export const FIRST_TURN = TEAM_THREADS.find((thread) => thread.id === "w12")?.items.find(
  (item) =>
    TURNS.has(item.id) &&
    (item.end ?? item.start) - item.start > 14 * MINUTE &&
    item.start > NOW - 3 * HOUR,
)?.id;

/** A turn's steps: thinking first, then mostly what the turn was about. */
export function turnSteps(item: LaneItem): Array<LaneStep> | null {
  const turn = TURNS.get(item.id);
  if (!turn) {
    return null;
  }
  const rand = random(turn.seed);
  const count = 5 + Math.floor(rand() * 8);
  const weights = Array.from({ length: count }, () => 0.4 + rand());
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const span = (item.end ?? item.start) - item.start;
  let at = item.start;
  return weights.map((weight, index) => {
    const kind =
      index === 0
        ? "thinking"
        : rand() < 0.55
          ? turn.bent
          : (KIND_ORDER[Math.floor(rand() * KIND_ORDER.length)] ?? turn.bent);
    const labels: ReadonlyArray<string> = STEP_LABELS[kind];
    const name = labels[Math.floor(rand() * labels.length)] ?? kind;
    const length = (weight / total) * span;
    const step = {
      kind,
      label: kind === "edit" ? `Edit ${name}` : name,
      start: at,
      end: at + length * 0.94,
      failed: item.error === true && index === count - 1,
    };
    at += length;
    return step;
  });
}
