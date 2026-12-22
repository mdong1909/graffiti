import { ConfirmDialog } from '@graffiti/ui/primitives/confirm-dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { External2faEndpointView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

export type External2FAEndpointDeleteDialogProps = {
  trigger: React.ReactNode;
  onDeleted: () => void;
};

export const External2FAEndpointDeleteDialog = ({ trigger, onDeleted }: External2FAEndpointDeleteDialogProps) => {
  const { toast } = useToast();
  const team = useCurrentTeam();
  const fate = useFateClient();

  const onDelete = async () => {
    try {
      await unwrapMutation(
        fate.mutations.external2faEndpoint.delete({
          input: {
            teamId: team.id,
          },
          view: External2faEndpointView,
        }),
      );
    } catch {
      return 'We could not delete the endpoint. Please try again later.';
    }

    onDeleted();

    toast({
      title: 'Endpoint deleted',
    });
  };

  return (
    <ConfirmDialog trigger={trigger} title="Delete the external 2FA endpoint?" action="Delete" onConfirm={onDelete}>
      Recipients who need an external 2FA code won't be able to sign, and you won't be able to send documents that
      require one. A new endpoint gets a new signing secret.
    </ConfirmDialog>
  );
};
