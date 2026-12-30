import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Notice } from "@graffiti/ui/Notice";
import { FileTextIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useRef } from "react";
import type { ReactNode } from "react";

import { useCurrentEnvelopeRender } from "./envelope-render-provider";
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

  /** Buttons before the toolbar's own. */
  toolbarActions?: ReactNode;
} & Omit<PDFViewerProps, "data" | "hasFloatingToolbar">;

export const EnvelopePdfViewer = ({
  errorMessage,
  toolbar,
  toolbarClassName,
  toolbarActions,
  className,
  ...props
}: EnvelopePdfViewerProps) => {
  const hasToolbar = toolbar !== undefined && toolbar.length > 0;
  const $el = useRef<HTMLDivElement>(null);

  const { currentEnvelopeItem, renderError, viewerControls } = useCurrentEnvelopeRender();

  if (renderError || !currentEnvelopeItem) {
    return (
      <div ref={$el} className={clsx(classes.viewerFrame, className)} {...props}>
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
        className={clsx(classes.root, className)}
        data={currentEnvelopeItem.data}
        zoom={viewerControls.zoom}
        maxPageWidth={800}
        hasFloatingToolbar={hasToolbar}
      />

      {hasToolbar && (
        <EnvelopePdfViewerToolbar
          controls={toolbar}
          scrollParentRef={props.scrollParentRef}
          className={toolbarClassName}
          actions={toolbarActions}
        />
      )}
    </>
  );
};
