import type { DsmDependency, DsmModule } from "@graffiti/charts/dependency-matrix/dsm.ts";

import { random } from "./linesAndAreasData.ts";

/** A folder in the made-up repository: its name, its layer, and its modules' names. */
interface MadeUpFolder {
  readonly name: string;
  readonly layer: number;
  readonly modules: ReadonlyArray<string>;
}

/** The modules and dependencies of a made-up repository. */
export interface MadeUpGraph {
  readonly modules: ReadonlyArray<DsmModule>;
  readonly dependencies: ReadonlyArray<DsmDependency>;
}

/** A module in one of the folders `below`, picked at random; null when there are none. */
function pickBelow(below: ReadonlyArray<MadeUpFolder>, roll: () => number): string | null {
  const other = below[Math.floor(roll() * below.length)];
  return other ? `${other.name}/${other.modules[Math.floor(roll() * other.modules.length)]}` : null;
}

/**
 * Modules that mostly depend on folders in lower layers and on earlier modules in their own
 * folder, as a tidy codebase does, plus `extra` dependencies that break the layering. `tools`
 * are modules nothing depends on, which depend only on what `extra` says.
 */
function makeGraph(
  folders: ReadonlyArray<MadeUpFolder>,
  seed: number,
  extra: ReadonlyArray<readonly [string, string, number]>,
  tools: ReadonlyArray<string>,
): MadeUpGraph {
  const roll = random(seed);
  const modules = [
    ...folders.flatMap((folder) =>
      folder.modules.map((name) => ({
        id: `${folder.name}/${name}`,
        label: name,
        group: folder.name,
      })),
    ),
    ...tools.map((id) => ({
      id,
      label: id.slice(id.indexOf("/") + 1),
      group: id.slice(0, id.indexOf("/")),
    })),
  ];
  const found = new Map<string, number>();
  for (const folder of folders) {
    const below = folders.filter((other) => other.layer < folder.layer);
    folder.modules.forEach((name, index) => {
      const from = `${folder.name}/${name}`;
      const wanted = 1 + Math.floor(roll() * 5);
      for (let pick = 0; pick < wanted; pick++) {
        const inside = index > 0 && (below.length === 0 || roll() < 0.35);
        const target = inside
          ? `${folder.name}/${folder.modules[Math.floor(roll() * index)]}`
          : pickBelow(below, roll);
        if (target && target !== from) {
          found.set(`${from} ${target}`, 1 + Math.floor(roll() ** 3 * 40));
        }
      }
    });
  }
  for (const [from, to, count] of extra) {
    found.set(`${from} ${to}`, count);
  }
  const dependencies = [...found].map(([key, count]) => {
    const [from = "", to = ""] = key.split(" ");
    return { from, to, count };
  });
  return { modules, dependencies };
}

/** About forty modules in six folders, with two cycles and a folder that reaches up. */
export const RELAY_GRAPH = makeGraph(
  [
    { name: "util", layer: 0, modules: ["clock", "config", "errors", "ids", "log", "retry"] },
    { name: "money", layer: 1, modules: ["currency", "decimal", "round", "rates"] },
    {
      name: "ledger",
      layer: 2,
      modules: ["entry", "store", "limits", "settle", "refunds", "audit", "export"],
    },
    {
      name: "upload",
      layer: 2,
      modules: ["chunker", "checksum", "resume", "quotas", "storage", "scanner"],
    },
    {
      name: "api",
      layer: 3,
      modules: ["auth", "tokens", "schema", "payments", "uploads", "webhooks", "telemetry"],
    },
    {
      name: "web",
      layer: 4,
      modules: ["routes", "session", "pages", "forms", "assets", "errors", "search", "admin"],
    },
  ],
  11,
  [
    // A cycle inside ledger: settling checks limits, and limits settles what's over.
    ["ledger/settle", "ledger/limits", 6],
    ["ledger/limits", "ledger/settle", 2],
    // A cycle across folders: the API's auth reads the web session, which mints API tokens.
    ["api/auth", "web/session", 3],
    ["web/session", "api/tokens", 5],
    ["api/tokens", "api/auth", 8],
    // A debugging tool in util reaching up into the API: upward between folders, but no cycle,
    // since nothing depends on the tool.
    ["util/inspect", "api/telemetry", 2],
    ["util/inspect", "util/log", 3],
  ],
  ["util/inspect"],
);

const LARGE_FOLDERS: ReadonlyArray<MadeUpFolder> = [
  {
    name: "base",
    layer: 0,
    words: [
      "arrays",
      "bytes",
      "clock",
      "config",
      "errors",
      "hash",
      "ids",
      "json",
      "log",
      "maps",
      "retry",
      "strings",
      "text",
      "url",
    ],
  },
  {
    name: "crypto",
    layer: 1,
    words: ["aes", "keys", "random", "sign", "verify", "certs", "jwt", "hmac"],
  },
  {
    name: "storage",
    layer: 1,
    words: [
      "blobs",
      "cache",
      "kv",
      "locks",
      "queue",
      "rows",
      "sql",
      "tables",
      "migrate",
      "backup",
      "shards",
      "index",
    ],
  },
  {
    name: "money",
    layer: 2,
    words: ["currency", "decimal", "round", "rates", "tax", "fx", "invoice", "receipts"],
  },
  {
    name: "ledger",
    layer: 3,
    words: [
      "entry",
      "store",
      "limits",
      "settle",
      "refunds",
      "audit",
      "export",
      "holds",
      "payouts",
      "balances",
      "disputes",
      "reports",
    ],
  },
  {
    name: "upload",
    layer: 3,
    words: [
      "chunker",
      "checksum",
      "resume",
      "quotas",
      "storage",
      "scanner",
      "thumbs",
      "mime",
      "virus",
      "parts",
    ],
  },
  {
    name: "search",
    layer: 3,
    words: ["tokens", "stems", "ranker", "facets", "indexer", "query", "suggest", "synonyms"],
  },
  {
    name: "api",
    layer: 4,
    words: [
      "auth",
      "tokens",
      "schema",
      "payments",
      "uploads",
      "webhooks",
      "telemetry",
      "limits",
      "graphql",
      "rest",
      "errors",
      "batch",
      "events",
      "billing",
    ],
  },
  {
    name: "jobs",
    layer: 4,
    words: [
      "scheduler",
      "worker",
      "cron",
      "dead-letter",
      "backfill",
      "reindex",
      "nightly",
      "emails",
    ],
  },
  {
    name: "web",
    layer: 5,
    words: [
      "routes",
      "session",
      "pages",
      "forms",
      "assets",
      "errors",
      "search",
      "admin",
      "settings",
      "billing",
      "onboarding",
      "help",
      "layout",
      "nav",
      "theme",
      "toasts",
    ],
  },
].map(({ name, layer, words }) => ({ name, layer, modules: words }));

/** About 110 modules in ten folders, for a matrix that starts with most folders collapsed. */
export const LARGE_GRAPH = makeGraph(
  LARGE_FOLDERS,
  29,
  [
    ["ledger/settle", "ledger/limits", 6],
    ["ledger/limits", "ledger/settle", 2],
    ["api/auth", "web/session", 3],
    ["web/session", "api/tokens", 5],
    ["api/tokens", "api/auth", 8],
    ["storage/cache", "jobs/worker", 2],
    ["jobs/worker", "storage/queue", 14],
    ["storage/queue", "storage/cache", 4],
    ["base/inspect", "api/telemetry", 2],
    ["base/inspect", "base/log", 3],
  ],
  ["base/inspect"],
);

/** The large graph's folders, all but the two the demo opens. */
export const LARGE_COLLAPSED = LARGE_FOLDERS.flatMap((folder) =>
  folder.name === "ledger" || folder.name === "api" ? [] : [folder.name],
);
