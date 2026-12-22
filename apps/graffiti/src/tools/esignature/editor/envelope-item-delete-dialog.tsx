import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import { Text } from "@mantine/core";
import { useFateClient, view } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";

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
    <ConfirmDialog
      trigger={trigger}
      title="Delete this document?"
      action="Delete"
      onConfirm={deleteEnvelopeItem}
    >
      <Text span fw={600}>
        {envelopeItemTitle}
      </Text>{" "}
      and all of its fields will be removed.
    </ConfirmDialog>
  );
};

const DeletedEnvelopeItemView = view<EnvelopeItem>()({
  id: true,
});
