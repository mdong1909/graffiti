import { DocumentSigningOrder, RecipientRole } from "@graffiti/db/enums";
import { useDebouncedValue } from "@graffiti/lib/client-only/hooks/use-debounced-value";
import { updateEditorSigners } from "@graffiti/lib/client-only/hooks/use-editor-recipients";
import type { TEditorRecipientsFormSchema } from "@graffiti/lib/client-only/hooks/use-editor-recipients";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import {
  extractRecipientToNewStep,
  getLastLockedStepIndex,
  groupRecipientsBySigningOrder,
  mergeSteps,
  moveRecipientToStep,
  normalizeGroupedSigningOrders,
  reorderStep,
  ungroupStep,
} from "@graffiti/lib/utils/recipient-groups";
import {
  canEditorRecipientBeModified,
  isAssistantLastSigner,
} from "@graffiti/lib/utils/recipients";
import type { RecipientAutoCompleteOption } from "@graffiti/ui/components/recipient/recipient-autocomplete-input";
import { Badge } from "@graffiti/ui/primitives/badge";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { BeforeCapture, DropResult } from "@hello-pangea/dnd";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { Stack } from "@mantine/core";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useFateClient } from "react-fate";
import { useFormState, useWatch } from "react-hook-form";

import {
  RecipientSuggestionsView,
  readRecipientSuggestions,
  recipientSuggestionsRequest,
} from "~/client/team/views";
import type { TRecipientSuggestion } from "~/client/team/views";
import { useCspNonce } from "~/utils/nonce";

import { RecipientRow } from "./recipient-row";
import { RecipientStepCard } from "./recipient-step-card";
import type { DraggingType } from "./recipient-step-card";

import classes from "./recipient-step-list.module.css";

type TEditorSigner = TEditorRecipientsFormSchema["signers"][number];

export type RecipientStepListProps = {
  showAdvancedSettings: boolean;
};

export const RecipientStepList = ({ showAdvancedSettings }: RecipientStepListProps) => {
  const cspNonce = useCspNonce();

  const { envelope, editorRecipients, isCscMode } = useCurrentEnvelopeEditor();
  const { form } = editorRecipients;

  // Signing groups are an SES feature: TSP (AES/QES) signatures must be
  // strictly sequential, so on CSC instances the group affordances (card
  // combine, row-to-card join) are disabled while step reordering and
  // ungrouping of invalid API-created state stay available.
  const isGroupingEnabled = !isCscMode;

  const [draggingType, setDraggingType] = useState<DraggingType>(null);
  const [recipientSearchQuery, setRecipientSearchQuery] = useState("");
  const [listError, setListError] = useState<string | null>(null);

  const debouncedRecipientSearchQuery = useDebouncedValue(recipientSearchQuery, 500);

  const { recipientSuggestions, isLoading } = useRecipientSuggestions(
    envelope.teamId,
    debouncedRecipientSearchQuery,
  );

  const watchedSigners = useWatch({
    control: form.control,
    name: "signers",
  });
  const signingOrder = useWatch({
    control: form.control,
    name: "signingOrder",
  });
  const isSequential = signingOrder === DocumentSigningOrder.SEQUENTIAL;
  const { isSubmitting } = useFormState({
    control: form.control,
  });

  const { steps, ccRecipients } = useMemo(
    () => groupRecipientsBySigningOrder(watchedSigners),
    [watchedSigners],
  );

  // Signing is sequential, so anyone who has already acted is at or before the
  // current step. Those steps hold persisted orders that cannot be rewritten,
  // so ordering is locked up to and including the last of them; everything
  // after can still be rearranged freely.
  const lastLockedStepIndex = useMemo(
    () =>
      getLastLockedStepIndex(steps, (signer) => canEditorRecipientBeModified(envelope, signer.id)),
    [steps, envelope],
  );

  const isRemoveDisabled = watchedSigners.length === 1;

  const flatIndexByFormId = useMemo(
    () => new Map(watchedSigners.map((signer, index) => [signer.formId, index])),
    [watchedSigners],
  );

  const canSignerBeModified = useCallback(
    (signer: TEditorSigner) => canEditorRecipientBeModified(envelope, signer.id),
    [envelope],
  );

  const applySigners = useCallback(
    (updatedSigners: Array<TEditorSigner>) => {
      setListError(null);

      updateEditorSigners(form, updatedSigners);

      void form.trigger("signers");
    },
    [form],
  );

  const handleRoleChange = useCallback(
    (signerIndex: number, role: RecipientRole) => {
      const currentSigners = form.getValues("signers");
      const signingOrder = form.getValues("signingOrder");

      if (role === RecipientRole.ASSISTANT && signingOrder === DocumentSigningOrder.PARALLEL) {
        form.setValue("signingOrder", DocumentSigningOrder.SEQUENTIAL, {
          shouldValidate: true,
          shouldDirty: true,
        });

        setListError(
          "Signing order is enabled. You cannot add assistants when signing order is disabled.",
        );

        return;
      }

      const updatedSigners = normalizeGroupedSigningOrders(
        currentSigners.map((signer, index) => ({
          ...signer,
          role: index === signerIndex ? role : signer.role,
        })),
        canSignerBeModified,
      );

      applySigners(updatedSigners);
    },
    [form, canSignerBeModified, applySigners],
  );

  const handleRemove = useCallback(
    (signerIndex: number) => {
      const signer = form.getValues("signers")[signerIndex];

      if (!signer) {
        return;
      }

      if (!canSignerBeModified(signer)) {
        setListError("Cannot remove signer. This signer has already signed the document.");

        return;
      }

      const updatedSigners = normalizeGroupedSigningOrders(
        form.getValues("signers").filter((s) => s.formId !== signer.formId),
        canSignerBeModified,
      );

      applySigners(updatedSigners);
    },
    [form, canSignerBeModified, applySigners],
  );

  const handleUngroup = useCallback(
    (stepIndex: number) => {
      applySigners(ungroupStep(form.getValues("signers"), stepIndex, canSignerBeModified));
    },
    [form, canSignerBeModified, applySigners],
  );

  const handleAutoCompleteSelect = useCallback(
    (signerIndex: number, suggestion: RecipientAutoCompleteOption) => {
      form.setValue(`signers.${signerIndex}.email`, suggestion.email, {
        shouldValidate: true,
        shouldDirty: true,
      });
      form.setValue(`signers.${signerIndex}.name`, suggestion.name || "", {
        shouldValidate: true,
        shouldDirty: true,
      });
    },
    [form],
  );

  const onBeforeCapture = useCallback((before: BeforeCapture) => {
    setDraggingType(before.draggableId.startsWith("step-") ? "STEP" : "RECIPIENT");
  }, []);

  const onDragEnd = useCallback(
    (result: DropResult) => {
      setDraggingType(null);

      const currentSigners = form.getValues("signers");

      // Drag-and-drop ids are anchored to the first member's formId so they
      // stay stable across reorders; resolve them back to step indexes here.
      const { steps: currentSteps } = groupRecipientsBySigningOrder(currentSigners);

      const findStepIndexByAnchor = (anchorFormId: string) =>
        currentSteps.findIndex((step) => step.members[0]?.formId === anchorFormId);

      if (result.type === "STEP") {
        if (result.combine) {
          // Unreachable while combining is disabled, but kept as a guard so a
          // stray combine result can never form a group on a CSC envelope.
          if (!isGroupingEnabled) {
            return;
          }

          const targetStepIndex = findStepIndexByAnchor(
            result.combine.draggableId.slice("step-".length),
          );

          if (targetStepIndex === -1) {
            return;
          }

          applySigners(
            mergeSteps(currentSigners, result.source.index, targetStepIndex, canSignerBeModified),
          );

          return;
        }

        if (result.destination) {
          applySigners(
            reorderStep(
              currentSigners,
              result.source.index,
              result.destination.index,
              canSignerBeModified,
            ),
          );
        }

        return;
      }

      if (result.type === "RECIPIENT" && result.destination) {
        const formId = result.draggableId.slice("recipient-".length);
        const { droppableId } = result.destination;

        if (droppableId === "gap-end") {
          applySigners(
            extractRecipientToNewStep(
              currentSigners,
              formId,
              currentSteps.length,
              canSignerBeModified,
            ),
          );

          return;
        }

        if (droppableId.startsWith("gap-")) {
          const insertStepIndex = findStepIndexByAnchor(droppableId.slice("gap-".length));

          if (insertStepIndex === -1) {
            return;
          }

          applySigners(
            extractRecipientToNewStep(currentSigners, formId, insertStepIndex, canSignerBeModified),
          );

          return;
        }

        if (droppableId.startsWith("step-members-")) {
          // Unreachable while the card drop-zones are disabled, but kept as a
          // guard so a stray drop can never form a group on a CSC envelope.
          if (!isGroupingEnabled) {
            return;
          }

          const targetStepIndex = findStepIndexByAnchor(droppableId.slice("step-members-".length));

          if (targetStepIndex === -1) {
            return;
          }

          applySigners(
            moveRecipientToStep(currentSigners, formId, targetStepIndex, canSignerBeModified),
          );
        }
      }
    },
    [form, canSignerBeModified, applySigners, isGroupingEnabled],
  );

  const sharedRowProps = {
    showAdvancedSettings,
    recipientSuggestions,
    isLoadingSuggestions: isLoading,
    onRoleChange: handleRoleChange,
    onRemove: handleRemove,
    onAutoCompleteSelect: handleAutoCompleteSelect,
    onSearchQueryChange: setRecipientSearchQuery,
  };

  return (
    <div>
      {!showAdvancedSettings && !isSequential && (
        <div className={classes.labels}>
          <span className={classes.label}>Email</span>
          <span className={classes.label}>Name</span>
          <span className={classes.labelSpacer} />
        </div>
      )}

      {!isSequential ? (
        <div className={classes.list}>
          {watchedSigners.map((signer, index) => (
            <RecipientRow
              key={signer.formId}
              signerIndex={index}
              signer={signer}
              isSequential={false}
              isInputDisabled={false}
              canBeModified={canSignerBeModified(signer)}
              isRemoveDisabled={isRemoveDisabled}
              dragHandleProps={null}
              {...sharedRowProps}
            />
          ))}
        </div>
      ) : (
        <>
          <DragDropContext nonce={cspNonce} onBeforeCapture={onBeforeCapture} onDragEnd={onDragEnd}>
            <Droppable
              droppableId="recipient-steps"
              type="STEP"
              isCombineEnabled={isGroupingEnabled}
            >
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className={classes.list}>
                  {steps.map((step, stepIndex) => {
                    const isStepLocked = stepIndex <= lastLockedStepIndex;

                    return (
                      <Draggable
                        key={`step-${step.members[0].formId}`}
                        draggableId={`step-${step.members[0].formId}`}
                        index={stepIndex}
                        isDragDisabled={isSubmitting || isStepLocked}
                      >
                        {(draggableProvided, draggableSnapshot) => (
                          <RecipientStepCard
                            stepIndex={stepIndex}
                            step={step}
                            isLastStep={stepIndex === steps.length - 1}
                            draggableProvided={draggableProvided}
                            draggableSnapshot={draggableSnapshot}
                            draggingType={draggingType}
                            isGroupingEnabled={isGroupingEnabled}
                            isStepLocked={isStepLocked}
                            isRemoveDisabled={isRemoveDisabled}
                            flatIndexByFormId={flatIndexByFormId}
                            canSignerBeModified={canSignerBeModified}
                            isSubmitting={isSubmitting}
                            onUngroup={handleUngroup}
                            rowProps={sharedRowProps}
                          />
                        )}
                      </Draggable>
                    );
                  })}

                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>

          {ccRecipients.length > 0 && (
            <div className={classes.ccCard}>
              <Badge variant="neutral" size="small">
                Receives Copy
              </Badge>

              {ccRecipients.map((signer) => (
                <div key={signer.formId} className={classes.ccRow}>
                  <RecipientRow
                    signerIndex={flatIndexByFormId.get(signer.formId) ?? -1}
                    signer={signer}
                    isSequential={true}
                    isInputDisabled={false}
                    canBeModified={canSignerBeModified(signer)}
                    isRemoveDisabled={isRemoveDisabled}
                    dragHandleProps={null}
                    {...sharedRowProps}
                  />
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {(listError || isAssistantLastSigner(watchedSigners)) && (
        <Stack gap={4} mt="sm">
          <ControlNote>{listError}</ControlNote>

          {isAssistantLastSigner(watchedSigners) && (
            <ControlNote tone="warning">
              Having an assistant as the last signer means they will be unable to take any action as
              there are no subsequent signers to assist.
            </ControlNote>
          )}
        </Stack>
      )}
    </div>
  );
};

type TRecipientSuggestionsResult = {
  query: string;
  suggestions: Array<TRecipientSuggestion>;
};

/**
 * Suggestions for a query of two or more characters. Fetched outside Suspense, so typing never swaps the editor for a
 * fallback; a failed lookup shows no suggestions.
 */
const useRecipientSuggestions = (teamId: number, query: string) => {
  const fate = useFateClient();

  const [result, setResult] = useState<TRecipientSuggestionsResult | null>(null);

  const isEnabled = query.length > 1;

  useEffect(() => {
    if (!isEnabled) {
      return;
    }

    let isCancelled = false;

    const load = async (): Promise<Array<TRecipientSuggestion>> => {
      const { recipientSuggestions: ref } = await fate.request(
        recipientSuggestionsRequest(teamId, query),
      );

      if (!ref) {
        return [];
      }

      const { data } = await fate.readView(RecipientSuggestionsView, ref);

      return readRecipientSuggestions(data.results);
    };

    void load()
      .catch(() => [])
      .then((suggestions) => {
        if (!isCancelled) {
          setResult({
            query,
            suggestions,
          });
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [fate, teamId, query, isEnabled]);

  const isCurrent = isEnabled && result?.query === query;

  return {
    recipientSuggestions: isCurrent ? result.suggestions : [],
    isLoading: isEnabled && !isCurrent,
  };
};
