import type { PipelineJob, PipelineStage } from "@graffiti/charts/ci-gantt/CiGantt.tsx";

/** A repeatable stream of numbers from 0 to 1, so the demos draw the same on every load. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** A run: its title, its stages, and its jobs. */
export interface Pipeline {
  readonly title: string;
  readonly stages: ReadonlyArray<PipelineStage>;
  readonly jobs: ReadonlyArray<PipelineJob>;
}

export const STAGES: ReadonlyArray<PipelineStage> = [
  { id: "setup", label: "Setup", color: "grape" },
  { id: "check", label: "Check", color: "orange" },
  { id: "test", label: "Test", color: "blue" },
  { id: "build", label: "Build", color: "teal" },
  { id: "verify", label: "Verify", color: "violet" },
  { id: "deploy", label: "Deploy", color: "cyan" },
];

const S = 1000;

function job(
  id: string,
  name: string,
  stage: string,
  needs: ReadonlyArray<string>,
  queued: number,
  wait: number,
  steps: ReadonlyArray<readonly [string, number, boolean?]>,
  extra: Partial<Pick<PipelineJob, "state" | "attempt" | "runner">> = {},
): PipelineJob {
  const start = queued + wait * S;
  const total = steps.reduce((sum, [, seconds]) => sum + seconds * S, 0);
  return {
    id,
    name,
    stage,
    needs,
    queued,
    start,
    end: start + total,
    state: extra.state ?? "passed",
    attempt: extra.attempt ?? 1,
    runner: extra.runner ?? "linux-8",
    steps: steps.map(([stepName, seconds, failed]) => ({
      name: stepName,
      ms: seconds * S,
      failed: failed === true,
    })),
  };
}

function buildPipeline(): ReadonlyArray<PipelineJob> {
  const jobs: Array<PipelineJob> = [];
  const endOf = (id: string) => jobs.find((each) => each.id === id)?.end ?? 0;
  const after = (...ids: ReadonlyArray<string>) => Math.max(...ids.map(endOf));
  jobs.push(
    job("install", "install", "setup", [], 0, 8, [
      ["checkout", 3],
      ["restore cache", 9],
      ["aube install", 38],
      ["save cache", 4],
    ]),
  );
  const ready = after("install");
  jobs.push(
    job("typecheck", "typecheck", "check", ["install"], ready, 6, [
      ["restore", 6],
      ["tsc", 72],
    ]),
    job("lint", "lint", "check", ["install"], ready, 3, [
      ["restore", 6],
      ["vp lint", 29],
    ]),
  );
  [88, 104, 96, 41, 122, 79].forEach((seconds, index) => {
    const n = index + 1;
    const failed = n === 4;
    jobs.push(
      job(
        `test${n}`,
        `test ${n} of 6`,
        "test",
        ["install"],
        ready,
        4 + index * 2,
        [
          ["restore", 6],
          ["vp test", seconds, failed],
          ...(failed ? [] : [["upload report", 3] as const]),
        ],
        failed ? { state: "failed" } : {},
      ),
    );
  });
  jobs.push(
    job(
      "test4b",
      "test 4 of 6",
      "test",
      ["install"],
      after("test4"),
      11,
      [
        ["restore", 6],
        ["vp test", 97],
        ["upload report", 3],
      ],
      { attempt: 2 },
    ),
    job("build", "build", "build", ["typecheck"], after("typecheck"), 4, [
      ["restore", 6],
      ["vp build", 94],
      ["upload artifact", 7],
    ]),
  );
  const built = after("build");
  [118, 156, 131].forEach((seconds, index) => {
    jobs.push(
      job(
        `e2e${index + 1}`,
        `e2e ${index + 1} of 3`,
        "verify",
        ["build"],
        built,
        26 + index * 4,
        [
          ["download artifact", 5],
          ["start preview", 12],
          ["playwright", seconds],
        ],
        { runner: "linux-16" },
      ),
    );
  });
  const needs = [
    "lint",
    "test1",
    "test2",
    "test3",
    "test4b",
    "test5",
    "test6",
    "e2e1",
    "e2e2",
    "e2e3",
  ];
  jobs.push(
    job("deploy", "deploy preview", "deploy", needs, after(...needs), 5, [
      ["download artifact", 4],
      ["void deploy", 31],
      ["smoke check", 8],
    ]),
  );
  return jobs;
}

export const PIPELINE: ReadonlyArray<PipelineJob> = buildPipeline();

/** A monorepo’s run: 300 packages, each checked, tested, and built, about 2,700 steps. */
export function monorepoRun(): Pipeline {
  const rand = random(41);
  const jobs: Array<PipelineJob> = [
    job("install", "install", "setup", [], 0, 6, [
      ["checkout", 4],
      ["restore cache", 11],
      ["aube install", 52],
    ]),
  ];
  const ready = jobs[0]?.end ?? 0;
  const names = [
    "app",
    "shell",
    "presence",
    "feedback",
    "connect",
    "settings",
    "markdown",
    "search",
    "cache",
    "fate",
    "access",
    "demo",
  ];
  for (let index = 0; index < 300; index += 1) {
    const name = `${names[index % names.length]}-${Math.floor(index / names.length) + 1}`;
    const wait = rand() * 90;
    const check = job(`${name}-check`, `${name} check`, "check", ["install"], ready, wait, [
      ["restore", 4],
      ["tsc", 20 + rand() * 60],
      ["lint", 8 + rand() * 20],
    ]);
    const failed = rand() < 0.02;
    const test = job(
      `${name}-test`,
      `${name} test`,
      "test",
      [check.id],
      check.end,
      rand() * 40,
      [
        ["restore", 4],
        ["vp test", 30 + rand() * 140, failed],
        ["report", 2],
      ],
      failed ? { state: "failed" } : {},
    );
    const build = job(
      `${name}-build`,
      `${name} build`,
      "build",
      [check.id],
      check.end,
      rand() * 60,
      [
        ["restore", 4],
        ["vp build", 20 + rand() * 90],
        ["upload", 3],
      ],
    );
    jobs.push(check, test, build);
  }
  const all = jobs.flatMap((each) => (each.stage === "build" ? [each.id] : []));
  jobs.push(
    job("deploy", "deploy previews", "deploy", all, Math.max(...jobs.map((each) => each.end)), 8, [
      ["download", 9],
      ["void deploy", 64],
    ]),
  );
  return {
    title: "main #9310: Monorepo, every package",
    stages: STAGES.filter((stage) => stage.id !== "verify"),
    jobs,
  };
}

export const SMALL_RUN: Pipeline = {
  title: "main #4182: Stream deltas over the socket",
  stages: STAGES,
  jobs: PIPELINE,
};

/** How long each job took in the run before, for comparing. */
export function previousRun(jobs: ReadonlyArray<PipelineJob>): Map<string, number> {
  const rand = random(17);
  return new Map(jobs.map((each) => [each.id, (each.end - each.start) * (0.75 + rand() * 0.4)]));
}
