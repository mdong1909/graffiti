import { validateNumberField } from "@graffiti/shared/advanced-fields-validation/validate-number.ts";
import type { TNumberFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { createCallable } from "react-call";
import { useForm } from "react-hook-form";
import { z } from "zod";

import shared from "../../../../client/ui/dialogs.module.css";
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
      <Dialog open={true} onOpenChange={(value) => (!value ? call.end(null) : null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{fieldMeta?.label || <>Enter Number</>}</DialogTitle>

            <DialogDescription className={shared.spaced}>Please enter a number</DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit((data) => call.end(data.number.trim()))}>
              <fieldset className={shared.form} disabled={form.formState.isSubmitting}>
                <FormField
                  control={form.control}
                  name="number"
                  render={({ field }) => (
                    <FormItem>
                      <FormControl>
                        <Input
                          placeholder={fieldMeta.placeholder ?? "Enter your number here"}
                          className={classes.field}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <DialogFooter>
                  <Button type="button" variant="secondary" onClick={() => call.end(null)}>
                    Cancel
                  </Button>

                  <Button type="submit">Enter</Button>
                </DialogFooter>
              </fieldset>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    );
  },
);
