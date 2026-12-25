import { describe, expect, it, vi } from "vite-plus/test";

import { loadExamplePdf } from "../esignature/testing/browser-page";
import { readUpload } from "./read-upload";

describe("readUpload", () => {
  it("gives a picture of the first page and the text to read it by", async () => {
    const { preview, sample, text } = await readUpload(await loadPdfFile());

    expect(preview?.type).toBe("image/jpeg");
    expect(preview?.size).toBeGreaterThan(1000);
    expect(JSON.parse((await sample?.text()) ?? "")).toMatchObject({
      text: expect.stringMatching(/\w{3,}/),
      pictures: [],
    });
    expect(await text?.text()).toMatch(/\w{3,}/);
  });

  it("goes without them when they take too long, and stops the drawing", async () => {
    const file = await loadPdfFile();
    const toBlob = vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(() => {});
    const terminate = vi.spyOn(Worker.prototype, "terminate");

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    try {
      const reading = readUpload(file);

      await expect.poll(() => toBlob.mock.calls.length).toBe(1);
      expect(terminate).not.toHaveBeenCalled();
      vi.advanceTimersByTime(8000);

      expect(await reading).toEqual({});
    } finally {
      vi.useRealTimers();
    }

    await expect.poll(() => terminate.mock.calls.length).toBe(1);
  });

  it("goes without them for a file that can't be read", async () => {
    expect(await readUpload(new File(["not a PDF"], "lease.pdf"))).toEqual({});
  });
});

const loadPdfFile = async () => new File([await loadExamplePdf()], "example.pdf");
