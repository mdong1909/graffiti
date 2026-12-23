import { paintCss } from "@graffiti/charts/core/paint.ts";
import { TaskGraph } from "@graffiti/charts/task-graph/TaskGraph.tsx";
import { GitBranchIcon, RobotIcon } from "@phosphor-icons/react";

import { Entry, Variant } from "../../Reference.tsx";
import { RUN_EDGES, RUN_NODES, TEAM_EDGES, TEAM_NODES } from "./taskGraphData.ts";

/** The task graph demo, on made-up data. */
export function TaskGraphDemo() {
  return (
    <Entry
      name="TaskGraph"
      from="@graffiti/charts/task-graph/TaskGraph.tsx"
      wide
      purpose="What waits on what, in layers: a pipeline’s jobs, or a coordinator and its workers. Point at a node to light what it waits on and what it unblocks; the longest chain by time is drawn heavier. ⌘-scroll or pinch to zoom, drag to pan, and right-click a node to show only what’s upstream or downstream of it. Phones lay it out top to bottom."
      props={[
        [
          "card",
          "Its title, and its mark: a fork in violet unless given; or a label alone, for none",
        ],
        ["labels", "What each state is called here: Passed for a job, Needs you for a thread"],
        ["legend", "Items before the states, like the longest chain’s color"],
        ["actions", "A node’s own actions, like opening the job"],
        ["selected", "The selected node, with initialSelected and onSelect"],
        ["linkKind", "What the nodes are to linked charts: job for a pipeline"],
      ]}
    >
      <Variant label="a pipeline’s jobs">
        <TaskGraph
          card={{
            title: "main #4182: what each job waits on",
            icon: GitBranchIcon,
            color: "violet",
          }}
          nodes={RUN_NODES}
          edges={RUN_EDGES}
          labels={{ passed: "Passed", failed: "Failed" }}
          legend={[{ id: "longest", label: "Longest chain", color: paintCss({ color: "grape" }) }]}
          linkKind="job"
        />
      </Variant>
      <Variant label="a coordinator and its workers">
        <TaskGraph
          card={{
            title: "Socket rewrite: a coordinator and its workers",
            icon: RobotIcon,
            color: "cyan",
          }}
          nodes={TEAM_NODES}
          edges={TEAM_EDGES}
          labels={{
            running: "Busy",
            waiting: "Needs you",
            passed: "Done",
            failed: "Failed",
            queued: "Not started",
          }}
          linkKind="turn"
        />
      </Variant>
    </Entry>
  );
}
