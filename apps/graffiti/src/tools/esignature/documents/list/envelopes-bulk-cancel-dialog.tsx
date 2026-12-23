import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Textarea, Stack } from "@mantine/core";
import { ProhibitIcon } from "@phosphor-icons/react";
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
};

export const EnvelopesBulkCancelDialog = ({
  envelopeIds,
  open,
  onOpenChange,
  onSuccess,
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
    <Dialog
      opened={open}
      onClose={() => setIsOpen(false)}
      icon={ProhibitIcon}
      title="Cancel Documents"
      description={
        envelopeIds.length === 1
          ? "You are about to cancel the selected document."
          : `You are about to cancel ${envelopeIds.length} documents.`
      }
      error={error}
      note={partialResult && <ControlNote tone="warning">{partialResult}</ControlNote>}
      footer={
        <>
          {partialResult ? (
            <Button type="button" variant="default" onClick={() => setIsOpen(false)}>
              Close
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="default"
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
                color="red"
              >
                Cancel documents
              </Button>
            </>
          )}
        </>
      }
    >
      <FormSection>
        <Stack gap="md">
          <Notice tone="warning">
            <p>Only pending documents you have permission to manage will be cancelled.</p>

            <p className={classes.spacedXs}>Once confirmed, the following will occur:</p>

            <ul className={classes.list}>
              <li>The document signing process will be stopped</li>
              <li>Recipients will be notified that the document was cancelled</li>
              <li>The documents will remain in your dashboard marked as Cancelled</li>
            </ul>
          </Notice>
          <Textarea
            id="bulk-cancel-reason"
            label="Reason (optional)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Add an optional reason for cancelling these documents"
          />
        </Stack>
      </FormSection>
    </Dialog>
  );
};

const BULK_RESULT_SELECTION = {
  id: true,
  count: true,
  failedIds: true,
} as const;
