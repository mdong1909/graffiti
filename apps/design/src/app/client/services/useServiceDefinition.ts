import { useDemoMode } from "@graffiti/client/demo/client.ts";

import type { ServiceDefinition } from "../../shared/services/define.ts";
import { SERVICES } from "../../shared/services/index.generated.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";
import { useGraffitiCompany } from "../company.ts";
import { demoServiceDefinition } from "./demoServices.ts";

/**
 * A service's definition for copy to read: as written, or with fictional hosts and company in
 * demo mode (`demoServiceDefinition`). Anything that shows a definition's words or origin reads
 * it through this.
 */
export function useServiceDefinition(service: ServiceId): ServiceDefinition {
  const demo = useDemoMode();
  const company = useGraffitiCompany().name;
  const definition: ServiceDefinition = SERVICES[service];
  return demo ? demoServiceDefinition(definition, company) : definition;
}
