import { describe, expect, it } from "vite-plus/test";

import { completeMention, findTypedMention, splitMentions } from "./textMentions.ts";

const CASEY = { id: 1, name: "Casey" };
const CASEY_EXAMPLE = { id: 2, name: "Casey Example" };
const NAMEY = { id: 3, name: "Namey (Block B)" };
const PEOPLE = [CASEY, CASEY_EXAMPLE, NAMEY];

const namedIn = (text: string, people = PEOPLE) =>
  splitMentions(text, people).flatMap((part) => part.people.map(({ id }) => id));

describe("splitMentions", () => {
  it("cuts the text at each whole name and loses none of it", () => {
    expect(splitMentions("Ask @Casey Example’s team, @namey (block b).", PEOPLE)).toEqual([
      { text: "Ask ", people: [] },
      { text: "@Casey Example", people: [CASEY_EXAMPLE] },
      { text: "’s team, ", people: [] },
      { text: "@namey (block b)", people: [NAMEY] },
      { text: ".", people: [] },
    ]);
  });

  it("reads the longest name, and never part of a word or an email address", () => {
    expect(namedIn("@Casey Examples")).toEqual([CASEY.id]);
    expect(namedIn("@Caseys and hello@Casey and Casey")).toEqual([]);
  });

  it("names everyone who shares a name", () => {
    expect(namedIn("@Casey", [CASEY, { id: 9, name: "Casey" }])).toEqual([1, 9]);
  });

  it("names nobody when there is nobody to name", () => {
    expect(splitMentions("@Casey", [])).toEqual([{ text: "@Casey", people: [] }]);
    expect(namedIn("@ and @", [{ id: 1, name: " " }])).toEqual([]);
  });
});

describe("findTypedMention", () => {
  const typed = (text: string) => findTypedMention(text, text.length, PEOPLE)?.query;

  it("gives what's typed after the @, spaces and all", () => {
    expect(typed("Ask @")).toBe("");
    expect(typed("Ask @casey ex")).toBe("casey ex");
  });

  it("gives nothing in an email address, after a bare @ or once a name is finished", () => {
    expect(typed("casey@exam")).toBeUndefined();
    expect(typed("Meet @ 5")).toBeUndefined();
    expect(typed("Ask @Casey Example ")).toBeUndefined();
  });

  it("looks only before the caret", () => {
    expect(findTypedMention("Ask @ca about it", 7, PEOPLE)).toEqual({
      start: 4,
      end: 7,
      query: "ca",
    });
  });
});

describe("completeMention", () => {
  it("puts the whole name in place, with one space after it", () => {
    expect(completeMention("Ask @ca about it", { start: 4, end: 7, query: "ca" }, "Casey")).toEqual(
      {
        text: "Ask @Casey about it",
        caret: 11,
      },
    );
  });
});
