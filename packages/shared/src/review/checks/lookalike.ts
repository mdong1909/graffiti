import { inZone, normalizeZones, registrableDomain } from "./link.ts";
import {
  LOOKALIKE_SCRIPTS,
  confusableCharacters,
  editDistance,
  foreignLetters,
  hiddenCharacters,
  nearSkeleton,
  skeleton,
  skeletonWords,
  withoutHidden,
} from "./skeleton.ts";
import type { FindingCode, ReviewFinding, ImitationPair } from "./types.ts";

/** A name people trust, and the hosts it may point at: a listed app, or a service like Jira. */
export interface Trusted {
  name: string;
  hosts: ReadonlyArray<string>;
}

export interface LookalikeOptions {
  /** Everything a submission mustn't pass for: every approved entry, and well-known names. */
  trusted: ReadonlyArray<Trusted>;
  /** Domains the company owns; a host borrowing one of their names elsewhere is a lookalike. */
  companyZones: ReadonlyArray<string>;
  /**
   * Hosting where anyone can get a name (`pages.dev`, `github.io`): each name under one is a site
   * of its own, so `team.pages.dev` is compared as a domain, not as `pages.dev`.
   */
  openHosting?: ReadonlyArray<string> | undefined;
}

const PASS: ReviewFinding = {
  id: "lookalike",
  level: "pass",
  found: { code: "lookalike-none" },
  reviewerOnly: true,
};

function danger(what: string, found: FindingCode, pairs: Array<ImitationPair>): ReviewFinding {
  return {
    id: "lookalike",
    level: "danger",
    found,
    imitation: { what, pairs },
    reviewerOnly: true,
  };
}

function pointsAt(host: string, trusted: Trusted): boolean {
  return trusted.hosts.some((allowed) => inZone(host, allowed));
}

/** Whether `words` contains `inner` as a run of whole words. */
function containsWords(words: ReadonlyArray<string>, inner: ReadonlyArray<string>): boolean {
  if (inner.length === 0 || inner.length > words.length) {
    return false;
  }
  for (let start = 0; start + inner.length <= words.length; start++) {
    if (inner.every((word, offset) => words[start + offset] === word)) {
      return true;
    }
  }
  return false;
}

/**
 * Whether `name` claims to be `trusted`: it has the trusted name as whole words (camel case
 * counts, so "MyJira"), is the same name once folded, or has a trusted name of four letters or
 * more anywhere in it ("Graffitiboard", "Jirafast").
 */
function claims(name: string, trusted: Trusted): boolean {
  const nameSkeleton = skeleton(name);
  const trustedSkeleton = skeleton(trusted.name);
  if (trustedSkeleton === "") {
    return false;
  }
  return (
    nameSkeleton === trustedSkeleton ||
    containsWords(skeletonWords(name), skeletonWords(trusted.name)) ||
    (trustedSkeleton.length >= 4 && nameSkeleton.includes(trustedSkeleton))
  );
}

/** The trusted entry a name imitates, by claim or by being nearly the same, if any. */
function imitatedBy(name: string, trusted: ReadonlyArray<Trusted>): Trusted | null {
  const nameSkeleton = skeleton(name);
  return (
    trusted.find((entry) => claims(name, entry)) ??
    trusted.find((entry) => nearSkeleton(nameSkeleton, skeleton(entry.name))) ??
    null
  );
}

/** Whether `labels` has `inner` as a run of labels, compared folded. */
function containsLabels(labels: ReadonlyArray<string>, inner: ReadonlyArray<string>): boolean {
  return containsWords(labels.map(skeleton), inner.map(skeleton));
}

interface Zones {
  companyZones: ReadonlyArray<string>;
  openHosting: ReadonlyArray<string>;
}

/**
 * Whether `host` passes for `trusted`: the same shape with one label nearly the same
 * (`jlra.example.com`), the trusted domain written in front of another (`pagerduty.com.evil.io`),
 * or a domain whose name is nearly the trusted one's under any ending (`g1thubb.com`, `githubb.co`).
 */
function hostNear(host: string, trusted: string, { companyZones, openHosting }: Zones): boolean {
  if (host === trusted || inZone(host, trusted)) {
    return false;
  }
  if (skeleton(host) === skeleton(trusted)) {
    return true;
  }
  const labels = host.split(".");
  const trustedLabels = trusted.split(".");
  if (labels.length === trustedLabels.length) {
    const differing = labels.flatMap((label, index) => {
      const trustedLabel = trustedLabels[index];
      return trustedLabel === undefined || label === trustedLabel
        ? []
        : [[label, trustedLabel] as const];
    });
    const only = differing.length === 1 ? differing[0] : undefined;
    if (only) {
      const [label, trustedLabel] = only;
      if (trustedLabel.length >= 3 && editDistance(skeleton(label), skeleton(trustedLabel)) <= 1) {
        return true;
      }
    }
  }
  const trustedDomain = registrableDomain(trusted, openHosting);
  if (!inZone(host, trustedDomain) && containsLabels(labels, trustedDomain.split("."))) {
    return true;
  }
  const domain = registrableDomain(host, openHosting);
  if (domain === trustedDomain || companyZones.some((zone) => inZone(host, zone))) {
    return false;
  }
  return nearSkeleton(skeleton(firstLabel(domain)), skeleton(firstLabel(trustedDomain)));
}

/** The leftmost label of a host name: `cloudflare` in `cloudflare.com`. */
function firstLabel(host: string): string {
  return host.split(".")[0] ?? host;
}

/**
 * The company zone whose name a host borrows without being under it, like
 * `cloudflare-login.example` or `cloudflaresso.com`.
 */
function borrowedZone(host: string, companyZones: ReadonlyArray<string>): string | null {
  if (companyZones.some((zone) => inZone(host, zone))) {
    return null;
  }
  const parts = host.split(/[.-]/).map(skeleton);
  return (
    companyZones.find((zone) => {
      const name = skeleton(zone.split(".")[0] ?? "");
      return (
        name.length >= 4 &&
        parts.some(
          (part) =>
            part === name ||
            (name.length >= 6 && (part.includes(name) || nearSkeleton(part, name))),
        )
      );
    }) ?? null
  );
}

/** `name` with each lookalike character swapped for the Latin letter it passes for. */
function latinized(name: string): string {
  let text = name.normalize("NFC");
  for (const confusable of confusableCharacters(text)) {
    text = text.replaceAll(confusable.char, confusable.looksLike);
  }
  return text;
}

/**
 * Whether a submission passes for something people trust, the most severe check: invisible or
 * lookalike characters, letters outside plain Latin, a host in non-Latin script, a name that claims a trusted name but links
 * elsewhere, a name or host nearly the same as one already trusted, or a host borrowing a
 * company domain's name. Always `reviewerOnly`.
 */
export function lookalikeCheck(
  { name, host }: { name: string; host: string },
  options: LookalikeOptions,
): ReviewFinding {
  const { trusted } = options;
  const companyZones = normalizeZones(options.companyZones);
  const openHosting = normalizeZones(options.openHosting ?? []);
  const elsewhere = trusted.filter((entry) => !pointsAt(host, entry));

  const hidden = hiddenCharacters(name);
  if (hidden.length > 0) {
    const visible = withoutHidden(name);
    return danger(visible, { code: "lookalike-hidden", characters: hidden }, [
      { field: "name", submitted: name, original: visible },
    ]);
  }

  const confusables = confusableCharacters(name);
  if (confusables.length > 0) {
    const target = imitatedBy(latinized(name), elsewhere);
    return danger(
      target?.name ?? latinized(name),
      { code: "lookalike-confusable", target: target?.name ?? null, letters: confusables },
      [{ field: "name", submitted: name, original: target?.name ?? latinized(name) }],
    );
  }

  // Letters the table doesn't list: a Cherokee or Greek letter anywhere, since those scripts are
  // full of Latin lookalikes, or any letter outside plain Latin beside Latin ones (`Ꮃiki`).
  const foreign = foreignLetters(name);
  if (
    foreign.some((letter) => letter.script !== null && LOOKALIKE_SCRIPTS.has(letter.script)) ||
    (foreign.length > 0 && /[A-Za-z]/.test(name.normalize("NFKD")))
  ) {
    const target = imitatedBy(name, elsewhere);
    return danger(
      target?.name ?? name,
      { code: "lookalike-foreign", target: target?.name ?? null, letters: foreign },
      [{ field: "name", submitted: name, original: target?.name ?? name }],
    );
  }

  if (host.split(".").some((label) => label.startsWith("xn--"))) {
    return danger(host, { code: "lookalike-punycode" }, [
      { field: "link", submitted: host, original: host },
    ]);
  }

  const claimed = elsewhere.find((entry) => claims(name, entry));
  if (claimed) {
    const allowed = claimed.hosts[0];
    return danger(
      claimed.name,
      { code: "lookalike-claims", name: claimed.name, host: allowed ?? null },
      allowed
        ? [
            { field: "name", submitted: name, original: claimed.name },
            { field: "link", submitted: host, original: allowed },
          ]
        : [{ field: "name", submitted: name, original: claimed.name }],
    );
  }

  for (const entry of trusted) {
    const near = entry.hosts.find((allowed) =>
      hostNear(host, allowed, { companyZones, openHosting }),
    );
    if (near) {
      return danger(entry.name, { code: "lookalike-host", host: near, name: entry.name }, [
        { field: "link", submitted: host, original: near },
      ]);
    }
  }

  const zone = borrowedZone(host, companyZones);
  if (zone) {
    return danger(zone, { code: "lookalike-zone", zone }, [
      { field: "link", submitted: host, original: zone },
    ]);
  }

  const nameSkeleton = skeleton(name);
  const near = elsewhere.find((entry) => nearSkeleton(nameSkeleton, skeleton(entry.name)));
  if (near) {
    return danger(near.name, { code: "lookalike-name", name: near.name }, [
      { field: "name", submitted: name, original: near.name },
    ]);
  }

  return PASS;
}
