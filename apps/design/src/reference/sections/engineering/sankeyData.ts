// The sankey demo's made-up flows: a team's tokens from harness to outcome, and requests through a
// Worker from route to storage to status.
import type { ChartPaint } from "@graffiti/charts/core/paint.ts";
import type { SankeyPath, SankeyStage } from "@graffiti/charts/sankey/Sankey.tsx";

export interface SankeyFlow {
  readonly stages: ReadonlyArray<SankeyStage>;
  readonly paths: ReadonlyArray<SankeyPath>;
  readonly unit: string;
}

const node = (id: string, label: string, color: ChartPaint) => ({ id, label, color });

function tokenFlow(): SankeyFlow {
  const harnesses = [
    {
      ...node("claude", "Claude Code", { color: "grape" }),
      total: 41.2e6,
      projects: [0.4, 0.25, 0.1, 0.25],
    },
    {
      ...node("codex", "Codex", { color: "orange" }),
      total: 12.6e6,
      projects: [0.2, 0.5, 0.2, 0.1],
    },
  ];
  const kinds = [
    { ...node("cached", "Cached input", { color: "blue" }), share: 0.7 },
    { ...node("input", "Input", { color: "teal" }), share: 0.22 },
    { ...node("output", "Output", { color: "violet" }), share: 0.08 },
  ];
  const projects = [
    { ...node("web", "web-app", { color: "cyan" }), outcomes: [0.7, 0.2, 0.1] },
    { ...node("billing", "billing", { color: "indigo" }), outcomes: [0.55, 0.35, 0.1] },
    { ...node("docs", "docs-site", { color: "pink" }), outcomes: [0.85, 0.05, 0.1] },
    { ...node("infra", "infra", { color: "lime" }), outcomes: [0.4, 0.3, 0.3] },
  ];
  const outcomes = [
    node("merged", "Merged", "ok"),
    node("unmerged", "Unmerged", "slow"),
    node("discarded", "Discarded", { color: "gray" }),
  ];
  const paths: Array<SankeyPath> = [];
  for (const harness of harnesses) {
    for (const kind of kinds) {
      projects.forEach((project, p) => {
        outcomes.forEach((outcome, o) => {
          const value =
            harness.total * kind.share * (harness.projects[p] ?? 0) * (project.outcomes[o] ?? 0);
          paths.push({ steps: [harness.id, kind.id, project.id, outcome.id], value });
        });
      });
    }
  }
  return {
    stages: [
      { label: "Harness", nodes: harnesses },
      { label: "Kind", nodes: kinds },
      { label: "Project", nodes: projects },
      { label: "Outcome", nodes: outcomes },
    ],
    paths,
    unit: "tokens",
  };
}

function requestFlow(): SankeyFlow {
  const routes = [
    {
      ...node("pages", "Pages", { color: "grape" }),
      rate: 420,
      services: [0.55, 0.05, 0.3, 0.05, 0.05],
    },
    {
      ...node("fate", "fate", { color: "indigo" }),
      rate: 1340,
      services: [0.6, 0.08, 0.27, 0.05, 0],
    },
    {
      ...node("live", "Live updates", { color: "violet" }),
      rate: 260,
      services: [0, 0, 0.05, 0.95, 0],
    },
    {
      ...node("hostapi", "Host API", { color: "cyan" }),
      rate: 380,
      services: [0.2, 0.1, 0, 0.7, 0],
    },
  ];
  const services = [
    { ...node("d1", "D1", { color: "orange" }), errors: 0.002 },
    { ...node("r2", "R2", { color: "blue" }), errors: 0.008 },
    { ...node("kv", "KV", { color: "teal" }), errors: 0.0005 },
    { ...node("do", "Durable Objects", { color: "violet" }), errors: 0.021 },
    { ...node("none", "No storage", { color: "gray" }), errors: 0.001 },
  ];
  const outcomes = [
    node("2xx", "2xx", "ok"),
    node("4xx", "4xx", "slow"),
    node("5xx", "5xx", "failing"),
  ];
  const paths: Array<SankeyPath> = [];
  for (const route of routes) {
    services.forEach((service, s) => {
      const value = route.rate * (route.services[s] ?? 0);
      if (value <= 0) {
        return;
      }
      const failed = value * service.errors;
      const refused = value * 0.012;
      paths.push(
        { steps: [route.id, service.id, "2xx"], value: value - failed - refused },
        { steps: [route.id, service.id, "4xx"], value: refused },
        { steps: [route.id, service.id, "5xx"], value: failed },
      );
    });
  }
  return {
    stages: [
      { label: "Route", nodes: routes },
      { label: "Storage", nodes: services },
      { label: "Status", nodes: outcomes },
    ],
    paths,
    unit: "requests a second",
  };
}

export const TOKEN_FLOW = tokenFlow();
export const REQUEST_FLOW = requestFlow();
