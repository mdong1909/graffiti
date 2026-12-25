import { ActionIcon, Group, Tooltip, UnstyledButton } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import classes from "./DocumentName.module.css";

type DocumentNameProps = {
  name: string;
  isEditable: boolean;
  maxLength?: number | undefined;
  /** Called with a new name, trimmed and never empty. */
  onRename: (name: string) => void;
};

/**
 * A document's name in its window's header, renamed in place: the pencil after it, or the name itself, turns it into
 * a field. Enter or leaving the field saves, and Esc puts the name back.
 */
export const DocumentName = ({ name, isEditable, maxLength, onRename }: DocumentNameProps) => {
  const [typed, setTyped] = useState<string | null>(null);
  const [isFocusReturned, setIsFocusReturned] = useState(false);

  if (!isEditable) {
    return (
      <div className={classes.name} title={name}>
        {name}
      </div>
    );
  }

  if (typed === null) {
    const edit = () => setTyped(name);

    return (
      <Group gap={2} wrap="nowrap" miw={0}>
        <UnstyledButton className={classes.name} title={name} onClick={edit}>
          {name}
        </UnstyledButton>
        <Tooltip label="Rename">
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            aria-label="Rename"
            autoFocus={isFocusReturned}
            onClick={edit}
          >
            <PencilSimpleIcon size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
    );
  }

  const save = () => {
    const renamed = typed.trim();

    if (renamed !== "" && renamed !== name) {
      onRename(renamed);
    }

    setTyped(null);
  };

  return (
    <input
      className={classes.input}
      aria-label="Document title"
      autoComplete="off"
      data-1p-ignore
      maxLength={maxLength}
      value={typed}
      autoFocus
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setTyped(event.currentTarget.value)}
      onBlur={() => {
        // Switching to another window takes the focus without ending the edit.
        if (!document.hasFocus()) {
          return;
        }

        setIsFocusReturned(false);
        save();
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) {
          return;
        }

        if (event.key === "Enter") {
          // The pencil takes the focus next, and the same press would click it.
          event.preventDefault();
          setIsFocusReturned(true);
          save();
        }

        if (event.key === "Escape") {
          setIsFocusReturned(true);
          setTyped(null);
        }
      }}
    />
  );
};
