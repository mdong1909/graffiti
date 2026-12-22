import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Button } from "@graffiti/ui/primitives/button";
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
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Stack, TextInput } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { useEnvelopeScreenRefresh } from "./envelope-screen-refresh";
import { EnvelopeIdView } from "./views";

import classes from "../../../client/ui/dialogs.module.css";

const ZReplaceSignerFormSchema = z.object({
  name: z.string().trim().min(1, { message: "Name is required" }).max(255),
  email: zEmail().min(1, { message: "Email is required" }),
});

type TReplaceSignerFormSchema = z.infer<typeof ZReplaceSignerFormSchema>;

type ReplaceSignerDialogProps = {
  envelopeId: string;
  recipient: {
    id: number;
    name: string;
    email: string;
  };
};

export const ReplaceSignerDialog = ({ envelopeId, recipient }: ReplaceSignerDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [open, setOpen] = useState(false);

  const form = useForm<TReplaceSignerFormSchema>({
    resolver: zodResolver(ZReplaceSignerFormSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  const { isSubmitting, errors } = form.formState;
  const signerName = recipient.name || recipient.email;

  const onSubmit = async ({ name, email }: TReplaceSignerFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.replaceSigner({
          input: {
            teamId: team.id,
            envelopeId,
            recipientId: recipient.id,
            name,
            email,
          },
          view: EnvelopeIdView,
        }),
      );
    } catch (error) {
      form.setError("root", {
        message: getReplaceErrorMessage(AppError.parseError(error).code),
      });

      return;
    }

    await refresh();

    setOpen(false);
  };

  const onOpenChange = (value: boolean) => {
    if (isSubmitting) {
      return;
    }

    if (value) {
      form.reset();
    }

    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm" aria-label={`Replace ${signerName}`}>
          Replace
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Replace {signerName}?</DialogTitle>

          <DialogDescription>
            Their account is switched off, so they can no longer sign. Someone else can take their
            place. Their link stops working, and what they filled in is cleared.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Fieldset variant="unstyled" disabled={isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextInput
                    {...field}
                    label="Name"
                    autoComplete="off"
                    error={fieldState.error?.message}
                  />
                )}
              />

              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <TextInput
                    {...field}
                    type="email"
                    label="Email"
                    description="We email them when it is their turn to sign."
                    autoComplete="off"
                    error={fieldState.error?.message}
                  />
                )}
              />

              <DialogFooter>
                {errors.root?.message && (
                  <div className={classes.grow}>
                    <ControlNote>{errors.root.message}</ControlNote>
                  </div>
                )}

                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Cancel
                  </Button>
                </DialogClose>

                <Button type="submit" loading={isSubmitting}>
                  Replace signer
                </Button>
              </DialogFooter>
            </Stack>
          </Fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
};

const getReplaceErrorMessage = (code: string) =>
  match(code)
    .with("RECIPIENT_ALREADY_ON_DOCUMENT", () => "This person is already on the document.")
    .with("REPLACEMENT_SWITCHED_OFF", () => "This person's account is switched off too.")
    .with("RECIPIENT_STILL_ACTIVE", () => "Their account is on again, so they can still sign.")
    .with("RECIPIENT_ALREADY_ACTED", () => "They have already signed or refused this document.")
    .otherwise(() => "The signer could not be replaced. Please try again.");
