import { tagColorVars } from "@graffiti/shared/tags/colors.ts";
import type { TagColor } from "@graffiti/shared/tags/colors.ts";
import { Loader, UnstyledButton } from "@mantine/core";
import { CheckIcon, XIcon } from "@phosphor-icons/react";

import classes from "./TagChip.module.css";

/** A tag's name and color. A name that isn't in the estate's list any more has no color, and is gray. */
export type NamedTag = {
  name: string;
  color?: TagColor | undefined;
};

type TagChipProps = NamedTag & {
  /** `xs` sits on a tile. */
  size?: "xs" | "sm";
  isDisabled?: boolean;
  /** It's being put on, so it isn't there yet. */
  isPending?: boolean;
  /** Draws a × that takes it off. */
  onRemove?: (() => void) | undefined;
};

/** A tag on something, drawn as search draws what it's narrowed to, in the tag's own color. */
export const TagChip = ({
  name,
  color,
  size = "sm",
  isDisabled = false,
  isPending = false,
  onRemove,
}: TagChipProps) => (
  <span
    className={classes.chip}
    data-size={size}
    data-removable={onRemove !== undefined || undefined}
    style={tagColorVars(color)}
    title={name}
    aria-busy={isPending || undefined}
  >
    <span className={classes.label}>{name}</span>
    {isPending && <Loader size={12} color="currentColor" aria-label={`Adding ${name}`} />}
    {onRemove && (
      <UnstyledButton
        className={classes.answer}
        aria-label={`Remove ${name}`}
        disabled={isDisabled}
        onClick={onRemove}
      >
        <XIcon size={12} weight="bold" />
      </UnstyledButton>
    )}
  </span>
);

type SuggestedTagProps = NamedTag & {
  size?: "xs" | "sm";
  isDisabled?: boolean;
  /** Left out where it only says there's one to look at, as on a tile. */
  answer?: { onAccept: () => void; onDismiss: () => void } | undefined;
};

/** A tag the AI isn't sure of, until someone keeps it or says no. */
export const SuggestedTag = ({
  name,
  color,
  size = "sm",
  isDisabled = false,
  answer,
}: SuggestedTagProps) => (
  <span
    className={classes.chip}
    data-size={size}
    data-suggested
    data-removable={answer !== undefined || undefined}
    style={tagColorVars(color)}
    title={`The AI suggests ${name}`}
  >
    <span className={classes.label}>{name}?</span>
    {answer && (
      <>
        <UnstyledButton
          className={classes.answer}
          aria-label={`Accept ${name}`}
          disabled={isDisabled}
          onClick={answer.onAccept}
        >
          <CheckIcon size={12} weight="bold" />
        </UnstyledButton>
        <UnstyledButton
          className={classes.answer}
          aria-label={`Dismiss ${name}`}
          disabled={isDisabled}
          onClick={answer.onDismiss}
        >
          <XIcon size={12} weight="bold" />
        </UnstyledButton>
      </>
    )}
  </span>
);

/** How many more there are than fit. */
export const MoreTags = ({ names }: { names: ReadonlyArray<string> }) => (
  <span
    className={classes.chip}
    data-size="xs"
    style={tagColorVars(undefined)}
    title={names.join(", ")}
  >
    +{names.length}
  </span>
);
