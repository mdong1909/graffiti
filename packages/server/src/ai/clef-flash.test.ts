import { describe, expect, it } from "vite-plus/test";

import { askClefFlash, setClefFlash } from "./clef-flash.ts";

const ask = async (count: number, scoreOf: (instructions: string) => number) => {
  const sizes: Array<number> = [];

  setClefFlash({
    isOn: () => true,
    run: async ({ questions }) => {
      sizes.push(Object.keys(questions).length);

      return JSON.stringify({
        answers: Object.fromEntries(
          Object.entries(questions).map(([id, { instructions }]) => [
            id,
            { noul: scoreOf(instructions) },
          ]),
        ),
      });
    },
  });

  const scores = await askClefFlash({
    text: "Minutes",
    pictures: [],
    questions: new Map(Array.from({ length: count }, (_, index) => [`id-${index}`, `${index}`])),
  });

  return { scores, sizes };
};

describe("askClefFlash", () => {
  it("asks at most 64 questions at once and gives each its own score", async () => {
    const { scores, sizes } = await ask(70, (instructions) => Number(instructions) / 100);

    expect(sizes).toEqual([64, 6]);
    expect(scores.size).toBe(70);
    expect(scores.get("id-3")).toBe(0.03);
    expect(scores.get("id-69")).toBe(0.69);
  });

  it("refuses an answer that leaves a question out or isn't a score", async () => {
    await expect(ask(1, () => 7)).rejects.toThrow();

    setClefFlash({ isOn: () => true, run: async () => JSON.stringify({ answers: {} }) });

    await expect(
      askClefFlash({ text: "", pictures: [], questions: new Map([["id", "Is it?"]]) }),
    ).rejects.toThrow("left a question out");
  });
});
