import { inZone, normalizeZones, parseLink } from "./link.ts";

/*
 * Lists of sites an admin allows an app to reach, like Link preview domains: each entry a host
 * name (`example.com`, that host alone) or a leading wildcard (`*.example.com`, every host under
 * it, not example.com itself). Hosts are checked the way a submitted link is (`parseLink`): no
 * IP addresses, no local names, no ports. A wildcard can't cover a public suffix (`*.co.uk`) or
 * public hosting (`*.workers.dev`), where anyone could publish a site it lets through. Nothing
 * here fetches.
 */

export interface HostPattern {
  host: string;
  /** Matches hosts under `host` rather than `host` itself. */
  subdomains: boolean;
}

export type HostPatternResult = { ok: true; pattern: HostPattern } | { ok: false; problem: string };

/**
 * Public hosting where anyone on the internet can get a name. A wildcard over one, or over a zone
 * that holds one, covers sites anyone can publish. Apps add their own with `openHosting`.
 */
export const PUBLIC_HOSTING_ZONES: ReadonlyArray<string> = [
  "workers.dev",
  "pages.dev",
  "r2.dev",
  "trycloudflare.com",
  "github.io",
  "githubusercontent.com",
  "gitlab.io",
  "vercel.app",
  "netlify.app",
  "web.app",
  "firebaseapp.com",
  "appspot.com",
  "herokuapp.com",
  "onrender.com",
  "fly.dev",
  "azurewebsites.net",
  "cloudfront.net",
  "amazonaws.com",
  "blogspot.com",
  "wordpress.com",
  "glitch.me",
  "ngrok.io",
  "ngrok-free.app",
  "replit.app",
  "surge.sh",
  "script.google.com",
  "sites.google.com",
  "googleusercontent.com",
];

/** Second-level labels countries register names under, as in co.uk and com.au. */
const COUNTRY_SECOND_LEVELS = new Set([
  "ac",
  "co",
  "com",
  "edu",
  "go",
  "gob",
  "gov",
  "ltd",
  "mil",
  "ne",
  "net",
  "nom",
  "or",
  "org",
  "plc",
  "sch",
]);

export interface HostPatternOptions {
  /** More public hosting zones, beside `PUBLIC_HOSTING_ZONES`. */
  openHosting?: ReadonlyArray<string> | undefined;
}

/** Why a wildcard over `host` would cover sites anyone can register or publish, or null. */
function publicWildcardProblem(text: string, host: string, openHosting: ReadonlyArray<string>) {
  const labels = host.split(".");
  if (labels.length < 2) {
    return `${text} covers too much. Name a site under it.`;
  }
  const [second, top] = labels;
  if (labels.length === 2 && top?.length === 2 && COUNTRY_SECOND_LEVELS.has(second ?? "")) {
    return `${text} covers every site registered under ${host}. Name a site under it.`;
  }
  const zones = normalizeZones([...PUBLIC_HOSTING_ZONES, ...openHosting]);
  const hosting = zones.find((zone) => inZone(zone, host));
  if (hosting) {
    return hosting === host
      ? `${text} covers sites anyone can publish on ${host}. Name the site itself.`
      : `${text} covers ${hosting}, where anyone can publish a site. Name the sites under ${host} instead.`;
  }
  return null;
}

/** One entry of a host list, parsed, with a sentence saying what's wrong when it can't be used. */
export function parseHostPattern(
  input: string,
  { openHosting = [] }: HostPatternOptions = {},
): HostPatternResult {
  const text = input.trim().toLowerCase();
  if (text.includes("://") || text.includes("/")) {
    return {
      ok: false,
      problem: `Enter ${text} as a host name like example.com, without https:// or a path.`,
    };
  }
  const subdomains = text.startsWith("*.");
  const host = subdomains ? text.slice(2) : text;
  if (host.includes("*")) {
    return { ok: false, problem: `A * can only start a name, as in *.example.com: ${text}.` };
  }
  const parsed = parseLink(`https://${host}`);
  if (!parsed.ok) {
    return { ok: false, problem: `${text}: ${parsed.problem}` };
  }
  if (parsed.link.host !== host) {
    return { ok: false, problem: `Enter ${text} as a host name like example.com.` };
  }
  const problem = subdomains ? publicWildcardProblem(text, host, openHosting) : null;
  if (problem) {
    return { ok: false, problem };
  }
  return { ok: true, pattern: { host, subdomains } };
}

/** What's wrong with a host list, or null: the first entry that can't be used, or a repeat. */
export function hostListProblem(
  list: ReadonlyArray<string>,
  options: HostPatternOptions = {},
): string | null {
  const seen = new Set<string>();
  for (const entry of list) {
    const parsed = parseHostPattern(entry, options);
    if (!parsed.ok) {
      return parsed.problem;
    }
    const key = `${parsed.pattern.subdomains ? "*." : ""}${parsed.pattern.host}`;
    if (seen.has(key)) {
      return `${key} is listed twice.`;
    }
    seen.add(key);
  }
  return null;
}

/**
 * Whether a URL's host is on the list. Entries that don't parse are skipped, never widened, so a
 * bad stored entry allows nothing.
 */
export function hostAllowed(
  host: string,
  list: ReadonlyArray<string>,
  options: HostPatternOptions = {},
): boolean {
  const name = host.toLowerCase().replace(/\.$/, "");
  return list.some((entry) => {
    const parsed = parseHostPattern(entry, options);
    if (!parsed.ok) {
      return false;
    }
    const { pattern } = parsed;
    return pattern.subdomains
      ? name !== pattern.host && inZone(name, pattern.host)
      : name === pattern.host;
  });
}
