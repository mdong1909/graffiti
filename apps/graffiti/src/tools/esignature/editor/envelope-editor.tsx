import { PDF_VIEWER_ERROR_MESSAGES } from "@graffiti/shared/constants/pdf-viewer-i18n.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { Badge } from "@graffiti/ui/Badge";
import { Notice } from "@graffiti/ui/Notice";
import { DocumentFrame } from "@graffiti/ui/signing/DocumentFrame";
import { UndoButtons } from "@graffiti/ui/signing/UndoButtons";
import { UnsavedStatus } from "@graffiti/ui/UnsavedStatus";
import { LockSimpleIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import type { ComponentProps } from "react";

import { formatFilePath } from "~/tools/files/paths";

import { EnvelopeGenericPageRenderer } from "../viewer/envelope-generic-page-renderer";
import { EnvelopePdfViewer } from "../viewer/envelope-pdf-viewer";
import { describeSaveFailure } from "./describe-save-failure";
import { EnvelopeEditorFieldsPageRenderer } from "./envelope-editor-fields-page-renderer";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { EnvelopeEditorTitle } from "./envelope-editor-title";
import { EnvelopeFieldsPanel } from "./envelope-fields-panel";
import { LeaveEditorDialog } from "./leave-editor-dialog";

import classes from "./envelope-editor.module.css";

export const EnvelopeEditor = ({ fileId }: { fileId: string }) => {
  const { envelope, editorFields, isEditable, isAutosaving, autosaveFailure, flushAutosave } =
    useCurrentEnvelopeEditor();

  const scrollerRef = useRef<HTMLDivElement>(null);

  const status = STATUSES[envelope.status];
  const problem = autosaveFailure && describeSaveFailure(autosaveFailure);

  const onTryAgain = () => {
    // The status says whether it worked.
    flushAutosave().catch(() => undefined);
  };

  return (
    <div className={classes.root} data-testid="envelope-editor" aria-busy={isAutosaving}>
      <DocumentFrame
        backHref={formatFilePath(fileId)}
        backLabel="Back to file"
        title={<EnvelopeEditorTitle />}
        status={
          problem ? (
            <UnsavedStatus
              why={problem.description}
              isSaving={isAutosaving}
              onTryAgain={problem.canTryAgain ? onTryAgain : undefined}
            />
          ) : (
            <Badge tone={status.tone}>{status.label}</Badge>
          )
        }
      >
        <div className={classes.scroller} ref={scrollerRef}>
          {/* A lost connection passes by itself, and the header says it. What was refused needs doing something. */}
          {problem && autosaveFailure.isRefused && (
            <Notice tone="danger" title={problem.title} className={classes.problem}>
              {problem.description}
            </Notice>
          )}

          {!isEditable && (
            <Notice
              tone="info"
              icon={LockSimpleIcon}
              title="This document has been sent, so it can no longer be edited"
              className={classes.notice}
            >
              Its signers, fields and PDF stay as they were sent, so everyone signs the same
              document. To change them, cancel it and send a new one.
            </Notice>
          )}

          <div className={classes.document}>
            <EnvelopePdfViewer
              customPageRenderer={
                isEditable ? EnvelopeEditorFieldsPageRenderer : EnvelopeGenericPageRenderer
              }
              scrollParentRef={scrollerRef}
              errorMessage={PDF_VIEWER_ERROR_MESSAGES.editor}
              toolbar={["zoom", "fields"]}
              toolbarActions={
                isEditable && (
                  <UndoButtons
                    canUndo={editorFields.canUndo}
                    canRedo={editorFields.canRedo}
                    onUndo={editorFields.undo}
                    onRedo={editorFields.redo}
                  />
                )
              }
            />
          </div>
        </div>

        {isEditable && <EnvelopeFieldsPanel />}
      </DocumentFrame>
      <LeaveEditorDialog />
    </div>
  );
};

const STATUSES: Record<
  DocumentStatus,
  { tone: ComponentProps<typeof Badge>["tone"]; label: string }
> = {
  [DocumentStatus.DRAFT]: { tone: "warning", label: "Draft" },
  [DocumentStatus.PENDING]: { tone: "info", label: "Pending" },
  [DocumentStatus.COMPLETED]: { tone: "positive", label: "Completed" },
  [DocumentStatus.REJECTED]: { tone: "danger", label: "Rejected" },
  [DocumentStatus.CANCELLED]: { tone: "danger", label: "Cancelled" },
};
