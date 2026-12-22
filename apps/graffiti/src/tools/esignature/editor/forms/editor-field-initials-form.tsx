import {
  DEFAULT_FIELD_FONT_SIZE,
  DEFAULT_HANDWRITING_INITIALS_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  resolveFieldFontSize,
  ZInitialsFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TInitialsFieldMeta as InitialsFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import {
  EditorGenericFontSizeField,
  EditorGenericTextAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZInitialsFieldFormSchema = ZInitialsFieldMeta.pick({
  fontSize: true,
  textAlign: true,
  fontFamily: true,
});

type TInitialsFieldFormSchema = z.infer<typeof ZInitialsFieldFormSchema>;

type EditorFieldInitialsFormProps = {
  value: InitialsFieldMeta | undefined;
  onValueChange: (value: InitialsFieldMeta) => void;
};

export const EditorFieldInitialsForm = ({
  value = {
    type: "initials",
  },
  onValueChange,
}: EditorFieldInitialsFormProps) => {
  const form = useForm<TInitialsFieldFormSchema>({
    resolver: zodResolver(ZInitialsFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      fontSize: resolveFieldFontSize(value),
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
      fontFamily: value.fontFamily ?? "sans-serif",
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZInitialsFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        type: "initials",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <FormField
            control={form.control}
            name="fontFamily"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Font Family</FormLabel>
                <FormControl>
                  <Select
                    value={field.value}
                    onValueChange={(fontFamily) => {
                      const fontSize = form.getValues("fontSize");

                      if (fontFamily === "handwriting" && fontSize === DEFAULT_FIELD_FONT_SIZE) {
                        form.setValue("fontSize", DEFAULT_HANDWRITING_INITIALS_FONT_SIZE);
                      }

                      if (
                        fontFamily === "sans-serif" &&
                        fontSize === DEFAULT_HANDWRITING_INITIALS_FONT_SIZE
                      ) {
                        form.setValue("fontSize", DEFAULT_FIELD_FONT_SIZE);
                      }

                      field.onChange(fontFamily);
                    }}
                  >
                    <SelectTrigger data-testid="field-form-fontFamily">
                      <SelectValue placeholder="Select font family" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sans-serif">Sans-Serif</SelectItem>
                      <SelectItem value="handwriting">Handwriting</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <EditorGenericTextAlignField formControl={form.control} />
        </fieldset>
      </form>
    </Form>
  );
};
