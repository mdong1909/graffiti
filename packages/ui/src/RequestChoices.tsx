import { Checkbox, Radio } from "@mantine/core";
import { CheckCircleIcon, CheckSquareIcon, CircleIcon, SquareIcon } from "@phosphor-icons/react";

import { RedactedText } from "./RedactedSecret.tsx";

import classes from "./RequestCard.module.css";

/** One answer to a question in a `RequestCard`. */
export interface RequestChoice {
  value: string;
  label: string;
  /** A line under it, dimmed. */
  hint?: string | undefined;
}

/** One answer picked, or with `multiple`, any number of them. */
type Picking =
  | { multiple?: false; value: string | null; onChange: (value: string) => void }
  | { multiple: true; value: ReadonlyArray<string>; onChange: (value: Array<string>) => void };

/**
 * The answers to an agent's question, one bordered row each, the picked ones in the accent with a
 * filled mark: a check in a circle for one answer, in a square when `multiple` takes several. Goes
 * in a `RequestCard` above its Answer button.
 */
export function RequestChoices({
  label,
  choices,
  ...picking
}: {
  /** Read out for the group: the question. */
  label: string;
  choices: ReadonlyArray<RequestChoice>;
} & Picking) {
  if (picking.multiple) {
    const picked = new Set(picking.value);
    return (
      <Checkbox.Group value={[...picking.value]} onChange={picking.onChange} aria-label={label}>
        <div className={classes.choices}>
          {choices.map((choice) => (
            <Checkbox.Card key={choice.value} value={choice.value} className={classes.choice}>
              <ChoiceInner choice={choice} picked={picked.has(choice.value)} multiple />
            </Checkbox.Card>
          ))}
        </div>
      </Checkbox.Group>
    );
  }
  return (
    <Radio.Group value={picking.value} onChange={picking.onChange} aria-label={label}>
      <div className={classes.choices}>
        {choices.map((choice) => (
          <Radio.Card key={choice.value} value={choice.value} className={classes.choice}>
            <ChoiceInner choice={choice} picked={choice.value === picking.value} />
          </Radio.Card>
        ))}
      </div>
    </Radio.Group>
  );
}

function ChoiceInner({
  choice,
  picked,
  multiple = false,
}: {
  choice: RequestChoice;
  picked: boolean;
  multiple?: boolean | undefined;
}) {
  const PickedIcon = multiple ? CheckSquareIcon : CheckCircleIcon;
  const EmptyIcon = multiple ? SquareIcon : CircleIcon;
  return (
    <span className={classes.choiceInner}>
      {picked ? (
        <PickedIcon
          size={16}
          weight="fill"
          color="var(--mantine-primary-color-filled)"
          style={{ flex: "none" }}
        />
      ) : (
        <EmptyIcon size={16} color="var(--mantine-color-dimmed)" style={{ flex: "none" }} />
      )}
      <span className={classes.choiceText}>
        <span>
          <RedactedText text={choice.label} />
        </span>
        {choice.hint && (
          <span className={classes.hint}>
            <RedactedText text={choice.hint} />
          </span>
        )}
      </span>
    </span>
  );
}
