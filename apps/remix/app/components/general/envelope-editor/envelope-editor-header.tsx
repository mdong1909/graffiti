import { useCurrentEnvelopeEditor } from '@documenso/lib/client-only/providers/envelope-editor-provider';
import { getEnvelopeItemPermissions, removePdfExtension } from '@documenso/lib/utils/envelope';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import { Separator } from '@documenso/ui/primitives/separator';
import { DocumentStatus, EnvelopeType } from '@prisma/client';
import { AlertTriangleIcon, RefreshCwIcon, SendIcon, SettingsIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { match } from 'ts-pattern';

import { EnvelopeDistributeDialog } from '~/components/dialogs/envelope-distribute-dialog';
import { EnvelopeRedistributeDialog } from '~/components/dialogs/envelope-redistribute-dialog';
import { BrandingLogo } from '~/components/general/branding-logo';
import { DocumentAttachmentsPopover } from '~/components/general/document/document-attachments-popover';
import { EnvelopeEditorSettingsDialog } from '~/components/general/envelope-editor/envelope-editor-settings-dialog';

import { EnvelopeItemMatchTitlePopover } from './envelope-editor-match-title-popover';
import type { EnvelopeItemMatchTitlePrompt } from './envelope-editor-match-title-popover';
import { EnvelopeItemTitleInput } from './envelope-editor-title-input';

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

  const [matchTitlePrompt, setMatchTitlePrompt] = useState<EnvelopeItemMatchTitlePrompt | null>(null);

  useEffect(() => {
    if (!matchTitlePrompt) {
      return;
    }

    const [envelopeItem] = envelope.envelopeItems;

    if (envelope.envelopeItems.length !== 1 || envelopeItem.id !== matchTitlePrompt.envelopeItemId) {
      setMatchTitlePrompt(null);
      return;
    }

    const currentTitle = removePdfExtension(envelopeItem.title);

    if (currentTitle === matchTitlePrompt.newTitle) {
      setMatchTitlePrompt(null);
      return;
    }

    if (currentTitle !== matchTitlePrompt.currentTitle) {
      setMatchTitlePrompt((prev) => (prev ? { ...prev, currentTitle } : null));
    }
  }, [envelope.envelopeItems, matchTitlePrompt]);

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
    <nav className="w-full border-border border-b bg-background px-4 py-3 md:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center space-x-4">
          <Link to="/">
            <BrandingLogo className="h-6 w-auto" />
          </Link>
          <Separator orientation="vertical" className="h-6 shrink-0" />

          <div className="flex min-w-0 items-center space-x-2">
            <EnvelopeItemMatchTitlePopover prompt={matchTitlePrompt} onClose={() => setMatchTitlePrompt(null)}>
              <EnvelopeItemTitleInput
                dataTestId="envelope-title-input"
                disabled={!envelopeItemPermissions.canTitleBeChanged || !allowConfigureEnvelopeTitle}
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
                  <Badge variant="warning" className="shrink-0">
                    Draft
                  </Badge>
                ))
                .with(DocumentStatus.PENDING, () => (
                  <Badge variant="secondary" className="shrink-0">
                    Pending
                  </Badge>
                ))
                .with(DocumentStatus.COMPLETED, () => (
                  <Badge variant="default" className="shrink-0">
                    Completed
                  </Badge>
                ))
                .with(DocumentStatus.REJECTED, () => (
                  <Badge variant="destructive" className="shrink-0">
                    Rejected
                  </Badge>
                ))
                .with(DocumentStatus.CANCELLED, () => (
                  <Badge variant="destructive" className="shrink-0">
                    Cancelled
                  </Badge>
                ))
                .exhaustive()}

            {autosaveError && (
              <>
                <Badge variant="destructive" className="shrink-0">
                  <AlertTriangleIcon className="mr-2 h-4 w-4" />
                  Sync failed, changes not saved
                </Badge>

                <button
                  type="button"
                  onClick={() => {
                    window.location.reload();
                  }}
                >
                  <Badge variant="destructive" className="shrink-0">
                    <RefreshCwIcon className="mr-2 h-4 w-4" />
                    Reload
                  </Badge>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center space-x-2">
          {allowAttachments && <DocumentAttachmentsPopover envelopeId={envelope.id} buttonSize="sm" />}

          {editorConfig.settings && (
            <EnvelopeEditorSettingsDialog
              trigger={
                <Button variant="outline" size="sm">
                  <SettingsIcon className="h-4 w-4" />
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
                      <SendIcon className="mr-2 h-4 w-4" />
                      Send Document
                    </Button>
                  }
                />

                <EnvelopeRedistributeDialog
                  envelope={envelope}
                  trigger={
                    <Button size="sm">
                      <SendIcon className="mr-2 h-4 w-4" />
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
