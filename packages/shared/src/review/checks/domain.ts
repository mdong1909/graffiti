import { inZone, normalizeZones } from "./link.ts";
import type { ReviewFinding } from "./types.ts";

/** The zones an app passes in: its own company's, and places anyone may publish. */
export interface DomainRules {
  /** Domains the company owns: a host under one passes. */
  companyZones: ReadonlyArray<string>;
  /** Hosting where anyone on the internet gets a name (`workers.dev`, `github.io`): flagged. */
  openHosting: ReadonlyArray<string>;
}

/**
 * Who controls a host: the company (passes), open hosting anyone can publish on (warns), or
 * anywhere else (warns). Lookalikes of company domains are the lookalike check's to catch.
 */
export function domainCheck(host: string, rules: DomainRules): ReviewFinding {
  const company = normalizeZones(rules.companyZones).find((zone) => inZone(host, zone));
  if (company) {
    return {
      id: "domain",
      level: "pass",
      found: { code: "domain-company", zone: company },
    };
  }
  const open = normalizeZones(rules.openHosting).find((zone) => inZone(host, zone));
  if (open) {
    return {
      id: "domain",
      level: "warn",
      found: { code: "domain-open", zone: open },
    };
  }
  return { id: "domain", level: "warn", found: { code: "domain-outside" } };
}
