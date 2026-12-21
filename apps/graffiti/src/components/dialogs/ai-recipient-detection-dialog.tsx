import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import type { TDetectedRecipientSchema } from '@graffiti/lib/server-only/ai/envelope/detect-recipients/schema';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { CheckIcon, ShieldCheckIcon, UserIcon, XIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { logger } from '@graffiti/lib/utils/logger';
import { renderEnvelopePageImages } from '~/utils/render-envelope-page-images';
import { AiApiError, detectRecipients } from '../../../src/client/ai/detect-recipients.client';
import type { DetectRecipientsProgressEvent } from '../../../src/client/ai/detect-recipients.client';
import { AnimatedDocumentScanner } from '../general/animated-document-scanner';

type DialogState = 'PROMPT' | 'PROCESSING' | 'REVIEW' | 'ERROR' | 'RATE_LIMITED';

type AiRecipientDetectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (recipients: Array<TDetectedRecipientSchema>) => void;
  envelopeId: string;
  envelopeItems: Array<{ id: string; envelopeId: string }>;
  teamId: number;
};

const PROCESSING_MESSAGES = [
  'Reading your document',
  'Analyzing pages',
  'Looking for signature fields',
  'Identifying recipients',
  'Extracting contact details',
  'Almost done',
] as const;

export const AiRecipientDetectionDialog = ({
  open,
  onOpenChange,
  onComplete,
  envelopeId,
  envelopeItems,
  teamId,
}: AiRecipientDetectionDialogProps) => {
  const [state, setState] = useState<DialogState>('PROMPT');
  const [messageIndex, setMessageIndex] = useState(0);
  const [detectedRecipients, setDetectedRecipients] = useState<Array<TDetectedRecipientSchema>>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DetectRecipientsProgressEvent | null>(null);

  const onDetectClick = useCallback(async () => {
    setState('PROCESSING');
    setMessageIndex(0);
    setError(null);
    setProgress(null);

    try {
      const pageImages = await renderEnvelopePageImages(envelopeItems);

      await detectRecipients({
        pageImages,
        request: {
          envelopeId,
          teamId,
        },
        onProgress: (progressEvent) => {
          setProgress(progressEvent);
        },
        onComplete: (event) => {
          setDetectedRecipients(event.recipients);
          setState('REVIEW');
        },
        onError: (err) => {
          logger.error({ err }, 'Detection failed');

          if (err.status === 429) {
            setState('RATE_LIMITED');
            return;
          }

          setError(err.message);
          setState('ERROR');
        },
      });
    } catch (error_) {
      logger.error({ err: error_ }, 'Detection failed');

      if (error_ instanceof AiApiError && error_.status === 429) {
        setState('RATE_LIMITED');
        return;
      }

      setError(error_ instanceof Error ? error_.message : 'Failed to detect recipients');
      setState('ERROR');
    }
  }, [envelopeId, envelopeItems, teamId]);

  const handleRemoveRecipient = (index: number) => {
    setDetectedRecipients((prev) => prev.filter((_, i) => i !== index));
  };

  const onAddRecipients = () => {
    onComplete(detectedRecipients);
    onOpenChange(false);
    setState('PROMPT');
    setDetectedRecipients([]);
  };

  const onClose = () => {
    onOpenChange(false);
    setState('PROMPT');
    setDetectedRecipients([]);
    setError(null);
    setProgress(null);
  };

  useEffect(() => {
    if (state !== 'PROCESSING') {
      return;
    }

    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PROCESSING_MESSAGES.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [state]);

  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-lg" hideClose={true}>
        {state === 'PROMPT' && (
          <>
            <DialogHeader>
              <DialogTitle>Detect recipients</DialogTitle>
            </DialogHeader>

            <div>
              <p className="text-muted-foreground text-sm">
                We'll scan your document to find signature fields and identify who needs to sign. Detected recipients
                will be suggested for you to review.
              </p>

              <Alert className="mt-4 flex items-center gap-2 space-y-0" variant="neutral">
                <ShieldCheckIcon className="h-5 w-5 stroke-green-600" />
                <AlertDescription className="mt-0">
                  Your document is processed securely using AI services that don't retain your data.
                </AlertDescription>
              </Alert>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Skip
              </Button>
              <Button type="button" onClick={onDetectClick}>
                Detect
              </Button>
            </DialogFooter>
          </>
        )}

        {state === 'PROCESSING' && (
          <>
            <DialogHeader>
              <DialogTitle>Detecting recipients</DialogTitle>
            </DialogHeader>

            <div className="flex flex-col items-center py-8">
              <AnimatedDocumentScanner />

              <p className="mt-8 text-muted-foreground">{PROCESSING_MESSAGES[messageIndex]}</p>

              {progress && (
                <p className="mt-2 text-muted-foreground/60 text-xs">
                  Page {progress.pagesProcessed} of {progress.totalPages} - {progress.recipientsDetected}{' '}
                  {progress.recipientsDetected === 1 ? 'recipient' : 'recipients'} found
                </p>
              )}

              <p className="mt-2 max-w-[40ch] text-center text-muted-foreground/60 text-xs">
                This can take a minute or two depending on the size of your document.
              </p>

              <div className="mt-4 flex gap-1">
                {PROCESSING_MESSAGES.map((_, index) => (
                  <div
                    key={index}
                    className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                      index === messageIndex ? 'w-4 bg-primary' : 'bg-muted-foreground/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </>
        )}

        {state === 'REVIEW' && (
          <>
            <DialogHeader>
              <DialogTitle>Detected recipients</DialogTitle>
            </DialogHeader>

            <div className="max-h-[400px] overflow-y-auto">
              {detectedRecipients.length === 0 ? (
                <div className="flex flex-col items-center py-8">
                  <UserIcon className="h-12 w-12 text-muted-foreground/50" />
                  <p className="mt-4 text-center text-muted-foreground text-sm">
                    No recipients were detected in your document.
                  </p>
                  <p className="mt-1 text-center text-muted-foreground/70 text-xs">
                    You can add recipients manually in the editor.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-muted-foreground text-sm">
                    {detectedRecipients.length === 1
                      ? `We found ${detectedRecipients.length} recipient in your document.`
                      : `We found ${detectedRecipients.length} recipients in your document.`}
                  </p>

                  <ul className="mt-4 divide-y rounded-lg border">
                    {detectedRecipients.map((recipient, index) => (
                      <li key={index} className="flex items-center justify-between px-4 py-3">
                        <AvatarWithText
                          avatarFallback={
                            recipient.name
                              ? recipient.name.slice(0, 1).toUpperCase()
                              : recipient.email
                                ? recipient.email.slice(0, 1).toUpperCase()
                                : '?'
                          }
                          primaryText={
                            <p className="font-medium text-foreground text-sm">{recipient.name || 'Unknown name'}</p>
                          }
                          secondaryText={
                            <div className="text-muted-foreground text-xs">
                              <p className="text-muted-foreground/70 italic">
                                {recipient.email || 'No email detected'}
                              </p>
                              <p>{RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}</p>
                            </div>
                          }
                        />

                        <button
                          type="button"
                          className="h-8 w-8 p-0 text-muted-foreground/80 hover:text-destructive focus-visible:border-destructive focus-visible:ring-destructive"
                          onClick={() => handleRemoveRecipient(index)}
                        >
                          <span className="sr-only">Remove recipient</span>

                          <XIcon className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>

              {detectedRecipients.length > 0 && (
                <Button type="button" onClick={onAddRecipients}>
                  <CheckIcon className="mr-2 -ml-1 h-4 w-4" />
                  Add recipients
                </Button>
              )}
            </DialogFooter>
          </>
        )}

        {state === 'ERROR' && (
          <>
            <DialogHeader>
              <DialogTitle>Detection failed</DialogTitle>
            </DialogHeader>

            <div className="py-4">
              <p className="text-muted-foreground text-sm">Something went wrong while detecting recipients.</p>

              {error && <p className="mt-2 text-destructive text-sm">{error}</p>}
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>

              <Button type="button" onClick={onDetectClick}>
                Try again
              </Button>
            </DialogFooter>
          </>
        )}

        {state === 'RATE_LIMITED' && (
          <>
            <DialogHeader>
              <DialogTitle>Too many requests</DialogTitle>
            </DialogHeader>

            <div className="py-4">
              <p className="text-muted-foreground text-sm">
                You've made too many detection requests. Please wait a minute before trying again.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>
              <Button type="button" onClick={onDetectClick}>
                Try again
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
