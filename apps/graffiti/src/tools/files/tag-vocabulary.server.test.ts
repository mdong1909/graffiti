import { describe, expect, it } from "vite-plus/test";

import { describeVocabulary } from "./tag-vocabulary.server";

describe("describeVocabulary", () => {
  it("keeps confirmed exclusions after two higher ranked inclusions", () => {
    const examples = ["Include A", "Include B", "Exclude C", "Exclude D"];
    const prompt = describeVocabulary(
      [
        {
          id: "a",
          name: "Works",
          aliases: [],
          description: "",
          filingRules: [],
          monthlyInvoiceDefault: false,
          rulesEnabled: true,
        },
      ],
      new Map([["a", examples]]),
    );
    expect(JSON.parse(prompt).terms[0].examples).toEqual(examples);
  });
});
