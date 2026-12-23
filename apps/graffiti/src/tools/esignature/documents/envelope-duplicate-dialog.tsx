import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, Checkbox, Stack } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { CopyIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm, useWatch } from "react-hook-form";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";
import { toHref } from "~/client/url/href";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { usePendingAction } from "./use-pending-action";
import { EnvelopeIdView } from "./views";

type EnvelopeDuplicateDialogProps = {
  envelopeId: string;
  envelopeType: EnvelopeType;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const EnvelopeDuplicateDialog = ({
  envelopeId,
  envelopeType,
  trigger,
  open,
  onOpenChange,
}: EnvelopeDuplicateDialogProps) => {
  const router = useRouter();

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });
  const [error, setError] = useState<string | null>(null);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const form = useForm({
    defaultValues: {
      includeRecipients: true,
      includeFields: true,
      includeContents: true,
    },
  });

  const includeRecipients = useWatch({
    control: form.control,
    name: "includeRecipients",
  });

  const [onDuplicate, isDuplicating] = usePendingAction(async () => {
    const { includeRecipients, includeFields, includeContents } = form.getValues();

    setError(null);

    try {
      const duplicate = await unwrapMutation(
        fate.mutations.envelope.duplicate({
          input: {
            teamId: team.id,
            envelopeId,
            includeRecipients,
            includeFields: includeRecipients && includeFields,
            includeContents,
          },
          view: EnvelopeIdView,
        }),
      );

      await router.visit(toHref(formatDocumentEditPath(`${duplicate.envelopeId}`)));
      setIsOpen(false);
    } catch {
      setError(
        isDocument
          ? "This document could not be duplicated at this time. Please try again."
          : "This template could not be duplicated at this time. Please try again.",
      );
    }
  });

  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    setError(null);
  }

  useEffect(() => {
    if (!isOpen) {
      form.reset();
    }
  }, [isOpen, form]);

  const handleOpenChange = (value: boolean) => {
    if (isDuplicating) {
      return;
    }

    setIsOpen(value);
  };

  return (
    <>
      {trigger && <DialogTrigger onOpen={() => handleOpenChange(true)}>{trigger}</DialogTrigger>}
      <Dialog
        opened={isOpen}
        onClose={() => handleOpenChange(false)}
        icon={CopyIcon}
        title={isDocument ? <>Duplicate Document</> : <>Duplicate Template</>}
        description={
          isDocument ? (
            <>This document will be duplicated.</>
          ) : (
            <>This template will be duplicated.</>
          )
        }
        error={error}
        footer={
          <>
            <Button
              onClick={() => handleOpenChange(false)}
              type="button"
              variant="default"
              disabled={isDuplicating}
            >
              Cancel
            </Button>

            <Button type="button" loading={isDuplicating} onClick={onDuplicate}>
              Duplicate
            </Button>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Controller
              control={form.control}
              name="includeRecipients"
              render={({ field }) => (
                <Checkbox
                  id="envelopeDuplicateIncludeRecipients"
                  label="Include Recipients"
                  checked={field.value}
                  onChange={(event) => {
                    field.onChange(event.currentTarget.checked);

                    if (!event.currentTarget.checked) {
                      form.setValue("includeFields", false);
                    }
                  }}
                />
              )}
            />

            <Controller
              control={form.control}
              name="includeFields"
              render={({ field }) => (
                <Checkbox
                  id="envelopeDuplicateIncludeFields"
                  label="Include Fields"
                  checked={field.value}
                  disabled={!includeRecipients}
                  onChange={(event) => field.onChange(event.currentTarget.checked)}
                />
              )}
            />

            <Controller
              control={form.control}
              name="includeContents"
              render={({ field }) => (
                <Checkbox
                  id="envelopeDuplicateIncludeContents"
                  label="Include Contents"
                  checked={field.value}
                  onChange={(event) => field.onChange(event.currentTarget.checked)}
                />
              )}
            />
          </Stack>
        </FormSection>
      </Dialog>
    </>
  );
};
