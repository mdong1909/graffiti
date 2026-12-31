import { describe, expect, it } from "vite-plus/test";

import { readReadPdfResult, writeReadPdfResult } from "./read-pdf-result";

const RESULT = {
  preview: "/9j/4AAQ+w==",
  sample: String.raw`{"text":"Fees < $500 & \"up\"","pictures":[]}`,
  text: "</pre><script>alert(1)</script>\u00A0&nbsp;\r\nLift 电梯",
};

describe("readReadPdfResult", () => {
  it("reads back what was written, with nothing a browser would write differently in HTML", () => {
    const written = writeReadPdfResult(RESULT);

    expect(written).not.toMatch(/[<>&\u00A0\r]/);
    expect(
      readReadPdfResult(`<html><body><pre id="read-pdf">${written}</pre></body></html>`),
    ).toEqual(RESULT);
  });

  it("gives nothing for a page that didn't finish, or failed", () => {
    expect(readReadPdfResult("<html><body></body></html>")).toBeNull();
    expect(readReadPdfResult('<pre id="read-pdf"></pre>')).toBeNull();
    expect(readReadPdfResult('<pre id="read-pdf">{"preview":1}</pre>')).toBeNull();
  });
});
