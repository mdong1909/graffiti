import { Mark } from "@graffiti/ui/Mark";
import { Indicator, Tooltip } from "@mantine/core";
import { CrownSimpleIcon, PlantIcon, StarIcon } from "@phosphor-icons/react";

import { tenureLabel, tenureMotif } from "../../shared/tenure.ts";
import type { Tenure, TenureMotif } from "../../shared/tenure.ts";
import { useGraffitiCompany } from "../company.ts";

const MOTIFS: Record<TenureMotif, { Icon: typeof PlantIcon; color: string }> = {
  sprout: { Icon: PlantIcon, color: "var(--mantine-color-green-6)" },
  star: { Icon: StarIcon, color: "var(--mantine-color-orange-5)" },
  crown: { Icon: CrownSimpleIcon, color: "var(--mantine-color-yellow-5)" },
};

/**
 * How long someone has been at Cloudflare: the count of years in a blue `Mark`, with a sprout
 * from one year, a star from five and a crown from ten on its corner, after the last word of
 * their name. Nothing in their first
 * year. "5 years at Cloudflare" shows on hover, focus and tap, and screen readers read it.
 */
export function TenureMark({ tenure }: { tenure: Tenure }) {
  const company = useGraffitiCompany();
  const motif = tenureMotif(tenure.years);
  if (!motif) {
    return null;
  }
  const { Icon, color } = MOTIFS[motif];
  const label = tenureLabel(tenure, company.name);
  const wide = tenure.years >= 10;
  const iconSize = 11;
  return (
    <Indicator
      inline
      ml={2}
      // On the line of the name before it, with room for the motif over its corner.
      mr={8}
      style={{ verticalAlign: "text-bottom" }}
      color="transparent"
      size={iconSize}
      zIndex={1}
      label={<Icon size={iconSize} weight="fill" color={color} />}
      attributes={{ indicator: { "aria-hidden": true } }}
      styles={{
        // A halo in the page's color keeps the motif apart from the squircle it overlaps.
        indicator: {
          paddingInline: 0,
          filter: "drop-shadow(0 0 1px light-dark(white, var(--mantine-color-dark-7)))",
        },
      }}
    >
      <Tooltip
        label={label}
        withArrow
        openDelay={100}
        events={{ hover: true, focus: true, touch: true }}
      >
        <span
          role="img"
          aria-label={label}
          tabIndex={0}
          style={{
            display: "inline-flex",
            cursor: "default",
            borderRadius: "var(--mantine-radius-md)",
          }}
        >
          <Mark
            color="blue"
            size="xs"
            // The smallest text anywhere is 12px; ten years and more widen the mark to fit.
            style={{ fontSize: 12, ...(wide && { width: 25, letterSpacing: "-0.04em" }) }}
          >
            {tenure.years}
          </Mark>
        </span>
      </Tooltip>
    </Indicator>
  );
}
