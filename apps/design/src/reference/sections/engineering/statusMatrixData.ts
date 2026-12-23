import type {
  StatusCell,
  StatusColumn,
  MatrixCellState,
} from "@graffiti/charts/status-matrix/StatusMatrix.tsx";

// A made-up fleet: 40 services in 300 locations, with storage trouble in Europe, and a made-up
// team's hosts by project. Every number comes from a seeded random, so the demo draws the same
// grid each time.

/** When the demo's numbers were read: 3 PM UTC on December 16, 2026. */
export const NOW = Date.UTC(2026, 11, 16, 15);
const MINUTE = 60_000;

/** A seeded random from 0 to 1 (mulberry32), so the made-up grid is the same every load. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const SERVICES = [
  "threads",
  "sessions",
  "relay",
  "storage",
  "auth",
  "search",
  "billing",
  "notify",
  "uploads",
  "realtime",
  "queues",
  "cron",
  "mailer",
  "avatars",
  "previews",
  "exports",
  "imports",
  "webhooks",
  "metrics",
  "logs",
  "traces",
  "alerts",
  "flags",
  "config",
  "secrets",
  "dns",
  "edge",
  "images",
  "video",
  "payments",
  "ledger",
  "limits",
  "gateway",
  "router",
  "cache",
  "kv",
  "sql",
  "blobs",
  "workers",
  "pages",
].map((id) => ({ id, label: id }));

const REGIONS = [
  { id: "eu", label: "Europe", count: 80 },
  { id: "na", label: "North America", count: 70 },
  { id: "ap", label: "Asia Pacific", count: 80 },
  { id: "sa", label: "South America", count: 30 },
  { id: "af", label: "Africa", count: 20 },
  { id: "oc", label: "Oceania", count: 20 },
] as const;

export const LOCATIONS: ReadonlyArray<StatusColumn> = REGIONS.flatMap((region) =>
  Array.from({ length: region.count }, (_, index) => ({
    id: `${region.id}-${index + 1}`,
    label: `${region.id}-${index + 1}`,
    group: region.label,
  })),
);

export const FLEET_STATES = {
  ok: { label: "Healthy", paint: "ok", rank: 0, quiet: true },
  slow: { label: "Degraded", paint: "slow", rank: 2 },
  failing: { label: "Failing", paint: "failing", rank: 3 },
  idle: { label: "Not deployed", paint: "idle", rank: 0 },
} as const satisfies Readonly<Record<string, MatrixCellState>>;

/** A service in a location: its share of failed requests, its p99, and its traffic. */
export interface FleetCell extends StatusCell {
  readonly state: keyof typeof FLEET_STATES;
  /** Share of requests that failed, from 0 to 1. */
  readonly errors?: number | undefined;
  /** p99 latency, in milliseconds. */
  readonly latency?: number | undefined;
  readonly requests?: number | undefined;
}

function between(id: string, region: string, from: number, to: number): boolean {
  const [prefix, number] = id.split("-");
  const n = Number(number);
  return prefix === region && n >= from && n <= to;
}

function fleetCell(service: string, location: StatusColumn, rand: () => number): FleetCell {
  const region = location.id.split("-")[0] ?? "";
  if ((service === "billing" || service === "payments") && (region === "af" || region === "sa")) {
    return { state: "idle" };
  }
  let errors = 0.0004 * (0.5 + rand());
  let latency = 150 + rand() * 90;
  if (service === "storage" && between(location.id, "eu", 10, 24)) {
    latency = 720 + rand() * 200;
    errors = 0.005;
  }
  if ((service === "storage" || service === "threads") && between(location.id, "eu", 15, 18)) {
    latency = 2200 + rand() * 600;
    errors = service === "storage" ? 0.05 + rand() * 0.04 : 0.012;
  }
  if (service === "relay" && between(location.id, "na", 50, 58)) {
    latency = 640 + rand() * 120;
  }
  if (service === "search" && region === "oc" && rand() < 0.45) {
    latency = 560 + rand() * 300;
  }
  if (service === "realtime" && location.id === "ap-33") {
    errors = 0.08;
    latency = 3100;
  }
  if (rand() < 0.005) {
    latency = 600 + rand() * 300;
  }
  const state =
    errors > 0.02 || latency > 1500 ? "failing" : errors > 0.003 || latency > 500 ? "slow" : "ok";
  return {
    state,
    errors,
    latency,
    requests: Math.round(400 + rand() * 2600),
    // Healthy cells darken as their errors rise toward the degraded line.
    amount: Math.min(1, errors / 0.002),
  };
}

export const FLEET: ReadonlyArray<ReadonlyArray<FleetCell>> = (() => {
  const rand = random(17);
  return SERVICES.map((service) =>
    LOCATIONS.map((location) => fleetCell(service.id, location, rand)),
  );
})();

/** A cell's p99 every 5 minutes over the last six hours, ending at its p99 now. */
export function latencySeries(cell: FleetCell, seed: number): Array<number> {
  const rand = random(seed);
  const now = cell.latency ?? 180;
  const points: Array<number> = [];
  for (let step = 0; step <= 72; step += 1) {
    // Trouble starts about an hour ago; before then the cell sat near a healthy p99.
    const level = step < 60 ? Math.min(now, 160 + rand() * 60) : now;
    points.push(level * (0.9 + rand() * 0.2));
  }
  points[72] = now;
  return points;
}

/** The last deploy of some services, for a cell's detail. */
export const LAST_DEPLOYS = {
  storage: { title: "storage v412", at: NOW - 64 * MINUTE },
  threads: { title: "threads v1.9", at: NOW - 3 * 60 * MINUTE },
  relay: { title: "relay rollback to v88", at: NOW - 41 * MINUTE },
  realtime: { title: "realtime v230", at: NOW - 5 * 60 * MINUTE },
} as const satisfies Readonly<Record<string, { readonly title: string; readonly at: number }>>;

/** A service's last deploy in the last six hours, if it had one. */
export function lastDeploy(
  service: string,
): { readonly title: string; readonly at: number } | undefined {
  return Object.entries(LAST_DEPLOYS).find(([id]) => id === service)?.[1];
}

export const HOSTS = [
  "rosa-mbp",
  "kim-studio",
  "ana-air",
  "sam-mbp-14",
  "lena-mini",
  "dev-mac-03",
  "omar-mbp",
  "jo-air",
  "build-mini-1",
  "build-mini-2",
].map((id) => ({ id, label: id }));

export const PROJECTS: ReadonlyArray<StatusColumn> = [
  "graffiti",
  "bastion",
  "void",
  "docs",
  "billing-api",
  "mobile",
  "infra",
  "design-system",
].map((id) => ({ id, label: id, group: "Projects" }));

export const THREAD_STATES = {
  failed: { label: "Failed", paint: "error", rank: 3 },
  waiting: { label: "Waiting on you", paint: "slow", rank: 2 },
  busy: { label: "Busy", paint: { color: "blue" }, rank: 1 },
  idle: { label: "Idle", paint: "idle", rank: 0 },
  none: { label: "No threads", paint: "empty", rank: 0 },
} as const satisfies Readonly<Record<string, MatrixCellState>>;

/** A host's threads in a project, as the state that needs the most attention. */
export interface HostCell extends StatusCell {
  readonly state: keyof typeof THREAD_STATES;
  readonly threads: number;
}

export const HOST_CELLS: ReadonlyArray<ReadonlyArray<HostCell>> = (() => {
  const rand = random(29);
  return HOSTS.map(() =>
    PROJECTS.map((): HostCell => {
      const roll = rand();
      const state =
        roll < 0.3
          ? "none"
          : roll < 0.55
            ? "idle"
            : roll < 0.82
              ? "busy"
              : roll < 0.95
                ? "waiting"
                : "failed";
      return { state, threads: state === "none" ? 0 : 1 + Math.floor(rand() * 5) };
    }),
  );
})();
