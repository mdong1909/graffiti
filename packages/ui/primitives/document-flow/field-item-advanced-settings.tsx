import { useAutoSave } from '@documenso/lib/client-only/hooks/use-autosave';
import {
  DEFAULT_DATE_OVERFLOW_MODE,
  DEFAULT_EMAIL_OVERFLOW_MODE,
  ZFieldMetaSchema,
} from '@documenso/lib/types/field-meta';
import type {
  TBaseFieldMeta as BaseFieldMeta,
  TCheckboxFieldMeta as CheckboxFieldMeta,
  TDateFieldMeta as DateFieldMeta,
  TDropdownFieldMeta as DropdownFieldMeta,
  TEmailFieldMeta as EmailFieldMeta,
  TFieldMetaSchema as FieldMeta,
  TInitialsFieldMeta as InitialsFieldMeta,
  TNameFieldMeta as NameFieldMeta,
  TNumberFieldMeta as NumberFieldMeta,
  TRadioFieldMeta as RadioFieldMeta,
  TTextFieldMeta as TextFieldMeta,
} from '@documenso/lib/types/field-meta';
import { useToast } from '@documenso/ui/primitives/use-toast';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { FieldType } from '@prisma/client';
import { forwardRef, useEffect, useState } from 'react';
import { match } from 'ts-pattern';

import { logger } from '@documenso/lib/utils/logger';
import type { FieldFormType } from './add-fields';
import {
  DocumentFlowFormContainerActions,
  DocumentFlowFormContainerContent,
  DocumentFlowFormContainerFooter,
  DocumentFlowFormContainerHeader,
} from './document-flow-root';
import { FieldItem } from './field-item';
import { CheckboxFieldAdvancedSettings } from './field-items-advanced-settings/checkbox-field';
import { DateFieldAdvancedSettings } from './field-items-advanced-settings/date-field';
import { DropdownFieldAdvancedSettings } from './field-items-advanced-settings/dropdown-field';
import { EmailFieldAdvancedSettings } from './field-items-advanced-settings/email-field';
import { InitialsFieldAdvancedSettings } from './field-items-advanced-settings/initials-field';
import { NameFieldAdvancedSettings } from './field-items-advanced-settings/name-field';
import { NumberFieldAdvancedSettings } from './field-items-advanced-settings/number-field';
import { RadioFieldAdvancedSettings } from './field-items-advanced-settings/radio-field';
import { TextFieldAdvancedSettings } from './field-items-advanced-settings/text-field';

export type FieldAdvancedSettingsProps = {
  title: MessageDescriptor;
  description: MessageDescriptor;
  field: FieldFormType;
  fields: Array<FieldFormType>;
  onAdvancedSettings?: () => void;
  isDocumentPdfLoaded?: boolean;
  onSave?: (fieldState: FieldMeta) => void;
  onAutoSave?: (fieldState: FieldMeta) => Promise<void>;
};

export type FieldMetaKeys =
  | keyof BaseFieldMeta
  | keyof TextFieldMeta
  | keyof NumberFieldMeta
  | keyof RadioFieldMeta
  | keyof CheckboxFieldMeta
  | keyof DropdownFieldMeta
  | keyof InitialsFieldMeta
  | keyof NameFieldMeta
  | keyof EmailFieldMeta
  | keyof DateFieldMeta;

// Saved state comes from localStorage, which may hold stale or hand-edited JSON.
const readSavedFieldState = (localStorageKey: string, defaultState: FieldMeta): FieldMeta => {
  try {
    const savedState: unknown = JSON.parse(localStorage.getItem(localStorageKey) ?? 'null');

    if (typeof savedState !== 'object' || savedState === null) {
      return defaultState;
    }

    const parsed = ZFieldMetaSchema.safeParse({ ...defaultState, ...savedState });

    return parsed.success && parsed.data ? parsed.data : defaultState;
  } catch {
    return defaultState;
  }
};

const toOptionalNumber = (value: unknown) => {
  const parsedValue = Number(value);

  return Number.isNaN(parsedValue) ? undefined : parsedValue;
};

const getDefaultState = (fieldType: FieldType): FieldMeta => {
  switch (fieldType) {
    case FieldType.INITIALS:
      return {
        type: 'initials',
        fontSize: 14,
        textAlign: 'left',
      };
    case FieldType.NAME:
      return {
        type: 'name',
        fontSize: 14,
        textAlign: 'left',
      };
    case FieldType.EMAIL:
      return {
        type: 'email',
        fontSize: 14,
        textAlign: 'left',
        overflow: DEFAULT_EMAIL_OVERFLOW_MODE,
      };
    case FieldType.DATE:
      return {
        type: 'date',
        fontSize: 14,
        textAlign: 'left',
        overflow: DEFAULT_DATE_OVERFLOW_MODE,
      };
    case FieldType.TEXT:
      return {
        type: 'text',
        label: '',
        placeholder: '',
        text: '',
        characterLimit: 0,
        fontSize: 14,
        required: false,
        readOnly: false,
        textAlign: 'left',
      };
    case FieldType.NUMBER:
      return {
        type: 'number',
        label: '',
        placeholder: '',
        numberFormat: '',
        value: '0',
        minValue: 0,
        maxValue: 0,
        required: false,
        readOnly: false,
        fontSize: 14,
        textAlign: 'left',
      };
    case FieldType.RADIO:
      return {
        type: 'radio',
        values: [],
        required: false,
        readOnly: false,
        direction: 'vertical',
      };
    case FieldType.CHECKBOX:
      return {
        type: 'checkbox',
        values: [],
        validationRule: '',
        validationLength: 0,
        required: false,
        readOnly: false,
        direction: 'vertical',
      };
    case FieldType.DROPDOWN:
      return {
        type: 'dropdown',
        values: [],
        defaultValue: '',
        required: false,
        readOnly: false,
      };
    default:
      throw new Error(`Unsupported field type: ${fieldType}`);
  }
};

export const FieldAdvancedSettings = forwardRef<HTMLDivElement, FieldAdvancedSettingsProps>(
  ({ title, description, field, fields, onAdvancedSettings, isDocumentPdfLoaded = true, onSave, onAutoSave }, ref) => {
    const { _ } = useLingui();
    const { toast } = useToast();

    const [errors, setErrors] = useState<Array<string>>([]);

    const fieldMeta = field?.fieldMeta;

    const localStorageKey = `field_${field.formId}_${field.type}`;

    const defaultState: FieldMeta = getDefaultState(field.type);

    const [fieldState, setFieldState] = useState<FieldMeta>(() => readSavedFieldState(localStorageKey, defaultState));

    useEffect(() => {
      if (fieldMeta && typeof fieldMeta === 'object') {
        const parsedFieldMeta = ZFieldMetaSchema.parse(fieldMeta);

        setFieldState(
          ZFieldMetaSchema.parse({
            ...defaultState,
            ...parsedFieldMeta,
          }),
        );
      }
    }, [fieldMeta]);

    const { scheduleSave } = useAutoSave(onAutoSave || (async () => {}));

    const handleAutoSave = () => {
      if (errors.length === 0) {
        scheduleSave(fieldState);
      }
    };

    // Auto-save to localStorage and schedule remote save when fieldState changes
    useEffect(() => {
      try {
        localStorage.setItem(localStorageKey, JSON.stringify(fieldState));
        handleAutoSave();
      } catch (error) {
        logger.error({ err: error }, 'Failed to save to localStorage');
      }
    }, [fieldState, localStorageKey, handleAutoSave]);

    const handleFieldChange = (
      key: FieldMetaKeys,
      value: string | Array<{ checked: boolean; value: string }> | Array<{ value: string }> | boolean | number,
    ) => {
      setFieldState((prevState: FieldMeta) => {
        const nextValue = ['characterLimit', 'minValue', 'maxValue', 'validationLength', 'fontSize'].includes(key)
          ? toOptionalNumber(value)
          : value;

        // Each settings form only edits keys of its own field type. Validating here would reject
        // in-progress input (fontSize has a minimum of 8, so typing "12" passes through "1").
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See above.
        return { ...prevState, [key]: nextValue } as FieldMeta;
      });
    };

    const handleOnGoNextClick = () => {
      try {
        if (errors.length > 0) {
          return;
        } else {
          localStorage.setItem(localStorageKey, JSON.stringify(fieldState));

          onSave?.(fieldState);
          onAdvancedSettings?.();
        }
      } catch (error) {
        logger.error({ err: error }, 'Failed to save to localStorage');

        toast({
          title: _(msg`Error`),
          description: _(msg`Failed to save settings.`),
          variant: 'destructive',
        });
      }
    };

    return (
      <div ref={ref} className="flex h-full flex-col">
        <DocumentFlowFormContainerHeader title={title} description={description} />

        <DocumentFlowFormContainerContent>
          {isDocumentPdfLoaded &&
            fields.map((localField, index) => (
              <span key={index} className="opacity-75 active:pointer-events-none">
                <FieldItem
                  key={index}
                  field={localField}
                  disabled={true}
                  fieldClassName={localField.formId === field.formId ? 'ring-red-400' : 'ring-neutral-200'}
                />
              </span>
            ))}

          {match(fieldState)
            .with({ type: 'initials' }, (state) => (
              <InitialsFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'name' }, (state) => (
              <NameFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'email' }, (state) => (
              <EmailFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'date' }, (state) => (
              <DateFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))

            .with({ type: 'text' }, (state) => (
              <TextFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'number' }, (state) => (
              <NumberFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'radio' }, (state) => (
              <RadioFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'checkbox' }, (state) => (
              <CheckboxFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .with({ type: 'dropdown' }, (state) => (
              <DropdownFieldAdvancedSettings
                fieldState={state}
                handleFieldChange={handleFieldChange}
                handleErrors={setErrors}
              />
            ))
            .otherwise(() => null)}

          {errors.length > 0 && (
            <div className="mt-4">
              <ul>
                {errors.map((error, index) => (
                  <li className="text-destructive text-sm" key={index}>
                    {error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </DocumentFlowFormContainerContent>

        <DocumentFlowFormContainerFooter className="mt-auto" data-testid="field-advanced-settings-footer">
          <DocumentFlowFormContainerActions
            goNextLabel={msg`Save`}
            goBackLabel={msg`Cancel`}
            onGoBackClick={onAdvancedSettings}
            onGoNextClick={handleOnGoNextClick}
            disableNextStep={errors.length > 0}
          />
        </DocumentFlowFormContainerFooter>
      </div>
    );
  },
);

FieldAdvancedSettings.displayName = 'FieldAdvancedSettings';
