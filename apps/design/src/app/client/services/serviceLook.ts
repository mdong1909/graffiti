import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { SERVICE_LOOKS } from "./looks.generated.ts";

/** How a service looks wherever it's named: its name, icon, and color, from its definition. */
export type ServiceLook = { name: string; icon: Icon; color: ToolColor };

export { SERVICE_LOOKS };

/** How `service` looks: for a mark beside what came from it, a card, or a prompt. */
export function serviceLook(service: ServiceId): ServiceLook {
  return SERVICE_LOOKS[service];
}
