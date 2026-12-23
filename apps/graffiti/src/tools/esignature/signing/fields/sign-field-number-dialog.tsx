import { validateNumberField } from "@graffiti/shared/advanced-fields-validation/validate-number.ts";
import type { TNumberFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, TextInput } from "@mantine/core";
import { HashIcon } from "@phosphor-icons/react";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import classes from "./sign-field-dialogs.module.css";

export type SignFieldNumberDialogProps = {
  fieldMeta: TNumberFieldMeta;
};

// Maps the validator's error text to form messages, so keep the two in sync.
const createNumberFieldSchema = (fieldMeta: TNumberFieldMeta) => {
  const { numberFormat, minValue, maxValue } = fieldMeta;

  return z.string().superRefine((value, ctx) => {
    const errors = validateNumberField(value, fieldMeta, true);

    if (errors.length === 0) {
      return;
    }

    const hasError = (text: string) => errors.some((error) => error.includes(text));

    if (hasError("does not match the number format")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Number needs to be formatted as ${numberFormat}`,
      });

      return;
    }

    if (hasError("could be read as")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "This number could be read in more than one way. Please write it without a thousands separator.",
      });

      return;
    }

    if (typeof minValue === "number" && hasError("is less than the minimum value")) {
      ctx.addIssue({
        code: "too_small",
        origin: "number",
        minimum: minValue,
        inclusive: true,
        input: value,
      });

      return;
    }

    if (typeof maxValue === "number" && hasError("is greater than the maximum value")) {
      ctx.addIssue({
        code: "too_big",
        origin: "number",
        maximum: maxValue,
        inclusive: true,
        input: value,
      });

      return;
    }

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Please enter a valid number",
    });
  });
};

export const SignFieldNumberDialog = createCallable<SignFieldNumberDialogProps, string | null>(
  ({ call, fieldMeta }) => {
    const ZSignFieldNumberFormSchema = z.object({
      number: createNumberFieldSchema(fieldMeta),
    });

    const form = useForm<z.infer<typeof ZSignFieldNumberFormSchema>>({
      resolver: zodResolver(ZSignFieldNumberFormSchema),
      defaultValues: {
        number: undefined,
      },
    });

    return (
      <Dialog
        opened={true}
        onClose={() => call.end(null)}
        icon={HashIcon}
        title={fieldMeta?.label || <>Enter Number</>}
        description="Please enter a number"
        onSubmit={form.handleSubmit((data) => call.end(data.number.trim()))}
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
                name="number"
                render={({ field, fieldState }) => (
                  <TextInput
                    error={fieldState.error?.message}
                    placeholder={fieldMeta.placeholder ?? "Enter your number here"}
                    classNames={{ input: classes.field }}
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
