import { MAX_PREVIEW_BYTES, PREVIEW_WIDTH } from "./preview";

// A PDF that takes longer goes up without a picture.
const TIME_LIMIT_MS = 5000;

/** A picture of a PDF's first page, or null when it can't be drawn, as when it needs a password. */
export const drawPreview = async (file: File): Promise<File | null> => {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), TIME_LIMIT_MS);

  const timeUp = new Promise<null>((resolve) => {
    limit.signal.addEventListener("abort", () => resolve(null), { once: true });
  });

  try {
    return await Promise.race([drawFirstPage(file, limit.signal), timeUp]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const drawFirstPage = async (file: File, signal: AbortSignal): Promise<File | null> => {
  // Loaded here because it only runs in a browser, and only an upload needs it.
  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.mjs?url"),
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
    const page = await pdf.getPage(1);
    const { width } = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PREVIEW_WIDTH / width });
    const canvas = document.createElement("canvas");

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    await page.render({ canvas, viewport }).promise;

    const picture = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.9);
    });

    return picture && picture.size <= MAX_PREVIEW_BYTES
      ? new File([picture], "preview.jpg", { type: picture.type })
      : null;
  } finally {
    await loading.destroy();
  }
};
