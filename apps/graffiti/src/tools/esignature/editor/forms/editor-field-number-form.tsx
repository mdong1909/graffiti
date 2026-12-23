import { validateNumberFieldValue } from "@graffiti/shared/advanced-fields-validation/validate-number.ts";
import { numberFormatValues } from "@graffiti/shared/constants/advanced-field-settings.ts";
import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  FIELD_DEFAULT_GENERIC_VERTICAL_ALIGN,
  FIELD_DEFAULT_LETTER_SPACING,
  FIELD_DEFAULT_LINE_HEIGHT,
  ZNumberFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TNumberFieldMeta as NumberFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Box, Group, TextInput, Select } from "@mantine/core";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, Controller, FormProvider } from "react-hook-form";
import { z } from "zod";

import { zodFormResolver } from "../zod-form-resolver";
import {
  EditorGenericFontSizeField,
  EditorGenericLabelField,
  EditorGenericLetterSpacingField,
  EditorGenericLineHeightField,
  EditorGenericReadOnlyField,
  EditorGenericRequiredField,
  EditorGenericTextAlignField,
  EditorGenericVerticalAlignField,
} from "./editor-field-generic-field-forms";
import { EditorFormValuesSection } from "./editor-form-parts";

import classes from "./editor-form.module.css";

const ZNumberFieldFormSchema = ZNumberFieldMeta.pick({
  label: true,
  placeholder: true,
  value: true,
  numberFormat: true,
  fontSize: true,
  textAlign: true,
  lineHeight: true,
  letterSpacing: true,
  verticalAlign: true,
  required: true,
  readOnly: true,
  minValue: true,
  maxValue: true,
})
  .refine(
    (data) => {
      // Minimum value cannot be greater than maximum value
      if (typeof data.minValue === "number" && typeof data.maxValue === "number") {
        return data.minValue <= data.maxValue;
      }
      return true;
    },
    {
      message: "Minimum value cannot be greater than maximum value",
      path: ["minValue"],
    },
  )
  .superRefine((data, ctx) => {
    if (data.readOnly && !data.value) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "A read-only field must have a value greater than 0",
        path: ["value"],
      });

      return;
    }

    const [valueError] = validateNumberFieldValue(data.value ?? "", {
      type: "number",
      ...data,
    });

    if (valueError) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: valueError,
        path: ["value"],
      });
    }
  });

type TNumberFieldFormSchema = z.infer<typeof ZNumberFieldFormSchema>;

type EditorFieldNumberFormProps = {
  value: NumberFieldMeta | undefined;
  onValueChange: (value: NumberFieldMeta) => void;
};

export const EditorFieldNumberForm = ({
  value = {
    type: "number",
  },
  onValueChange,
}: EditorFieldNumberFormProps) => {
  const form = useForm<TNumberFieldFormSchema>({
    resolver: zodFormResolver<TNumberFieldFormSchema>(ZNumberFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      label: value.label || "",
      placeholder: value.placeholder || "",
      value: value.value || "",
      numberFormat: value.numberFormat || null,
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
      lineHeight: value.lineHeight ?? FIELD_DEFAULT_LINE_HEIGHT,
      letterSpacing: value.letterSpacing ?? FIELD_DEFAULT_LETTER_SPACING,
      verticalAlign: value.verticalAlign ?? FIELD_DEFAULT_GENERIC_VERTICAL_ALIGN,
      required: value.required || false,
      readOnly: value.readOnly || false,
      minValue: value.minValue,
      maxValue: value.maxValue,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  const emitChange = useEffectEvent(onValueChange);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZNumberFieldFormSchema.safeParse(formValues);

    const valueError = validatedFormValues.error?.issues.find(
      (issue) => issue.path[0] === "value",
    )?.message;

    // Whether the value is valid depends on the other settings, and the form only re-validates
    // the setting which changed.
    if (valueError !== form.getFieldState("value").error?.message) {
      void form.trigger("value");
    }

    if (validatedFormValues.success) {
      emitChange({
        type: "number",
        ...validatedFormValues.data,
      });
    }
  }, [form, formValues]);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <Group grow gap="md" wrap="nowrap" align="flex-start">
            <EditorGenericTextAlignField formControl={form.control} />

            <EditorGenericVerticalAlignField formControl={form.control} />
          </Group>

          <EditorGenericLabelField formControl={form.control} />

          <Controller
            control={form.control}
            name="placeholder"
            render={({ field, fieldState }) => (
              <TextInput
                label="Placeholder"
                error={fieldState.error?.message}
                data-testid="field-form-placeholder"
                placeholder="Placeholder"
                {...field}
              />
            )}
          />

          <Controller
            control={form.control}
            name="value"
            render={({ field, fieldState }) => (
              <TextInput
                label="Value"
                error={fieldState.error?.message}
                data-testid="field-form-value"
                placeholder="Value"
                {...field}
              />
            )}
          />

          <Controller
            control={form.control}
            name="numberFormat"
            render={({ field, fieldState }) => (
              <Select
                label="Number format"
                error={fieldState.error?.message}
                allowDeselect={false}
                data={[
                  ...numberFormatValues.map((item, index) => ({
                    value: item.value,
                    label: item.label,
                  })),
                  { value: "-1", label: "None" },
                ]}
                value={field.value === null ? "-1" : field.value}
                onChange={(value) => {
                  if (value !== null) {
                    field.onChange(value === "-1" ? null : value);
                  }
                }}
                data-testid="field-form-numberFormat"
                placeholder="Field format"
              />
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

          <EditorFormValuesSection title="Validation">
            <Group grow gap="md" wrap="nowrap" align="flex-start">
              <Controller
                control={form.control}
                name="minValue"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Min"
                    error={fieldState.error?.message}
                    data-testid="field-form-minValue"
                    placeholder="E.g. 0"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)}
                  />
                )}
              />

              <Controller
                control={form.control}
                name="maxValue"
                render={({ field, fieldState }) => (
                  <TextInput
                    label="Max"
                    error={fieldState.error?.message}
                    data-testid="field-form-maxValue"
                    placeholder="E.g. 100"
                    {...field}
                    value={field.value ?? ""}
                    onChange={(e) => field.onChange(e.target.value === "" ? null : e.target.value)}
                  />
                )}
              />
            </Group>
          </EditorFormValuesSection>
        </fieldset>
      </form>
    </FormProvider>
  );
};
