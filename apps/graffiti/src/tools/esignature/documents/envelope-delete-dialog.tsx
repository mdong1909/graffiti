import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Notice } from "@graffiti/ui/primitives/notice";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { usePendingAction } from "./use-pending-action";

import classes from "../../../client/ui/dialogs.module.css";

type EnvelopeDeleteDialogProps = {
  id: string;
  type: EnvelopeType;
  trigger?: React.ReactNode;
  onDelete?: () => Promise<void> | void;
  title: string;
  canManageDocument: boolean;
};

export const EnvelopeDeleteDialog = ({
  id,
  type,
  trigger,
  onDelete,
  title,
  canManageDocument,
}: EnvelopeDeleteDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDocument = type === EnvelopeType.DOCUMENT;

  const [deleteEnvelope, isPending] = usePendingAction(async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.delete({
          input: {
            teamId: team.id,
            id: `${team.id}:${id}`,
          },
          delete: true,
        }),
      );
    } catch {
      setError(
        isDocument
          ? "This document could not be deleted at this time. Please try again."
          : "This template could not be deleted at this time. Please try again.",
      );

      return;
    }

    await onDelete?.();

    setOpen(false);
  });

  const onOpenChange = (value: boolean) => {
    if (isPending) {
      return;
    }

    if (value) {
      setError(null);
    }

    setOpen(value);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription>
            {canManageDocument ? (
              <>
                You are about to delete <strong>"{title}"</strong>
              </>
            ) : (
              <>
                You are about to hide <strong>"{title}"</strong>
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {canManageDocument ? (
          <Notice tone="warning" className={classes.pullUp}>
            <p>
              Please note that this action is <strong>irreversible</strong>. Once confirmed, this{" "}
              {isDocument ? "document" : "template"} will be permanently deleted.
            </p>
          </Notice>
        ) : (
          <Notice tone="warning" className={classes.pullUp}>
            Please contact support if you would like to revert this action.
          </Notice>
        )}

        <DialogFooter>
          {error && (
            <div className={classes.grow}>
              <ControlNote>{error}</ControlNote>
            </div>
          )}

          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isPending}>
              Cancel
            </Button>
          </DialogClose>

          <Button
            type="button"
            loading={isPending}
            onClick={() => void deleteEnvelope()}
            variant="destructive"
          >
            {canManageDocument ? <>Delete</> : <>Hide</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
