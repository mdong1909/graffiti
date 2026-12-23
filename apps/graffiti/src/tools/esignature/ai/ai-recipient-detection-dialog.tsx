import type { TDetectedRecipientSchema } from "@graffiti/shared/ai/detect-recipients/schema.ts";
import { RECIPIENT_ROLES_DESCRIPTION } from "@graffiti/shared/constants/recipient-roles.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Text, VisuallyHidden } from "@mantine/core";
import { CheckIcon, ShieldCheckIcon, SparkleIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";

import { AvatarWithText } from "~/client/ui/avatar-with-text";

import { AnimatedDocumentScanner } from "./animated-document-scanner";
import { AiApiError, detectRecipients } from "./detect-recipients.client";
import type { DetectRecipientsProgressEvent } from "./detect-recipients.client";
import { renderEnvelopePageImages } from "./render-envelope-page-images";

import dialogs from "../../../client/ui/dialogs.module.css";
import classes from "./ai-detection-dialog.module.css";

type DialogState = "PROMPT" | "PROCESSING" | "REVIEW" | "ERROR" | "RATE_LIMITED";

type AiRecipientDetectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (recipients: Array<TDetectedRecipientSchema>) => void;
  envelopeId: string;
  envelopeItems: Array<{ id: string; envelopeId: string }>;
  teamId: number;
};

const TITLES: Record<DialogState, string> = {
  PROMPT: "Detect recipients",
  PROCESSING: "Detecting recipients",
  REVIEW: "Detected recipients",
  ERROR: "Detection failed",
  RATE_LIMITED: "Too many requests",
};

const DISMISS_LABELS: Record<Exclude<DialogState, "PROCESSING">, string> = {
  PROMPT: "Skip",
  REVIEW: "Cancel",
  ERROR: "Close",
  RATE_LIMITED: "Close",
};

const PROCESSING_MESSAGES = [
  "Reading your document",
  "Analyzing pages",
  "Looking for signature fields",
  "Identifying recipients",
  "Extracting contact details",
  "Almost done",
] as const;

export const AiRecipientDetectionDialog = ({
  open,
  onOpenChange,
  onComplete,
  envelopeId,
  envelopeItems,
  teamId,
}: AiRecipientDetectionDialogProps) => {
  const [state, setState] = useState<DialogState>("PROMPT");
  const [messageIndex, setMessageIndex] = useState(0);
  const [detectedRecipients, setDetectedRecipients] = useState<Array<TDetectedRecipientSchema>>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<DetectRecipientsProgressEvent | null>(null);

  const onDetectClick = useCallback(async () => {
    setState("PROCESSING");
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
          setState("REVIEW");
        },
        onError: (err) => {
          logger.error({ err }, "Detection failed");

          if (err.status === 429) {
            setState("RATE_LIMITED");
            return;
          }

          setError(err.message);
          setState("ERROR");
        },
      });
    } catch (error_) {
      logger.error({ err: error_ }, "Detection failed");

      if (error_ instanceof AiApiError && error_.status === 429) {
        setState("RATE_LIMITED");
        return;
      }

      setError(error_ instanceof Error ? error_.message : "Failed to detect recipients");
      setState("ERROR");
    }
  }, [envelopeId, envelopeItems, teamId]);

  const handleRemoveRecipient = (index: number) => {
    setDetectedRecipients((prev) => prev.filter((_, i) => i !== index));
  };

  const onAddRecipients = () => {
    onComplete(detectedRecipients);
    onOpenChange(false);
    setState("PROMPT");
    setDetectedRecipients([]);
  };

  const onClose = () => {
    onOpenChange(false);
    setState("PROMPT");
    setDetectedRecipients([]);
    setError(null);
    setProgress(null);
  };

  useEffect(() => {
    if (state !== "PROCESSING") {
      return;
    }

    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % PROCESSING_MESSAGES.length);
    }, 4000);

    return () => clearInterval(interval);
  }, [state]);

  return (
    <Dialog
      opened={open}
      onClose={() => state !== "PROCESSING" && onClose()}
      icon={SparkleIcon}
      title={TITLES[state]}
      footer={
        state !== "PROCESSING" && (
          <>
            <Button type="button" variant="default" onClick={onClose}>
              {DISMISS_LABELS[state]}
            </Button>

            {state === "PROMPT" && (
              <Button type="button" onClick={onDetectClick}>
                Detect
              </Button>
            )}

            {state === "REVIEW" && detectedRecipients.length > 0 && (
              <Button type="button" leftSection={<CheckIcon size={16} />} onClick={onAddRecipients}>
                Add recipients
              </Button>
            )}

            {(state === "ERROR" || state === "RATE_LIMITED") && (
              <Button type="button" onClick={onDetectClick}>
                Try again
              </Button>
            )}
          </>
        )
      }
    >
      <FormSection>
        {state === "PROMPT" && (
          <div>
            <Text c="dimmed" size="sm">
              We'll scan your document to find signature fields and identify who needs to sign.
              Detected recipients will be suggested for you to review.
            </Text>

            <Notice tone="neutral" icon={ShieldCheckIcon} className={dialogs.spaced}>
              Your document is processed securely using AI services that don't retain your data.
            </Notice>
          </div>
        )}

        {state === "PROCESSING" && (
          <div className={classes.processing}>
            <AnimatedDocumentScanner />

            <Text c="dimmed" mt="xl">
              {PROCESSING_MESSAGES[messageIndex]}
            </Text>

            {progress && (
              <Text c="dimmed" size="xs" opacity={0.6} mt="xs">
                Page {progress.pagesProcessed} of {progress.totalPages} -{" "}
                {progress.recipientsDetected}{" "}
                {progress.recipientsDetected === 1 ? "recipient" : "recipients"} found
              </Text>
            )}

            <Text c="dimmed" size="xs" opacity={0.6} mt="xs" ta="center" maw="40ch">
              This can take a minute or two depending on the size of your document.
            </Text>

            <div className={classes.dots}>
              {PROCESSING_MESSAGES.map((_, index) => (
                <div
                  key={index}
                  className={classes.dot}
                  data-active={index === messageIndex || undefined}
                />
              ))}
            </div>
          </div>
        )}

        {state === "REVIEW" && (
          <div className={classes.results}>
            {detectedRecipients.length === 0 ? (
              <EmptyNote icon={UserIcon} bordered>
                No recipients were detected in your document. You can add recipients manually in the
                editor.
              </EmptyNote>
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
                              : "?"
                        }
                        primaryText={
                          <Text size="sm" fw={500}>
                            {recipient.name || "Unknown name"}
                          </Text>
                        }
                        secondaryText={
                          <Text component="div" c="dimmed" size="xs">
                            <Text size="xs" fs="italic" opacity={0.7}>
                              {recipient.email || "No email detected"}
                            </Text>
                            <Text size="xs">
                              {RECIPIENT_ROLES_DESCRIPTION[recipient.role].roleName}
                            </Text>
                          </Text>
                        }
                      />

                      <button
                        type="button"
                        className={classes.remove}
                        onClick={() => handleRemoveRecipient(index)}
                      >
                        <VisuallyHidden component="span">Remove recipient</VisuallyHidden>

                        <XIcon size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {state === "ERROR" && (
          <div>
            <Text c="dimmed" size="sm">
              Something went wrong while detecting recipients.
            </Text>

            {error && (
              <Text c="red" size="sm" mt="xs">
                {error}
              </Text>
            )}
          </div>
        )}

        {state === "RATE_LIMITED" && (
          <div>
            <Text c="dimmed" size="sm">
              You've made too many detection requests. Please wait a minute before trying again.
            </Text>
          </div>
        )}
      </FormSection>
    </Dialog>
  );
};
