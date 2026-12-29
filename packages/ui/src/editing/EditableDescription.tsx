import { useEditInPlace } from "@graffiti/client/hooks/use-edit-in-place.ts";
import type { ReferredIssue } from "@graffiti/shared/issues/issueReferences.ts";
import { UnstyledButton } from "@mantine/core";

import { MentionedText } from "../people/MentionedText.tsx";
import { MentionTextarea } from "../people/MentionTextarea.tsx";

import classes from "./EditableText.module.css";

type EditableDescriptionProps = {
  value: string;
  maxLength: number;
  /** The issues it can name by number, which are links to them. */
  issues?: ReadonlyArray<ReferredIssue> | undefined;
  /** Resolves to whether it was saved. */
  onSave: (value: string) => Promise<boolean>;
};

/** A description that opens for typing where it is, with room for one when there's none. */
export const EditableDescription = ({
  value,
  maxLength,
  issues,
  onSave,
}: EditableDescriptionProps) => {
  const { draft, setDraft, start, fieldProps } = useEditInPlace({ value, onSave, hasLines: true });

  // A link can't be inside a button, so the button is under the words.
  if (draft === null && issues && value !== "") {
    return (
      <div className={classes.linked}>
        <UnstyledButton className={classes.under} aria-label="Edit description" onClick={start} />
        <div className={classes.description}>
          <MentionedText text={value} people={[]} issues={issues} />
        </div>
      </div>
    );
  }

  if (draft === null) {
    return (
      <UnstyledButton
        className={classes.description}
        data-empty={value === "" || undefined}
        aria-label={value ? "Edit description" : "Add description"}
        onClick={start}
      >
        {value || "Add description…"}
      </UnstyledButton>
    );
  }

  return (
    <MentionTextarea
      {...fieldProps}
      aria-label="Description"
      autosize
      minRows={2}
      people={[]}
      issues={issues}
      maxLength={maxLength}
      value={draft}
      onChange={setDraft}
    />
  );
};
