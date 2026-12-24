import type { TTextFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, Textarea } from "@mantine/core";
import { TextTIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import classes from "./sign-field-dialogs.module.css";

const createSignFieldTextFormSchema = ({ isInserted }: { isInserted: boolean }) =>
  z.object({
    text: z.string().superRefine((text, ctx) => {
      // Inserted text can be cleared, which removes it from the field.
      if (!isInserted && text.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Text is required",
        });
      }
    }),
  });

type TSignFieldTextFormSchema = z.infer<ReturnType<typeof createSignFieldTextFormSchema>>;

export type SignFieldTextDialogProps = {
  fieldMeta?: TTextFieldMeta;
  /**
   * The text currently inserted into the field.
   *
   * When provided, the dialog is prefilled with this text and the user can remove it
   * by either clearing the text or clicking the remove button.
   */
  insertedText?: string;
};

export type SignFieldTextDialogResult = { action: "save"; text: string } | { action: "remove" };

export const SignFieldTextDialog = createCallable<
  SignFieldTextDialogProps,
  SignFieldTextDialogResult | null
>(({ call, fieldMeta, insertedText }) => {
  const isInserted = insertedText !== undefined;

  const form = useForm<TSignFieldTextFormSchema>({
    resolver: zodResolver(createSignFieldTextFormSchema({ isInserted })),
    defaultValues: {
      text: insertedText ?? "",
    },
  });

  const onFormSubmit = ({ text }: TSignFieldTextFormSchema) => {
    if (isInserted && text.trim().length === 0) {
      call.end({ action: "remove" });
      return;
    }

    call.end({ action: "save", text });
  };

  return (
    <Dialog
      opened
      onClose={() => call.end(null)}
      icon={TextTIcon}
      title={fieldMeta?.label || <>Enter Text</>}
      description="Please enter a value"
      onSubmit={form.handleSubmit(onFormSubmit)}
      footer={
        <>
          <Button type="button" variant="default" onClick={() => call.end(null)}>
            Cancel
          </Button>
          <Button type="submit">{isInserted ? <>Save</> : <>Enter</>}</Button>
        </>
      }
    >
      <FormSection>
        <Fieldset variant="unstyled" disabled={form.formState.isSubmitting}>
          <Stack gap="md">
            <Controller
              control={form.control}
              name="text"
              render={({ field, fieldState }) => (
                <Stack gap={6}>
                  <Textarea
                    id="custom-text"
                    data-autofocus
                    onFocus={(event) => {
                      // Opening it selects the text already in the field, to type over.
                      if (!fieldState.isTouched) {
                        event.currentTarget.select();
                      }
                    }}
                    minRows={3}
                    placeholder={fieldMeta?.placeholder ?? "Enter your text here"}
                    classNames={{ input: clsx(classes.field, classes.textArea) }}
                    error={fieldState.error?.message}
                    {...field}
                  />

                  {isInserted && (
                    <div className={classes.meta}>
                      <Button
                        type="button"
                        variant="transparent"
                        className={classes.remove}
                        onClick={() => call.end({ action: "remove" })}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </Stack>
              )}
            />
          </Stack>
        </Fieldset>
      </FormSection>
    </Dialog>
  );
});
