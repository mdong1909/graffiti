import { EDITOR_DUPLICATE_ITEM_OFFSET } from "@graffiti/shared/constants/envelope-editor.ts";
import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { ZFieldMetaSchema } from "@graffiti/shared/types/field-meta.ts";
import { clampPercentageBox } from "@graffiti/shared/utils/geometry.ts";
import { canRecipientHaveFields } from "@graffiti/shared/utils/recipients.ts";
import { useState } from "react";
import { isDeepEqual } from "remeda";
import { z } from "zod";

import {
  createLocalFormId,
  getOtherPageNumbers,
  useEditorFormArray,
} from "./use-editor-form-array.ts";

const ZLocalFieldSchema = z.object({
  // The field's id, made here when the field is placed and kept once it is saved.
  id: z.string().optional(),
  // This is the local client side ID of the field.
  formId: z.string().min(1),
  // This is the ID of the envelope item to put the field on.
  envelopeItemId: z.string(),
  type: z.nativeEnum(FieldType),
  recipientId: z.number(),
  page: z.number().min(1),
  positionX: z.number().min(0),
  positionY: z.number().min(0),
  width: z.number().min(0),
  height: z.number().min(0),
  fieldMeta: ZFieldMetaSchema,
});

export type TLocalField = z.infer<typeof ZLocalFieldSchema>;

type EditorFieldUpdates = Partial<Omit<TLocalField, "formId">>;

type EditorFieldUpdate = {
  formId: string;
  updates: EditorFieldUpdates;
};

type EditorFieldChanges = {
  fieldUpdates?: Array<EditorFieldUpdate>;
  newFields?: Array<TLocalField>;
  removedFormIds?: Array<string>;
};

type EditorFieldsProps = {
  envelope: TEditorEnvelope;

  handleFieldsUpdate: (getFields: () => Array<TLocalField>) => void;
};

type UseEditorFieldsResponse = {
  localFields: Array<TLocalField>;

  // Selected field
  selectedField: TLocalField | undefined;
  setSelectedField: (formId: string | null) => void;

  // Field operations
  addField: (field: Omit<TLocalField, "formId">) => TLocalField;
  removeFieldsByFormId: (formIds: Array<string>) => void;
  updateFieldByFormId: (formId: string, updates: EditorFieldUpdates) => void;
  updateFieldsByFormId: (fieldUpdates: Array<EditorFieldUpdate>) => void;
  duplicateField: (field: TLocalField) => TLocalField;
  duplicateFieldToAllPages: (field: TLocalField) => Array<TLocalField>;

  // Field utilities
  getFieldByFormId: (formId: string) => TLocalField | undefined;

  /**
   * Drops the fields of everyone else, without saving: the server already did when it removed them.
   */
  keepFieldsOfRecipients: (recipientIds: Array<number>) => void;

  // Selected recipient: whoever was picked, or the first who can have fields
  selectedRecipient: TEditorEnvelope["recipients"][number] | null;
  setSelectedRecipient: (recipientId: number | null) => void;

  resetForm: (fields: Array<Field>) => void;
};

export const useEditorFields = ({
  envelope,
  handleFieldsUpdate,
}: EditorFieldsProps): UseEditorFieldsResponse => {
  const [selectedRecipientId, setSelectedRecipientId] = useState<number | null>(null);

  const fieldsArray = useEditorFormArray<TLocalField, Field>({
    schema: ZLocalFieldSchema,
    sources: envelope.fields,
    mapSource: (field) => ({
      id: field.id,
      envelopeItemId: field.envelopeItemId,
      page: field.page,
      type: field.type,
      positionX: Number(field.positionX),
      positionY: Number(field.positionY),
      width: Number(field.width),
      height: Number(field.height),
      recipientId: field.recipientId,
      fieldMeta: field.fieldMeta ? ZFieldMetaSchema.parse(field.fieldMeta) : undefined,
    }),
    onChange: handleFieldsUpdate,
  });

  const {
    getItems,
    findItem,
    appendItems,
    removeByFormId,
    updateByFormId,
    triggerChange,
    setSelected,
    resetForm,
  } = fieldsArray;

  const setSelectedRecipient = (recipientId: number | null) => {
    const foundRecipient = envelope.recipients.find((recipient) => recipient.id === recipientId);

    setSelectedRecipientId(foundRecipient?.id ?? null);
  };

  const setSelectedField = (formId: string | null, bypassCheck = false) => {
    const foundField = formId ? findItem(formId) : undefined;

    if (foundField) {
      setSelectedRecipient(foundField.recipientId);
    }

    setSelected(formId, bypassCheck);
  };

  /**
   * Applies a set of changes to the local fields. Every field write goes through here. A
   * field left without an id (a new one, or one whose recipient or type changed) gets a new
   * one, so the server creates it with that id.
   *
   * Returns the fields as they are after the change.
   */
  const applyFieldChanges = ({
    fieldUpdates = [],
    newFields = [],
    removedFormIds = [],
  }: EditorFieldChanges): Array<TLocalField> => {
    const previousFields = getItems();

    const previousFieldsByFormId = new Map(previousFields.map((field) => [field.formId, field]));

    const fieldUpdatesByFormId = new Map<string, EditorFieldUpdates>();

    for (const { formId, updates } of fieldUpdates) {
      if (previousFieldsByFormId.has(formId)) {
        fieldUpdatesByFormId.set(formId, { ...fieldUpdatesByFormId.get(formId), ...updates });
      }
    }

    const removedFormIdSet = new Set(
      removedFormIds.filter((formId) => previousFieldsByFormId.has(formId)),
    );

    const hasChanges =
      fieldUpdatesByFormId.size > 0 || newFields.length > 0 || removedFormIdSet.size > 0;

    if (!hasChanges) {
      return previousFields;
    }

    const nextFields = previousFields
      .filter((field) => !removedFormIdSet.has(field.formId))
      .map((field) => {
        const updates = fieldUpdatesByFormId.get(field.formId);

        return updates ? clampPercentageBox({ ...field, ...updates }) : field;
      })
      .concat(newFields)
      .map((field) => (field.id ? field : { ...field, id: generateDatabaseId("field") }));

    const appendedFields: Array<TLocalField> = [];
    const updatedFields: Array<TLocalField> = [];

    // Only touch the form entries which actually changed.
    for (const nextField of nextFields) {
      const previousField = previousFieldsByFormId.get(nextField.formId);

      if (!previousField) {
        appendedFields.push(nextField);
      } else if (!isDeepEqual(previousField, nextField)) {
        updatedFields.push(nextField);
      }
    }

    for (const updatedField of updatedFields) {
      updateByFormId(updatedField.formId, () => updatedField, {
        shouldTriggerChange: false,
      });
    }

    removeByFormId([...removedFormIdSet], { shouldTriggerChange: false });
    appendItems(appendedFields, { shouldTriggerChange: false });

    if (updatedFields.length > 0 || removedFormIdSet.size > 0 || appendedFields.length > 0) {
      triggerChange();
    }

    return nextFields;
  };

  const removeFieldsByFormId = (formIds: Array<string>) => {
    applyFieldChanges({ removedFormIds: formIds });
  };

  const addField = (fieldData: Omit<TLocalField, "formId">): TLocalField => {
    const field: TLocalField = clampPercentageBox({
      ...fieldData,
      formId: createLocalFormId(),
    });

    const changedFields = applyFieldChanges({ newFields: [field] });

    setSelectedField(field.formId, true);

    return changedFields.find((changedField) => changedField.formId === field.formId) ?? field;
  };

  const updateFieldsByFormId = (fieldUpdates: Array<EditorFieldUpdate>) => {
    applyFieldChanges({ fieldUpdates });
  };

  const updateFieldByFormId = (formId: string, updates: EditorFieldUpdates) => {
    updateFieldsByFormId([{ formId, updates }]);
  };

  const duplicateField = (field: TLocalField): TLocalField => {
    const newField: TLocalField = {
      ...structuredClone(field),
      id: undefined,
      formId: createLocalFormId(),
      positionX: field.positionX + EDITOR_DUPLICATE_ITEM_OFFSET,
      positionY: field.positionY + EDITOR_DUPLICATE_ITEM_OFFSET,
    };

    const changedFields = applyFieldChanges({ newFields: [newField] });

    return (
      changedFields.find((changedField) => changedField.formId === newField.formId) ?? newField
    );
  };

  const duplicateFieldToAllPages = (field: TLocalField): Array<TLocalField> => {
    const newFields = getOtherPageNumbers(field.page).map((page): TLocalField => ({
      ...structuredClone(field),
      id: undefined,
      formId: createLocalFormId(),
      page,
    }));

    const newFormIds = new Set(newFields.map((newField) => newField.formId));

    const changedFields = applyFieldChanges({ newFields });

    return changedFields.filter((changedField) => newFormIds.has(changedField.formId));
  };

  const keepFieldsOfRecipients = (recipientIds: Array<number>) => {
    const removedFormIds = getItems().flatMap((field) =>
      recipientIds.includes(field.recipientId) ? [] : [field.formId],
    );

    removeByFormId(removedFormIds, { shouldTriggerChange: false });
  };

  const fillingRecipients = envelope.recipients.filter(canRecipientHaveFields);

  const selectedRecipient =
    fillingRecipients.find((recipient) => recipient.id === selectedRecipientId) ??
    fillingRecipients[0] ??
    null;

  return {
    // Core state
    localFields: fieldsArray.items,

    // Field operations
    addField,
    removeFieldsByFormId,
    updateFieldByFormId,
    updateFieldsByFormId,
    duplicateField,
    duplicateFieldToAllPages,
    keepFieldsOfRecipients,

    // Field utilities
    getFieldByFormId: findItem,

    // Selected field
    selectedField: fieldsArray.selectedItem,
    setSelectedField,

    // Selected recipient
    selectedRecipient,
    setSelectedRecipient,

    resetForm,
  };
};
