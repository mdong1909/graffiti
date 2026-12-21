import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { TeamEmailIdView } from '~/client/team/views';

export type TeamEmailUsageProps = {
  teamEmail: {
    id: number;
    teamName: string;
    teamUrl: string;
  };
  onRevoked: () => void;
};

export const TeamEmailUsage = ({ teamEmail, onRevoked }: TeamEmailUsageProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const fate = useFateClient();
  const [isDeletingTeamEmail, setIsDeletingTeamEmail] = useState(false);

  const deleteTeamEmail = async () => {
    setIsDeletingTeamEmail(true);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.delete({
          input: {
            teamId: teamEmail.id,
          },
          view: TeamEmailIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'You have successfully revoked access.',
        duration: 5000,
      });

      onRevoked();
    } catch {
      toast({
        title: 'Something went wrong',
        description:
          'We encountered an unknown error while attempting to revoke access. Please try again or contact support.',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsDeletingTeamEmail(false);
    }
  };

  return (
    <Alert variant="neutral" className="flex flex-row items-center justify-between p-6">
      <div>
        <AlertTitle className="mb-0">Team Email</AlertTitle>
        <AlertDescription>
          <p>
            Your email is currently being used by team <span className="font-semibold">{teamEmail.teamName}</span> (
            {teamEmail.teamUrl}
            ).
          </p>

          <p className="mt-1">They have permission on your behalf to:</p>

          <ul className="mt-0.5 list-inside list-disc">
            <li>Display your name and email in documents</li>
            <li>View all documents sent to your account</li>
          </ul>
        </AlertDescription>
      </div>

      <Dialog open={open} onOpenChange={(value) => !isDeletingTeamEmail && setOpen(value)}>
        <DialogTrigger asChild>
          <Button variant="destructive">Revoke access</Button>
        </DialogTrigger>

        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>

            <DialogDescription className="mt-4">
              You are about to revoke access for team <span className="font-semibold">{teamEmail.teamName}</span> (
              {teamEmail.teamUrl}) to use your email.
            </DialogDescription>
          </DialogHeader>

          <fieldset disabled={isDeletingTeamEmail}>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>

              <Button type="submit" variant="destructive" loading={isDeletingTeamEmail} onClick={deleteTeamEmail}>
                Revoke
              </Button>
            </DialogFooter>
          </fieldset>
        </DialogContent>
      </Dialog>
    </Alert>
  );
};
