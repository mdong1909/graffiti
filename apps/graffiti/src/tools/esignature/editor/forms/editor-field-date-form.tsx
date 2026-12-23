import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DATE_META_DEFAULT_VALUES,
  FIELD_DEFAULT_GENERIC_ALIGN,
  ZDateFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TDateFieldMeta as DateFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, FormProvider } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "../zod-form-resolver";
import {
  EditorGenericFontSizeField,
  EditorGenericTextAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZDateFieldFormSchema = ZDateFieldMeta.pick({
  fontSize: true,
  textAlign: true,
  overflow: true,
});

type TDateFieldFormSchema = z.infer<typeof ZDateFieldFormSchema>;

type EditorFieldDateFormProps = {
  value: z.input<typeof ZDateFieldMeta> | undefined;
  onValueChange: (value: DateFieldMeta) => void;
};

export const EditorFieldDateForm = ({
  value = {
    type: "date",
  },
  onValueChange,
}: EditorFieldDateFormProps) => {
  const form = useForm<TDateFieldFormSchema>({
    resolver: zodFormResolver<TDateFieldFormSchema>(ZDateFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
      overflow: value.overflow || FIELD_DATE_META_DEFAULT_VALUES.overflow,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  const emitChange = useEffectEvent(onValueChange);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZDateFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange({
        type: "date",
        ...validatedFormValues.data,
      });
    }
  }, [formValues]);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className={classes.fieldset}>
          <EditorGenericFontSizeField formControl={form.control} />

          <EditorGenericTextAlignField formControl={form.control} />
        </fieldset>
      </form>
    </FormProvider>
  );
};
