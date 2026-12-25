import { describe, expect, it } from "vite-plus/test";

import { getQuietDays, isOverdue, isQuietReportDue } from "./quiet";

const TODAY = "2026-03-10";

describe("getQuietDays", () => {
  it("starts on the seventh day without an update", () => {
    expect(getQuietDays({ status: "TODO", updatedOn: "2026-03-04" }, TODAY)).toBeNull();
    expect(getQuietDays({ status: "TODO", updatedOn: "2026-03-03" }, TODAY)).toBe(7);
  });

  it("never applies to a finished issue", () => {
    expect(getQuietDays({ status: "DONE", updatedOn: "2026-01-01" }, TODAY)).toBeNull();
  });
});

describe("isQuietReportDue", () => {
  const quiet = { status: "DOING", updatedOn: "2026-02-20" } as const;

  it("comes back a week after the last time, not before", () => {
    expect(isQuietReportDue({ ...quiet, reportedOn: null }, TODAY)).toBe(true);
    expect(isQuietReportDue({ ...quiet, reportedOn: "2026-03-04" }, TODAY)).toBe(false);
    expect(isQuietReportDue({ ...quiet, reportedOn: "2026-03-03" }, TODAY)).toBe(true);
  });
});

describe("isOverdue", () => {
  it("is from the day after it was due, until it's done", () => {
    expect(isOverdue({ status: "TODO", dueOn: TODAY }, TODAY)).toBe(false);
    expect(isOverdue({ status: "TODO", dueOn: "2026-03-09" }, TODAY)).toBe(true);
    expect(isOverdue({ status: "DONE", dueOn: "2026-03-09" }, TODAY)).toBe(false);
    expect(isOverdue({ status: "TODO", dueOn: null }, TODAY)).toBe(false);
  });
});
