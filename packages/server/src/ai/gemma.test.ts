import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { askGemma, setGemma } from "./gemma.ts";

const ask = async (answers: Array<string>) => {
  let calls = 0;

  setGemma({
    isOn: () => true,
    run: async () => {
      calls += 1;

      return JSON.stringify({ choices: [{ message: { content: answers[calls - 1] } }] });
    },
  });

  const answer = await askGemma({
    instructions: "Name it",
    text: "A gate",
    answer: z.object({ name: z.string() }),
  });

  return { answer, calls };
};

describe("askGemma", () => {
  it("asks once more when an answer is cut off or has the wrong shape", async () => {
    expect(await ask(['{"name":"Ga', '{"name":"Gate"}'])).toEqual({
      answer: { name: "Gate" },
      calls: 2,
    });
    expect(await ask(['{"title":"Gate"}', '{"name":"Gate"}'])).toMatchObject({ calls: 2 });
  });

  it("gives up after the second", async () => {
    await expect(ask(["", ""])).rejects.toThrow();
  });
});
