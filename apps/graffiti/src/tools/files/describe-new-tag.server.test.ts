import type { AskGemma } from "@graffiti/server/ai/gemma.ts";
import { describe, expect, it } from "vite-plus/test";

import { describeNewTag, pickFreeAliases } from "./describe-new-tag.server";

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

describe("pickFreeAliases", () => {
  it("leaves out the tag's own name, repeats, and what can't be typed as an alias", () => {
    expect(
      pickFreeAliases(
        "Pool",
        ["pool", " Swimming pool ", "swimming  POOL", "", "Pool, spa", "a".repeat(61)],
        [],
      ),
    ).toEqual(["Swimming pool"]);
  });

  it("leaves out another tag's names and a starter tag's the estate doesn't have", () => {
    expect(
      pickFreeAliases(
        "Pool",
        ["Aquatics", "Water", "Janitorial", "Swimming pool"],
        [{ name: "Leaks", aliases: ["Water"] }],
      ),
    ).toEqual(["Aquatics", "Swimming pool"]);
  });

  it("keeps the starter tag that the new one is another name for", () => {
    expect(pickFreeAliases("Elevators", ["Lifts"], [])).toEqual(["Lifts"]);
  });
});
