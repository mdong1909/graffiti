import type { EstateEmail } from "@graffiti/shared/records/rows.ts";
import { ZUpdateTeamEmailMutationSchema } from "@graffiti/shared/types/team/schema.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

export type TeamEmailUpdateDialogProps = {
  estateId: number;
  teamEmail: Pick<EstateEmail, "email" | "name">;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const ZUpdateTeamEmailFormSchema = ZUpdateTeamEmailMutationSchema.pick({
  data: true,
}).shape.data;

type TUpdateTeamEmailFormSchema = z.infer<typeof ZUpdateTeamEmailFormSchema>;

export const TeamEmailUpdateDialog = ({
  estateId,
  teamEmail,
  trigger,
  open,
  onOpenChange,
}: TeamEmailUpdateDialogProps) => {
  const [isOpen, setIsOpen, isControlled] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const router = useRouter();

  const form = useForm<TUpdateTeamEmailFormSchema>({
    resolver: zodResolver(ZUpdateTeamEmailFormSchema),
    defaultValues: {
      name: teamEmail.name,
    },
    mode: "onSubmit",
  });

  const fate = useFateClient();

  const onFormSubmit = async ({ name }: TUpdateTeamEmailFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.update({
          input: {
            estateId,
            data: {
              name,
            },
          },
          view: TeamIdView,
        }),
      );

      await router.refresh();

      setIsOpen(false);
    } catch {
      form.setError("root", {
        message:
          "We encountered an unknown error while attempting to update the estate email. Please try again later.",
      });
    }
  };

  useEffect(() => {
    if (!isOpen) {
      form.reset();
    }
  }, [isOpen, form]);

  return (
    <>
      <DialogTrigger onOpen={() => !form.formState.isSubmitting && setIsOpen(true)}>
        {trigger ?? (isControlled ? null : <Button variant="default">Update estate email</Button>)}
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !form.formState.isSubmitting && setIsOpen(false)}
        icon={PencilSimpleIcon}
        title="Update estate email"
        description="To change the email you must remove and add a new email address."
        onSubmit={form.handleSubmit(onFormSubmit)}
        error={form.formState.errors.root?.message}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              type="submit"
              loading={form.formState.isSubmitting}
              loadingLabel="Updating…"
            >
              Update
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
              <TextInput label="Email" withAsterisk value={teamEmail.email} disabled />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    </>
  );
};
