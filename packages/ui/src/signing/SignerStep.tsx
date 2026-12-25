import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { RecipientStep } from "@graffiti/shared/utils/recipient-groups.ts";
import type {
  DraggableProvided,
  DraggableProvidedDragHandleProps,
  DraggableStateSnapshot,
} from "@hello-pangea/dnd";
import { Draggable, Droppable } from "@hello-pangea/dnd";
import { Button } from "@mantine/core";
import { DotsSixVerticalIcon, UsersIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Badge } from "../Badge.tsx";

import classes from "./SignerStep.module.css";

/** What a signer needs for `SignerList` to number, group and move them. */
export type ListedSigner = {
  /** Names the row while it's edited, before the signer has an id. */
  formId: string;
  id?: number | null | undefined;
  role: RecipientRole;
  signingOrder?: number | null | undefined;
};

export type SignerDrag = {
  /** Null when signers can't be moved right now. */
  handleProps: DraggableProvidedDragHandleProps | null;
  /** The row, or the group it's in, is being moved. */
  isDragging: boolean;
};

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

type SignerStepProps<T extends ListedSigner> = {
  stepIndex: number;
  step: RecipientStep<T>;
  isLastStep: boolean;
  draggableProvided: DraggableProvided;
  draggableSnapshot: DraggableStateSnapshot;
  draggingType: DraggingType;
  /** Never changes during a drag: @hello-pangea/dnd reads `isDropDisabled` when one starts. */
  canGroup: boolean;
  isDisabled: boolean;
  onUngroup: (stepIndex: number) => void;
  renderSigner: (signer: T, drag: SignerDrag) => ReactNode;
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
const SignerStepGap = ({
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

export const SignerStep = <T extends ListedSigner>({
  stepIndex,
  step,
  isLastStep,
  draggableProvided,
  draggableSnapshot,
  draggingType,
  canGroup,
  isDisabled,
  onUngroup,
  renderSigner,
}: SignerStepProps<T>) => {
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
      <SignerStepGap droppableId={`gap-${stepAnchor}`} />

      <Droppable
        droppableId={`step-members-${stepAnchor}`}
        type="RECIPIENT"
        isDropDisabled={!canGroup}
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
                <Badge
                  tone="positive"
                  size="xs"
                  icon={<UsersIcon size={12} weight="bold" />}
                  className={classes.releaseBadge}
                >
                  Release to group
                </Badge>
              )}

              <div className={classes.header}>
                <span
                  {...(draggableProvided.dragHandleProps ?? {})}
                  data-testid="step-drag-handle"
                  className={classes.dragHandle}
                >
                  <DotsSixVerticalIcon className={classes.dragIcon} size={16} />
                </span>

                <Badge tone={isGroup ? "positive" : "neutral"} size="xs">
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
                      variant="transparent"
                      size="xs"
                      data-testid="ungroup-step-button"
                      className={classes.ungroup}
                      disabled={isDisabled}
                      onClick={() => onUngroup(stepIndex)}
                    >
                      Ungroup
                    </Button>
                  </>
                )}
              </div>

              {step.members.map((member, memberIndex) => (
                <Draggable
                  key={member.formId}
                  draggableId={`recipient-${member.formId}`}
                  index={memberIndex}
                  isDragDisabled={isDisabled}
                >
                  {(memberProvided, memberSnapshot) => (
                    <div
                      ref={memberProvided.innerRef}
                      {...memberProvided.draggableProps}
                      style={getDraggableStyle(memberProvided, memberSnapshot)}
                      className={memberSnapshot.isDragging ? classes.memberDragging : undefined}
                    >
                      {renderSigner(member, {
                        handleProps: memberProvided.dragHandleProps,
                        isDragging: memberSnapshot.isDragging || draggableSnapshot.isDragging,
                      })}
                    </div>
                  )}
                </Draggable>
              ))}

              {droppableProvided.placeholder}
            </div>
          );
        }}
      </Droppable>

      {isLastStep && <SignerStepGap droppableId="gap-end" isEnd />}
    </div>
  );
};
