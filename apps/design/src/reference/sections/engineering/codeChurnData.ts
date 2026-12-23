import type { ChurnFolder, ChurnPeriod } from "@graffiti/charts/code-churn/CodeChurn.tsx";
import type { TreemapNode } from "@graffiti/charts/treemap/treemap.ts";

import { random } from "./percentileBandsData.ts";

const DAY = 86_400_000;
export const WEEK = 7 * DAY;
export const CHURN_WEEKS = 104;
/** Noon on the Monday two years before the demo’s now, when the first week starts, so it reads as Monday in any zone. */
export const CHURN_START = Date.UTC(2024, 11, 16, 12);

/** Code from before the history starts, then each quarter since. */
export const CHURN_PERIODS: ReadonlyArray<ChurnPeriod> = [
  { id: "before", label: "2024 or before" },
  ...[2025, 2026].flatMap((year) =>
    [1, 2, 3, 4].map((quarter) => ({ id: `${year}-q${quarter}`, label: `${year} Q${quarter}` })),
  ),
];

/** The period a week's changes count in: 0 before the first quarter, then one a quarter. */
function periodOf(week: number): number {
  const at = new Date(CHURN_START + week * WEEK);
  const year = at.getUTCFullYear();
  return year < 2025 ? 0 : 1 + (year - 2025) * 4 + Math.floor(at.getUTCMonth() / 3);
}

interface LeafSeed {
  /** Lines when the history starts. */
  readonly lines: number;
  /** Lines changed in a quiet week. */
  readonly rate: number;
  /** Weeks of a push on it, when it changes several times as much. */
  readonly push?: readonly [from: number, to: number] | undefined;
  /** Weeks before it existed. */
  readonly born?: number | undefined;
  readonly files: ReadonlyArray<string>;
}

/** A made-up product's repository, folder by folder. */
const TREE = {
  "relay/src": {
    upload: {
      lines: 6200,
      rate: 180,
      push: [20, 34],
      files: ["chunks.ts", "upload.ts", "resume.ts", "limits.ts"],
    },
    stream: {
      lines: 0,
      rate: 260,
      push: [52, 70],
      born: 48,
      files: ["stream.ts", "frames.ts", "backpressure.ts"],
    },
    auth: { lines: 4100, rate: 60, files: ["tokens.ts", "session.ts", "rotate.ts"] },
    queue: {
      lines: 3300,
      rate: 110,
      push: [80, 92],
      files: ["queue.ts", "priorities.ts", "retry.ts", "budget.ts"],
    },
  },
  "relay/ledger": {
    invoices: {
      lines: 7400,
      rate: 140,
      push: [10, 22],
      files: ["invoice.ts", "export.ts", "pdf.ts", "schema.ts"],
    },
    refunds: { lines: 2600, rate: 70, files: ["refund.ts", "rounding.ts"] },
    tax: { lines: 5200, rate: 30, files: ["rates.ts", "regions.ts", "vat.ts"] },
  },
  "relay/web": {
    pages: {
      lines: 9800,
      rate: 320,
      push: [60, 78],
      files: ["inbox.tsx", "thread.tsx", "settings.tsx", "usage.tsx", "billing.tsx"],
    },
    ui: { lines: 6900, rate: 150, files: ["Button.tsx", "Table.tsx", "Editor.tsx", "Menu.tsx"] },
    hooks: { lines: 2100, rate: 90, files: ["useThread.ts", "useUsage.ts", "useSnooze.ts"] },
  },
  "relay/tests": {
    unit: {
      lines: 8800,
      rate: 210,
      files: ["upload.test.ts", "ledger.test.ts", "queue.test.ts", "auth.test.ts"],
    },
    e2e: {
      lines: 3100,
      rate: 80,
      push: [62, 80],
      files: ["inbox.spec.ts", "billing.spec.ts", "upload.spec.ts"],
    },
  },
  "relay/docs": {
    guides: { lines: 4300, rate: 40, files: ["setup.md", "deploys.md", "limits.md"] },
  },
} satisfies Record<string, Record<string, LeafSeed>>;

/** A leaf folder's weeks. */
interface LeafWeeks {
  readonly churn: Array<number>;
  readonly age: Array<Array<number>>;
}

/** A leaf folder's weeks: lines changed, and lines by the period they were last changed in. */
function simulate(seed: LeafSeed, next: () => number): LeafWeeks {
  const cohorts = Array.from({ length: CHURN_PERIODS.length }, () => 0);
  cohorts[0] = seed.lines;
  const churn: Array<number> = [];
  const age: Array<Array<number>> = [];
  for (let week = 0; week < CHURN_WEEKS; week += 1) {
    const alive = week >= (seed.born ?? 0);
    const pushing = seed.push && week >= seed.push[0] && week <= seed.push[1];
    // Quiet over the year-end weeks.
    const holiday = [0, 1, 2, 52, 53, 54, 103].includes(week) ? 0.35 : 1;
    const changed = alive
      ? Math.round(seed.rate * (pushing ? 3.2 : 1) * holiday * (0.55 + next() * 0.9))
      : 0;
    churn.push(changed);
    const total = cohorts.reduce((sum, value) => sum + value, 0);
    // Most changed lines rewrite old ones; the rest are new.
    const rewritten = Math.min(total, Math.round(changed * 0.6));
    if (total > 0) {
      cohorts.forEach((value, period) => {
        cohorts[period] = Math.max(0, value - (rewritten * value) / total);
      });
    }
    const period = periodOf(week);
    cohorts[period] = (cohorts[period] ?? 0) + rewritten + Math.round(changed * 0.3);
    age.push(cohorts.map((value) => Math.round(value)));
  }
  return { churn, age };
}

/** How much of a folder changed in the last twelve weeks, as the treemap's steps. */
export const RECENCY_STEPS = [
  "None",
  "Under 5%",
  "Under 10%",
  "Under 20%",
  "Under 40%",
  "40% or more",
];

function recencyStep(share: number): number {
  const limits = [0, 0.05, 0.1, 0.2, 0.4];
  const step = limits.findLastIndex((limit) => share > limit);
  return step + 1;
}

/** The repository as the churn chart and the treemap each read it. */
interface MadeUpRepo {
  readonly root: ChurnFolder;
  readonly treemap: TreemapNode;
}

function makeRepo(): MadeUpRepo {
  const next = random(17);
  const groups = Object.entries(TREE).map(([path, leaves]) => {
    const leafFolders = Object.entries(leaves).map(([name, seed]) => {
      const id = `${path}/${name}`;
      const weeks = simulate(seed, next);
      const lines = (weeks.age.at(-1) ?? []).reduce((sum, value) => sum + value, 0);
      const recent = weeks.churn.slice(-12).reduce((sum, value) => sum + value, 0);
      const shares = seed.files.map(() => 0.4 + next());
      const shareTotal = shares.reduce((sum, value) => sum + value, 0);
      const files: Array<TreemapNode> = seed.files.map((file, index) => ({
        id: `${id}/${file}`,
        name: file,
        size: Math.max(40, Math.round((lines * (shares[index] ?? 1)) / shareTotal)),
        color: { step: recencyStep((recent / Math.max(1, lines)) * (0.6 + next() * 0.8)) },
      }));
      return {
        folder: { id, name, churn: weeks.churn, age: weeks.age } satisfies ChurnFolder,
        tree: { id, name, children: files } satisfies TreemapNode,
      };
    });
    const name = path.split("/").at(-1) ?? path;
    return {
      folder: {
        id: path,
        name,
        children: leafFolders.map((leaf) => leaf.folder),
      } satisfies ChurnFolder,
      tree: {
        id: path,
        name,
        children: leafFolders.map((leaf) => leaf.tree),
      } satisfies TreemapNode,
    };
  });
  return {
    root: { id: "relay", name: "relay", children: groups.map((group) => group.folder) },
    treemap: { id: "relay", name: "relay", children: groups.map((group) => group.tree) },
  };
}

const REPO = makeRepo();

/** The made-up repository's folders, measured week by week. */
export const CHURN_ROOT: ChurnFolder = REPO.root;

/** The same repository's files, sized by lines and hotter where they changed lately. */
export const CHURN_TREEMAP: TreemapNode = REPO.treemap;
