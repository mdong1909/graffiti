import { DOCUMENT_TITLE_MAX_LENGTH } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, TextInput } from "@mantine/core";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

import { usePendingAction } from "./use-pending-action";
import { EnvelopeIdView } from "./views";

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
    <Dialog
      opened={open}
      onClose={() => !isPending && onOpenChange(false)}
      icon={PencilSimpleIcon}
      title={isTemplate ? <>Rename Template</> : <>Rename Document</>}
      error={error}
      footer={
        <>
          <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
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
        </>
      }
    >
      <FormSection>
        <TextInput
          id="title"
          aria-label="Title"
          value={title}
          placeholder="Enter a new title"
          onChange={(e) => setTitle(e.target.value)}
          disabled={isPending}
          maxLength={DOCUMENT_TITLE_MAX_LENGTH}
          autoFocus
        />
      </FormSection>
    </Dialog>
  );
};
