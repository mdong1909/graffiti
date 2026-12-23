import type { Action } from "@graffiti/ui/actions";
import { openInLabel } from "@graffiti/ui/OpenInButton";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";

/**
 * Open in {Service}, to the service's own site, for a menu about the service itself (its
 * Integrations page, its row in the header's list); nothing when it has no site. `origin` is
 * its definition's, read through `useServiceDefinition` so demo mode links nowhere real.
 */
export function serviceSiteActions(service: ServiceId, origin: string | undefined): Array<Action> {
  if (!origin) {
    return [];
  }
  const { name, icon } = serviceLook(service);
  return [{ label: openInLabel(name), icon, group: "open", href: origin }];
}
