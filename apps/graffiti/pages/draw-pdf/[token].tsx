import { useEffect, useState } from "react";

import { drawStoredPdf } from "~/tools/files/draw-stored-pdf";
import { DRAWN_PAGES_ELEMENT_ID } from "~/tools/files/drawn-pages";

import type { Props } from "./[token].server";

/** Draws a few pages of a PDF, such as a scan, and leaves them in the page for the server that opened it. */
export default function DrawPdfPage({ fileUrl, from }: Props) {
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    // Left empty when it fails, so the server hears of it at once and not when its time is up.
    void drawStoredPdf(fileUrl, from).then(setResult, () => setResult(""));
  }, [fileUrl, from]);

  return result === null ? null : <pre id={DRAWN_PAGES_ELEMENT_ID}>{result}</pre>;
}
