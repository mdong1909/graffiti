import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@graffiti/ui/primitives/tooltip";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { useRouter } from "@void/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { AdminResultView } from "~/client/admin/documents-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

const ZAdminRecipientDeleteFormSchema = z.object({
  reason: z.string().trim().min(1, { message: "A reason is required" }).max(500),
});

type TAdminRecipientDeleteFormSchema = z.infer<typeof ZAdminRecipientDeleteFormSchema>;

export type AdminRecipientDeleteDialogProps = {
  recipientId: number;
  recipientName: string;
  recipientEmail: string;
  /**
   * When set the trigger is disabled and this is shown as the tooltip.
   */
  disabledReason?: string;
};

export const AdminRecipientDeleteDialog = ({
  recipientId,
  recipientName,
  recipientEmail,
  disabledReason,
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

  if (disabledReason) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <Button type="button" variant="ghost" color="red" disabled>
                Remove Recipient
              </Button>
            </span>
          </TooltipTrigger>

          <TooltipContent className={classes.tooltipNarrow}>{disabledReason}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" color="red">
          Remove Recipient
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove Recipient</DialogTitle>

          <DialogDescription>
            <Text span fw={500}>
              {recipientLabel}
            </Text>{" "}
            and their fields will be removed from this document. They and the document owner will be
            emailed.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={(event) => {
              // The trigger may live inside another form, React bubbles submit events through portals.
              event.stopPropagation();

              void form.handleSubmit(onFormSubmit)(event);
            }}
          >
            <fieldset className={classes.form} disabled={form.formState.isSubmitting}>
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Reason</FormLabel>

                    <FormControl>
                      <Textarea
                        {...field}
                        rows={3}
                        placeholder={`e.g. Removed at the sender's request`}
                      />
                    </FormControl>

                    <FormDescription>
                      Visible to the document owner in the audit log.
                    </FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>

                <Button type="submit" variant="destructive" loading={form.formState.isSubmitting}>
                  Remove
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
