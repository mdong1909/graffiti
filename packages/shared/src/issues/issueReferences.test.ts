import { describe, expect, it } from "vite-plus/test";

import {
  findIssueNumbers,
  findTypedReference,
  rankIssues,
  splitIssueReferences,
} from "./issueReferences.ts";

describe("splitIssueReferences", () => {
  it("cuts the text at each number and loses none of it", () => {
    expect(splitIssueReferences("Same leak as #42, not (#7).")).toEqual([
      { text: "Same leak as ", number: null },
      { text: "#42", number: 42 },
      { text: ", not (", number: null },
      { text: "#7", number: 7 },
      { text: ").", number: null },
    ]);
  });
});

describe("findIssueNumbers", () => {
  it("gives each number once", () => {
    expect(findIssueNumbers("#42, #7 and #42")).toEqual([42, 7]);
  });

  it.each([
    ["a unit", "Leak at #12-03, #03-12 and #12–03"],
    ["part of a word or an address", "C#5, x#5, #5th and https://example.com/#5 or /page#5"],
    ["an HTML code", "&#39;"],
    ["an amount or a version", "#1,000 and #1.5"],
    ["a number no issue can have", "#0, #007 and #99999999999"],
  ])("doesn't read %s as an issue", (_what, text) => {
    expect(findIssueNumbers(text)).toEqual([]);
  });
});

const typed = (text: string) => findTypedReference(text, text.length)?.query;

describe("findTypedReference", () => {
  it("gives what's typed after the #, a number or a title's words", () => {
    expect(typed("As in #")).toBe("");
    expect(typed("As in #4")).toBe("4");
    expect(typed("As in #lift se")).toBe("lift se");
  });

  it("gives nothing once the number is finished, or in a word", () => {
    expect(typed("As in #42 ")).toBeUndefined();
    expect(typed("As in #42 it")).toBeUndefined();
    expect(typed("page#4")).toBeUndefined();
  });
});

describe("rankIssues", () => {
  const ISSUES = [
    { number: 50, title: "Paint block 5" },
    { number: 51, title: "Lift sensor" },
    { number: 5, title: "Pool pump" },
  ];
  const find = (query: string) => rankIssues(query, ISSUES).map(({ number }) => number);

  it("puts the number itself first, then longer ones, then titles", () => {
    expect(find("5")).toEqual([5, 50, 51]);
    expect(find("sensor")).toEqual([51]);
  });

  it("offers them all before anything is typed, and none that don't match", () => {
    expect(find("")).toEqual([50, 51, 5]);
    expect(find("12-03")).toEqual([]);
  });
});
