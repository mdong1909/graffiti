import { describe, expect, it } from "vite-plus/test";

import { describeVocabulary } from "./tag-vocabulary.server";

describe("describeVocabulary", () => {
  it("gives Gemma the tag vocabulary without individual corrections", () => {
    const prompt = describeVocabulary([
      {
        id: "a",
        name: "Works",
        aliases: [],
        description: "",
        filingRules: [],
        rulesEnabled: true,
        color: "blue",
      },
    ]);
    expect(JSON.parse(prompt).terms).toEqual([{ names: ["Works"], meaning: "" }]);
  });
});
