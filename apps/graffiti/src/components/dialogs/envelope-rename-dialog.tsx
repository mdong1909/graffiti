import { DOCUMENT_TITLE_MAX_LENGTH } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import { Input } from "@graffiti/ui/primitives/input";
import { Label } from "@graffiti/ui/primitives/label";
import { VisuallyHidden } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { usePendingAction } from "~/client/envelope/use-pending-action";
import { EnvelopeIdView } from "~/client/envelope/views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/providers/team";

import classes from "./dialogs.module.css";

export type EnvelopeRenameDialogProps = {
  id: string;
  initialTitle: string;
  open: boolean;
  onOpenChange: (_open: boolean) => void;
  onSuccess?: () => Promise<void>;
  envelopeType?: "document" | "template";
};

export const EnvelopeRenameDialog = ({
  id,
  initialTitle,
  open,
  onOpenChange,
  onSuccess,
  envelopeType = "document",
}: EnvelopeRenameDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const [title, setTitle] = useState(initialTitle);
  const [error, setError] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
      setTitle(initialTitle);
      setError(null);
    }
  }

  const isTemplate = envelopeType === "template";

  const trimmedTitle = title.trim();

  const [onRename, isPending] = usePendingAction(async () => {
    if (!trimmedTitle || trimmedTitle === initialTitle) {
      onOpenChange(false);
      return;
    }

    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.update({
          input: {
            teamId: team.id,
            envelopeId: id,
            data: {
              title: trimmedTitle,
            },
          },
          view: EnvelopeIdView,
        }),
      );
    } catch {
      setError("Something went wrong. Please try again.");

      return;
    }

    await onSuccess?.();

    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && onOpenChange(value)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isTemplate ? <>Rename Template</> : <>Rename Document</>}</DialogTitle>
        </DialogHeader>

        <div className={classes.paddedY}>
          <VisuallyHidden>
            <Label htmlFor="title">Title</Label>
          </VisuallyHidden>
          <Input
            id="title"
            value={title}
            placeholder="Enter a new title"
            onChange={(e) => setTitle(e.target.value)}
            disabled={isPending}
            maxLength={DOCUMENT_TITLE_MAX_LENGTH}
            className={classes.fullWidth}
            autoFocus
          />
        </div>

        <DialogFooter>
          {error && (
            <div className={classes.grow}>
              <ControlNote>{error}</ControlNote>
            </div>
          )}

          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>

          <Button
            type="button"
            disabled={isPending || !trimmedTitle || trimmedTitle === initialTitle}
            loading={isPending}
            onClick={() => void onRename()}
          >
            Rename
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
