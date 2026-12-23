import type { ServiceDefinition } from "../../shared/services/define.ts";
import { SERVICES, SERVICE_IDS } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/**
 * The service a link opens, by its origin: a Jira issue's URL gives `jira`. Null for links within
 * Graffiti, links to anywhere the registry doesn't list, and anything that isn't a URL.
 */
export function serviceForUrl(url: string): ServiceId | null {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return null;
  }
  return (
    SERVICE_IDS.find((id) => {
      const definition: ServiceDefinition = SERVICES[id];
      return definition.origin === origin;
    }) ?? null
  );
}
