import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { getEnvelopeItemPermissions, removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import { Separator } from "@graffiti/ui/primitives/separator";
import { useCurrentEnvelopeEditor } from "@graffiti/ui/providers/envelope-editor-provider";
import {
  ArrowsClockwiseIcon,
  GearIcon,
  PaperPlaneTiltIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { Link } from "@void/react";
import { useMemo, useState } from "react";
import { match } from "ts-pattern";

import { BrandingLogo } from "~/client/layouts/branding-logo";

import { EnvelopeRedistributeDialog } from "../documents/envelope-redistribute-dialog";
import { DocumentAttachmentsPopover } from "./document-attachments-popover";
import { EnvelopeDistributeDialog } from "./envelope-distribute-dialog";
import { EnvelopeItemMatchTitlePopover } from "./envelope-editor-match-title-popover";
import type { EnvelopeItemMatchTitlePrompt } from "./envelope-editor-match-title-popover";
import { EnvelopeEditorSettingsDialog } from "./envelope-editor-settings-dialog";
import { EnvelopeItemTitleInput } from "./envelope-editor-title-input";

import classes from "./envelope-editor-header.module.css";

export default function EnvelopeEditorHeader() {
  const { envelope, isDocument, updateEnvelope, autosaveError, relativePath, editorConfig } =
    useCurrentEnvelopeEditor();

  const {
    general: { allowConfigureEnvelopeTitle },
    actions: { allowAttachments, allowDistributing },
  } = editorConfig;

  const envelopeItemPermissions = useMemo(
    () => getEnvelopeItemPermissions(envelope, envelope.recipients),
    [envelope, envelope.recipients],
  );

  const [matchTitlePrompt, setMatchTitlePrompt] = useState<EnvelopeItemMatchTitlePrompt | null>(
    null,
  );

  // Follows the item while the prompt is up, and drops it once it no longer applies.
  const liveMatchTitlePrompt = followMatchTitlePrompt(matchTitlePrompt, envelope.envelopeItems);

  if (liveMatchTitlePrompt !== matchTitlePrompt) {
    setMatchTitlePrompt(liveMatchTitlePrompt);
  }

  // Downloads and emails are named after the envelope item, not the envelope.
  const onEnvelopeTitleCommit = (title: string) => {
    if (envelope.envelopeItems.length !== 1 || !editorConfig.envelopeItems?.allowConfigureTitle) {
      setMatchTitlePrompt(null);
      return;
    }

    const [envelopeItem] = envelope.envelopeItems;

    // Uploaded envelopes keep `.pdf` in their title, and emails add it back to the file name.
    const currentTitle = removePdfExtension(envelopeItem.title);
    const newTitle = removePdfExtension(title).trim();

    if (newTitle.length === 0 || currentTitle === newTitle) {
      setMatchTitlePrompt(null);
      return;
    }

    setMatchTitlePrompt({ envelopeItemId: envelopeItem.id, currentTitle, newTitle });
  };

  return (
    <nav className={classes.nav}>
      <div className={classes.bar}>
        <div className={classes.start}>
          <Link href="/">
            <BrandingLogo className={classes.logo} />
          </Link>
          <Separator orientation="vertical" className={classes.separator} />

          <div className={classes.title}>
            <EnvelopeItemMatchTitlePopover
              prompt={matchTitlePrompt}
              onClose={() => setMatchTitlePrompt(null)}
            >
              <EnvelopeItemTitleInput
                dataTestId="envelope-title-input"
                disabled={
                  !envelopeItemPermissions.canTitleBeChanged || !allowConfigureEnvelopeTitle
                }
                value={envelope.title}
                onChange={(title) => {
                  updateEnvelope({
                    data: {
                      title,
                    },
                  });
                }}
                onCommit={onEnvelopeTitleCommit}
                placeholder="Envelope Title"
              />
            </EnvelopeItemMatchTitlePopover>

            {envelope.type === EnvelopeType.DOCUMENT &&
              match(envelope.status)
                .with(DocumentStatus.DRAFT, () => (
                  <Badge variant="warning" className={classes.badge}>
                    Draft
                  </Badge>
                ))
                .with(DocumentStatus.PENDING, () => (
                  <Badge variant="secondary" className={classes.badge}>
                    Pending
                  </Badge>
                ))
                .with(DocumentStatus.COMPLETED, () => (
                  <Badge variant="default" className={classes.badge}>
                    Completed
                  </Badge>
                ))
                .with(DocumentStatus.REJECTED, () => (
                  <Badge variant="destructive" className={classes.badge}>
                    Rejected
                  </Badge>
                ))
                .with(DocumentStatus.CANCELLED, () => (
                  <Badge variant="destructive" className={classes.badge}>
                    Cancelled
                  </Badge>
                ))
                .exhaustive()}

            {autosaveError && (
              <>
                <Badge variant="destructive" className={classes.badge}>
                  <WarningIcon className={classes.icon} size={16} />
                  Sync failed, changes not saved
                </Badge>

                <button
                  type="button"
                  className={classes.reload}
                  onClick={() => {
                    window.location.reload();
                  }}
                >
                  <Badge variant="destructive" className={classes.badge}>
                    <ArrowsClockwiseIcon className={classes.icon} size={16} />
                    Reload
                  </Badge>
                </button>
              </>
            )}
          </div>
        </div>

        <div className={classes.end}>
          {allowAttachments && (
            <DocumentAttachmentsPopover envelopeId={envelope.id} buttonSize="sm" />
          )}

          {editorConfig.settings && (
            <EnvelopeEditorSettingsDialog
              trigger={
                <Button variant="outline" size="sm">
                  <GearIcon size={16} />
                </Button>
              }
            />
          )}

          {match({ isDocument, allowDistributing })
            .with({ isDocument: true, allowDistributing: true }, () => (
              <>
                <EnvelopeDistributeDialog
                  documentRootPath={relativePath.documentRootPath}
                  trigger={
                    <Button size="sm">
                      <PaperPlaneTiltIcon className={classes.icon} size={16} />
                      Send Document
                    </Button>
                  }
                />

                <EnvelopeRedistributeDialog
                  envelope={envelope}
                  trigger={
                    <Button size="sm">
                      <PaperPlaneTiltIcon className={classes.icon} size={16} />
                      Resend Document
                    </Button>
                  }
                />
              </>
            ))
            .otherwise(() => null)}
        </div>
      </div>
    </nav>
  );
}

const followMatchTitlePrompt = (
  prompt: EnvelopeItemMatchTitlePrompt | null,
  envelopeItems: Array<{ id: string; title: string }>,
): EnvelopeItemMatchTitlePrompt | null => {
  if (!prompt) {
    return null;
  }

  const [envelopeItem] = envelopeItems;

  if (envelopeItems.length !== 1 || envelopeItem.id !== prompt.envelopeItemId) {
    return null;
  }

  const currentTitle = removePdfExtension(envelopeItem.title);

  if (currentTitle === prompt.newTitle) {
    return null;
  }

  if (currentTitle !== prompt.currentTitle) {
    return {
      ...prompt,
      currentTitle,
    };
  }

  return prompt;
};
