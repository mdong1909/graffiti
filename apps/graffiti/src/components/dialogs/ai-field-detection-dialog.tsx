import type { NormalizedFieldWithContext } from '@graffiti/lib/server-only/ai/envelope/detect-fields/types';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { Label } from '@graffiti/ui/primitives/label';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { CheckIcon, FormInputIcon, ShieldCheckIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { logger } from '@graffiti/lib/utils/logger';
import { renderEnvelopePageImages } from '~/utils/render-envelope-page-images';
import { AiApiError, detectFields } from '../../../src/client/ai/detect-fields.client';
import type { DetectFieldsProgressEvent } from '../../../src/client/ai/detect-fields.client';
import { AnimatedDocumentScanner } from '../general/animated-document-scanner';

type DialogState = 'PROMPT' | 'PROCESSING' | 'REVIEW' | 'ERROR' | 'RATE_LIMITED';

type AiFieldDetectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (fields: Array<NormalizedFieldWithContext>) => void;
  envelopeId: string;
  envelopeItems: Array<{ id: string; envelopeId: string }>;
  teamId: number;
};

const PROCESSING_MESSAGES = [
  'Reading your document',
  'Analyzing page layout',
  'Looking for form fields',
  'Detecting signature areas',
  'Identifying input fields',
  'Mapping fields to recipients',
  'Almost done',
] as const;

const FIELD_TYPE_LABELS: Record<string, string> = {
  SIGNATURE: 'Signature',
  INITIALS: 'Initials',
  NAME: 'Name',
  EMAIL: 'Email',
  DATE: 'Date',
  TEXT: 'Text',
  NUMBER: 'Number',
  CHECKBOX: 'Checkbox',
  RADIO: 'Radio',
};

export const AiFieldDetectionDialog = ({
  open,
  onOpenChange,
  onComplete,
  envelopeId,
  envelopeItems,
  teamId,
}: AiFieldDetectionDialogProps) => {
  const [state, setState] = useState<DialogState>('PROMPT');
  const [messageIndex, setMessageIndex] = useState(0);
  const [detectedFields, setDetectedFields] = useState<Array<NormalizedFieldWithContext>>([]);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState('');
  const [progress, setProgress] = useState<DetectFieldsProgressEvent | null>(null);

  const onDetectClick = useCallback(async () => {
    setState('PROCESSING');
    setMessageIndex(0);
    setError(null);
    setProgress(null);

    try {
      const pageImages = await renderEnvelopePageImages(envelopeItems);

      await detectFields({
        pageImages,
        request: {
          envelopeId,
          teamId,
          context: context || undefined,
        },
        onProgress: (progressEvent) => {
          setProgress(progressEvent);
        },
        onComplete: (event) => {
          setDetectedFields(event.fields);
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

      setError(error_ instanceof Error ? error_.message : 'Failed to detect fields');
      setState('ERROR');
    }
  }, [envelopeId, envelopeItems, teamId, context]);

  const onAddFields = () => {
    onComplete(detectedFields);
    onOpenChange(false);
    setState('PROMPT');
    setDetectedFields([]);
    setContext('');
  };

  const onClose = () => {
    onOpenChange(false);
    setState('PROMPT');
    setDetectedFields([]);
    setError(null);
    setContext('');
    setProgress(null);
  };

  // Group fields by type for summary display
  const fieldCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};

    for (const field of detectedFields) {
      counts[field.type] = (counts[field.type] || 0) + 1;
    }

    return Object.entries(counts).sort(([, a], [, b]) => b - a);
  }, [detectedFields]);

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
              <DialogTitle>Detect fields</DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <p className="text-muted-foreground text-sm">
                We'll scan your document to find form fields like signature lines, text inputs, checkboxes, and more.
                Detected fields will be suggested for you to review.
              </p>

              <Alert className="flex items-center gap-2 space-y-0" variant="neutral">
                <ShieldCheckIcon className="h-5 w-5 stroke-green-600" />
                <AlertDescription className="mt-0">
                  Your document is processed securely using AI services that don't retain your data.
                </AlertDescription>
              </Alert>

              <div className="space-y-1.5">
                <Label htmlFor="context">Context</Label>
                <Textarea
                  id="context"
                  placeholder="David is the Employee, Lucas is the Manager"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  rows={2}
                  className="resize-none"
                />
                <p className="text-muted-foreground text-xs">Help the AI assign fields to the right recipients.</p>
              </div>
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
              <DialogTitle>Detecting fields</DialogTitle>
            </DialogHeader>

            <div className="flex flex-col items-center py-8">
              <AnimatedDocumentScanner />

              <p className="mt-8 text-muted-foreground">{PROCESSING_MESSAGES[messageIndex]}</p>

              {progress && (
                <p className="mt-2 text-muted-foreground/60 text-xs">
                  Page {progress.pagesProcessed} of {progress.totalPages} - {progress.fieldsDetected}{' '}
                  {progress.fieldsDetected === 1 ? 'field' : 'fields'} found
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
              <DialogTitle>Detected fields</DialogTitle>
            </DialogHeader>

            <div className="max-h-[400px] overflow-y-auto">
              {detectedFields.length === 0 ? (
                <div className="flex flex-col items-center py-8">
                  <FormInputIcon className="h-12 w-12 text-muted-foreground/50" />
                  <p className="mt-4 text-center text-muted-foreground text-sm">
                    No fields were detected in your document.
                  </p>
                  <p className="mt-1 text-center text-muted-foreground/70 text-xs">
                    You can add fields manually in the editor.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-muted-foreground text-sm">
                    {detectedFields.length === 1
                      ? `We found ${detectedFields.length} field in your document.`
                      : `We found ${detectedFields.length} fields in your document.`}
                  </p>

                  <ul className="mt-4 divide-y rounded-lg border">
                    {fieldCountsByType.map(([type, count]) => (
                      <li key={type} className="flex items-center justify-between px-4 py-3">
                        <span className="text-sm">{FIELD_TYPE_LABELS[type] || type}</span>
                        <span className="font-medium text-muted-foreground text-sm">{count}</span>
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

              {detectedFields.length > 0 && (
                <Button type="button" onClick={onAddFields}>
                  <CheckIcon className="mr-2 -ml-1 h-4 w-4" />
                  Add fields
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
              <p className="text-muted-foreground text-sm">Something went wrong while detecting fields.</p>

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
