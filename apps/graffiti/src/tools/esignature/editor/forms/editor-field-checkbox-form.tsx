import { validateCheckboxLength } from "@graffiti/shared/advanced-fields-validation/validate-checkbox.ts";
import {
  checkboxValidationLength,
  checkboxValidationRules,
  checkboxValidationSigns,
} from "@graffiti/shared/constants/advanced-field-settings.ts";
import { DEFAULT_FIELD_FONT_SIZE, ZCheckboxFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TCheckboxFieldMeta as CheckboxFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Notice } from "@graffiti/ui/Notice";
import { Box, Checkbox, Group, Select, TextInput } from "@mantine/core";
import { useEffect, useEffectEvent, useMemo } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { useCurrentEnvelopeEditor } from "~/tools/esignature/editor/envelope-editor-provider";

import { zodFormResolver } from "../zod-form-resolver";
import {
  EditorGenericFontSizeField,
  EditorGenericHideLabelField,
  EditorGenericReadOnlyField,
  EditorGenericRequiredField,
} from "./editor-field-generic-field-forms";
import {
  EditorFormRemoveValueButton,
  EditorFormValueList,
  EditorFormValuesSection,
} from "./editor-form-parts";

import classes from "./editor-form.module.css";

const ZCheckboxFieldFormSchema = ZCheckboxFieldMeta.pick({
  label: true,
  hideLabel: true,
  direction: true,
  validationRule: true,
  validationLength: true,
  required: true,
  values: true,
  readOnly: true,
  fontSize: true,
})
  .extend({
    validationLength: z.coerce.number().optional(),
  })
  .refine(
    (data) => {
      // You need to specify both validation rule and length together
      if (data.validationRule && !data.validationLength) {
        return false;
      }
      if (data.validationLength && !data.validationRule) {
        return false;
      }
      return true;
    },
    {
      message: "You need to specify both the validation rule and the number of options",
      path: ["validationRule"],
    },
  );

type TCheckboxFieldFormSchema = z.infer<typeof ZCheckboxFieldFormSchema>;

type EditorFieldCheckboxFormProps = {
  value: CheckboxFieldMeta | undefined;
  onValueChange: (value: CheckboxFieldMeta) => void;
};

export const EditorFieldCheckboxForm = ({
  value = {
    type: "checkbox",
    direction: "vertical",
  },
  onValueChange,
}: EditorFieldCheckboxFormProps) => {
  const { editorFields } = useCurrentEnvelopeEditor();
  const { selectedField, localFields } = editorFields;

  const siblingValues = useMemo(() => {
    if (!selectedField?.groupId) {
      return [];
    }

    return localFields.flatMap((field) => {
      const isSibling =
        field.formId !== selectedField.formId &&
        field.groupId === selectedField.groupId &&
        field.recipientId === selectedField.recipientId;

      return isSibling && field.fieldMeta?.type === "checkbox"
        ? (field.fieldMeta.values ?? [])
        : [];
    });
  }, [localFields, selectedField]);

  const form = useForm<TCheckboxFieldFormSchema>({
    resolver: zodFormResolver<TCheckboxFieldFormSchema>(ZCheckboxFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      label: value.label || "",
      hideLabel: value.hideLabel ?? false,
      direction: value.direction || "vertical",
      validationRule: value.validationRule || "",
      validationLength: value.validationLength || 0,
      values: value.values || [{ id: 1, checked: false, value: "" }],
      required: value.required || false,
      readOnly: value.readOnly || false,
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  const addValue = (numberOfValues: number = 1) => {
    const currentValues = form.getValues("values") || [];
    const currentMaxId = Math.max(...currentValues.map((val) => val.id));

    const newValues = Array.from({ length: numberOfValues }, (_, index) => ({
      id: currentMaxId + index + 1,
      checked: false,
      value: "",
    }));

    form.setValue("values", [...currentValues, ...newValues]);
  };

  const removeValue = (index: number) => {
    const currentValues = form.getValues("values") || [];

    if (currentValues.length === 1) {
      return;
    }

    const newValues = [...currentValues];
    newValues.splice(index, 1);

    form.setValue("values", newValues);
  };

  const emitChange = useEffectEvent((values: TCheckboxFieldFormSchema) =>
    onValueChange({
      ...value,
      ...values,
    }),
  );

  useEffect(() => {
    const validatedFormValues = ZCheckboxFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange(validatedFormValues.data);
    }
  }, [formValues]);

  const isValidationRuleMetForPreselectedValues = useMemo(() => {
    const preselectedValues = [...(formValues.values || []), ...siblingValues].filter(
      (value) => value?.checked,
    );

    if (formValues.validationLength && formValues.validationRule && preselectedValues.length > 0) {
      const validationRule = checkboxValidationSigns.find(
        (sign) => sign.label === formValues.validationRule,
      );

      if (!validationRule) {
        return false;
      }

      return validateCheckboxLength(
        preselectedValues.length,
        validationRule.value,
        formValues.validationLength,
      );
    }

    return true;
  }, [formValues, siblingValues]);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <Controller
            control={form.control}
            name="direction"
            render={({ field, fieldState }) => (
              <Select
                label="Direction"
                error={fieldState.error?.message}
                allowDeselect={false}
                data={[
                  { value: "vertical", label: "Vertical" },
                  { value: "horizontal", label: "Horizontal" },
                ]}
                value={field.value}
                onChange={field.onChange}
                data-testid="field-form-direction"
                placeholder="Select direction"
              />
            )}
          />

          <Group gap="md" wrap="nowrap" align="flex-end">
            <Box flex={2} miw={0}>
              <Controller
                control={form.control}
                name="validationRule"
                render={({ field, fieldState }) => (
                  <Select
                    label="Validation"
                    error={fieldState.error?.message}
                    allowDeselect={false}
                    data={checkboxValidationRules.map((item, index) => ({
                      value: item,
                      label: String(item),
                    }))}
                    {...field}
                    onChange={field.onChange}
                    data-testid="field-form-validationRule"
                    placeholder="Select at least"
                  />
                )}
              />
            </Box>
            <Box flex={1} miw={0}>
              <Controller
                control={form.control}
                name="validationLength"
                render={({ field, fieldState }) => (
                  <Select
                    error={fieldState.error?.message}
                    allowDeselect={false}
                    data={checkboxValidationLength.map((item, index) => ({
                      value: String(item),
                      label: String(item),
                    }))}
                    value={field.value ? String(field.value) : ""}
                    onChange={(value) => {
                      if (value === null) {
                        return;
                      }

                      const validationNumber = Number(value);

                      const currentValues = formValues.values || [];

                      const minimumNumberOfValuesRequired =
                        validationNumber - currentValues.length - siblingValues.length;

                      if (!formValues.validationRule) {
                        form.setValue("validationRule", checkboxValidationRules[0]);
                      }

                      if (minimumNumberOfValuesRequired > 0) {
                        addValue(minimumNumberOfValuesRequired);
                      }

                      field.onChange(validationNumber);
                      void form.trigger();
                    }}
                    data-testid="field-form-validationLength"
                    placeholder="Pick a number"
                  />
                )}
              />
            </Box>
          </Group>

          <Box mt={4}>
            <EditorGenericRequiredField formControl={form.control} />
          </Box>

          <EditorGenericReadOnlyField formControl={form.control} />

          <EditorGenericHideLabelField formControl={form.control} />

          <EditorFormValuesSection title="Checkbox values" onAdd={() => addValue()}>
            <EditorFormValueList>
              {(formValues.values || []).map((value, index) => (
                <Group component="li" key={`checkbox-value-${index}`} gap={8} wrap="nowrap">
                  <Controller
                    control={form.control}
                    name={`values.${index}.checked`}
                    render={({ field }) => (
                      <Checkbox
                        data-testid={`field-form-values-${index}-checked`}
                        checked={field.value}
                        onChange={(event) => field.onChange(event.currentTarget.checked)}
                      />
                    )}
                  />

                  <Controller
                    control={form.control}
                    name={`values.${index}.value`}
                    render={({ field }) => (
                      <TextInput
                        className={classes.grow}
                        data-testid={`field-form-values-${index}-value`}
                        {...field}
                      />
                    )}
                  />

                  <EditorFormRemoveValueButton index={index} onClick={() => removeValue(index)} />
                </Group>
              ))}
            </EditorFormValueList>

            {!isValidationRuleMetForPreselectedValues && (
              <Notice tone="warning">
                The preselected values will be ignored unless they meet the validation criteria.
              </Notice>
            )}
          </EditorFormValuesSection>
        </fieldset>
      </form>
    </FormProvider>
  );
};
