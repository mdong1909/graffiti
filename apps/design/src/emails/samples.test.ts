import { readdirSync } from "node:fs";

import { describe, expect, it } from "vite-plus/test";

import { renderEmail } from "./render-email.server";
import { ASSETS, EMAIL_SAMPLES } from "./samples.server";

const TEMPLATES = new URL("../../../../packages/email/templates/", import.meta.url);

describe("EMAIL_SAMPLES", () => {
  it("shows every email template", () => {
    const templates = readdirSync(TEMPLATES).map((file) => file.replace(/\.tsx$/, ""));

    expect([...new Set(EMAIL_SAMPLES.map(({ template }) => template))].toSorted()).toEqual(
      templates.toSorted(),
    );
  });

  it("gives each email its own address", () => {
    expect(new Set(EMAIL_SAMPLES.map(({ slug }) => slug)).size).toBe(EMAIL_SAMPLES.length);
  });

  it("finds every image an email shows", async () => {
    const emails = await Promise.all(EMAIL_SAMPLES.map(renderEmail));

    expect(emails.filter(({ html }) => html.includes(ASSETS))).toEqual([]);
  });
});
