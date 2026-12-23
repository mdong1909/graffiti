import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, Text, Textarea } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

const ZAdminRecipientDeleteFormSchema = z.object({
  reason: z.string().trim().min(1, { message: "A reason is required" }).max(500),
});

type TAdminRecipientDeleteFormSchema = z.infer<typeof ZAdminRecipientDeleteFormSchema>;

export type AdminRecipientDeleteDialogProps = {
  recipientId: number;
  recipientName: string;
  recipientEmail: string;
};

export const AdminRecipientDeleteDialog = ({
  recipientId,
  recipientName,
  recipientEmail,
}: AdminRecipientDeleteDialogProps) => {
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);

  const form = useForm<TAdminRecipientDeleteFormSchema>({
    resolver: zodResolver(ZAdminRecipientDeleteFormSchema),
    defaultValues: {
      reason: "",
    },
  });

  const fate = useFateClient();

  const recipientLabel =
    recipientName && recipientName !== recipientEmail
      ? `${recipientName} (${recipientEmail})`
      : recipientEmail;

  const onOpenChange = (open: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    form.reset();
    setIsOpen(open);
  };

  const onFormSubmit = async ({ reason }: TAdminRecipientDeleteFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.adminRecipient.delete({
          input: {
            id: recipientId,
            reason,
          },
          view: AdminResultView,
        }),
      );

      setIsOpen(false);

      await router.refresh();
    } catch (error_) {
      const error = AppError.parseError(error_);

      form.setError("root", {
        message: error.message || "We encountered an unknown error while removing the recipient.",
      });
    }
  };

  return (
    <>
      <DialogTrigger onOpen={() => onOpenChange(true)}>
        <Button type="button" variant="subtle" color="red">
          Remove Recipient
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => onOpenChange(false)}
        icon={TrashIcon}
        title="Remove Recipient"
        description={
          <>
            <Text span fw={500}>
              {recipientLabel}
            </Text>{" "}
            and their fields will be removed from this document. The document owner will be emailed.
          </>
        }
        onSubmit={(event) => {
          // The trigger may live inside another form, React bubbles submit events through portals.
          event.stopPropagation();

          void form.handleSubmit(onFormSubmit)(event);
        }}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" color="red" loading={form.formState.isSubmitting}>
              Remove
            </Button>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="reason"
                render={({ field, fieldState }) => (
                  <Textarea
                    label="Reason"
                    withAsterisk
                    description="Visible to the document owner in the audit log."
                    error={fieldState.error?.message}
                    {...field}
                    rows={3}
                    placeholder={`e.g. Removed at the sender's request`}
                  />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
