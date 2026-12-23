import type { ComponentType } from "react";

import { SectionHeader } from "../Reference.tsx";
import { BeforeAfterDemo } from "./engineering/BeforeAfterDemo.tsx";
import { ChangePointsDemo } from "./engineering/ChangePointsDemo.tsx";
import { ParallelCoordinatesDemo } from "./engineering/ParallelCoordinatesDemo.tsx";

/** The benchmark page's demos, in order; chartIds.test.tsx renders each on its own. */
export const BENCHMARK_DEMOS: ReadonlyArray<ComponentType> = [
  BeforeAfterDemo,
  ChangePointsDemo,
  ParallelCoordinatesDemo,
];

/** Charts for benchmark results: two runs compared, a history per commit, and parameter sweeps. */
export function BenchmarkCharts() {
  return (
    <>
      <SectionHeader
        title="Benchmark charts"
        description="Charts for benchmark results on the same canvas core as the engineering charts: two runs compared benchmark by benchmark, values across commits with where they changed, and parameter sweeps."
      />
      {BENCHMARK_DEMOS.map((Demo) => (
        <Demo key={Demo.name} />
      ))}
    </>
  );
}
