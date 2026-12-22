import { describe, expect, it } from "vite-plus/test";

import { buildCronJobInstanceId, buildJobInstanceId, isDuplicateInstanceError } from "./ids.ts";

describe("buildJobInstanceId", () => {
  it("gives the same id for the same parts", () => {
    expect(buildJobInstanceId("internal.seal-document-sweep", "1766235600000")).toBe(
      buildJobInstanceId("internal.seal-document-sweep", "1766235600000"),
    );
  });

  it("gives different ids for different scheduled times", () => {
    expect(buildJobInstanceId("internal.seal-document-sweep", "1766235600000")).not.toBe(
      buildJobInstanceId("internal.seal-document-sweep", "1766236500000"),
    );
  });

  it("keeps parts that sanitise to the same text apart", () => {
    expect(buildJobInstanceId("a.b")).not.toBe(buildJobInstanceId("a-b"));
  });

  it("only uses characters a workflow instance id allows, within 100 characters", () => {
    const id = buildJobInstanceId("send.signing.requested.email", "x".repeat(300), "ünïcode ✓");

    expect(id).toMatch(/^[A-Za-z0-9_][A-Za-z0-9_-]*$/);
    expect(id.length).toBeLessThanOrEqual(100);
  });

  it("starts with a hash when nothing readable is left", () => {
    expect(buildJobInstanceId("...")).toMatch(/^[0-9a-f]{24}$/);
  });
});

describe("isDuplicateInstanceError", () => {
  it("recognises the already exists error", () => {
    expect(isDuplicateInstanceError(new Error("instance.already_exists: id taken"))).toBe(true);
  });

  it("does not treat other errors as duplicates", () => {
    expect(isDuplicateInstanceError(new Error("Network connection lost"))).toBe(false);
  });
});

describe("buildCronJobInstanceId", () => {
  it("builds the same id as the job name and the scheduled time joined", () => {
    expect(buildCronJobInstanceId("internal.cleanup-rate-limits", 1_766_235_600_000)).toBe(
      buildJobInstanceId("internal.cleanup-rate-limits", "1766235600000"),
    );
  });

  it("starts with the job name and the time so a run is easy to find", () => {
    expect(buildCronJobInstanceId("internal.cleanup-rate-limits", 1_766_235_600_000)).toMatch(
      /^internal-cleanup-rate-limits-1766235600000-[0-9a-f]{24}$/,
    );
  });
});
