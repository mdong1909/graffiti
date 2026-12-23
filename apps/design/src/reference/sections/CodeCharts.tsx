import { SectionHeader } from "../Reference.tsx";
import { CodeChurnDemo } from "./engineering/CodeChurnDemo.tsx";
import { CommitGraphDemo } from "./engineering/CommitGraphDemo.tsx";
import { CoverageDemo } from "./engineering/CoverageDemo.tsx";
import { DependencyMatrixDemo } from "./engineering/DependencyMatrixDemo.tsx";

/** Charts about code: its history, its churn and age, its coverage, and its structure. */
export function CodeCharts() {
  return (
    <>
      <SectionHeader
        title="Code charts"
        description="Charts about a repository: its history, where it changes and how old it is, what its tests cover, and how its modules depend on each other. Each is a primitive in @graffiti/charts on the shared canvas core, or on Pierre’s code view where the chart is the code."
      />
      <CommitGraphDemo />
      <CodeChurnDemo />
      <CoverageDemo />
      <DependencyMatrixDemo />
    </>
  );
}
