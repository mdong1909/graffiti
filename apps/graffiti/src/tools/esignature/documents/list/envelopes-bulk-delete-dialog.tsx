import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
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
import { Notice } from "@graffiti/ui/primitives/notice";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { useEnvelopeScreenRefresh } from "../envelope-screen-refresh";
import { usePendingAction } from "../use-pending-action";

import classes from "../../../../client/ui/dialogs.module.css";

export type EnvelopesBulkDeleteDialogProps = {
  envelopeIds: Array<string>;
  envelopeType: EnvelopeType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
} & Omit<DialogProps, "children">;

export const EnvelopesBulkDeleteDialog = ({
  envelopeIds,
  envelopeType,
  open,
  onOpenChange,
  onSuccess,
  ...props
}: EnvelopesBulkDeleteDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const isDocument = envelopeType === EnvelopeType.DOCUMENT;

  const [error, setError] = useState<string | null>(null);
  const [partialResult, setPartialResult] = useState<string | null>(null);

  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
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

  const [runBulkDelete, isPending] = usePendingAction(async () => {
    let result: { count: number; failedIds: Array<string> };

    setError(null);

    try {
      result = await unwrapMutation(
        fate.mutations.envelope.bulkDelete({
          input: {
            teamId: team.id,
            envelopeIds,
          },
          view: BULK_RESULT_SELECTION,
        }),
      );
    } catch {
      setError("An error occurred while deleting the items.");

      return;
    }

    await refresh();

    if (result.failedIds.length > 0) {
      setPartialResult(
        `${result.count === 1 ? `${result.count} item deleted.` : `${result.count} items deleted.`} ${result.failedIds.length === 1 ? `${result.failedIds.length} item could not be deleted.` : `${result.failedIds.length} items could not be deleted.`}`,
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
          <DialogTitle>{isDocument ? <>Delete Documents</> : <>Delete Templates</>}</DialogTitle>

          <DialogDescription>
            {isDocument
              ? envelopeIds.length === 1
                ? "You are about to delete the selected document."
                : `You are about to delete ${envelopeIds.length} documents.`
              : envelopeIds.length === 1
                ? "You are about to delete the selected template."
                : `You are about to delete ${envelopeIds.length} templates.`}
          </DialogDescription>
        </DialogHeader>

        <Notice tone="warning">
          <p>
            Please note that this action is <strong>irreversible</strong>.
          </p>

          <p className={classes.spacedXs}>Once confirmed, the following will occur:</p>

          <ul className={classes.list}>
            {isDocument ? (
              <>
                <li>Selected drafts will be permanently deleted</li>
                <li>
                  Documents that were already sent stay on record. Cancel the ones you no longer
                  want signed.
                </li>
              </>
            ) : (
              <>
                <li>Selected templates will be permanently deleted</li>
                <li>Direct links associated with templates will be removed</li>
              </>
            )}
          </ul>
        </Notice>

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
                  void runBulkDelete();
                }}
                loading={isPending}
                variant="destructive"
              >
                Delete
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
