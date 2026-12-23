import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { TextAaIcon } from "@phosphor-icons/react";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

const ZSignFieldInitialsFormSchema = z.object({
  initials: z.string().min(1, { message: "Initials are required" }),
});

type TSignFieldInitialsFormSchema = z.infer<typeof ZSignFieldInitialsFormSchema>;

export type SignFieldInitialsDialogProps = Record<string, never>;

export const SignFieldInitialsDialog = createCallable<SignFieldInitialsDialogProps, string | null>(
  ({ call }) => {
    const form = useForm<TSignFieldInitialsFormSchema>({
      resolver: zodResolver(ZSignFieldInitialsFormSchema),
      defaultValues: {
        initials: "",
      },
    });

    return (
      <Dialog
        opened={true}
        onClose={() => call.end(null)}
        icon={TextAaIcon}
        title="Enter Initials"
        description="Please enter your initials"
        onSubmit={form.handleSubmit((data) => call.end(data.initials))}
        footer={
          <>
            <Button type="button" variant="default" onClick={() => call.end(null)}>
              Cancel
            </Button>
            <Button type="submit">Enter</Button>
          </>
        }
      >
        <FormSection>
          <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
            <Stack gap="md">
              <Controller
                control={form.control}
                name="initials"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Initials"
                    withAsterisk
                    error={fieldState.error?.message}
                    {...field}
                  />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    );
  },
);
