import { Popover } from "@graffiti/ui/Popover";
import { Group, Text, Button } from "@mantine/core";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

import classes from "./envelope-editor-match-title-popover.module.css";

export type EnvelopeItemMatchTitlePrompt = {
  envelopeItemId: string;
  currentTitle: string;
  newTitle: string;
};

export type EnvelopeItemMatchTitlePopoverProps = {
  prompt: EnvelopeItemMatchTitlePrompt | null;
  onClose: () => void;
  children: React.ReactNode;
};

/**
 * Stays open while the user works elsewhere, until answered, dismissed with Escape or the
 * title is edited again.
 */
export const EnvelopeItemMatchTitlePopover = ({
  prompt,
  onClose,
  children,
}: EnvelopeItemMatchTitlePopoverProps) => {
  const { updateEnvelopeItemsAsync } = useCurrentEnvelopeEditor();

  const titleId = useId();
  const contentRef = useRef<HTMLDivElement>(null);

  const isPointerHeld = useIsPointerHeld();

  const [isRevealed, setIsRevealed] = useState(false);

  const shouldBeRevealed = prompt !== null && (isRevealed || !isPointerHeld);

  if (shouldBeRevealed !== isRevealed) {
    setIsRevealed(shouldBeRevealed);
  }

  const isOpen = prompt !== null && (isRevealed || !isPointerHeld);

  // The prompt opens while focus is still moving to whatever was clicked or tabbed to, so only take focus once
  // nothing else has it (e.g. after pressing Enter).
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        contentRef.current?.focus();
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const onRename = () => {
    if (!prompt) {
      return;
    }

    // Failures surface through the autosave's sync-failed badge.
    void updateEnvelopeItemsAsync([
      { envelopeItemId: prompt.envelopeItemId, title: prompt.newTitle },
    ]);

    onClose();
  };

  return (
    <Popover
      label="Rename the file"
      position="bottom-start"
      offset={8}
      // Under a dialog opened while it shows, so Escape closes that dialog and leaves this.
      withinPortal={false}
      zIndex={100}
      trapFocus={false}
      closeOnClickOutside={false}
      opened={isOpen}
      onChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <Popover.Target>
        <div className={classes.anchor}>{children}</div>
      </Popover.Target>

      {prompt && isOpen && (
        <Popover.Dropdown ref={contentRef} className={classes.content} aria-labelledby={titleId}>
          <Text id={titleId} size="sm" fw={500}>
            Rename the file too?
          </Text>

          <Text mt={4} c="dimmed" size="xs">
            Downloads and email attachments use the file name, not the envelope title.
          </Text>

          <div className={classes.fileNames}>
            <span className={classes.currentName}>{`${prompt.currentTitle}.pdf`}</span>
            <ArrowRightIcon className={classes.arrow} size={12} weight="bold" />
            <span className={classes.newName}>{`${prompt.newTitle}.pdf`}</span>
          </div>

          <Group mt="sm" justify="flex-end" gap="xs">
            <Button type="button" size="xs" variant="default" onClick={onClose}>
              Keep file name
            </Button>

            <Button type="button" size="xs" onClick={onRename}>
              Rename file
            </Button>
          </Group>
        </Popover.Dropdown>
      )}
    </Popover>
  );
};

/**
 * A click elsewhere ends the title edit on pointerdown, which would open the prompt under the pointer and
 * swallow the click. Until the press (and the click it makes) is over, a prompt that has not shown yet waits.
 */
const useIsPointerHeld = () => {
  const [isPointerHeld, setIsPointerHeld] = useState(false);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const onPointerDown = () => {
      clearTimeout(timeout);
      setIsPointerHeld(true);
    };

    const onPointerUp = () => {
      timeout = setTimeout(() => setIsPointerHeld(false));
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("pointercancel", onPointerUp, true);

    return () => {
      clearTimeout(timeout);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("pointercancel", onPointerUp, true);
    };
  }, []);

  return isPointerHeld;
};
