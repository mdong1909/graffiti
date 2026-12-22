import { describe, expect, it } from "vite-plus/test";

import { isTemplateRecipientEmailPlaceholder } from "./template.ts";

describe("isTemplateRecipientEmailPlaceholder", () => {
  it("matches the placeholder addresses envelope creation gives unnamed recipients", () => {
    expect(isTemplateRecipientEmailPlaceholder("recipient.1@example.com")).toBe(true);
    expect(isTemplateRecipientEmailPlaceholder("Recipient.12@Example.com")).toBe(true);
  });

  it("does not match real addresses that only contain the pattern", () => {
    expect(isTemplateRecipientEmailPlaceholder("recipient.1@example.com.evil.test")).toBe(false);
    expect(isTemplateRecipientEmailPlaceholder("my.recipient.1@example.com")).toBe(false);
    expect(isTemplateRecipientEmailPlaceholder("recipient.1@documenso.com")).toBe(false);
  });
});
