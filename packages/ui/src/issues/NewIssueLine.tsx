import { TextInput } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";

import { LoadingButton } from "../LoadingButton.tsx";
import { ShortcutHint } from "../ShortcutHint.tsx";
import { useShortcut, useShortcutProps } from "../shortcuts/react.tsx";
import { NEW_ISSUE } from "./shortcuts.ts";

type NewIssueLineProps = {
  /** Who gets it. */
  ownerName: string | undefined;
  /** Of a title. */
  maxLength: number;
  /** Resolves to whether it worked. */
  onCreate: (title: string) => Promise<boolean> | boolean;
  /** Whether its key puts the cursor in it, for a page's one line. */
  hasShortcut?: boolean;
  /** Brings it into sight, where an open issue takes the list's place. */
  onShow?: () => void;
};

/** A new issue from its title alone, ready for the next one after. Esc leaves it, keeping what was typed. */
export const NewIssueLine = ({
  ownerName,
  maxLength,
  onCreate,
  hasShortcut = false,
  onShow,
}: NewIssueLineProps) => {
  const [title, setTitle] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hasLeft = useRef(false);
  const canAdd = title.trim() !== "";

  useShortcut(
    NEW_ISSUE,
    () => {
      if (onShow && input.current?.getClientRects().length === 0) {
        flushSync(onShow);
      }

      input.current?.focus();
    },
    { when: hasShortcut },
  );

  const shortcutProps = useShortcutProps(hasShortcut ? NEW_ISSUE : null);

  const add = async () => {
    setIsAdding(true);
    hasLeft.current = false;

    if (await onCreate(title.trim())) {
      setTitle("");
    }

    setIsAdding(false);

    if (!hasLeft.current) {
      input.current?.focus();
    }
  };

  const leaveOnEscape = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Escape" || event.nativeEvent.isComposing) {
      return;
    }

    // Leaves the page's own Esc, which closes the open issue, for the next press.
    event.preventDefault();
    hasLeft.current = true;
    event.currentTarget.blur();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        if (canAdd && !isAdding) {
          void add();
        }
      }}
    >
      <TextInput
        ref={input}
        {...shortcutProps}
        aria-label="New issue"
        placeholder="New issue, like “Replace lift 2’s door sensor”"
        description={canAdd && ownerName && `Goes to ${ownerName}`}
        inputWrapperOrder={["input", "description"]}
        maxLength={maxLength}
        readOnly={isAdding}
        leftSection={<PlusIcon size={16} />}
        rightSectionWidth={64}
        rightSection={
          canAdd ? (
            <LoadingButton
              type="submit"
              size="compact-sm"
              loading={isAdding}
              loadingLabel="Adding…"
            >
              Add
            </LoadingButton>
          ) : (
            hasShortcut && <ShortcutHint shortcut={NEW_ISSUE} />
          )
        }
        value={title}
        onKeyDown={leaveOnEscape}
        onChange={(event) => setTitle(event.currentTarget.value)}
      />
    </form>
  );
};
