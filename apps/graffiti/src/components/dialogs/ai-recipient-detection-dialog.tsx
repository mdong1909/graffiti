import { RECIPIENT_ROLES_DESCRIPTION } from '@graffiti/lib/constants/recipient-roles';
import type { TDetectedRecipientSchema } from '@graffiti/lib/server-only/ai/envelope/detect-recipients/schema';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Button } from '@graffiti/ui/primitives/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { Box, Text, VisuallyHidden } from '@mantine/core';
import { CheckIcon, ShieldCheckIcon, UserIcon, XIcon } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';

import { logger } from '@graffiti/lib/utils/logger';
import { renderEnvelopePageImages } from '~/utils/render-envelope-page-images';
import { AiApiError, detectRecipients } from '../../../src/client/ai/detect-recipients.client';
import type { DetectRecipientsProgressEvent } from '../../../src/client/ai/detect-recipients.client';
import { AnimatedDocumentScanner } from '../general/animated-document-scanner';
import classes from './ai-detection-dialog.module.css';
import dialogs from './dialogs.module.css';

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
      <DialogContent hideClose={true}>
        {state === 'PROMPT' && (
          <>
            <DialogHeader>
              <DialogTitle>Detect recipients</DialogTitle>
            </DialogHeader>

            <div>
              <Text c="dimmed" size="sm">
                We'll scan your document to find signature fields and identify who needs to sign. Detected recipients
                will be suggested for you to review.
              </Text>

              <Alert className={dialogs.spaced} variant="neutral">
                <ShieldCheckIcon size={20} className={classes.shield} />
                <AlertDescription>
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

            <div className={classes.processing}>
              <AnimatedDocumentScanner />

              <Text c="dimmed" mt="xl">
                {PROCESSING_MESSAGES[messageIndex]}
              </Text>

              {progress && (
                <Text c="dimmed" size="xs" opacity={0.6} mt="xs">
                  Page {progress.pagesProcessed} of {progress.totalPages} - {progress.recipientsDetected}{' '}
                  {progress.recipientsDetected === 1 ? 'recipient' : 'recipients'} found
                </Text>
              )}

              <Text c="dimmed" size="xs" opacity={0.6} mt="xs" ta="center" maw="40ch">
                This can take a minute or two depending on the size of your document.
              </Text>

              <div className={classes.dots}>
                {PROCESSING_MESSAGES.map((_, index) => (
                  <div key={index} className={classes.dot} data-active={index === messageIndex || undefined} />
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

            <div className={classes.results}>
              {detectedRecipients.length === 0 ? (
                <div className={classes.processing}>
                  <UserIcon size={24} weight="duotone" className={classes.emptyIcon} />
                  <Text c="dimmed" size="sm" ta="center" mt="md">
                    No recipients were detected in your document.
                  </Text>
                  <Text c="dimmed" size="xs" opacity={0.7} ta="center" mt={4}>
                    You can add recipients manually in the editor.
                  </Text>
                </div>
              ) : (
                <>
                  <Text c="dimmed" size="sm">
                    {detectedRecipients.length === 1
                      ? `We found ${detectedRecipients.length} recipient in your document.`
                      : `We found ${detectedRecipients.length} recipients in your document.`}
                  </Text>

                  <ul className={classes.resultList}>
                    {detectedRecipients.map((recipient, index) => (
                      <li key={index} className={classes.resultItem}>
                        <AvatarWithText
                          avatarFallback={
                            recipient.name
                              ? recipient.name.slice(0, 1).toUpperCase()
                              : recipient.email
                                ? recipient.email.slice(0, 1).toUpperCase()
                                : '?'
                          }
                          primaryText={
                            <Text size="sm" fw={500}>
                              {recipient.name || 'Unknown name'}
                            </Text>
                          }
                          secondaryText={
                            <Text component="div" c="dimmed" size="xs">
                              <Text size="xs" fs="italic" opacity={0.7}>
                                {recipient.email || 'No email detected'}
                              </Text>
                              <Text size="xs">{RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}</Text>
                            </Text>
                          }
                        />

                        <button type="button" className={classes.remove} onClick={() => handleRemoveRecipient(index)}>
                          <VisuallyHidden component="span">Remove recipient</VisuallyHidden>

                          <XIcon size={16} aria-hidden="true" />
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
                  <CheckIcon size={16} />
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

            <Box py="md">
              <Text c="dimmed" size="sm">
                Something went wrong while detecting recipients.
              </Text>

              {error && (
                <Text c="red" size="sm" mt="xs">
                  {error}
                </Text>
              )}
            </Box>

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

            <Box py="md">
              <Text c="dimmed" size="sm">
                You've made too many detection requests. Please wait a minute before trying again.
              </Text>
            </Box>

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
