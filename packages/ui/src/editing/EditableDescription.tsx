import { useEditInPlace } from "@graffiti/client/hooks/use-edit-in-place.ts";
import { Textarea, UnstyledButton } from "@mantine/core";

import classes from "./EditableText.module.css";

type EditableDescriptionProps = {
  value: string;
  maxLength: number;
  /** Resolves to whether it was saved. */
  onSave: (value: string) => Promise<boolean>;
};

/** A description that opens for typing where it is, with room for one when there's none. */
export const EditableDescription = ({ value, maxLength, onSave }: EditableDescriptionProps) => {
  const { draft, setDraft, start, fieldProps } = useEditInPlace({ value, onSave, hasLines: true });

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
    <Textarea
      {...fieldProps}
      aria-label="Description"
      autosize
      minRows={2}
      maxLength={maxLength}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
    />
  );
};
