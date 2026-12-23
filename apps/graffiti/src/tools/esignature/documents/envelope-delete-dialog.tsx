import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Stack } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import { usePendingAction } from "./use-pending-action";

import classes from "../../../client/ui/dialogs.module.css";

type EnvelopeDeleteDialogProps = {
  id: string;
  type: EnvelopeType;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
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
  open,
  onOpenChange,
}: EnvelopeDeleteDialogProps) => {
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [isOpen, setIsOpen] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });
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

    setIsOpen(false);
  });

  const [wasOpen, setWasOpen] = useState(isOpen);

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);

    if (isOpen) {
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
        icon={TrashIcon}
        title="Are you sure?"
        description={
          canManageDocument ? (
            <>
              You are about to delete <strong>"{title}"</strong>
            </>
          ) : (
            <>
              You are about to hide <strong>"{title}"</strong>
            </>
          )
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

            <Button
              type="button"
              loading={isPending}
              onClick={() => void deleteEnvelope()}
              color="red"
            >
              {canManageDocument ? <>Delete</> : <>Hide</>}
            </Button>
          </>
        }
      >
        <FormSection>
          <Stack gap="md">
            {canManageDocument ? (
              <Notice tone="warning" className={classes.pullUp}>
                <p>
                  Please note that this action is <strong>irreversible</strong>. Once confirmed,
                  this {isDocument ? "document" : "template"} will be permanently deleted.
                </p>
              </Notice>
            ) : (
              <Notice tone="warning" className={classes.pullUp}>
                Please contact support if you would like to revert this action.
              </Notice>
            )}
          </Stack>
        </FormSection>
      </Dialog>
    </>
  );
};
