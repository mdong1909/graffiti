import { DEFAULT_FIELD_FONT_SIZE, ZTextFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TTextFieldMeta as TextFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Box, TextInput } from "@mantine/core";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, Controller, FormProvider } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "../zod-form-resolver";
import {
  EditorGenericFontSizeField,
  EditorGenericRequiredField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZTextFieldFormSchema = ZTextFieldMeta.pick({
  label: true,
  placeholder: true,
  fontSize: true,
  required: true,
});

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
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      required: value.required || false,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  const emitChange = useEffectEvent(onValueChange);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZTextFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange({
        type: "text",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <Controller
            control={form.control}
            name="label"
            render={({ field, fieldState }) => (
              <TextInput
                label="Label"
                error={fieldState.error?.message}
                data-testid="field-form-label"
                placeholder="Field label"
                {...field}
              />
            )}
          />

          <Controller
            control={form.control}
            name="placeholder"
            render={({ field, fieldState }) => (
              <TextInput
                label="Placeholder"
                error={fieldState.error?.message}
                data-testid="field-form-placeholder"
                placeholder="Field placeholder"
                {...field}
              />
            )}
          />

          <Box mt={4}>
            <EditorGenericRequiredField formControl={form.control} />
          </Box>
        </fieldset>
      </form>
    </FormProvider>
  );
};
