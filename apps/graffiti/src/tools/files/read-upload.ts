import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { MAX_PREVIEW_BYTES, PREVIEW_WIDTH } from "./preview";
import { buildSampleText, MAX_SAMPLE_BYTES, MAX_SAMPLE_PICTURES, needsPictures } from "./sample";
import type { FileSample } from "./sample";
import { buildSearchText } from "./search-text";

// A PDF that takes longer goes up with what there is by then.
const TIME_LIMIT_MS = 8000;

/** Big enough to read a page's headings. */
const SAMPLE_PICTURE_SIZE = 1000;

/** What a browser sends with a PDF, under the names of the form's fields. */
type UploadAttachments = {
  /** A picture of its first page. Left out when it can't be drawn, as when it needs a password. */
  preview?: File;
  /** What the AI reads of it. */
  sample?: File;
  /** Its words, for search. */
  text?: File;
};

export const readUpload = async (
  file: File,
  timeLimitMs = TIME_LIMIT_MS,
): Promise<UploadAttachments> => {
  // A photo is drawn by the server.
  if ((await file.slice(0, 5).text()) !== "%PDF-") {
    return {};
  }

  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), timeLimitMs);

  const timeUp = new Promise<void>((resolve) => {
    limit.signal.addEventListener("abort", () => resolve(), { once: true });
  });

  const read: UploadProgress = { pageCount: 0, pages: [], pictures: [] };

  try {
    await Promise.race([readPages(file, read, limit.signal), timeUp]);
  } catch {
    // Whatever was read before it failed still goes.
  } finally {
    clearTimeout(timer);
  }

  const sample = buildSample(read);
  const text = buildSearchText(read.pages).trim();

  return {
    ...(read.preview && { preview: read.preview }),
    ...(sample && { sample }),
    ...(text !== "" && { text: new File([text], "text.txt", { type: "text/plain" }) }),
  };
};

type UploadProgress = {
  preview?: File;
  pageCount: number;
  /** The text of each page read so far. */
  pages: Array<string>;
  /** JPEGs of its first pages, as data URLs. */
  pictures: Array<string>;
};

/** Fills `read` as it goes, so what's there when the time is up can be used. */
const readPages = async (file: File, read: UploadProgress, signal: AbortSignal) => {
  // Loaded here because it only runs in a browser, and only an upload needs it.
  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);
  const data = await file.arrayBuffer();

  signal.throwIfAborted();

  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const loading = pdfjs.getDocument({
    data,
    cMapUrl: "/static/cmaps/",
  });

  // Ends its worker and any page being drawn, which would go on after the upload has.
  signal.addEventListener("abort", () => void loading.destroy(), { once: true });

  try {
    const pdf = await loading.promise;

    read.pageCount = pdf.numPages;
    read.preview = await drawPreview(await pdf.getPage(1));

    for (let number = 1; number <= pdf.numPages; number += 1) {
      signal.throwIfAborted();

      const page = await pdf.getPage(number);

      read.pages.push(await readText(page));
      page.cleanup();
    }

    if (needsPictures(read.pages)) {
      await drawFirstPages(pdf, read.pictures);
    }
  } finally {
    await loading.destroy();
  }
};

const readText = async (page: PDFPageProxy) => {
  const { items } = await page.getTextContent();

  return items
    .map((item) => ("str" in item ? item.str.trim() : ""))
    .filter((text) => text !== "")
    .join(" ");
};

const drawPreview = async (page: PDFPageProxy) => {
  const canvas = await drawPage(page, PREVIEW_WIDTH / page.getViewport({ scale: 1 }).width);

  const picture = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", 0.9);
  });

  return picture && picture.size <= MAX_PREVIEW_BYTES
    ? new File([picture], "preview.jpg", { type: picture.type })
    : undefined;
};

const drawFirstPages = async (pdf: PDFDocumentProxy, pictures: Array<string>) => {
  for (let number = 1; number <= Math.min(pdf.numPages, MAX_SAMPLE_PICTURES); number += 1) {
    const page = await pdf.getPage(number);
    const { width, height } = page.getViewport({ scale: 1 });
    const canvas = await drawPage(page, SAMPLE_PICTURE_SIZE / Math.max(width, height));

    pictures.push(canvas.toDataURL("image/jpeg", 0.7));
  }
};

const drawPage = async (page: PDFPageProxy, scale: number) => {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");

  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);

  await page.render({ canvas, viewport }).promise;

  return canvas;
};

const buildSample = ({ pageCount, pages, pictures }: UploadProgress) => {
  // Without text or pictures there is nothing to go by.
  if (needsPictures(pages) && pictures.length === 0) {
    return undefined;
  }

  const sample: FileSample = {
    text: buildSampleText(pages, pageCount),
    pictures,
  };
  const file = new File([JSON.stringify(sample)], "sample.json", { type: "application/json" });

  return file.size <= MAX_SAMPLE_BYTES ? file : undefined;
};
