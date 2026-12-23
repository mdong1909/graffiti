import type { BadgeTone } from "@graffiti/ui/Badge";

import type { AvailabilityTier, FipsStatus } from "../../shared/catalog.ts";

/** One badge on a service: its words, its tone, and what it means on hover. */
export type CatalogBadge = { label: string; tone: BadgeTone; tip: string };

const FIPS: Record<FipsStatus, CatalogBadge> = {
  compliant: {
    label: "FIPS compliant",
    tone: "neutral",
    tip: "Uses only FIPS-validated cryptography.",
  },
  required: {
    label: "FIPS required",
    tone: "warning",
    tip: "Needs to be FIPS compliant and isn’t yet.",
  },
  pending: {
    label: "FIPS pending",
    tone: "neutral",
    tip: "Waiting on a FIPS review.",
  },
};

/**
 * What a service's or system's badges say from Backstage: its availability tier, then where it
 * stands on FIPS. Tiers 0 and 1, the most critical, stand out; out-of-scope FIPS says nothing.
 */
export function catalogBadges({
  availabilityTier,
  fips,
}: {
  availabilityTier: AvailabilityTier | null;
  fips: FipsStatus | null;
}): Array<CatalogBadge> {
  const badges: Array<CatalogBadge> = [];
  if (availabilityTier !== null) {
    badges.push({
      label: `Tier ${availabilityTier}`,
      tone: availabilityTier <= 1 ? "accent" : "neutral",
      tip: `Availability tier ${availabilityTier}, on a scale from 0 (most critical) to 4.`,
    });
  }
  if (fips) {
    badges.push(FIPS[fips]);
  }
  return badges;
}
