/**
 * We need to double wrap the PDFViewer to avoid the following errors:
 *
 * 1. Lazy prevents the pdfjs worker from being bundled
 * 2. onMount guard prevents "Worker not defined"
 */

import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import { cn } from "@graffiti/ui/lib/utils";
import { lazy, Suspense } from "react";

import type { PDFViewerProps } from "./pdf-viewer";
import { PdfViewerLoadingState } from "./pdf-viewer-states";

import classes from "./pdf-viewer.module.css";

const PDFViewer = lazy(async () => import("./pdf-viewer"));

export default function PDFViewerLazy(props: PDFViewerProps) {
  const isClient = useIsMounted();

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
