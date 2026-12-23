import type { ReviewFinding } from "./types.ts";

/**
 * A link someone submitted, parsed and checked before anything fetches it or compares it: https
 * only, a host name rather than an address, no port, no credentials.
 */
export interface SubmittedLink {
  /** As given, with any fragment dropped. */
  url: string;
  /** `https://host`. */
  origin: string;
  /** Lowercase, without a trailing dot. */
  host: string;
  /** What identifies the page for spotting duplicates: host and path, without query or trailing slash. */
  key: string;
}

export type LinkResult = { ok: true; link: SubmittedLink } | { ok: false; problem: string };

const MAX_LINK_LENGTH = 2048;

/** Hosts that name this machine or a private network rather than a site. */
const LOCAL_SUFFIXES = ["localhost", "local", "internal", "home.arpa", "lan"];

function isAddress(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith("[") || /^\d+$/.test(host);
}

/** Parses and checks a submitted link, with a sentence saying what's wrong when it can't be used. */
export function parseLink(input: string): LinkResult {
  const text = input.trim();
  if (text === "") {
    return { ok: false, problem: "Enter a link." };
  }
  if (text.length > MAX_LINK_LENGTH) {
    return { ok: false, problem: "That link is too long." };
  }
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, problem: "That isn’t a valid link." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, problem: "Links must start with https://." };
  }
  if (url.username !== "" || url.password !== "") {
    return { ok: false, problem: "Links can’t include a username or password." };
  }
  if (url.port !== "") {
    return { ok: false, problem: "Links can’t include a port." };
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (host.split(".").includes("")) {
    return { ok: false, problem: "That isn’t a valid link." };
  }
  if (isAddress(host)) {
    return { ok: false, problem: "Use a hostname, not an IP address." };
  }
  if (
    !host.includes(".") ||
    LOCAL_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))
  ) {
    return { ok: false, problem: "Links must use a public hostname." };
  }
  url.hash = "";
  const path = url.pathname.replace(/\/+$/, "");
  return {
    ok: true,
    link: { url: url.href, origin: `https://${host}`, host, key: `${host}${path}` },
  };
}

/** Whether `host` is `zone` or under it. */
export function inZone(host: string, zone: string): boolean {
  return host === zone || host.endsWith(`.${zone}`);
}

/**
 * Zones as hosts compare against them: lowercase, in punycode, without a leading or trailing dot.
 * Anything that isn't a host name is dropped.
 */
export function normalizeZones(zones: ReadonlyArray<string>): Array<string> {
  return zones.flatMap((zone) => {
    const trimmed = zone.trim().replaceAll(/^\.+|\.+$/g, "");
    if (trimmed === "" || /[/\\:@?#*\s]/.test(trimmed)) {
      return [];
    }
    try {
      return [new URL(`https://${trimmed}`).hostname];
    } catch {
      return [];
    }
  });
}

/**
 * The domain someone registered to get `host`: its last two labels, or three under a country's
 * second level (`example.co.uk`), or one label under open hosting (`team.pages.dev`). A guess
 * without the public suffix list, which is enough to compare hosts by.
 */
export function registrableDomain(host: string, openHosting: ReadonlyArray<string> = []): string {
  const labels = host.split(".");
  const hosting = openHosting.find((zone) => host !== zone && inZone(host, zone));
  if (hosting) {
    return labels.slice(-(hosting.split(".").length + 1)).join(".");
  }
  const tld = labels.at(-1) ?? "";
  const second = labels.at(-2) ?? "";
  return labels
    .slice(labels.length >= 3 && tld.length === 2 && second.length <= 3 ? -3 : -2)
    .join(".");
}

/** Something already listed, as the duplicate check compares it. */
export interface ListedSubmission {
  id: string;
  title: string;
  link: SubmittedLink;
}

/**
 * Whether another entry has this link: the same host and path fails (it's the same thing), the
 * same host alone warns (it may be another app on one site).
 */
export function duplicateCheck(
  link: SubmittedLink,
  listed: ReadonlyArray<ListedSubmission>,
): ReviewFinding {
  const same = listed.find((entry) => entry.link.key === link.key);
  if (same) {
    return {
      id: "duplicate",
      level: "fail",
      found: { code: "duplicate-listed", title: same.title },
    };
  }
  const sameHost = listed.find((entry) => entry.link.host === link.host);
  if (sameHost) {
    return {
      id: "duplicate",
      level: "warn",
      found: { code: "duplicate-same-host", title: sameHost.title },
    };
  }
  return {
    id: "duplicate",
    level: "pass",
    found: { code: "duplicate-none" },
  };
}
