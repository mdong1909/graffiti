import { markId } from "../core/internal/markId.ts";
import type { ChartColor } from "../core/paint.ts";
import { valueExtent } from "../internal/scale.ts";

/** Where a job is: done and green, done and red, on a runner, or waiting for one. */
export type JobState = "passed" | "failed" | "running" | "queued";

/** A stage of a pipeline, which its jobs sit under: setup, check, test, build. */
export interface PipelineStage {
  readonly id: string;
  readonly label: string;
  readonly color: ChartColor;
}

export interface PipelineStep {
  readonly name: string;
  /** How long it ran, in milliseconds. */
  readonly ms: number;
  readonly failed?: boolean | undefined;
}

/** A job, in milliseconds since the run started. */
export interface PipelineJob {
  readonly id: string;
  readonly name: string;
  /** Its stage's id. */
  readonly stage: string;
  /** The jobs it waited for. */
  readonly needs: ReadonlyArray<string>;
  /** When it was ready to run, when a runner took it, and when it ended. */
  readonly queued: number;
  readonly start: number;
  readonly end: number;
  readonly state: JobState;
  /** 2 and up for a retry. */
  readonly attempt?: number | undefined;
  readonly runner?: string | undefined;
  /** Its steps, one after another from `start`. */
  readonly steps?: ReadonlyArray<PipelineStep> | undefined;
}

/** A row of the Gantt: a stage's heading, a job, or one of an open job's steps. */
export type GanttNode =
  | {
      readonly kind: "stage";
      readonly key: string;
      readonly stage: PipelineStage;
      readonly from: number;
      readonly to: number;
      readonly jobs: ReadonlyArray<GanttNode>;
    }
  | {
      readonly kind: "job";
      readonly key: string;
      readonly job: PipelineJob;
      readonly steps: ReadonlyArray<GanttNode>;
    }
  | {
      readonly kind: "step";
      readonly key: string;
      readonly job: PipelineJob;
      readonly name: string;
      readonly from: number;
      readonly to: number;
      readonly failed: boolean;
    };

/** A job or a step: the rows someone can point at. */
export type GanttItem = Exclude<GanttNode, { kind: "stage" }>;

/**
 * The stages to draw: the ones given, then one for each stage a job names that isn't among them,
 * headed by its id in gray, so no job goes missing while it's counted.
 */
export function pipelineStages(
  stages: ReadonlyArray<PipelineStage>,
  jobs: ReadonlyArray<PipelineJob>,
): ReadonlyArray<PipelineStage> {
  const known = new Set(stages.map((stage) => stage.id));
  const extra: Array<PipelineStage> = [];
  for (const job of jobs) {
    if (!known.has(job.stage)) {
      known.add(job.stage);
      extra.push({ id: job.stage, label: job.stage, color: "gray" });
    }
  }
  return extra.length === 0 ? stages : [...stages, ...extra];
}

/** The pipeline as a tree: stages with jobs, in the stages' order, and each job with its steps. */
export function ganttTree(
  stages: ReadonlyArray<PipelineStage>,
  jobs: ReadonlyArray<PipelineJob>,
): Array<GanttNode> {
  const tree: Array<GanttNode> = [];
  for (const stage of stages) {
    const inStage = jobs.filter((job) => job.stage === stage.id);
    if (inStage.length === 0) {
      continue;
    }
    tree.push({
      kind: "stage",
      // Jobs keep their own ids as keys, so a stage's and a step's are built apart from them.
      key: markId("stage", stage.id),
      stage,
      from: valueExtent(inStage, (job) => job.queued)[0],
      to: valueExtent(inStage, (job) => job.end)[1],
      jobs: inStage.map((job) => {
        let at = job.start;
        const steps: Array<GanttNode> = (job.steps ?? []).map((step) => {
          const from = at;
          at += step.ms;
          return {
            kind: "step",
            key: markId("step", job.id, step.name, from),
            job,
            name: step.name,
            from,
            to: at,
            failed: step.failed ?? false,
          };
        });
        return { kind: "job", key: job.id, job, steps };
      }),
    });
  }
  return tree;
}

/** A node's children in the Gantt's tree: a stage's jobs, or a job's steps. */
export function ganttChildren(node: GanttNode): ReadonlyArray<GanttNode> {
  return node.kind === "stage" ? node.jobs : node.kind === "job" ? node.steps : [];
}

/** A node's key, which is its row's and its bar's id. */
export function ganttKey(node: GanttNode): string {
  return node.key;
}

/**
 * The jobs the run waited on: from the job that ended last, back through the need that finished
 * last, leaving out failed attempts, which a retry stands in for.
 */
export function criticalJobs(jobs: ReadonlyArray<PipelineJob>): Set<string> {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const path = new Set<string>();
  let current = jobs.reduce<PipelineJob | undefined>(
    (last, job) => (!last || job.end > last.end ? job : last),
    undefined,
  );
  while (current && !path.has(current.id)) {
    path.add(current.id);
    current = current.needs
      .map((id) => byId.get(id))
      .filter((job): job is PipelineJob => job !== undefined && job.state !== "failed")
      .reduce<PipelineJob | undefined>(
        (last, job) => (!last || job.end > last.end ? job : last),
        undefined,
      );
  }
  return path;
}

/** What a row spans on the time axis: a job from when it was ready, a step or stage as it ran. */
export function nodeRange(node: GanttNode): { from: number; to: number } {
  return node.kind === "job"
    ? { from: node.job.queued, to: node.job.end }
    : { from: node.from, to: node.to };
}
