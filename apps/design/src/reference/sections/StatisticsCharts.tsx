import type { ComponentType } from "react";

import { SectionHeader } from "../Reference.tsx";
import { CohortTableDemo } from "./engineering/CohortTableDemo.tsx";
import { CorrelationMatrixDemo } from "./engineering/CorrelationMatrixDemo.tsx";
import { HexbinDemo } from "./engineering/HexbinDemo.tsx";

/** The statistics page's demos, in order; chartIds.test.tsx renders each on its own. */
export const STATISTICS_DEMOS: ReadonlyArray<ComponentType> = [
  CorrelationMatrixDemo,
  HexbinDemo,
  CohortTableDemo,
];

/** The statistics charts: canvas primitives for how metrics relate and spread, on made-up data. */
export function StatisticsCharts() {
  return (
    <>
      <SectionHeader
        title="Statistics charts"
        description="Charts for how metrics relate, where dense samples cluster, and how groups hold up over time, drawn on the same canvas core as the engineering charts."
      />
      {STATISTICS_DEMOS.map((Demo) => (
        <Demo key={Demo.name} />
      ))}
    </>
  );
}
