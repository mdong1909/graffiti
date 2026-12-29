import { describe, expect, it } from "vite-plus/test";

import {
  cutTitle,
  drawChips,
  editAroundChips,
  findChips,
  saveChips,
  stepOverChip,
} from "./issueChips.ts";

const ISSUES = [
  { number: 4, title: "Gate", href: "/issues?issue=4" },
  { number: 42, title: "Same as #4", href: "/issues?issue=42" },
];

// Written with ~ for the spaces that don't break.
const write = (text: string) => text.replaceAll("~", "\u00A0");
const read = (text: string) => text.replaceAll("\u00A0", "~");

describe("cutTitle", () => {
  it("keeps a short title, and cuts a long one without splitting an emoji", () => {
    expect(cutTitle("Replace the lift sensor")).toBe("Replace the lift sensor");
    expect(cutTitle("Replace the lift sensor on every floor of block 5")).toBe(
      "Replace the lift sensor on ever…",
    );
    expect(cutTitle("🔧".repeat(40))).toBe(`${"🔧".repeat(31)}…`);
  });
});

describe("drawChips", () => {
  it("draws each number it knows, and saves as it was", () => {
    const saved = "See #42, #4 and #9";
    const drawn = drawChips({ text: saved, caret: null }, ISSUES).text;

    expect(read(drawn)).toBe("See #42~Same~as~#4, #4~Gate and #9");
    expect(saveChips(drawn, ISSUES)).toBe(saved);
    expect(drawChips({ text: drawn, caret: null }, ISSUES).text).toBe(drawn);
  });

  it("waits until a number is finished, then keeps the caret after it", () => {
    expect(drawChips({ text: "#4", caret: 2 }, ISSUES)).toEqual({ text: "#4", caret: 2 });
    expect(drawChips({ text: "#4 ", caret: 3 }, ISSUES)).toEqual({
      text: write("#4~Gate "),
      caret: 8,
    });
  });
});

const edit = (before: string, text: string, caret: number) => {
  const edited = editAroundChips(write(before), { text: write(text), caret }, ISSUES);

  return [read(edited.text), edited.caret];
};

/** Types it one key at a time. */
const typeOut = (typed: string) =>
  typed
    .split("")
    .reduce(
      (before, letter) =>
        drawChips(
          editAroundChips(
            before.text,
            { text: before.text + letter, caret: before.text.length + 1 },
            ISSUES,
          ),
          ISSUES,
        ),
      { text: "", caret: 0 } as ReturnType<typeof drawChips>,
    ).text;

describe("drawChips while typing", () => {
  it.each(["#4-03 ", "#4,000 ", "#4.5 ", "#4/2 "])("leaves %s as it's typed", (typed) => {
    expect(typeOut(typed)).toBe(typed);
  });

  it("draws one once what follows can't be part of a number", () => {
    expect(read(typeOut("#4, then #42. "))).toBe("#4~Gate, then #42~Same~as~#4. ");
    expect(read(typeOut("#4-a"))).toBe("#4~Gate-a");
  });
});

describe("editAroundChips", () => {
  it("takes a whole chip out when part of it goes", () => {
    expect(edit("See #4~Gate now", "See #4~Gat now", 10)).toEqual(["See  now", 4]);
    expect(edit("See #4~Gate now", "Sate now", 2)).toEqual(["Sa now", 2]);
  });

  it("keeps a word apart from the chip it's typed against", () => {
    expect(edit("#4~Gate", "#4~Gatea", 8)).toEqual(["#4~Gate a", 9]);
    expect(edit("#4~Gate", "a#4~Gate", 1)).toEqual(["a #4~Gate", 1]);
    expect(edit("a #4~Gate", "a  #4~Gate", 2)).toEqual(["a #4~Gate", 2]);
    expect(edit("#4~Gate", "#4~Gate.", 8)).toEqual(["#4~Gate.", 8]);
  });

  it("keeps the space a chip needs when it's deleted, or a number follows", () => {
    expect(edit("#4~Gate again", "#4~Gateagain", 7)).toEqual(["#4~Gate again", 7]);
    expect(edit("a #4~Gate", "a#4~Gate", 1)).toEqual(["a #4~Gate", 1]);
    expect(edit("#4~Gate #4~Gate", "#4~Gate#4~Gate", 7)).toEqual(["#4~Gate #4~Gate", 7]);
    expect(edit("#4~Gate-", "#4~Gate-5", 9)).toEqual(["#4~Gate -5", 10]);
  });

  it("keeps what's typed over a chip that starts the same", () => {
    const before = write("#4~Gate");
    const typeOver = (text: string) =>
      editAroundChips(before, { text, caret: text.length }, ISSUES, {
        start: 0,
        end: before.length,
      });

    expect(typeOver("#")).toEqual({ text: "#", caret: 1 });
    expect(typeOver("")).toEqual({ text: "", caret: 0 });
  });

  it("leaves an edit elsewhere alone", () => {
    expect(edit("aa #4~Gate", "a #4~Gate", 1)).toEqual(["a #4~Gate", 1]);
  });
});

describe("stepOverChip", () => {
  it("goes past a chip from either side, and to the nearer side from elsewhere", () => {
    const chips = findChips(write("a #4~Gate b"), ISSUES);

    expect(stepOverChip(3, 2, chips)).toBe(9);
    expect(stepOverChip(8, 9, chips)).toBe(2);
    expect(stepOverChip(4, 11, chips)).toBe(2);
    expect(stepOverChip(1, 0, chips)).toBe(1);
  });
});
