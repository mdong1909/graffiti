import { DEFAULT_FIELD_FONT_SIZE, ZRadioFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import type { TRadioFieldMeta as RadioFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { Checkbox, Group, Select, TextInput } from "@mantine/core";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, Controller, FormProvider } from "react-hook-form";
import type { z } from "zod";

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

const ZRadioFieldFormSchema = ZRadioFieldMeta.pick({
  label: true,
  hideLabel: true,
  direction: true,
  values: true,
  required: true,
  readOnly: true,
  fontSize: true,
}).refine(
  (data) => {
    // There cannot be more than one checked option
    if (data.values) {
      const checkedValues = data.values.filter((option) => option.checked);
      return checkedValues.length <= 1;
    }
    return true;
  },
  {
    message: "There cannot be more than one checked option",
    path: ["values"],
  },
);

type TRadioFieldFormSchema = z.infer<typeof ZRadioFieldFormSchema>;

export type EditorFieldRadioFormProps = {
  value: RadioFieldMeta | undefined;
  onValueChange: (value: RadioFieldMeta) => void;
};

export const EditorFieldRadioForm = ({
  value = {
    type: "radio",
    direction: "vertical",
  },
  onValueChange,
}: EditorFieldRadioFormProps) => {
  const form = useForm<TRadioFieldFormSchema>({
    resolver: zodFormResolver<TRadioFieldFormSchema>(ZRadioFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      label: value.label || "",
      hideLabel: value.hideLabel ?? false,
      values: value.values || [{ id: 1, checked: false, value: "Default value" }],
      required: value.required || false,
      readOnly: value.readOnly || false,
      direction: value.direction || "vertical",
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
    },
  });

  const formValues = useWatch({
    control: form.control,
  });

  const addValue = () => {
    const currentValues = form.getValues("values") || [];
    const newId =
      currentValues.length > 0 ? Math.max(...currentValues.map((val) => val.id)) + 1 : 1;

    const newValues = [...currentValues, { id: newId, checked: false, value: "" }];
    form.setValue("values", newValues);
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

  const emitChange = useEffectEvent(onValueChange);

  useEffect(() => {
    const validatedFormValues = ZRadioFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange({
        type: "radio",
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

          <EditorGenericRequiredField formControl={form.control} />

          <EditorGenericReadOnlyField formControl={form.control} />

          <EditorGenericHideLabelField formControl={form.control} />

          <EditorFormValuesSection title="Radio values" onAdd={addValue}>
            <EditorFormValueList>
              {(formValues.values || []).map((value, index) => (
                <Group component="li" key={`radio-value-${index}`} gap={8} wrap="nowrap">
                  <Controller
                    control={form.control}
                    name={`values.${index}.checked`}
                    render={({ field }) => (
                      <Checkbox
                        data-testid={`field-form-values-${index}-checked`}
                        checked={field.value}
                        onChange={(event) => {
                          const isChecked = event.currentTarget.checked;

                          // Uncheck all other values.
                          const currentValues = form.getValues("values") || [];

                          if (isChecked) {
                            const newValues = currentValues.map((val) => ({
                              ...val,
                              checked: false,
                            }));

                            form.setValue("values", newValues);
                          }

                          field.onChange(isChecked);
                        }}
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
          </EditorFormValuesSection>
        </fieldset>
      </form>
    </FormProvider>
  );
};
