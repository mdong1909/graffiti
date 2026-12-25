/**
 * We need to double wrap the PDFViewer to avoid the following errors:
 *
 * 1. Lazy prevents the pdfjs worker from being bundled
 * 2. onMount guard prevents "Worker not defined"
 */

import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import { clsx } from "clsx";
import { lazy, Suspense, useEffect } from "react";

import { preparePdf } from "./pdf-bytes";
import type { PDFViewerProps } from "./pdf-viewer";
import { PdfViewerLoadingState } from "./pdf-viewer-states";

import classes from "./pdf-viewer.module.css";

const loadViewer = async () => await import("./pdf-viewer");

const PDFViewer = lazy(loadViewer);

/** Loads the viewer and starts its worker, so the first PDF someone opens doesn't wait for them. */
export const preparePdfViewer = async () => {
  await loadViewer();
};

export default function PDFViewerLazy(props: PDFViewerProps) {
  const isClient = useIsMounted();

  const fallback = <ViewerLoading {...props} />;

  if (!isClient) {
    return fallback;
  }

  return <Suspense fallback={fallback}>{PDFViewer && <PDFViewer {...props} />}</Suspense>;
}

const ViewerLoading = ({
  className,
  data,
  firstPagePicture,
  zoom,
  maxPageWidth,
}: PDFViewerProps) => {
  // Fetched beside the viewer's code, not after it.
  useEffect(() => {
    if (typeof data === "string") {
      preparePdf(data);
    }
  }, [data]);

  return (
    <div className={clsx(classes.root, className)}>
      <PdfViewerLoadingState
        firstPagePicture={firstPagePicture}
        zoom={zoom}
        maxPageWidth={maxPageWidth}
      />
    </div>
  );
};
