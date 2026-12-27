import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZCreateTeamEmailVerificationMutationSchema } from "@graffiti/shared/types/team/schema.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

export type TeamEmailAddDialogProps = {
  estateId: number;
  trigger?: React.ReactNode;
};

const ZCreateTeamEmailFormSchema = ZCreateTeamEmailVerificationMutationSchema.pick({
  name: true,
  email: true,
});

type TCreateTeamEmailFormSchema = z.infer<typeof ZCreateTeamEmailFormSchema>;

export const TeamEmailAddDialog = ({ estateId, trigger }: TeamEmailAddDialogProps) => {
  const [open, setOpen] = useState(false);

  const router = useRouter();

  const form = useForm<TCreateTeamEmailFormSchema>({
    resolver: zodResolver(ZCreateTeamEmailFormSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  const fate = useFateClient();
  const isPending = form.formState.isSubmitting;

  const onFormSubmit = async ({ name, email }: TCreateTeamEmailFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.sendVerification({
          input: {
            estateId,
            name,
            email,
          },
          view: TeamIdView,
        }),
      );

      await router.refresh();

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      if (error.code === AppErrorCode.ALREADY_EXISTS) {
        form.setError("email", {
          type: "manual",
          message: "This email is already in use.",
        });

        return;
      }

      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to add this email. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  return (
    <>
      <DialogTrigger onOpen={() => !form.formState.isSubmitting && setOpen(true)}>
        {trigger ?? (
          <LoadingButton variant="default" size="xs" loading={isPending} loadingLabel="Adding…">
            Add
          </LoadingButton>
        )}
      </DialogTrigger>
      <Dialog
        opened={open}
        onClose={() => !form.formState.isSubmitting && setOpen(false)}
        icon={EnvelopeSimpleIcon}
        title="Add estate email"
        description="A verification email will be sent to the provided email."
        onSubmit={form.handleSubmit(onFormSubmit)}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              loading={form.formState.isSubmitting}
              loadingLabel="Adding…"
            >
              Add
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="name"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Name"
                    withAsterisk
                    error={fieldState.error?.message}
                    placeholder="eg. Legal"
                    {...field}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="email"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Email"
                    withAsterisk
                    error={fieldState.error?.message}
                    placeholder="example@example.com"
                    {...field}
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
