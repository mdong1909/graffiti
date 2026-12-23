import {
  DEFAULT_FIELD_FONT_SIZE,
  FIELD_DEFAULT_GENERIC_ALIGN,
  FIELD_EMAIL_META_DEFAULT_VALUES,
  ZEmailFieldMeta,
} from "@graffiti/shared/types/field-meta.ts";
import type { TEmailFieldMeta as EmailFieldMeta } from "@graffiti/shared/types/field-meta.ts";
import { useEffect, useEffectEvent } from "react";
import { useForm, useWatch, FormProvider } from "react-hook-form";
import type { z } from "zod";

import { zodFormResolver } from "../zod-form-resolver";
import {
  EditorGenericFontSizeField,
  EditorGenericTextAlignField,
} from "./editor-field-generic-field-forms";

import classes from "./editor-form.module.css";

const ZEmailFieldFormSchema = ZEmailFieldMeta.pick({
  fontSize: true,
  textAlign: true,
  overflow: true,
});

type TEmailFieldFormSchema = z.infer<typeof ZEmailFieldFormSchema>;

type EditorFieldEmailFormProps = {
  value: z.input<typeof ZEmailFieldMeta> | undefined;
  onValueChange: (value: EmailFieldMeta) => void;
};

export const EditorFieldEmailForm = ({
  value = {
    type: "email",
  },
  onValueChange,
}: EditorFieldEmailFormProps) => {
  const form = useForm<TEmailFieldFormSchema>({
    resolver: zodFormResolver<TEmailFieldFormSchema>(ZEmailFieldFormSchema),
    mode: "onChange",
    defaultValues: {
      fontSize: value.fontSize || DEFAULT_FIELD_FONT_SIZE,
      textAlign: value.textAlign ?? FIELD_DEFAULT_GENERIC_ALIGN,
      overflow: value.overflow || FIELD_EMAIL_META_DEFAULT_VALUES.overflow,
    },
  });

  const { control } = form;

  const formValues = useWatch({
    control,
  });

  const emitChange = useEffectEvent(onValueChange);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    const validatedFormValues = ZEmailFieldFormSchema.safeParse(formValues);

    if (validatedFormValues.success) {
      emitChange({
        type: "email",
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
