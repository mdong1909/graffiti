import { drawPage } from "./draw-page";
import { MAX_DRAWN_PAGES } from "./drawn-pages";
import type { DrawnPages } from "./drawn-pages";
import { writeResult } from "./read-pdf-result";

/** The longest side of a picture that an AI reads without making it smaller. */
const PICTURE_SIZE = 1568;

const MAX_PICTURE_LENGTH = 300_000;

/** From the best to look at to the smallest, for a page whose picture is too big. */
const ATTEMPTS = [
  { size: PICTURE_SIZE, quality: 0.75 },
  { size: PICTURE_SIZE, quality: 0.5 },
  { size: 1200, quality: 0.5 },
  { size: 1000, quality: 0.35 },
];

/** A few pages of the PDF at `url`, from page `from`, as text for the server to read out of the page. */
export const drawStoredPdf = async (url: string, from: number) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`The PDF answered ${response.status}`);
  }

  const [pdfjs, { default: workerSrc }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"),
  ]);

  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const loading = pdfjs.getDocument({
    data: await response.arrayBuffer(),
    cMapUrl: "/static/cmaps/",
  });

  try {
    const pdf = await loading.promise;
    const drawn: DrawnPages = { pageCount: pdf.numPages, pages: [] };
    const last = Math.min(pdf.numPages, from + MAX_DRAWN_PAGES - 1);

    for (let number = from; number <= last; number += 1) {
      const page = await pdf.getPage(number);
      const { width, height } = page.getViewport({ scale: 1 });
      const canvas = await drawPage(page, PICTURE_SIZE / Math.max(width, height));

      drawn.pages.push({ number, picture: isEmpty(canvas) ? null : takePicture(canvas) });
      page.cleanup();
    }

    return writeResult(drawn);
  } finally {
    await loading.destroy();
  }
};

const takePicture = (canvas: HTMLCanvasElement) => {
  let picture = "";

  for (const { size, quality } of ATTEMPTS) {
    const url = resize(canvas, size).toDataURL("image/jpeg", quality);

    picture = url.slice(url.indexOf(",") + 1);

    if (picture.length <= MAX_PICTURE_LENGTH) {
      break;
    }
  }

  return picture;
};

const resize = (canvas: HTMLCanvasElement, size: number) => {
  const scale = size / Math.max(canvas.width, canvas.height);

  if (scale >= 1) {
    return canvas;
  }

  const smaller = document.createElement("canvas");

  smaller.width = Math.round(canvas.width * scale);
  smaller.height = Math.round(canvas.height * scale);
  smaller.getContext("2d")?.drawImage(canvas, 0, 0, smaller.width, smaller.height);

  return smaller;
};

/** Every point of it has the same colour. */
const isEmpty = (canvas: HTMLCanvasElement) => {
  const data = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data;

  if (!data) {
    return true;
  }

  const points = new Uint32Array(data.buffer);

  return points.every((point) => point === points[0]);
};
