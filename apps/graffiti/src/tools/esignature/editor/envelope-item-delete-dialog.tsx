import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { Text } from "@mantine/core";
import { useState } from "react";
import { useFateClient, view } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import type { EnvelopeItem } from "../../../server/fate/server";

export type EnvelopeItemDeleteDialogProps = {
  envelopeId: string;
  envelopeItemId: string;
  envelopeItemTitle: string;
  onDelete?: (envelopeItemId: string) => void;
  trigger?: React.ReactNode;
};

export const EnvelopeItemDeleteDialog = ({
  trigger,
  envelopeId,
  envelopeItemId,
  envelopeItemTitle,
  onDelete,
}: EnvelopeItemDeleteDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const deleteEnvelopeItem = async () => {
    try {
      await unwrapMutation(
        fate.mutations.envelopeItem.delete({
          input: {
            teamId: team.id,
            envelopeId,
            id: envelopeItemId,
          },
          view: DeletedEnvelopeItemView,
          delete: true,
        }),
      );
    } catch {
      return "We encountered an unknown error while attempting to remove this envelope item. Please try again later.";
    }

    onDelete?.(envelopeItemId);
  };

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>{trigger}</DialogTrigger>
      <ConfirmModal
        opened={isOpen}
        onClose={() => setIsOpen(false)}
        title="Delete this document?"
        action="Delete"
        onConfirm={deleteEnvelopeItem}
      >
        <Text span fw={600}>
          {envelopeItemTitle}
        </Text>{" "}
        and all of its fields will be removed.
      </ConfirmModal>
    </>
  );
};

const DeletedEnvelopeItemView = view<EnvelopeItem>()({
  id: true,
});
