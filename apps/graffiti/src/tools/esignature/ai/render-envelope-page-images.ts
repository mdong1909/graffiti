import type { TPageImageMeta } from "@graffiti/shared/ai/page-images.ts";
import { getEnvelopeItemPdfUrl } from "@graffiti/shared/utils/envelope-download.ts";
import pMap from "p-map";

export type RenderedPageImage = TPageImageMeta & {
  blob: Blob;
};

type EnvelopeItemRef = {
  id: string;
  envelopeId: string;
};

const PAGE_RENDER_SCALE = 2;
const PAGE_IMAGE_QUALITY = 0.85;

const canvasToJpeg = async (canvas: HTMLCanvasElement) => {
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }

        reject(new Error("Failed to encode page image"));
      },
      "image/jpeg",
      PAGE_IMAGE_QUALITY,
    );
  });
};

/**
 * Render every page of the given envelope items with the pdfjs the editor already loads, so the
 * server never has to rasterize a PDF.
 */
export const renderEnvelopePageImages = async (
  envelopeItems: Array<EnvelopeItemRef>,
  options: { signal?: AbortSignal } = {},
): Promise<Array<RenderedPageImage>> => {
  // Loaded on demand so pdfjs stays out of the main bundle, like the PDF viewer.
  const [pdfjsLib, { default: pdfjsWorker }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.mjs?url"),
  ]);

  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

  const perItem = await pMap(
    envelopeItems,
    async (envelopeItem) => {
      const response = await fetch(
        getEnvelopeItemPdfUrl({ type: "view", envelopeItem, token: undefined }),
        {
          signal: options.signal,
        },
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch PDF data: ${response.status}`);
      }

      const data = new Uint8Array(await response.arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data, cMapUrl: "/static/cmaps/" }).promise;

      try {
        const pages: Array<RenderedPageImage> = [];

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: PAGE_RENDER_SCALE });
          const canvas = document.createElement("canvas");

          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          await page.render({ canvas, viewport }).promise;

          pages.push({
            envelopeItemId: envelopeItem.id,
            pageNumber,
            width: canvas.width,
            height: canvas.height,
            blob: await canvasToJpeg(canvas),
          });

          page.cleanup();
        }

        return pages;
      } finally {
        await pdf.destroy();
      }
    },
    { concurrency: 2 },
  );

  return perItem.flat();
};

export const buildDetectFormData = (payload: object, pageImages: Array<RenderedPageImage>) => {
  const formData = new FormData();

  formData.append(
    "payload",
    JSON.stringify({
      ...payload,
      pages: pageImages.map(({ blob: _blob, ...meta }) => meta),
    }),
  );

  for (const { blob, envelopeItemId, pageNumber } of pageImages) {
    formData.append("pages", blob, `${envelopeItemId}-${pageNumber}.jpg`);
  }

  return formData;
};
