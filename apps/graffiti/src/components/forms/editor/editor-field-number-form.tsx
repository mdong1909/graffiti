import { validateNumberFieldValue } from "@graffiti/lib/advanced-fields-validation/validate-number";
import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  FIELD_DEFAULT_GENERIC_VERTICAL_ALIGN,
  FIELD_DEFAULT_LETTER_SPACING,
  FIELD_DEFAULT_LINE_HEIGHT,
  ZNumberFieldMeta,
} from "@graffiti/lib/types/field-meta";
import type { TNumberFieldMeta as NumberFieldMeta } from "@graffiti/lib/types/field-meta";
import { numberFormatValues } from "@graffiti/ui/primitives/document-flow/field-items-advanced-settings/constants";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Box, Group } from "@mantine/core";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { zodFormResolver } from "~/utils/zod-form-resolver";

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
      onValueChange({
        type: "number",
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

          <EditorGenericLabelField formControl={form.control} />

          <FormField
            control={form.control}
            name="placeholder"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Placeholder</FormLabel>
                <FormControl>
                  <Input
                    data-testid="field-form-placeholder"
                    placeholder="Placeholder"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="value"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Value</FormLabel>
                <FormControl>
                  <Input data-testid="field-form-value" placeholder="Value" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="numberFormat"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Number format</FormLabel>
                <FormControl>
                  <Select
                    value={field.value === null ? "-1" : field.value}
                    onValueChange={(value) => field.onChange(value === "-1" ? null : value)}
                  >
                    <SelectTrigger data-testid="field-form-numberFormat">
                      <SelectValue placeholder="Field format" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {numberFormatValues.map((item, index) => (
                        <SelectItem key={index} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}

                      <SelectItem value="-1">None</SelectItem>
                    </SelectContent>
                  </Select>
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

          <EditorFormValuesSection title="Validation">
            <Group grow gap="md" wrap="nowrap" align="flex-start">
              <FormField
                control={form.control}
                name="minValue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Min</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="field-form-minValue"
                        placeholder="E.g. 0"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(e.target.value === "" ? null : e.target.value)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="maxValue"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Max</FormLabel>
                    <FormControl>
                      <Input
                        data-testid="field-form-maxValue"
                        placeholder="E.g. 100"
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) =>
                          field.onChange(e.target.value === "" ? null : e.target.value)
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Group>
          </EditorFormValuesSection>
        </fieldset>
      </form>
    </Form>
  );
};
