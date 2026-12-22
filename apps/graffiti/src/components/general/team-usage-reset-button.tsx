import { Button } from '@graffiti/ui/primitives/button';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminTeamView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import classes from './team-usage-reset-button.module.css';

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
      <ArrowCounterClockwiseIcon size={14} className={classes.icon} />
      Reset
    </Button>
  );
};
