import { inZone, normalizeZones, parseLink } from "./link.ts";
import type { ReviewFinding } from "./types.ts";

/**
 * What an app's own response says about being shown in a frame on Graffiti:
 *
 * - `names-graffiti`: its `frame-ancestors` lists Graffiti's origin (or a pattern covering it).
 * - `any-site`: it sets nothing that stops framing, or allows every https site.
 * - `refuses`: `frame-ancestors` leaves Graffiti out, or `X-Frame-Options` is DENY or SAMEORIGIN.
 * - `hidden-by-access`: it sends people to an Access login, which can never be framed.
 * - `unreachable`: nothing usable answered.
 */
export type Embeddability =
  | "names-graffiti"
  | "any-site"
  | "refuses"
  | "hidden-by-access"
  | "unreachable";

/**
 * The `frame-ancestors` sources from each policy, or null when none sets it. A policy that repeats
 * the directive keeps only its first, as browsers do.
 */
export function frameAncestors(csp: ReadonlyArray<string>): Array<Array<string>> | null {
  const lists: Array<Array<string>> = [];
  for (const policy of csp) {
    for (const directive of policy.split(";")) {
      const [name, ...sources] = directive.trim().split(/\s+/);
      if (name?.toLowerCase() === "frame-ancestors") {
        lists.push(sources.map((source) => source.toLowerCase()));
        break;
      }
    }
  }
  return lists.length > 0 ? lists : null;
}

/** Whether one CSP source expression allows `origin` (`https://host`) as an ancestor. */
export function sourceAllows(source: string, origin: string, self: string): boolean {
  if (source === "'none'") {
    return false;
  }
  if (source === "*") {
    return true;
  }
  if (source === "'self'") {
    return origin === self;
  }
  // `http:` allows https too, since a secure scheme always matches its insecure one.
  if (source === "https:" || source === "http:") {
    return origin.startsWith("https://");
  }
  const match = /^(?:(https?):\/\/)?(\*\.)?([a-z0-9.-]+)(?::(\d+|\*))?\/?$/.exec(source);
  if (!match) {
    return false;
  }
  const [, scheme, wildcard, host, port] = match;
  const url = new URL(origin);
  // Graffiti is always on https's own port, so a source naming another port leaves it out.
  if (
    port !== undefined &&
    port !== "*" &&
    port !== "443" &&
    !(port === "80" && scheme === "http")
  ) {
    return false;
  }
  if (
    scheme &&
    `${scheme}:` !== url.protocol &&
    !(scheme === "http" && url.protocol === "https:")
  ) {
    return false;
  }
  return wildcard ? url.hostname.endsWith(`.${host}`) : url.hostname === host;
}

/**
 * Whether `X-Frame-Options` stops Graffiti framing a page. Repeated headers arrive joined by
 * commas: any DENY or SAMEORIGIN refuses, and so do values that disagree, which browsers read as
 * a refusal. ALLOW-FROM and ALLOWALL alone are ignored, as browsers ignore them.
 */
export function frameOptionsRefuse(header: string | null): boolean {
  if (header === null) {
    return false;
  }
  // Empty values count, as browsers count them: `ALLOWALL, ` disagrees with itself.
  const values = new Set(header.split(",").map((value) => value.trim().toLowerCase()));
  if (values.has("deny") || values.has("sameorigin")) {
    return true;
  }
  return values.size > 1 && values.has("allowall");
}

/**
 * Reads whether an app may be framed by Graffiti from its response. `frame-ancestors` wins over
 * `X-Frame-Options` when both are set, as browsers do; every `frame-ancestors` a response sends
 * must allow Graffiti. `ALLOW-FROM` is ignored by browsers, so it counts as nothing. A redirect's
 * headers say nothing about the page it leads to, so a redirect that isn't to an Access login
 * counts as unreachable.
 */
export function embeddability(
  response: { status: number | null; headers: Headers | null; accessTeam?: string | null },
  { appOrigin, graffitiOrigin }: { appOrigin: string; graffitiOrigin: string },
): Embeddability {
  if (response.accessTeam) {
    return "hidden-by-access";
  }
  if (response.status === null || response.headers === null || response.status >= 400) {
    return response.status === 401 || response.status === 403 ? "refuses" : "unreachable";
  }
  if (response.status >= 300 && response.status < 400) {
    return "unreachable";
  }
  const csp = response.headers.get("content-security-policy");
  const lists = frameAncestors(csp ? csp.split(",") : []);
  if (lists) {
    const allows = lists.every((sources) =>
      sources.some((source) => sourceAllows(source, graffitiOrigin, appOrigin)),
    );
    if (!allows) {
      return "refuses";
    }
    return lists.every(
      (sources) => sources.includes("*") || sources.includes("https:") || sources.includes("http:"),
    )
      ? "any-site"
      : "names-graffiti";
  }
  if (frameOptionsRefuse(response.headers.get("x-frame-options"))) {
    return "refuses";
  }
  return "any-site";
}

const EMBED_LEVEL: Record<Embeddability, ReviewFinding["level"]> = {
  "names-graffiti": "pass",
  "any-site": "pass",
  refuses: "warn",
  "hidden-by-access": "warn",
  unreachable: "warn",
};

/** The check a submission shows for framing. Never more than a warning: a new tab always works. */
export function embedCheck(result: Embeddability): ReviewFinding {
  return { id: "embed", level: EMBED_LEVEL[result], found: { code: "embed", result } };
}

/**
 * Whether an origin matches one of a list of patterns: `https://host` exactly, or `*.zone`
 * for any host one label under it. Only https origins match.
 */
export function originMatches(origin: string, patterns: ReadonlyArray<string>): boolean {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port !== "" || url.origin !== origin) {
    return false;
  }
  const host = url.hostname;
  return patterns.some((pattern) => {
    const normalized = pattern
      .trim()
      .toLowerCase()
      .replace(/^https:\/\//, "");
    if (normalized.startsWith("*.")) {
      const zone = normalized.slice(2);
      return host.endsWith(`.${zone}`) && !host.slice(0, -zone.length - 1).includes(".");
    }
    return host === normalized;
  });
}

/**
 * One entry of the embed domains list, parsed: `host` (or `https://host`) for that site alone, or
 * `*.zone` for any site one name under a company domain.
 */
export type EmbedDomainResult = { ok: true; domain: string } | { ok: false; problem: string };

/**
 * Parses one embed domains entry, with a sentence saying what's wrong when it can't be used. Only
 * https sites, by name: no IP addresses, ports or paths. A wildcard only starts an entry, and only
 * under one of `companyZones`, since it lets in sites nobody has looked at.
 */
export function parseEmbedDomain(
  entry: string,
  companyZones: ReadonlyArray<string>,
): EmbedDomainResult {
  const text = entry.trim().toLowerCase();
  const bare = text.startsWith("https://") ? text.slice("https://".length) : text;
  if (bare.includes("://")) {
    return { ok: false, problem: `Only https sites can be embedded: ${text}.` };
  }
  if (bare === "*" || bare === "*.") {
    return {
      ok: false,
      problem: "A * alone would let any site in. Name a site, or use *. under a company domain.",
    };
  }
  const subdomains = bare.startsWith("*.");
  const host = subdomains ? bare.slice(2) : bare;
  if (host.includes("*")) {
    return { ok: false, problem: `A * can only start an entry, as in *.example.com: ${text}.` };
  }
  const parsed = parseLink(`https://${host}`);
  if (!parsed.ok) {
    return { ok: false, problem: `${text}: ${parsed.problem}` };
  }
  if (parsed.link.host !== host) {
    return { ok: false, problem: `Enter ${text} as a hostname, such as example.com.` };
  }
  if (subdomains && !normalizeZones(companyZones).some((zone) => inZone(host, zone))) {
    return { ok: false, problem: `A * only goes under a company domain: ${text}.` };
  }
  return { ok: true, domain: subdomains ? `*.${host}` : host };
}

/**
 * What's wrong with an embed domains list, or null: the first entry that can't be used
 * (`parseEmbedDomain`), or one listed twice.
 */
export function embedDomainsProblem(
  list: ReadonlyArray<string>,
  companyZones: ReadonlyArray<string>,
): string | null {
  const seen = new Set<string>();
  for (const entry of list) {
    const parsed = parseEmbedDomain(entry, companyZones);
    if (!parsed.ok) {
      return parsed.problem;
    }
    if (seen.has(parsed.domain)) {
      return `${parsed.domain} is listed twice.`;
    }
    seen.add(parsed.domain);
  }
  return null;
}

/**
 * An embed domains list as it's safe to use: each entry that parses, written the same way, once.
 * Run on every read, so a stored entry the rules no longer allow drops out rather than letting a
 * site in.
 */
export function validEmbedDomains(
  list: ReadonlyArray<string>,
  companyZones: ReadonlyArray<string>,
): Array<string> {
  const domains = new Set<string>();
  for (const entry of list) {
    const parsed = parseEmbedDomain(entry, companyZones);
    if (parsed.ok) {
      domains.add(parsed.domain);
    }
  }
  return [...domains];
}

/**
 * Graffiti's `frame-src` from an embed domains list, so browsers refuse to frame anything else
 * whatever the page asks for. Only entries `validEmbedDomains` keeps; `'none'` when there are none.
 * A CSP wildcard covers hosts any depth under its zone, more than `*.` does in the list: the
 * list decides what Graffiti frames, and this is the backstop.
 */
export function frameSrc(list: ReadonlyArray<string>, companyZones: ReadonlyArray<string>): string {
  const domains = validEmbedDomains(list, companyZones);
  return domains.length > 0 ? domains.map((domain) => `https://${domain}`).join(" ") : "'none'";
}

export type EmbedReason =
  | "not-listed"
  | "graffiti"
  | "not-allowed-domain"
  | "names-graffiti"
  | "admin"
  | "refuses"
  | "needs-hello";

/**
 * How Graffiti opens an app:
 * - `frame`: in a frame, shown at once.
 * - `hello`: in a frame, shown only once the app answers Graffiti's hello from inside it, the
 *   way an app behind Access or one with no framing headers says yes. Without an answer in a
 *   few seconds, Graffiti offers a new tab instead.
 * - `tab`: in a new tab: always for an app that isn't listed, and for Graffiti's own origin, which
 *   a frame with scripts and its own origin could take over.
 */
export interface EmbedDecision {
  opens: "frame" | "hello" | "tab";
  reason: EmbedReason;
}

/**
 * Whether Graffiti shows an app in a frame or opens it in a new tab. The origin must be on the
 * embed domains list, which Graffiti's own `frame-src` is built from, and the app must not
 * refuse. Then it shows at once when its response names Graffiti, or when an admin allowed it
 * after a server check. Anything else has to answer Graffiti's hello first.
 */
export function embedDecision({
  origin,
  graffitiOrigin,
  listed,
  embedDomains,
  server,
  allowedBy,
}: {
  origin: string;
  /** Graffiti's own origin, which never opens in a frame. */
  graffitiOrigin: string;
  /** Only listed apps open in a frame; pending and hidden ones open in a new tab. */
  listed: boolean;
  /** Already checked: `validEmbedDomains`. */
  embedDomains: ReadonlyArray<string>;
  /** The latest server check, or null when there hasn't been one. */
  server: Embeddability | null;
  /** The admin who allowed this app to open in a frame, if one has. */
  allowedBy: string | null;
}): EmbedDecision {
  if (!listed) {
    return { opens: "tab", reason: "not-listed" };
  }
  if (origin === graffitiOrigin) {
    return { opens: "tab", reason: "graffiti" };
  }
  if (!originMatches(origin, embedDomains)) {
    return { opens: "tab", reason: "not-allowed-domain" };
  }
  if (server === "refuses") {
    return { opens: "tab", reason: "refuses" };
  }
  if (server === "names-graffiti") {
    return { opens: "frame", reason: "names-graffiti" };
  }
  if (allowedBy && server !== null) {
    return { opens: "frame", reason: "admin" };
  }
  return { opens: "hello", reason: "needs-hello" };
}
