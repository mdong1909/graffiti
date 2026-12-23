import { usePartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import { UnreachableServiceRow } from "@graffiti/ui/UnreachableServiceRow";

import type { ServiceId } from "../../shared/services/index.generated.ts";
import { serviceLook } from "./serviceLook.ts";
import { ServiceRowMark } from "./ServiceRowMark.tsx";

/**
 * Where a section's rows go when `service` didn't answer: `@graffiti/ui`'s `UnreachableServiceRow`
 * with the service's name and mark from its definition. `onRetry` asks again for this section
 * alone, usually fate's `useRefetch` on the section's request. Where no heading over the row says
 * what it stands in for, `missing` does ("Silences"). For a read that threw, use
 * `PagePart` with the service's `ServiceRowMark`, which draws this row and can read again.
 */
export function UnreachableService({
  service,
  missing,
  onRetry,
}: {
  service: ServiceId;
  missing?: string | undefined;
  onRetry: () => Promise<void>;
}) {
  const retry = usePartRetry(onRetry);
  return (
    <UnreachableServiceRow
      mark={<ServiceRowMark service={service} />}
      service={serviceLook(service).name}
      missing={missing}
      retry={retry}
    />
  );
}
