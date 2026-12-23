import {
  FIELD_EXTERNAL_ID_MAX_LENGTH,
  FIELD_GROUP_ID_MAX_LENGTH,
} from "@graffiti/shared/types/field.ts";
import { generateFieldGroupId } from "@graffiti/shared/utils/field-groups.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { Collapse, TextInput } from "@mantine/core";
import { CaretDownIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useEffect, useId, useMemo, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { z } from "zod";

import { FieldGroupAutoCompleteInput } from "~/tools/esignature/editor/field-group-autocomplete-input";
import type { FieldGroupAutoCompleteOption } from "~/tools/esignature/editor/field-group-autocomplete-input";

import classes from "./editor-form.module.css";

export type EditorFieldAdvancedFormValue = {
  groupId: string | null;
  externalId: string | null;
};

type EditorFieldAdvancedFormProps = {
  value: EditorFieldAdvancedFormValue;
  onValueChange: (value: EditorFieldAdvancedFormValue) => void;

  /**
   * Whether the field type supports groups. Hides the group input when false.
   */
  isGroupable: boolean;

  /**
   * Existing groups the field is allowed to join.
   */
  groupOptions?: Array<FieldGroupAutoCompleteOption>;

  /**
   * Group IDs the field cannot join, because they are used by fields of a different type
   * or recipient.
   */
  conflictingGroupIds?: Array<string>;

  /**
   * Every group ID currently in use, so generated IDs never collide.
   */
  allGroupIds?: Array<string>;
};

export const EditorFieldAdvancedForm = ({
  value,
  onValueChange,
  isGroupable,
  groupOptions = [],
  conflictingGroupIds = [],
  allGroupIds = [],
}: EditorFieldAdvancedFormProps) => {
  const contentId = useId();

  // Open by default if a value is set so the user can see it.
  const [isOpen, setIsOpen] = useState(Boolean(value.externalId || value.groupId));

  const ZEditorFieldAdvancedFormSchema = useMemo(
    () =>
      z.object({
        groupId: z
          .string()
          .max(FIELD_GROUP_ID_MAX_LENGTH)
          .refine((groupId) => !conflictingGroupIds.includes(groupId), {
            message: "This group ID is used by fields of a different type or recipient",
          }),
        externalId: z.string().max(FIELD_EXTERNAL_ID_MAX_LENGTH),
      }),
    [conflictingGroupIds],
  );

  type TEditorFieldAdvancedFormSchema = z.infer<typeof ZEditorFieldAdvancedFormSchema>;

  const form = useForm<TEditorFieldAdvancedFormSchema>({
    resolver: zodResolver(ZEditorFieldAdvancedFormSchema),
    mode: "onChange",
    defaultValues: {
      groupId: value.groupId ?? "",
      externalId: value.externalId ?? "",
    },
  });

  const formValues = useWatch({
    control: form.control,
  });

  // Reflect group changes made outside the form, such as the field leaving its group
  // when its type or recipient changes.
  useEffect(() => {
    if (form.getValues("groupId") !== (value.groupId ?? "")) {
      form.setValue("groupId", value.groupId ?? "");
    }
  }, [value.groupId]);

  useEffect(() => {
    const validatedFormValues = ZEditorFieldAdvancedFormSchema.safeParse(formValues);

    if (!validatedFormValues.success) {
      return;
    }

    onValueChange({
      groupId: validatedFormValues.data.groupId.trim() || null,
      externalId: validatedFormValues.data.externalId.trim() || null,
    });
  }, [formValues]);

  return (
    <div>
      <button
        type="button"
        aria-controls={contentId}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        data-testid="field-form-advanced-trigger"
        className={classes.advancedTrigger}
      >
        Advanced
        <CaretDownIcon size={16} className={classes.advancedChevron} />
      </button>

      <Collapse id={contentId} expanded={isOpen} keepMounted={false}>
        <form onSubmit={(e) => e.preventDefault()}>
          <fieldset className={clsx(classes.fieldset, classes.advancedFieldset)}>
            {isGroupable && (
              <Controller
                control={form.control}
                name="groupId"
                render={({ field, fieldState }) => (
                  <FieldGroupAutoCompleteInput
                    label="Group ID"
                    description="Fields with the same group ID act as one field. They are inserted together and share validation rules."
                    error={fieldState.error?.message}
                    data-testid="field-form-groupId"
                    value={field.value}
                    placeholder="Optional group ID"
                    maxLength={FIELD_GROUP_ID_MAX_LENGTH}
                    options={groupOptions}
                    onGroupIdChange={(groupId) => {
                      field.onChange(groupId);
                      void form.trigger("groupId");
                    }}
                    onCreateGroup={() => generateFieldGroupId(allGroupIds)}
                  />
                )}
              />
            )}

            <Controller
              control={form.control}
              name="externalId"
              render={({ field, fieldState }) => (
                <TextInput
                  label="External ID"
                  description="An identifier for your own systems."
                  error={fieldState.error?.message}
                  data-testid="field-form-externalId"
                  placeholder="Optional external ID"
                  maxLength={FIELD_EXTERNAL_ID_MAX_LENGTH}
                  {...field}
                />
              )}
            />
          </fieldset>
        </form>
      </Collapse>
    </div>
  );
};
