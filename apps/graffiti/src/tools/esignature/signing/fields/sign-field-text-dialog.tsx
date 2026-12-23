import type { TTextFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Fieldset, Stack, Text, Textarea } from "@mantine/core";
import { TextTIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { createCallable } from "react-call";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import classes from "./sign-field-dialogs.module.css";

const createSignFieldTextFormSchema = ({
  isInserted,
  characterLimit,
}: {
  isInserted: boolean;
  characterLimit?: number;
}) =>
  z.object({
    text: z.string().superRefine((text, ctx) => {
      // Inserted text can be cleared, which removes it from the field.
      if (!isInserted && text.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Text is required",
        });

        return;
      }

      if (characterLimit !== undefined && text.length > characterLimit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            text.length - characterLimit === 1
              ? `${text.length - characterLimit} character over the limit`
              : `${text.length - characterLimit} characters over the limit`,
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

  // A limit of 0 means the field has no limit.
  const characterLimit = fieldMeta?.characterLimit || undefined;

  const form = useForm<TSignFieldTextFormSchema>({
    resolver: zodResolver(createSignFieldTextFormSchema({ isInserted, characterLimit })),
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
      opened={true}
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
              render={({ field, fieldState }) => {
                const isCounterVisible = characterLimit !== undefined && !fieldState.error;

                return (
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

                    {(isCounterVisible || isInserted) && (
                      <div className={classes.meta}>
                        {isCounterVisible &&
                          (field.value.length <= characterLimit ? (
                            <Text span c="dimmed" size="sm">
                              {characterLimit - field.value.length === 1
                                ? `${characterLimit - field.value.length} character remaining`
                                : `${characterLimit - field.value.length} characters remaining`}
                            </Text>
                          ) : (
                            <Text span c="red" size="sm">
                              {field.value.length - characterLimit === 1
                                ? `${field.value.length - characterLimit} character over the limit`
                                : `${field.value.length - characterLimit} characters over the limit`}
                            </Text>
                          ))}

                        {isInserted && (
                          <Button
                            type="button"
                            variant="transparent"
                            className={classes.remove}
                            onClick={() => call.end({ action: "remove" })}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    )}
                  </Stack>
                );
              }}
            />
          </Stack>
        </Fieldset>
      </FormSection>
    </Dialog>
  );
});
