import { getRecipientType } from "@graffiti/client/recipient-type.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EnvelopeType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { TEnvelope } from "@graffiti/shared/types/envelope.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { recipientAbbreviation } from "@graffiti/shared/utils/recipient-formatter.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Checkbox, Fieldset, Stack } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import * as z from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { useEnvelopeScreenRefresh } from "./envelope-screen-refresh";
import { getDistributeErrorMessage } from "./error-messages";
import { StackAvatar } from "./stack-avatar";
import { EnvelopeIdView } from "./views";

import styles from "./envelope-redistribute-dialog.module.css";

export type EnvelopeRedistributeDialogProps = {
  envelope: Pick<TEnvelope, "id" | "status" | "type"> & {
    recipients: Array<TRecipientLite>;
  };
  envelopeType?: EnvelopeType;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const ZEnvelopeRedistributeFormSchema = z.object({
  recipients: z.array(z.number()).min(1, {
    message: "You must select at least one item",
  }),
});

export type TEnvelopeRedistributeFormSchema = z.infer<typeof ZEnvelopeRedistributeFormSchema>;

export const EnvelopeRedistributeDialog = ({
  envelope,
  envelopeType,
  trigger,
  open,
  onOpenChange,
}: EnvelopeRedistributeDialogProps) => {
  const recipients = envelope.recipients;

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const form = useForm<TEnvelopeRedistributeFormSchema>({
    defaultValues: {
      recipients: [],
    },
    resolver: zodResolver(ZEnvelopeRedistributeFormSchema),
  });

  const {
    handleSubmit,
    formState: { isSubmitting },
  } = form;

  const onFormSubmit = async ({ recipients }: TEnvelopeRedistributeFormSchema) => {
    setSentMessage(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.redistribute({
          input: {
            teamId: team.id,
            envelopeId: envelope.id,
            recipients,
          },
          view: EnvelopeIdView,
        }),
      );

      setSentMessage(
        match(envelopeType)
          .with(EnvelopeType.DOCUMENT, () => "Document resent")
          .with(EnvelopeType.TEMPLATE, () => "Template resent")
          .otherwise(() => "Envelope resent"),
      );

      void refresh();
    } catch (error_) {
      const error = AppError.parseError(error_);

      form.setError("root", {
        message: getDistributeErrorMessage(error.code).description,
      });
    }
  };

  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);

    if (isOpen) {
      setSentMessage(null);
    }
  }

  useEffect(() => {
    if (isOpen) {
      form.reset();
    }
  }, [isOpen, form]);

  if (envelope.status !== DocumentStatus.PENDING || envelope.type !== EnvelopeType.DOCUMENT) {
    return null;
  }

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>{trigger}</DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        icon={EnvelopeSimpleIcon}
        title="Resend Document"
        description="Send reminders to the following recipients"
        onSubmit={handleSubmit(onFormSubmit)}
        error={form.formState.errors.root?.message}
        note={sentMessage && <ControlNote tone="positive">{sentMessage}</ControlNote>}
        footer={
          <>
            <Button
              onClick={() => setIsOpen(false)}
              type="button"
              variant="default"
              disabled={isSubmitting}
            >
              {sentMessage ? "Close" : "Cancel"}
            </Button>

            <Button loading={isSubmitting} type="submit">
              Send reminder
            </Button>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="recipients"
                render={({ field: { value, onChange } }) => (
                  <>
                    {recipients
                      .filter((recipient) => recipient.signingStatus === SigningStatus.NOT_SIGNED)
                      .map((recipient) => (
                        <Checkbox
                          key={recipient.id}
                          labelPosition="left"
                          classNames={{
                            body: styles.recipient,
                            labelWrapper: styles.labelWrapper,
                          }}
                          radius="xl"
                          value={recipient.id}
                          checked={value.includes(recipient.id)}
                          onChange={(event) =>
                            event.currentTarget.checked
                              ? onChange([...value, recipient.id])
                              : onChange(value.filter((v) => v !== recipient.id))
                          }
                          label={
                            <span
                              className={clsx(
                                styles.label,
                                !value.includes(recipient.id) && styles.unselected,
                              )}
                            >
                              <StackAvatar
                                type={getRecipientType(recipient)}
                                fallbackText={recipientAbbreviation(recipient)}
                              />
                              {recipient.email}
                            </span>
                          }
                        />
                      ))}
                  </>
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
