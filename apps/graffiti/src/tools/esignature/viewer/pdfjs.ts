import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerSrc from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

// One for every PDF, started as this loads: starting one per PDF makes each wait for the worker's megabyte of script.
const worker = new pdfjs.PDFWorker();

export const openPdf = async (data: Uint8Array) =>
  await pdfjs.getDocument({
    data,
    worker,
    cMapUrl: "/static/cmaps/",
  }).promise;
