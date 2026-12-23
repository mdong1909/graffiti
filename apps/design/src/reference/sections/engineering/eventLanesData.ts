import type { EventLane, LaneKind, LaneSection } from "@graffiti/charts/event-lanes/EventLanes.tsx";
import {
  ArrowCounterClockwiseIcon,
  BellIcon,
  ChatCircleIcon,
  CheckIcon,
  FlagIcon,
  GitCommitIcon,
  HourglassIcon,
  LightningIcon,
  PackageIcon,
  RobotIcon,
  RocketLaunchIcon,
  SirenIcon,
  SparkleIcon,
} from "@phosphor-icons/react";

// What happened to a made-up threads API over six hours, and a made-up team's agent threads.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** The demo's "now": 3 PM UTC on December 16, 2026. */
const NOW = Date.UTC(2026, 11, 16, 15);

/** The six hours the lanes cover. */
export const SIX_HOURS = { from: NOW - 6 * HOUR, to: NOW };

type ChangeKind = "deploy" | "rollback" | "flag" | "alert" | "incident";

/** How each kind of change draws: its icon on its color, a point each. */
export const CHANGE_KINDS = {
  deploy: { label: "Deploys", color: "blue", icon: RocketLaunchIcon, point: "icon" },
  rollback: { label: "Rollbacks", color: "orange", icon: ArrowCounterClockwiseIcon, point: "icon" },
  flag: { label: "Flags", color: "teal", icon: FlagIcon, point: "icon" },
  alert: { label: "Alerts", color: "yellow", icon: BellIcon, point: "icon" },
  incident: { label: "Incidents", color: "red", icon: SirenIcon, point: "icon" },
} as const satisfies Record<ChangeKind, LaneKind>;

const CHANGES: ReadonlyArray<{
  id: string;
  kind: ChangeKind;
  at: number;
  until?: number;
  title: string;
  service: string;
  who: string;
}> = [
  {
    id: "d1",
    kind: "deploy",
    at: NOW - 5 * HOUR - 32 * MINUTE,
    title: "threads 4.18",
    service: "threads",
    who: "Rosa Diaz",
  },
  {
    id: "f1",
    kind: "flag",
    at: NOW - 5 * HOUR - 5 * MINUTE,
    title: "Streaming deltas at 25%",
    service: "threads",
    who: "Kim Lee",
  },
  {
    id: "d2",
    kind: "deploy",
    at: NOW - 4 * HOUR - 10 * MINUTE,
    title: "sessions 2.14",
    service: "sessions",
    who: "Ana Ruiz",
  },
  {
    id: "a1",
    kind: "alert",
    at: NOW - 3 * HOUR - 58 * MINUTE,
    until: NOW - 3 * HOUR - 18 * MINUTE,
    title: "p99 over 800 ms",
    service: "sessions",
    who: "Pager",
  },
  {
    id: "r1",
    kind: "rollback",
    at: NOW - 3 * HOUR - 20 * MINUTE,
    title: "sessions 2.13",
    service: "sessions",
    who: "Ana Ruiz",
  },
  {
    id: "d3",
    kind: "deploy",
    at: NOW - 2 * HOUR - 40 * MINUTE,
    title: "hosts 1.9",
    service: "hosts",
    who: "Sam Okafor",
  },
  {
    id: "i1",
    kind: "incident",
    at: NOW - 1 * HOUR - 45 * MINUTE,
    until: NOW - 1 * HOUR - 5 * MINUTE,
    title: "Slow reads from storage",
    service: "storage",
    who: "Lena Park",
  },
  {
    id: "a2",
    kind: "alert",
    at: NOW - 1 * HOUR - 41 * MINUTE,
    until: NOW - 1 * HOUR - 2 * MINUTE,
    title: "Error rate over 1%",
    service: "threads",
    who: "Pager",
  },
  {
    id: "a3",
    kind: "alert",
    at: NOW - 1 * HOUR - 38 * MINUTE,
    until: NOW - 1 * HOUR - 10 * MINUTE,
    title: "Fast budget burn",
    service: "threads",
    who: "Pager",
  },
  {
    id: "d4",
    kind: "deploy",
    at: NOW - 38 * MINUTE,
    title: "threads 4.19",
    service: "threads",
    who: "Rosa Diaz",
  },
  {
    id: "f2",
    kind: "flag",
    at: NOW - 22 * MINUTE,
    title: "Streaming deltas at 100%",
    service: "threads",
    who: "Kim Lee",
  },
];

const CHANGE_ORDER: ReadonlyArray<ChangeKind> = ["deploy", "rollback", "flag", "alert", "incident"];

/** A lane per kind of change, so causes sit beside their effects. */
export const CHANGE_LANES: ReadonlyArray<EventLane> = CHANGE_ORDER.map((kind) => {
  const changes = CHANGES.filter((change) => change.kind === kind);
  return {
    id: kind,
    label: CHANGE_KINDS[kind].label,
    icon: CHANGE_KINDS[kind].icon,
    color: CHANGE_KINDS[kind].color,
    meta: String(changes.length),
    items: changes.map((change) => ({
      id: change.id,
      start: change.at,
      end: change.until,
      kind,
      label: change.title,
      detail: `${change.service}, ${change.who}`,
      error: kind === "incident",
    })),
  };
});

/** A made-up picture for a made-up person: two shapes on a color of their own. */
export function picture(hue: number): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="hsl(${hue} 60% 72%)"/><circle cx="16" cy="13" r="6" fill="hsl(${hue} 45% 38%)"/><path d="M5 32c2-7 6-10 11-10s9 3 11 10z" fill="hsl(${hue} 45% 38%)"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const PEOPLE = {
  rosa: { name: "Rosa Diaz", image: picture(18) },
  kim: { name: "Kim Lee", image: picture(205) },
  sam: { name: "Sam Okafor" },
} as const;

/** How a thread's time draws: work as solid bars, waiting striped, and its moments as points. */
export const THREAD_KINDS = {
  working: { label: "Working", color: "grape", icon: LightningIcon },
  waiting: { label: "Waiting on you", color: "yellow", icon: HourglassIcon, hatched: true },
  commit: { label: "Commit", color: "teal", icon: GitCommitIcon, point: "ring" },
  review: { label: "Review", color: "blue", icon: ChatCircleIcon },
  done: { label: "Done", color: "green", icon: CheckIcon, point: "icon" },
} as const satisfies Record<string, LaneKind>;

export const THREAD_SECTIONS: ReadonlyArray<LaneSection> = [
  { id: "app", label: "app", icon: PackageIcon, color: "plum" },
  { id: "docs", label: "docs", icon: PackageIcon, color: "cyan" },
];

/** A moment `hours` and `minutes` before now. */
const at = (hours: number, minutes = 0) => NOW - hours * HOUR - minutes * MINUTE;

/** A made-up team's agent threads by project, coordinators over their workers. */
export const THREAD_LANES: ReadonlyArray<EventLane> = [
  {
    id: "t1",
    label: "Move search to fate",
    section: "app",
    model: { label: "Coordinator", icon: SparkleIcon, color: "violet" },
    owner: PEOPLE.rosa,
    meta: "3",
    items: [
      { id: "t1-a", start: at(5, 40), end: at(4, 10), kind: "working", label: "Planning the move" },
      { id: "t1-b", start: at(4, 10), end: at(3, 30), kind: "waiting", label: "Waiting on Rosa" },
      { id: "t1-r", start: at(3, 32), kind: "review", label: "Plan approved", person: PEOPLE.rosa },
      {
        id: "t1-c",
        start: at(3, 30),
        end: at(0, 40),
        kind: "working",
        label: "Coordinating 2 workers",
      },
      { id: "t1-d", start: at(0, 30), kind: "done", label: "Merged" },
    ],
  },
  {
    id: "t1-w1",
    label: "Search routes",
    section: "app",
    group: "t1",
    model: { label: "Worker", icon: RobotIcon, color: "grape" },
    items: [
      { id: "w1-a", start: at(3, 20), end: at(2, 0), kind: "working", label: "Rewriting routes" },
      { id: "w1-c1", start: at(2, 5), kind: "commit", label: "Routes read from fate" },
      { id: "w1-b", start: at(1, 50), end: at(1, 0), kind: "working", label: "Fixing tests" },
      { id: "w1-c2", start: at(1, 2), kind: "commit", label: "Tests pass" },
    ],
  },
  {
    id: "t1-w2",
    label: "Search views",
    section: "app",
    group: "t1",
    model: { label: "Worker", icon: RobotIcon, color: "grape" },
    items: [
      {
        id: "w2-a",
        start: at(3, 10),
        end: at(1, 50),
        kind: "working",
        label: "Views and requests",
      },
      {
        id: "w2-e",
        start: at(2, 20),
        end: at(2, 5),
        kind: "working",
        label: "Type check failed",
        error: true,
      },
      {
        id: "w2-r",
        start: at(1, 45),
        kind: "review",
        label: "Reviewed by Kim",
        person: PEOPLE.kim,
      },
    ],
  },
  {
    id: "t2",
    label: "Rewrite the setup guide",
    section: "docs",
    model: { label: "Coordinator", icon: SparkleIcon, color: "violet" },
    owner: PEOPLE.sam,
    meta: "1",
    items: [
      {
        id: "t2-a",
        start: at(4, 50),
        end: at(2, 20),
        kind: "working",
        label: "Drafting the guide",
      },
      { id: "t2-b", start: at(2, 20), end: at(1, 0), kind: "waiting", label: "Waiting on Sam" },
      {
        id: "t2-r",
        start: at(1, 2),
        kind: "review",
        label: "Sam asked for screenshots",
        person: PEOPLE.sam,
      },
      { id: "t2-c", start: at(1, 0), end: at(0, 10), kind: "working", label: "Adding screenshots" },
    ],
  },
];
