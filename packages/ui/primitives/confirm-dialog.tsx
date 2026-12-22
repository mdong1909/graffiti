import { Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { TrashIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useState } from "react";

import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

import classes from "./confirm-dialog.module.css";

export type ConfirmDialogProps = {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: ReactNode;
  /** Another icon when it doesn't delete: leaving, cancelling, signing out. */
  icon?: Icon;
  /** The question, short: "Delete this webhook?" */
  title: ReactNode;
  /** One line on what happens, or a little more when the stakes need spelling out. */
  children: ReactNode;
  /** The red button's label, a verb: "Delete". */
  action: string;
  /** Does it, and resolves to why it didn't work, or nothing when it did. */
  onConfirm: () => Promise<string | void>;
  "data-testid"?: string;
};

/**
 * Gravity's confirmation: asks before something that can't be taken back. It closes once
 * `onConfirm` works; when it resolves to a message, that shows in the footer and it stays open.
 */
export const ConfirmDialog = ({
  open,
  onOpenChange,
  trigger,
  icon = TrashIcon,
  title,
  children,
  action,
  onConfirm,
  "data-testid": testId,
}: ConfirmDialogProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = open ?? uncontrolledOpen;

  const setIsOpen = (next: boolean) => {
    if (isPending) {
      return;
    }

    if (!next) {
      setError(null);
    }

    setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    setIsPending(true);
    setError(null);

    try {
      const message = await onConfirm();

      if (message) {
        setError(message);

        return;
      }

      setUncontrolledOpen(false);
      onOpenChange?.(false);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}

      <DialogContent position="center" className={classes.content} data-testid={testId}>
        <DialogHeader icon={icon}>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <Text size="sm" component="div" className={classes.body}>
          {children}
        </Text>

        <DialogFooter>
          {error && (
            <Text size="xs" c="red" role="alert" className={classes.error}>
              {error}
            </Text>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => setIsOpen(false)}
          >
            Cancel
          </Button>

          <Button
            type="button"
            variant="destructive"
            loading={isPending}
            onClick={() => void confirm()}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
