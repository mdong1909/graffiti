import { useCurrentEnvelopeRender } from '@graffiti/lib/client-only/providers/envelope-render-provider';
import { PDF_VIEWER_ERROR_MESSAGES } from '@graffiti/lib/constants/pdf-viewer-i18n';
import { cn } from '@graffiti/ui/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { useRef } from 'react';

import type { PDFViewerProps } from './pdf-viewer';
import PDFViewerLazy from './pdf-viewer-lazy';
import type { EnvelopePdfViewerToolbarControl } from './pdf-viewer-toolbar';
import { EnvelopePdfViewerToolbar } from './pdf-viewer-toolbar';
import classes from './pdf-viewer.module.css';

export type EnvelopePdfViewerProps = {
  /**
   * The error message to render when there is an error.
   */
  errorMessage: { title: string; description: string } | null;

  toolbar?: Array<EnvelopePdfViewerToolbarControl>;

  toolbarClassName?: string;
} & Omit<PDFViewerProps, 'data'>;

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
          <Alert variant="destructive" className={classes.errorAlert}>
            <AlertTitle>{errorMessage?.title || PDF_VIEWER_ERROR_MESSAGES.default.title}</AlertTitle>
            <AlertDescription>
              {errorMessage?.description || PDF_VIEWER_ERROR_MESSAGES.default.description}
            </AlertDescription>
          </Alert>
        ) : (
          <div className={cn(classes.state, classes.noDocument)}>
            <p className={classes.noDocumentText}>No document found</p>
          </div>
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
