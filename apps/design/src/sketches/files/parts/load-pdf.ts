import type { PDFDocumentProxy } from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.mjs?url";

// Kept, so going back and forth between the few samples doesn't load them again.
const loaded = new Map<string, Promise<PDFDocumentProxy>>();

export const loadPdf = async (path: string) => {
  const known = loaded.get(path);

  if (known) {
    return await known;
  }

  const loading = openPdf(path);

  loaded.set(path, loading);

  return await loading;
};

const openPdf = async (path: string) => {
  // Loaded here because it only runs in a browser, and the first draw is on the server.
  const pdfjs = await import("pdfjs-dist");

  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

  return await pdfjs.getDocument({ url: path }).promise;
};

export const loadPdfText = async (path: string) => {
  const pdf = await loadPdf(path);
  const pages = await Promise.all(
    Array.from({ length: pdf.numPages }, async (_, index) => {
      const page = await pdf.getPage(index + 1);
      const { items } = await page.getTextContent();

      return items.map((item) => ("str" in item ? item.str : "")).join(" ");
    }),
  );

  return pages.join(" ");
};
