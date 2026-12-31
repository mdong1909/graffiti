import { describe, expect, it, vi } from "vite-plus/test";

import { loadExamplePdf } from "../esignature/testing/browser-page";
import { readReadPdfResult } from "./read-pdf-result";
import { readStoredPdf } from "./read-stored-pdf";

describe("readStoredPdf", () => {
  it("leaves in the page what an uploader's browser would have sent", async () => {
    const pdf = await loadExamplePdf();

    vi.stubGlobal("fetch", async () => new Response(pdf));

    const element = document.createElement("pre");

    element.id = "read-pdf";
    element.textContent = await readStoredPdf("/api/files/token");

    const result = readReadPdfResult(element.outerHTML);

    expect(result?.preview).toMatch(/^\/9j\//);
    expect(JSON.parse(result?.sample ?? "")).toMatchObject({
      text: expect.stringMatching(/\w{3,}/),
      pictures: [],
    });
    expect(result?.text).toMatch(/\w{3,}/);
  });

  it("fails when the link has expired", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 403 }));

    await expect(readStoredPdf("/api/files/token")).rejects.toThrow("403");
  });
});
