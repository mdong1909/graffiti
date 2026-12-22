import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { Button } from "@graffiti/ui/primitives/button";
import { Popover, PopoverAnchor, PopoverContent } from "@graffiti/ui/primitives/popover";
import { Group, Text } from "@mantine/core";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useEffect, useId, useRef, useState } from "react";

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
  const anchorRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const isPointerHeld = useIsPointerHeld();

  const [isRevealed, setIsRevealed] = useState(false);

  useEffect(() => {
    if (prompt === null) {
      setIsRevealed(false);
    } else if (!isPointerHeld) {
      setIsRevealed(true);
    }
  }, [prompt, isPointerHeld]);

  const isOpen = prompt !== null && (isRevealed || !isPointerHeld);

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
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <PopoverAnchor asChild>
        <div ref={anchorRef} className={classes.anchor}>
          {children}
        </div>
      </PopoverAnchor>

      {prompt && isOpen && (
        <PopoverContent
          ref={contentRef}
          align="start"
          sideOffset={8}
          className={classes.content}
          aria-labelledby={titleId}
          onOpenAutoFocus={(event) => {
            event.preventDefault();

            // The prompt opens while focus is still moving to whatever was clicked or tabbed to,
            // so only take focus once nothing else has it (e.g. after pressing Enter).
            requestAnimationFrame(() => {
              if (!document.activeElement || document.activeElement === document.body) {
                contentRef.current?.focus();
              }
            });
          }}
          onInteractOutside={(event) => {
            if (!(event.target instanceof Node) || !anchorRef.current?.contains(event.target)) {
              event.preventDefault();
            }
          }}
        >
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
            <Button type="button" size="sm" variant="secondary" onClick={onClose}>
              Keep file name
            </Button>

            <Button type="button" size="sm" onClick={onRename}>
              Rename file
            </Button>
          </Group>
        </PopoverContent>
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
