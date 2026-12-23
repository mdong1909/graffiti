import { CiGantt } from "@graffiti/charts/ci-gantt/CiGantt.tsx";
import type { PipelineJob } from "@graffiti/charts/ci-gantt/CiGantt.tsx";
import { Dialog } from "@graffiti/ui/Dialog";
import { Button, Text } from "@mantine/core";
import { ArrowClockwiseIcon, CubeIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";

import { Entry, Variant } from "../../Reference.tsx";
import { SMALL_RUN, monorepoRun, previousRun } from "./ciGanttData.ts";

/** A run with its retry confirmation, and the monorepo's run a menu item away, as the sketch has it. */
function PipelineRun() {
  const [big, setBig] = useState(false);
  const [retrying, setRetrying] = useState<PipelineJob | null>(null);
  const run = useMemo(() => (big ? monorepoRun() : SMALL_RUN), [big]);
  const previous = useMemo(() => previousRun(run.jobs), [run]);
  return (
    <>
      <CiGantt
        key={run.title}
        card={{ title: run.title }}
        stages={run.stages}
        jobs={run.jobs}
        previous={previous}
        initialOpen={big ? [] : ["test4"]}
        onRetry={setRetrying}
        chartActions={() => [
          {
            group: "other",
            label: big ? "Show the small run" : "Show a monorepo run",
            icon: CubeIcon,
            onSelect: () => setBig(!big),
          },
        ]}
      />
      <Dialog
        opened={retrying !== null}
        onClose={() => setRetrying(null)}
        icon={ArrowClockwiseIcon}
        title={`Retry ${retrying?.name ?? ""}?`}
        size="xs"
        footer={
          <>
            <Button variant="default" onClick={() => setRetrying(null)}>
              Cancel
            </Button>
            <Button onClick={() => setRetrying(null)}>Retry job</Button>
          </>
        }
      >
        <Text fz="sm">It runs again on a new runner, and the jobs after it wait for it.</Text>
      </Dialog>
    </>
  );
}

function MonorepoRun() {
  const run = useMemo(() => monorepoRun(), []);
  return <CiGantt card={{ title: run.title }} stages={run.stages} jobs={run.jobs} />;
}

/** The CI Gantt demo, on made-up data. */
export function CiGanttDemo() {
  return (
    <Entry
      name="CiGantt"
      from="@graffiti/charts/ci-gantt/CiGantt.tsx"
      purpose="A pipeline run as a Gantt: stages with their jobs on an elapsed time axis, with time spent waiting for a runner striped, a retry beside the attempt that failed, and the critical path on by default. Click a job or press Enter to see its steps; ↑ and ↓ move between jobs, and every job has a right-click menu with Retry and Compare with the previous run. Only the rows on screen are drawn, so a monorepo’s run of 2,700 steps scrolls like ten jobs."
      wide
    >
      <Variant label="a run with a failed shard and its retry, with a monorepo run in its ⋯ menu">
        <PipelineRun />
      </Variant>
      <Variant label="a monorepo’s 900 jobs">
        <MonorepoRun />
      </Variant>
    </Entry>
  );
}
