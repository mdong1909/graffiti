import type {
  GraphCommit,
  GraphPerson,
  GraphRef,
} from "@graffiti/charts/commit-graph/commitGraph.ts";

import { picture } from "./eventLanesData.ts";
import { random } from "./percentileBandsData.ts";

export const COMMITS_NOW = Date.UTC(2026, 11, 16, 15, 0);
const MINUTE = 60_000;

/** The made-up team committing; some have photos, the rest show their initials. */
const AUTHORS: readonly [GraphPerson, ...Array<GraphPerson>] = [
  { name: "Rosa Diaz", image: picture(18) },
  { name: "Kim Lee", image: picture(205) },
  { name: "Sam Okafor" },
  { name: "Lena Park", image: picture(140) },
  { name: "Omar Haddad", image: picture(32) },
  { name: "Ines Moreau" },
  { name: "Theo Brandt", image: picture(265) },
  { name: "Priya Raman" },
];

const VERBS: readonly [string, ...Array<string>] = [
  "Fix",
  "Add",
  "Move",
  "Drop",
  "Speed up",
  "Tidy",
  "Rename",
  "Test",
  "Retry",
  "Cache",
];
const THINGS: readonly [string, ...Array<string>] = [
  "upload relay backoff",
  "ledger rounding on refunds",
  "inbox unread counts",
  "the thread log reader",
  "session token refresh",
  "search ranking for files",
  "retry budget in the queue",
  "schema check for invoices",
  "the usage meter’s pace",
  "webhook signature checks",
  "dark mode in the editor",
  "lazy loading for avatars",
];
const FEATURES = [
  "relay-streams",
  "ledger-v2",
  "inbox-snooze",
  "search-files",
  "quiet-hours",
  "usage-pace",
  "token-rotation",
  "invoice-export",
  "editor-tables",
  "queue-priorities",
];

/** A made-up SHA: 40 hex characters from a counter. */
function sha(index: number, next: () => number): string {
  let out = "";
  for (let at = 0; at < 5; at += 1) {
    out += Math.floor(next() * 0xff_ff_ff_ff)
      .toString(16)
      .padStart(8, "0");
  }
  return `${(index % 16).toString(16)}${out.slice(1)}`;
}

interface Branch {
  readonly name: string;
  tip: string;
  commits: number;
}

/**
 * A made-up repository's history, newest first: work on `main`, feature branches that start from
 * it and merge back, a long-running `next` that takes `main` in now and then, and release tags.
 * Built oldest first, so every child follows its parents, then reversed.
 */
export function makeHistory(count: number, seed: number): ReadonlyArray<GraphCommit> {
  const next = random(seed);
  const pick = <T>(items: readonly [T, ...Array<T>]): T =>
    items[Math.floor(next() * items.length)] ?? items[0];
  const made: Array<GraphCommit> = [];
  const refs = new Map<string, Array<GraphRef>>();
  let at = COMMITS_NOW - count * 95 * MINUTE;
  let minor = 0;
  const commit = (parents: ReadonlyArray<string>, message: string): string => {
    const id = sha(made.length, next);
    at += Math.round((20 + next() * 150) * MINUTE);
    made.push({ id, parents, message, author: pick(AUTHORS), at });
    return id;
  };
  const main: Branch = { name: "main", tip: commit([], "Start the repository"), commits: 1 };
  const nextBranch: Branch = { name: "next", tip: commit([main.tip], "Open next"), commits: 1 };
  const features: Array<Branch> = [];
  let featureCount = 0;
  const onMain = () => {
    main.tip = commit([main.tip], `${pick(VERBS)} ${pick(THINGS)}`);
  };
  const onFeature = (feature: Branch | undefined) => {
    if (!feature) {
      onMain();
      return;
    }
    feature.tip = commit([feature.tip], `${pick(VERBS)} ${pick(THINGS)}`);
    feature.commits += 1;
  };
  while (made.length < count) {
    const roll = next();
    const feature = features[Math.floor(next() * features.length)];
    if (roll < 0.1) {
      if (features.length >= 4) {
        onFeature(feature);
        continue;
      }
      const name = `${pick(["rosa", "kim", "sam", "lena", "omar"])}/${FEATURES[featureCount % FEATURES.length]}${
        featureCount >= FEATURES.length ? `-${Math.floor(featureCount / FEATURES.length) + 1}` : ""
      }`;
      featureCount += 1;
      features.push({ name, tip: commit([main.tip], `Start ${name.split("/")[1]}`), commits: 1 });
    } else if (roll < 0.22) {
      if (!feature || feature.commits < 3) {
        onFeature(feature);
        continue;
      }
      main.tip = commit([main.tip, feature.tip], `Merge ${feature.name} into main`);
      features.splice(features.indexOf(feature), 1);
      if (next() < 0.35) {
        minor += 1;
        refs.set(main.tip, [{ name: `v2.${minor}.0`, kind: "tag" }]);
      }
    } else if (roll < 0.245) {
      nextBranch.tip = commit([nextBranch.tip, main.tip], "Merge main into next");
    } else if (roll < 0.29) {
      nextBranch.tip = commit([nextBranch.tip], `${pick(VERBS)} ${pick(THINGS)} on next`);
    } else if (roll < 0.8) {
      onFeature(feature);
    } else {
      onMain();
    }
  }
  // Times run forward from a guess; move them so the newest lands just before now.
  const shift = COMMITS_NOW - 25 * MINUTE - at;
  const addRef = (id: string, ref: GraphRef) => refs.set(id, [...(refs.get(id) ?? []), ref]);
  addRef(main.tip, { name: "main", kind: "head" });
  addRef(main.tip, { name: "origin/main", kind: "remote" });
  addRef(nextBranch.tip, { name: "next", kind: "branch" });
  for (const feature of features) {
    addRef(feature.tip, { name: feature.name, kind: "branch" });
  }
  return made
    .map((each) => ({ ...each, at: each.at + shift, refs: refs.get(each.id) }))
    .toReversed();
}
