import type { ChartColor } from "@graffiti/charts/core/paint.ts";
// Made-up data for the distribution charts: one service's request latency per route and per
// release, shared by every chart on the page so the same numbers can be read in each shape.
import type { DistributionGroup } from "@graffiti/charts/distribution/distribution.ts";

import { random } from "./linesAndAreasData.ts";

/** A route's latency: a log-normal body, with an optional second mode and a slow tail. */
interface RouteShape {
  readonly id: string;
  readonly label: string;
  readonly color: ChartColor;
  /** Requests in one release. */
  readonly count: number;
  readonly median: number;
  readonly spread: number;
  /** A second mode (cache misses, cold starts), its share and median. */
  readonly second?: { readonly share: number; readonly median: number; readonly spread: number };
}

export const RELEASES = ["4.11", "4.12", "4.13", "4.14"] as const;
export type Release = (typeof RELEASES)[number];

const RELEASE_COLORS: Record<Release, ChartColor> = {
  "4.11": "gray",
  "4.12": "violet",
  "4.13": "blue",
  "4.14": "orange",
};

/** Each route as it ran in a release: 4.14 slowed search's cache misses and sped up turns. */
function routes(release: Release): ReadonlyArray<RouteShape> {
  const step = RELEASES.indexOf(release);
  return [
    {
      id: "route:threads",
      label: "GET /threads",
      color: "grape",
      count: 6000,
      median: 44 - step * 2,
      spread: 0.42,
    },
    {
      id: "route:thread",
      label: "GET /threads/:id",
      color: "orange",
      count: 4200,
      median: 66,
      spread: 0.5,
      second: { share: 0.06, median: 380, spread: 0.4 },
    },
    {
      id: "route:turns",
      label: "POST /threads/:id/turns",
      color: "blue",
      count: 1500,
      median: [460, 430, 410, 310][step] ?? 410,
      spread: 0.55,
    },
    {
      id: "route:search",
      label: "GET /search",
      color: "teal",
      count: 3200,
      median: 14,
      spread: 0.35,
      second: {
        share: release === "4.14" ? 0.68 : 0.5,
        median: release === "4.14" ? 230 : 150,
        spread: 0.45,
      },
    },
    {
      id: "route:files",
      label: "GET /files/:path",
      color: "violet",
      count: 5000,
      median: 21,
      spread: 0.6,
      second: { share: 0.03, median: 900, spread: 0.5 },
    },
    {
      id: "route:uploads",
      label: "POST /uploads",
      color: "cyan",
      count: 700,
      median: 820,
      spread: 0.38,
    },
  ];
}

/** `count` durations drawn from a route's shape, the same every time for the same seed. */
function sample(shape: RouteShape, seed: number, slower = 1): Array<number> {
  const rand = random(seed);
  const normal = () => {
    // Box–Muller, from two uniform draws.
    const u = Math.max(rand(), 1e-12);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  };
  return Array.from({ length: shape.count }, () => {
    const second = shape.second && rand() < shape.second.share ? shape.second : null;
    const median = (second?.median ?? shape.median) * slower;
    const spread = second?.spread ?? shape.spread;
    return Math.round(median * Math.exp(spread * normal()) * 100) / 100;
  });
}

const BY_RELEASE = new Map(
  RELEASES.map((release, step) => [
    release,
    routes(release).map((shape, index) => ({
      shape,
      values: sample(shape, 101 + step * 17 + index),
    })),
  ]),
);

function valuesOf(release: Release, route: string): ReadonlyArray<number> {
  return BY_RELEASE.get(release)?.find((each) => each.shape.id === route)?.values ?? [];
}

/** Every route in a release, each with the release before it as `before`, for a split violin. */
export function routeGroups(release: Release): ReadonlyArray<DistributionGroup> {
  const previous = RELEASES[RELEASES.indexOf(release) - 1];
  return (BY_RELEASE.get(release) ?? []).map(({ shape, values }) => ({
    id: shape.id,
    label: shape.label,
    color: shape.color,
    values,
    before: previous ? valuesOf(previous, shape.id) : undefined,
  }));
}

/** One route across every release, oldest first. */
export function releaseGroups(route: string): ReadonlyArray<DistributionGroup> {
  return RELEASES.map((release) => ({
    id: `release:${release}`,
    label: release,
    color: RELEASE_COLORS[release],
    values: valuesOf(release, route),
  }));
}

/** The route the page reads closely: search, whose cache misses slowed in 4.14. */
export const SEARCH = "route:search";
export const LATEST: Release = "4.14";

const HOUR = 3_600_000;

/**
 * Listing threads every two hours over a day, from `start`: quick overnight, slower through the
 * working day as the busiest accounts list long histories.
 */
export function hourlyGroups(start: number): Array<DistributionGroup & { readonly at: number }> {
  const shape = routes(LATEST)[0];
  return Array.from({ length: 12 }, (_, slot) => {
    const at = start + slot * 2 * HOUR;
    const load = Math.max(0, Math.sin(((slot - 3) / 12) * Math.PI * 1.4));
    return {
      id: `hour:${slot}`,
      label: String(slot),
      at,
      values: shape
        ? sample(
            {
              ...shape,
              count: Math.round(1200 + load * 3800),
              spread: 0.36 + load * 0.22,
              second: { share: 0.04 + load * 0.1, median: 260, spread: 0.4 },
            },
            900 + slot,
            1 + load * 0.35,
          )
        : [],
    };
  });
}
