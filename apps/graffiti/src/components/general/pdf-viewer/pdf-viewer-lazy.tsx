/**
 * We need to double wrap the PDFViewer to avoid the following errors:
 *
 * 1. Lazy prevents the pdfjs worker from being bundled
 * 2. onMount guard prevents "Worker not defined"
 */

import { cn } from "@graffiti/ui/lib/utils";
import { lazy, Suspense, useEffect, useState } from "react";

import type { PDFViewerProps } from "./pdf-viewer";
import { PdfViewerLoadingState } from "./pdf-viewer-states";

import classes from "./pdf-viewer.module.css";

const PDFViewer = lazy(async () => import("./pdf-viewer"));

export default function PDFViewerLazy(props: PDFViewerProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  const fallback = (
    <div className={cn(classes.root, props.className)}>
      <PdfViewerLoadingState />
    </div>
  );

  if (!isClient) {
    return fallback;
  }

  return <Suspense fallback={fallback}>{PDFViewer && <PDFViewer {...props} />}</Suspense>;
}
