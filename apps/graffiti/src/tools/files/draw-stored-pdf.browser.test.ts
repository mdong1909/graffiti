import { describe, expect, it, vi } from "vite-plus/test";

import { loadExamplePdf } from "../esignature/testing/browser-page";
import { drawStoredPdf } from "./draw-stored-pdf";
import { readDrawnPages } from "./drawn-pages";

const draw = async (from: number) => {
  const pdf = await loadExamplePdf();

  vi.stubGlobal("fetch", async () => new Response(pdf));

  const element = document.createElement("pre");

  element.id = "drawn-pages";
  element.textContent = await drawStoredPdf("/api/ai-files/token", from);

  return readDrawnPages(element.outerHTML);
};

describe("drawStoredPdf", () => {
  it("leaves pictures of the pages in the page, small enough to send", async () => {
    const drawn = await draw(1);

    expect(drawn?.pages[0]).toMatchObject({
      number: 1,
      picture: expect.stringMatching(/^\/9j\//),
    });
    expect(drawn?.pages[0].picture?.length).toBeLessThanOrEqual(300_000);
  });

  it("draws nothing past the last page", async () => {
    expect((await draw(99))?.pages).toEqual([]);
  });
});
