import type { TEditorRecipientsFormSchema } from "@graffiti/client/hooks/use-editor-recipients.ts";
import { RecipientRole } from "@graffiti/shared/records/enums.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { RecipientRoleSelect } from "@graffiti/ui/signing/RecipientRoleSelect";
import type { SignerDrag } from "@graffiti/ui/signing/SignerList";
import { SignerRow } from "@graffiti/ui/signing/SignerRow";
import { Input } from "@mantine/core";
import { memo } from "react";
import { Controller, useFormContext, useFormState } from "react-hook-form";

import { RecipientAutoCompleteInput } from "./recipient-autocomplete-input";
import type { RecipientAutoCompleteOption } from "./recipient-autocomplete-input";

import classes from "./recipient-row.module.css";

type TEditorSigner = TEditorRecipientsFormSchema["signers"][number];

export type RecipientRowProps = {
  signerIndex: number;
  signer: TEditorSigner;
  isRemoveDisabled: boolean;
  /** `handleProps` is undefined for someone with no turn to move. */
  handleProps?: SignerDrag["handleProps"] | undefined;
  isDragging: boolean;
  recipientSuggestions: Array<RecipientAutoCompleteOption>;
  onRoleChange: (signerIndex: number, role: RecipientRole) => void;
  onRemove: (signerIndex: number) => void;
  onAutoCompleteSelect: (signerIndex: number, suggestion: RecipientAutoCompleteOption) => void;
  onSearchQueryChange: (query: string) => void;
};

const RecipientRowInner = ({
  signerIndex,
  signer,
  isRemoveDisabled,
  handleProps,
  isDragging,
  recipientSuggestions,
  onRoleChange,
  onRemove,
  onAutoCompleteSelect,
  onSearchQueryChange,
}: RecipientRowProps) => {
  const form = useFormContext<TEditorRecipientsFormSchema>();

  const { isSubmitting, errors } = useFormState({
    control: form.control,
  });

  const isFieldDisabled = isDragging || isSubmitting;

  const rowErrors = errors.signers?.[signerIndex];

  return (
    <fieldset data-native-id={signer.id} disabled={isSubmitting} className={classes.fieldset}>
      <SignerRow
        handleProps={handleProps}
        email={
          <Controller
            control={form.control}
            name={`signers.${signerIndex}.email`}
            render={({ field, fieldState }) => (
              <RecipientAutoCompleteInput
                error={fieldState.error?.message}
                type="email"
                aria-label="Email"
                placeholder="Email"
                value={field.value}
                disabled={isFieldDisabled}
                options={recipientSuggestions}
                onSelect={(suggestion) => onAutoCompleteSelect(signerIndex, suggestion)}
                onSearchQueryChange={(query) => {
                  field.onChange(query);
                  onSearchQueryChange(query);
                }}
                data-testid="signer-email-input"
                maxLength={254}
              />
            )}
          />
        }
        name={
          <Controller
            control={form.control}
            name={`signers.${signerIndex}.name`}
            render={({ field, fieldState }) => (
              <RecipientAutoCompleteInput
                error={fieldState.error?.message}
                type="text"
                aria-label="Name"
                placeholder={`Recipient ${signerIndex + 1}`}
                {...field}
                disabled={isFieldDisabled}
                options={recipientSuggestions}
                onSelect={(suggestion) => onAutoCompleteSelect(signerIndex, suggestion)}
                onSearchQueryChange={(query) => {
                  field.onChange(query);
                  onSearchQueryChange(query);
                }}
                maxLength={255}
              />
            )}
          />
        }
        role={
          <Controller
            control={form.control}
            name={`signers.${signerIndex}.role`}
            render={({ field, fieldState }) => (
              <Input.Wrapper error={fieldState.error?.message}>
                <RecipientRoleSelect
                  value={field.value}
                  onValueChange={(value) => {
                    onRoleChange(signerIndex, parseOneOf(Object.values(RecipientRole), value));
                  }}
                  disabled={isFieldDisabled}
                />
              </Input.Wrapper>
            )}
          />
        }
        invalid={ROW_FIELDS.filter((field) => rowErrors?.[field])}
        removeLabel={`Remove signer ${signerIndex + 1}`}
        isRemoveDisabled={isFieldDisabled || isRemoveDisabled}
        onRemove={() => onRemove(signerIndex)}
      />
    </fieldset>
  );
};

/**
 * Memoized: rows contain heavy inputs (autocomplete, role select) and would
 * otherwise re-render on every drag state change, making drags feel sluggish.
 * All callback props are stable (useCallback in the list) and `signer` object
 * identities only change when form values actually change.
 */
export const RecipientRow = memo(RecipientRowInner);

const ROW_FIELDS = ["email", "name", "role"] as const;
