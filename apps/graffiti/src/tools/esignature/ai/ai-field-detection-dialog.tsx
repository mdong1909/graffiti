import type { NormalizedFieldWithContext } from "@graffiti/shared/ai/detect-fields/types.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Stack, Text, Button, Textarea } from "@mantine/core";
import { CheckIcon, ShieldCheckIcon, SparkleIcon, TextboxIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { AnimatedDocumentScanner } from "./animated-document-scanner";
import { AiApiError, detectFields } from "./detect-fields.client";
import type { DetectFieldsProgressEvent } from "./detect-fields.client";
import { renderEnvelopePageImages } from "./render-envelope-page-images";

import classes from "./ai-detection-dialog.module.css";

type DialogState = "PROMPT" | "PROCESSING" | "REVIEW" | "ERROR" | "RATE_LIMITED";

type AiFieldDetectionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (fields: Array<NormalizedFieldWithContext>) => void;
  envelopeId: string;
  envelopeItems: Array<{ id: string; envelopeId: string }>;
  teamId: number;
};

const TITLES: Record<DialogState, string> = {
  PROMPT: "Detect fields",
  PROCESSING: "Detecting fields",
  REVIEW: "Detected fields",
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
  "Analyzing page layout",
  "Looking for form fields",
  "Detecting signature areas",
  "Identifying input fields",
  "Mapping fields to recipients",
  "Almost done",
] as const;

const FIELD_TYPE_LABELS: Record<string, string> = {
  SIGNATURE: "Signature",
  INITIALS: "Initials",
  NAME: "Name",
  EMAIL: "Email",
  DATE: "Date",
  TEXT: "Text",
  NUMBER: "Number",
  CHECKBOX: "Checkbox",
  RADIO: "Radio",
};

export const AiFieldDetectionDialog = ({
  open,
  onOpenChange,
  onComplete,
  envelopeId,
  envelopeItems,
  teamId,
}: AiFieldDetectionDialogProps) => {
  const [state, setState] = useState<DialogState>("PROMPT");
  const [messageIndex, setMessageIndex] = useState(0);
  const [detectedFields, setDetectedFields] = useState<Array<NormalizedFieldWithContext>>([]);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [progress, setProgress] = useState<DetectFieldsProgressEvent | null>(null);

  const onDetectClick = useCallback(async () => {
    setState("PROCESSING");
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

      setError(error_ instanceof Error ? error_.message : "Failed to detect fields");
      setState("ERROR");
    }
  }, [envelopeId, envelopeItems, teamId, context]);

  const onAddFields = () => {
    onComplete(detectedFields);
    onOpenChange(false);
    setState("PROMPT");
    setDetectedFields([]);
    setContext("");
  };

  const onClose = () => {
    onOpenChange(false);
    setState("PROMPT");
    setDetectedFields([]);
    setError(null);
    setContext("");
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

            {state === "REVIEW" && detectedFields.length > 0 && (
              <Button type="button" leftSection={<CheckIcon size={16} />} onClick={onAddFields}>
                Add fields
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
          <Stack gap="md">
            <Text c="dimmed" size="sm">
              We'll scan your document to find form fields like signature lines, text inputs,
              checkboxes, and more. Detected fields will be suggested for you to review.
            </Text>

            <Notice tone="neutral" icon={ShieldCheckIcon}>
              Your document is processed securely using AI services that don't retain your data.
            </Notice>

            <Textarea
              id="context"
              label="Context"
              description="Help the AI assign fields to the right recipients."
              inputWrapperOrder={["label", "input", "description", "error"]}
              placeholder="David is the Employee, Lucas is the Manager"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              rows={2}
              classNames={{ input: classes.noResize }}
            />
          </Stack>
        )}

        {state === "PROCESSING" && (
          <div className={classes.processing}>
            <AnimatedDocumentScanner />

            <Text c="dimmed" mt="xl">
              {PROCESSING_MESSAGES[messageIndex]}
            </Text>

            {progress && (
              <Text c="dimmed" size="xs" opacity={0.6} mt="xs">
                Page {progress.pagesProcessed} of {progress.totalPages} - {progress.fieldsDetected}{" "}
                {progress.fieldsDetected === 1 ? "field" : "fields"} found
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
            {detectedFields.length === 0 ? (
              <EmptyNote icon={TextboxIcon} bordered>
                No fields were detected in your document. You can add fields manually in the editor.
              </EmptyNote>
            ) : (
              <>
                <Text c="dimmed" size="sm">
                  {detectedFields.length === 1
                    ? `We found ${detectedFields.length} field in your document.`
                    : `We found ${detectedFields.length} fields in your document.`}
                </Text>

                <ul className={classes.resultList}>
                  {fieldCountsByType.map(([type, count]) => (
                    <li key={type} className={classes.resultItem}>
                      <Text span size="sm">
                        {FIELD_TYPE_LABELS[type] || type}
                      </Text>
                      <Text span size="sm" fw={500} c="dimmed">
                        {count}
                      </Text>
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
              Something went wrong while detecting fields.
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
