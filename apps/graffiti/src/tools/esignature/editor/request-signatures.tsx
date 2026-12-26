import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentDistributionMethod } from "@graffiti/shared/records/enums.ts";
import { hasOverlappingFields } from "@graffiti/shared/utils/fields-overlap.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { formatSigningLink, isCcRecipient } from "@graffiti/shared/utils/recipients.ts";
import {
  describeMissingForSigning,
  getRecipientLabel,
} from "@graffiti/shared/utils/signing-request.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { SkeletonBlock, SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { RequestSignaturesButton } from "@graffiti/ui/signing/FieldsPanel";
import { ShareLinksDialog } from "@graffiti/ui/signing/ShareLinksDialog";
import { SignerDot } from "@graffiti/ui/signing/SignerDot";
import { Button, Fieldset, Group, SegmentedControl, Stack, Text, Textarea } from "@mantine/core";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm, useWatch } from "react-hook-form";
import * as z from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { formatFilePath } from "~/tools/files/paths";

import { getDistributeErrorMessage } from "../documents/error-messages";
import { EnvelopeIdView } from "../documents/views";
import { describeSaveFailure } from "./describe-save-failure";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { zodFormResolver } from "./zod-form-resolver";

type RequestSignaturesProps = {
  isDisabled: boolean;
};

const ZRequestSignaturesFormSchema = z.object({
  meta: z.object({
    message: z.string(),
    distributionMethod: z.nativeEnum(DocumentDistributionMethod),
  }),
});

type TRequestSignaturesFormSchema = z.infer<typeof ZRequestSignaturesFormSchema>;

/** Finishes the document, with a last look before it goes: who gets it, and what the email says. */
export const RequestSignatures = ({ isDisabled }: RequestSignaturesProps) => {
  const {
    envelope,
    editorFields,
    syncEnvelope,
    flushAutosave,
    hasUnsavedEdits,
    isAutosaving,
    autosaveFailure,
    getRecipientColorKey,
  } = useCurrentEnvelopeEditor();

  const router = useRouter();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  /** The file whose links were just made, until they're copied and its page opens. */
  const [linkedFileId, setLinkedFileId] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  const form = useForm<TRequestSignaturesFormSchema>({
    defaultValues: {
      meta: {
        message: envelope.documentMeta.message ?? "",
        distributionMethod: envelope.documentMeta.distributionMethod,
      },
    },
    resolver: zodFormResolver<TRequestSignaturesFormSchema>(ZRequestSignaturesFormSchema),
  });

  const { isSubmitting, errors } = form.formState;

  const distributionMethod = useWatch({
    control: form.control,
    name: "meta.distributionMethod",
  });

  const open = async () => {
    setIsOpen(true);

    // What's sent is what the server has, so edits still on their way go first and are read back.
    if (hasUnsavedEdits) {
      await sync();
    }
  };

  const sync = async () => {
    setIsSyncing(true);

    try {
      await syncEnvelope();
    } catch (error) {
      logger.error(error);
    }

    setIsSyncing(false);
  };

  const { recipients, fields } = envelope;

  // Until then this would check, and send, the document without the last change.
  const problem = autosaveFailure && describeSaveFailure(autosaveFailure);

  const missing = isSyncing || problem ? null : describeMissingForSigning(recipients, fields);

  const hasOverlap = hasOverlappingFields(
    fields.map((field) => ({
      id: field.id,
      envelopeItemId: field.envelopeItemId,
      page: field.page,
      positionX: Number(field.positionX),
      positionY: Number(field.positionY),
      width: Number(field.width),
      height: Number(field.height),
    })),
  );

  const openFile = async (fileId: string) => {
    await router.visit(toHref(formatFilePath(fileId)));
  };

  const onLinksShared = async () => {
    if (linkedFileId === null || isLeaving) {
      return;
    }

    setIsLeaving(true);

    try {
      await openFile(linkedFileId);
    } finally {
      setIsLeaving(false);
    }
  };

  const onSubmit = async ({ meta }: TRequestSignaturesFormSchema) => {
    try {
      await flushAutosave();
    } catch {
      // Shown from `autosaveFailure`.
      return;
    }

    try {
      const { fileId } = await unwrapMutation(
        fate.mutations.envelope.distribute({
          input: {
            teamId: team.id,
            envelopeId: envelope.id,
            meta,
          },
          view: EnvelopeIdView,
        }),
      );

      if (meta.distributionMethod === DocumentDistributionMethod.NONE) {
        setLinkedFileId(`${fileId}`);
      } else {
        await openFile(`${fileId}`);
      }

      setIsOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      form.setError("root", {
        message: getDistributeErrorMessage(error.code).description,
      });
    }
  };

  const close = () => {
    if (isSubmitting) {
      return;
    }

    form.clearErrors("root");
    setIsOpen(false);
  };

  return (
    <>
      <RequestSignaturesButton
        missing={describeMissingForSigning(recipients, editorFields.localFields)}
        isDisabled={isDisabled}
        onClick={() => void open()}
      />
      <Dialog
        opened={isOpen}
        onClose={close}
        icon={PaperPlaneTiltIcon}
        title="Request signatures"
        note={!problem && "The document can’t be changed once it’s sent."}
        error={errors.root?.message ?? missing}
        onSubmit={form.handleSubmit(onSubmit)}
        footer={
          <>
            <Button variant="default" disabled={isSubmitting} onClick={close}>
              Cancel
            </Button>
            {problem?.canTryAgain && (
              <LoadingButton
                variant="default"
                loading={isSyncing || isAutosaving}
                loadingLabel="Saving…"
                onClick={() => void sync()}
              >
                Try again
              </LoadingButton>
            )}
            <LoadingButton
              type="submit"
              loading={isSubmitting}
              loadingLabel={
                distributionMethod === DocumentDistributionMethod.EMAIL
                  ? "Sending…"
                  : "Creating links…"
              }
              disabled={isSyncing || problem !== null || missing !== null}
            >
              {distributionMethod === DocumentDistributionMethod.EMAIL ? "Send" : "Create links"}
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          {problem && (
            <Notice tone="danger" title={problem.title}>
              {problem.description}
              {problem.canTryAgain && " The document can be sent once it’s saved."}
            </Notice>
          )}
          {isSyncing ? (
            <RequestSkeleton />
          ) : (
            <Fieldset variant="unstyled" disabled={isSubmitting}>
              <Stack gap="md">
                {hasOverlap && (
                  <Notice tone="warning" title="Some fields overlap">
                    They may be hard to fill in where they’re on top of each other.
                  </Notice>
                )}

                <Stack gap="xs">
                  {recipients.map((recipient) => (
                    <Group key={recipient.id} gap="xs" wrap="nowrap">
                      {!isCcRecipient(recipient) && (
                        <SignerDot color={getRecipientColorKey(recipient.id)} />
                      )}
                      <Text size="sm" flex={1} truncate>
                        {getRecipientLabel(recipient, recipients)}{" "}
                        <Text span c="dimmed" inherit>
                          {recipient.name && recipient.email}
                        </Text>
                      </Text>
                      <Text size="xs" c="dimmed">
                        {isCcRecipient(recipient)
                          ? "Receives copy"
                          : countFields(
                              fields.filter(({ recipientId }) => recipientId === recipient.id)
                                .length,
                            )}
                      </Text>
                    </Group>
                  ))}
                </Stack>

                <SegmentedControl
                  fullWidth
                  aria-label="How they get it"
                  value={distributionMethod}
                  onChange={(value) =>
                    form.setValue(
                      "meta.distributionMethod",
                      parseOneOf(Object.values(DocumentDistributionMethod), value),
                    )
                  }
                  data={[
                    { value: DocumentDistributionMethod.EMAIL, label: "Email everyone" },
                    { value: DocumentDistributionMethod.NONE, label: "I’ll share the links" },
                  ]}
                />

                {distributionMethod === DocumentDistributionMethod.EMAIL && (
                  <Controller
                    control={form.control}
                    name="meta.message"
                    render={({ field, fieldState }) => (
                      <Textarea
                        label="Message (optional)"
                        autosize
                        minRows={3}
                        maxRows={8}
                        maxLength={5000}
                        error={fieldState.error?.message}
                        {...field}
                      />
                    )}
                  />
                )}
              </Stack>
            </Fieldset>
          )}
        </FormSection>
      </Dialog>
      <ShareLinksDialog
        opened={linkedFileId !== null}
        isLeaving={isLeaving}
        onClose={() => void onLinksShared()}
        signers={recipients
          .filter((recipient) => !isCcRecipient(recipient))
          .map((recipient) => ({
            id: recipient.id,
            label: getRecipientLabel(recipient, recipients),
            color: getRecipientColorKey(recipient.id),
            link: formatSigningLink(recipient.token),
          }))}
      />
    </>
  );
};

const countFields = (count: number) => `${count} ${count === 1 ? "field" : "fields"}`;

const RequestSkeleton = () => (
  <Stack gap="md" aria-busy>
    <SkeletonLine width={220} />
    <SkeletonBlock height={36} />
    <SkeletonBlock height={84} />
  </Stack>
);
