import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Stack, Textarea } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { ProhibitIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { useEnvelopeScreenRefresh } from "./envelope-screen-refresh";
import { usePendingAction } from "./use-pending-action";
import { EnvelopeIdView } from "./views";

import classes from "../../../client/ui/dialogs.module.css";

export type EnvelopeCancelDialogProps = {
  id: string;
  title: string;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onCancel?: () => Promise<void> | void;
};

export const EnvelopeCancelDialog = ({
  id,
  title,
  trigger,
  onCancel,
  open,
  onOpenChange,
}: EnvelopeCancelDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();
  const refresh = useEnvelopeScreenRefresh();

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [cancelEnvelope, isPending] = usePendingAction(async () => {
    setError(null);

    try {
      await unwrapMutation(
        fate.mutations.envelope.cancel({
          input: {
            estateId: team.id,
            envelopeId: id,
            reason: reason || undefined,
          },
          view: EnvelopeIdView,
        }),
      );
    } catch {
      setError("This document could not be cancelled at this time. Please try again.");

      return;
    }

    await refresh();

    await onCancel?.();

    setIsOpen(false);
  });

  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);

    if (isOpen) {
      setReason("");
      setError(null);
    }
  }

  const changeOpen = (value: boolean) => {
    if (isPending) {
      return;
    }

    setIsOpen(value);
  };

  return (
    <>
      <DialogTrigger onOpen={() => changeOpen(true)}>{trigger}</DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => changeOpen(false)}
        icon={ProhibitIcon}
        title="Are you sure?"
        description={
          <>
            You are about to cancel <strong>"{title}"</strong>
          </>
        }
        error={error}
        footer={
          <>
            <Button
              onClick={() => changeOpen(false)}
              type="button"
              variant="default"
              disabled={isPending}
            >
              Cancel
            </Button>

            <LoadingButton
              type="button"
              loading={isPending}
              loadingLabel="Canceling…"
              onClick={() => void cancelEnvelope()}
              color="red"
            >
              Cancel document
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            <Notice tone="warning" className={classes.pullUp}>
              <p>Once confirmed, the following will occur:</p>

              <ul className={classes.list}>
                <li>The document signing process will be stopped</li>
                <li>Recipients will be notified that the document was cancelled</li>
                <li>The document will remain in your dashboard marked as Cancelled</li>
              </ul>
            </Notice>
            <Textarea
              id="cancel-reason"
              label="Reason (optional)"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Add an optional reason for cancelling this document"
            />
          </Stack>
        </FormSection>
      </Dialog>
    </>
  );
};
