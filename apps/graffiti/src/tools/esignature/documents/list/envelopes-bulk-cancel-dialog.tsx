import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@graffiti/ui/primitives/dialog";
import { Label } from "@graffiti/ui/primitives/label";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { useEnvelopeScreenRefresh } from "../envelope-screen-refresh";
import { usePendingAction } from "../use-pending-action";

import classes from "../../../../client/ui/dialogs.module.css";

export type EnvelopesBulkCancelDialogProps = {
  envelopeIds: Array<string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogProps, "children">;

export const EnvelopesBulkCancelDialog = ({
  envelopeIds,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkCancelDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [partialResult, setPartialResult] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
      setReason("");
      setError(null);
      setPartialResult(null);
    }
  }

  const setIsOpen = (value: boolean) => {
    if (!value && partialResult) {
      onSuccess?.();
    }

    onOpenChange(value);
  };

  const [runBulkCancel, isPending] = usePendingAction(async () => {
    let result: { count: number; failedIds: Array<string> };

    setError(null);

    try {
      result = await unwrapMutation(
        fate.mutations.envelope.bulkCancel({
          input: {
            teamId: team.id,
            envelopeIds,
            reason: reason || undefined,
          },
          view: BULK_RESULT_SELECTION,
        }),
      );
    } catch {
      setError("An error occurred while cancelling the documents.");

      return;
    }

    await refresh();

    if (result.failedIds.length > 0) {
      setPartialResult(
        `${result.count === 1 ? `${result.count} document cancelled.` : `${result.count} documents cancelled.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} document could not be cancelled.` : `${result.failedIds.length} documents could not be cancelled.`}`,
      );

      return;
    }

    onSuccess?.();
    onOpenChange(false);
  });

  return (
    <Dialog {...props} open={open} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel Documents</DialogTitle>

          <DialogDescription>
            {envelopeIds.length === 1
              ? "You are about to cancel the selected document."
              : `You are about to cancel ${envelopeIds.length} documents.`}
          </DialogDescription>
        </DialogHeader>

        <Notice tone="warning">
          <p>Only pending documents you have permission to manage will be cancelled.</p>

          <p className={classes.spacedXs}>Once confirmed, the following will occur:</p>

          <ul className={classes.list}>
            <li>The document signing process will be stopped</li>
            <li>Recipients will be notified that the document was cancelled</li>
            <li>The documents will remain in your dashboard marked as Cancelled</li>
          </ul>
        </Notice>

        <div className={classes.stackSm}>
          <Label htmlFor="bulk-cancel-reason">Reason (optional)</Label>

          <Textarea
            id="bulk-cancel-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Add an optional reason for cancelling these documents"
          />
        </div>

        <DialogFooter>
          {error && (
            <div className={classes.grow}>
              <ControlNote>{error}</ControlNote>
            </div>
          )}

          {partialResult ? (
            <>
              <div className={classes.grow}>
                <ControlNote tone="warning">{partialResult}</ControlNote>
              </div>

              <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
                Close
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>

              <Button
                onClick={(e) => {
                  e.preventDefault();
                  void runBulkCancel();
                }}
                loading={isPending}
                variant="destructive"
              >
                Cancel documents
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const BULK_RESULT_SELECTION = {
  id: true,
  count: true,
  failedIds: true,
} as const;
