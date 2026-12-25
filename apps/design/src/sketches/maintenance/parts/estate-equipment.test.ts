import { describe, expect, it } from "vite-plus/test";

import { ISSUES } from "../../issues/parts/estate-issues";
import { listEvents, listNext } from "./estate-equipment";

const record = (number: number, doneIds: ReadonlyArray<string>) =>
  ISSUES.map((issue) => {
    if (issue.number !== number || !issue.visit) {
      return issue;
    }

    const items = issue.visit.items.map((item) =>
      doneIds.includes(item.id) ? { ...item, doneOn: "2026-12-23" } : item,
    );

    return {
      ...issue,
      status: items.every(({ doneOn }) => doneOn !== "") ? ("done" as const) : ("doing" as const),
      visit: { ...issue.visit, items },
    };
  });

const findServicing = (issues: typeof ISSUES, equipmentId: string) => {
  const next = listNext(listEvents(issues), equipmentId).find(({ state }) => state !== "ends");

  return next && [next.on, next.state];
};

describe("listNext", () => {
  it("moves a done item to its next cycle and keeps the visit open for the rest", () => {
    const issues = record(41, ["pump-1"]);

    expect(findServicing(issues, "pump-1")).toEqual(["2027-03-10", "planned"]);
    expect(findServicing(issues, "pump-2")).toEqual(["2026-12-10", "overdue"]);
  });

  it("shows next year's inspection once this one is done", () => {
    expect(findServicing(record(39, ["extinguishers"]), "extinguishers")).toEqual([
      "2028-02-10",
      "planned",
    ]);
  });
});
