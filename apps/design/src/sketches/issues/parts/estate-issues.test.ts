import { describe, expect, it } from "vite-plus/test";

import { getNews, groupIssues, isQuiet, ISSUES } from "./estate-issues";
import type { Issue } from "./estate-issues";

const makeIssue = (changes: Partial<Issue>): Issue => ({
  number: 1,
  title: "",
  description: "",
  status: "todo",
  owner: "Namey McFakerson",
  dueOn: "",
  categories: [],
  followers: [],
  files: [],
  links: [],
  equipmentIds: [],
  visit: null,
  entries: [
    { id: "1", kind: "comment", by: "Namey", on: "2026-12-10", text: "", isUpdate: true },
    { id: "2", kind: "event", by: "Namey", on: "2026-12-16", text: "", isUpdate: false },
  ],
  ...changes,
});

describe("isQuiet", () => {
  it("counts seven days from the last update, not from a change of owner", () => {
    expect(isQuiet(makeIssue({}), "2026-12-16")).toBe(false);
    expect(isQuiet(makeIssue({}), "2026-12-17")).toBe(true);
  });

  it("counts from the due date for servicing", () => {
    const servicing = makeIssue({
      dueOn: "2026-12-20",
      visit: {
        items: [],
        nextOn: "2027-01-20",
      },
    });

    expect(isQuiet(servicing, "2026-12-26")).toBe(false);
    expect(isQuiet(servicing, "2026-12-27")).toBe(true);
  });
});

describe("getNews", () => {
  it("goes back to the update before a deleted comment", () => {
    const issue = makeIssue({
      entries: [
        { id: "1", kind: "comment", by: "Namey", on: "2026-12-10", text: "Quoted", isUpdate: true },
        {
          id: "2",
          kind: "comment",
          by: "Namey",
          on: "2026-12-16",
          text: "",
          isUpdate: true,
          isDeleted: true,
        },
      ],
    });

    expect(getNews(issue)).toBe("Namey: Quoted");
    expect(isQuiet(issue, "2026-12-17")).toBe(true);
  });
});

describe("groupIssues", () => {
  it("puts each issue in one part of the list, the longest quiet first", () => {
    const { quiet, open, servicing, done } = groupIssues(ISSUES, "2026-12-23");

    expect(quiet.map(({ number }) => number)).toEqual([31, 41, 38]);
    expect(servicing.map(({ number }) => number)).toEqual([43, 44, 39]);
    expect(quiet.length + open.length + servicing.length + done.length).toBe(ISSUES.length);
  });
});
