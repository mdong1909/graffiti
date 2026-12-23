import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { UserIcon } from "@phosphor-icons/react";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

const ZSignFieldNameFormSchema = z.object({
  name: z.string().min(1, { message: "Name is required" }),
});

type TSignFieldNameFormSchema = z.infer<typeof ZSignFieldNameFormSchema>;

export type SignFieldNameDialogProps = Record<string, never>;

export const SignFieldNameDialog = createCallable<SignFieldNameDialogProps, string | null>(
  ({ call }) => {
    const form = useForm<TSignFieldNameFormSchema>({
      resolver: zodResolver(ZSignFieldNameFormSchema),
      defaultValues: {
        name: "",
      },
    });

    return (
      <Dialog
        opened={true}
        onClose={() => call.end(null)}
        icon={UserIcon}
        title="Enter Name"
        description="Please enter your full name"
        onSubmit={form.handleSubmit((data) => call.end(data.name))}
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
                name="name"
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
