import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

const ZSignFieldEmailFormSchema = z.object({
  email: zEmail().min(1, { message: "Email is required" }),
});

type TSignFieldEmailFormSchema = z.infer<typeof ZSignFieldEmailFormSchema>;

export type SignFieldEmailDialogProps = {
  placeholderEmail: string | null;
};

export const SignFieldEmailDialog = createCallable<SignFieldEmailDialogProps, string | null>(
  ({ call, placeholderEmail }) => {
    const form = useForm<TSignFieldEmailFormSchema>({
      resolver: zodResolver(ZSignFieldEmailFormSchema),
      defaultValues: {
        email: placeholderEmail || "",
      },
    });

    return (
      <Dialog
        opened={true}
        onClose={() => call.end(null)}
        icon={EnvelopeSimpleIcon}
        title="Enter Email"
        description="Please enter your email address"
        onSubmit={form.handleSubmit((data) => call.end(data.email))}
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
                name="email"
                render={({ field, fieldState }) => (
                  <TextInput error={fieldState.error?.message} {...field} />
                )}
              />
            </Stack>
          </Fieldset>
        </FormSection>
      </Dialog>
    );
  },
);
