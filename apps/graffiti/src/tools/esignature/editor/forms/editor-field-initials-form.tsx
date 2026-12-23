import {
  DEFAULT_FIELD_FONT_SIZE,
  DEFAULT_HANDWRITING_INITIALS_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  resolveFieldFontSize,
  ZInitialsFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TInitialsFieldMeta as InitialsFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Select } from "@mantine/core";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, Controller, FormProvider } from "react-hook-form";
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

  const emitChange = useEffectEvent(onValueChange);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZInitialsFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange({
        type: "initials",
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
            name="fontFamily"
            render={({ field, fieldState }) => (
              <Select
                label="Font Family"
                error={fieldState.error?.message}
                allowDeselect={false}
                data={[
                  { value: "sans-serif", label: "Sans-Serif" },
                  { value: "handwriting", label: "Handwriting" },
                ]}
                value={field.value}
                onChange={(fontFamily) => {
                  if (fontFamily === null) {
                    return;
                  }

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
                data-testid="field-form-fontFamily"
                placeholder="Select font family"
              />
            )}
          />

          <EditorGenericTextAlignField formControl={form.control} />
        </fieldset>
      </form>
    </FormProvider>
  );
};
