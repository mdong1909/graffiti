/**
 * Backstage catalog references and the Graffiti URLs for them, shared by the worker and the
 * browser. Plain functions only.
 */

import { formatCatalogRef, parseCatalogRef } from "@graffiti/shared/people/backstage.ts";
import type { CatalogRef } from "@graffiti/shared/people/backstage.ts";

/** Kinds that get a page under Services; groups have team pages and users profiles. */
export const SERVICE_KINDS = new Set(["component", "api", "system", "domain", "resource"]);

/**
 * The Services page for an entity: `/services/component/release-manager`, with the namespace
 * between kind and name only when it isn't `default`: `/services/resource/postgres/main-db`.
 */
export function serviceHref({ kind, namespace, name }: CatalogRef): string {
  const parts = namespace === "default" ? [kind, name] : [kind, namespace, name];
  return `/services/${parts.map(encodeURIComponent).join("/")}`;
}

/** The reverse of `serviceHref`, from the path after `/services/`. */
export function parseServicePath(path: string): CatalogRef | null {
  const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
  const [kind, namespace, name] =
    parts.length === 2 ? [parts[0], "default", parts[1]] : parts.length === 3 ? parts : [];
  if (!kind || !namespace || !name || !SERVICE_KINDS.has(kind.toLowerCase())) {
    return null;
  }
  return parseCatalogRef(`${kind}:${namespace}/${name}`);
}

/** How much an outage would hurt, from Backstage's `spec.cf.availabilityTier`. */
export type AvailabilityTier = 0 | 1 | 2 | 3 | 4;

/** `tier0` through `tier4` (any case, with or without the word) as a number; `null` otherwise. */
export function parseAvailabilityTier(value: unknown): AvailabilityTier | null {
  const digit = typeof value === "string" ? /^\s*(?:tier\s*)?([0-4])\s*$/i.exec(value)?.[1] : null;
  switch (digit) {
    case "0":
      return 0;
    case "1":
      return 1;
    case "2":
      return 2;
    case "3":
      return 3;
    case "4":
      return 4;
    default:
      return null;
  }
}

/** Where a service stands on FIPS, from `spec.cf.FIPS`; out of scope reads as nothing to say. */
export type FipsStatus = "required" | "compliant" | "pending";

export function parseFipsStatus(value: unknown): FipsStatus | null {
  const status = typeof value === "string" ? value.trim().toLowerCase() : null;
  return status === "required" || status === "compliant" || status === "pending" ? status : null;
}

/**
 * A system's Jira component in `project` (`INCIDENT`), from `spec.jiraComponentIDs`, as the id
 * Jira gives it. Backstage writes ids as numbers or strings; anything else reads as none.
 */
export function jiraComponentId(
  ids: Readonly<Record<string, number | string>> | undefined,
  project: string,
): string | null {
  const text = String(ids?.[project] ?? "").trim();
  return /^\d+$/.test(text) ? text : null;
}

/**
 * The entity whose TechDocs are this one's, from its annotations: its own when it builds them
 * (`backstage.io/techdocs-ref`), else the one `backstage.io/techdocs-entity` names, like a
 * component pointing at its system's docs. `null` when it has none.
 */
export function docsSite(
  ref: CatalogRef,
  annotations: Readonly<Record<string, string>>,
): CatalogRef | null {
  if (annotations["backstage.io/techdocs-ref"]?.trim()) {
    return ref;
  }
  const target = parseCatalogRef(annotations["backstage.io/techdocs-entity"] ?? "");
  return target && parseCatalogRef(formatCatalogRef(target));
}

/**
 * A TechDocs page in the Wiki, laid out like Backstage's own `/docs/<namespace>/<kind>/<name>/<path>`
 * under `/wiki/`. `path` is the page's directory, `""` for the site's home page.
 */
export function docsHref({ kind, namespace, name }: CatalogRef, path = ""): `/wiki/${string}` {
  const page = path.replace(/^\/+/, "").replace(/(^|\/)index\.html$/, "$1");
  return `/wiki/${[namespace, kind, name].map(encodeURIComponent).join("/")}/${page}`;
}

/**
 * The entity a Backstage catalog page is about, from its path: `/catalog/<namespace>/<kind>/<name>`.
 * Its tabs (`/catalog/…/docs`) and anything else read as none.
 */
export function catalogEntityOfPath(pathname: string): CatalogRef | null {
  const [, namespace = "", kind = "", name = ""] =
    /^\/catalog\/([^/]+)\/([^/]+)\/([^/]+)\/?$/.exec(pathname) ?? [];
  return parseCatalogRef(`${kind}:${namespace}/${name}`);
}

/** "Component", "API", "System", … for a kind. */
export function kindLabel(kind: string): string {
  return kind === "api" ? "API" : kind.charAt(0).toUpperCase() + kind.slice(1);
}

/**
 * A TechDocs page's id: the path after `/wiki/`, `<namespace>/<kind>/<name>/<page>`, where the
 * page is its directory (`""` for the home page). Graffiti's URLs and fate ids are the same.
 */
export function parseDocPath(path: string): { site: CatalogRef; page: string } | null {
  const parts = path.replace(/^\/+/, "").split("/");
  const [namespace, kind, name, ...rest] = parts.map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return "";
    }
  });
  const site = parseCatalogRef(`${kind ?? ""}:${namespace ?? ""}/${name ?? ""}`);
  if (!site) {
    return null;
  }
  const page = rest.filter(Boolean).join("/");
  if (page.split("/").some((part) => part === "..")) {
    return null;
  }
  return { site, page: page === "" || page.endsWith("/") ? page : `${page}/` };
}

export function formatDocId({ site, page }: { site: CatalogRef; page: string }): string {
  return `${site.namespace}/${site.kind}/${site.name}/${page}`;
}
