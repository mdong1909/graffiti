import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Button, Textarea } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { useSearchParams } from "../../../client/url/use-search-params";
import { rejectSigning } from "./sign-routes";

const ZRejectDocumentFormSchema = z.object({
  reason: z.string().max(500, "Reason must be less than 500 characters"),
});

type TRejectDocumentFormSchema = z.infer<typeof ZRejectDocumentFormSchema>;

export interface DocumentSigningRejectDialogProps {
  envelopeId: string;
  token: string;
  onRejected?: (reason: string) => void | Promise<void>;
  trigger?: React.ReactNode;
  /** With `onOpenChange`, opens it from elsewhere, such as a menu's item; it draws no trigger then. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function DocumentSigningRejectDialog({
  envelopeId,
  token,
  onRejected,
  trigger,
  open,
  onOpenChange: onControlledOpenChange,
}: DocumentSigningRejectDialogProps) {
  const [searchParams] = useSearchParams();

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: searchParams?.get("reject") === "true",
    onChange: onControlledOpenChange,
  });
  const [rejectError, setRejectError] = useState<string | null>(null);

  const form = useForm<TRejectDocumentFormSchema>({
    resolver: zodResolver(ZRejectDocumentFormSchema),
    defaultValues: {
      reason: "",
    },
  });

  const onOpenChange = (open: boolean) => {
    setIsOpen(open);

    if (!open) {
      form.reset();
      setRejectError(null);
    }
  };

  const onRejectDocument = async ({ reason }: TRejectDocumentFormSchema) => {
    setRejectError(null);

    try {
      await rejectSigning(token, {
        envelopeId,
        reason,
      });

      onOpenChange(false);

      if (onRejected) {
        await onRejected(reason);
      } else {
        window.location.assign(`/sign/${token}/rejected`);
      }
    } catch {
      setRejectError("An error occurred while rejecting the document. Please try again.");
    }
  };

  return (
    <>
      {open === undefined && (
        <DialogTrigger onOpen={() => onOpenChange(true)}>
          {trigger ?? <Button variant="default">Reject Document</Button>}
        </DialogTrigger>
      )}
      <Dialog
        opened={isOpen}
        onClose={() => onOpenChange(false)}
        icon={ShieldCheckIcon}
        title="Reject this document?"
        description="The document owner will be told, along with any reason you give. This can't be undone."
        onSubmit={form.handleSubmit(onRejectDocument)}
        footer={
          <>
            {rejectError && (
              <Box flex={1}>
                <ControlNote>{rejectError}</ControlNote>
              </Box>
            )}
            <Button
              type="button"
              variant="default"
              onClick={() => onOpenChange(false)}
              disabled={form.formState.isSubmitting}
            >
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              color="red"
              loading={form.formState.isSubmitting}
              loadingLabel="Rejecting…"
              disabled={!form.formState.isValid}
            >
              Reject
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Controller
            control={form.control}
            name="reason"
            render={({ field, fieldState }) => (
              <Textarea
                label="Reason"
                error={fieldState.error?.message}
                {...field}
                rows={4}
                placeholder="Why are you rejecting this document?"
                disabled={form.formState.isSubmitting}
              />
            )}
          />
        </FormSection>
      </Dialog>
    </>
  );
}
