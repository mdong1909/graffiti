/**
 * How a link to another service maps to the Graffiti page for the same thing. Each tool declares
 * the links its pages stand for in `src/tools/<tool>/graffiti-link.ts` (or
 * `<name>.graffiti-link.ts` for a tool with several), and `graffitiLink` in `links.ts` reads them
 * all. Plain functions only: the worker and the browser both map links.
 */
import { localLinkMapper } from "@graffiti/shared/markdown/references.ts";
import type { LocalLink, LocalLinkTarget } from "@graffiti/shared/markdown/references.ts";

import type { ServiceDefinition } from "./services/define.ts";
import { SERVICES } from "./services/index.generated.ts";
import type { ServiceId } from "./services/index.generated.ts";

/** The Graffiti page a link maps to, and what it is (`kind` is what cfi prints: `ticket`). */
export type GraffitiLinkTarget = LocalLinkTarget;

export type GraffitiLinkDefinition = {
  /** The service whose links it maps. Only links to its hosts reach `map`. */
  service: ServiceId;
  /** Every host that serves the service, when its origin isn't the only one. */
  hosts?: ReadonlySet<string>;
  /** The Graffiti page for a link to the service, or null to leave the link as it is. */
  map: (url: URL) => GraffitiLinkTarget | null;
};

export function defineGraffitiLink(definition: GraffitiLinkDefinition): GraffitiLinkDefinition {
  return definition;
}

/** A link that maps to a Graffiti page: the page, and the service the link was to. */
export type GraffitiLink = LocalLink<ServiceId>;

function hostsOf(definition: GraffitiLinkDefinition): ReadonlyArray<string> {
  if (definition.hosts) {
    return [...definition.hosts];
  }
  const service: ServiceDefinition = SERVICES[definition.service];
  return service.origin ? [new URL(service.origin).host] : [];
}

/**
 * Maps links with `definitions` (the package's `localLinkMapper`), each tried in turn on links to
 * its hosts: its service's origin, or `hosts`.
 */
export function graffitiLinkMapper(
  definitions: ReadonlyArray<GraffitiLinkDefinition>,
): (url: string) => GraffitiLink | null {
  return localLinkMapper(
    definitions.map((definition) => ({
      service: definition.service,
      hosts: hostsOf(definition),
      map: definition.map,
    })),
  );
}
