import type { TTextFieldMeta } from '@graffiti/lib/types/field-meta';
import { cn } from '@graffiti/ui/lib/utils';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@graffiti/ui/primitives/dialog';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { zodResolver } from '@hookform/resolvers/zod';
import { Text } from '@mantine/core';
import { createCallable } from 'react-call';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import shared from './dialogs.module.css';
import classes from './sign-field-dialogs.module.css';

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
          message: 'Text is required',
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

export type SignFieldTextDialogResult = { action: 'save'; text: string } | { action: 'remove' };

export const SignFieldTextDialog = createCallable<SignFieldTextDialogProps, SignFieldTextDialogResult | null>(
  ({ call, fieldMeta, insertedText }) => {
    const isInserted = insertedText !== undefined;

    // A limit of 0 means the field has no limit.
    const characterLimit = fieldMeta?.characterLimit || undefined;

    const form = useForm<TSignFieldTextFormSchema>({
      resolver: zodResolver(createSignFieldTextFormSchema({ isInserted, characterLimit })),
      defaultValues: {
        text: insertedText ?? '',
      },
    });

    const onFormSubmit = ({ text }: TSignFieldTextFormSchema) => {
      if (isInserted && text.trim().length === 0) {
        call.end({ action: 'remove' });
        return;
      }

      call.end({ action: 'save', text });
    };

    return (
      <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
        <DialogContent
          onOpenAutoFocus={(event) => {
            // Radix only selects prefilled <input>s on open, not textareas.
            event.preventDefault();
            form.setFocus('text', { shouldSelect: true });
          }}
        >
          <DialogHeader>
            <DialogTitle>{fieldMeta?.label || <>Enter Text</>}</DialogTitle>

            <DialogDescription className={shared.spaced}>Please enter a value</DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onFormSubmit)}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field, fieldState }) => {
                    const isCounterVisible = characterLimit !== undefined && !fieldState.error;

                    return (
                      <FormItem>
                        <FormControl>
                          <Textarea
                            id="custom-text"
                            placeholder={fieldMeta?.placeholder ?? 'Enter your text here'}
                            className={cn(classes.field, classes.textArea)}
                            {...field}
                          />
                        </FormControl>

                        {(fieldState.error !== undefined || isCounterVisible || isInserted) && (
                          <div className={classes.meta}>
                            <FormMessage />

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
                                variant="link"
                                className={classes.remove}
                                onClick={() => call.end({ action: 'remove' })}
                              >
                                Remove
                              </Button>
                            )}
                          </div>
                        )}
                      </FormItem>
                    );
                  }}
                />

                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => call.end(null)}>
                    Cancel
                  </Button>

                  <Button type="submit">{isInserted ? <>Save</> : <>Enter</>}</Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    );
  },
);
