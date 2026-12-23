import { z } from "zod";

import { inZone, normalizeZones, parseLink, registrableDomain } from "./link.ts";
import type { ChangedHands, ReviewFinding } from "./types.ts";

/** What one request to a link found. Only headers are read; the body is never downloaded. */
export interface LinkProbe {
  /** When it was made, in milliseconds. */
  at: number;
  /** It answered as a live site does: a page, a redirect, or a sign-in wall. */
  ok: boolean;
  /** The HTTP status, or null when nothing answered. */
  status: number | null;
  /** Where a redirect pointed, as a host. */
  location: string | null;
  /**
   * Whether a redirect pointed anywhere but https. Set on every redirect; missing on answers that
   * aren't redirects and on redirects recorded before it was kept.
   */
  insecure?: boolean | undefined;
  /** The Cloudflare Access team whose login a redirect went to (`cloudflare-security`). */
  accessTeam: string | null;
  /** Why nothing usable came back: `timeout`, `network`, or a status like `404`. */
  error: string | null;
}

export interface ProbeOptions {
  fetch: typeof fetch;
  now: number;
  timeoutMs?: number | undefined;
}

const ACCESS_ZONE = "cloudflareaccess.com";

function accessTeamOf(host: string): string | null {
  if (!inZone(host, ACCESS_ZONE) || host === ACCESS_ZONE) {
    return null;
  }
  return (
    host
      .slice(0, -ACCESS_ZONE.length - 1)
      .split(".")
      .at(-1) ?? null
  );
}

/**
 * Classifies a response to a link. 2xx answers; a redirect answers and records where it goes;
 * 401 and 403 answer too, since most internal apps sit behind a sign-in. 404, 410 and 5xx fail.
 */
export function classifyResponse(
  { status, headers }: { status: number; headers: Headers },
  base: string,
  at: number,
): LinkProbe {
  if (status >= 300 && status < 400) {
    const target = headers.get("location");
    let location: string | null = null;
    let insecure = false;
    if (target) {
      try {
        const url = new URL(target, base);
        location = url.hostname.toLowerCase().replace(/\.$/, "");
        insecure = url.protocol !== "https:";
      } catch {
        location = null;
      }
    }
    const probe: LinkProbe = {
      at,
      ok: true,
      status,
      location,
      accessTeam: location ? accessTeamOf(location) : null,
      error: null,
      insecure,
    };
    return probe;
  }
  const ok = (status >= 200 && status < 300) || status === 401 || status === 403;
  return { at, ok, status, location: null, accessTeam: null, error: ok ? null : String(status) };
}

/** A probe, and the headers it answered with, for checks that read them (`embeddability`). */
export interface FetchedLink {
  probe: LinkProbe;
  /** Null when nothing answered. */
  headers: Headers | null;
}

/**
 * Requests a link once, without credentials and without following redirects, and reports what
 * answered along with its headers. Links that don't parse are never fetched.
 */
export async function fetchLink(
  url: string,
  { fetch, now, timeoutMs = 5000 }: ProbeOptions,
): Promise<FetchedLink> {
  const parsed = parseLink(url);
  if (!parsed.ok) {
    return {
      probe: {
        at: now,
        ok: false,
        status: null,
        location: null,
        accessTeam: null,
        error: "invalid",
      },
      headers: null,
    };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(parsed.link.url, {
      method: "GET",
      redirect: "manual",
      credentials: "omit",
      signal: controller.signal,
      headers: { accept: "text/html" },
    });
    await response.body?.cancel();
    return { probe: classifyResponse(response, parsed.link.url, now), headers: response.headers };
  } catch {
    return {
      probe: {
        at: now,
        ok: false,
        status: null,
        location: null,
        accessTeam: null,
        error: controller.signal.aborted ? "timeout" : "network",
      },
      headers: null,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** `fetchLink`'s probe alone. */
export async function probeLink(url: string, options: ProbeOptions): Promise<LinkProbe> {
  return (await fetchLink(url, options)).probe;
}

/** The check a submission shows: whether its link answered. */
export function livenessCheck(probe: LinkProbe): ReviewFinding {
  if (probe.ok) {
    return {
      id: "liveness",
      level: "pass",
      found: {
        code: "reachable",
        accessTeam: probe.accessTeam,
        signIn: probe.status === 401 || probe.status === 403,
      },
    };
  }
  return {
    id: "liveness",
    level: "fail",
    found: { code: "unreachable", error: probe.error },
  };
}

/**
 * Where a listed link stands after its checks:
 *
 * - `ok`: answering.
 * - `failing`: stopped answering recently; still listed as it was.
 * - `broken`: failing for days; marked as broken where it's listed.
 * - `dead`: failing for a month; hidden until someone fixes the link.
 */
export type LinkStatus = "ok" | "failing" | "broken" | "dead";

export interface LinkHealth {
  status: LinkStatus;
  /** When it started failing, in milliseconds. */
  failingSince: number | null;
  /** The last probe that answered, to compare the next one against. */
  lastGood: LinkProbe | null;
}

export interface HealthOptions {
  brokenAfterDays?: number | undefined;
  hideAfterDays?: number | undefined;
  /** How long nothing must answer before a host answering again counts as changed hands. */
  silentDays?: number | undefined;
  /**
   * Domains the company owns: on one, a redirect anywhere on the same registered domain stays on
   * the site. Anywhere else, only a redirect under the link's own host does, since a shared
   * domain (`herokuapp.com`, `trycloudflare.com`) is many people's.
   */
  companyZones?: ReadonlyArray<string> | undefined;
  /** Hosting where each name is a site of its own, so a redirect elsewhere on it leaves the site. */
  openHosting?: ReadonlyArray<string> | undefined;
}

/** `ChangedHands` as a schema, for events that store it. */
export const changedHandsSchema: z.ZodType<ChangedHands> = z.discriminatedUnion("why", [
  z.object({ why: z.literal("answers-again") }),
  z.object({ why: z.literal("back-from-hidden") }),
  z.object({ why: z.literal("access-moved"), from: z.string(), to: z.string() }),
  z.object({ why: z.literal("access-dropped"), from: z.string() }),
  z.object({ why: z.literal("redirects"), location: z.string(), insecure: z.boolean() }),
]);

export interface HealthUpdate {
  health: LinkHealth;
  /**
   * Why the site may now belong to someone else, when it may: the entry goes back to review.
   * Set when a link that sent people to one Access team's login sends them to another's, when a
   * redirect that stayed on the site now leaves it, or when a host nothing answered at for days
   * answers again.
   */
  changedHands: ChangedHands | null;
}

const DAY = 24 * 60 * 60 * 1000;

export const NEW_LINK_HEALTH: LinkHealth = { status: "ok", failingSince: null, lastGood: null };

function changedHands(
  previous: LinkHealth,
  probe: LinkProbe,
  host: string,
  {
    silentDays,
    companyZones,
    openHosting,
  }: {
    silentDays: number;
    companyZones: ReadonlyArray<string>;
    openHosting: ReadonlyArray<string>;
  },
): ChangedHands | null {
  const last = previous.lastGood;
  if (
    previous.failingSince !== null &&
    probe.at - previous.failingSince >= silentDays * DAY &&
    previous.status !== "ok"
  ) {
    return { why: "answers-again" };
  }
  if (!last) {
    return null;
  }
  if (last.accessTeam && probe.accessTeam && last.accessTeam !== probe.accessTeam) {
    return { why: "access-moved", from: last.accessTeam, to: probe.accessTeam };
  }
  if (last.accessTeam && !probe.accessTeam) {
    return { why: "access-dropped", from: last.accessTeam };
  }
  // A redirect stays on the site when it goes under the link's host, or, on a company domain,
  // elsewhere on the domain it's registered under; and only over https. A redirect recorded
  // before the scheme was kept says nothing about it, so neither side's scheme counts then.
  const site = companyZones.some((zone) => inZone(host, zone))
    ? registrableDomain(host, openHosting)
    : null;
  const schemeKnown = last.location === null || last.insecure !== undefined;
  const stayed = ({ location, insecure }: LinkProbe) =>
    location === null ||
    (!(schemeKnown && insecure) &&
      (inZone(location, host) ||
        (site !== null && registrableDomain(location, openHosting) === site)));
  // `stayed` holds for no redirect, so the location check only tells TypeScript there is one.
  if (probe.location !== null && stayed(last) && !stayed(probe) && !probe.accessTeam) {
    return {
      why: "redirects",
      location: probe.location,
      insecure: schemeKnown && probe.insecure === true,
    };
  }
  return null;
}

/** Folds one probe into a link's health, and says when it looks like the site changed hands. */
export function nextLinkHealth(
  previous: LinkHealth,
  probe: LinkProbe,
  host: string,
  {
    brokenAfterDays = 3,
    hideAfterDays = 30,
    silentDays = 3,
    companyZones = [],
    openHosting = [],
  }: HealthOptions = {},
): HealthUpdate {
  if (probe.ok) {
    return {
      health: { status: "ok", failingSince: null, lastGood: probe },
      changedHands: changedHands(previous, probe, host, {
        silentDays,
        companyZones: normalizeZones(companyZones),
        openHosting: normalizeZones(openHosting),
      }),
    };
  }
  const failingSince = previous.failingSince ?? probe.at;
  const days = (probe.at - failingSince) / DAY;
  const status: LinkStatus =
    days >= hideAfterDays ? "dead" : days >= brokenAfterDays ? "broken" : "failing";
  return { health: { status, failingSince, lastGood: previous.lastGood }, changedHands: null };
}
