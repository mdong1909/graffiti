import { Button, Fieldset, Group, Text, TextInput } from "@mantine/core";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ControlNote } from "../ControlNote.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

import classes from "./RecordRow.module.css";

type RecordRowProps = {
  label: string;
  value: string;
  /** The box's input type: `email`, `tel`. */
  type?: string;
  isRequired?: boolean;
  /** Whether it's being changed. Keep one open at a time. */
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Resolves to an error message, or null once it worked. */
  onSave: (value: string) => Promise<string | null>;
};

/** One line of a record, in a `<Section card>`: read first, and its own small form when it's changed. */
export const RecordRow = ({ isOpen, onOpenChange, ...row }: RecordRowProps) => {
  const [closedBy, setClosedBy] = useState<"save" | "cancel" | null>(null);

  if (isOpen) {
    return (
      <RecordForm
        {...row}
        onClose={(isSaved) => {
          setClosedBy(isSaved ? "save" : "cancel");
          onOpenChange(false);
        }}
      />
    );
  }

  const { label, value } = row;

  return (
    <div className={classes.row}>
      <span className={classes.label}>{label}</span>
      <div>
        <Text size="sm" c={value ? undefined : "dimmed"}>
          {value || "Not given"}
        </Text>
        {closedBy === "save" && (
          <ControlNote tone="positive" size="xs">
            Saved
          </ControlNote>
        )}
      </div>
      <Button
        size="compact-sm"
        variant="subtle"
        color="gray"
        aria-label={`${value ? "Change" : "Add"} ${label}`}
        // Only after its own form closed, so the keyboard carries on from where it was.
        autoFocus={closedBy !== null}
        onClick={() => {
          setClosedBy(null);
          onOpenChange(true);
        }}
      >
        {value ? "Change" : "Add"}
      </Button>
    </div>
  );
};

type RecordFormProps = Omit<RecordRowProps, "isOpen" | "onOpenChange"> & {
  onClose: (isSaved: boolean) => void;
};

/** Mounted each time the row opens, so it starts from the value as it is then. */
const RecordForm = ({ label, value, type, isRequired, onSave, onClose }: RecordFormProps) => {
  const [draft, setDraft] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const isMissing = isRequired === true && draft.trim() === "";

  const onSubmit = async () => {
    if (isMissing || isSaving) {
      return;
    }

    if (draft === value) {
      onClose(false);
      return;
    }

    setIsSaving(true);
    const problem = await onSave(draft);

    if (problem === null) {
      onClose(true);
      return;
    }

    // Disabling the box took the focus from it, and it can't have it back until it's enabled again.
    flushSync(() => {
      setIsSaving(false);
      setError(problem);
    });
    input.current?.focus();
  };

  return (
    <form
      className={classes.row}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
    >
      <span className={classes.label}>{label}</span>
      <Fieldset variant="unstyled" disabled={isSaving} className={classes.form}>
        <TextInput
          ref={input}
          type={type}
          aria-label={label}
          autoFocus
          error={isMissing && `${label} can’t be empty`}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              onClose(false);
            }
          }}
        />
        <Group gap={6} wrap="nowrap">
          <LoadingButton type="submit" loading={isSaving} loadingLabel="Saving…">
            Save
          </LoadingButton>
          <Button variant="default" onClick={() => onClose(false)}>
            Cancel
          </Button>
        </Group>
        <ControlNote>{error}</ControlNote>
      </Fieldset>
    </form>
  );
};
