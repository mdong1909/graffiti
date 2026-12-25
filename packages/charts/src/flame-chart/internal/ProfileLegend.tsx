import type { ReactElement } from "react";

import { ChartLegend } from "../../ChartLegend.tsx";
import { paintCss } from "../../core/paint.ts";
import type { Profile, ProfileColorBy } from "../profile.ts";

/**
 * The key over a profile chart: its packages, or a scale for own time or change. Colored by
 * change, it names both hues (blue shrank, red grew, gray the same) and, given `only`, the
 * striped bars of stacks only one run has.
 */
export function ProfileLegend({
  profile,
  colorBy,
  only,
}: {
  profile: Profile;
  colorBy: ProfileColorBy;
  /** Which run's own stacks are drawn striped: new ones sized by after, gone ones by before. */
  only?: "after" | "before" | undefined;
}): ReactElement {
  if (colorBy === "package") {
    return (
      <ChartLegend
        align="start"
        items={(profile.packages ?? []).map((each) => ({
          id: each.id,
          label: each.label,
          color: paintCss({ color: each.color }),
        }))}
      />
    );
  }
  if (colorBy === "heat") {
    return (
      <ChartLegend align="start" ramp={{ scale: "heat", from: "Less own time", to: "More" }} />
    );
  }
  return (
    <ChartLegend
      align="start"
      ramp={{ scale: "diff", from: "Shrank", to: "Grew" }}
      items={
        only
          ? [
              {
                id: only,
                label: only === "after" ? "New since before" : "Gone since before",
                mark: { kind: "fill", paint: { diff: only === "after" ? 1 : -1 }, hatched: true },
              },
            ]
          : undefined
      }
    />
  );
}
