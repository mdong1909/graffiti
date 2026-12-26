import { expect, it } from "vite-plus/test";

import { withoutActor } from "./lineSentence.ts";

it("starts a sentence at what was done, and leaves one that names nobody", () => {
  expect(withoutActor("{actor} signed {target}")).toBe("Signed {target}");
  expect(withoutActor("Everyone has signed {target}")).toBe("Everyone has signed {target}");
});
