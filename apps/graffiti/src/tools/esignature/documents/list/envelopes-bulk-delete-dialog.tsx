import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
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
};

export const EnvelopesBulkDeleteDialog = ({
  envelopeIds,
  envelopeType,
  open,
  onOpenChange,
  onSuccess,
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
    <Dialog
      opened={open}
      onClose={() => setIsOpen(false)}
      icon={TrashIcon}
      title={isDocument ? <>Delete Documents</> : <>Delete Templates</>}
      description={
        isDocument
          ? envelopeIds.length === 1
            ? "You are about to delete the selected document."
            : `You are about to delete ${envelopeIds.length} documents.`
          : envelopeIds.length === 1
            ? "You are about to delete the selected template."
            : `You are about to delete ${envelopeIds.length} templates.`
      }
      error={error}
      footer={
        <>
          {partialResult ? (
            <>
              <div className={classes.grow}>
                <ControlNote tone="warning">{partialResult}</ControlNote>
              </div>

              <Button type="button" variant="default" onClick={() => setIsOpen(false)}>
                Close
              </Button>
            </>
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
                  void runBulkDelete();
                }}
                loading={isPending}
                color="red"
              >
                Delete
              </Button>
            </>
          )}
        </>
      }
    >
      <FormSection>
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
      </FormSection>
    </Dialog>
  );
};

const BULK_RESULT_SELECTION = {
  id: true,
  count: true,
  failedIds: true,
} as const;
