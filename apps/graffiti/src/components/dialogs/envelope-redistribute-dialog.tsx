import { getRecipientType } from "@graffiti/client/recipient-type.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus, EnvelopeType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { TEnvelope } from "@graffiti/shared/types/envelope.ts";
import type { TRecipientLite } from "@graffiti/shared/types/recipient.ts";
import { recipientAbbreviation } from "@graffiti/shared/utils/recipient-formatter.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogClose,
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
  FormField,
  FormItem,
  FormLabel,
} from "@graffiti/ui/primitives/form/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { useForm } from "react-hook-form";
import { match } from "ts-pattern";
import * as z from "zod";

import { useEnvelopeScreenRefresh } from "~/client/envelope/envelope-screen-refresh";
import { EnvelopeIdView } from "~/client/envelope/views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";
import { getDistributeErrorMessage } from "~/utils/error-messages";

import { StackAvatar } from "../general/stack-avatar";

import classes from "./dialogs.module.css";
import styles from "./envelope-redistribute-dialog.module.css";

export type EnvelopeRedistributeDialogProps = {
  envelope: Pick<TEnvelope, "id" | "status" | "type"> & {
    recipients: Array<TRecipientLite>;
  };
  envelopeType?: EnvelopeType;
  trigger?: React.ReactNode;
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
}: EnvelopeRedistributeDialogProps) => {
  const recipients = envelope.recipients;

  const [isOpen, setIsOpen] = useState(false);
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

  const onOpenChange = (value: boolean) => {
    if (value) {
      form.reset();
      setSentMessage(null);
    }

    setIsOpen(value);
  };

  if (envelope.status !== DocumentStatus.PENDING || envelope.type !== EnvelopeType.DOCUMENT) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent className={classes.narrow} hideClose>
        <DialogHeader>
          <DialogTitle>Resend Document</DialogTitle>

          <DialogDescription>Send reminders to the following recipients</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={handleSubmit(onFormSubmit)}>
            <fieldset className={styles.fieldset} disabled={isSubmitting}>
              <FormField
                control={form.control}
                name="recipients"
                render={({ field: { value, onChange } }) => (
                  <>
                    {recipients
                      .filter((recipient) => recipient.signingStatus === SigningStatus.NOT_SIGNED)
                      .map((recipient) => (
                        <FormItem key={recipient.id} className={styles.recipient}>
                          <FormLabel
                            className={cn(
                              styles.label,
                              !value.includes(recipient.id) && styles.unselected,
                            )}
                          >
                            <StackAvatar
                              key={recipient.id}
                              type={getRecipientType(recipient)}
                              fallbackText={recipientAbbreviation(recipient)}
                            />
                            {recipient.email}
                          </FormLabel>

                          <FormControl>
                            <Checkbox
                              className={styles.checkbox}
                              value={recipient.id}
                              checked={value.includes(recipient.id)}
                              onCheckedChange={(checked: boolean) =>
                                checked
                                  ? onChange([...value, recipient.id])
                                  : onChange(value.filter((v) => v !== recipient.id))
                              }
                            />
                          </FormControl>
                        </FormItem>
                      ))}
                  </>
                )}
              />

              <DialogFooter className={classes.spaced}>
                {sentMessage && (
                  <div className={classes.grow}>
                    <ControlNote tone="positive">{sentMessage}</ControlNote>
                  </div>
                )}

                {form.formState.errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{form.formState.errors.root.message}</ControlNote>
                  </div>
                )}

                <DialogClose asChild>
                  <Button type="button" variant="secondary" disabled={isSubmitting}>
                    {sentMessage ? "Close" : "Cancel"}
                  </Button>
                </DialogClose>

                <Button loading={isSubmitting} type="submit">
                  Send reminder
                </Button>
              </DialogFooter>
            </fieldset>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
