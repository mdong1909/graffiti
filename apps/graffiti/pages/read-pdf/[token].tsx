import { useEffect, useState } from "react";

import { READ_PDF_ELEMENT_ID } from "~/tools/files/read-pdf-result";
import { readStoredPdf } from "~/tools/files/read-stored-pdf";

import type { Props } from "./[token].server";

/** Reads a stored PDF as an uploader's browser would, and leaves what it read in the page for the job that opened it. */
export default function ReadPdfPage({ fileUrl }: Props) {
  const [result, setResult] = useState<string | null>(null);

  useEffect(() => {
    // Left empty when it fails, so the job hears of it at once and not when its time is up.
    void readStoredPdf(fileUrl).then(setResult, () => setResult(""));
  }, [fileUrl]);

  return result === null ? null : <pre id={READ_PDF_ELEMENT_ID}>{result}</pre>;
}
