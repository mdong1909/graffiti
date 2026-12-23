import type { TaskGraphEdge, TaskGraphNode } from "@graffiti/charts/task-graph/TaskGraph.tsx";

const S = 1000;
const M = 60 * S;

/** A made-up pipeline run: each job, how long it ran, where, and what it needed first. */
const RUN: ReadonlyArray<{
  id: string;
  name: string;
  seconds: number;
  needs: ReadonlyArray<string>;
  failed?: boolean;
  again?: boolean;
  runner?: string;
}> = [
  { id: "install", name: "install", seconds: 54, needs: [] },
  { id: "typecheck", name: "typecheck", seconds: 78, needs: ["install"] },
  { id: "lint", name: "lint", seconds: 35, needs: ["install"] },
  { id: "test1", name: "test 1 of 6", seconds: 97, needs: ["install"] },
  { id: "test2", name: "test 2 of 6", seconds: 113, needs: ["install"] },
  { id: "test3", name: "test 3 of 6", seconds: 105, needs: ["install"] },
  { id: "test4", name: "test 4 of 6", seconds: 47, needs: ["install"], failed: true },
  { id: "test5", name: "test 5 of 6", seconds: 131, needs: ["install"] },
  { id: "test6", name: "test 6 of 6", seconds: 88, needs: ["install"] },
  { id: "test4b", name: "test 4 of 6", seconds: 106, needs: ["install"], again: true },
  { id: "build", name: "build", seconds: 107, needs: ["typecheck"] },
  { id: "e2e1", name: "e2e 1 of 3", seconds: 135, needs: ["build"], runner: "linux-16" },
  { id: "e2e2", name: "e2e 2 of 3", seconds: 173, needs: ["build"], runner: "linux-16" },
  { id: "e2e3", name: "e2e 3 of 3", seconds: 148, needs: ["build"], runner: "linux-16" },
  {
    id: "deploy",
    name: "deploy preview",
    seconds: 43,
    needs: ["lint", "test1", "test2", "test3", "test4b", "test5", "test6", "e2e1", "e2e2", "e2e3"],
  },
];

export const RUN_NODES: ReadonlyArray<TaskGraphNode> = RUN.map((job) => ({
  id: job.id,
  label: job.again ? `${job.name}, again` : job.name,
  sub: job.runner ?? "linux-8",
  state: job.failed ? "failed" : "passed",
  ms: job.seconds * S,
}));

export const RUN_EDGES: ReadonlyArray<TaskGraphEdge> = RUN.flatMap((job) =>
  job.needs.map((need) => ({ from: need, to: job.id })),
);

/** A coordinator and the workers it handed parts of a rewrite to. */
export const TEAM_NODES: ReadonlyArray<TaskGraphNode> = [
  {
    id: "plan",
    label: "Plan the socket rewrite",
    sub: "coordinator",
    state: "running",
    ms: 41 * M,
  },
  { id: "protocol", label: "Socket protocol", state: "passed", ms: 52 * M },
  { id: "rooms", label: "Room snapshots", state: "passed", ms: 38 * M },
  { id: "migrate", label: "Migrate old threads", state: "failed", ms: 17 * M },
  { id: "reconnect", label: "Client reconnect", state: "waiting", ms: 29 * M },
  { id: "load", label: "Load test at 10k", state: "running", ms: 22 * M },
  { id: "docs", label: "Write the guide", state: "queued", ms: 0 },
  { id: "merge", label: "Merge to main", sub: "coordinator", state: "queued", ms: 0 },
];

export const TEAM_EDGES: ReadonlyArray<TaskGraphEdge> = [
  { from: "plan", to: "protocol" },
  { from: "plan", to: "rooms" },
  { from: "plan", to: "migrate" },
  { from: "protocol", to: "reconnect" },
  { from: "rooms", to: "load" },
  { from: "reconnect", to: "load" },
  { from: "load", to: "docs" },
  { from: "migrate", to: "merge" },
  { from: "docs", to: "merge" },
];
