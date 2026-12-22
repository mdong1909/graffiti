import { validateCheckboxLength } from "@graffiti/lib/advanced-fields-validation/validate-checkbox";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { DEFAULT_FIELD_FONT_SIZE, ZCheckboxFieldMeta } from "@graffiti/lib/types/field-meta";
import type { TCheckboxFieldMeta as CheckboxFieldMeta } from "@graffiti/lib/types/field-meta";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import {
  checkboxValidationLength,
  checkboxValidationRules,
  checkboxValidationSigns,
} from "@graffiti/ui/primitives/document-flow/field-items-advanced-settings/constants";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Box, Group } from "@mantine/core";
import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { zodFormResolver } from "~/utils/zod-form-resolver";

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
  }, [localFields, selectedField?.formId, selectedField?.groupId, selectedField?.recipientId]);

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

  useEffect(() => {
    const validatedFormValues = ZCheckboxFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      onValueChange({
        ...value,
        ...validatedFormValues.data,
      });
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
    <Form {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <FormField
            control={form.control}
            name="direction"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Direction</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-testid="field-form-direction">
                      <SelectValue placeholder="Select direction" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="vertical">Vertical</SelectItem>
                      <SelectItem value="horizontal">Horizontal</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Group gap="md" wrap="nowrap" align="flex-end">
            <Box flex={2} miw={0}>
              <FormField
                control={form.control}
                name="validationRule"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Validation</FormLabel>
                    <FormControl>
                      <Select {...field} onValueChange={field.onChange}>
                        <SelectTrigger data-testid="field-form-validationRule">
                          <SelectValue placeholder="Select at least" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {checkboxValidationRules.map((item, index) => (
                            <SelectItem key={index} value={item}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Box>
            <Box flex={1} miw={0}>
              <FormField
                control={form.control}
                name="validationLength"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Select
                        value={field.value ? String(field.value) : ""}
                        onValueChange={(value) => {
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
                      >
                        <SelectTrigger data-testid="field-form-validationLength">
                          <SelectValue placeholder="Pick a number" />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {checkboxValidationLength.map((item, index) => (
                            <SelectItem key={index} value={String(item)}>
                              {item}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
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
                  <FormField
                    control={form.control}
                    name={`values.${index}.checked`}
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <Checkbox
                            data-testid={`field-form-values-${index}-checked`}
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`values.${index}.value`}
                    render={({ field }) => (
                      <FormItem className={classes.grow}>
                        <FormControl>
                          <Input data-testid={`field-form-values-${index}-value`} {...field} />
                        </FormControl>
                      </FormItem>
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
    </Form>
  );
};
