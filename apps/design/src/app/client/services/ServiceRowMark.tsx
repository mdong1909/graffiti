import { Mark } from "@graffiti/ui/Mark";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";
import { ServiceMark } from "./ServiceMark.tsx";

/** A service's logo on a tint of its color, at a row's mark size. The row names the service. */
export function ServiceRowMark({ service }: { service: ServiceId }) {
  return (
    <Mark color={serviceLook(service).color}>
      <ServiceMark service={service} size={16} decorative />
    </Mark>
  );
}
