import { describe, expect, it } from "vite-plus/test";

import type { AskGemma } from "../ai/gemma.ts";
import { describeNewTag } from "./describe-new-tag.ts";

const answerWith =
  (answer: unknown): AskGemma =>
  async (options) =>
    options.answer.parse(answer);

const fail: AskGemma = async () => {
  throw new Error("Timed out");
};

describe("describeNewTag", () => {
  it("uses what the AI wrote, within the longest description a tag can have", async () => {
    expect(
      await describeNewTag(
        "Pool",
        [],
        answerWith({ description: ` ${"a".repeat(600)}`, aliases: ["Swimming pool"] }),
      ),
    ).toEqual({
      description: "a".repeat(500),
      aliases: ["Swimming pool"],
    });
  });

  it("falls back to the name when the AI is off, fails or writes nothing", async () => {
    const plain = { description: "Documents about Pool", aliases: [] };

    expect(await describeNewTag("Pool", [], undefined)).toEqual(plain);
    expect(await describeNewTag("Pool", [], fail)).toEqual(plain);
    expect(await describeNewTag("Pool", [], answerWith({ description: " ", aliases: [] }))).toEqual(
      plain,
    );
  });
});
