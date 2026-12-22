import type { TEditorRecipientsFormSchema } from "@graffiti/client/hooks/use-editor-recipients.ts";
import type { RecipientStep } from "@graffiti/shared/utils/recipient-groups.ts";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Button } from "@graffiti/ui/primitives/button";
import type { DraggableProvided, DraggableStateSnapshot } from "@hello-pangea/dnd";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import { DotsSixVerticalIcon, UsersIcon } from "@phosphor-icons/react";

import { RecipientRow } from "./recipient-row";
import type { RecipientRowProps } from "./recipient-row";

import classes from "./recipient-step-card.module.css";

type TEditorSigner = TEditorRecipientsFormSchema["signers"][number];

export type DraggingType = "STEP" | "RECIPIENT" | null;

/**
 * Skips the drop animation. The post-drop state update re-sorts and renumbers
 * the groups anyway, so gliding to the predicted slot first makes every drop
 * feel like it settles twice — snapping hands control to the real re-render
 * immediately instead.
 */
const getDraggableStyle = (provided: DraggableProvided, snapshot: DraggableStateSnapshot) => {
  if (!snapshot.isDropAnimating) {
    return provided.draggableProps.style;
  }

  return {
    ...provided.draggableProps.style,
    transitionDuration: "0.001s",
  };
};

type RecipientStepCardSharedRowProps = Pick<
  RecipientRowProps,
  | "showAdvancedSettings"
  | "recipientSuggestions"
  | "isLoadingSuggestions"
  | "onRoleChange"
  | "onRemove"
  | "onAutoCompleteSelect"
  | "onSearchQueryChange"
>;

export type RecipientStepCardProps = {
  stepIndex: number;
  step: RecipientStep<TEditorSigner>;
  isLastStep: boolean;
  draggableProvided: DraggableProvided;
  draggableSnapshot: DraggableStateSnapshot;
  draggingType: DraggingType;
  /**
   * Whether recipients may be combined into signing groups. False on CSC
   * (AES/QES) instances, where every signing recipient must hold a distinct
   * step. Constant for the session, so disabling the drop-zone with it does
   * not violate the "never toggle `isDropDisabled` mid-drag" constraint.
   */
  isGroupingEnabled: boolean;
  isStepLocked: boolean;
  isRemoveDisabled: boolean;
  flatIndexByFormId: Map<string, number>;
  canSignerBeModified: (signer: TEditorSigner) => boolean;
  isSubmitting: boolean;
  onUngroup: (stepIndex: number) => void;
  rowProps: RecipientStepCardSharedRowProps;
};

/**
 * The drop-zone strip rendered above each group card (and below the last one)
 * that receives recipient-row drops. Invisible until a dragged row hovers it,
 * then it shows a full-width green line marking the insertion point.
 *
 * Notes:
 * - It lives INSIDE the step's Draggable so it shifts together with the card
 *   while groups are being reordered — a static strip between draggables
 *   would stay behind while the cards around it are displaced, making group
 *   drags look broken.
 * - Its `droppableId` must stay STABLE while mounted (anchored to a formId,
 *   never a positional index): @hello-pangea/dnd does not support changing
 *   ids on mounted droppables/draggables, which silently breaks them.
 * - `type="RECIPIENT"` already scopes it to recipient-row drags, and
 *   `isDropDisabled` must not be toggled based on the active drag, as
 *   @hello-pangea/dnd snapshots it at drag start (before state updates land).
 * - It must keep a CONSTANT size: droppable geometry is captured when a drag
 *   starts, so resizing during the drag would leave the visible strip and the
 *   actual hit area in different places. Only colors may change mid-drag.
 * - The strip after the last card is taller. A row dragged over that card
 *   grows its drop area by the row's height, which covers a strip of the
 *   normal size entirely, leaving no place to drop after the last group.
 */
const RecipientStepGap = ({
  droppableId,
  isEnd = false,
}: {
  droppableId: string;
  isEnd?: boolean;
}) => (
  <Droppable droppableId={droppableId} type="RECIPIENT">
    {(provided, snapshot) => (
      <div
        ref={provided.innerRef}
        {...provided.droppableProps}
        data-testid="recipient-step-gap"
        data-active={snapshot.isDraggingOver || undefined}
        data-end={isEnd || undefined}
        className={classes.gap}
      >
        <div className={classes.gapLine} />
        {provided.placeholder}
      </div>
    )}
  </Droppable>
);

export const RecipientStepCard = ({
  stepIndex,
  step,
  isLastStep,
  draggableProvided,
  draggableSnapshot,
  draggingType,
  isGroupingEnabled,
  isStepLocked,
  isRemoveDisabled,
  flatIndexByFormId,
  canSignerBeModified,
  isSubmitting,
  onUngroup,
  rowProps,
}: RecipientStepCardProps) => {
  const isGroup = step.members.length > 1;
  const isCombineTarget = draggingType === "STEP" && Boolean(draggableSnapshot.combineTargetFor);

  const stepLabel = step.order;

  // All droppable ids are anchored to the first member's formId (never a
  // positional index) so they stay stable while cards are reordered —
  // @hello-pangea/dnd does not support changing ids on mounted elements.
  const stepAnchor = step.members[0].formId;

  return (
    <div
      ref={draggableProvided.innerRef}
      {...draggableProvided.draggableProps}
      style={getDraggableStyle(draggableProvided, draggableSnapshot)}
      className={draggableSnapshot.isDragging ? classes.dragging : undefined}
    >
      <RecipientStepGap droppableId={`gap-${stepAnchor}`} />

      <Droppable
        droppableId={`step-members-${stepAnchor}`}
        type="RECIPIENT"
        isDropDisabled={!isGroupingEnabled}
      >
        {(droppableProvided, droppableSnapshot) => {
          const isJoinTarget = draggingType === "RECIPIENT" && droppableSnapshot.isDraggingOver;
          const isHighlighted = isCombineTarget || isJoinTarget;

          return (
            <div
              ref={droppableProvided.innerRef}
              {...droppableProvided.droppableProps}
              data-testid="recipient-step-card"
              data-group={isGroup || undefined}
              data-dragging={draggableSnapshot.isDragging || undefined}
              data-highlighted={isHighlighted || undefined}
              className={classes.card}
            >
              {isHighlighted && (
                <Badge variant="default" size="small" className={classes.releaseBadge}>
                  <UsersIcon size={12} weight="bold" />
                  Release to group
                </Badge>
              )}

              <div className={classes.header}>
                <span
                  {...(draggableProvided.dragHandleProps ?? {})}
                  data-testid="step-drag-handle"
                  data-locked={isStepLocked || undefined}
                  className={classes.dragHandle}
                >
                  <DotsSixVerticalIcon className={classes.dragIcon} size={16} />
                </span>

                <Badge variant={isGroup ? "default" : "neutral"} size="small">
                  Group {stepLabel}
                </Badge>

                {isGroup && (
                  <>
                    <span className={classes.groupInfo}>
                      <UsersIcon size={14} />
                      {step.members.length === 1
                        ? `${step.members.length} recipient · any order`
                        : `${step.members.length} recipients · any order`}
                    </span>

                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      data-testid="ungroup-step-button"
                      className={classes.ungroup}
                      disabled={isStepLocked || isSubmitting}
                      onClick={() => onUngroup(stepIndex)}
                    >
                      Ungroup
                    </Button>
                  </>
                )}
              </div>

              {step.members.map((member, memberIndex) => {
                const signerIndex = flatIndexByFormId.get(member.formId) ?? -1;
                const canBeModified = canSignerBeModified(member);

                return (
                  <Draggable
                    key={member.formId}
                    draggableId={`recipient-${member.formId}`}
                    index={memberIndex}
                    isDragDisabled={isSubmitting || isStepLocked}
                  >
                    {(memberProvided, memberSnapshot) => (
                      <div
                        ref={memberProvided.innerRef}
                        {...memberProvided.draggableProps}
                        style={getDraggableStyle(memberProvided, memberSnapshot)}
                        className={memberSnapshot.isDragging ? classes.memberDragging : undefined}
                      >
                        <RecipientRow
                          signerIndex={signerIndex}
                          signer={member}
                          isSequential={true}
                          isInputDisabled={
                            memberSnapshot.isDragging || draggableSnapshot.isDragging
                          }
                          canBeModified={canBeModified}
                          isRemoveDisabled={isRemoveDisabled}
                          dragHandleProps={memberProvided.dragHandleProps}
                          {...rowProps}
                        />
                      </div>
                    )}
                  </Draggable>
                );
              })}

              {droppableProvided.placeholder}
            </div>
          );
        }}
      </Droppable>

      {isLastStep && <RecipientStepGap droppableId="gap-end" isEnd />}
    </div>
  );
};
