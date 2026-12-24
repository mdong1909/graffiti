import { ZNameFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Text } from "@mantine/core";
import { useEffect, useEffectEvent } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { EditorGenericFontSizeField } from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZFontSizeFormSchema = ZNameFieldMeta.pick({
  fontSize: true,
});

type TFontSizeFormSchema = z.infer<typeof ZFontSizeFormSchema>;

type EditorFieldFontSizeFormProps = {
  fontSize: number | undefined;
  description?: string;
  onValueChange: (fontSize: number | undefined) => void;
};

/**
 * The settings of the fields which only have a font size.
 */
export const EditorFieldFontSizeForm = ({
  fontSize,
  description,
  onValueChange,
}: EditorFieldFontSizeFormProps) => {
  const form = useForm<TFontSizeFormSchema>({
    resolver: zodResolver(ZFontSizeFormSchema),
    mode: "onChange",
    defaultValues: {
      fontSize,
    },
  });

  const formValues = useWatch({
    control: form.control,
  });

  const emitChange = useEffectEvent(onValueChange);

  // Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZFontSizeFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange(validatedFormValues.data.fontSize);
    }
  }, [formValues]);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <div>
            <EditorGenericFontSizeField formControl={form.control} />

            {description && (
              <Text mt={2} size="xs" c="dimmed">
                {description}
              </Text>
            )}
          </div>
        </fieldset>
      </form>
    </FormProvider>
  );
};
