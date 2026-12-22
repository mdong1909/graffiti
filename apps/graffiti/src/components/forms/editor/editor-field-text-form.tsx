import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  FIELD_DEFAULT_GENERIC_VERTICAL_ALIGN,
  FIELD_DEFAULT_LETTER_SPACING,
  FIELD_DEFAULT_LINE_HEIGHT,
  ZTextFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TTextFieldMeta as TextFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { Box, Group } from "@mantine/core";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "~/utils/zod-form-resolver";

import {
  EditorGenericFontSizeField,
  EditorGenericLetterSpacingField,
  EditorGenericLineHeightField,
  EditorGenericReadOnlyField,
  EditorGenericRequiredField,
  EditorGenericTextAlignField,
  EditorGenericVerticalAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZTextFieldFormSchema = ZTextFieldMeta.pick({
  label: true,
  placeholder: true,
  text: true,
  characterLimit: true,
  fontSize: true,
  textAlign: true,
  lineHeight: true,
  letterSpacing: true,
  verticalAlign: true,
  required: true,
  readOnly: true,
}).refine(
  (data) => {
    // A read-only field must have text
    return !data.readOnly || (data.text && data.text.length > 0);
  },
  {
    message: "A read-only field must have text",
    path: ["text"],
  },
);

type TTextFieldFormSchema = z.infer<typeof ZTextFieldFormSchema>;

type EditorFieldTextFormProps = {
  value: TextFieldMeta | undefined;
  onValueChange: (value: TextFieldMeta) => void;
};

export const EditorFieldTextForm = ({
  value = {
    type: "text",
  },
  onValueChange,
}: EditorFieldTextFormProps) => {
  const form = useForm<TTextFieldFormSchema>({
    resolver: zodFormResolver<TTextFieldFormSchema>(ZTextFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      label: value.label || "",
      placeholder: value.placeholder || "",
      text: value.text || "",
      characterLimit: value.characterLimit || 0,
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
      lineHeight: value.lineHeight ?? FIELD_DEFAULT_LINE_HEIGHT,
      letterSpacing: value.letterSpacing ?? FIELD_DEFAULT_LETTER_SPACING,
      verticalAlign: value.verticalAlign ?? FIELD_DEFAULT_GENERIC_VERTICAL_ALIGN,
      required: value.required || false,
      readOnly: value.readOnly || false,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZTextFieldFormSchema.safeParse(formValues);

    if (formValues.readOnly && !formValues.text) {
      void form.trigger("text");
    }

    if (validatedFormValues.success) {
      onValueChange({
        type: "text",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <Group grow gap="md" wrap="nowrap" align="flex-start">
            <EditorGenericTextAlignField formControl={form.control} />

            <EditorGenericVerticalAlignField formControl={form.control} />
          </Group>

          <FormField
            control={form.control}
            name="label"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Label</FormLabel>
                <FormControl>
                  <Input data-testid="field-form-label" placeholder="Field label" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="placeholder"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Placeholder</FormLabel>
                <FormControl>
                  <Input
                    data-testid="field-form-placeholder"
                    placeholder="Field placeholder"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="text"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Add text</FormLabel>
                <FormControl>
                  <Textarea
                    data-testid="field-form-text"
                    placeholder="Add text to the field"
                    {...field}
                    onChange={(e) => {
                      const values = form.getValues();
                      const characterLimit = values.characterLimit || 0;
                      let textValue = e.target.value;

                      if (characterLimit > 0 && textValue.length > characterLimit) {
                        textValue = textValue.slice(0, characterLimit);
                      }

                      e.target.value = textValue;
                      field.onChange(e);
                    }}
                    rows={1}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="characterLimit"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Character Limit</FormLabel>
                <FormControl>
                  <Input
                    data-testid="field-form-characterLimit"
                    placeholder="Character limit"
                    {...field}
                    value={field.value || ""}
                    onChange={(e) => {
                      const values = form.getValues();
                      const characterLimit = Number.parseInt(e.target.value, 10) || 0;

                      field.onChange(characterLimit || "");

                      const textValue = values.text || "";

                      if (characterLimit > 0 && textValue.length > characterLimit) {
                        form.setValue("text", textValue.slice(0, characterLimit));
                      }
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Group grow gap="md" wrap="nowrap" align="flex-start">
            <EditorGenericLineHeightField formControl={form.control} />

            <EditorGenericLetterSpacingField formControl={form.control} />
          </Group>

          <Box mt={4}>
            <EditorGenericRequiredField formControl={form.control} />
          </Box>

          <EditorGenericReadOnlyField formControl={form.control} />
        </fieldset>
      </form>
    </Form>
  );
};
