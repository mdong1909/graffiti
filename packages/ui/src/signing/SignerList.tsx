import {
  extractRecipientToNewStep,
  groupRecipientsBySigningOrder,
  mergeSteps,
  moveRecipientToStep,
  reorderStep,
  ungroupStep,
} from "@graffiti/shared/utils/recipient-groups.ts";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import type { BeforeCapture, DropResult } from "@hello-pangea/dnd";
import { Fragment, useState } from "react";
import type { ReactNode } from "react";

import { Badge } from "../Badge.tsx";
import { SignerStep } from "./SignerStep.tsx";
import type { DraggingType, ListedSigner, SignerDrag } from "./SignerStep.tsx";

import classes from "./SignerList.module.css";

export type { SignerDrag } from "./SignerStep.tsx";

type SignerListProps<T extends ListedSigner> = {
  signers: Array<T>;
  /** Shows signers in the groups that take turns, to drag into another order or together. */
  isInOrder: boolean;
  /** Off where everyone has to sign in a turn of their own. */
  canGroup?: boolean;
  isDisabled?: boolean;
  /** For the styles a drag adds, on a page whose content policy asks for one. */
  nonce?: string | undefined;
  /** Hands over the change rather than its result, so it applies to the latest signers. */
  onMove: (move: (signers: Array<T>) => Array<T>) => void;
  /** Draws a `SignerRow`. `drag` is null for someone who has no turn to move. */
  renderSigner: (signer: T, drag: SignerDrag | null) => ReactNode;
};

/** Everyone on a document, one row each, in the groups they sign in when there's an order. */
export const SignerList = <T extends ListedSigner>({
  signers,
  isInOrder,
  canGroup = true,
  isDisabled = false,
  nonce,
  onMove,
  renderSigner,
}: SignerListProps<T>) => {
  const [draggingType, setDraggingType] = useState<DraggingType>(null);

  if (!isInOrder) {
    return (
      <div>
        <div className={classes.labels}>
          <span className={classes.label}>Email</span>
          <span className={classes.label}>Name</span>
          <span className={classes.labelSpacer} />
        </div>

        <div className={classes.list}>
          {signers.map((signer) => (
            <Fragment key={signer.formId}>{renderSigner(signer, null)}</Fragment>
          ))}
        </div>
      </div>
    );
  }

  const { steps, ccRecipients } = groupRecipientsBySigningOrder(signers);

  const onBeforeCapture = (before: BeforeCapture) => {
    setDraggingType(before.draggableId.startsWith("step-") ? "STEP" : "RECIPIENT");
  };

  const onDragEnd = (result: DropResult) => {
    setDraggingType(null);
    onMove((current) => applyDrop(current, result, canGroup));
  };

  return (
    <div>
      <DragDropContext
        {...(nonce ? { nonce } : {})}
        onBeforeCapture={onBeforeCapture}
        onDragEnd={onDragEnd}
      >
        <Droppable droppableId="recipient-steps" type="STEP" isCombineEnabled={canGroup}>
          {(provided) => (
            <div {...provided.droppableProps} ref={provided.innerRef} className={classes.list}>
              {steps.map((step, stepIndex) => (
                <Draggable
                  key={`step-${step.members[0].formId}`}
                  draggableId={`step-${step.members[0].formId}`}
                  index={stepIndex}
                  isDragDisabled={isDisabled}
                >
                  {(draggableProvided, draggableSnapshot) => (
                    <SignerStep
                      stepIndex={stepIndex}
                      step={step}
                      isLastStep={stepIndex === steps.length - 1}
                      draggableProvided={draggableProvided}
                      draggableSnapshot={draggableSnapshot}
                      draggingType={draggingType}
                      canGroup={canGroup}
                      isDisabled={isDisabled}
                      onUngroup={(index) => onMove((current) => ungroupStep(current, index))}
                      renderSigner={renderSigner}
                    />
                  )}
                </Draggable>
              ))}

              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {ccRecipients.length > 0 && (
        <div className={classes.ccCard}>
          <Badge tone="neutral" size="xs">
            Receives Copy
          </Badge>

          {ccRecipients.map((signer) => (
            <div key={signer.formId} className={classes.ccRow}>
              {renderSigner(signer, null)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** The signers after a drop: a group moved or merged, or one signer put in a group or a gap between two. */
const applyDrop = <T extends ListedSigner>(
  currentSigners: Array<T>,
  result: DropResult,
  canGroup: boolean,
): Array<T> => {
  // Drag-and-drop ids are anchored to the first member's formId so they
  // stay stable across reorders; resolve them back to step indexes here.
  const { steps: currentSteps } = groupRecipientsBySigningOrder(currentSigners);

  const findStepIndexByAnchor = (anchorFormId: string) =>
    currentSteps.findIndex((step) => step.members[0]?.formId === anchorFormId);

  if (result.type === "STEP") {
    if (result.combine) {
      if (!canGroup) {
        return currentSigners;
      }

      const targetStepIndex = findStepIndexByAnchor(
        result.combine.draggableId.slice("step-".length),
      );

      if (targetStepIndex === -1) {
        return currentSigners;
      }

      return mergeSteps(currentSigners, result.source.index, targetStepIndex);
    }

    if (result.destination) {
      return reorderStep(currentSigners, result.source.index, result.destination.index);
    }

    return currentSigners;
  }

  if (result.type === "RECIPIENT" && result.destination) {
    const formId = result.draggableId.slice("recipient-".length);
    const { droppableId } = result.destination;

    if (droppableId === "gap-end") {
      return extractRecipientToNewStep(currentSigners, formId, currentSteps.length);
    }

    if (droppableId.startsWith("gap-")) {
      const insertStepIndex = findStepIndexByAnchor(droppableId.slice("gap-".length));

      if (insertStepIndex === -1) {
        return currentSigners;
      }

      return extractRecipientToNewStep(currentSigners, formId, insertStepIndex);
    }

    if (droppableId.startsWith("step-members-")) {
      if (!canGroup) {
        return currentSigners;
      }

      const targetStepIndex = findStepIndexByAnchor(droppableId.slice("step-members-".length));

      if (targetStepIndex === -1) {
        return currentSigners;
      }

      return moveRecipientToStep(currentSigners, formId, targetStepIndex);
    }
  }

  return currentSigners;
};
