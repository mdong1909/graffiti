import { Button } from '@graffiti/ui/primitives/button';
import { ControlNote } from '@graffiti/ui/primitives/control-note';
import { Box } from '@mantine/core';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { External2faEndpointTestView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

/**
 * Sends a sample request to the external 2FA endpoint of the team. `result` holds how it went, for the caller to
 * show beside the control that sent it.
 */
export const useExternal2FAEndpointTest = () => {
  const team = useCurrentTeam();
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);
  const [result, setResult] = useState<External2FAEndpointTestResult | null>(null);

  const sendTest = async () => {
    setIsPending(true);
    setResult(null);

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
        setResult({
          tone: 'positive',
          message: `Test request accepted. Your endpoint responded with ${responseCode}.`,
        });

        return;
      }

      setResult({
        tone: 'error',
        message:
          responseCode === 0
            ? 'Test request failed. No response within 5 seconds, or the connection failed.'
            : `Test request failed. Your endpoint responded with ${responseCode}. Expected a 2xx status.`,
      });
    } catch {
      setResult({
        tone: 'error',
        message: 'Test request failed. We could not send the test request. Please try again later.',
      });
    } finally {
      setIsPending(false);
    }
  };

  return {
    sendTest,
    isPending,
    result,
  };
};

export const External2FAEndpointTestButton = () => {
  const { sendTest, isPending, result } = useExternal2FAEndpointTest();

  return (
    <>
      {result && (
        <Box flex={1}>
          <ControlNote tone={result.tone}>{result.message}</ControlNote>
        </Box>
      )}

      <Button type="button" variant="outline" loading={isPending} onClick={sendTest}>
        Send test
      </Button>
    </>
  );
};

type External2FAEndpointTestResult = {
  tone: 'positive' | 'error';
  message: string;
};
