import { Badge } from "@graffiti/ui/Badge";

import type { AvailabilityTier, FipsStatus } from "../../shared/catalog.ts";
import { catalogBadges } from "./badgeList.ts";

/**
 * A service's or system's tier and FIPS status from Backstage, as badges with what each means in a
 * tip. Draws nothing for what Backstage doesn't say.
 */
export function CatalogBadges({
  availabilityTier,
  fips,
}: {
  availabilityTier: AvailabilityTier | null;
  fips: FipsStatus | null;
}) {
  return catalogBadges({ availabilityTier, fips }).map((badge) => (
    <Badge key={badge.label} tone={badge.tone} tip={badge.tip}>
      {badge.label}
    </Badge>
  ));
}
