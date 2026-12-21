import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { External2faEndpointTestView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

/**
 * Sends a sample request to the external 2FA endpoint of the team and reports the answer in a toast.
 */
export const useExternal2FAEndpointTest = () => {
  const { toast } = useToast();

  const team = useCurrentTeam();
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);

  const sendTest = async () => {
    setIsPending(true);

    try {
      const { success, responseCode } = await unwrapMutation(
        fate.mutations.external2faEndpoint.test({
          input: {
            teamId: team.id,
          },
          view: External2faEndpointTestView,
        }),
      );

      if (success) {
        toast({
          title: 'Test request accepted',
          description: `Your endpoint responded with ${responseCode}.`,
        });

        return;
      }

      toast({
        title: 'Test request failed',
        description:
          responseCode === 0
            ? 'No response within 5 seconds, or the connection failed.'
            : `Your endpoint responded with ${responseCode}. Expected a 2xx status.`,
        variant: 'destructive',
      });
    } catch {
      toast({
        title: 'Test request failed',
        description: 'We could not send the test request. Please try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return {
    sendTest,
    isPending,
  };
};

export const External2FAEndpointTestButton = () => {
  const { sendTest, isPending } = useExternal2FAEndpointTest();

  return (
    <Button type="button" variant="outline" loading={isPending} onClick={sendTest}>
      Send test
    </Button>
  );
};
