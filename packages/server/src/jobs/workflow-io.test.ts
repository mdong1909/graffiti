import type { LogFields } from "@graffiti/shared/utils/logger.ts";
import { consoleSink, setLogSink } from "@graffiti/shared/utils/logger.ts";
import { describe, expect, it, onTestFinished } from "vite-plus/test";

import { buildJobInstanceId } from "./ids.ts";
import type { JobStep } from "./workflow-io.ts";
import { createWorkflowJobIo } from "./workflow-io.ts";

const createStep = (): JobStep & { names: Array<string> } => {
  const names: Array<string> = [];

  return {
    names,
    do: async (name, callback) => {
      names.push(name);

      return await callback();
    },
    sleep: async (name) => {
      names.push(name);
    },
  };
};

const recordErrors = () => {
  const logged: Array<LogFields> = [];

  setLogSink((level, _message, fields) => {
    if (level === "error") {
      logged.push(fields);
    }
  });
  onTestFinished(() => setLogSink(consoleSink));

  return logged;
};

describe("createWorkflowJobIo", () => {
  it("runs each task as a step and returns what the task returned", async () => {
    const step = createStep();

    const io = createWorkflowJobIo({ instanceId: "run-1", step, startJob: async () => {} });

    const result = await io.runTask("load", async () => ({ envelopeId: "envelope_1" }));

    expect(result).toEqual({ envelopeId: "envelope_1" });
    expect(step.names).toEqual(["load"]);
  });

  it("returns undefined for a task that returns nothing", async () => {
    const io = createWorkflowJobIo({
      instanceId: "run-1",
      step: createStep(),
      startJob: async () => {},
    });

    expect(await io.runTask("send", async () => {})).toBeUndefined();
  });

  it("starts a child job under an id built from this run and the step key", async () => {
    const started: Array<string> = [];

    const io = createWorkflowJobIo({
      instanceId: "run-1",
      step: createStep(),
      startJob: async ({ id }) => {
        started.push(id);
      },
    });

    await io.triggerJob("send-completed-emails", {
      name: "send.document.completed.emails",
      payload: {},
    });

    expect(started).toEqual([buildJobInstanceId("run-1", "send-completed-emails")]);
  });

  it("uses the id the caller gave for a child job", async () => {
    const started: Array<string> = [];

    const io = createWorkflowJobIo({
      instanceId: "run-1",
      step: createStep(),
      startJob: async ({ id }) => {
        started.push(id);
      },
    });

    await io.triggerJob("seal", { id: "seal-7", name: "internal.seal-document", payload: {} });

    expect(started).toEqual(["seal-7"]);
  });

  it("waits through a step sleep", async () => {
    const step = createStep();

    const io = createWorkflowJobIo({ instanceId: "run-1", step, startJob: async () => {} });

    await io.wait("pause", 1000);

    expect(step.names).toEqual(["pause"]);
  });

  it("logs why a task failed, each time it is tried, and still fails the step", async () => {
    const logged = recordErrors();
    const io = createWorkflowJobIo({
      instanceId: "run-1",
      step: createStep(),
      startJob: async () => {},
    });

    const seal = async () =>
      await io.runTask("sign-pdf", async () => {
        throw new Error("Wrong passphrase");
      });

    await expect(seal()).rejects.toThrow("Wrong passphrase");
    await expect(seal()).rejects.toThrow("Wrong passphrase");

    expect(logged).toEqual([
      {
        jobId: "run-1",
        task: "sign-pdf",
        err: expect.objectContaining({ message: "Wrong passphrase" }),
      },
      {
        jobId: "run-1",
        task: "sign-pdf",
        err: expect.objectContaining({ message: "Wrong passphrase" }),
      },
    ]);
  });
});
