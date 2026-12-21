import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminTeamView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

type TeamUsageResetButtonProps = {
  teamId: number;
  counter: 'document' | 'email' | 'api';
};

export const TeamUsageResetButton = ({ teamId, counter }: TeamUsageResetButtonProps) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);

  const reset = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.adminTeam.resetMonthlyStat({
          input: {
            teamId,
            counter,
          },
          view: AdminTeamView,
        }),
      );

      toast({
        title: 'Counter reset.',
      });
    } catch {
      toast({
        title: 'Failed to reset counter.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" loading={isPending} onClick={reset}>
      <RotateCcwIcon className="mr-2 h-3.5 w-3.5" />
      Reset
    </Button>
  );
};
