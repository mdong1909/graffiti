import { describe, expect, it } from "vite-plus/test";

import {
  findIssueNumbers,
  findTypedReference,
  rankIssues,
  shortenIssueLinks,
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

describe("shortenIssueLinks", () => {
  const ISSUES = [42, 4].map((number) => ({
    number,
    title: "Replace the pump",
    href: `/issues?issue=${number}`,
  }));
  const shorten = (text: string) =>
    shortenIssueLinks(text, ISSUES, "https://estate.example/issues?issue=7");

  it("puts the number in place of each link, and keeps the words around it", () => {
    expect(
      shorten(
        "See https://estate.example/issues?issue=42.\n(https://estate.example/issues?status=open&issue=4)",
      ),
    ).toBe("See #42.\n(#4)");
  });

  it.each([
    ["another site", "https://other.example/issues?issue=42"],
    ["another page", "https://estate.example/files?issue=42"],
    ["the list", "https://estate.example/issues"],
    ["an issue that isn't among them", "https://estate.example/issues?issue=421"],
    ["an address that isn't one", "https://[issue=42"],
  ])("leaves a link to %s", (_what, text) => {
    expect(shorten(text)).toBe(text);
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
