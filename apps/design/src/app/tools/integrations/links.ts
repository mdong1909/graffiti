import type { RouteUrl } from "void/routes";

import { SERVICES } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/** A service's Integrations page. */
export function integrationHref(service: ServiceId): RouteUrl {
  return `/integrations/${service}`;
}

/** What a service's Integrations page is called, in its tab and its bookmarks: "GitLab integration". */
export function integrationTitle(service: ServiceId): string {
  return `${SERVICES[service].name} integration`;
}
