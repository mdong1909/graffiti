import { RecipientRole } from "@graffiti/db/enums";
import type { TEditorRecipientsFormSchema } from "@graffiti/lib/client-only/hooks/use-editor-recipients";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { parseOneOf } from "@graffiti/lib/utils/one-of";
import { isCcRecipient } from "@graffiti/lib/utils/recipients";
import { RecipientActionAuthSelect } from "@graffiti/ui/components/recipient/recipient-action-auth-select";
import { RecipientAutoCompleteInput } from "@graffiti/ui/components/recipient/recipient-autocomplete-input";
import type { RecipientAutoCompleteOption } from "@graffiti/ui/components/recipient/recipient-autocomplete-input";
import { RecipientRoleSelect } from "@graffiti/ui/components/recipient/recipient-role-select";
import { cn } from "@graffiti/ui/lib/utils";
import { Button } from "@graffiti/ui/primitives/button";
import { FormControl, FormField, FormItem, FormMessage } from "@graffiti/ui/primitives/form/form";
import type { DraggableProvidedDragHandleProps } from "@hello-pangea/dnd";
import { DotsSixVerticalIcon, TrashIcon } from "@phosphor-icons/react";
import { memo } from "react";
import { useFormContext, useFormState } from "react-hook-form";

import { useCurrentTeam } from "~/providers/team";

import classes from "./recipient-row.module.css";

type TEditorSigner = TEditorRecipientsFormSchema["signers"][number];

export type RecipientRowProps = {
  signerIndex: number;
  signer: TEditorSigner;
  isSequential: boolean;
  isInputDisabled: boolean;
  canBeModified: boolean;
  isRemoveDisabled: boolean;
  showAdvancedSettings: boolean;
  dragHandleProps?: DraggableProvidedDragHandleProps | null;
  recipientSuggestions: Array<RecipientAutoCompleteOption>;
  isLoadingSuggestions: boolean;
  onRoleChange: (signerIndex: number, role: RecipientRole) => void;
  onRemove: (signerIndex: number) => void;
  onAutoCompleteSelect: (signerIndex: number, suggestion: RecipientAutoCompleteOption) => void;
  onSearchQueryChange: (query: string) => void;
};

const RecipientRowInner = ({
  signerIndex,
  signer,
  isSequential,
  isInputDisabled,
  canBeModified,
  isRemoveDisabled,
  showAdvancedSettings,
  dragHandleProps,
  recipientSuggestions,
  isLoadingSuggestions,
  onRoleChange,
  onRemove,
  onAutoCompleteSelect,
  onSearchQueryChange,
}: RecipientRowProps) => {
  const { editorConfig } = useCurrentEnvelopeEditor();
  const team = useCurrentTeam();

  const form = useFormContext<TEditorRecipientsFormSchema>();

  const { isSubmitting, errors } = useFormState({
    control: form.control,
  });

  const isFieldDisabled = isInputDisabled || isSubmitting || !canBeModified;

  const rowErrors = errors.signers?.[signerIndex];

  return (
    <fieldset
      data-native-id={signer.id}
      disabled={isSubmitting || !canBeModified}
      className={classes.fieldset}
    >
      <div className={classes.row}>
        {isSequential && !isCcRecipient(signer) && (
          <span
            {...(dragHandleProps ?? {})}
            data-testid="recipient-row-drag-handle"
            data-static={!dragHandleProps || undefined}
            className={cn(classes.dragHandle, rowErrors && classes.errorSpace)}
          >
            <DotsSixVerticalIcon className={classes.dragIcon} size={20} />
          </span>
        )}

        <FormField
          control={form.control}
          name={`signers.${signerIndex}.email`}
          render={({ field }) => (
            <FormItem
              className={cn(classes.email, rowErrors && !rowErrors.email && classes.errorSpace)}
            >
              <FormControl>
                <RecipientAutoCompleteInput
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
                  loading={isLoadingSuggestions}
                  data-testid="signer-email-input"
                  maxLength={254}
                />
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name={`signers.${signerIndex}.name`}
          render={({ field }) => (
            <FormItem
              className={cn(classes.name, rowErrors && !rowErrors.name && classes.errorSpace)}
            >
              <FormControl>
                <RecipientAutoCompleteInput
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
                  loading={isLoadingSuggestions}
                  maxLength={255}
                />
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name={`signers.${signerIndex}.role`}
          render={({ field }) => (
            <FormItem
              className={cn(classes.role, rowErrors && !rowErrors.role && classes.errorSpace)}
            >
              <FormControl>
                <RecipientRoleSelect
                  {...field}
                  hideAssistantRole={!editorConfig.recipients?.allowAssistantRole}
                  hideCCerRole={!editorConfig.recipients?.allowCCerRole}
                  hideViewerRole={!editorConfig.recipients?.allowViewerRole}
                  hideApproverRole={!editorConfig.recipients?.allowApproverRole}
                  isAssistantEnabled={isSequential}
                  onValueChange={(value) => {
                    onRoleChange(signerIndex, parseOneOf(Object.values(RecipientRole), value));
                  }}
                  disabled={isFieldDisabled}
                />
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          variant="ghost"
          className={cn(classes.remove, rowErrors && classes.errorSpace)}
          data-testid="remove-signer-button"
          disabled={isFieldDisabled || isRemoveDisabled}
          onClick={() => onRemove(signerIndex)}
        >
          <TrashIcon size={16} />
        </Button>
      </div>

      {showAdvancedSettings && team.teamClaim.flags.cfr21 && (
        <FormField
          control={form.control}
          name={`signers.${signerIndex}.actionAuth`}
          render={({ field }) => (
            <FormItem
              className={cn(
                classes.actionAuth,
                rowErrors && !rowErrors.actionAuth && classes.errorSpace,
                isSequential && classes.indented,
              )}
            >
              <FormControl>
                <RecipientActionAuthSelect
                  {...field}
                  onValueChange={field.onChange}
                  disabled={isFieldDisabled}
                />
              </FormControl>

              <FormMessage />
            </FormItem>
          )}
        />
      )}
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
