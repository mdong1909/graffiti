/** Which icon a catalog entity gets; `ServiceIcon` draws each. */
export type ServiceIconKey =
  | "api"
  | "system"
  | "domain"
  | "resource"
  | "worker"
  | "service"
  | "website"
  | "package"
  | "database"
  | "ingest"
  | "container"
  | "model"
  | "mcp"
  | "tool"
  | "cli"
  | "docs"
  | "vendor"
  | "schedule"
  | "component";

const KINDS = new Map<string, ServiceIconKey>([
  ["api", "api"],
  ["system", "system"],
  ["domain", "domain"],
  ["resource", "resource"],
]);

/** Backstage's `spec.type` for components, lower case. Types not listed get the plain cube. */
const TYPES = new Map<string, ServiceIconKey>([
  ["service", "service"],
  ["website", "website"],
  ["library", "package"],
  ["package", "package"],
  ["packages", "package"],
  ["database", "database"],
  ["clickhouse-cluster", "database"],
  ["clickhouse-inserter", "ingest"],
  ["container-image", "container"],
  ["model", "model"],
  ["mcp-server", "mcp"],
  ["tool", "tool"],
  ["cli", "cli"],
  ["documentation", "docs"],
  ["3rd-party", "vendor"],
  ["cronjob", "schedule"],
]);

/** Tags teams use for something that runs on Workers, whatever its type. */
const WORKER_TAGS = new Set(["worker", "workers", "cloudflare-worker", "cloudflare-workers"]);

/**
 * The icon for a catalog entity: its kind's for APIs, systems, domains, and resources; for a
 * component, a bolt when a tag says it runs on Workers, else its type's, else a cube.
 */
export function serviceIconKey({
  kind,
  type,
  tags,
}: {
  kind: string;
  type?: string | null | undefined;
  tags?: ReadonlyArray<string> | null | undefined;
}): ServiceIconKey {
  const byKind = KINDS.get(kind.toLowerCase());
  if (byKind) {
    return byKind;
  }
  if (tags?.some((tag) => WORKER_TAGS.has(tag.toLowerCase()))) {
    return "worker";
  }
  return (type ? TYPES.get(type.toLowerCase()) : undefined) ?? "component";
}
