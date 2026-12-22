import { useCurrentEnvelopeRender } from "@graffiti/lib/client-only/providers/envelope-render-provider";
import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/lib/constants/pdf-viewer-i18n";
import { cn } from "@graffiti/ui/lib/utils";
import { EmptyNote } from "@graffiti/ui/primitives/empty-note";
import { Notice } from "@graffiti/ui/primitives/notice";
import { FileTextIcon } from "@phosphor-icons/react";
import { useRef } from "react";

import type { PDFViewerProps } from "./pdf-viewer";
import PDFViewerLazy from "./pdf-viewer-lazy";
import type { EnvelopePdfViewerToolbarControl } from "./pdf-viewer-toolbar";
import { EnvelopePdfViewerToolbar } from "./pdf-viewer-toolbar";

import classes from "./pdf-viewer.module.css";

export type EnvelopePdfViewerProps = {
  /**
   * The error message to render when there is an error.
   */
  errorMessage: { title: string; description: string } | null;

  toolbar?: Array<EnvelopePdfViewerToolbarControl>;

  toolbarClassName?: string;
} & Omit<PDFViewerProps, "data">;

export const EnvelopePdfViewer = ({
  errorMessage,
  toolbar,
  toolbarClassName,
  className,
  ...props
}: EnvelopePdfViewerProps) => {
  const $el = useRef<HTMLDivElement>(null);

  const { currentEnvelopeItem, renderError, viewerControls } = useCurrentEnvelopeRender();

  if (renderError || !currentEnvelopeItem) {
    return (
      <div ref={$el} className={cn(classes.viewerFrame, className)} {...props}>
        {renderError ? (
          <Notice
            tone="danger"
            title={errorMessage?.title || PDF_VIEWER_ERROR_MESSAGES.default.title}
            className={classes.errorAlert}
          >
            {errorMessage?.description || PDF_VIEWER_ERROR_MESSAGES.default.description}
          </Notice>
        ) : (
          <EmptyNote icon={FileTextIcon} bordered>
            No document found
          </EmptyNote>
        )}
      </div>
    );
  }

  return (
    <>
      <PDFViewerLazy
        key={`${currentEnvelopeItem.envelopeId}-${currentEnvelopeItem.id}`}
        {...props}
        className={cn(classes.root, className)}
        data={currentEnvelopeItem.data}
        zoom={viewerControls.zoom}
        maxPageWidth={800}
      />

      {toolbar && toolbar.length > 0 && (
        <EnvelopePdfViewerToolbar
          controls={toolbar}
          scrollParentRef={props.scrollParentRef}
          className={toolbarClassName}
        />
      )}
    </>
  );
};
